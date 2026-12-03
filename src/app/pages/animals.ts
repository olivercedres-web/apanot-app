import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { ApiService } from '../core/api';
import { AGE_LABEL, SIZE_LABEL } from '../core/labels';
import { AgeGroup, Animal, AnimalFilters, Size, Species } from '../core/models';
import { AnimalCard } from '../shared/animal-card';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ok'; animals: Animal[] };

@Component({
  selector: 'app-animals',
  imports: [AnimalCard],
  template: `
    <section class="section">
      <div class="wrap">
        <p class="eyebrow">Adopta</p>
        <h1>Animales en adopción</h1>
        <p class="lead">Todos salen vacunados, identificados y esterilizados (o con el compromiso de hacerlo). Si alguno te llama, abre su ficha y cuéntanos.</p>

        <form class="filters" (submit)="$event.preventDefault()" aria-label="Filtrar animales">
          <fieldset>
            <legend>Especie</legend>
            <div class="seg">
              @for (option of speciesOptions; track option.value) {
                <button type="button" [class.on]="filters().species === option.value" [attr.aria-pressed]="filters().species === option.value"
                        (click)="set('species', option.value)">{{ option.label }}</button>
              }
            </div>
          </fieldset>
          <label class="field">
            <span>Tamaño</span>
            <select [value]="filters().size ?? ''" (change)="set('size', $any($event.target).value)">
              <option value="">Todos</option>
              @for (s of sizes; track s) { <option [value]="s">{{ sizeLabel[s] }}</option> }
            </select>
          </label>
          <label class="field">
            <span>Edad</span>
            <select [value]="filters().age ?? ''" (change)="set('age', $any($event.target).value)">
              <option value="">Todas</option>
              @for (a of ages; track a) { <option [value]="a">{{ ageLabel[a] }}</option> }
            </select>
          </label>
        </form>

        @switch (state().status) {
          @case ('loading') { <p class="muted">Cargando…</p> }
          @case ('error') { <p class="alert alert-error">No hemos podido cargar los animales. Inténtalo de nuevo en un momento.</p> }
          @default {
            <p class="count" aria-live="polite">{{ count() }}</p>
            <div class="cards">
              @for (animal of list(); track animal.id) {
                <app-animal-card [animal]="animal" />
              } @empty {
                <p class="muted">Con estos filtros no hay ningún animal ahora mismo. Prueba a quitar alguno.</p>
              }
            </div>
          }
        }
      </div>
    </section>
  `,
  styles: `
    .filters { display: grid; gap: 1rem; margin: 2rem 0 1.5rem; padding: 1.2rem; background: var(--blanco); border-radius: var(--radio); box-shadow: var(--sombra); }
    legend { font-weight: 600; font-size: 0.92rem; margin-bottom: 0.35rem; }
    .seg { display: inline-flex; border: 1px solid var(--linea); border-radius: 999px; overflow: hidden; }
    .seg button { border: 0; background: #fff; padding: 0.6rem 1.1rem; font: 600 0.95rem var(--sans); color: var(--texto); cursor: pointer; }
    .seg button.on { background: var(--verde); color: #fff; }
    .count { font-weight: 600; color: var(--gris); }
    .cards { display: grid; gap: 1.2rem; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
    @media (min-width: 760px) { .filters { grid-template-columns: auto 1fr 1fr; align-items: end; } }
  `,
})
export class AnimalsPage {
  private readonly api = inject(ApiService);

  readonly sizes: Size[] = ['small', 'medium', 'large'];
  readonly ages: AgeGroup[] = ['puppy', 'adult', 'senior'];
  readonly sizeLabel = SIZE_LABEL;
  readonly ageLabel = AGE_LABEL;
  readonly speciesOptions: { value: Species | ''; label: string }[] = [
    { value: '', label: 'Todos' },
    { value: 'dog', label: 'Perros' },
    { value: 'cat', label: 'Gatos' },
  ];

  readonly filters = signal<AnimalFilters>({ species: '', size: '', age: '' });

  readonly state = toSignal(
    toObservable(this.filters).pipe(
      switchMap((f) =>
        this.api.animals(f).pipe(
          map((animals): LoadState => ({ status: 'ok', animals })),
          catchError(() => of<LoadState>({ status: 'error' })),
          startWith<LoadState>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState },
  );

  readonly list = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? s.animals : [];
  });

  readonly count = computed(() => {
    const n = this.list().length;
    return n === 1 ? '1 animal busca hogar' : `${n} animales buscan hogar`;
  });

  set<K extends keyof AnimalFilters>(key: K, value: string): void {
    this.filters.update((f) => ({ ...f, [key]: value }));
  }
}
