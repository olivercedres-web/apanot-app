import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, map, of, tap, throwError } from 'rxjs';
import { ApiService } from './api';

/**
 * Sesión del backoffice. La clave solo viaja al entrar: el servidor responde con una cookie firmada
 * (HttpOnly, el JavaScript de la página no puede leerla) que dura 8 horas y que el navegador envía
 * solo a /api/admin. Aquí únicamente se recuerda si hay sesión, para pintar la interfaz.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  /** null = todavía no se ha preguntado al servidor. */
  private readonly state = signal<boolean | null>(null);

  readonly isLoggedIn = computed(() => this.state() === true);

  constructor() {
    // Versiones anteriores guardaban la clave en sessionStorage: se borra si queda alguna.
    try {
      sessionStorage.removeItem('apanot-admin');
    } catch {
      /* navegador sin almacenamiento */
    }
  }

  login(password: string) {
    return this.api.login(password).pipe(tap(() => this.state.set(true)));
  }

  logout(): Observable<unknown> {
    this.state.set(false);
    return this.api.logout().pipe(catchError(() => of(null)));
  }

  /** Marca la sesión como cerrada (por ejemplo, porque ha caducado). */
  expire(): void {
    this.state.set(false);
  }

  /** ¿Sigue abierta la sesión? Pregunta al servidor la primera vez (al recargar la página). */
  check(): Observable<boolean> {
    const known = this.state();
    if (known !== null) return of(known);
    return this.api.session().pipe(
      map(() => true),
      catchError(() => of(false)),
      tap((ok) => this.state.set(ok)),
    );
  }
}

/** Si una llamada del backoffice responde 401, la sesión ha caducado: vuelve a la pantalla de entrar. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/admin/') || req.url.endsWith('/login') || req.url.endsWith('/session')) return next(req);
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        auth.expire();
        router.navigateByUrl('/admin/entrar');
      }
      return throwError(() => err);
    }),
  );
};

export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).check().pipe(map((ok) => (ok ? true : router.parseUrl('/admin/entrar'))));
};
