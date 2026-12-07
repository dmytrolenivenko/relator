import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { notFoundPage } from '../../core/site/page-title';

/**
 * "Não encontrado", one look for every address that leads nowhere: an unknown page (the router's catch-all) and an unknown
 * party, deputy, vote, initiative or company. A detail page shows it in place of its content and names the list to go to:
 *
 *   } @else if (loaded()) {
 *     <vp-not-found title="Partido não encontrado" text="Não há nenhum partido com este endereço." [up]="{ link: '/partidos', label: 'Ver todos os partidos' }" />
 *   }
 *
 * While it is on screen the shell hides the section strip and the trail above it (notFoundPage), and search engines skip the page.
 */
@Component({
  selector: 'vp-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="nf" aria-labelledby="nf-title">
      <h1 id="nf-title">{{ title() || 'Página não encontrada' }}</h1>
      <p>{{ text() || 'Este endereço não existe no Relator.pt.' }}</p>
      <p class="go">
        @if (up(); as u) { <a [routerLink]="u.link">{{ u.label }} ›</a> }
        <a routerLink="/">Ir para o início ›</a>
        <a routerLink="/procurar">Procurar ›</a>
      </p>
    </section>
  `,
  styles: `
    .nf { display: grid; gap: 12px; padding: 24px; background: var(--band); border-radius: var(--radius); }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    p { margin: 0; font-size: 17px; max-width: 62ch; }
    .go { display: flex; flex-wrap: wrap; gap: 4px 20px; font-size: 16px; }
    .go a { font-weight: 600; text-decoration: none; }
    .go a:hover { text-decoration: underline; }
    /* Phones: a 44px row per link (docs/design.md §10.13). */
    @media (max-width: 560px) {
      .nf { padding: 20px 16px; margin: 0 -16px; border-radius: 0; }
      .go { display: grid; gap: 0; }
      .go a { display: flex; align-items: center; min-height: 44px; }
    }
  `
})
export class NotFoundComponent {
  readonly title = input('Página não encontrada');
  readonly text = input('Este endereço não existe no Relator.pt.');
  /** The list this would have belonged to ("Ver todos os partidos"), first of the links. */
  readonly up = input<{ link: string; label: string } | null>(null);

  constructor() {
    notFoundPage();
  }
}
