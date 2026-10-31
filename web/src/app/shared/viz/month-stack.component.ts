import { Component, computed, input, output, signal } from '@angular/core';

/** One month: its columns' values by way of awarding (the four kinds), already in the unit the chart shows. */
export interface MonthItem { key: string; label: string; values: number[]; text: string }

/**
 * A calendar of money: one column per month, stacked by how each contract was awarded (the site's four kind colours), the total
 * on top. Columns rise from the base in turn on first sight; a click picks a month (the page opens what ends then, in place).
 */
@Component({
  selector: 'vp-month-stack',
  standalone: true,
  template: `
    <div class="cal" [class.has-sel]="!!selected()" role="group" [attr.aria-label]="label()" [style.--n]="cols().length">
      @for (m of cols(); track m.key; let i = $index) {
        <button type="button" class="mo" [class.peak]="m.peak" [class.on]="selected() === m.key" [class.dim]="!!selected() && selected() !== m.key"
                [attr.aria-pressed]="selected() === m.key" [attr.aria-label]="m.label + ': ' + m.text" (click)="pick.emit(m.key)">
          <span class="plot">
            <span class="stack" [style.height.%]="m.h" [style.--i]="i">
              <span class="top">{{ m.text }}</span>
              @for (s of m.segs; track $index) { <i [style.flex-grow]="s.v" [style.background]="s.color" [attr.title]="s.name + ': ' + money(s.v)"></i> }
            </span>
          </span>
          <span class="lab"><span>{{ m.head }}</span>@if (m.tail) { <small>{{ m.tail }}</small> }</span>
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; container-type: inline-size; }
    .cal { display: grid; grid-template-columns: repeat(var(--n, 13), minmax(0, 1fr)); gap: 6px; height: var(--cal-h, 300px); }
    .mo { display: flex; flex-direction: column; min-width: 0; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; color: var(--ink); }
    .plot { flex: 1; display: flex; align-items: flex-end; justify-content: center; padding-top: 24px; min-height: 0; }
    .stack { position: relative; width: min(100%, 46px); display: flex; flex-direction: column-reverse; gap: 1px; transform-origin: 50% 100%; transition: height var(--move), opacity .25s;
      animation: ms-rise var(--rv-dur) var(--ease-grow) both; animation-delay: min(calc(var(--i) * var(--rv-step)), var(--rv-cap)); }
    .stack i:last-child { border-radius: 5px 5px 2px 2px; }
    .stack i { display: block; min-height: 0; border-radius: 2px; position: relative; transition: flex-grow var(--move), transform .3s ease; }
    .stack i::before { content: ''; position: absolute; inset: 0; background: inherit; border-radius: inherit; transition: top .3s ease; }
    /* As the weekly bars of Votações: the part under the pointer rises 14px, the parts above and the total slide up with it; up in .1s, back in .3s. */
    @media (hover: hover) {
      .stack i:hover { z-index: 1; }
      .stack i:hover::before { top: -14px; border-radius: 5px 5px 2px 2px; transition: top .1s ease-out; }
      .stack i:hover ~ i { transform: translateY(-14px); transition: flex-grow var(--move), transform .1s ease-out; }
      .mo:has(.stack i:hover) .top { transform: translateX(-50%) translateY(-14px); }
    }
    /* One total at a time, above its own column: the one pointed at, else the chosen month, else the peak. Never a box over the others. */
    .top { position: absolute; left: 50%; bottom: calc(100% + 5px); transform: translateX(-50%); font-size: 12px; font-weight: 600; white-space: nowrap; opacity: 0; transition: opacity .15s, transform .3s ease; pointer-events: none; }
    .mo.peak .top, .mo.on .top, .mo:hover .top { opacity: 1; }
    .cal.has-sel .mo.peak:not(.on) .top, .cal:has(.mo:hover) .mo:not(:hover) .top { opacity: 0; }
    .lab { padding-top: 6px; margin-top: 4px; border-top: 1px solid var(--line-strong); text-align: center; font-size: 12.5px; color: var(--muted); }
    .mo.on .lab { color: var(--ink); font-weight: 700; border-top: 3px solid var(--ink); margin-top: 2px; }
    .mo.dim .stack { opacity: .35; }
    /* Touch: the tapped month while its card is open (TapPeekService): the top part rises 14px, the others faded, as the weekly bars.
       In quickly (.1s), back gently (.3s): the pace of the weekly charts. */
    .stack { transition: height var(--move), opacity .3s ease; }
    .mo.peeked .stack i:last-child::before { top: -14px; border-radius: 5px 5px 2px 2px; transition: top .1s ease-out; }
    /* The card already says the total: no number above any column while it is open (never the same figure twice). */
    .cal:has(.mo.peeked) .top { opacity: 0 !important; }
    .cal:has(.mo.peeked) .mo:not(.peeked) .stack { opacity: .35; transition: height var(--move), opacity .1s ease-out; }
    .mo.peeked .lab { color: var(--ink); font-weight: 700; }
    .mo:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 4px; }
    @keyframes ms-rise { from { transform: scaleY(0); } }
    .lab > span, .lab > small { display: inline; }
    .lab > small { margin-left: .25em; font-size: inherit; }
    /* A narrow chart (a card, a phone): one total (the peak or the chosen month), and the month over its year in two short lines,
       flat, never standing on end. */
    @container (max-width: 520px) {
      .top { display: none; } .mo.peak .top, .mo.on .top { display: block; }
      .lab { display: grid; justify-items: center; gap: 0; padding-top: 5px; font-size: 11px; line-height: 1.15; border-top-color: var(--line); }
      .lab > small { margin: 0; font-size: 10px; color: var(--muted); }
      .mo.on .lab > small { color: var(--ink); }
    }
    @media (max-width: 560px) { .cal { height: var(--cal-h-phone, 190px); gap: 4px; } .plot { padding-top: 20px; } .stack i:last-child { border-radius: 4px 4px 1px 1px; } }
    @media (prefers-reduced-motion: reduce) { .stack { animation: none; transition: none; } }
  `
})
export class MonthStackComponent {
  readonly months = input.required<MonthItem[]>();
  readonly colors = input<string[]>(['var(--kind-0)', 'var(--kind-1)', 'var(--kind-2)', 'var(--kind-3)']);
  readonly names = input<string[]>(['Concurso', 'Consulta prévia', 'Ajuste direto', 'Outro']);
  /** Only these kinds are drawn (the filter); null = all. */
  readonly only = input<number | null>(null);
  readonly selected = input<string | null>(null);
  readonly label = input('Contratos a terminar, mês a mês');
  /** The value a full-height column stands for (e.g. the approved total); null = the tallest column. */
  readonly scale = input<number | null>(null);
  /** A segment's tooltip, in the chart's unit (euros by default). */
  readonly format = input<(v: number) => string>(v => v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' M€' : Math.round(v / 1e3) + ' mil €');
  readonly pick = output<string>();
  /** On a phone a chart scaled to a reference (61% of the approved budget) left its top third empty: there the tallest month fills it. */
  private readonly phone = signal(typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches);
  money(v: number): string { return this.format()(v); }

  readonly cols = computed(() => {
    const only = this.only();
    const vals = (m: MonthItem) => m.values.map((v, i) => only === null || only === i ? v : 0);
    const totals = this.months().map(m => vals(m).reduce((s, v) => s + v, 0));
    const max = Math.max(1, this.phone() ? 0 : this.scale() ?? 0, ...totals);
    return this.months().map((m, i) => ({
      key: m.key, label: m.label, head: m.label.split(' ')[0], tail: m.label.split(' ').slice(1).join(' '), text: m.text, h: 100 * totals[i] / max, peak: totals[i] === max,
      segs: vals(m).map((v, k) => ({ v, color: this.colors()[k], name: this.names()[k] })).filter(s => s.v > 0)
    }));
  });
}
