import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api';
import { AGE_LABEL, SPECIES_LABEL, STATUS_LABEL } from '../core/labels';
import { Animal, AnimalStatus } from '../core/models';

@Component({
  selector: 'app-admin-animals',
  imports: [RouterLink],
  template: `
    <div class="head">
      <div>
        <h1>Animales</h1>
        <p class="muted">{{ summary() }}</p>
      </div>
      <a class="btn" routerLink="/admin/animales/nuevo">+ Añadir animal</a>
    </div>

    <div class="tabs" role="tablist" aria-label="Filtrar por estado">
      @for (t of tabs; track t.value) {
        <button type="button" role="tab" [attr.aria-selected]="filter() === t.value" [class.on]="filter() === t.value" (click)="filter.set(t.value)">
          {{ t.label }}
        </button>
      }
    </div>

    @if (error()) { <p class="alert alert-error">{{ error() }}</p> }
    @if (animals() === null) {
      <p class="muted">Cargando…</p>
    } @else {
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Nombre</th><th>Especie</th><th>Edad</th><th>Estado</th><th>Foto</th><th><span class="sr">Acciones</span></th></tr>
          </thead>
          <tbody>
            @for (a of visible(); track a.id) {
              <tr>
                <td><b>{{ a.name }}</b> @if (a.urgent) { <span class="chip chip-warn">Urgente</span> }</td>
                <td>{{ speciesLabel[a.species] }}</td>
                <td>{{ a.ageText || ageLabel[a.ageGroup] }}</td>
                <td><span class="chip" [class.chip-grey]="a.status === 'adopted'">{{ statusLabel[a.status] }}</span></td>
                <td>{{ a.photoUrl ? 'Sí' : 'Falta' }}</td>
                <td class="actions"><a [routerLink]="['/admin/animales', a.id]">Editar</a></td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted">No hay animales en esta lista.</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 1rem; margin-bottom: 1.2rem; }
    .tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 1rem; }
    .tabs button { border: 1px solid var(--linea); background: #fff; border-radius: 999px; padding: 0.45rem 1rem; font: 600 0.9rem var(--sans); cursor: pointer; }
    .tabs button.on { background: var(--verde); border-color: var(--verde); color: #fff; }
    .actions { text-align: right; }
    .sr { position: absolute; left: -9999px; }
  `,
})
export class AdminAnimalsPage {
  private readonly api = inject(ApiService);

  readonly speciesLabel = SPECIES_LABEL;
  readonly ageLabel = AGE_LABEL;
  readonly statusLabel = STATUS_LABEL;
  readonly tabs: { value: AnimalStatus | 'all'; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'available', label: 'En adopción' },
    { value: 'reserved', label: 'Reservados' },
    { value: 'adopted', label: 'Adoptados' },
  ];

  readonly animals = signal<Animal[] | null>(null);
  readonly error = signal<string | null>(null);
  readonly filter = signal<AnimalStatus | 'all'>('all');

  readonly visible = computed(() => {
    const list = this.animals() ?? [];
    const f = this.filter();
    return f === 'all' ? list : list.filter((a) => a.status === f);
  });

  readonly summary = computed(() => {
    const list = this.animals() ?? [];
    const available = list.filter((a) => a.status === 'available').length;
    const noPhoto = list.filter((a) => !a.photoUrl && a.status !== 'adopted').length;
    return `${available} en adopción · ${noPhoto} sin foto`;
  });

  constructor() {
    this.api.adminAnimals().subscribe({
      next: (list) => this.animals.set(list),
      error: (err) => {
        this.animals.set([]);
        this.error.set(errorMessage(err));
      },
    });
  }
}
