import { Component, input, signal } from '@angular/core';
import { ListRow } from './list-row';
import { ListRowComponent } from './list-row.component';

/**
 * The shared list (docs/design.md §7.3): the rows of any list of items, drawn as vp-list-row, one open at a time. A page builds its
 * rows with the adapter of its kind (vote-row.ts, initiative-row.ts, er-row.ts…) and hands them here; it keeps no open/close state.
 * Filters, counts and «Mostrar mais» stay with the page (vp-filters, vp-more).
 */
@Component({
  selector: 'vp-row-list',
  standalone: true,
  imports: [ListRowComponent],
  template: `
    <div class="ltab">
      <ol class="lrows" [attr.aria-label]="label() || null">
        @for (r of rows(); track r.key) {
          <li><vp-list-row [row]="r" [parties]="parties()" [open]="opened() === r.key" (toggle)="opened.set(opened() === r.key ? null : r.key)" /></li>
        }
      </ol>
    </div>
  `
})
export class RowListComponent {
  readonly rows = input.required<ListRow[]>();
  readonly parties = input<string[]>([]);
  readonly label = input<string>();
  readonly opened = signal<string | null>(null);
}
