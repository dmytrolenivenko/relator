import { Component, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { BarometroFile } from '../../core/models/derived.models';
import { MiniVizComponent } from '../../shared/mini-viz.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { InfoComponent } from '../../core/info.component';
import { fold } from '../../core/text';
import { FIGURES, FigureId, Headline, STRONG, TOPICS, hasFigure, headline } from './barometro.figures';
import { dataDay, ptDate } from './barometro.util';

/**
 * Concorrência's figures as compact rows (.fig-row: name, one number with its period and its (i), a small chart, the chevron): the six
 * strongest first (STRONG), the others as one list under one "Mais gráficos (n)" button at the end. Three levels: a row opens in
 * place (the reading, the number, the data day), one at a time, in the address (?figura=b2), and leads to the figure's own page
 * (/concorrencia/b2) with the whole chart. A folded figure in the address opens the fold. A chip or a search (from the page) narrows both parts, and then the fold opens by itself.
 */
@Component({
  selector: 'vp-baro-questions',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, MiniVizComponent, CopyLinkComponent, InfoComponent],
  template: `
    <!-- Three levels (docs/design.md §7.3): the row → opened in place (?figura=: the reading, the number, the data day) → the figure's page (/concorrencia/:id). -->
    <ng-template #row let-f>
      <li [class.open]="figure() === f.slug">
        <div class="fig-row" [class.on]="figure() === f.slug">
          <span class="fig-main">
            <button type="button" class="fig-hit" [attr.aria-expanded]="figure() === f.slug" [attr.aria-controls]="'fig-' + f.slug" (click)="openFigure(f.slug)">
              <span class="fig-name">{{ f.name }}</span>
            </button>
            @if (f.h; as h) {
              <span class="fig-num"><span class="fig-big">{{ h.big }}</span> <span class="fig-short">{{ h.short }}<vp-info [label]="'Sobre: ' + f.name">{{ h.info }}</vp-info></span></span>
            } @else { <span class="fig-short">{{ f.about }}</span> }
          </span>
          @if (f.h?.viz; as v) { <vp-mini-viz [viz]="v" [label]="f.h!.big + ' ' + f.h!.short" /> } @else { <span class="fig-noviz"></span> }
          <!-- The chevron (the .caret look, last column): drawn only; the row's button under it does the opening. -->
          <span class="caret lrow-chev fig-chev" aria-hidden="true"></span>
        </div>
        @if (figure() === f.slug) {
          <!-- Opened (level 2), the .od parts: what it shows → the number and the data day → two actions. -->
          <div class="od fig-open" [id]="'fig-' + f.slug">
            <p class="od-what">{{ f.h?.info ?? f.about }}</p>
            <dl class="od-facts">
              @if (f.h; as h) { <div><dt>{{ h.short }}</dt><dd>{{ h.big }}</dd></div> }
              <div><dt>O que mostra</dt><dd class="od-plain">{{ f.about }}</dd></div>
              @if (dayOf(f.id); as d) { <div><dt>Dados do Portal BASE</dt><dd>{{ date(d) }}</dd></div> }
            </dl>
            <p class="od-acts">
              <a class="lrow-go" [routerLink]="['/concorrencia', f.slug]">Ver gráfico completo ›</a>
              <vp-copy-link [path]="'/concorrencia/' + f.slug" />
            </p>
          </div>
        }
      </li>
    </ng-template>

    @let s = split();
    @if (s.strong.length) {
      <ul class="fig-rows">@for (f of s.strong; track f.id) { <ng-container *ngTemplateOutlet="row; context: { $implicit: f }" /> }</ul>
    }
    @if (s.restCount) {
      <button type="button" class="more" [attr.aria-expanded]="restOpen()" aria-controls="mais-graficos" (click)="toggleRest()">Mais gráficos ({{ s.restCount }})</button>
      @if (restOpen()) {
        <div class="rest" id="mais-graficos">
          <ul class="fig-rows">@for (f of s.rest; track f.id) { <ng-container *ngTemplateOutlet="row; context: { $implicit: f }" /> }</ul>
        </div>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 14px; }
    .fig-rows { border-top: 1px solid var(--line); }
    .fig-rows > li { display: grid; }
    .fig-rows > li + li { border-top: 1px solid var(--line); }
    /* The whole row opens the figure: the name's button stretches over it; the (i) and the number's words stay on top. */
    .fig-row { position: relative; padding: 10px 8px; gap: 6px 32px; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) 36px; }
    .fig-row.on { background: var(--green-soft); }
    /* The chevron: drawn in the last column, turned while open; the row's stretched button takes the click. */
    .fig-chev { align-self: center; }
    .fig-row:hover .fig-chev { border-color: var(--green); }
    .fig-row.on .fig-chev::after { transform: translateY(1px) rotate(-135deg); }
    .fig-main { display: grid; gap: 2px; min-width: 0; }
    .fig-hit { justify-self: start; min-height: 40px; padding: 0; font: inherit; text-align: left; background: none; border: 0; cursor: pointer; color: inherit; }
    .fig-hit::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .fig-hit:focus-visible { outline: none; }
    .fig-hit:focus-visible::after { outline: 2px solid var(--green); outline-offset: -2px; }
    .fig-hit:hover .fig-name { text-decoration: underline; text-underline-offset: 3px; }
    .fig-name { display: inline-flex; align-items: center; }
    .fig-num { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
    .fig-num .fig-big { margin: 0; font-size: 26px; }
    .fig-short { font-size: 14px; color: var(--muted); }
    .fig-short vp-info { position: relative; z-index: 1; }
    vp-mini-viz { max-width: 420px; }
    /* Opened (level 2): the .od parts on a flat band. Scrolled to on arrival (?figura=): the margin keeps it clear of the pinned filter bar. */
    .fig-open { padding: 14px 16px 18px; background: var(--band); box-shadow: inset 0 1px 0 var(--line); scroll-margin-top: 240px; }
    .fig-open .od-what { max-width: 80ch; }
    .fig-open .od-plain { font-size: 14.5px; font-weight: 400; line-height: 1.4; }
    .fig-open .od-acts { align-items: center; gap: 8px 18px; font-size: 14px; font-weight: 600; }
    .rest { display: grid; gap: 20px; animation: rv-fade .3s var(--ease-move) both; }
    @media (max-width: 640px) {
      .fig-row { gap: 8px; grid-template-columns: minmax(0, 1fr) 44px; }
      .fig-row > vp-mini-viz { grid-column: 1; }
      .fig-noviz { display: none; }
      .fig-chev { grid-area: 1 / 2; align-self: start; width: 44px; height: 44px; }
      vp-mini-viz { max-width: none; }
    }
    /* Phone: rows edge to edge, the whole row the button, the 44px chevron at its right; the opened part a full-bleed band. */
    @media (max-width: 560px) {
      .fig-rows { margin: 0 -16px; }
      .fig-row { margin: 0; padding: 12px 8px 14px 16px; border-radius: 0; }
      .fig-name { font-size: 16px; }
      .fig-open { padding: 16px; scroll-margin-top: 150px; }
      .fig-open .lrow-go { flex: 1 1 150px; justify-content: center; }
    }
    @media (prefers-reduced-motion: reduce) { .fig-open, .rest { animation: none; } }
  `
})
export class BarometroQuestionsComponent {
  private readonly router = inject(Router);
  readonly file = input.required<BarometroFile>();
  /** The page's filters: a subject chip (?assunto=) and the search; empty = every figure. */
  readonly topic = input('');
  readonly query = input('');
  /** The figure opened in place, from the address (?figura=b2). */
  readonly figure = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => p.get('figura'))), { initialValue: null });

  readonly split = computed(() => figureRows(this.file(), { topic: this.topic(), query: this.query() }));

  /** The fold: opened by its button, by a filter, or by a folded figure in the address. */
  private readonly picked = signal(false);
  readonly restOpen = computed(() => {
    const s = this.split(), fig = this.figure();
    return this.picked() || !!this.topic() || !!this.query().trim() || s.rest.some(f => f.slug === fig);
  });
  toggleRest(): void {
    if (!this.restOpen()) { this.picked.set(true); return; }
    this.picked.set(false);
    // Closing the fold also closes a figure open inside it (else the address would open it again).
    const fig = this.figure();
    if (this.split().rest.some(f => f.slug === fig)) this.openFigure(fig!);
  }

  /** The publication day of the files this figure reads (R18). */
  dayOf(id: FigureId): string | null { const f = this.file(); return dataDay(f, f.items[id]?.src ?? []); }
  readonly date = ptDate;

  openFigure(slug: string): void {
    void this.router.navigate([], { queryParams: { figura: this.figure() === slug ? null : slug }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}

/** One row: the figure and its headline (null when the file cannot say it). */
export type FigureRow = (typeof FIGURES)[number] & { h: Headline | null };

/**
 * The figures the filters leave: the strong ones in STRONG's order, the rest as one list in page order (FIGURES), and how many in
 * all (the page's count line).
 */
export function figureRows(f: BarometroFile, x: { topic?: string; query?: string }) {
  const words = fold(x.query ?? '').split(' ').filter(Boolean), topic = TOPICS.find(t => t.key === x.topic);
  const row = (id: FigureId): FigureRow | null => {
    if (!hasFigure(f, id) || (topic && !topic.ids.includes(id))) return null;
    const y = FIGURES.find(z => z.id === id)!, h = headline(f, id);
    const hay = fold([y.name, y.about, h?.short ?? '', h?.text ?? ''].join(' '));
    return words.every(w => hay.includes(w)) ? { ...y, h } : null;
  };
  const strong = STRONG.map(row).filter((r): r is FigureRow => !!r);
  const rest = FIGURES.map(y => y.id).filter(id => !STRONG.includes(id)).map(row).filter((r): r is FigureRow => !!r);
  return { strong, rest, restCount: rest.length, total: strong.length + rest.length };
}
