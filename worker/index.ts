/**
 * API de APANOT en Cloudflare Workers.
 * - Público: listado y ficha de animales, envío de solicitudes y fotos.
 * - Backoffice (cookie de sesión firmada tras POST /api/admin/login): CRUD de animales, subida de fotos y gestión de solicitudes.
 * El resto de rutas las sirve el binding ASSETS (la web Angular compilada).
 */

export interface Env {
  DB: D1Database;
  PHOTOS: R2Bucket;
  ASSETS: Fetcher;
  ADMIN_PASSWORD?: string;
  DEMO_MODE?: string;
  /** Límites por IP (Rate Limiting de Workers). Opcionales: sin binding no se limita. */
  FORM_LIMITER?: RateLimit;
  ADMIN_LIMITER?: RateLimit;
  /** Aviso por correo de cada solicitud nueva (gratis: solo a direcciones verificadas en Email Routing). */
  AVISOS?: SendEmail;
  /** Dirección verificada que recibe los avisos (secreto, fuera del repositorio). */
  AVISO_EMAIL?: string;
  /** Remitente, de un dominio con Email Routing. Por defecto avisos@olivercedres.es. */
  AVISO_REMITENTE?: string;
}

type Species = 'dog' | 'cat';
type Size = 'small' | 'medium' | 'large';
type AgeGroup = 'puppy' | 'adult' | 'senior';
type AnimalStatus = 'available' | 'reserved' | 'adopted';
type RequestType = 'adoption' | 'sponsorship' | 'volunteer';
type RequestStatus = 'new' | 'contacted' | 'approved' | 'rejected';

interface AnimalRow {
  id: number;
  name: string;
  species: Species;
  sex: 'male' | 'female';
  size: Size;
  age_group: AgeGroup;
  age_text: string;
  description: string;
  good_with_dogs: number | null;
  good_with_cats: number | null;
  good_with_kids: number | null;
  status: AnimalStatus;
  urgent: number;
  photo_key: string | null;
  arrived_at: string | null;
  created_at: string;
  updated_at: string;
}

const SPECIES: Species[] = ['dog', 'cat'];
const SIZES: Size[] = ['small', 'medium', 'large'];
const AGE_GROUPS: AgeGroup[] = ['puppy', 'adult', 'senior'];
const ANIMAL_STATUSES: AnimalStatus[] = ['available', 'reserved', 'adopted'];
const REQUEST_TYPES: RequestType[] = ['adoption', 'sponsorship', 'volunteer'];
const REQUEST_STATUSES: RequestStatus[] = ['new', 'contacted', 'approved', 'rejected'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** Convierte una fila de D1 en el objeto que espera la web. */
function toAnimal(row: AnimalRow) {
  const flag = (v: number | null) => (v === null ? null : v === 1);
  return {
    id: row.id,
    name: row.name,
    species: row.species,
    sex: row.sex,
    size: row.size,
    ageGroup: row.age_group,
    ageText: row.age_text,
    description: row.description,
    goodWithDogs: flag(row.good_with_dogs),
    goodWithCats: flag(row.good_with_cats),
    goodWithKids: flag(row.good_with_kids),
    status: row.status,
    urgent: row.urgent === 1,
    photoUrl: row.photo_key ? `/api/photos/${encodeURIComponent(row.photo_key)}` : null,
    arrivedAt: row.arrived_at,
    updatedAt: row.updated_at,
  };
}

async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, 'El cuerpo de la petición no es JSON válido');
  }
}

function text(value: unknown, field: string, { required = true, max = 2000 } = {}): string {
  const v = typeof value === 'string' ? value.trim() : '';
  if (required && !v) throw new HttpError(400, `Falta el campo «${field}»`);
  if (v.length > max) throw new HttpError(400, `El campo «${field}» es demasiado largo`);
  return v;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new HttpError(400, `Valor no válido para «${field}»`);
  }
  return value as T;
}

