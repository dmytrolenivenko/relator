import { ChangeDetectionStrategy, Component, effect, input, isDevMode } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TermComponent } from '../../core/glossary/term.component';
import { IconComponent } from '../../core/ui/icon.component';
import { InfoComponent } from '../../core/ui/info.component';
import { statIcon } from './stat-icons';

/**
 * One cell of a stat strip: its symbol, the number, then its few-word label on the same line; an optional muted line under them.
 * `text`: a word, not a number (smaller type). `tone: 'warn'`: the number in the warning colour (always beside its words, never alone).
 */
export interface StatCell {
  n: string;
  label: string;
  /** The sentence behind the (i) next to the label. */
  info?: string;
  /** A muted line under the label. */
  sub?: string | null;
  text?: boolean;
  tone?: 'warn';
  /** The cell's symbol (a key of `ICONS`, `s-*`); left out, `statIcon(label, n)` picks one from the words and the number's unit (shared/ui/stat-icons.ts). */
  icon?: string;
  /** A small muted qualifier after the number («de 12 (50%)»). */
  note?: string;
  /** The number is a link (a person's name). */
  to?: unknown[] | string;
  /** A glossary word inside the label: `word` must appear in `label`; it becomes a `vp-term` for the glossary entry `t`. */
  term?: { t: string; word: string };
  /** A small link under the cell («Ver a lista ›»). */
  go?: { label: string; to: unknown[] | string; fragment?: string; aria?: string };
}


/**
 * «Key numbers» — the ONE strip of 2 to 4 numbers (docs/design.md §7.4, §7.0): `.strip.facts` in `styles.css`, one row of equal cells
 * between thin rules, never a box; each cell leads with its symbol (`icon`, else picked from the label), two cells to a row on a phone; one number size everywhere.
 * The strip has no `Fontes` of its own, and never a cell: the chip is in the `src` of the `vp-section-head` of the section the numbers open (docs/design.md §7.8). More than four cells is a bug
 * (a dev warning says so); the rest belongs in a list.
 */
@Component({
  selector: 'vp-stat-strip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, InfoComponent, RouterLink, TermComponent],
  template: `
    @if (cells().length) {
      <dl class="strip facts">
        @for (c of cells(); track $index) {
          <div>
            <dt class="strip-l"><span class="strip-ic" aria-hidden="true"><vp-icon [name]="c.icon ?? icon(c)" /></span>@if (c.term; as t) { <ng-container>{{ before(c) }}<vp-term [t]="t.t">{{ t.word }}</vp-term>{{ after(c) }}</ng-container> } @else { {{ c.label }} }@if (c.info) { <vp-info [label]="'Sobre: ' + c.label">{{ c.info }}</vp-info> }</dt>
            <dd class="strip-n" [class.text]="c.text" [class.warn]="c.tone === 'warn'">@if (c.to) { <a [routerLink]="c.to">{{ c.n }}</a> } @else { {{ c.n }} }@if (c.note) { <small>{{ c.note }}</small> }</dd>
            @if (c.sub) { <dd class="strip-l sub">{{ c.sub }}</dd> }
            @if (c.go; as g) { <dd class="strip-go"><a [routerLink]="g.to" [fragment]="g.fragment" [attr.aria-label]="g.aria || null">{{ g.label }}</a></dd> }
          </div>
        }
      </dl>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .strip { margin: 0; }
    .strip-n { white-space: nowrap; }
    .strip-n.text { white-space: normal; overflow-wrap: anywhere; }
    .strip-l vp-info { margin-left: 4px; }
    /* The symbol, the number and the label share a line; the muted line and the link sit under them (order and widths: .strip.facts in styles.css).
       The symbol is a decorative span inside the dt (a dd before its dt is not valid in a <dl>); it is placed absolutely at the cell's left. */
    .strip.facts > div > dd.strip-go { margin: 2px 0 0; }
  `
})
export class StatStripComponent {
  readonly cells = input.required<StatCell[]>();

  constructor() {
    effect(() => {
      if (isDevMode() && this.cells().length > 4) console.warn(`vp-stat-strip: ${this.cells().length} cells; the strip takes 2 to 4 (docs/design.md §7.4).`);
    });
  }

  icon(c: StatCell): string { return statIcon(c.label, c.n); }
  before(c: StatCell): string { return c.label.slice(0, Math.max(0, c.label.indexOf(c.term!.word))); }
  after(c: StatCell): string { const i = c.label.indexOf(c.term!.word); return i < 0 ? '' : c.label.slice(i + c.term!.word.length); }
}
