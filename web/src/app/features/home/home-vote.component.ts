import { Component, computed, inject, input, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, of, switchMap } from 'rxjs';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { namesAuthorIn } from '../vota-tu/plain-title';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/site/analytics.service';
import { freshDeck, newSince } from '../../core/reader/deck-rules';
import { Position, Vote } from '../../core/models/vote.models';
import { partyColor } from '../../core/site/party-colors';
import { RegistoService } from '../../core/reader/registo.service';
import { ptDate } from '../votes/vote-receipts';

/** The three answers the card offers; the official file's other marks (X, M) are never a party's choice to match. */
const ANSWERS: { pos: Position; label: string }[] = [
  { pos: 'F', label: 'A favor' }, { pos: 'C', label: 'Contra' }, { pos: 'A', label: 'Abstenção' }
];
/** Long official titles ("Altera o Decreto-Lei n.º…") make a poor first question: the card prefers votes up to this length. */
const SHORT_TITLE = 170;
/** The only thing this card stores besides the record: the day of the last answer (docs/funcionalidades.md 1.34). */
const VISTO_KEY = 'relator.votaTu.visto';
const today = (): string => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };

/**
 * The home's first question: one real first-reading vote, title only (no author), three answers. Answering shows how
 * many seats voted the same way and which parties, and tells the hemicycle next to it which parties to keep lit.
 * Votes come from summary.json (the 10 newest contested ones); "Próxima" walks through them. Each answer is written to the reader's
 * voting record in this browser (RegistoService, via 'dia'), and the deck holds only the laws not answered yet. Nothing is sent but
 * the counts `start:dia` and `finish:dia`.
 */
