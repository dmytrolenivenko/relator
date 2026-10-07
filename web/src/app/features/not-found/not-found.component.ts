import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Unknown address: say so, instead of silently showing the home page. */
@Component({
  selector: 'vp-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="intro">
      <h1 class="title">Página não encontrada</h1>
      <p>Este endereço não existe no Relator.pt. <a routerLink="/">Ir para o início</a></p>
    </section>
  `,
  styles: `
    .intro { display: grid; gap: 12px; padding: 24px; background: var(--band); border-radius: var(--radius); }
    .title { margin: 0; font-size: clamp(28px, 5vw, 40px); font-weight: 600; letter-spacing: -.02em; }
    p { margin: 0; font-size: 17px; }
    a { font-weight: 600; }
  `
})
export class NotFoundComponent {}
