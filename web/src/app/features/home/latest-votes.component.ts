import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ListRow } from '../../shared/list-row/list-row';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { voteRow } from '../votes/vote-row';

/**
 * The newest votes on the home page, from summary.json (the same rows as votes.json, so the same receipts
 * as on /votacoes, without loading the whole file). Since 28-11-2026 the Votações list's own rows (vp-list-row): one line each, the plain
 * title («Em palavras simples») while closed, opened in place; the three big vote cards made the home twice as long on a phone.
 */
@Component({
  selector: 'vp-latest-votes',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, ListRowComponent],
  template: `
    <div class="section-head">
      <h2 id="latest-title">Últimas votações</h2>
      <vp-src [src]="src()" label="Votações mostradas" [value]="votes().length" />
    </div>
    <div class="ltab">
      <ol class="lrows">
        @for (v of votes(); track v.id) {
          <li><vp-list-row [row]="row(v)" [parties]="parties()" [open]="opened() === v.id" (toggle)="opened.set(opened() === v.id ? null : v.id)" /></li>
        }
      </ol>
    </div>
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

  readonly opened = signal<string | null>(null);
  private readonly rows = new Map<string, ListRow>();
  row(v: Vote): ListRow { let r = this.rows.get(v.id); if (!r) this.rows.set(v.id, r = voteRow(v)); return r; }
}
