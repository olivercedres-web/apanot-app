import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="bar">
      <div class="wrap row">
        <a routerLink="/admin" class="brand">APANOT · Backoffice</a>
        <nav aria-label="Backoffice">
          <a routerLink="/admin/animales" routerLinkActive="active">Animales</a>
          <a routerLink="/admin/solicitudes" routerLinkActive="active">Solicitudes</a>
          <a routerLink="/" target="_blank">Ver web ↗</a>
          <button type="button" class="btn btn-small btn-line" (click)="logout()">Salir</button>
        </nav>
      </div>
    </header>
    <div class="wrap content">
      <router-outlet />
    </div>
  `,
  styles: `
    .bar { background: var(--verde-osc); color: #fff; }
    .row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.8rem; padding: 0.9rem 0; }
    .brand { color: #fff; text-decoration: none; font-family: var(--serif); font-weight: 700; font-size: 1.2rem; }
    nav { display: flex; flex-wrap: wrap; align-items: center; gap: 1.2rem; }
    nav a { color: #d7e5df; text-decoration: none; font-weight: 600; }
    nav a.active { color: #fff; text-decoration: underline; text-underline-offset: 6px; }
    .btn-line { color: #fff; border-color: #fff; }
    .btn-line:hover { background: rgba(255, 255, 255, 0.12); border-color: #fff; }
    .content { padding: 2rem 0 4rem; }
  `,
})
export class AdminShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  logout(): void {
    this.auth.logout().subscribe(() => this.router.navigateByUrl('/admin/entrar'));
  }
}
