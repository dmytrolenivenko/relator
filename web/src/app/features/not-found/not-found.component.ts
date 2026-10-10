import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { noIndex } from '../../core/page-title';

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
    .title { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    p { margin: 0; font-size: 17px; }
    a { font-weight: 600; }
  `
})
export class NotFoundComponent {
  private readonly notFound = noIndex();
}
