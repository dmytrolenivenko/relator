import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LIST_PAGE } from '../../core/site/list-page';
import { nf } from '../../core/format';

/**
 * «Mostrar mais» — the ONE button for every «more / all / less» (docs/design.md §7.3, §7.0; wording decision D5, 07-12-2026).
 * The look is the global `main .more`; this component owns the words. Keep the list's own state (`limit`, `listLimit()`) where it
 * is: this only draws the button and says `(more)` when it is pressed. Three shapes:
 * - `mode="more"` (default), a list that grows in place: «Mostrar mais 10 · faltam 303» («falta 1»). `shown` of `total` rows are
 *   visible, `step` come with a press. With a `noun`: «Mostrar mais 8 grupos».
 * - `mode="all"`, a list that opens all at once and folds again: «Mostrar mais 7» → «Mostrar menos» (`expanded` says which).
 * - `[link]` (+ `query`), the full list is on another screen: «Ver todas as 45 votações ›» (an `a`, no count if `total` is null).
 * `noun` is [singular, plural]; `masc` picks «todos» for a masculine noun.
 */
@Component({
  selector: 'vp-more',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { style: 'display: contents' },
  template: `
    @if (link(); as to) {
      <a class="more" [routerLink]="to" [queryParams]="query()" [fragment]="fragment() ?? undefined">{{ linkText() }}</a>
    } @else {
      <button type="button" class="more" [attr.aria-expanded]="mode() === 'all' ? expanded() : null"
              [attr.aria-controls]="controls() || null" (click)="more.emit()">{{ text() }}@if (left(); as l) {<span>{{ l }}</span>}</button>
    }`,
})
export class MoreComponent {
  /** Rows visible now. */
  readonly shown = input(0);
  /** Rows in the whole list. */
  readonly total = input<number | null>(0);
  /** How many each press adds (mode «more»). */
  readonly step = input(LIST_PAGE);
  readonly noun = input<readonly [string, string] | null>(null);
  readonly masc = input(false);
  readonly mode = input<'more' | 'all'>('more');
  /** Mode «all»: the list is open (the button then folds it). */
  readonly expanded = input(false);
  readonly controls = input<string | null>(null);
  /** The full list on another screen: an `a` instead of a button. */
  readonly link = input<any[] | string | null>(null);
  readonly query = input<Record<string, unknown> | null>(null);
  readonly fragment = input<string | null>(null);
  readonly more = output<void>();

  private readonly left0 = computed(() => Math.max(0, (this.total() ?? 0) - this.shown()));
  private word(n: number): string { const w = this.noun(); return w ? ' ' + (n === 1 ? w[0] : w[1]) : ''; }

  readonly text = computed(() => {
    if (this.mode() === 'all' && this.expanded()) return 'Mostrar menos';
    const left = this.left0();
    const n = this.mode() === 'all' ? left : Math.min(this.step(), left);
    return `Mostrar mais ${nf(n)}${this.word(n)}`;
  });
  /** «faltam 303» after the count, only while the list grows page by page. */
  readonly left = computed(() => this.mode() === 'more' ? `${this.left0() === 1 ? 'falta' : 'faltam'} ${nf(this.left0())}` : '');
  readonly linkText = computed(() => {
    const n = this.total();
    const w = this.noun();
    const all = this.masc() ? 'todos os' : 'todas as';
    return n == null ? `Ver ${all} ${w ? w[1] : ''} ›` : `Ver ${all} ${nf(n)}${this.word(n)} ›`;
  });
}
