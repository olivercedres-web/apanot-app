import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="section">
      <div class="wrap">
        <h1>Esta página se ha escapado</h1>
        <p>No la encontramos. <a routerLink="/">Vuelve al inicio</a> o <a routerLink="/animales">mira quién busca hogar</a>.</p>
      </div>
    </section>
  `,
})
export class NotFoundPage {}
