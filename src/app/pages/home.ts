import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ApiService } from '../core/api';
import { Animal } from '../core/models';
import { AnimalCard } from '../shared/animal-card';

@Component({
  selector: 'app-home',
  imports: [RouterLink, AnimalCard],
  template: `
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <p class="eyebrow">Refugio sacrificio cero · Icod de los Vinos</p>
          <h1>Unos 150 perros y gatos esperan una familia.</h1>
          <p class="lead">Somos APANOT, una asociación de voluntarios que lleva más de 20 años cuidando animales abandonados en el norte de Tenerife. Puedes adoptar, apadrinar o venir a pasearlos los domingos.</p>
          <div class="ctas">
            <a class="btn" routerLink="/animales">Ver animales en adopción</a>
            <a class="btn btn-line" routerLink="/ayudar">Otras formas de ayudar</a>
          </div>
        </div>
        <ul class="facts" aria-label="APANOT en cifras">
          <li><b>+20</b> años de refugio</li>
          <li><b>~150</b> perros y gatos</li>
          <li><b>0</b> sacrificios</li>
        </ul>
      </div>
    </section>

    <section class="section section-alt">
      <div class="wrap">
        <div class="head">
          <div>
            <p class="eyebrow">Buscan hogar</p>
            <h2>Te están esperando</h2>
          </div>
          <a routerLink="/animales">Ver todos →</a>
        </div>
        @if (animals() === null) {
          <p class="muted">Cargando animales…</p>
        } @else if (featured().length === 0) {
          <p class="muted">Ahora mismo no podemos mostrar los animales. Escríbenos y te contamos quién busca hogar.</p>
        } @else {
          <div class="cards">
            @for (animal of featured(); track animal.id) {
              <app-animal-card [animal]="animal" />
            }
          </div>
        }
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <p class="eyebrow">Cómo se adopta</p>
        <h2>Cinco pasos, con calma</h2>
        <ol class="steps">
          <li><b>Cuestionario previo.</b> Nos cuentas cómo es tu casa y tu día a día, desde la ficha del animal.</li>
          <li><b>Os conocéis.</b> Quedamos en el refugio para que paséis un rato juntos.</li>
          <li><b>Donativo de 100 €.</b> Cubre vacunas, identificación y parte de los gastos de veterinario.</li>
          <li><b>Contrato de adopción.</b> Puedes leerlo antes, sin compromiso.</li>
          <li><b>Seguimiento.</b> Los voluntarios se interesan por cómo va. La esterilización es obligatoria.</li>
        </ol>
        <p class="muted small">No damos animales para guarda ni para caza.</p>
      </div>
    </section>

    <section class="section section-alt">
      <div class="wrap help-grid">
        <article class="card">
          <h3>Apadrina</h3>
          <p>Con 6 € al mes cubres comida y veterinario de un animal que no puede irse a casa contigo.</p>
          <a routerLink="/ayudar" fragment="apadrina">Cómo apadrinar →</a>
        </article>
        <article class="card">
          <h3>Pasea perros los domingos</h3>
          <p>De 10:00 a 14:00, mayores de edad. Trae agua, crema solar, calzado cómodo y una chaqueta.</p>
          <a routerLink="/ayudar" fragment="voluntariado">Quiero ir →</a>
        </article>
        <article class="card">
          <h3>Dona</h3>
          <p>Desde 1 € al mes con Teaming, o comida, correas, camas y productos de limpieza.</p>
          <a routerLink="/ayudar" fragment="donar">Formas de donar →</a>
        </article>
      </div>
    </section>
  `,
  styles: `
    .hero { padding: 3.5rem 0 3rem; }
    .hero-grid { display: grid; gap: 2rem; align-items: center; }
    .ctas { display: flex; flex-wrap: wrap; gap: 0.8rem; }
    .facts { list-style: none; margin: 0; padding: 1.5rem; display: grid; gap: 1rem; background: var(--verde); color: #e3efe9; border-radius: var(--radio); }
    .facts b { display: block; font-family: var(--serif); font-size: 2.4rem; color: #fff; line-height: 1; }
    .head { display: flex; justify-content: space-between; align-items: end; gap: 1rem; margin-bottom: 1.5rem; }
    .head a { font-weight: 600; }
    .cards { display: grid; gap: 1.2rem; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
    .steps { display: grid; gap: 0.8rem; padding-left: 1.2rem; max-width: 70ch; }
    .small { font-size: 0.9rem; }
    .help-grid { display: grid; gap: 1.2rem; }
    @media (min-width: 860px) {
      .hero-grid { grid-template-columns: 1.6fr 1fr; }
      .help-grid { grid-template-columns: repeat(3, 1fr); }
    }
  `,
})
export class HomePage {
  private readonly api = inject(ApiService);
  readonly animals = toSignal(this.api.animals().pipe(catchError(() => of([] as Animal[]))), { initialValue: null });
  readonly featured = computed(() => (this.animals() ?? []).filter((a) => a.status === 'available').slice(0, 4));
}
