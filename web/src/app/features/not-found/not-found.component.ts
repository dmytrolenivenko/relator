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
    .title { margin: 0 0 12px; font-size: 30px; letter-spacing: -.02em; }
  `
})
export class NotFoundComponent {}
