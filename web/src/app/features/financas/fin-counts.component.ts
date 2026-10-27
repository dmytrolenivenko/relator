import { Component, input } from '@angular/core';
import { InfoComponent } from '../../core/info.component';

/** One key number of a Finanças screen: the number, its few-word label, and the sentence behind (i). */
export interface FinCount { n: string; label: string; info?: string }

/**
 * The key numbers under a Finanças screen's title, exactly as Deputados has them (.strip.counts): the number with its (i), the
 * label under it; two or three, never more. Explanations live behind the (i), not above the numbers.
 */
@Component({
  selector: 'vp-fin-counts',
  standalone: true,
  imports: [InfoComponent],
  template: `
    <ul class="strip counts">
      @for (c of items(); track c.label) {
        <li>
          <span class="strip-n">{{ c.n }}@if (c.info) { <vp-info [label]="'Sobre: ' + c.label">{{ c.info }}</vp-info> }</span>
          <span class="strip-l">{{ c.label }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    /* Deputados' two key numbers: smaller than other strips; on a phone one per line, the number beside its label. */
    .counts { max-width: 720px; }
    .counts > li { padding-top: 8px; padding-bottom: 8px; }
    @media (max-width: 560px) {
      .counts { grid-auto-flow: row; grid-template-columns: 1fr; }
      .counts > li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; padding: 8px 0; border-left: 0; }
      .counts > li + li { border-top: 1px solid var(--line); }
      .counts .strip-n { font-size: 22px; }
    }
  `
})
export class FinCountsComponent {
  readonly items = input.required<FinCount[]>();
}
