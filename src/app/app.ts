import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, filter, map, of } from 'rxjs';
import { ApiService } from './core/api';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <a class="skip" href="#contenido">Saltar al contenido</a>

    @if (demo()) {
      <p class="demo-bar">Versión de demostración con animales de ejemplo · preparada como regalo para APANOT</p>
    }

    @if (!isAdmin()) {
      <header class="site-header">
        <div class="wrap header-row">
          <a routerLink="/" class="brand" aria-label="APANOT, inicio">
            <img src="favicon.svg" alt="" width="36" height="36">
            <span>APANOT</span>
          </a>
          <button class="menu-btn" type="button" [attr.aria-expanded]="menuOpen()" aria-controls="menu" (click)="menuOpen.set(!menuOpen())">
            Menú
          </button>
          <nav id="menu" class="menu" [class.open]="menuOpen()" aria-label="Principal">
            <a routerLink="/animales" routerLinkActive="active">Adopta</a>
            <a routerLink="/ayudar" routerLinkActive="active">Cómo ayudar</a>
            <a routerLink="/ayudar" fragment="voluntariado">Voluntariado</a>
            <a class="btn btn-small" routerLink="/ayudar" fragment="donar">Donar</a>
          </nav>
        </div>
      </header>
    }

    <main id="contenido">
      <router-outlet />
    </main>

    @if (!isAdmin()) {
      <footer class="site-footer">
        <div class="wrap footer-grid">
          <div>
            <p class="footer-brand">APANOT Tenerife</p>
            <p>Asociación protectora de animales. Refugio sacrificio cero en Llanito Perera, Icod de los Vinos.</p>
          </div>
          <div>
            <p class="footer-title">Visitas</p>
            <p>Martes 14:00–18:00 y jueves 10:00–14:00 con cita.<br>Domingos 10:00–15:00.</p>
          </div>
          <div>
            <p class="footer-title">Contacto</p>
            <p>
              <a href="mailto:apanotenerife@hotmail.com">apanotenerife&#64;hotmail.com</a><br>
              <a href="tel:+34922121447">922 12 14 47</a><br>
              Cam. Pino Valois, 27 · Icod de los Vinos
            </p>
          </div>
        </div>
        <div class="wrap footer-bottom">
          <span>© APANOT Tenerife</span>
          <span>Web hecha por <a href="https://olivercedres.es/">Oliver Cedres</a></span>
          <a routerLink="/admin">Acceso voluntarios</a>
        </div>
      </footer>
    }
  `,
})
export class App {
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);

  readonly menuOpen = signal(false);
  readonly demo = toSignal(this.api.config().pipe(map((c) => c.demo), catchError(() => of(false))), { initialValue: false });
  readonly isAdmin = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => {
        this.menuOpen.set(false);
        return e.urlAfterRedirects.startsWith('/admin');
      }),
    ),
    { initialValue: false },
  );
}
