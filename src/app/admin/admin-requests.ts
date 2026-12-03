import { KeyValuePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api';
import { REQUEST_STATUS_LABEL, REQUEST_TYPE_LABEL } from '../core/labels';
import { AdoptionRequest, RequestStatus } from '../core/models';

@Component({
  selector: 'app-admin-requests',
  imports: [RouterLink, KeyValuePipe],
  template: `
    <h1>Solicitudes</h1>
    <p class="muted">{{ pending() }} sin atender. Cambia el estado cuando alguien se ponga en contacto.</p>

    <div class="tabs" role="tablist" aria-label="Filtrar por estado">
      @for (t of tabs; track t.value) {
        <button type="button" role="tab" [attr.aria-selected]="filter() === t.value" [class.on]="filter() === t.value" (click)="filter.set(t.value)">
          {{ t.label }}
        </button>
      }
    </div>

    @if (error()) { <p class="alert alert-error">{{ error() }}</p> }
    @if (requests() === null) {
      <p class="muted">Cargando…</p>
    } @else {
      <div class="list">
        @for (r of visible(); track r.id) {
          <details class="card req" [open]="r.status === 'new'">
            <summary>
              <span class="chip" [class.chip-warn]="r.status === 'new'" [class.chip-grey]="r.status === 'rejected'">{{ statusLabel[r.status] }}</span>
              <b>{{ r.name }}</b>
              <span class="muted">· {{ typeLabel[r.type] }}@if (r.animalName) { de {{ r.animalName }} } · {{ date(r.createdAt) }}</span>
            </summary>
            <div class="req-body">
              <p>
                <a [href]="'mailto:' + r.email">{{ r.email }}</a>
                @if (r.phone) { · <a [href]="'tel:' + r.phone">{{ r.phone }}</a> }
                @if (r.animalId) { · <a [routerLink]="['/animales', r.animalId]" target="_blank">Ver ficha ↗</a> }
              </p>
              @if (r.message) { <p class="msg">{{ r.message }}</p> }
              @if (hasAnswers(r)) {
                <dl>
                  @for (item of r.answers | keyvalue; track item.key) {
                    <dt>{{ item.key }}</dt>
                    <dd>{{ item.value === true ? 'Sí' : item.value === false ? 'No' : item.value }}</dd>
                  }
                </dl>
              }
              <label class="field status">
                <span>Estado</span>
                <select [value]="r.status" (change)="setStatus(r, $any($event.target).value)">
                  @for (s of statuses; track s) { <option [value]="s">{{ statusLabel[s] }}</option> }
                </select>
              </label>
            </div>
          </details>
        } @empty {
          <p class="muted">No hay solicitudes en esta lista.</p>
        }
      </div>
    }
  `,
  styles: `
    .tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 1rem 0; }
    .tabs button { border: 1px solid var(--linea); background: #fff; border-radius: 999px; padding: 0.45rem 1rem; font: 600 0.9rem var(--sans); cursor: pointer; }
    .tabs button.on { background: var(--verde); border-color: var(--verde); color: #fff; }
    .list { display: grid; gap: 0.8rem; }
    .req { padding: 1rem 1.2rem; }
    summary { cursor: pointer; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    .req-body { margin-top: 1rem; }
    .msg { white-space: pre-line; background: var(--arena); padding: 0.8rem 1rem; border-radius: 12px; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.3rem 1rem; font-size: 0.93rem; }
    dt { font-weight: 600; color: var(--gris); }
    dd { margin: 0; }
    .status { max-width: 220px; margin-top: 1rem; }
  `,
})
export class AdminRequestsPage {
  private readonly api = inject(ApiService);

  readonly typeLabel = REQUEST_TYPE_LABEL;
  readonly statusLabel = REQUEST_STATUS_LABEL;
  readonly statuses: RequestStatus[] = ['new', 'contacted', 'approved', 'rejected'];
  readonly tabs: { value: RequestStatus | 'all'; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'new', label: 'Nuevas' },
    { value: 'contacted', label: 'Contactadas' },
    { value: 'approved', label: 'Aprobadas' },
    { value: 'rejected', label: 'Descartadas' },
  ];

  readonly requests = signal<AdoptionRequest[] | null>(null);
  readonly error = signal<string | null>(null);
  readonly filter = signal<RequestStatus | 'all'>('all');

  readonly visible = computed(() => {
    const list = this.requests() ?? [];
    const f = this.filter();
    return f === 'all' ? list : list.filter((r) => r.status === f);
  });
  readonly pending = computed(() => (this.requests() ?? []).filter((r) => r.status === 'new').length);

  constructor() {
    this.api.requests().subscribe({
      next: (list) => this.requests.set(list),
      error: (err) => {
        this.requests.set([]);
        this.error.set(errorMessage(err));
      },
    });
  }

  hasAnswers(r: AdoptionRequest): boolean {
    return Object.keys(r.answers ?? {}).length > 0;
  }

  date(value: string): string {
    return new Date(value.replace(' ', 'T') + 'Z').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  setStatus(r: AdoptionRequest, status: RequestStatus): void {
    const previous = r.status;
    this.requests.update((list) => (list ?? []).map((x) => (x.id === r.id ? { ...x, status } : x)));
    this.api.updateRequestStatus(r.id, status).subscribe({
      error: (err) => {
        this.requests.update((list) => (list ?? []).map((x) => (x.id === r.id ? { ...x, status: previous } : x)));
        this.error.set(errorMessage(err));
      },
    });
  }
}
