import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap, tap } from 'rxjs';
import { ApiService } from '../core/api';
import { AGE_LABEL, SIZE_LABEL, STATUS_LABEL, compatibility, sexLabel } from '../core/labels';
import { Animal } from '../core/models';
import { AnimalPhoto } from '../shared/animal-photo';
import { RequestForm } from '../shared/request-form';

type DetailState = { status: 'loading' } | { status: 'missing' } | { status: 'ok'; animal: Animal };

@Component({
  selector: 'app-animal-detail',
  imports: [RouterLink, AnimalPhoto, RequestForm],
  template: `
    <section class="section">
      <div class="wrap">
        <a routerLink="/animales" class="back">← Todos los animales</a>

        @switch (state().status) {
          @case ('loading') { <p class="muted">Cargando…</p> }
          @case ('missing') {
            <h1>No encontramos este animal</h1>
            <p>Puede que ya haya encontrado hogar. <a routerLink="/animales">Mira quién sigue esperando</a>.</p>
          }
          @default {
            @if (animal(); as a) {
              <div class="detail">
                <div class="photo"><app-animal-photo [animal]="a" /></div>
                <div>
                  <p class="eyebrow">{{ statusLabel() }}@if (a.urgent) { · Urgente }</p>
                  <h1>{{ a.name }}</h1>
                  <ul class="chips">
                    @for (fact of facts(); track fact) { <li class="chip">{{ fact }}</li> }
                  </ul>
                  <p class="desc">{{ a.description }}</p>
                  @if (compat().length) {
                    <ul class="compat">
                      @for (c of compat(); track c) { <li>{{ c }}</li> }
                    </ul>
                  }
                  @if (a.arrivedAt) { <p class="muted small">En el refugio desde {{ arrived() }}.</p> }
                </div>
              </div>

              <div class="adopt card" id="adoptar">
                @if (a.status === 'adopted') {
                  <h2>{{ a.name }} ya tiene familia</h2>
                  <p>¡Gracias a quien lo hizo posible! <a routerLink="/animales">Otros animales siguen esperando</a>.</p>
                } @else {
                  <h2>¿Quieres adoptar a {{ a.name }}?</h2>
                  @if (a.status === 'reserved') {
                    <p class="alert alert-ok">Ahora mismo está reservado, pero puedes dejarnos tu solicitud por si la adopción no sigue adelante.</p>
                  }
                  <p class="muted">Este es el cuestionario previo. No te compromete a nada: nos ayuda a conocerte antes de quedar en el refugio.</p>
                  <app-request-form [type]="'adoption'" [animal]="a" />
                }
              </div>
            }
          }
        }
      </div>
    </section>
  `,
  styles: `
    .back { display: inline-block; margin-bottom: 1.5rem; font-weight: 600; }
    .detail { display: grid; gap: 2rem; align-items: start; }
    .photo { border-radius: var(--radio); overflow: hidden; box-shadow: var(--sombra); }
    .chips { margin-bottom: 1.2rem; }
    .desc { font-size: 1.08rem; white-space: pre-line; }
    .compat { padding-left: 1.2rem; }
    .small { font-size: 0.9rem; }
    .adopt { margin-top: 3rem; max-width: 760px; }
    @media (min-width: 860px) { .detail { grid-template-columns: 1fr 1fr; } }
  `,
})
export class AnimalDetailPage {
  private readonly api = inject(ApiService);
  private readonly title = inject(Title);

  /** Viene de la ruta /animales/:id gracias a withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly state = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.api.animal(Number(id)).pipe(
          tap((a) => this.title.setTitle(`${a.name} · Adopta en APANOT`)),
          map((animal): DetailState => ({ status: 'ok', animal })),
          catchError(() => of<DetailState>({ status: 'missing' })),
          startWith<DetailState>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as DetailState },
  );

  readonly animal = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? s.animal : null;
  });

  readonly statusLabel = computed(() => (this.animal() ? STATUS_LABEL[this.animal()!.status] : ''));
  readonly compat = computed(() => (this.animal() ? compatibility(this.animal()!) : []));
  readonly facts = computed(() => {
    const a = this.animal();
    if (!a) return [];
    return [sexLabel(a.sex, a.species), a.ageText || AGE_LABEL[a.ageGroup], SIZE_LABEL[a.size]];
  });
  readonly arrived = computed(() => {
    const d = this.animal()?.arrivedAt;
    if (!d) return '';
    return new Date(d + 'T00:00:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  });
}
