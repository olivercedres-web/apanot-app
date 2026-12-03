import { HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { tap } from 'rxjs';
import { ApiService } from './api';

const STORAGE_KEY = 'apanot-admin';

function readStored(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Sesión del backoffice. La clave se guarda solo en sessionStorage (se borra al cerrar la pestaña)
 * y se envía como Bearer en las llamadas a /api/admin.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly token = signal<string | null>(readStored());

  readonly isLoggedIn = computed(() => this.token() !== null);

  currentToken(): string | null {
    return this.token();
  }

  login(password: string) {
    return this.api.login(password).pipe(
      tap(() => {
        this.token.set(password);
        try {
          sessionStorage.setItem(STORAGE_KEY, password);
        } catch {
          /* navegador sin almacenamiento: la sesión dura lo que la página */
        }
      }),
    );
  }

  logout(): void {
    this.token.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nada que borrar */
    }
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/admin/') || req.headers.has('authorization')) return next(req);
  const token = inject(AuthService).currentToken();
  return next(token ? req.clone({ setHeaders: { authorization: `Bearer ${token}` } }) : req);
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? true : inject(Router).parseUrl('/admin/entrar');
};
