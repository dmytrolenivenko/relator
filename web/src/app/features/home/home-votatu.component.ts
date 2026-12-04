import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALL_GAMES, DEFENDEM, PERCURSO } from '../vota-tu/catalogo';

/** How many games the home shows here; the rest are one tap away on /vota-tu. */
const SHOWN = 3;

/**
 * The home's second way into Vota tu (04-12-2026, owner: the page opens on Vota tu, explains, shows Acompanhar, then points back to
 * Vota tu before the list of laws). Short on purpose (testers Pedro and Jessica, 04-12-2026: the first version, journey + six games +
 * three doors under «Já respondeste às 10?», read as a repeated catalogue and spoke to someone who had not played yet): the journey
 * as the big card, three games, each with its question, its one-line explanation (a name like «Às cegas» says nothing alone) and its
 * minutes, «Ver todos os jogos ›», then the other doors as one quiet line. Names, questions, lines and minutes come from catalogo.ts, the
 * same list the Vota tu page reads; «Rápido e simples» is left out here, the first screen already offers it.
 */
@Component({
  selector: 'vp-home-votatu',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="head">
      <div>
        <p class="kick">Vota tu</p>
        <h2 id="votatu-title">Mais maneiras de descobrir</h2>
        <p class="lede">Cada jogo responde a uma pergunta. Fica tudo só no teu aparelho.</p>
      </div>
      <a class="go-all" routerLink="/vota-tu">Ver todos os jogos ›</a>
    </div>
    <div class="map">
      <a class="big" routerLink="/vota-tu" [queryParams]="{ jogo: percurso.id }">
        <small>Decidir · {{ percurso.min }} min</small>
        <b>{{ percurso.name }}</b>
        <span>{{ percurso.text }}</span>
        <em>Começar o percurso</em>
      </a>
      <ul class="games">
        @for (g of games; track g.id) {
          <li><a routerLink="/vota-tu" [queryParams]="{ jogo: g.id }">
            <small>{{ g.name }} · {{ g.min }} min</small>
            <b>{{ g.ask }}</b>
            <span>{{ g.text }}</span>
          </a></li>
        }
      </ul>
    </div>
    <p class="also">Também no Vota tu:
      <a [routerLink]="defendem.href">{{ defendem.name }}</a><span aria-hidden="true">·</span>
      <a routerLink="/vota-tu" [queryParams]="{ jogo: 'primeira' }">Posso votar?</a><span aria-hidden="true">·</span>
      <a routerLink="/vota-tu/registo">As tuas respostas</a></p>
  `,
  styles: `
    :host { display: grid; gap: 22px; padding: 30px 28px 32px; border-radius: 22px; background: var(--green-soft); }
    .head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 24px; }
    .kick { margin: 0 0 4px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--green); }
    h2 { margin: 0; font-size: clamp(24px, 3vw, 32px); line-height: 1.08; letter-spacing: -.02em; text-wrap: balance; }
    .lede { margin: 8px 0 0; font-size: 15px; color: var(--muted); }
    .go-all { display: inline-flex; align-items: center; min-height: 46px; padding: 0 22px; border-radius: 999px; background: var(--game); color: #fff; font-weight: 700; text-decoration: none; }
    .go-all:hover { background: var(--game-2); }
    a:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
    .map { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 3fr); gap: 16px; align-items: stretch; }
    .big { display: flex; flex-direction: column; gap: 8px; padding: 22px; border-radius: 18px; background: var(--game); color: #fff; text-decoration: none; }
    .big:hover { background: var(--game-2); }
    .big small { font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; opacity: .8; }
    .big b { font-size: 26px; line-height: 1.15; letter-spacing: -.02em; }
    .big span { font-size: 15px; line-height: 1.45; opacity: .92; }
    .big em { margin-top: auto; align-self: flex-start; padding: 10px 16px; border-radius: 10px; background: #fff; color: var(--green); font-style: normal; font-weight: 700; }
    .games { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .games li { display: flex; }
    .games a { flex: 1; display: flex; flex-direction: column; gap: 6px; padding: 18px; border-radius: 14px;
      background: #fff; border: 1px solid var(--green-line); color: var(--ink); text-decoration: none; transition: border-color .15s, box-shadow .15s; }
    .games a:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .games small { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--green); }
    .games b { font-size: 18px; line-height: 1.25; }
    .games span { font-size: 15px; line-height: 1.45; color: var(--muted); }
    .also { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; font-size: 15px; color: var(--muted); }
    .also a { color: var(--green); font-weight: 600; text-underline-offset: 3px; }
    @media (max-width: 900px) {
      .map { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 560px) {
      :host { padding: 24px 16px; border-radius: 18px; }
      .go-all { width: 100%; justify-content: center; }
      .big b { font-size: 22px; }
      .games { grid-template-columns: minmax(0, 1fr); gap: 10px; }
      .games a { padding: 14px 16px; }
      .games b { font-size: 16.5px; }
      .games span { font-size: 14.5px; }
    }
  `
})
export class HomeVotaTuComponent {
  readonly percurso = PERCURSO;
  readonly defendem = DEFENDEM;
  readonly games = ALL_GAMES.filter(g => g.id !== 'mini').slice(0, SHOWN);
}
