import { Component, computed, input } from '@angular/core';
import { partyColor } from '../../core/site/party-colors';
import { Position, Vote } from '../../core/models/vote.models';
import { POSITION_LABEL } from './vote-receipts';

type Column = Position | 'none';

/** Columns in the official line's order (A Favor, Contra, Abstenção, Ausência), then what the line does not give. */
const ORDER: Column[] = ['F', 'C', 'A', 'X', 'M', 'none'];

const LABEL: Record<Column, string> = { ...POSITION_LABEL, none: 'Não consta da linha oficial' };

/**
 * Each group's position written the way the official line is: by column, words first.
 * The column has the vote colour (a square); each party is a tag with its own colour dot (.ptag), so the two never mix.
 */
@Component({
  selector: 'vp-vote-columns',
  standalone: true,
  template: `
    <dl>
      @for (c of columns(); track c.key) {
        <div class="col">
          <dt><i [class]="'pos ' + c.key" aria-hidden="true"></i>{{ c.label }}</dt>
          <dd>
            @for (p of c.parties; track p; let last = $last) {
              <span class="ptag" [class.me]="p === highlight()"><i [style.background]="color(p)"></i>{{ p }}@if (note(); as n) {@if (n(p); as t) { <em>{{ t }}</em>}}</span><span class="sr-only">{{ last ? '' : ', ' }}</span>
            }
          </dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host { display: block; }
    dl { margin: 0; display: flex; flex-wrap: wrap; gap: 6px 22px; font-size: 13px; line-height: 1.45; }
    .col { display: flex; align-items: center; gap: 4px 8px; min-width: 0; flex-wrap: wrap; }
    dt { display: inline-flex; align-items: center; gap: 6px; flex: none; color: var(--muted); }
    dd { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
    em { font-style: normal; font-weight: 500; color: var(--muted); }
    .pos { display: inline-block; width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .pos.F { background: var(--pos-f); }
    .pos.C { background: var(--pos-c); }
    .pos.A { background: var(--pos-a); }
    .pos.M { background: repeating-linear-gradient(135deg, var(--pos-f) 0 3px, var(--pos-c) 3px 6px); }
    .pos.X { background: var(--surface); border: 1.5px solid var(--muted); }
    .pos.none { background: var(--surface); border: 1.5px dashed var(--line-strong); }
  `
})
export class VoteColumnsComponent {
  readonly vote = input.required<Vote>();
  /** Party codes in the official order; each column lists them in this order. */
  readonly parties = input.required<string[]>();
  /** The group whose page this is. */
  readonly highlight = input<string>();
  /** Optional text after a party (e.g. the game's points). */
  readonly note = input<(party: string) => string | null>();

  readonly color = partyColor;

  readonly columns = computed(() => {
    const positions = this.vote().vote.positions ?? {};
    return ORDER
      .map(key => ({ key, label: LABEL[key], parties: this.parties().filter(p => (positions[p] ?? 'none') === key) }))
      .filter(c => c.parties.length);
  });
}