function triState(value: unknown): number | null {
  if (value === true) return 1;
  if (value === false) return 0;
  return null;
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Comparación en tiempo constante para la clave del backoffice. */
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Corta con 429 si esta IP ha superado el límite (no hace nada si falta el binding). */
async function rateLimit(limiter: RateLimit | undefined, request: Request, message: string): Promise<void> {
  if (!limiter) return;
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const { success } = await limiter.limit({ key: ip });
  if (!success) throw new HttpError(429, message);
}

// ---------- Sesión del backoffice ----------
// Tras entrar con la clave, el navegador guarda una cookie firmada (HMAC-SHA256) que el JavaScript
// de la página no puede leer (HttpOnly) y que solo se envía a /api/admin desde esta web (SameSite=Strict).
// La firma se deriva de ADMIN_PASSWORD: cambiar la clave cierra todas las sesiones abiertas.

const SESSION_COOKIE = 'apanot_sesion';
const SESSION_HOURS = 8;

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

function sessionKey(env: Env): Promise<CryptoKey> {
  const raw = new TextEncoder().encode(`apanot-sesion:${env.ADMIN_PASSWORD}`);
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function createSession(env: Env): Promise<string> {
  const body = b64url(new TextEncoder().encode(JSON.stringify({ exp: Date.now() + SESSION_HOURS * 3600e3 })));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await sessionKey(env), new TextEncoder().encode(body)));
  return `${body}.${b64url(sig)}`;
}

async function validSession(request: Request, env: Env): Promise<boolean> {
  const cookie = request.headers.get('cookie') ?? '';
  const value = cookie.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  const [body, sig] = (value ?? '').split('.');
  if (!body || !sig) return false;
  try {
    const ok = await crypto.subtle.verify('HMAC', await sessionKey(env), unb64url(sig), new TextEncoder().encode(body));
    if (!ok) return false;
    const { exp } = JSON.parse(new TextDecoder().decode(unb64url(body))) as { exp: number };
    return typeof exp === 'number' && Date.now() < exp;
  } catch {
    return false;
  }
}

