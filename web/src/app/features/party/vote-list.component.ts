import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
  imports: [RouterLink, SourceChipComponent, VoteSummaryComponent],
  template: `
    <div class="head">
      <span>{{ votes().length }} {{ votes().length === 1 ? 'votação' : 'votações' }}, as mais recentes primeiro</span>
      <vp-src [items]="receipt()" [title]="title()" />
    </div>
    <ol>
      @for (v of visible(); track v.id) {
        <li>
          <a class="item-title" [routerLink]="['/votacao', v.id]">{{ v.title.value }}</a>
          <small>{{ v.type.value }} {{ v.number }} · proposto por {{ authors(v) }}</small>
          <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" />
        </li>
      }
    </ol>
    @if (votes().length > visible().length) {
      @if (moreLink(); as q) {
        <a class="more" routerLink="/votacoes" [queryParams]="q">Ver todas ({{ votes().length }}) ›</a>
      } @else {
        <button type="button" class="more" (click)="limit.set(limit() + page)">Mostrar mais ({{ votes().length - visible().length }})</button>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; padding: 10px 0 4px; }
    .head { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--muted); }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    li { display: grid; gap: 3px; padding-left: 10px; border-left: 2px solid var(--green-soft); }
    small { font-size: 12.5px; color: var(--muted); }
  `
})
export class VoteListComponent {
  readonly votes = input.required<Vote[]>();
  readonly title = input.required<string>();
  readonly src = input.required<SourceRef>();
  readonly parties = input.required<string[]>();
  readonly highlight = input<string>();
  readonly initial = input(PAGE);
  /** Set: past `initial`, a "Ver todas" link to /votacoes with these filters replaces "Mostrar mais". */
  readonly moreLink = input<Record<string, string> | null>(null);

  readonly page = PAGE;
  readonly limit = signal(PAGE);
  readonly authors = authorsText;

  readonly visible = computed(() => this.votes().slice(0, this.moreLink() ? this.initial() : Math.max(this.limit(), this.initial())));

  readonly receipt = computed((): ReceiptItem[] => [
    { label: 'Votações nesta lista', value: String(this.votes().length), src: this.src() },
    ...this.visible().map(v => ({ label: `${v.type.value} ${v.number}`, value: v.vote.line ?? 'A fonte não indica', src: v.vote.src, verifyUrl: v.links.official }))
  ]);
}
