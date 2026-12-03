import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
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
    return this.http.post<{ ok: boolean }>('/api/admin/login', {}, { headers: { authorization: `Bearer ${password}` } });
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

  uploadPhoto(id: number, file: File): Observable<Animal> {
    const form = new FormData();
    form.append('photo', file);
    return this.http.post<Animal>(`/api/admin/animals/${id}/photo`, form);
  }

  requests(status?: RequestStatus): Observable<AdoptionRequest[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<AdoptionRequest[]>('/api/admin/requests', { params });
  }

  updateRequestStatus(id: number, status: RequestStatus): Observable<{ ok: boolean }> {
    return this.http.patch<{ ok: boolean }>(`/api/admin/requests/${id}`, { status });
  }
}

/** Saca un mensaje legible de un error de la API. */
export function errorMessage(err: unknown): string {
  const e = err as { error?: { error?: string }; status?: number };
  if (e?.error?.error) return e.error.error;
  if (e?.status === 0) return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  return 'Algo ha fallado. Inténtalo de nuevo en un momento.';
}
