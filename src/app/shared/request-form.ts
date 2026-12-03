import { Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../core/api';
import { Animal, RequestType } from '../core/models';

/**
 * Formulario de solicitud: cuestionario de pre-adopción, apadrinamiento o voluntariado.
 * Las respuestas extra viajan en `answers` y el backoffice las muestra tal cual.
 */
@Component({
  selector: 'app-request-form',
  imports: [ReactiveFormsModule],
  template: `
    @if (sent()) {
      <p class="alert alert-ok" role="status">
        ¡Gracias, {{ form.controls.name.value }}! Hemos recibido tu {{ typeLabel() }}. Un voluntario te escribirá en los próximos días.
      </p>
    } @else {
      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="two">
          <label class="field">
            <span>Nombre y apellidos</span>
            <input type="text" formControlName="name" autocomplete="name" />
            @if (invalid('name')) { <p class="error">Escribe tu nombre.</p> }
          </label>
          <label class="field">
            <span>Correo</span>
            <input type="email" formControlName="email" autocomplete="email" />
            @if (invalid('email')) { <p class="error">Revisa el correo.</p> }
          </label>
        </div>
        <label class="field">
          <span>Teléfono @if (type() !== 'adoption') { <small>(opcional)</small> }</span>
          <input type="tel" formControlName="phone" autocomplete="tel" />
          @if (invalid('phone')) { <p class="error">Déjanos un teléfono para poder llamarte.</p> }
        </label>

        @if (type() === 'adoption') {
          <div class="two">
            <label class="field">
              <span>Municipio donde vives</span>
              <input type="text" formControlName="municipality" autocomplete="address-level2" />
              @if (invalid('municipality')) { <p class="error">Dinos tu municipio.</p> }
            </label>
            <label class="field">
              <span>Tipo de vivienda</span>
              <select formControlName="housing">
                <option value="">Elige una opción</option>
                <option>Piso</option>
                <option>Casa sin patio</option>
                <option>Casa con patio o jardín</option>
                <option>Finca</option>
              </select>
              @if (invalid('housing')) { <p class="error">Elige tu tipo de vivienda.</p> }
            </label>
          </div>
          <label class="field">
            <span>¿Hay otros animales en casa? ¿Cuáles?</span>
            <input type="text" formControlName="otherPets" />
          </label>
          <label class="field">
            <span>¿Cuántas horas al día estaría solo?</span>
            <input type="text" formControlName="hoursAlone" />
          </label>
          <label class="check">
            <input type="checkbox" formControlName="everyoneAgrees" />
            <span>Todas las personas que viven en casa están de acuerdo con la adopción.</span>
          </label>
          <label class="check">
            <input type="checkbox" formControlName="acceptsSterilization" />
            <span>Sé que la esterilización es obligatoria y que la adopción lleva un donativo de 100 €.</span>
          </label>
          @if (invalid('acceptsSterilization')) { <p class="error">Hace falta aceptar esta condición para adoptar.</p> }
        }

        <label class="field">
          <span>{{ messageLabel() }}</span>
          <textarea formControlName="message"></textarea>
        </label>

        <label class="hp" aria-hidden="true">No rellenar <input type="text" formControlName="website" tabindex="-1" autocomplete="off" /></label>

        <label class="check">
          <input type="checkbox" formControlName="consent" />
          <span>Acepto que APANOT use estos datos solo para gestionar mi solicitud.</span>
        </label>
        @if (invalid('consent')) { <p class="error">Necesitamos tu permiso para guardar la solicitud.</p> }

        @if (error()) { <p class="alert alert-error" role="alert">{{ error() }}</p> }

        <button class="btn" type="submit" [disabled]="sending()">{{ sending() ? 'Enviando…' : submitLabel() }}</button>
      </form>
    }
  `,
  styles: `
    .two { display: grid; gap: 1rem; }
    @media (min-width: 640px) { .two { grid-template-columns: 1fr 1fr; } }
  `,
})
export class RequestForm {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly type = input.required<RequestType>();
  readonly animal = input<Animal | null>(null);

  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    municipality: [''],
    housing: [''],
    otherPets: [''],
    hoursAlone: [''],
    everyoneAgrees: [false],
    acceptsSterilization: [false],
    message: [''],
    website: [''],
    consent: [false, Validators.requiredTrue],
  });

  readonly typeLabel = computed(() =>
    ({ adoption: 'solicitud de adopción', sponsorship: 'solicitud para apadrinar', volunteer: 'solicitud de voluntariado' })[this.type()],
  );
  readonly submitLabel = computed(() =>
    ({ adoption: 'Enviar solicitud de adopción', sponsorship: 'Quiero apadrinar', volunteer: 'Quiero ser voluntario' })[this.type()],
  );
  readonly messageLabel = computed(() =>
    ({
      adoption: '¿Por qué quieres adoptar? ¿Has tenido animales antes?',
      sponsorship: '¿A quién te gustaría apadrinar? (puedes dejarlo en blanco)',
      volunteer: '¿Qué domingos podrías venir? ¿Algo que debamos saber?',
    })[this.type()],
  );

  invalid(name: string): boolean {
    const c = this.form.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    const isAdoption = this.type() === 'adoption';
    const c = this.form.controls;
    // Validadores que solo aplican a la adopción.
    for (const [ctrl, validator] of [
      [c.phone, Validators.required],
      [c.municipality, Validators.required],
      [c.housing, Validators.required],
      [c.acceptsSterilization, Validators.requiredTrue],
    ] as const) {
      ctrl.setValidators(isAdoption ? validator : null);
      ctrl.updateValueAndValidity();
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const answers: Record<string, string | boolean> = isAdoption
      ? {
          'Municipio': v.municipality,
          'Vivienda': v.housing,
          'Otros animales': v.otherPets || 'No',
          'Horas solo al día': v.hoursAlone || 'Sin indicar',
          'Todos en casa de acuerdo': v.everyoneAgrees,
          'Acepta esterilización y donativo': v.acceptsSterilization,
        }
      : {};

    this.sending.set(true);
    this.error.set(null);
    this.api
      .sendRequest({
        type: this.type(),
        animalId: this.animal()?.id ?? null,
        name: v.name,
        email: v.email,
        phone: v.phone,
        message: v.message,
        answers,
        consent: v.consent,
        website: v.website,
      })
      .subscribe({
        next: () => {
          this.sending.set(false);
          this.sent.set(true);
        },
        error: (err) => {
          this.sending.set(false);
          this.error.set(errorMessage(err));
        },
      });
  }
}
