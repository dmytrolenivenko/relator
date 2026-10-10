import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteCardComponent } from '../votes/vote-card.component';

/**
 * The newest votes on the home page, from summary.json (the same rows as votes.json, so the same receipts
 * as on /votacoes, without loading the whole file). The site's vote row, compact.
 */
@Component({
  selector: 'vp-latest-votes',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteCardComponent],
  template: `
    <div class="section-head">
      <h2 id="latest-title">Últimas votações</h2>
      <vp-src [src]="src()" label="Votações mostradas" [value]="votes().length" />
    </div>
    <ol class="items">
      @for (v of votes(); track v.id) {
        <li><vp-vote-card [vote]="v" [parties]="parties()" [compact]="true" /></li>
      }
    </ol>
    <a class="more" routerLink="/votacoes" [queryParams]="{ tipo: 'todas' }">Ver todas as votações ›</a>
  `,
  styles: `
    :host { display: grid; gap: 4px; }
    .more { margin-top: 12px; }
  `
})
export class LatestVotesComponent {
  /** Newest first; a vote recorded twice is already left out by tools/summary.mjs. */
  readonly votes = input.required<Vote[]>();
  /** Party codes, official order: one position per party. */
  readonly parties = input.required<string[]>();
  /** How the list was chosen. */
  readonly src = input.required<SourceRef>();
}
