import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiService, errorMessage } from '../core/api';
import { AGE_LABEL, SIZE_LABEL, STATUS_LABEL } from '../core/labels';
import { AgeGroup, Animal, AnimalInput, AnimalStatus, Sex, Size, Species } from '../core/models';
import { AnimalPhoto } from '../shared/animal-photo';

type TriState = 'yes' | 'no' | 'unknown';
const toTri = (v: boolean | null): TriState => (v === true ? 'yes' : v === false ? 'no' : 'unknown');
const fromTri = (v: TriState): boolean | null => (v === 'yes' ? true : v === 'no' ? false : null);

@Component({
  selector: 'app-admin-animal-form',
  imports: [ReactiveFormsModule, RouterLink, AnimalPhoto],
  template: `
    <a routerLink="/admin/animales" class="back">← Volver a la lista</a>
    <h1>{{ isNew() ? 'Añadir animal' : 'Editar a ' + (animal()?.name ?? '') }}</h1>

    @if (loadError()) {
      <p class="alert alert-error">{{ loadError() }}</p>
    } @else {
      <div class="layout">
        <form class="form card" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="three">
            <label class="field">
              <span>Nombre</span>
              <input type="text" formControlName="name" />
              @if (form.controls.name.invalid && form.controls.name.touched) { <p class="error">El nombre es obligatorio.</p> }
            </label>
            <label class="field">
              <span>Especie</span>
              <select formControlName="species"><option value="dog">Perro</option><option value="cat">Gato</option></select>
            </label>
            <label class="field">
              <span>Sexo</span>
              <select formControlName="sex"><option value="female">Hembra</option><option value="male">Macho</option></select>
            </label>
          </div>
          <div class="three">
            <label class="field">
              <span>Tamaño</span>
              <select formControlName="size">
                @for (s of sizes; track s) { <option [value]="s">{{ sizeLabel[s] }}</option> }
              </select>
            </label>
            <label class="field">
              <span>Etapa</span>
              <select formControlName="ageGroup">
                @for (a of ages; track a) { <option [value]="a">{{ ageLabel[a] }}</option> }
              </select>
            </label>
            <label class="field">
              <span>Edad aproximada</span>
              <input type="text" formControlName="ageText" placeholder="p. ej. 3 años" />
            </label>
          </div>
          <label class="field">
            <span>Descripción</span>
            <textarea formControlName="description" rows="5" placeholder="Carácter, qué le gusta, qué familia le iría bien…"></textarea>
          </label>

          <fieldset class="field">
            <legend>Compatibilidad</legend>
            @for (c of compat; track c.key) {
              <div class="tri">
                <span>{{ c.label }}</span>
                <select [formControlName]="c.key">
                  <option value="unknown">No se sabe</option><option value="yes">Sí</option><option value="no">No</option>
                </select>
              </div>
            }
          </fieldset>

          <div class="three">
            <label class="field">
              <span>Estado</span>
              <select formControlName="status">
                @for (s of statuses; track s) { <option [value]="s">{{ statusLabel[s] }}</option> }
              </select>
            </label>
            <label class="field">
              <span>En el refugio desde</span>
              <input type="date" formControlName="arrivedAt" />
            </label>
            <label class="check urgent">
              <input type="checkbox" formControlName="urgent" />
              <span>Marcar como urgente</span>
            </label>
          </div>

          @if (message(); as m) { <p class="alert" [class.alert-ok]="m.ok" [class.alert-error]="!m.ok" role="status">{{ m.text }}</p> }

          <div class="buttons">
            <button class="btn btn-green" type="submit" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
            @if (!isNew()) {
              <button class="btn btn-danger" type="button" (click)="remove()" [disabled]="saving()">Borrar ficha</button>
            }
          </div>
        </form>

        <aside class="card side">
          <h2>Foto</h2>
          @if (animal(); as a) {
            <div class="preview"><app-animal-photo [animal]="a" /></div>
            <label class="btn btn-line upload">
              {{ uploading() ? 'Subiendo…' : a.photoUrl ? 'Cambiar foto' : 'Subir foto' }}
              <input type="file" accept="image/jpeg,image/png,image/webp" (change)="upload($event)" [disabled]="uploading()" />
            </label>
            <p class="muted small">JPG, PNG o WEBP de hasta 5 MB. Mejor en horizontal y con buena luz.</p>
          } @else {
            <p class="muted">Guarda la ficha primero y después podrás subir la foto.</p>
          }
        </aside>
      </div>
    }
  `,
  styles: `
    .back { display: inline-block; margin-bottom: 1rem; font-weight: 600; }
    .layout { display: grid; gap: 1.5rem; align-items: start; }
    .three { display: grid; gap: 1rem; }
    .tri { display: grid; grid-template-columns: 1fr 150px; align-items: center; gap: 0.6rem; margin-top: 0.4rem; }
    .urgent { align-self: end; padding-bottom: 0.8rem; }
    .buttons { display: flex; flex-wrap: wrap; gap: 0.8rem; justify-content: space-between; }
    .side h2 { font-size: 1.3rem; }
    .preview { border-radius: 14px; overflow: hidden; margin-bottom: 1rem; }
    .upload { position: relative; overflow: hidden; width: 100%; }
    .upload input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .small { font-size: 0.85rem; margin-top: 0.6rem; }
    @media (min-width: 700px) { .three { grid-template-columns: repeat(3, 1fr); } }
    @media (min-width: 1000px) { .layout { grid-template-columns: 1.7fr 1fr; } }
  `,
})
export class AdminAnimalFormPage {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);

  /** Id de la ruta; no existe en /admin/animales/nuevo. */
  readonly id = input<string>();

  readonly sizes: Size[] = ['small', 'medium', 'large'];
  readonly ages: AgeGroup[] = ['puppy', 'adult', 'senior'];
  readonly statuses: AnimalStatus[] = ['available', 'reserved', 'adopted'];
  readonly sizeLabel = SIZE_LABEL;
  readonly ageLabel = AGE_LABEL;
  readonly statusLabel = STATUS_LABEL;
  readonly compat = [
    { key: 'goodWithDogs', label: '¿Se lleva bien con perros?' },
    { key: 'goodWithCats', label: '¿Se lleva bien con gatos?' },
    { key: 'goodWithKids', label: '¿Se lleva bien con niños?' },
  ] as const;

  readonly animal = signal<Animal | null>(null);
  readonly isNew = computed(() => !this.id());
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly message = signal<{ ok: boolean; text: string } | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    species: this.fb.control<Species>('dog'),
    sex: this.fb.control<Sex>('female'),
    size: this.fb.control<Size>('medium'),
    ageGroup: this.fb.control<AgeGroup>('adult'),
    ageText: [''],
    description: [''],
    goodWithDogs: this.fb.control<TriState>('unknown'),
    goodWithCats: this.fb.control<TriState>('unknown'),
    goodWithKids: this.fb.control<TriState>('unknown'),
    status: this.fb.control<AnimalStatus>('available'),
    urgent: [false],
    arrivedAt: [''],
  });

  constructor() {
    effect(() => {
      const id = this.id();
      if (!id) return;
      this.api.adminAnimals().subscribe({
        next: (list) => {
          const found = list.find((a) => a.id === Number(id));
          if (!found) {
            this.loadError.set('No existe esta ficha.');
            return;
          }
          this.fill(found);
        },
        error: (err) => this.loadError.set(errorMessage(err)),
      });
    });
  }

  private fill(a: Animal): void {
    this.animal.set(a);
    this.form.setValue({
      name: a.name,
      species: a.species,
      sex: a.sex,
      size: a.size,
      ageGroup: a.ageGroup,
      ageText: a.ageText,
      description: a.description,
      goodWithDogs: toTri(a.goodWithDogs),
      goodWithCats: toTri(a.goodWithCats),
      goodWithKids: toTri(a.goodWithKids),
      status: a.status,
      urgent: a.urgent,
      arrivedAt: a.arrivedAt ?? '',
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: AnimalInput = {
      ...v,
      goodWithDogs: fromTri(v.goodWithDogs),
      goodWithCats: fromTri(v.goodWithCats),
      goodWithKids: fromTri(v.goodWithKids),
      arrivedAt: v.arrivedAt || null,
    };
    const current = this.animal();
    const request$: Observable<Animal> = current ? this.api.updateAnimal(current.id, payload) : this.api.createAnimal(payload);

    this.saving.set(true);
    this.message.set(null);
    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.fill(saved);
        this.message.set({ ok: true, text: current ? 'Cambios guardados.' : 'Ficha creada. Ya puedes subir la foto.' });
        if (!current) this.router.navigate(['/admin/animales', saved.id], { replaceUrl: true });
      },
      error: (err) => {
        this.saving.set(false);
        this.message.set({ ok: false, text: errorMessage(err) });
      },
    });
  }

  upload(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    const current = this.animal();
    if (!file || !current) return;
    this.uploading.set(true);
    this.api.uploadPhoto(current.id, file).subscribe({
      next: (saved) => {
        this.uploading.set(false);
        this.animal.set(saved);
        this.message.set({ ok: true, text: 'Foto actualizada.' });
      },
      error: (err) => {
        this.uploading.set(false);
        this.message.set({ ok: false, text: errorMessage(err) });
      },
    });
  }

  remove(): void {
    const current = this.animal();
    if (!current) return;
    if (!confirm(`¿Seguro que quieres borrar la ficha de ${current.name}? Si ha sido adoptado, mejor cambia su estado a «Adoptado».`)) return;
    this.saving.set(true);
    this.api.deleteAnimal(current.id).subscribe({
      next: () => this.router.navigateByUrl('/admin/animales'),
      error: (err) => {
        this.saving.set(false);
        this.message.set({ ok: false, text: errorMessage(err) });
      },
    });
  }
}
