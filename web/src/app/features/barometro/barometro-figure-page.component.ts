import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { DerivedService } from '../../core/derived.service';
import { pageTitle } from '../../core/page-title';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { NotFoundComponent } from '../not-found/not-found.component';
import { FIGURES, hasFigure, headline, isEmbeddable } from './barometro.figures';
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
import { FigureB16Component } from './figure-b16.component';

/**
 * /concorrencia/:id (level 3 of a Concorrência row, docs/design.md §7.3): one figure on its own page, whole: its heading as the
 * page title (vp-figure [page]), every tab and year, «Como se calcula», the data day, the sources, Incorporar, then Copiar ligação.
 * The row on /concorrencia (level 1) and its opened part (level 2, ?figura=) lead here. An unknown id, or one the file has no data
 * for, is the not-found page.
 */
@Component({
  selector: 'vp-barometro-figure-page',
  standalone: true,
  imports: [RouterLink, CopyLinkComponent, L3RelatedComponent, NotFoundComponent, FigureB1Component, FigureB2Component, FigureB3Component, FigureB4Component,
    FigureB6Component, FigureB7Component, FigureB8Component, FigureB9Component, FigureB10Component, FigureB11Component,
    FigureB12Component, FigureB13Component, FigureB14Component, FigureB15Component, FigureB16Component],
  template: `
    @if (!fig()) {
      <vp-not-found />
    } @else if (file()) {
      @let f = file()!;
      @if (has()) {
        <div class="fig-page">
          <p class="kick"><a routerLink="/concorrencia" fragment="lista">Concorrência</a> › <b>{{ fig()!.id }}</b></p>
          @switch (fig()!.id) {
            @case ('B1') { <vp-figure-b1 [file]="f" [page]="true" /> }
            @case ('B2') { <vp-figure-b2 [file]="f" [page]="true" /> }
            @case ('B3') { <vp-figure-b3 [file]="f" [page]="true" /> }
            @case ('B4') { <vp-figure-b4 [file]="f" [page]="true" /> }
            @case ('B6') { <vp-figure-b6 [file]="f" [page]="true" /> }
            @case ('B7') { <vp-figure-b7 [file]="f" [page]="true" /> }
            @case ('B8') { <vp-figure-b8 [file]="f" [page]="true" /> }
            @case ('B9') { <vp-figure-b9 [file]="f" [page]="true" /> }
            @case ('B10') { <vp-figure-b10 [file]="f" [page]="true" /> }
            @case ('B11') { <vp-figure-b11 [file]="f" [page]="true" /> }
            @case ('B12') { <vp-figure-b12 [file]="f" [page]="true" /> }
            @case ('B13') { <vp-figure-b13 [file]="f" [page]="true" /> }
            @case ('B14') { <vp-figure-b14 [file]="f" [page]="true" /> }
            @case ('B15') { <vp-figure-b15 [file]="f" [page]="true" /> }
            @case ('B16') { <vp-figure-b16 [file]="f" [page]="true" /> }
          }
          <p class="fig-links">
            <vp-copy-link [path]="'/concorrencia/' + fig()!.slug" />
            @if (embeddable()) { <a [routerLink]="['/barometro/embed', fig()!.slug]" target="_blank" rel="noopener">Incorporar noutro site ↗</a> }
          </p>
          <vp-l3-related [links]="related()" />
        </div>
      } @else {
        <vp-not-found />
      }
    } @else if (file() === null) {
      <p class="hint">Os números da concorrência não estão disponíveis.</p>
    } @else {
      <p class="hint" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: block; }
    .fig-page { display: grid; gap: 16px; min-width: 0; }
    .kick { margin: 0; font-size: 13px; color: var(--muted); }
    .kick b { color: var(--ink); font-weight: 600; }
    .fig-links { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; margin: 0; font-size: 14px; font-weight: 600; }
  `
})
export class BarometroFigurePageComponent {
  /** :id of the route (withComponentInputBinding): b1 … b16. */
  readonly id = input<string>();
  readonly file = toSignal(inject(DerivedService).barometro$);

  readonly fig = computed(() => FIGURES.find(f => f.slug === (this.id() ?? '').toLowerCase()) ?? null);
  readonly has = computed(() => { const f = this.file(), g = this.fig(); return !!f && !!g && hasFigure(f, g.id); });
  /** «Ligado a»: the list, the next figure, the market the contracts end in. */
  readonly related = computed((): L3Link[] => {
    const g = this.fig(), f = this.file();
    if (!g || !f) return [];
    const next = FIGURES.slice(FIGURES.indexOf(g) + 1).find(x => hasFigure(f, x.id));
    return [
      { kicker: 'Concorrência', title: 'Todos os gráficos', sub: 'Como o Estado compra, um gráfico de cada vez', link: '/concorrencia', query: undefined },
      ...(next ? [{ kicker: 'Concorrência · ' + next.id, title: next.name, sub: next.about ?? null, link: ['/concorrencia', next.slug] as (string | number)[] }] : []),
      { kicker: 'Finanças', title: 'Contratos', sub: 'Quem compra e a quem', link: '/contratos' }
    ];
  });
  readonly embeddable = computed(() => isEmbeddable(this.fig()?.slug ?? ''));

  private readonly title = pageTitle(
    () => this.fig() ? `${this.fig()!.name} · Concorrência` : 'Concorrência',
    () => {
      const f = this.file(), g = this.fig();
      const h = f && g && hasFigure(f, g.id) ? headline(f, g.id) : null;
      return h ? `${h.big} ${h.text}` : g?.about ?? '';
    }
  );
}
