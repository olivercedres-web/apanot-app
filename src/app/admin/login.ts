import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth';

@Component({
  selector: 'app-admin-login',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="login">
      <div class="card box">
        <p class="eyebrow">Backoffice</p>
        <h1>Acceso voluntarios</h1>
        <form class="form" (ngSubmit)="submit()">
          <label class="field">
            <span>Clave</span>
            <input type="password" name="password" [(ngModel)]="password" autocomplete="current-password" required />
          </label>
          @if (error()) { <p class="alert alert-error" role="alert">{{ error() }}</p> }
          <button class="btn btn-green" type="submit" [disabled]="sending() || !password">{{ sending() ? 'Entrando…' : 'Entrar' }}</button>
        </form>
        <a routerLink="/" class="back">← Volver a la web</a>
      </div>
    </section>
  `,
  styles: `
    .login { min-height: 80vh; display: grid; place-items: center; padding: 2rem 1rem; }
    .box { width: min(420px, 100%); }
    h1 { font-size: 2rem; }
    .back { display: inline-block; margin-top: 1rem; font-size: 0.9rem; }
  `,
})
export class AdminLoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  password = '';
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    if (!this.password) return;
    this.sending.set(true);
    this.error.set(null);
    this.auth.login(this.password).subscribe({
      next: () => this.router.navigateByUrl('/admin'),
      error: (err) => {
        this.sending.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
