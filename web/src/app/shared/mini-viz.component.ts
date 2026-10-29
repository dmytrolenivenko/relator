import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

/** A small chart for a card: columns, or rows of bars. Heights and lengths are 0–100. */
export interface VizLink { path: string[]; query?: Record<string, string>; fragment?: string }
/** A part of a stacked bar or column: its share of the mark (the shares of a mark add up to 1) and its colour. */
export interface VizSeg { share: number; color: string }
/** The colours of a chart, named (docs/design.md §6: a colour always has its name beside it). */
export interface VizKey { label: string; color: string }
export type MiniViz =
  | { kind: 'cols'; cols: { h: number; tone?: 'hi' | 'dim'; title: string; link?: VizLink; /** Who the column is (a theme); default green. */ color?: string; /** Stacked parts instead of one colour. */ segs?: VizSeg[] }[]; axis: [string, string]; key?: VizKey[] }
  | { kind: 'rows'; rows: { label: string; pct: number; text: string; link?: VizLink; /** Who the row is (a theme or a type of organisation); default green. */ color?: string; /** Stacked parts instead of one colour. */ segs?: VizSeg[] }[]; key?: VizKey[] };

/**
 * The small chart on a landing card (.mv-* in styles.css): it grows in with the card's [vpReveal] and darkens when the card is
 * pointed at. The numbers are also in the label, for a screen reader, and the chart is one image; a chart whose bars are links is read as those links.
 */
@Component({
  selector: 'vp-mini-viz',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    @let v = viz();
    @if (v.kind === 'cols') {
      <div class="mv-cols" [attr.role]="linked() ? null : 'img'" [attr.aria-label]="linked() ? null : label()">
        @for (c of v.cols; track $index) {
          @if (c.link) { <a class="mv-col" [routerLink]="c.link.path" [queryParams]="c.link.query" [fragment]="c.link.fragment" [attr.title]="c.title" [attr.aria-label]="c.title"><ng-container *ngTemplateOutlet="col; context: { $implicit: c, i: $index }" /></a> }
          @else { <ng-container *ngTemplateOutlet="col; context: { $implicit: c, i: $index }" /> }
        }
      </div>
      <div class="mv-axis" aria-hidden="true"><span>{{ v.axis[0] }}</span><span>{{ v.axis[1] }}</span></div>
    } @else {
      <div class="mv-rows" [attr.role]="linked() ? null : 'img'" [attr.aria-label]="linked() ? null : label()">
        @for (r of v.rows; track $index) {
          @if (r.link) { <a class="mv-row" [routerLink]="r.link.path" [queryParams]="r.link.query" [fragment]="r.link.fragment"><span>{{ r.label }}</span><ng-container *ngTemplateOutlet="bar; context: { $implicit: r, i: $index }" /><b>{{ r.text }}</b></a> }
          @else { <span class="mv-row"><span>{{ r.label }}</span><ng-container *ngTemplateOutlet="bar; context: { $implicit: r, i: $index }" /><b>{{ r.text }}</b></span> }
        }
      </div>
    }
    @if (v.key?.length) {
      <span class="mv-key" aria-hidden="true">@for (k of v.key; track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }</span>
    }

    <ng-template #col let-c let-i="i">
      <i class="grow-y" [class.hi]="c.tone === 'hi'" [class.dim]="c.tone === 'dim'" [class.c]="!!c.color" [class.st]="!!c.segs" [style.--mv-c]="c.color ?? null"
         [style.height.%]="c.h" [style.--i]="i" [attr.title]="c.link ? null : c.title">
        @for (s of c.segs ?? []; track $index) { <span [style.flex-grow]="s.share" [style.background]="s.color"></span> }
      </i>
    </ng-template>
    <ng-template #bar let-r let-i="i">
      <span class="mv-track"><i class="grow-x" [class.c]="!!r.color" [class.st]="!!r.segs" [style.--mv-c]="r.color ?? null" [style.width.%]="r.pct" [style.--i]="i">
        @for (s of r.segs ?? []; track $index) { <span [style.flex-grow]="s.share" [style.background]="s.color"></span> }
      </i></span>
    </ng-template>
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
