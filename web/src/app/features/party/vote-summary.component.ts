import { Component, input } from '@angular/core';
import { Vote } from '../../core/models/vote.models';
import { RouterLink } from '@angular/router';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteColumnsComponent } from '../votes/vote-columns.component';
import { ptDate, voteItems } from '../votes/vote-receipts';

/** One first-reading vote in a line: result, final vote, each group's position. Same data as /votacoes. */
@Component({
  selector: 'vp-vote-summary',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteColumnsComponent],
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
      }
      <vp-src [items]="items(v)" [title]="v.type.value + ' ' + v.number" />
      <a class="open" [routerLink]="['/votacao', v.id]">Ver a votação ›</a>
      @if ((!v.unanimous || v.conflict) && v.vote.positions) {
        <vp-vote-columns class="parties" [vote]="v" [parties]="parties()" [highlight]="highlight()" />
      }
    }
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 12.5px; color: var(--muted); }
    .res { font-weight: 700; }
    .res.ok { color: var(--ink); }
    .res.no { color: var(--ink); }
    .parties { flex-basis: 100%; }
    .open { margin-left: auto; font-weight: 600; text-decoration: none; }
    .open:hover { text-decoration: underline; }
  `
})
export class VoteSummaryComponent {
  readonly vote = input.required<Vote>();
  readonly parties = input.required<string[]>();
  /** The group whose page this is. */
  readonly highlight = input<string>();

  readonly date = ptDate;
  readonly items = voteItems;
}
