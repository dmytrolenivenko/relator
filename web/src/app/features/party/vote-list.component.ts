import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Vote } from '../../core/models/vote.models';
import { SourceRef } from '../../core/models/party.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteCardComponent } from '../votes/vote-card.component';
import { LIST_PAGE } from '../../core/site/list-page';

const PAGE = LIST_PAGE;

/** The votes behind a colour of "Como vota": the site's vote row (compact), newest first. */
@Component({
  selector: 'vp-vote-list',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteCardComponent],
  template: `
    <div class="head">
      <span>{{ votes().length }} {{ votes().length === 1 ? 'votação' : 'votações' }}, as mais recentes primeiro</span>
      <vp-src [items]="receipt()" [title]="title()" />
    </div>
    <ol class="items">
      @for (v of visible(); track v.id) {
        <li><vp-vote-card [vote]="v" [parties]="parties()" [highlight]="highlight()" [compact]="true" /></li>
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

  readonly visible = computed(() => this.votes().slice(0, this.moreLink() ? this.initial() : Math.max(this.limit(), this.initial())));

  readonly receipt = computed((): ReceiptItem[] => [
    { label: 'Votações nesta lista', value: String(this.votes().length), src: this.src() },
    ...this.visible().map(v => ({ label: `${v.type.value} ${v.number}`, value: v.vote.line ?? 'A fonte não indica', src: v.vote.src, verifyUrl: v.links.official }))
  ]);
}
