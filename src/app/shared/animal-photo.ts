import { Component, computed, input } from '@angular/core';
import { Animal } from '../core/models';

/** Foto del animal o, si aún no tiene, una ilustración según la especie. */
@Component({
  selector: 'app-animal-photo',
  template: `
    @if (animal().photoUrl; as url) {
      <img [src]="url" [alt]="'Foto de ' + animal().name" loading="lazy" />
    } @else {
      <div class="placeholder" [class.cat]="animal().species === 'cat'" role="img" [attr.aria-label]="'Sin foto de ' + animal().name + ' todavía'">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          @if (animal().species === 'cat') {
            <path d="M30 95c0-22 13-38 30-38s30 16 30 38z" />
            <path d="M38 52 34 22l20 16h12l20-16-4 30c3 5 4 10 4 14 0 15-13 24-26 24S34 81 34 66c0-4 1-9 4-14z" />
          } @else {
            <ellipse cx="60" cy="74" rx="26" ry="22" />
            <circle cx="30" cy="46" r="11" /><circle cx="48" cy="30" r="11" /><circle cx="72" cy="30" r="11" /><circle cx="90" cy="46" r="11" />
          }
        </svg>
        <span>{{ initial() }}</span>
      </div>
    }
  `,
  styles: `
    :host { display: block; aspect-ratio: 4 / 3; overflow: hidden; background: var(--arena-2); }
    img { width: 100%; height: 100%; object-fit: cover; }
    .placeholder { position: relative; width: 100%; height: 100%; display: grid; place-items: center; background: var(--verde-claro); }
    .placeholder.cat { background: #f3e2d6; }
    svg { width: 45%; fill: rgba(47, 93, 80, 0.22); }
    .cat svg { fill: rgba(200, 100, 59, 0.25); }
    span { position: absolute; font-family: var(--serif); font-size: 2.4rem; font-weight: 700; color: var(--verde-osc); }
  `,
})
export class AnimalPhoto {
  readonly animal = input.required<Animal>();
  readonly initial = computed(() => this.animal().name.charAt(0).toUpperCase());
}
