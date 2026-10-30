import { Component, computed, input } from '@angular/core';
import { RevealDirective } from '../../shared/reveal.directive';

/** One kind of bar (a column of the legend). Tones are the weekly charts' own (.wk-*): the site's green and its grey, never a scale. */
export interface BarSeries { name: string; tone: 'green' | 'dark' | 'light' | 'warn' | 'warn-light'; }

/** One cluster: a bar per series. `texts` is what is written at each bar (already formatted); `mark` shades the cluster. */
export interface BarGroup { label: string; sub?: string; values: number[]; texts: string[]; mark?: boolean; }

/**
 * Grouped bars, built like the Parlamento's weekly charts: HTML columns with rounded tops, the site's green and grey, no chart
 * library. Vertical (a cluster per value of a scale, e.g. B1) or horizontal (a label over its bars, e.g. B2).
 * The bars grow in the first time they are seen ([vpReveal]) and glide to their new size when a switch changes the year;
 * pointing at a cluster darkens it and shows its numbers. Accessible as one image (role="img", aria-label) plus the same numbers
 * as a visually hidden table.
 */
@Component({
  selector: 'vp-chart-bars',
  standalone: true,
  imports: [RevealDirective],
  template: `
    @if (orientation() === 'vertical') {
      <div class="cb v" vpReveal role="img" [attr.aria-label]="title()" [style.max-width.px]="width() * 2">
        <div class="plot" [style.height.px]="height() + (valueLabels() === 'none' ? 4 : 18)" [class.tight]="valueLabels() === 'none'">
          @if (refPct() !== null) { <span class="ref-layer" aria-hidden="true"><span class="ref" [style.bottom.%]="refPct()"></span></span> }
          @for (g of groups(); track $index; let gi = $index) {
            <div class="col" [class.mark]="g.mark" [class.peek]="valueLabels() === 'marked' && !g.mark">
              @for (v of g.values; track $index; let i = $index) {
                <span class="slot" [style.--h]="pct(v)">
                  <b class="val" [class.on]="shows(g)">{{ g.texts[i] }}</b>
                  <i class="bar grow-y" [attr.data-tone]="tone(i)" [style.--i]="gi * g.values.length + i"></i>
                </span>
              }
            </div>
          }
        </div>
        <div class="labs">
          @for (g of groups(); track $index) {
            <span class="lab" [class.mark]="g.mark">{{ g.label }}@if (g.sub) { <small>{{ g.sub }}</small> }</span>
          }
        </div>
      </div>
    } @else {
      <div class="cb h" vpReveal role="img" [attr.aria-label]="title()">
        @for (g of groups(); track $index; let gi = $index) {
          <div class="row" [class.mark]="g.mark">
            <span class="rl">{{ g.label }}@if (g.sub) { <small> {{ g.sub }}</small> }</span>
            @for (v of g.values; track $index; let i = $index) {
              <span class="hb">
                <span class="track"><i class="bar grow-x" [attr.data-tone]="tone(i)" [style.width.%]="pct(v)" [style.--i]="gi * g.values.length + i"></i></span>
                @if (valueLabels() !== 'none') { <b class="hv">{{ g.texts[i] }}</b> }
              </span>
            }
          </div>
        }
      </div>
    }
    @if (legend()) {
      <ul class="legend" aria-hidden="true">
        @for (s of series(); track s.name) { <li><i [attr.data-tone]="s.tone"></i>{{ s.name }}</li> }
      </ul>
    }
    <table class="sr-only">
      <caption>{{ title() }}</caption>
      <thead><tr><th scope="col"></th>@for (s of series(); track s.name) { <th scope="col">{{ s.name }}</th> }</tr></thead>
      <tbody>
        @for (g of groups(); track $index) {
          <tr><th scope="row">{{ g.label }}{{ g.sub ? ' ' + g.sub : '' }}</th>@for (t of g.texts; track $index) { <td>{{ t }}</td> }</tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    [data-tone="green"] { background: var(--green); }
    [data-tone="dark"] { background: var(--rest); }
    [data-tone="light"] { background: var(--pos-a); }
    /* A share worth a second look (sem concurso, logo abaixo do valor): brick, and its lighter twin for a second measure of the same. */
    [data-tone="warn"] { background: var(--warn); }
    [data-tone="warn-light"] { background: color-mix(in srgb, var(--warn) 50%, var(--surface)); }

    /* ---- vertical: clusters side by side, the bars of one cluster touching, values above */
    .v { display: grid; gap: 6px; }
    .plot { --pad: 18px; position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; padding-top: var(--pad); border-bottom: 1px solid var(--line-strong); }
    .plot.tight { --pad: 4px; }
    /* The dashed line lives in the same box as the bars (under the room kept for the values), so 8,3% is 8,3% of a bar. */
    .ref-layer { position: absolute; left: 0; right: 0; bottom: 0; top: var(--pad); z-index: 1; pointer-events: none; }
    .col { display: flex; justify-content: center; align-items: flex-end; gap: 2px; min-width: 0; height: 100%; padding: 0 2px; border-radius: 6px 6px 0 0; transition: background .2s; }
    .col.mark { background: var(--green-soft); }
    .slot { position: relative; display: flex; align-items: flex-end; justify-content: center; flex: 1; max-width: 34px; min-width: 0; height: 100%; }
    .slot .bar { width: 100%; height: calc(var(--h) * 1%); min-height: 2px; }
    .bar { display: block; border-radius: 4px 4px 0 0; transition: height .55s var(--ease-move), width .55s var(--ease-move), filter .15s; }
    /* The value rides on top of its own bar, and glides with it when the year changes. */
    .val { position: absolute; left: 50%; bottom: calc(var(--h) * 1% + 3px); transform: translateX(-50%); font-size: 11px; font-weight: 600; line-height: 1; color: var(--ink);
      white-space: nowrap; opacity: 0; transition: opacity .15s, bottom .55s var(--ease-move); pointer-events: none; }
    .val.on { opacity: 1; }
    .ref { position: absolute; left: 0; right: 0; height: 0; border-top: 1px dashed var(--muted); pointer-events: none; transition: bottom .55s var(--ease-move); }
    @media (hover: hover) {
      .col:hover .bar { filter: brightness(.86); }
      .col.peek:hover .val { opacity: 1; }
      .col:hover { background: var(--band); }
      .col.mark:hover { background: var(--green-soft); }
    }
    .labs { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; }
    .lab { display: grid; justify-items: center; gap: 1px; text-align: center; font-size: 11.5px; line-height: 1.25; color: var(--ink); }
    .lab.mark { font-weight: 600; color: var(--green); }
    .lab small { font-size: 10.5px; color: var(--muted); font-weight: 400; }

    /* ---- horizontal: a label over its bars, the value after each bar */
    .h { display: grid; gap: 14px; max-width: 760px; }
    .row { display: grid; gap: 5px; min-width: 0; padding: 6px 8px; margin: 0 -8px; border-radius: 8px; transition: background .2s; }
    .row.mark { background: var(--green-soft); }
    .rl { font-size: 14px; font-weight: 600; line-height: 1.35; }
    .rl small { font-weight: 400; color: var(--muted); }
    .hb { display: grid; grid-template-columns: minmax(0, 1fr) 6.5em; align-items: center; gap: 10px; }
    .track { display: block; height: 14px; border-radius: 4px; background: var(--band); overflow: hidden; }
    .track .bar { height: 100%; border-radius: 4px; }
    .hv { font-size: 13px; font-weight: 600; white-space: nowrap; }
    @media (hover: hover) { .row:hover { background: var(--band); } .row.mark:hover { background: var(--green-soft); } .row:hover .bar { filter: brightness(.88); } }

    .legend { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 16px; font-size: 13px; color: var(--muted); }
    .legend li { display: inline-flex; align-items: center; gap: 6px; }
    .legend i { width: 10px; height: 10px; border-radius: 2px; flex: none; }
    @media (max-width: 560px) {
      .plot, .labs { gap: 3px; }
      .val { font-size: 10px; }
      .lab { font-size: 10.5px; }
    }
  `
})
export class ChartBarsComponent {
  readonly groups = input.required<BarGroup[]>();
  readonly series = input.required<BarSeries[]>();
  /** What the chart says, for a screen reader (and the tooltip). */
  readonly title = input.required<string>();
  readonly orientation = input<'vertical' | 'horizontal'>('vertical');
  /** A small chart passes less: the drawing is at most twice this wide. */
  readonly width = input(360);
  /** Height of the plot (vertical), in pixels. */
  readonly height = input(200);
  /** The value that is 100% of the scale; the largest value when null. */
  readonly max = input<number | null>(null);
  /** Write the value at every bar, only on the shaded cluster (the others on pointing), or never (it is in the table). */
  readonly valueLabels = input<'all' | 'marked' | 'none'>('all');
  /** The legend under the drawing (a row of small charts explains its one series once, above them). */
  readonly legend = input(true);
  /** A dashed line at this value (vertical only). */
  readonly refValue = input<number | null>(null);

  private readonly scaleMax = computed(() => {
    const m = this.max();
    if (m && m > 0) return m;
    return Math.max(1, ...this.groups().flatMap(g => g.values), this.refValue() ?? 0);
  });

  pct(v: number): number { return v > 0 ? Math.max(0.8, Math.min(100, 100 * v / this.scaleMax())) : 0; }
  readonly refPct = computed(() => { const r = this.refValue(); return r === null ? null : Math.min(100, 100 * r / this.scaleMax()); });
  tone(i: number): string { return this.series()[i]?.tone ?? 'green'; }
  shows(g: BarGroup): boolean { return this.valueLabels() === 'all' || (this.valueLabels() === 'marked' && !!g.mark); }
}
