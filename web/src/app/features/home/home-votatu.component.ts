import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALL_GAMES, PERCURSO } from '../vota-tu/catalogo';
import { GamePicComponent } from '../vota-tu/game-pic.component';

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
  imports: [RouterLink, GamePicComponent],
  template: `
    <div class="head">
      <div>
        <h2 id="votatu-title">Ainda não sabes?</h2>
      </div>
    </div>
    <div class="map">
      <a class="big" routerLink="/vota-tu" [queryParams]="{ jogo: percurso.id }">
        <small>Decidir · {{ percurso.min }} min</small>
        <b>{{ percurso.name }}</b>
        <em>Começar o percurso</em>
      </a>
      <ul class="games">
        @for (g of games; track g.id) {
          <li><a class="gp-card" routerLink="/vota-tu" [queryParams]="{ jogo: g.id }">
            <vp-game-pic [id]="g.id" />
            <span class="t">
              <small>{{ g.name }} · {{ g.min }} min</small>
              <b>{{ g.ask }}</b>
            </span>
          </a></li>
        }
      </ul>
    </div>
    <a class="more" routerLink="/vota-tu">Mais jogos ›</a>
  `,
  styles: `
    :host { display: grid; gap: 22px; padding: 30px 28px 32px; border-radius: 22px; background: var(--green-soft); }
    .head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 24px; }
    .kick { margin: 0 0 4px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--green); }
    h2 { margin: 0; font-size: clamp(24px, 3vw, 32px); line-height: 1.08; letter-spacing: -.02em; text-wrap: balance; }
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
    .games a { flex: 1; display: grid; grid-template-rows: auto 1fr; overflow: hidden; border-radius: 14px;
      background: #fff; border: 1px solid var(--green-line); color: var(--ink); text-decoration: none; transition: border-color .15s, box-shadow .15s; }
    .games a:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .games vp-game-pic { height: 84px; }
    .games .t { display: grid; align-content: start; gap: 6px; padding: 14px 18px 16px; }
    .games small { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--green); }
    .games b { font-size: 18px; line-height: 1.25; }
    .games span { font-size: 15px; line-height: 1.45; color: var(--muted); }
    .more { display: inline-flex; align-items: center; justify-content: center; justify-self: start; min-height: 48px; padding: 0 26px; border-radius: 10px;
      border: 2px solid var(--game); background: #fff; color: var(--green); font-weight: 700; font-size: 17px; text-decoration: none; }
    .more:hover { background: var(--green-soft); }
    @media (max-width: 900px) {
      .map { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 560px) {
      :host { padding: 24px 16px; border-radius: 18px; }
      .go-all, .more { width: 100%; justify-content: center; }
      .big b { font-size: 22px; }
      .games { grid-template-columns: minmax(0, 1fr); gap: 10px; }
      .games a { grid-template-rows: auto; grid-template-columns: 92px minmax(0, 1fr); }
      .games vp-game-pic { height: auto; min-height: 92px; }
      .games vp-game-pic ::ng-deep .pic { border-radius: 0; min-height: 100%; }
      .games vp-game-pic ::ng-deep .pic-mj { padding: 0 8px; align-items: center; }
      .games .t { padding: 12px 14px; align-content: center; }
      .games b { font-size: 16px; }
      .games span { font-size: 14px; }
    }
  `
})
export class HomeVotaTuComponent {
  readonly percurso = PERCURSO;
  readonly games = ALL_GAMES.filter(g => g.id !== 'mini').slice(0, SHOWN);
}
