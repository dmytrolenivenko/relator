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
    /* Deputados' two key numbers: smaller than other strips. */
    .counts { max-width: 720px; }
    .counts > li { padding-top: 8px; padding-bottom: 8px; }
    /* Phone: the first number is the headline, its label under it; the others in one row of small cells under a hairline. */
    @media (max-width: 560px) {
      .counts { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px; }
      .counts > li { display: grid; gap: 1px; padding: 10px 0; border: 0; border-top: 1px solid var(--line); }
      .counts > li:first-child { grid-column: 1 / -1; padding-top: 6px; border-top: 0; }
      .counts > li:first-child .strip-n { font-size: 30px; }
      .counts > li:not(:first-child) .strip-n { font-size: 20px; }
      .counts .strip-l { font-size: 13px; }
    }
  `
})
export class FinCountsComponent {
  readonly items = input.required<FinCount[]>();
}
