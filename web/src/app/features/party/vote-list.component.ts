import { Component, computed, input, signal } from '@angular/core';
import { Vote } from '../../core/models/vote.models';
import { SourceRef } from '../../core/models/party.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { ListRow } from '../../shared/list-row/list-row';
import { voteRow } from '../votes/vote-row';
import { LIST_PAGE } from '../../core/site/list-page';
import { MoreComponent } from '../../shared/ui/more.component';

const PAGE = LIST_PAGE;

/** The votes behind a colour of "Como vota": the site's list row (vp-list-row, as Votações), newest first. */
@Component({
  selector: 'vp-vote-list',
  standalone: true,
  imports: [MoreComponent, SourceChipComponent, ListRowComponent],
  template: `
    <div class="head">
      <span>{{ votes().length }} {{ votes().length === 1 ? 'votação' : 'votações' }}, as mais recentes primeiro</span>
    </div>
    <p class="strip-src"><vp-src [items]="receipt()" [title]="title()" /></p>
    <div class="ltab">
      <ol class="lrows">
        @for (r of rows(); track r.key) {
          <li><vp-list-row [row]="r" [parties]="parties()" [open]="opened() === r.key" (toggle)="opened.set(opened() === r.key ? null : r.key)" /></li>
        }
      </ol>
    </div>
    @if (votes().length > visible().length) {
      @if (moreLink(); as q) {
        <vp-more link="/votacoes" [query]="q" [total]="votes().length" [noun]="['votação', 'votações']" />
      } @else {
        <vp-more [shown]="visible().length" [total]="votes().length" [step]="page" (more)="limit.set(limit() + page)" />
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; padding: 10px 0 4px; }
    .head { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); }
  `
})
export class VoteListComponent {
  readonly votes = input.required<Vote[]>();
  readonly title = input.required<string>();
  readonly src = input.required<SourceRef>();
  readonly parties = input.required<string[]>();
  readonly initial = input(PAGE);
  /** Set: past `initial`, a "Ver todas" link to /votacoes with these filters replaces "Mostrar mais". */
  readonly moreLink = input<Record<string, string> | null>(null);

  readonly page = PAGE;
  readonly limit = signal(PAGE);

  readonly visible = computed(() => this.votes().slice(0, this.moreLink() ? this.initial() : Math.max(this.limit(), this.initial())));

  readonly rows = computed((): ListRow[] => this.visible().map(voteRow));
  /** The one opened row, one at a time as in every list. */
  readonly opened = signal<string | null>(null);

  readonly receipt = computed((): ReceiptItem[] => [
    { label: 'Votações nesta lista', value: String(this.votes().length), src: this.src() },
    ...this.visible().map(v => ({ label: `${v.type.value} ${v.number}`, value: v.vote.line ?? 'A fonte não indica', src: v.vote.src, verifyUrl: v.links.official }))
  ]);
}
