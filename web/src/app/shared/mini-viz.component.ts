import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** A small chart for a card: columns, or rows of bars. Heights and lengths are 0–100. */
export interface VizLink { path: string[]; query?: Record<string, string>; fragment?: string }
export type MiniViz =
  | { kind: 'cols'; cols: { h: number; tone?: 'hi' | 'dim'; title: string; link?: VizLink }[]; axis: [string, string] }
  | { kind: 'rows'; rows: { label: string; pct: number; text: string; link?: VizLink }[] };

/**
 * The small chart on a landing card (.mv-* in styles.css): it grows in with the card's [vpReveal] and darkens when the card is
 * pointed at. The numbers are also in the label, for a screen reader, and the chart is one image; a chart whose bars are links is read as those links.
 */
@Component({
  selector: 'vp-mini-viz',
  standalone: true,
  imports: [RouterLink],
  template: `
    @let v = viz();
    @if (v.kind === 'cols') {
      <div class="mv-cols" [attr.role]="linked() ? null : 'img'" [attr.aria-label]="linked() ? null : label()">
        @for (c of v.cols; track $index) {
          @if (c.link) { <a class="mv-col" [routerLink]="c.link.path" [queryParams]="c.link.query" [fragment]="c.link.fragment" [attr.title]="c.title" [attr.aria-label]="c.title"><i class="grow-y" [class.hi]="c.tone === 'hi'" [class.dim]="c.tone === 'dim'" [style.height.%]="c.h" [style.--i]="$index"></i></a> }
          @else { <i class="grow-y" [class.hi]="c.tone === 'hi'" [class.dim]="c.tone === 'dim'" [style.height.%]="c.h" [style.--i]="$index" [attr.title]="c.title"></i> }
        }
      </div>
      <div class="mv-axis" aria-hidden="true"><span>{{ v.axis[0] }}</span><span>{{ v.axis[1] }}</span></div>
    } @else {
      <div class="mv-rows" [attr.role]="linked() ? null : 'img'" [attr.aria-label]="linked() ? null : label()">
        @for (r of v.rows; track $index) {
          @if (r.link) { <a class="mv-row" [routerLink]="r.link.path" [queryParams]="r.link.query" [fragment]="r.link.fragment"><span>{{ r.label }}</span><span class="mv-track"><i class="grow-x" [style.width.%]="r.pct" [style.--i]="$index"></i></span><b>{{ r.text }}</b></a> }
          @else { <span class="mv-row"><span>{{ r.label }}</span><span class="mv-track"><i class="grow-x" [style.width.%]="r.pct" [style.--i]="$index"></i></span><b>{{ r.text }}</b></span> }
        }
      </div>
    }
  `,
  styles: `:host { display: block; min-width: 0; }`
})
export class MiniVizComponent {
  readonly viz = input.required<MiniViz>();
  /** What the chart shows, in words. */
  readonly label = input.required<string>();
  /** Bars that are links: the chart is then read as those links, not as one image. */
  readonly linked = computed(() => { const v = this.viz(); return v.kind === 'cols' ? v.cols.some(c => !!c.link) : v.rows.some(r => !!r.link); });
}
