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
import { FigureB1Component } from './figure-b1.component';
import { FigureB2Component } from './figure-b2.component';
import { FigureB3Component } from './figure-b3.component';
import { FigureB4Component } from './figure-b4.component';
import { FigureB6Component } from './figure-b6.component';
import { FigureB7Component } from './figure-b7.component';
import { FigureB8Component } from './figure-b8.component';
import { FigureB9Component } from './figure-b9.component';
import { FigureB10Component } from './figure-b10.component';
import { FigureB11Component } from './figure-b11.component';
import { FigureB12Component } from './figure-b12.component';
import { FigureB13Component } from './figure-b13.component';
import { FigureB14Component } from './figure-b14.component';
import { FigureB15Component } from './figure-b15.component';

/**
 * Concorrência's figures as compact rows (.fig-row: name, one number with its period and its (i), a small chart): the six
 * strongest first (STRONG), the others under one "Mais gráficos (n)" button, grouped by subject (the subject's line behind its
 * (i)). A row opens the whole figure in place, as an accordion, one at a time, in the address (?figura=b2); a folded figure in
 * the address opens the fold. A chip or a search (from the page) narrows both parts, and then the fold opens by itself.
 */
@Component({
  selector: 'vp-baro-questions',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, MiniVizComponent, CopyLinkComponent, InfoComponent, FigureB1Component, FigureB2Component, FigureB3Component,
    FigureB4Component, FigureB6Component, FigureB7Component, FigureB8Component, FigureB9Component, FigureB10Component,
    FigureB11Component, FigureB12Component, FigureB13Component, FigureB14Component, FigureB15Component],
  template: `
    <ng-template #row let-f>
      <li>
        <div class="fig-row" [class.on]="figure() === f.slug">
          <span class="fig-main">
            <button type="button" class="fig-hit" [attr.aria-expanded]="figure() === f.slug" [attr.aria-controls]="'fig-' + f.slug" (click)="openFigure(f.slug)">
              <span class="fig-name">{{ f.name }}<span class="caret" aria-hidden="true"></span></span>
            </button>
            @if (f.h; as h) {
              <span class="fig-num"><span class="fig-big">{{ h.big }}</span> <span class="fig-short">{{ h.short }}<vp-info [label]="'Sobre: ' + f.name">{{ h.info }}</vp-info></span></span>
            } @else { <span class="fig-short">{{ f.about }}</span> }
          </span>
          @if (f.h?.viz; as v) { <vp-mini-viz [viz]="v" [label]="f.h!.big + ' ' + f.h!.short" /> }
        </div>
        @if (figure() === f.slug) {
          <div class="panel fig-open" [id]="'fig-' + f.slug">
            @switch (f.id) {
              @case ('B1') { <vp-figure-b1 [file]="file()" /> }
              @case ('B2') { <vp-figure-b2 [file]="file()" /> }
              @case ('B3') { <vp-figure-b3 [file]="file()" /> }
              @case ('B4') { <vp-figure-b4 [file]="file()" /> }
              @case ('B6') { <vp-figure-b6 [file]="file()" /> }
              @case ('B7') { <vp-figure-b7 [file]="file()" /> }
              @case ('B8') { <vp-figure-b8 [file]="file()" /> }
              @case ('B9') { <vp-figure-b9 [file]="file()" /> }
              @case ('B10') { <vp-figure-b10 [file]="file()" /> }
              @case ('B11') { <vp-figure-b11 [file]="file()" /> }
              @case ('B12') { <vp-figure-b12 [file]="file()" /> }
              @case ('B13') { <vp-figure-b13 [file]="file()" /> }
              @case ('B14') { <vp-figure-b14 [file]="file()" /> }
              @case ('B15') { <vp-figure-b15 [file]="file()" /> }
            }
            <p class="fig-links"><vp-copy-link [path]="'/concorrencia?figura=' + f.slug" /><a [routerLink]="['/barometro/embed', f.slug]" target="_blank" rel="noopener">Incorporar noutro site ↗</a></p>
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
          @for (g of s.rest; track g.key) {
            <div class="topic">
              <h3 class="topic-name">{{ g.label }}<vp-info [label]="'Sobre: ' + g.label">{{ g.about }}</vp-info></h3>
              <ul class="fig-rows">@for (f of g.figs; track f.id) { <ng-container *ngTemplateOutlet="row; context: { $implicit: f }" /> }</ul>
            </div>
          }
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
    .fig-row { position: relative; padding: 10px 8px; gap: 6px 32px; }
    .fig-row.on { background: var(--green-soft); }
    .fig-main { display: grid; gap: 2px; min-width: 0; }
    .fig-hit { justify-self: start; min-height: 40px; padding: 0; font: inherit; text-align: left; background: none; border: 0; cursor: pointer; color: inherit; }
    .fig-hit::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .fig-hit:focus-visible { outline: none; }
    .fig-hit:focus-visible::after { outline: 2px solid var(--green); outline-offset: -2px; }
    .fig-hit:hover .fig-name { text-decoration: underline; text-underline-offset: 3px; }
    .fig-hit:hover .caret { border-color: var(--green); }
    .fig-name { display: inline-flex; align-items: center; }
    .fig-num { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
    .fig-num .fig-big { margin: 0; font-size: 26px; }
    .fig-short { font-size: 14px; color: var(--muted); }
    .fig-short vp-info, .topic-name vp-info { position: relative; z-index: 1; }
    vp-mini-viz { max-width: 420px; }
    .fig-open { display: grid; gap: 14px; margin: 6px 0 14px; padding: 16px 18px; animation: rv-fade .3s var(--ease-move) both; }
    /* The row above already names the figure: its own heading would say it twice. */
    .fig-open ::ng-deep .fig > .section-head h2 { display: none; }
    .fig-links { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 0; font-size: 13px; font-weight: 600; }
    .rest { display: grid; gap: 20px; animation: rv-fade .3s var(--ease-move) both; }
    .topic { display: grid; gap: 6px; }
    .topic-name { margin: 0; font-size: 17px; font-weight: 600; }
    @media (max-width: 640px) {
      .fig-row { gap: 8px; }
      vp-mini-viz { max-width: none; }
    }
    /* Phone: rows edge to edge, the whole row the button with a chevron at its right, no pill after the name; the opened figure a band. */
    @media (max-width: 560px) {
      .fig-rows { margin: 0 -16px; }
      .fig-row { margin: 0; padding: 12px 40px 14px 16px; border-radius: 0; }
      .fig-row::after { content: ''; position: absolute; top: 26px; right: 20px; width: 7px; height: 7px; border: solid var(--muted); border-width: 0 2px 2px 0; transform: rotate(45deg); transition: transform .2s; pointer-events: none; }
      .fig-row:has(.fig-hit[aria-expanded="true"])::after { transform: rotate(-135deg); border-color: var(--green); }
      .fig-name { font-size: 16px; }
      .fig-name .caret { display: none; }
      .fig-open { margin: 0; padding: 18px 16px 20px; border: 0; border-radius: 0; background: var(--band); box-shadow: inset 0 1px 0 var(--line); }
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
    return this.picked() || !!this.topic() || !!this.query().trim() || s.rest.some(g => g.figs.some(f => f.slug === fig));
  });
  toggleRest(): void {
    if (!this.restOpen()) { this.picked.set(true); return; }
    this.picked.set(false);
    // Closing the fold also closes a figure open inside it (else the address would open it again).
    const fig = this.figure();
    if (this.split().rest.some(g => g.figs.some(f => f.slug === fig))) this.openFigure(fig!);
  }

  openFigure(slug: string): void {
    void this.router.navigate([], { queryParams: { figura: this.figure() === slug ? null : slug }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}

/** One row: the figure and its headline (null when the file cannot say it). */
export type FigureRow = (typeof FIGURES)[number] & { h: Headline | null };

/**
 * The figures the filters leave: the strong ones in STRONG's order, the rest under their subjects (a subject with none left is
 * dropped), and how many in all (the page's count line).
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
  const rest = TOPICS.map(t => ({ key: t.key, label: t.label, about: t.about,
    figs: t.ids.filter(id => !STRONG.includes(id)).map(row).filter((r): r is FigureRow => !!r) })).filter(g => g.figs.length);
  const restCount = rest.reduce((n, g) => n + g.figs.length, 0);
  return { strong, rest, restCount, total: strong.length + restCount };
}
