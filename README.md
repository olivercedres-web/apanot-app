# APANOT · Web y backoffice para un refugio de animales

Web pública y panel de gestión para **APANOT Tenerife**, una asociación de voluntarios que lleva más de 20 años cuidando unos 150 perros y gatos en su refugio de Icod de los Vinos (Tenerife).

Es un proyecto solidario: se ofrece al refugio sin coste. Mientras el refugio no lo revise, funciona en **modo demostración** con animales de ejemplo.

**Demo en vivo:** https://apanot-app.olivercedres-web.workers.dev

> **EN** · Public website and admin panel for a no-kill animal shelter in Tenerife (Spain). Built with **Angular** (standalone components, signals, new control flow, zoneless) and a **TypeScript API on Cloudflare Workers** with **D1** (SQLite) and **R2** (photos). Pro bono project. Live demo: https://apanot-app.olivercedres-web.workers.dev

## Qué hace

**Web pública**
- Listado de animales en adopción con filtros por especie, tamaño y edad; los urgentes y los que llevan más tiempo aparecen primero.
- Ficha de cada animal con su compatibilidad (perros, gatos, niños) y el **cuestionario previo de adopción**.
- Páginas para apadrinar, hacerse voluntario los domingos y donar, con formularios que llegan al backoffice.

**Backoffice para voluntarios** (`/admin`)
- Acceso con clave.
- Alta y edición de animales, subida de fotos y cambio de estado (en adopción, reservado, adoptado).
- Bandeja de solicitudes de adopción, apadrinamiento y voluntariado, con su estado (nueva, contactada, aprobada, descartada).

## Tecnología

| Parte | Tecnología |
| --- | --- |
| Frontend | Angular 21 · TypeScript · standalone components · signals · `@if` / `@for` · reactive forms · lazy routes · sin Zone.js |
| API | Cloudflare Workers (TypeScript), rutas REST en `/api` |
| Datos | Cloudflare D1 (SQLite) · esquema en `worker/schema.sql` |
| Fotos | Cloudflare R2 |
| Despliegue | Un solo Worker sirve la web (assets) y la API |

```
src/app/
  core/      modelos, servicio de API, sesión del backoffice (signals + interceptor + guard)
  shared/    tarjeta y foto de animal, formulario de solicitud
  pages/     web pública (inicio, listado, ficha, cómo ayudar)
  admin/     backoffice (login, animales, ficha, solicitudes)
worker/
  index.ts   API
  schema.sql esquema D1
  seed.sql   animales de ejemplo
```

## Arrancarlo en local

Requisitos: Node.js 20 o superior.

```bash
npm install
cp .dev.vars.example .dev.vars        # y cambia la clave del backoffice
npm run db:init                       # crea la base de datos local con animales de ejemplo
npm run dev:api                       # terminal 1: compila la web y arranca la API en http://localhost:8787
npm start                             # terminal 2: web en http://localhost:4200
```

El backoffice está en `http://localhost:4200/admin` con la clave de `.dev.vars`.

## Publicarlo en Cloudflare

```bash
npx wrangler login
npx wrangler d1 create apanot          # copia el database_id en wrangler.jsonc
npx wrangler r2 bucket create apanot-fotos
npm run db:init:remote
npx wrangler secret put ADMIN_PASSWORD
npm run deploy
```

**Ponerla en marcha de verdad** (cuando el refugio la revise):

1. En `wrangler.jsonc`, cambia `"DEMO_MODE": "true"` a `"false"` y vuelve a publicar. Con eso desaparece el aviso de demostración,
   las páginas dejan de llevar `noindex` y se publican `/robots.txt` y `/sitemap.xml` con la ficha de cada animal en adopción.
2. Para recibir un correo con cada solicitud: activa Email Routing en el dominio, verifica la dirección del refugio
   y guárdala con `npx wrangler secret put AVISO_EMAIL`.

## Próximos pasos

- Revisarlo con APANOT y cargar sus animales y fotos reales.
- Cuentas individuales para cada voluntario en lugar de una clave compartida (por ejemplo, con Cloudflare Access).
- Política de privacidad y textos legales con los datos de la asociación.

## Licencia

MIT. Hecho por [Oliver Cedres](https://olivercedres.es).
