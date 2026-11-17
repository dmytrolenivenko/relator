import { Component, input } from '@angular/core';
import { InfoComponent } from '../../core/ui/info.component';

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
    /* Phones: one compact row, the numbers side by side in equal cells split by thin rules, the words small under them. */
    @media (max-width: 560px) {
      .counts { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-columns: none; column-gap: 0; border-block: 1px solid var(--line); }
      .counts > li { display: grid; align-content: start; gap: 2px; min-width: 0; padding: 8px 10px; border: 0; }
      .counts > li:first-child { padding-left: 0; }
      .counts > li + li { border-left: 1px solid var(--line); }
      .counts .strip-n { gap: 4px; font-size: 18px; line-height: 1.2; white-space: nowrap; }
      .counts .strip-l { font-size: 11.5px; line-height: 1.25; text-wrap: balance; }
      /* No (i) in the row on a phone: next to a long number it fell to a line of its own. The section's Fontes and Como ler stay. */
      .counts vp-info { display: none; }
    }
    @media (max-width: 360px) { .counts .strip-n { font-size: 16px; } .counts > li { padding-inline: 8px; } }
  `
})
export class FinCountsComponent {
  readonly items = input.required<FinCount[]>();
}
