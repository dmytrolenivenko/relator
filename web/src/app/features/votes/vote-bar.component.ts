import { Component, computed, input } from '@angular/core';
import { partyColor } from '../../core/party-colors';
import { Position, Vote } from '../../core/models/vote.models';
import { POSITION_LABEL } from './vote-receipts';

type Column = Position | 'none';

/** For on the left, abstention in the middle, against on the right (as the charts); then what is not one of the three. */
const ORDER: Column[] = ['F', 'A', 'C', 'X', 'M', 'none'];
const LABEL: Record<Column, string> = { ...POSITION_LABEL, none: 'Não consta da linha oficial' };
/** The three always shown, with 0 when empty; the others only when the line has them. */
const MAIN: Column[] = ['F', 'A', 'C'];

/**
 * Each group's position in one vote: a thin bar (one part per group, so it counts groups, not deputies), then the groups
 * by column. Wide: the columns side by side. Narrow (its own width, not the screen's): the counts in one line and the
 * groups behind "Partidos".
 */
@Component({
  selector: 'vp-vote-bar',
  standalone: true,
  template: `
    <div class="vb" role="img" [attr.aria-label]="summary()">
      @for (c of columns(); track c.key) {
        @if (c.parties.length) { <span [class]="'seg ' + c.key" [style.flex-grow]="c.parties.length"></span> }
      }
    </div>
    <!-- Wide -->
    <dl class="cols">
      @for (c of columns(); track c.key) {
        <div class="col">
          <dt><i [class]="'pos ' + c.key" aria-hidden="true"></i>{{ c.label }} <b>{{ c.parties.length }}</b></dt>
          <dd>
            @for (p of c.parties; track p) {
              <span class="ptag" [class.me]="p === highlight()"><i [style.background]="color(p)"></i>{{ p }}</span>
            } @empty { <span class="none">—</span> }
          </dd>
        </div>
      }
    </dl>
    <!-- Narrow -->
    <details class="pfold">
      <summary><span class="counts">{{ summary() }}</span><span class="open">Partidos</span></summary>
      <dl class="rows">
        @for (c of columns(); track c.key) {
          @if (c.parties.length) {
            <div class="row">
              <dt><i [class]="'pos ' + c.key" aria-hidden="true"></i>{{ c.label }}</dt>
              <dd>@for (p of c.parties; track p) { <span class="ptag" [class.me]="p === highlight()"><i [style.background]="color(p)"></i>{{ p }}</span> }</dd>
            </div>
          }
        }
      </dl>
    </details>
  `,
  styles: `
    :host { display: grid; gap: 8px; container-type: inline-size; }
    .vb { display: flex; gap: 2px; height: 10px; border-radius: 4px; overflow: hidden; }
    .seg.F { background: var(--pos-f); }
    .seg.A { background: var(--pos-a); }
    .seg.C { background: var(--pos-c); }
    .seg.X, .seg.M, .seg.none { background: repeating-linear-gradient(135deg, var(--pos-a) 0 3px, var(--surface) 3px 6px); }
    dl { margin: 0; }
    dd { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
    dt { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); }
    dt b { color: var(--ink); font-weight: 600; }
    .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 16px; font-size: 13px; }
    .col { display: grid; gap: 4px; align-content: start; min-width: 0; }
    .none { color: var(--muted); }
    .pos { display: inline-block; width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .pos.F { background: var(--pos-f); }
    .pos.C { background: var(--pos-c); }
    .pos.A { background: var(--pos-a); }
    .pos.M { background: repeating-linear-gradient(135deg, var(--pos-f) 0 3px, var(--pos-c) 3px 6px); }
    .pos.X { background: var(--surface); border: 1.5px solid var(--muted); }
    .pos.none { background: var(--surface); border: 1.5px dashed var(--line-strong); }
    .pfold { display: none; font-size: 13px; }
    .pfold summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 10px; color: var(--muted); min-height: 32px; }
    .pfold summary::-webkit-details-marker { display: none; }
    .pfold .open { font-weight: 600; color: var(--green); white-space: nowrap; }
    .pfold .open::after { content: ' ▾'; }
    .pfold[open] .open::after { content: ' ▴'; }
    .rows { display: grid; gap: 6px; margin-top: 6px; }
    .row { display: flex; gap: 8px; align-items: baseline; }
    .row dt { width: 96px; flex: none; }
    /* Narrow card: counts in one line, the groups one tap away. */
    @container (max-width: 480px) {
      .cols { display: none; }
      .pfold { display: block; }
    }
  `
})
export class VoteBarComponent {
  /** A vote row (votes.json); or, for a vote with no row of its own (e.g. a final vote on the Percurso), `positions`. */
  readonly vote = input<Vote>();
  readonly positions = input<Record<string, Position | null> | null>(null);
  /** Party codes in the official order; each column lists them in this order. */
  readonly parties = input.required<string[]>();
  /** The group whose page this is: its tag is outlined. */
  readonly highlight = input<string>();

  readonly color = partyColor;

  readonly columns = computed(() => {
    const positions = this.positions() ?? this.vote()?.vote.positions ?? {};
    return ORDER
      .map(key => ({ key, label: LABEL[key], parties: this.parties().filter(p => (positions[p] ?? 'none') === key) }))
      .filter(c => c.parties.length || MAIN.includes(c.key));
  });

  /** "9 a favor · 1 abstenção · 0 contra" (+ the other columns when there are any). */
  readonly summary = computed(() => this.columns()
    .filter(c => c.parties.length || MAIN.includes(c.key))
    .map(c => `${c.parties.length} ${c.label.toLowerCase()}`).join(' · '));
}
