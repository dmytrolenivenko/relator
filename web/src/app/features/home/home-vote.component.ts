import { Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Position, Vote } from '../../core/models/vote.models';
import { partyColor } from '../../core/party-colors';
import { ptDate } from '../votes/vote-receipts';

/** The three answers the card offers; the official file's other marks (X, M) are never a party's choice to match. */
const ANSWERS: { pos: Position; label: string }[] = [
  { pos: 'F', label: 'A favor' }, { pos: 'C', label: 'Contra' }, { pos: 'A', label: 'Abstenção' }
];
/** Long official titles ("Altera o Decreto-Lei n.º…") make a poor first question: the card prefers votes up to this length. */
const SHORT_TITLE = 170;

/**
 * The home's first question: one real first-reading vote, title only (no author), three answers. Answering shows how
 * many seats voted the same way and which parties, and tells the hemicycle next to it which parties to keep lit.
 * Votes come from summary.json (the newest, not unanimous, positions known); "Próxima" walks through them.
 */
@Component({
  selector: 'vp-home-vote',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (vote(); as v) {
      <div class="card" [class.done]="answer()">
        <p class="meta"><span>Votada a {{ date(v.dates.generalidade) }}</span><span>{{ i() + 1 }} de {{ pool().length }}</span></p>
        <p class="t">{{ v.title.value }}</p>
        @if (answer(); as a) {
          <div class="out" aria-live="polite">
            <p class="big">{{ same().length ? seatsSame() + ' deputados votaram como tu.' : 'Nenhum partido votou como tu.' }}</p>
            <p class="sm">Resultado: <b>{{ v.result.value ?? 'a fonte não indica' }}</b> · Proposta por {{ authors(v) }}</p>
            @if (same().length) {
              <p class="with">@for (k of same(); track k) { <span class="chip"><span class="dot" [style.--c]="color(k)"></span>{{ k }}</span> }</p>
            }
            <div class="nx">
              <button type="button" class="b wh" (click)="next()">Próxima lei ›</button>
              <a class="b ghost" [routerLink]="['/votacao', v.id]">Ver a votação</a>
            </div>
          </div>
        } @else {
          <div class="ch" role="group" aria-label="A tua resposta">
            @for (o of answers; track o.pos) { <button type="button" (click)="pick(o.pos)">{{ o.label }}</button> }
          </div>
        }
        <a class="play" routerLink="/vota-tu">
          <span class="pk" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M7 4.5v11l9-5.5z" fill="currentColor"/></svg></span>
          <span class="pt"><b>Joga o Vota tu</b><span>3 jogos com leis reais · descobre o teu partido</span></span>
          <span class="go" aria-hidden="true">→</span>
        </a>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .card { border-radius: 18px; padding: 22px; color: #fff; background: linear-gradient(160deg, var(--game), var(--game-2)); box-shadow: 0 18px 40px -22px #046a38aa; }
    .meta { display: flex; justify-content: space-between; gap: 12px; margin: 0; font-size: 12.5px; opacity: .78; }
    .t { margin: 10px 0 18px; font-size: 19px; font-weight: 700; line-height: 1.32; }
    .ch { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .ch button { min-height: 48px; border: 0; border-radius: 12px; background: #ffffff24; color: #fff; font: 700 15px var(--sans); cursor: pointer; transition: background .15s, color .15s; }
    .ch button:hover, .ch button:focus-visible { background: #fff; color: var(--green); outline: none; }
    .big { margin: 0 0 6px; font-size: 21px; font-weight: 800; line-height: 1.2; }
    .sm { margin: 0 0 10px; font-size: 14.5px; opacity: .9; }
    .with { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 14px; }
    .chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px 2px 7px; border-radius: 999px; background: #fff; color: var(--ink); font-size: 13px; font-weight: 600; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c); }
    .nx { display: flex; flex-wrap: wrap; gap: 10px; }
    .b { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border-radius: 999px; font: 700 14.5px var(--sans); text-decoration: none; cursor: pointer; }
    .b.wh { border: 0; background: #fff; color: var(--green); }
    .b.ghost { border: 1.5px solid #ffffff88; color: #fff; background: none; }
    .b.ghost:hover { border-color: #fff; }
    /* The way into the game: a white row at the foot of the card, the explainer link's shape (14px radius, disc, title, arrow). */
    .play { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 14px; align-items: center; margin-top: 18px; padding: 12px 18px 12px 12px;
      border-radius: 14px; background: #fff; color: var(--ink); text-decoration: none; box-shadow: 0 6px 18px -8px #0006; transition: transform .15s, box-shadow .15s; }
    .play:hover { transform: translateY(-2px); box-shadow: 0 12px 26px -10px #0007; }
    .play:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
    .pk { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--green); color: #fff; }
    .pk svg { width: 20px; height: 20px; margin-left: 2px; }
    .pt { display: grid; gap: 1px; min-width: 0; }
    .pt b { font-size: 18px; color: var(--green); line-height: 1.2; }
    .pt span { font-size: 13.5px; color: var(--muted); }
    .go { font-size: 22px; font-weight: 700; color: var(--green); transition: transform .15s; }
    .play:hover .go { transform: translateX(3px); }
    @media (prefers-reduced-motion: reduce) { .play, .play:hover, .play:hover .go { transition: none; transform: none; } }
    /* Desktop: the card shares a row with the seats panel and takes its height; the game link sits at the foot. */
    @media (min-width: 901px) {
      .card { display: flex; flex-direction: column; box-sizing: border-box; height: 100%; padding: 28px; }
      .meta { font-size: 13.5px; }
      .t { margin: 14px 0 26px; font-size: 26px; line-height: 1.25; }
      .ch button { min-height: 60px; font-size: 17px; }
      .big { font-size: 28px; }
      .sm { margin-bottom: 14px; font-size: 16px; }
      .with, .nx { margin-bottom: 4px; }
      .play { margin-top: auto; }
      .out, .ch { margin-bottom: 22px; }
    }
    /* Phone: no green glow around the card; the pinned seats above it are the only thing that floats. */
    @media (max-width: 900px) { .card { box-shadow: none; } }
    /* Phone: the card shares one screen with the headline and the seats, so it is packed tighter. */
    @media (max-width: 560px) {
      .card { padding: 12px; border-radius: 14px; }
      .meta { font-size: 11px; }
      .t { margin: 4px 0 10px; font-size: 15.5px; line-height: 1.28; }
      .ch button { min-height: 42px; font-size: 14px; }
      .big { font-size: 19px; }
      .sm { margin-bottom: 8px; font-size: 12.5px; }
      .with { margin-bottom: 10px; }
      .b { min-height: 38px; }
      .play { grid-template-columns: 30px minmax(0, 1fr) auto; gap: 10px; margin-top: 10px; padding: 7px 12px 7px 8px; border-radius: 11px; }
      .pk { width: 30px; height: 30px; }
      .pk svg { width: 14px; height: 14px; margin-left: 1px; }
      .pt b { font-size: 14px; }
      .pt span { font-size: 12px; line-height: 1.25; }
    }
  `
})
export class HomeVoteComponent {
  /** The newest votes (summary.json), newest first. */
  readonly votes = input.required<Vote[]>();
  /** Seats per party code (parties.json), to count the deputies behind each position. */
  readonly seats = input.required<Record<string, number>>();
  /** The parties that voted as the reader (null before an answer): the hemicycle keeps them lit. */
  readonly matched = output<string[] | null>();

  readonly answers = ANSWERS;
  readonly color = partyColor;
  readonly date = ptDate;

  /** Votes worth asking: positions known, not unanimous, counted once; short titles first. */
  readonly pool = computed(() => {
    const ok = this.votes().filter(v => v.vote.positions && !v.unanimous && !v.duplicateOf);
    const short = ok.filter(v => v.title.value.length <= SHORT_TITLE);
    return short.length >= 3 ? short : ok;
  });
  readonly i = signal(0);
  readonly vote = computed(() => this.pool()[this.i()] ?? null);
  readonly answer = signal<Position | null>(null);

  /** Parties whose position was the reader's, in the file's order. */
  readonly same = computed(() => {
    const v = this.vote(), a = this.answer();
    if (!v || !a) return [];
    return Object.entries(v.vote.positions ?? {}).filter(([, p]) => p === a).map(([k]) => k);
  });
  /** Their seats: the party's position stands for all its deputies (dissenters are on the vote's own page). */
  readonly seatsSame = computed(() => this.same().reduce((n, k) => n + (this.seats()[k] ?? 0), 0));

  authors(v: Vote): string {
    return v.authors.names.length ? v.authors.names.join(', ') : 'autor que a fonte não indica';
  }

  pick(a: Position): void {
    this.answer.set(a);
    this.matched.emit(this.same());
  }

  next(): void {
    this.answer.set(null);
    this.matched.emit(null);
    this.i.update(i => (i + 1) % Math.max(1, this.pool().length));
  }
}
