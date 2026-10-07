import { Component, computed, input, signal } from '@angular/core';
import { Vote } from '../../core/models/vote.models';
import { SourceRef } from '../../core/models/party.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { authorsText } from '../votes/vote-receipts';
import { VoteSummaryComponent } from './vote-summary.component';

const PAGE = 10;

/** The votes behind a colour of "Como vota": official title, proposer, and how every group voted. */
@Component({
  selector: 'vp-vote-list',
  standalone: true,
  imports: [SourceChipComponent, VoteSummaryComponent],
  template: `
    <div class="head">
      <span>{{ votes().length }} {{ votes().length === 1 ? 'votação' : 'votações' }}, as mais recentes primeiro</span>
      <vp-src [items]="receipt()" [title]="title()" />
    </div>
    <ol>
      @for (v of visible(); track v.id) {
        <li>
          <a [href]="v.links.official" target="_blank" rel="noopener">{{ v.title.value }}</a>
          <small>{{ v.type.value }} {{ v.number }} · proposto por {{ authors(v) }}</small>
          <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" />
        </li>
      }
    </ol>
    @if (votes().length > limit()) {
      <button type="button" class="more" (click)="limit.set(limit() + page)">Mostrar mais ({{ votes().length - limit() }})</button>
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; padding: 10px 0 4px; }
    .head { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--muted); }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    li { display: grid; gap: 3px; padding-left: 10px; border-left: 2px solid var(--green-soft); }
    a { color: var(--ink); font-size: 14px; line-height: 1.4; text-decoration-color: var(--line); text-underline-offset: 3px; }
    a:hover { color: var(--green); text-decoration-color: var(--green); }
    small { font-size: 12.5px; color: var(--muted); }
    .more { justify-self: start; min-height: 44px; font: 600 14px var(--sans); color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; padding: 0 16px; cursor: pointer; }
    .more:hover { border-color: var(--green); color: var(--green); }
  `
})
export class VoteListComponent {
  readonly votes = input.required<Vote[]>();
  readonly title = input.required<string>();
  readonly src = input.required<SourceRef>();
  readonly parties = input.required<string[]>();
  readonly highlight = input<string>();

  readonly page = PAGE;
  readonly limit = signal(PAGE);
  readonly authors = authorsText;

  readonly visible = computed(() => this.votes().slice(0, this.limit()));

  readonly receipt = computed((): ReceiptItem[] => [
    { label: 'Votações nesta lista', value: String(this.votes().length), src: this.src() },
    ...this.visible().map(v => ({ label: `${v.type.value} ${v.number}`, value: v.vote.line ?? 'A fonte não indica', src: v.vote.src, verifyUrl: v.links.official }))
  ]);
}
