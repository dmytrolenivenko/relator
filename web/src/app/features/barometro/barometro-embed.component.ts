import { Component, ViewEncapsulation, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DerivedService } from '../../core/data/derived.service';
import { noIndex } from '../../core/site/page-title';
import { NotFoundComponent } from '../not-found/not-found.component';
import { FigureB1Component } from './figure-b1.component';
import { FigureB2Component } from './figure-b2.component';
import { FigureB3Component } from './figure-b3.component';
import { FigureB4Component } from './figure-b4.component';
import { FigureB10Component } from './figure-b10.component';
// The figures that can be embedded (the id in /barometro/embed/:id) are one list, shared with the "Incorporar" link.
import { isEmbeddable } from './barometro.figures';


/**
 * /barometro/embed/:id: one figure on its own, for an iframe on someone else's site. The chart, its rule, the data day
 * and a link back to the Barómetro. No tracking, no cookies, nothing stored: the figure's choices live in the page only.
 * Optional ?ano= and ?familia= start it on another year or procedure. The site's header and footer are hidden while it is open.
 */
@Component({
  selector: 'vp-barometro-embed',
  standalone: true,
  imports: [NotFoundComponent, FigureB1Component, FigureB2Component, FigureB3Component, FigureB4Component, FigureB10Component],
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (known()) {
      @if (file(); as f) {
        @switch (key()) {
          @case ('b1') { <vp-figure-b1 [file]="f" [embed]="true" [ano]="year()" [familia]="familia() ?? null" /> }
          @case ('b2') { <vp-figure-b2 [file]="f" [embed]="true" [ano]="year()" /> }
          @case ('b3') { <vp-figure-b3 [file]="f" [embed]="true" [ano]="year()" /> }
          @case ('b4') { <vp-figure-b4 [file]="f" [embed]="true" /> }
          @case ('b10') { <vp-figure-b10 [file]="f" [embed]="true" [ano]="year()" /> }
        }
      } @else if (file() === null) {
        <p class="embed-note">Os números do Barómetro não estão disponíveis.</p>
      } @else {
        <p class="embed-note" data-loading>A carregar…</p>
      }
    } @else {
      <vp-not-found />
    }
  `,
  styles: `
    vp-barometro-embed { display: block; }
    .embed-note { color: var(--muted); font-size: 14px; }
    /* Without the site's shell: no header, menu, footer, trail or "verificado" line, and a tight page. */
    body:has(vp-barometro-embed) vp-root .slot,
    body:has(vp-barometro-embed) vp-root .skip,
    body:has(vp-barometro-embed) vp-root footer,
    body:has(vp-barometro-embed) vp-root .page-top,
    body:has(vp-barometro-embed) vp-root .page-back { display: none !important; }
    body:has(vp-barometro-embed) vp-root main { padding: 12px 12px 16px !important; max-width: none !important; }
  `
})
export class BarometroEmbedComponent {
  /** :id of the route and ?ano=, ?familia= (withComponentInputBinding). */
  readonly id = input<string>();
  readonly ano = input<string>();
  readonly familia = input<string>();

  private readonly robots = noIndex();
  readonly file = toSignal(inject(DerivedService).barometro$);

  readonly key = computed(() => (this.id() ?? '').toLowerCase());
  readonly known = computed(() => isEmbeddable(this.key()));
  readonly year = computed(() => { const n = Number(this.ano()); return Number.isInteger(n) && n > 0 ? n : null; });
}

