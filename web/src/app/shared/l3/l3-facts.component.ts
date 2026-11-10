import { Component, input } from '@angular/core';

/** One key fact: the value first, its label under it, an optional muted line. `text`: a word, not a number (smaller type). */
export interface L3Fact { label: string; value: string; sub?: string | null; text?: boolean }

/**
 * The key facts of an L3 page, right under its head: the site's `.strip.facts` (styles.css, docs/design.md §7.4), one row of
 * cells between thin rules, never a box. At most four on every L3 so the five pages read alike; on a phone they go 2 × 2.
 */
@Component({
  selector: 'vp-l3-facts',
  standalone: true,
  template: `
    @if (facts().length) {
      <dl class="strip facts">
        @for (f of facts(); track f.label) {
          <div>
            <dt class="strip-l">{{ f.label }}</dt>
            <dd class="strip-n" [class.text]="f.text">{{ f.value }}</dd>
            @if (f.sub) { <dd class="strip-l sub">{{ f.sub }}</dd> }
          </div>
        }
      </dl>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .strip { margin: 0; }
    .strip-n { overflow-wrap: anywhere; }
    /* The muted line sits under the label, after it in the reading order too. */
    .strip.facts > div > dd.sub { order: 3; }
  `
})
export class L3FactsComponent {
  readonly facts = input.required<L3Fact[]>();
}
