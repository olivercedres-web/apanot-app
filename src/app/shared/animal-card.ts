import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AGE_LABEL, SIZE_LABEL, STATUS_LABEL, sexLabel } from '../core/labels';
import { Animal } from '../core/models';
import { AnimalPhoto } from './animal-photo';

@Component({
  selector: 'app-animal-card',
  imports: [RouterLink, AnimalPhoto],
  template: `
    <a class="card-link" [routerLink]="['/animales', animal().id]">
      <div class="photo">
        <app-animal-photo [animal]="animal()" />
        @if (animal().urgent) { <span class="badge urgent">Urgente</span> }
        @if (animal().status !== 'available') { <span class="badge status">{{ status() }}</span> }
      </div>
      <div class="body">
        <h3>{{ animal().name }}</h3>
        <p class="meta">{{ details() }}</p>
      </div>
    </a>
  `,
  styles: `
    :host { display: block; }
    .card-link { display: block; height: 100%; background: var(--blanco); border-radius: var(--radio); overflow: hidden; box-shadow: var(--sombra);
      text-decoration: none; color: inherit; transition: transform 0.15s; }
    .card-link:hover { transform: translateY(-3px); }
    .photo { position: relative; }
    .badge { position: absolute; top: 0.8rem; font-size: 0.78rem; font-weight: 700; border-radius: 999px; padding: 0.25rem 0.7rem; }
    .urgent { left: 0.8rem; background: var(--terracota); color: #fff; }
    .status { right: 0.8rem; background: var(--blanco); color: var(--verde-osc); }
    .body { padding: 1rem 1.2rem 1.2rem; }
    h3 { margin: 0 0 0.2rem; }
    .meta { margin: 0; color: var(--gris); font-size: 0.92rem; }
  `,
})
export class AnimalCard {
  readonly animal = input.required<Animal>();
  readonly status = computed(() => STATUS_LABEL[this.animal().status]);
  readonly details = computed(() => {
    const a = this.animal();
    return [sexLabel(a.sex, a.species), a.ageText || AGE_LABEL[a.ageGroup], SIZE_LABEL[a.size]].join(' · ');
  });
}