@Component({
  selector: 'vp-home-vote',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (vote(); as v) {
      <div class="card" [class.done]="answer()">
        <p class="meta"><span>Votada a {{ date(v.dates.generalidade) }}</span><span>{{ i() + 1 }} de {{ pool().length }}</span></p>
        @if (news() && !answer() && i() === 0) { <p class="news">{{ news() }} {{ news() === 1 ? 'nova' : 'novas' }} desde {{ date(visto!) }}</p> }
        <!-- «Em palavras simples»: the plain title big and what the law would do under it (its AI package); the official title one tap away.
             A text that names the law's author waits for the answer (the card keeps the author secret). -->
        <p class="t">{{ plainTitle() ?? v.title.value.trim() }}</p>
        @if (cardText(); as c) { <p class="ct">{{ c }}</p> }
        @if (plainTitle() || cardText()) {
          <div class="pm">
            <span class="plain-mark on-dark" title="Explicado com IA a partir do texto oficial. Pode conter erros: só o texto oficial faz fé.">✦ Em palavras simples</span>
            <details class="off"><summary>Título oficial</summary><p>{{ v.title.value.trim() }}</p></details>
          </div>
        }
        @if (answer(); as a) {
          <div class="out" aria-live="polite">
            <div class="res">
              <p class="big">{{ same().length ? seatsSame() + ' deputados votaram como tu.' : 'Nenhum partido votou como tu.' }}</p>
              <p class="sm">Resultado: <b>{{ v.result.value ?? 'a fonte não indica' }}</b> · Proposta por {{ authors(v) }}</p>
              @if (same().length) {
                <p class="with">@for (k of same(); track k) { <span class="chip"><span class="dot" [style.--c]="color(k)"></span>{{ k }}</span> }</p>
              }
            </div>
            <div class="nx">
              <button type="button" class="b wh" (click)="next()">{{ i() + 1 >= pool().length ? 'Terminar' : 'Próxima lei ›' }}</button>
              <a class="b ghost" [routerLink]="['/votacao', v.id]">Ver a votação</a>
            </div>
          </div>
        } @else {
          <!-- What a tap does, said before it (testers, 28-11-2026: «does this count for something?»). -->
          <p class="how">E tu, como votavas? Vês logo que deputados votaram como tu. Fica só neste aparelho.</p>
          <div class="ch" role="group" aria-label="A tua resposta">
            @for (o of answers; track o.pos) { <button type="button" (click)="pick(o.pos)">{{ o.label }}</button> }
          </div>
        }
      </div>
    } @else if (votes().length) {
      <div class="card end">
        <p class="t">Já votaste nas leis mais recentes.</p>
        <p class="sm">Volta quando houver novas votações, ou faz o percurso: 15 minutos, leis reais.</p>
        <div class="nx"><a class="b wh" routerLink="/vota-tu" [queryParams]="{ jogo: 'percurso' }">Fazer o percurso</a></div>
      </div>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    /* The question in the game's green, next to the seats: the law on top, the three answers below; the result replaces them. */
    .card { display: flex; flex-direction: column; gap: 14px; box-sizing: border-box; height: 100%; padding: 28px; border-radius: 20px; color: #fff; background: linear-gradient(160deg, var(--game), var(--game-2)); }
    .news { margin: -6px 0 0; font-size: 12.5px; opacity: .85; }
    .end .nx { margin-top: auto; }
    .meta { display: flex; justify-content: space-between; gap: 12px; margin: 0; font-size: 13.5px; opacity: .78; }
    .t { margin: 0; font-size: 26px; font-weight: 700; line-height: 1.25; text-wrap: pretty; }
    .ct { margin: -4px 0 0; font-size: 17px; line-height: 1.45; opacity: .92; max-width: 46ch; }
    .pm { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; font-size: 13px; }
    .off summary { cursor: pointer; opacity: .85; text-decoration: underline; text-underline-offset: 3px; }
    .off[open] { flex-basis: 100%; }
    .off p { margin: 6px 0 0; font-size: 13.5px; line-height: 1.4; opacity: .85; }
    /* Answers and result sit at the foot of the card. */
    .ch, .out { margin-top: auto; }
    .how { margin: auto 0 -4px; font-size: 15px; line-height: 1.4; opacity: .9; }
    .how + .ch { margin-top: 0; }
    .ch { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .ch button { min-height: 60px; padding: 0 10px; border: 0; border-radius: 14px; background: #ffffff24; color: #fff; font: 700 17px var(--sans); cursor: pointer; transition: background .15s, color .15s, transform .12s; }
    .ch button:hover, .ch button:focus-visible { background: #fff; color: var(--green); outline: none; transform: translateY(-2px); }
    .out { display: grid; gap: 14px; padding-top: 14px; border-top: 1px solid #ffffff33; }
    .big { margin: 0 0 4px; font-size: 28px; font-weight: 800; line-height: 1.15; }
    .sm { margin: 0; font-size: 14.5px; opacity: .9; }
    .with { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0; }
    .chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px 2px 7px; border-radius: 999px; background: #fff; color: var(--ink); font-size: 13px; font-weight: 600; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c); }
    .nx { display: flex; flex-wrap: wrap; gap: 8px; }
    .b { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border-radius: 999px; font: 700 14.5px var(--sans); text-decoration: none; cursor: pointer; }
    .b.wh { border: 0; background: #fff; color: var(--green); }
    .b.ghost { border: 1.5px solid #ffffff88; color: #fff; background: none; }
    .b.ghost:hover { border-color: #fff; }
    @media (prefers-reduced-motion: reduce) { .ch button, .ch button:hover { transition: none; transform: none; } }
    @media (max-width: 900px) {
      .card { height: auto; padding: 20px; }
      .t { font-size: 20px; }
      .ct { font-size: 15.5px; }
      .ch button { min-height: 50px; font-size: 16px; }
      .big { font-size: 24px; }
    }
    /* Phone: packed tighter, so the headline, the seats and the bar share a screen. */
    @media (max-width: 560px) {
      .card { padding: 14px; border-radius: 16px; gap: 10px; }
      .meta { font-size: 11px; }
      .t { font-size: 16px; line-height: 1.28; }
      .ct { font-size: 14px; }
      .ch button { min-height: 44px; padding: 0 6px; font-size: 14px; }
      .big { font-size: 20px; }
      .sm { font-size: 12.5px; }
      .b { min-height: 38px; }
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
  private readonly registo = inject(RegistoService);
  private readonly analytics = inject(AnalyticsService);
  private readonly expl = inject(ExplicacoesService);
  private readonly titles = toSignal(this.expl.titles$, { initialValue: {} as Record<string, string> });
  /** What the reader had answered when the page opened: the deck is fixed for the visit (an answer must not reshuffle the card under their finger). */
  private readonly answeredAtStart = { ...this.registo.votes() };
  /** The day of the last answer given here (kept in this browser only); "novas desde…" counts votes after it. */
  readonly visto = (() => { try { return localStorage.getItem(VISTO_KEY); } catch { return null; } })();
  readonly pool = computed(() => {
    const ok = this.votes().filter(v => v.vote.positions && !v.unanimous && !v.duplicateOf);
    // Laws «em palavras simples» first (they have a plain title: ia/titulos.json), then short titles (a long one makes a poor first question);
    // none left out for good. The titles file is small and loads before a first answer can be given, so the deck settles before it is played.
    const t = this.titles(), plain = (v: Vote) => !!t[v.iniId], short = (v: Vote) => v.title.value.length <= SHORT_TITLE;
    const ordered = [...ok.filter(v => plain(v)), ...ok.filter(v => !plain(v) && short(v)), ...ok.filter(v => !plain(v) && !short(v))];
    return freshDeck(ordered, this.answeredAtStart);
  });
  readonly news = computed(() => newSince(this.pool().map(v => v.dates.generalidade ?? ''), this.visto));
  readonly i = signal(0);
  private readonly done = signal(false);
  private started = false;
  readonly vote = computed(() => this.done() ? null : this.pool()[this.i()] ?? null);
  readonly answer = signal<Position | null>(null);

  /** Parties whose position was the reader's, in the file's order. */
  readonly same = computed(() => {
    const v = this.vote(), a = this.answer();
    if (!v || !a) return [];
    return Object.entries(v.vote.positions ?? {}).filter(([, p]) => p === a).map(([k]) => k);
  });
  /** Their seats: the party's position stands for all its deputies (dissenters are on the vote's own page). */
  readonly seatsSame = computed(() => this.same().reduce((n, k) => n + (this.seats()[k] ?? 0), 0));

  /** «Em palavras simples»: the law's plain title and card text (ia/titulos.json, ia/explicacoes), or null; one that names its author stays hidden
   *  until the answer (namesAuthorIn, the games' rule), and the official title takes its place. */
  private readonly pack = toSignal(toObservable(this.vote).pipe(switchMap(v => v ? this.expl.for$(v.iniId).pipe(map(f => f?.items[v.iniId] ?? null)) : of(null))), { initialValue: null });
  private secret(text: string | undefined | null, v: Vote): string | null {
    const t = (text ?? '').trim();
    if (!t) return null;
    return !this.answer() && namesAuthorIn(t, Object.keys(this.seats()).map(code => ({ code, name: '' })), v.authors.names) ? null : t;
  }
  readonly plainTitle = computed(() => { const v = this.vote(); return v ? this.secret(this.titles()[v.iniId] ?? this.pack()?.tituloSimples, v) : null; });
  readonly cardText = computed(() => { const v = this.vote(); return v ? this.secret(this.pack()?.cardText, v) : null; });

  authors(v: Vote): string {
    return v.authors.names.length ? v.authors.names.join(', ') : 'autor que a fonte não indica';
  }

  pick(a: Position): void {
    const v = this.vote();
    if (v) {
      this.registo.recordMany([{ id: v.id, a, pos: v.vote.positions as Record<string, string | null> }], 'dia');
      if (!this.started) { this.started = true; this.analytics.event('game', { g: 'start:dia' }); try { localStorage.setItem(VISTO_KEY, today()); } catch { /* blocked: not remembered */ } }
      if (this.i() + 1 >= this.pool().length) this.analytics.event('game', { g: 'finish:dia' });
    }
    this.answer.set(a);
    this.matched.emit(this.same());
  }

  next(): void {
    this.answer.set(null);
    this.matched.emit(null);
    if (this.i() + 1 >= this.pool().length) this.done.set(true);
    else this.i.update(i => i + 1);
  }
}
