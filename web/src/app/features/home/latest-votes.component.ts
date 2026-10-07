import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteColumnsComponent } from '../votes/vote-columns.component';
import { ptDate, voteItems } from '../votes/vote-receipts';

/**
 * The newest votes on the home page, from summary.json (the same rows as votes.json, so the same receipts
 * as on /votacoes, without loading the whole file).
 */
@Component({
  selector: 'vp-latest-votes',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteColumnsComponent],
  template: `
    <div class="head">
      <div class="title-row">
        <h2 id="latest-title">Últimas votações</h2>
        <vp-src [src]="src()" label="Votações mostradas" [value]="votes().length" />
      </div>
    </div>
    <ol class="list">
      @for (v of votes(); track v.id) {
        <li class="vote">
          <div class="when">
            <span class="date">{{ date(v.dates.generalidade) }}</span>
            <span class="res" [class.ok]="v.result.value === 'Aprovado'">{{ v.result.value ?? '—' }}</span>
          </div>
          <div class="what">
            <div class="meta">
              <span>{{ v.type.value }} {{ v.number }}</span>
              <vp-src [items]="items(v)" [title]="v.type.value + ' ' + v.number" />
            </div>
            <a class="title" [routerLink]="['/votacao', v.id]">{{ v.title.value }}</a>
            @if (v.unanimous && !v.conflict) {
              <p class="unan">Marcada como unânime no ficheiro oficial.</p>
            } @else if (v.vote.positions) {
              <vp-vote-columns [vote]="v" [parties]="parties()" />
            }
          </div>
        </li>
      }
    </ol>
    <a class="all" routerLink="/votacoes">Ver todas as votações</a>
  `,
  styles: `
    :host { display: grid; gap: 0; }
    .head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 10px 16px; padding-bottom: 12px; border-bottom: 1px solid var(--line-strong); }
    .title-row { display: flex; align-items: baseline; gap: 10px; }
    h2 { margin: 0; font-size: clamp(24px, 4vw, 30px); }
    .list { list-style: none; margin: 0; padding: 0; }
    .vote { display: flex; flex-wrap: wrap; gap: 10px 28px; padding: 20px 0; border-bottom: 1px solid var(--line); }
    .when { flex: 0 0 130px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; font-size: 13px; color: var(--muted); }
    /* Result as a neutral tag: no colour says "good" or "bad". */
    .res { padding: 2px 8px; border: 1px solid var(--line); border-radius: 4px; background: var(--band); color: var(--ink); font-weight: 600; font-size: 12.5px; }
    .res.ok { background: var(--green-soft); border-color: transparent; }
    .what { flex: 1 1 420px; min-width: 0; display: grid; gap: 8px; }
    .meta { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--muted); }
    .title { font-size: 18px; font-weight: 600; line-height: 1.35; color: var(--ink); text-decoration: none; overflow-wrap: anywhere; text-wrap: pretty; }
    .title:hover { color: var(--green); text-decoration: underline; }
    .unan { margin: 0; font-size: 13px; color: var(--muted); }
    .all { justify-self: start; margin-top: 16px; font-weight: 600; }
    @media (max-width: 560px) { .when { flex-basis: 100%; flex-direction: row; align-items: center; gap: 10px; } }
  `
})
export class LatestVotesComponent {
  /** Newest first; a vote recorded twice is already left out by tools/summary.mjs. */
  readonly votes = input.required<Vote[]>();
  /** Party codes, official order: one position per party. */
  readonly parties = input.required<string[]>();
  /** How the list was chosen. */
  readonly src = input.required<SourceRef>();

  readonly items = voteItems;
  readonly date = ptDate;
}
