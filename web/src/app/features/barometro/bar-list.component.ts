import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { CategoryInlineComponent } from '../financas/category-inline.component';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';
import { MoreComponent } from '../../shared/ui/more.component';
import { SwitchComponent } from '../../shared/switch.component';

let barListUid = 0;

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
 * on the right. Largest first by default, or by CPV code ("Ordenar por", a vp-switch); ten rows, then "Mostrar todas".
 * The bars rise when first seen and glide when a switch changes what they count (core/ui/auto-reveal.service.ts).
 * The categories are CPV divisions, never named bodies or companies (docs/dinheiro/build-spec.md, rule 4). A division (2-digit code)
 * opens in place (li[vp-orow], local, not in the address; vp-category-inline in an .od): its answers, who sells, who buys, its biggest contracts.
 */
@Component({
  selector: 'vp-bar-list',
  standalone: true,
  imports: [MoreComponent, SwitchComponent, NgTemplateOutlet, CategoryInlineComponent, OrowComponent, OrowNameComponent],
  template: `
    @if (sortable() && rows().length > 2) {
      <vp-switch label="Ordenar por" [options]="orderOptions()" [value]="order()" (pick)="order.set($any($event))" />
    }
    <ol class="rank-list bl orows" [attr.aria-label]="label()">
      @for (r of shown(); track r.key) {
        <ng-template #figures>
          @if (r.few) {
            <span class="few">{{ r.few }}</span>
          } @else {
            <span class="bar-track" aria-hidden="true">
              <i class="fill" data-grow="x" [style.width.%]="r.pct"></i>
              @if (r.tick != null) { <i class="tick" [style.left]="'calc(' + r.tick + '% - 1.5px)'"></i> }
            </span>
            <span class="rank-value">{{ r.text }}</span>
          }
        </ng-template>
        <!-- One shell for every row; a code that is not a division has nothing to open (no chevron, no click) but keeps the same grid. -->
        <li vp-orow [opens]="opens(r)" [open]="open() === r.key" [key]="uid + '-' + r.key" [label]="r.label" (toggle)="toggle(r.key)">
          <div class="rank-row">
            <span class="rank-who">
              <span class="rank-name">@if (r.code) { <b class="code">{{ r.code }}</b> }<vp-orow-name>{{ r.label }}</vp-orow-name></span>
              @if (r.meta) { <span class="rank-meta">{{ r.meta }}</span> }
            </span>
            <ng-container *ngTemplateOutlet="figures" />
          </div>
          @if (opens(r) && open() === r.key) {
            <div orow-open class="od"><vp-category-inline [code]="r.code!" /></div>
          }
        </li>
      }
    </ol>
    @if (sorted().length > fold()) {
      <vp-more mode="all" [shown]="fold()" [total]="sorted().length" [expanded]="all()" (more)="all.set(!all())" />
    }
  `,
  styles: `
    :host { display: grid; gap: 10px; min-width: 0; justify-items: start; }
    .bl { width: 100%; }
    .bl > li { display: grid; }
    .rank-row { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 6.5em; grid-template-areas: "who bar value"; padding: 10px 4px; }
    .rank-name { font-weight: 500; line-height: 1.35; }
    .code { margin-right: 6px; font-weight: 600; color: var(--muted); }
    .bar-track { grid-area: bar; position: relative; overflow: visible; }
    .bar-track .fill { position: absolute; inset: 0 auto 0 0; display: block; min-width: 2px; border-radius: 4px; background: var(--amount); transition: width var(--move), background .15s; }
    .bar-track .tick { position: absolute; top: -6px; width: 3px; height: 20px; border-radius: 1px; background: var(--ink); transition: left var(--move); }
    .rank-row:hover .fill { background: var(--amount-strong); }
    .rank-value { font-size: 18px; }
    .few { grid-column: bar / -1; font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) {
      .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; }
      .few { grid-column: 1 / -1; }
    }
  `
})
export class BarListComponent {
  /** Unique per list: the same list can stand twice on a page, and the opened part's id carries it. */
  protected readonly uid = ++barListUid;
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
  readonly orderOptions = computed(() => [{ key: 'value', label: this.valueLabel() }, { key: 'code', label: 'Código CPV' }]);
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
