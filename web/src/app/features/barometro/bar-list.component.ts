import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { CategoryInlineComponent } from '../financas/category-inline.component';

/** One row: the category, a bar (0–100 of the list's scale), the value as written, and a line of detail under the name. */
export interface BarRow {
  key: string;
  /** The CPV code before the name ("09"). */
  code?: string;
  label: string;
  /** Length of the bar, 0–100; also what "Ordenar por valor" sorts by. */
  pct: number;
  /** A tick on the bar at this point, 0–100 (B8: the 90th percentile, beside the median the bar shows). */
  tick?: number;
  text: string;
  meta?: string;
  /** In place of the bar when there are too few cases to show a share ("poucos procedimentos (7)"): sorted last. */
  few?: string;
}

type Order = 'value' | 'code';

/**
 * One value per category, as the Parlamento's ranked lists (.rank-list): the name with a line of detail, a bar, the value big
 * on the right. Largest first by default, or by CPV code ("Ordenar por", the site's .choice); ten rows, then "Mostrar todas".
 * The bars rise when first seen and glide when a switch changes what they count (core/auto-reveal.service.ts).
 * The categories are CPV divisions, never named bodies or companies (docs/build-spec-dinheiro.md, rule 4). A division (2-digit code)
 * opens in place, as an accordion (vp-category-inline): its answers, who sells, who buys, its biggest contracts.
 */
@Component({
  selector: 'vp-bar-list',
  standalone: true,
  imports: [NgTemplateOutlet, CategoryInlineComponent],
  template: `
    @if (sortable() && rows().length > 2) {
      <div class="choice" role="group" aria-label="Ordenar por">
        <span class="choice-label">Ordenar por</span>
        <button type="button" [class.on]="order() === 'value'" [attr.aria-pressed]="order() === 'value'" (click)="order.set('value')">{{ valueLabel() }}</button>
        <button type="button" [class.on]="order() === 'code'" [attr.aria-pressed]="order() === 'code'" (click)="order.set('code')">Código CPV</button>
      </div>
    }
    <ol class="rank-list bl" [attr.aria-label]="label()">
      @for (r of shown(); track r.key) {
        <li>
          <ng-template #cells>
            <span class="rank-who">
              <span class="rank-name">@if (r.code) { <b class="code">{{ r.code }}</b> }<span [class.cat]="opens(r)">{{ r.label }}</span></span>
              @if (r.meta) { <span class="rank-meta">{{ r.meta }}</span> }
            </span>
            @if (r.few) {
              <span class="few">{{ r.few }}</span>
            } @else {
              <span class="trk" aria-hidden="true">
                <i class="fill" data-grow="x" [style.width.%]="r.pct"></i>
                @if (r.tick != null) { <i class="tick" [style.left]="'calc(' + r.tick + '% - 1.5px)'"></i> }
              </span>
              <span class="rank-value">{{ r.text }}</span>
            }
          </ng-template>
          @if (opens(r)) {
            <button type="button" class="rank-row" [attr.aria-expanded]="open() === r.key" [attr.aria-controls]="'bl-' + r.key" (click)="toggle(r.key)"><ng-container *ngTemplateOutlet="cells" /></button>
            @if (open() === r.key) {
              <div class="panel opened" [id]="'bl-' + r.key"><vp-category-inline [code]="r.code!" /></div>
            }
          } @else {
            <div class="rank-row"><ng-container *ngTemplateOutlet="cells" /></div>
          }
        </li>
      }
    </ol>
    @if (sorted().length > fold()) {
      <button type="button" class="more" (click)="all.set(!all())">{{ all() ? 'Mostrar menos' : 'Mostrar todas (' + sorted().length + ')' }}</button>
    }
  `,
  styles: `
    :host { display: grid; gap: 10px; min-width: 0; justify-items: start; }
    .bl { width: 100%; }
    .bl > li { display: grid; }
    .opened { display: grid; gap: 16px; margin: 6px 0 14px; padding: 18px 18px 16px; animation: rv-fade .3s var(--ease-move) both; }
    @media (prefers-reduced-motion: reduce) { .opened { animation: none; } }
    .rank-row { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 6.5em; grid-template-areas: "who bar value"; padding: 10px 4px; }
    .rank-name { font-weight: 500; line-height: 1.35; }
    .cat { color: var(--green); }
    .code { margin-right: 6px; font-weight: 600; color: var(--muted); }
    .trk { grid-area: bar; position: relative; display: block; height: 10px; border-radius: 3px; background: var(--band); }
    .trk .fill { position: absolute; inset: 0 auto 0 0; display: block; min-width: 2px; border-radius: 3px; background: var(--green-2); transition: width .55s var(--ease-move), background .15s; }
    .trk .tick { position: absolute; top: -5px; width: 3px; height: 20px; border-radius: 1px; background: var(--ink); transition: left .55s var(--ease-move); }
    .rank-row:hover .fill { background: var(--green); }
    .rank-value { font-size: 18px; }
    .few { grid-column: bar / -1; font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) {
      .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; }
      .few { grid-column: 1 / -1; }
    }
  `
})
export class BarListComponent {
  readonly rows = input.required<BarRow[]>();
  /** What the list counts, for a screen reader. */
  readonly label = input.required<string>();
  /** The "Ordenar por" choice; off for a list that already has its own order (the grounds, by frequency). */
  readonly sortable = input(true);
  /** What sorting by value is called here ("Percentagem", "Dias"). */
  readonly valueLabel = input('Valor');
  /** Rows shown before "Mostrar todas". */
  readonly fold = input(10);

  readonly order = signal<Order>('value');
  /** The division opened in place, one at a time. */
  readonly open = signal<string | null>(null);
  opens = (r: BarRow): boolean => r.code?.length === 2;
  toggle(key: string): void { this.open.set(this.open() === key ? null : key); }
  readonly all = signal(false);

  readonly sorted = computed(() => {
    const rows = [...this.rows()];
    if (!this.sortable()) return rows;
    const byCode = (a: BarRow, b: BarRow) => (a.code ?? a.key).localeCompare(b.code ?? b.key);
    return this.order() === 'code'
      ? rows.sort(byCode)
      : rows.sort((a, b) => (a.few ? 1 : 0) - (b.few ? 1 : 0) || b.pct - a.pct || byCode(a, b));
  });
  readonly shown = computed(() => this.all() ? this.sorted() : this.sorted().slice(0, this.fold()));
}
