import { Component, computed, input, output, signal } from '@angular/core';

/** One row of a card: its bar is `pct` (0–100 of the card's scale); `warn` paints it brick (a rate to look at twice). */
export interface RankRow { key: string; label: string; sub?: string; pct: number; text: string; warn?: boolean }

/**
 * A card that says its finding first (the headline, a sentence from the data), then shows the rows behind it as bars. A row is a
 * filter: a click picks it (the page cross-filters every chart), a second click lets it go. The first rows show; "Ver todas" opens the rest.
 */
@Component({
  selector: 'vp-rank-card',
  standalone: true,
  template: `
    <section class="card" [attr.aria-label]="heading()">
      <header>
        <h3>{{ heading() }}</h3>
        <p class="say"><ng-content /></p>
      </header>
      <ol>
        @for (r of shown(); track r.key; let i = $index) {
          <li>
            <button type="button" class="row" [class.on]="selected() === r.key" [class.dim]="!!selected() && selected() !== r.key" [class.warn]="r.warn" [attr.aria-pressed]="selected() === r.key" (click)="pick.emit(r.key)">
              <span class="who"><span class="nm">{{ r.label }}</span>@if (r.sub) { <small>{{ r.sub }}</small> }</span>
              <span class="trk"><i [style.width.%]="r.pct" [style.--i]="i"></i></span>
              <span class="val">{{ r.text }}</span>
            </button>
          </li>
        }
      </ol>
      @if (rows().length > fold()) {
        <button type="button" class="all" (click)="open.set(!open())">{{ open() ? 'Mostrar só ' + fold() : 'Ver as ' + rows().length }}</button>
      }
    </section>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .card { display: grid; gap: 8px; align-content: start; height: 100%; padding: 16px 16px 10px; border: 1px solid var(--line-strong); border-radius: 14px; background: var(--surface); }
    h3 { margin: 0; font-size: 12.5px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
    .say { margin: 2px 0 0; font-size: 17px; line-height: 1.35; color: var(--ink); text-wrap: pretty; }
    ol { list-style: none; margin: 4px 0 0; padding: 0; }
    .row { width: 100%; display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 5.6em; align-items: center; gap: 4px 12px; padding: 8px 6px; border: 0; border-bottom: 1px solid var(--line); background: none; font: inherit; text-align: left; color: var(--ink); cursor: pointer; transition: background .15s, opacity .25s; }
    .row:hover, .row.on { background: var(--green-soft); }
    .row:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
    .row.dim { opacity: .5; }
    .nm { display: block; font-size: 14px; font-weight: 600; color: var(--green); line-height: 1.25; }
    .who small { display: block; font-size: 12px; color: var(--muted); }
    .trk { display: block; height: 9px; border-radius: 4px; background: var(--band); overflow: hidden; }
    .trk > i { display: block; height: 100%; min-width: 2px; border-radius: 4px; background: var(--amount); transform-origin: 0 50%; transition: width var(--move), background .2s; animation: rc-grow var(--rv-dur) var(--ease-grow) both; animation-delay: min(calc(var(--i) * var(--rv-step)), var(--rv-cap)); }
    .row.warn .trk > i { background: var(--warn-mid); }
    .row:hover .trk > i, .row.on .trk > i { background: var(--amount-strong); }
    .row.warn:hover .trk > i, .row.warn.on .trk > i { background: var(--warn); }
    .val { text-align: right; font-size: 15px; font-weight: 600; white-space: nowrap; }
    .all { justify-self: start; padding: 4px 0; border: 0; background: none; font: 600 13px var(--sans); color: var(--green); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    @keyframes rc-grow { from { transform: scaleX(0); } }
    @media (max-width: 560px) { .row { grid-template-columns: minmax(0, 1fr) auto; } .trk { grid-column: 1 / -1; } }
    @media (prefers-reduced-motion: reduce) { .trk > i { animation: none; transition: none; } }
  `
})
export class RankCardComponent {
  readonly heading = input.required<string>();
  readonly rows = input.required<RankRow[]>();
  readonly selected = input<string | null>(null);
  readonly fold = input(6);
  readonly pick = output<string>();
  protected readonly open = signal(false);
  protected readonly shown = computed(() => this.open() || this.rows().length <= this.fold() ? this.rows() : this.pickedFirst());
  /** The first rows; a picked row further down stays visible. */
  private pickedFirst(): RankRow[] {
    const head = this.rows().slice(0, this.fold()), s = this.selected();
    const extra = s && !head.some(r => r.key === s) ? this.rows().filter(r => r.key === s) : [];
    return [...head, ...extra];
  }
}
