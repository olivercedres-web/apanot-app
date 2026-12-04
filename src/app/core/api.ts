import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, from, switchMap } from 'rxjs';
import { AdoptionRequest, Animal, AnimalFilters, AnimalInput, NewRequest, RequestStatus } from './models';

/** Acceso a la API pública y del backoffice (`/api`). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  config(): Observable<{ demo: boolean }> {
    return this.http.get<{ demo: boolean }>('/api/config');
  }

  animals(filters: AnimalFilters = {}): Observable<Animal[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<Animal[]>('/api/animals', { params });
  }

  animal(id: number): Observable<Animal> {
    return this.http.get<Animal>(`/api/animals/${id}`);
  }

  sendRequest(request: NewRequest): Observable<{ ok: boolean; id: number }> {
    return this.http.post<{ ok: boolean; id: number }>('/api/requests', request);
  }

  // ----- Backoffice -----
  login(password: string): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>('/api/admin/login', { password });
  }

  logout(): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>('/api/admin/logout', {});
  }

  session(): Observable<{ ok: boolean }> {
    return this.http.get<{ ok: boolean }>('/api/admin/session');
  }

  adminAnimals(): Observable<Animal[]> {
    return this.http.get<Animal[]>('/api/admin/animals');
  }

  createAnimal(input: AnimalInput): Observable<Animal> {
    return this.http.post<Animal>('/api/admin/animals', input);
  }

  updateAnimal(id: number, input: AnimalInput): Observable<Animal> {
    return this.http.put<Animal>(`/api/admin/animals/${id}`, input);
  }

  deleteAnimal(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`/api/admin/animals/${id}`);
  }

  /** Sube la foto ya reducida en el navegador (máx. 1600 px), para que la web pública cargue rápido. */
  uploadPhoto(id: number, file: File): Observable<Animal> {
    return from(shrinkPhoto(file)).pipe(
      switchMap((photo) => {
        const form = new FormData();
        form.append('photo', photo);
        return this.http.post<Animal>(`/api/admin/animals/${id}/photo`, form);
      }),
    );
  }

  requests(status?: RequestStatus): Observable<AdoptionRequest[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<AdoptionRequest[]>('/api/admin/requests', { params });
  }

  updateRequestStatus(id: number, status: RequestStatus): Observable<{ ok: boolean }> {
    return this.http.patch<{ ok: boolean }>(`/api/admin/requests/${id}`, { status });
  }
}

const MAX_PHOTO_SIDE = 1600;

/**
 * Reduce la foto a MAX_PHOTO_SIDE px por el lado largo y la pasa a JPEG.
 * createImageBitmap respeta la orientación EXIF de las fotos del móvil.
 * Si algo falla o el resultado no es más ligero, se sube el archivo original.
 */
async function shrinkPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff'; // fondo blanco para PNG con transparencia
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/** Saca un mensaje legible de un error de la API. */
export function errorMessage(err: unknown): string {
  const e = err as { error?: { error?: string }; status?: number };
  if (e?.error?.error) return e.error.error;
  if (e?.status === 0) return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  return 'Algo ha fallado. Inténtalo de nuevo en un momento.';
}
