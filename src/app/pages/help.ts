import { Component } from '@angular/core';
import { RequestForm } from '../shared/request-form';

@Component({
  selector: 'app-help',
  imports: [RequestForm],
  template: `
    <section class="section">
      <div class="wrap">
        <p class="eyebrow">Cómo ayudar</p>
        <h1>No hace falta adoptar para cambiarles la vida</h1>
        <p class="lead">El refugio funciona gracias a voluntarios, padrinos y donativos. Elige lo que mejor te encaje.</p>
      </div>
    </section>

    <section class="section section-alt" id="apadrina">
      <div class="wrap split">
        <div>
          <h2>Apadrina un animal</h2>
          <p>Por <b>6 € al mes</b> cubres la comida y el veterinario de un animal del refugio. Puedes visitarlo y te contamos cómo está.</p>
          <p class="muted">Ideal si no puedes tener un animal en casa pero quieres que alguno tenga una vida mejor mientras espera.</p>
        </div>
        <div class="card"><app-request-form [type]="'sponsorship'" /></div>
      </div>
    </section>

    <section class="section" id="voluntariado">
      <div class="wrap split">
        <div>
          <h2>Ven a pasear perros los domingos</h2>
          <p>Los domingos de <b>10:00 a 14:00</b> sacamos a pasear a los perros por el monte y hacemos compañía a los gatos. Es para mayores de edad.</p>
          <ul>
            <li>Trae agua y crema solar.</li>
            <li>Calzado cómodo y una chaqueta.</li>
            <li>Ganas de llenarte de pelos.</li>
          </ul>
        </div>
        <div class="card"><app-request-form [type]="'volunteer'" /></div>
      </div>
    </section>

    <section class="section section-alt" id="donar">
      <div class="wrap">
        <h2>Dona</h2>
        <div class="grid donate">
          <article class="card">
            <h3>Teaming</h3>
            <p>Desde 1 € al mes. Pequeño para ti, enorme sumado entre muchos.</p>
            <p class="muted small">Enlace pendiente de confirmar con APANOT.</p>
          </article>
          <article class="card">
            <h3>Transferencia o PayPal</h3>
            <p>Los datos bancarios actualizados te los damos por correo para evitar errores.</p>
            <a href="mailto:apanotenerife@hotmail.com?subject=Quiero%20hacer%20un%20donativo">Pedir los datos</a>
          </article>
          <article class="card">
            <h3>En especie</h3>
            <p>Comida para perros y gatos, correas, camas, mantas y productos de limpieza. Tráelos al refugio en horario de visita.</p>
          </article>
        </div>
        <div class="card foster">
          <h3>Casa de acogida</h3>
          <p>Algunos animales necesitan cuidados especiales hasta que encuentran familia. Si puedes acoger temporalmente, escríbenos a <a href="mailto:apanotenerife@hotmail.com">apanotenerife&#64;hotmail.com</a>.</p>
        </div>
      </div>
    </section>
  `,
  styles: `
    .split { display: grid; gap: 2rem; align-items: start; }
    .donate { margin: 1.5rem 0; }
    .foster { background: var(--verde-claro); box-shadow: none; }
    .small { font-size: 0.88rem; }
    @media (min-width: 860px) {
      .split { grid-template-columns: 1fr 1.1fr; }
      .donate { grid-template-columns: repeat(3, 1fr); }
    }
  `,
})
export class HelpPage {}
