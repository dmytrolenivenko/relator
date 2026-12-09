import { Component, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { BarometroFile } from '../../core/models/derived.models';
import { MiniVizComponent } from '../../shared/mini-viz.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { InfoComponent } from '../../core/ui/info.component';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';
import { fold } from '../../core/util/text';
import { FIGURES, FigureId, Headline, STRONG, TOPICS, hasFigure, headline } from './barometro.figures';
import { dataDay, ptDate } from './barometro.util';
import { MoreComponent } from '../../shared/ui/more.component';

/**
 * Concorrência's figures as compact rows (li[vp-orow]: name with its chevron, one number with its period and its (i), a small chart): the six
 * strongest first (STRONG), the others as one list under one "Mais gráficos (n)" button at the end. Three levels: a row opens in
 * place (the reading, the number, the data day), one at a time, in the address (?figura=b2), and leads to the figure's own page
 * (/concorrencia/b2) with the whole chart. A folded figure in the address opens the fold. A chip or a search (from the page) narrows both parts, and then the fold opens by itself.
 */
@Component({
  selector: 'vp-baro-questions',
  standalone: true,
  imports: [MoreComponent, RouterLink, NgTemplateOutlet, MiniVizComponent, CopyLinkComponent, InfoComponent, OrowComponent, OrowNameComponent],
  template: `
    <!-- Three levels (docs/design.md §7.3): the row → opened in place (?figura=: the reading, the number, the data day) → the figure's page (/concorrencia/:id). -->
    <ng-template #row let-f>
      <li vp-orow [open]="figure() === f.slug" [key]="f.slug" [label]="f.name" (toggle)="openFigure(f.slug)">
        <div class="fig-cols">
          <span class="fig-main">
            <vp-orow-name [link]="['/concorrencia', f.slug]">{{ f.name }}</vp-orow-name>
            @if (f.h; as h) {
              <span class="fig-num"><span class="fig-big">{{ h.big }}</span> <span class="fig-short">{{ h.short }}<vp-info [label]="'Sobre: ' + f.name">{{ h.info }}</vp-info></span></span>
            } @else { <span class="fig-short">{{ f.about }}</span> }
          </span>
          @if (f.h?.viz; as v) { <vp-mini-viz [viz]="v" [label]="f.h!.big + ' ' + f.h!.short" /> } @else { <span class="fig-noviz"></span> }
        </div>
        @if (figure() === f.slug) {
          <!-- Opened (level 2), the .od parts: what it shows → the number and the data day → two actions. -->
          <div orow-open class="od" [id]="'fig-' + f.slug">
            <p class="od-what">{{ f.h?.info ?? f.about }}</p>
            <dl class="od-facts">
              @if (f.h; as h) { <div><dt>{{ h.short }}</dt><dd>{{ h.big }}</dd></div> }
              <div><dt>O que mostra</dt><dd class="od-plain">{{ f.about }}</dd></div>
              @if (dayOf(f.id); as d) { <div><dt>Dados do Portal BASE</dt><dd>{{ date(d) }}</dd></div> }
            </dl>
            <p class="od-acts">
              <a class="lrow-go" [routerLink]="['/concorrencia', f.slug]">Ver página completa ›</a>
              <vp-copy-link [path]="'/concorrencia/' + f.slug" />
            </p>
          </div>
        }
      </li>
    </ng-template>

    @let s = split();
    @if (s.strong.length) {
      <ol class="orows">@for (f of s.strong; track f.id) { <ng-container *ngTemplateOutlet="row; context: { $implicit: f }" /> }</ol>
    }
    @if (s.restCount) {
      <vp-more mode="all" [shown]="0" [total]="s.restCount" [noun]="['gráfico', 'gráficos']" [expanded]="restOpen()" controls="mais-graficos" (more)="toggleRest()" />
      @if (restOpen()) {
        <div class="rest" id="mais-graficos">
          <ol class="orows">@for (f of s.rest; track f.id) { <ng-container *ngTemplateOutlet="row; context: { $implicit: f }" /> }</ol>
        </div>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 14px; }
    .fig-cols { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 6px 32px; align-items: center; padding: 10px 8px; }
    .fig-main { display: grid; gap: 2px; min-width: 0; }
    .fig-num { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
    .fig-num .fig-big { margin: 0; font-size: 26px; }
    .fig-short { font-size: 14px; color: var(--muted); }
    vp-mini-viz { max-width: 420px; }
    .od-what { max-width: 80ch; }
    .od-plain { font-size: 14px; font-weight: 400; line-height: 1.4; }
    .od-acts { align-items: center; gap: 8px 18px; font-size: 14px; font-weight: 600; }
    .rest { display: grid; gap: 20px; animation: rv-fade .3s var(--ease-move) both; }
    @media (max-width: 640px) {
      .fig-cols { gap: 8px; grid-template-columns: minmax(0, 1fr); padding: 12px 8px 14px 0; }
      .fig-noviz { display: none; }
      vp-mini-viz { max-width: none; }
    }
    @media (max-width: 560px) { .od-acts .lrow-go { flex: 1 1 150px; justify-content: center; } }
    @media (prefers-reduced-motion: reduce) { .rest { animation: none; } }
  `
})
export class BarometroQuestionsComponent {
  private readonly router = inject(Router);
  readonly file = input.required<BarometroFile>();
  /** The page's filters: a subject chip (?assunto=) and the search; empty = every figure. */
  readonly topic = input('');
  readonly query = input('');
  readonly scope = input('');
  /** The figure opened in place, from the address (?figura=b2). */
  readonly figure = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => p.get('figura'))), { initialValue: null });

  readonly split = computed(() => figureRows(this.file(), { topic: this.topic(), query: this.query(), scope: this.scope() }));

  /** The fold: opened by its button, by a filter, or by a folded figure in the address. */
  private readonly picked = signal(false);
  readonly restOpen = computed(() => {
    const s = this.split(), fig = this.figure();
    return this.picked() || !!this.topic() || !!this.scope() || !!this.query().trim() || s.rest.some(f => f.slug === fig);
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
export function figureRows(f: BarometroFile, x: { topic?: string; query?: string; scope?: string }) {
  const words = fold(x.query ?? '').split(' ').filter(Boolean), topic = TOPICS.find(t => t.key === x.topic);
  const row = (id: FigureId): FigureRow | null => {
    if (!hasFigure(f, id) || (topic && !topic.ids.includes(id))) return null;
    const y = FIGURES.find(z => z.id === id)!, h = headline(f, id);
    const hay = fold([y.name, y.about, h?.short ?? '', h?.text ?? ''].join(' '));
    return words.every(w => hay.includes(w)) ? { ...y, h } : null;
  };
  const strong = x.scope === 'outros' ? [] : STRONG.map(row).filter((r): r is FigureRow => !!r);
  const rest = x.scope === 'fortes' ? [] : FIGURES.map(y => y.id).filter(id => !STRONG.includes(id)).map(row).filter((r): r is FigureRow => !!r);
  return { strong, rest, restCount: rest.length, total: strong.length + rest.length };
}