function sessionCookie(value: string, maxAge: number): string {
  return `${SESSION_COOKIE}=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

/** Las peticiones que cambian datos tienen que venir de esta misma web (defensa extra contra CSRF). */
function requireSameOrigin(request: Request, url: URL): void {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) throw new HttpError(403, 'Origen no permitido');
}

async function requireAdmin(request: Request, env: Env): Promise<void> {
  if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'Falta configurar ADMIN_PASSWORD');
  if (!(await validSession(request, env))) throw new HttpError(401, 'La sesión ha caducado. Vuelve a entrar.');
}

function parseAnimalBody(body: Record<string, unknown>) {
  return {
    name: text(body['name'], 'nombre', { max: 60 }),
    species: oneOf(body['species'], SPECIES, 'especie'),
    sex: oneOf(body['sex'], ['male', 'female'] as const, 'sexo'),
    size: oneOf(body['size'], SIZES, 'tamaño'),
    ageGroup: oneOf(body['ageGroup'], AGE_GROUPS, 'edad'),
    ageText: text(body['ageText'], 'edad aproximada', { required: false, max: 40 }),
    description: text(body['description'], 'descripción', { required: false, max: 2000 }),
    goodWithDogs: triState(body['goodWithDogs']),
    goodWithCats: triState(body['goodWithCats']),
    goodWithKids: triState(body['goodWithKids']),
    status: oneOf(body['status'] ?? 'available', ANIMAL_STATUSES, 'estado'),
    urgent: body['urgent'] === true ? 1 : 0,
    arrivedAt: text(body['arrivedAt'], 'fecha de llegada', { required: false, max: 10 }) || null,
  };
}

async function getAnimal(env: Env, id: number): Promise<AnimalRow> {
  const row = await env.DB.prepare('SELECT * FROM animals WHERE id = ?').bind(id).first<AnimalRow>();
  if (!row) throw new HttpError(404, 'Animal no encontrado');
  return row;
}

async function route(request: Request, env: Env, url: URL, ctx: ExecutionContext): Promise<Response> {
  const { pathname } = url;
  const method = request.method;
  const parts = pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);

  // ---------- Público ----------
  if (method === 'GET' && parts[0] === 'config' && parts.length === 1) {
    return json({ demo: env.DEMO_MODE === 'true' });
  }

  if (method === 'GET' && parts[0] === 'animals' && parts.length === 1) {
    const where: string[] = [];
    const params: unknown[] = [];
    const species = url.searchParams.get('species');
    const size = url.searchParams.get('size');
    const age = url.searchParams.get('age');
    const includeAdopted = url.searchParams.get('includeAdopted') === 'true';
    if (species) { where.push('species = ?'); params.push(oneOf(species, SPECIES, 'especie')); }
    if (size) { where.push('size = ?'); params.push(oneOf(size, SIZES, 'tamaño')); }
    if (age) { where.push('age_group = ?'); params.push(oneOf(age, AGE_GROUPS, 'edad')); }
    if (!includeAdopted) where.push("status != 'adopted'");
    const sql = `SELECT * FROM animals ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
                 ORDER BY urgent DESC, CASE status WHEN 'available' THEN 0 WHEN 'reserved' THEN 1 ELSE 2 END, arrived_at ASC`;
    const { results } = await env.DB.prepare(sql).bind(...params).all<AnimalRow>();
    return json(results.map(toAnimal));
  }

  if (method === 'GET' && parts[0] === 'animals' && parts.length === 2) {
    const id = Number(parts[1]);
    if (!Number.isInteger(id)) throw new HttpError(400, 'Id no válido');
    return json(toAnimal(await getAnimal(env, id)));
  }

  if (method === 'GET' && parts[0] === 'photos' && parts.length === 2) {
    const object = await env.PHOTOS.get(decodeURIComponent(parts[1]));
    if (!object) throw new HttpError(404, 'Foto no encontrada');
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('cache-control', 'public, max-age=86400');
    return new Response(object.body, { headers });
  }

  if (method === 'POST' && parts[0] === 'requests' && parts.length === 1) {
    const body = await readJson<Record<string, unknown>>(request);
    if (body['website']) return json({ ok: true }); // campo trampa contra bots
    await rateLimit(env.FORM_LIMITER, request, 'Has enviado varias solicitudes seguidas. Espera un minuto y vuelve a intentarlo.');
    if (body['consent'] !== true) throw new HttpError(400, 'Hace falta aceptar la política de privacidad');
    const type = oneOf(body['type'], REQUEST_TYPES, 'tipo');
    const name = text(body['name'], 'nombre', { max: 100 });
    const email = text(body['email'], 'correo', { max: 120 });
    if (!isEmail(email)) throw new HttpError(400, 'El correo no parece válido');
    const phone = text(body['phone'], 'teléfono', { required: type === 'adoption', max: 30 });
    const message = text(body['message'], 'mensaje', { required: false, max: 2000 });
    let animalId: number | null = null;
    let animalName: string | null = null;
    if (body['animalId'] !== undefined && body['animalId'] !== null) {
      animalId = Number(body['animalId']);
      const animal = await getAnimal(env, animalId);
      animalName = animal.name;
      if (animal.status === 'adopted') throw new HttpError(409, `${animal.name} ya ha sido adoptado`);
    }
    const answers = typeof body['answers'] === 'object' && body['answers'] !== null ? body['answers'] : {};
    const data = JSON.stringify(answers);
    if (data.length > 5000) throw new HttpError(400, 'Demasiados datos en el cuestionario');
    const res = await env.DB.prepare(
      'INSERT INTO requests (animal_id, type, name, email, phone, message, data) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
    ).bind(animalId, type, name, email, phone, message, data).first<{ id: number }>();
    ctx.waitUntil(avisarSolicitud(env, url.origin, { id: res?.id, type, name, email, phone, message, animalName, answers }));
    return json({ ok: true, id: res?.id }, 201);
  }

  // ---------- Backoffice ----------
  if (parts[0] === 'admin') {
    await rateLimit(env.ADMIN_LIMITER, request, 'Demasiados intentos. Espera un minuto.');
    requireSameOrigin(request, url);

    if (method === 'POST' && parts[1] === 'login' && parts.length === 2) {
      if (!env.ADMIN_PASSWORD) throw new HttpError(503, 'Falta configurar ADMIN_PASSWORD');
      const body = await readJson<Record<string, unknown>>(request);
      const password = typeof body['password'] === 'string' ? body['password'] : '';
      if (!password || !safeEqual(password, env.ADMIN_PASSWORD)) throw new HttpError(401, 'Clave incorrecta');
      const res = json({ ok: true });
      res.headers.append('set-cookie', sessionCookie(await createSession(env), SESSION_HOURS * 3600));
      return res;
    }

    if (method === 'POST' && parts[1] === 'logout' && parts.length === 2) {
      const res = json({ ok: true });
      res.headers.append('set-cookie', sessionCookie('', 0));
      return res;
    }

    await requireAdmin(request, env);

    if (method === 'GET' && parts[1] === 'session' && parts.length === 2) {
      return json({ ok: true });
    }

    if (parts[1] === 'animals') {
      if (method === 'GET' && parts.length === 2) {
        const { results } = await env.DB.prepare('SELECT * FROM animals ORDER BY updated_at DESC').all<AnimalRow>();
        return json(results.map(toAnimal));
      }
      if (method === 'POST' && parts.length === 2) {
        const a = parseAnimalBody(await readJson(request));
        const row = await env.DB.prepare(
          `INSERT INTO animals (name, species, sex, size, age_group, age_text, description, good_with_dogs, good_with_cats, good_with_kids, status, urgent, arrived_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
        ).bind(a.name, a.species, a.sex, a.size, a.ageGroup, a.ageText, a.description, a.goodWithDogs, a.goodWithCats, a.goodWithKids, a.status, a.urgent, a.arrivedAt)
          .first<AnimalRow>();
        return json(toAnimal(row!), 201);
      }
      const id = Number(parts[2]);
      if (!Number.isInteger(id)) throw new HttpError(400, 'Id no válido');

      if (method === 'PUT' && parts.length === 3) {
        await getAnimal(env, id);
        const a = parseAnimalBody(await readJson(request));
        const row = await env.DB.prepare(
          `UPDATE animals SET name = ?, species = ?, sex = ?, size = ?, age_group = ?, age_text = ?, description = ?,
             good_with_dogs = ?, good_with_cats = ?, good_with_kids = ?, status = ?, urgent = ?, arrived_at = ?, updated_at = datetime('now')
           WHERE id = ? RETURNING *`,
        ).bind(a.name, a.species, a.sex, a.size, a.ageGroup, a.ageText, a.description, a.goodWithDogs, a.goodWithCats, a.goodWithKids, a.status, a.urgent, a.arrivedAt, id)
          .first<AnimalRow>();
        return json(toAnimal(row!));
      }

      if (method === 'DELETE' && parts.length === 3) {
        const animal = await getAnimal(env, id);
        if (animal.photo_key) await env.PHOTOS.delete(animal.photo_key);
        await env.DB.prepare('DELETE FROM animals WHERE id = ?').bind(id).run();
        return json({ ok: true });
      }

      if (method === 'POST' && parts[3] === 'photo' && parts.length === 4) {
        const animal = await getAnimal(env, id);
        const form = await request.formData();
        const file = form.get('photo');
        if (!(file instanceof File)) throw new HttpError(400, 'Falta la foto');
        if (!PHOTO_TYPES.includes(file.type)) throw new HttpError(415, 'La foto debe ser JPG, PNG o WEBP');
        if (file.size > MAX_PHOTO_BYTES) throw new HttpError(413, 'La foto no puede pasar de 5 MB');
        const ext = file.type.split('/')[1];
        const key = `animals/${id}-${crypto.randomUUID()}.${ext}`;
        await env.PHOTOS.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
        if (animal.photo_key) await env.PHOTOS.delete(animal.photo_key);
        const row = await env.DB.prepare(
          "UPDATE animals SET photo_key = ?, updated_at = datetime('now') WHERE id = ? RETURNING *",
        ).bind(key, id).first<AnimalRow>();
        return json(toAnimal(row!));
      }
    }

    if (parts[1] === 'requests') {
      if (method === 'GET' && parts.length === 2) {
        const status = url.searchParams.get('status');
        const sql = `SELECT r.*, a.name AS animal_name FROM requests r LEFT JOIN animals a ON a.id = r.animal_id
                     ${status ? 'WHERE r.status = ?' : ''} ORDER BY r.created_at DESC LIMIT 200`;
        const stmt = env.DB.prepare(sql);
        const { results } = await (status ? stmt.bind(oneOf(status, REQUEST_STATUSES, 'estado')) : stmt).all<Record<string, unknown>>();
        return json(results.map((r) => ({
          id: r['id'],
          animalId: r['animal_id'],
          animalName: r['animal_name'],
          type: r['type'],
          name: r['name'],
          email: r['email'],
          phone: r['phone'],
          message: r['message'],
          answers: JSON.parse(String(r['data'] ?? '{}')),
          status: r['status'],
          createdAt: r['created_at'],
        })));
      }
      if (method === 'PATCH' && parts.length === 3) {
        const id = Number(parts[2]);
        const body = await readJson<Record<string, unknown>>(request);
        const status = oneOf(body['status'], REQUEST_STATUSES, 'estado');
        const res = await env.DB.prepare('UPDATE requests SET status = ? WHERE id = ?').bind(status, id).run();
        if (!res.meta.changes) throw new HttpError(404, 'Solicitud no encontrada');
        return json({ ok: true });
      }
    }
  }

  throw new HttpError(404, 'Ruta no encontrada');
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/robots.txt') return robotsTxt(env, url);
    if (url.pathname === '/sitemap.xml') return sitemapXml(env, url);
    const ficha = url.pathname.match(/^\/animales\/(\d+)\/?$/);
    if (ficha && request.method === 'GET') return noIndexInDemo(env, await animalPage(request, env, url, Number(ficha[1])));
    if (!url.pathname.startsWith('/api/')) return noIndexInDemo(env, await env.ASSETS.fetch(request));
    try {
      return await route(request, env, url, ctx);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: 'Error interno' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;

/**
 * Ficha pública de un animal: la misma web Angular, pero con título, descripción e imagen
 * del animal en las etiquetas <meta>, para que se vea bien al compartir el enlace (WhatsApp, Facebook)
 * y en Google. Si algo falla, se sirve la página tal cual.
 */
async function animalPage(request: Request, env: Env, url: URL, id: number): Promise<Response> {
  const page = await env.ASSETS.fetch(request);
  try {
    const row = await env.DB.prepare('SELECT * FROM animals WHERE id = ?').bind(id).first<AnimalRow>();
    if (!row) return page;
    const a = toAnimal(row);
    const female = a.sex === 'female';
    const kind = a.species === 'dog' ? (female ? 'Perra' : 'Perro') : (female ? 'Gata' : 'Gato');
    const status = a.status === 'adopted' ? ` (ya ${female ? 'adoptada' : 'adoptado'})` : a.status === 'reserved' ? ' (reservado)' : '';
    const title = `${a.name}${status} · ${kind} en adopción · APANOT`;
    const summary = a.description.replace(/\s+/g, ' ').trim();
    const description = summary.length > 160 ? summary.slice(0, 157).trimEnd() + '…' : summary ||
      `${a.name} busca hogar en el refugio APANOT de Icod de los Vinos (Tenerife).`;
    const pageUrl = `${url.origin}/animales/${id}`;
    const image = a.photoUrl ? url.origin + a.photoUrl : null;
    const setContent = (value: string) => ({ element: (el: Element) => { el.setAttribute('content', value); } });
    return new HTMLRewriter()
      .on('title', { element: (el) => { el.setInnerContent(title); } })
      .on('meta[name="description"]', setContent(description))
      .on('meta[property="og:title"]', setContent(title))
      .on('meta[property="og:description"]', setContent(description))
      .on('head', {
        element: (el) => {
          el.append(`<link rel="canonical" href="${pageUrl}">`, { html: true });
          el.append(`<meta property="og:url" content="${pageUrl}">`, { html: true });
          if (image) {
            el.append(`<meta property="og:image" content="${image}">`, { html: true });
            el.append('<meta name="twitter:card" content="summary_large_image">', { html: true });
          }
        },
      })
      .transform(page);
  } catch (err) {
    console.error(err);
    return page;
  }
}

const REQUEST_LABELS: Record<RequestType, string> = {
  adoption: 'Adopción',
  sponsorship: 'Apadrinamiento',
  volunteer: 'Voluntariado',
};

/** Manda a AVISO_EMAIL un resumen de la solicitud nueva. Si falta la configuración, no hace nada. */
async function avisarSolicitud(
  env: Env,
  origin: string,
  r: { id?: number; type: RequestType; name: string; email: string; phone: string; message: string; animalName: string | null; answers: object },
): Promise<void> {
  if (!env.AVISOS || !env.AVISO_EMAIL) return;
  const tipo = REQUEST_LABELS[r.type];
  const respuestas = Object.entries(r.answers as Record<string, unknown>)
    .filter(([, v]) => v !== '' && v !== null && v !== undefined)
    .map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`);
  const lineas = [
    `Nueva solicitud de ${tipo.toLowerCase()}${r.animalName ? ` para ${r.animalName}` : ''}.`,
    '',
    `Nombre: ${r.name}`,
    `Correo: ${r.email}`,
    ...(r.phone ? [`Teléfono: ${r.phone}`] : []),
    ...(r.message ? ['', 'Mensaje:', r.message] : []),
    ...(respuestas.length ? ['', 'Cuestionario:', ...respuestas] : []),
    '',
    `Ver y gestionar en el backoffice: ${origin}/admin/solicitudes`,
    'Responde a este correo para escribir directamente a la persona.',
  ];
  try {
    await env.AVISOS.send({
      from: { email: env.AVISO_REMITENTE || 'avisos@olivercedres.es', name: 'APANOT · Solicitudes' },
      to: env.AVISO_EMAIL,
      replyTo: r.email,
      subject: `${tipo}${r.animalName ? ` · ${r.animalName}` : ''}: ${r.name}`,
      text: lineas.join('\n'),
    });
  } catch (err) {
    console.error('No se pudo enviar el aviso de la solicitud', r.id, err);
  }
}

// ---------- Buscadores ----------
// En modo demostración (animales de ejemplo) nada se indexa: así Google no muestra animales
// ficticios con el nombre del refugio. Al poner DEMO_MODE a "false", la web se abre a los buscadores.

const isDemo = (env: Env) => env.DEMO_MODE === 'true';

/** Añade X-Robots-Tag: noindex a las páginas mientras la web esté en modo demostración. */
function noIndexInDemo(env: Env, res: Response): Response {
  if (!isDemo(env) || !(res.headers.get('content-type') ?? '').includes('text/html')) return res;
  const out = new Response(res.body, res);
  out.headers.set('x-robots-tag', 'noindex, nofollow');
  return out;
}

function robotsTxt(env: Env, url: URL): Response {
  const body = isDemo(env)
    ? ['# Versión de demostración: las páginas llevan noindex.', 'User-agent: *', 'Allow: /', '']
    : ['User-agent: *', 'Disallow: /admin', 'Disallow: /api/', '', `Sitemap: ${url.origin}/sitemap.xml`, ''];
  return new Response(body.join('\n'), {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

/** Sitemap con las páginas públicas y la ficha de cada animal que sigue buscando hogar. */
async function sitemapXml(env: Env, url: URL): Promise<Response> {
  if (isDemo(env)) return new Response('No disponible en la versión de demostración', { status: 404 });
  const { results } = await env.DB.prepare(
    "SELECT id, updated_at FROM animals WHERE status != 'adopted' ORDER BY id",
  ).all<{ id: number; updated_at: string }>();
  const entry = (path: string, lastmod?: string) =>
    `  <url><loc>${url.origin}${path}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}</url>`;
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry('/'),
    entry('/animales'),
    entry('/ayudar'),
    ...results.map((a) => entry(`/animales/${a.id}`, a.updated_at)),
    '</urlset>',
    '',
  ].join('\n');
  return new Response(xml, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
