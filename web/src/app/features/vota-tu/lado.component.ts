import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { partyColor } from '../../core/site/party-colors';
import { Answer, MIN_ANSWERS, ORDER, QUESTIONS, RULE_LADO, STORE_KEY, answeredOn, axisOf, cleanAnswers, partyPlace, sideLabel, CHES } from './lado-rules';

/** Labels that would sit on a neighbour's (L and PAN are 8 units apart in the survey): moved, in map units [dx, dy]. */
const NUDGE: Record<string, [number, number]> = { L: [-22, -6], PAN: [10, 14] };

/** The map: −1…+1 on both axes → a 300 × 300 square with a 30-unit margin. */
const S = 300, M = 30;
const px = (v: number) => M + ((v + 1) / 2) * (S - 2 * M);
const py = (v: number) => S - px(v); // up = more conservative

/**
 * /vota-tu/esquerda-ou-direita (plano-cofre-tres-partes.md step 5): 18 questions, one at a time, then where you sit on economia and
 * sociedade, on a map with the parties placed by the Chapel Hill survey only. Answers stay on this device (STORE_KEY).
 */
@Component({
  selector: 'vp-lado',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="lado">
      <p class="kick"><a routerLink="/vota-tu">Vota tu</a></p>
      <h1>Esquerda ou direita?</h1>
      @if (current() !== null) {
        @let i = current()!;
        <div class="progress" role="progressbar" aria-label="Perguntas respondidas" [attr.aria-valuenow]="done()" aria-valuemin="0" [attr.aria-valuemax]="total">
          @for (q of questions; track $index) { <span [class.on]="answers()[$index] !== undefined" [class.here]="$index === i"></span> }
        </div>
        <p class="count">{{ i + 1 }} / {{ total }}</p>
        <h2 class="q" tabindex="-1" id="lado-q">{{ questions[i].q }}</h2>
        <div class="opts">
          @for (k of order[i]; track k) { <button type="button" class="opt" (click)="answer(i, k)">{{ questions[i].o[k] }}</button> }
          <button type="button" class="opt skip" (click)="answer(i, 'x')">Tanto faz</button>
        </div>
        @if (done() > 0) { <button type="button" class="back" (click)="back()">← Voltar</button> }
      } @else {
        @let r = result();
        <section class="result" aria-labelledby="lado-r">
          <p class="kick">O teu lado</p>
          <h2 id="lado-r" class="sr-only">O teu lado</h2>
          <dl class="two">
            <div><dt>Economia</dt><dd>{{ r.ecoLabel }}</dd></div>
            <div><dt>Sociedade</dt><dd>{{ r.socLabel }}</dd></div>
          </dl>
          <svg class="map" [attr.viewBox]="'0 0 ' + S + ' ' + S" role="img" [attr.aria-label]="'O teu lugar e o dos partidos. Economia: ' + r.ecoLabel + '; sociedade: ' + r.socLabel">
            <rect [attr.x]="M" [attr.y]="M" [attr.width]="S - 2 * M" [attr.height]="S - 2 * M" class="box" />
            <line [attr.x1]="S / 2" [attr.y1]="M" [attr.x2]="S / 2" [attr.y2]="S - M" class="mid" />
            <line [attr.x1]="M" [attr.y1]="S / 2" [attr.x2]="S - M" [attr.y2]="S / 2" class="mid" />
            <text [attr.x]="M" [attr.y]="S - 10" class="ax">economia: esquerda</text>
            <text [attr.x]="S - M" [attr.y]="S - 10" class="ax end">direita</text>
            <text [attr.x]="S / 2" [attr.y]="20" class="ax mid-t">sociedade: mais conservador</text>
            <text [attr.x]="S / 2" [attr.y]="S - M + 14" class="ax mid-t">mais liberal</text>
            @for (p of parties; track p.u) {
              <g><circle [attr.cx]="p.x" [attr.cy]="p.y" r="7" [attr.fill]="color(p.u)" /><text [attr.x]="p.lx" [attr.y]="p.ly" class="pl">{{ p.u }}</text></g>
            }
            @if (r.placed) { <g class="me"><circle [attr.cx]="r.x" [attr.cy]="r.y" r="12" /><text [attr.x]="r.x" [attr.y]="r.y + 4">Tu</text></g> }
          </svg>
          <p class="note">Os partidos estão onde os põem especialistas universitários (inquérito Chapel Hill, 2024). Não é uma recomendação de voto.</p>
          <details class="rule"><summary>Regra</summary><p>{{ rule }}</p></details>
          <p class="next">
            <a class="go" routerLink="/vota-tu" [queryParams]="{ jogo: 'percurso' }">Quem vota como tu? O teu percurso →</a>
            <button type="button" class="back" (click)="back()">← Mudar a última resposta</button>
            @if (confirming()) {
              <button type="button" class="back warn" (click)="restart()">Sim, apagar as respostas</button>
            } @else {
              <button type="button" class="back" (click)="confirming.set(true)">Responder de novo</button>
            }
          </p>
        </section>
      }
    </main>
  `,
  styles: `
    :host { display: block; }
    .lado { max-width: 680px; margin: 0 auto; padding: 24px 16px 64px; display: grid; gap: 14px; }
    .kick { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
    .kick a { color: inherit; }
    h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); letter-spacing: -.02em; line-height: 1.05; }
    .progress { display: grid; grid-template-columns: repeat(18, 1fr); gap: 3px; }
    .progress span { height: 6px; border-radius: 3px; background: var(--line); }
    .progress span.on { background: var(--muted); }
    .progress span.here { background: var(--ink); }
    .count { margin: 0; font-size: 14px; color: var(--muted); }
    .q { margin: 0; font-size: 23px; line-height: 1.3; outline: none; }
    .opts { display: grid; gap: 8px; }
    .opt { min-height: 48px; padding: 10px 14px; text-align: left; font: 500 16px var(--sans); color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 8px; cursor: pointer; }
    .opt:hover { border-color: var(--green); color: var(--green); }
    .opt.skip { text-align: center; color: var(--muted); }
    .back { justify-self: start; min-height: 44px; background: none; border: 0; color: var(--green); font: 600 14px var(--sans); cursor: pointer; padding: 0; }
    .result { display: grid; gap: 10px; }
    .two { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .two div { border-top: 2px solid var(--ink); padding-top: 8px; }
    .two dt { font-size: 14px; color: var(--muted); }
    .two dd { margin: 2px 0 0; font-size: clamp(22px, 5vw, 32px); font-weight: 700; line-height: 1.1; letter-spacing: -.01em; }
    .back.warn { color: var(--ink); text-decoration: underline; }
    .map { width: 100%; max-width: 440px; height: auto; justify-self: center; }
    .box { fill: none; stroke: var(--line-strong); }
    .mid { stroke: var(--line); stroke-dasharray: 3 3; }
    .ax { font-size: 12px; fill: var(--muted); }
    .ax.end { text-anchor: end; }
    .ax.mid-t { text-anchor: middle; }
    .pl { font-size: 13px; font-weight: 700; fill: var(--ink); }
    .me circle { fill: var(--ink); }
    .me text { fill: #fff; font-size: 11px; font-weight: 700; text-anchor: middle; }
    .note { margin: 0; font-size: 13px; color: var(--muted); }
    .rule summary { cursor: pointer; font-weight: 600; font-size: 14px; min-height: 32px; }
    .rule p { margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: var(--muted); }
    .next { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; margin: 6px 0 0; }
    .go { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border-radius: 8px; background: var(--green); color: #fff; font-weight: 700; text-decoration: none; }
  `
})
export class LadoComponent {
  readonly questions = QUESTIONS;
  readonly order = ORDER;
  readonly total = QUESTIONS.length;
  readonly rule = RULE_LADO;
  readonly color = partyColor;
  readonly S = S;
  readonly M = M;

  readonly answers = signal<Record<number, Answer>>(this.load());
  readonly done = computed(() => Object.keys(this.answers()).length);
  /** The first unanswered question; null once all 18 are answered. */
  readonly current = computed(() => { const a = this.answers(), i = QUESTIONS.findIndex((_, k) => a[k] === undefined); return i < 0 ? null : i; });

  readonly parties = Object.keys(CHES).map(u => { const p = partyPlace(u)!, x = px(p.eco), y = py(p.soc), [dx, dy] = NUDGE[u] ?? [10, 4]; return { u, x, y, lx: x + dx, ly: y + dy }; });
  readonly confirming = signal(false);

  /** Each axis on its own; too few answers there = «sem respostas suficientes», and no «Tu» on the map unless both axes have a place. */
  readonly result = computed(() => {
    const a = this.answers(), ok = (ax: 'eco' | 'soc') => answeredOn(a, ax) >= MIN_ANSWERS;
    const eco = ok('eco') ? axisOf(a, 'eco') : null, soc = ok('soc') ? axisOf(a, 'soc') : null;
    const words = (v: number | null) => (v === null ? 'sem respostas suficientes' : sideLabel(v));
    return { ecoLabel: words(eco), socLabel: words(soc), placed: eco !== null && soc !== null, x: px(eco ?? 0), y: py(soc ?? 0) };
  });

  answer(i: number, k: Answer): void { this.save({ ...this.answers(), [i]: k }); this.focusQuestion(); }
  back(): void {
    const a = { ...this.answers() }, keys = Object.keys(a).map(Number);
    if (!keys.length) return;
    delete a[Math.max(...keys)];
    this.save(a); this.focusQuestion();
  }
  restart(): void { this.confirming.set(false); this.save({}); this.focusQuestion(); }

  /** After the view shows the next question (a microtask is too early: the element is not there yet). */
  private focusQuestion(): void { setTimeout(() => document.getElementById('lado-q')?.focus(), 30); }
  private save(a: Record<number, Answer>): void {
    this.answers.set(a);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(a)); } catch { /* private mode: answers last this visit */ }
  }
  private load(): Record<number, Answer> {
    try { return cleanAnswers(JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}')); } catch { return {}; }
  }
}
