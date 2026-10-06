import { Component, input } from '@angular/core';
import { Position, Vote } from '../../core/models/vote.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { POSITION_LABEL, ptDate, voteItems } from '../votes/vote-receipts';

/** One first-reading vote in a line: result, final vote, each group's position. Same data as /votacoes. */
@Component({
  selector: 'vp-vote-summary',
  standalone: true,
  imports: [SourceChipComponent],
  template: `
    @if (vote(); as v) {
      <span class="res" [class.ok]="v.result.value === 'Aprovado'" [class.no]="v.result.value === 'Rejeitado'">
        {{ v.result.value ?? 'A fonte não indica' }} na generalidade ({{ date(v.dates.generalidade) }})
      </span>
      @if (v.finalResult) { <span class="final">· votação final global: {{ v.finalResult.value }} ({{ date(v.dates.finalGlobal) }})</span> }
      @if (v.conflict) {
        <span class="unan" [title]="v.conflict">· marcada como unânime no ficheiro, mas a linha oficial mostra posições diferentes</span>
      }
      @if (v.unanimous && !v.conflict) {
        <span class="unan">· marcada como unânime no ficheiro oficial</span>
      } @else if (v.vote.positions) {
        <span class="parties">
          @for (p of parties(); track p) {
            <span class="p" [class.me]="p === highlight()" [title]="p + ': ' + label(v, p)"><i [class]="'pos ' + (v.vote.positions[p] ?? 'none')"></i>{{ p }}<span class="sr-only">: {{ label(v, p) }}</span></span>
          }
        </span>
      }
      <vp-src [items]="items(v)" [title]="v.type.value + ' ' + v.number" />
    }
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 12.5px; color: var(--muted); }
    .res { font-weight: 700; }
    .res.ok { color: var(--ink); }
    .res.no { color: var(--ink); }
    .parties { display: inline-flex; flex-wrap: wrap; gap: 2px 10px; font: 500 12px var(--mono); color: var(--ink); }
    .p { display: inline-flex; align-items: center; gap: 4px; }
    .p.me { font-weight: 700; text-decoration: underline; text-underline-offset: 2px; }
    .pos { display: inline-block; width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .pos.F { background: var(--pos-f); }
    .pos.C { background: var(--pos-c); }
    .pos.A { background: var(--pos-a); }
    .pos.M { background: repeating-linear-gradient(135deg, var(--pos-f) 0 3px, var(--pos-c) 3px 6px); }
    .pos.X { background: var(--surface); border: 1.5px solid var(--muted); }
    .pos.none { background: var(--surface); border: 1.5px dashed var(--line); }
  `
})
export class VoteSummaryComponent {
  readonly vote = input.required<Vote>();
  readonly parties = input.required<string[]>();
  /** The group whose page this is. */
  readonly highlight = input<string>();

  readonly date = ptDate;
  readonly items = voteItems;

  label(v: Vote, p: string): string {
    const pos: Position | null = v.vote.positions?.[p] ?? null;
    return pos ? POSITION_LABEL[pos] : 'não consta da linha oficial';
  }
}
