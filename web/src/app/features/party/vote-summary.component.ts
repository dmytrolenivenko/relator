import { Component, input } from '@angular/core';
import { Vote } from '../../core/models/vote.models';
import { RouterLink } from '@angular/router';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteColumnsComponent } from '../votes/vote-columns.component';
import { ptDate, voteItems } from '../votes/vote-receipts';

/**
 * The first-reading vote of an initiative or an activity row: the result (.result, the same badge as the vote
 * rows), the final vote, each group's position. Same data as /votacoes.
 */
@Component({
  selector: 'vp-vote-summary',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteColumnsComponent],
  template: `
    @if (vote(); as v) {
      <div class="item-line">
        <span class="result" [class.ok]="v.result.value === 'Aprovado'" [class.no]="v.result.value === 'Rejeitado'">{{ v.result.value ?? 'A fonte não indica' }}</span>
        <span>na generalidade, {{ date(v.dates.generalidade) }}</span>
        @if (v.finalResult) { <span>Votação final global: {{ v.finalResult.value }} ({{ date(v.dates.finalGlobal) }})</span> }
        @if (v.conflict) {
          <span [title]="v.conflict">Marcada como unânime no ficheiro, mas a linha oficial mostra posições diferentes</span>
        }
        @if (v.unanimous && !v.conflict) {
          <span>Marcada como unânime no ficheiro oficial</span>
        }
        <vp-src [items]="items(v)" [title]="v.type.value + ' ' + v.number" />
        <a class="open" [routerLink]="['/votacao', v.id]">Ver a votação ›</a>
      </div>
      @if ((!v.unanimous || v.conflict) && v.vote.positions) {
        <vp-vote-columns [vote]="v" [parties]="parties()" [highlight]="highlight()" />
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 6px; }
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
