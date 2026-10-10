import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Initiative } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { VoteSummaryComponent } from '../party/vote-summary.component';
import { NO_THEME, ptDate, ptDateIn } from '../votes/vote-receipts';
import { authorLine, authorText } from '../party/initiative-authors';

/**
 * One initiative, the site's initiative row, built as the vote row (vp-vote-card): in every list, and on the
 * initiative's own page (/iniciativa/:id) as the page heading. The title opens our page; the official page is a link.
 */
@Component({
  selector: 'vp-initiative-card',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, CopyLinkComponent, VoteSummaryComponent],
  template: `
    @let i = item();
    <div class="item-meta">
      <b>{{ i.type }} {{ i.number }}</b>
      <span>entrada {{ date(i.entrada) }}</span>
      @if (themeName()) { <span>{{ themeName() }}</span> }
      <vp-src [items]="receipt()" [title]="i.type + ' ' + i.number" />
    </div>

    @if (linkTitle()) {
      <h3><a class="item-title" [routerLink]="['/iniciativa', i.iniId]">{{ i.title }}</a></h3>
    } @else {
      <h1>{{ i.title }}</h1>
    }

    @if (showAuthors() || i.status || i.finalApproved) {
      <div class="item-line">
        @if (showAuthors()) { <span>{{ authors(i.authors) }}</span> }
        @if (i.finalApproved) { <span>Aprovado na votação final global a {{ date(i.finalApproved) }}</span> }
        @if (i.status) { <span>Última fase: {{ dateIn(i.status) }}</span> }
      </div>
    }
    @if (vote(); as v) {
      <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" />
    }

    <div class="item-links">
      <a [href]="i.url" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a>
      <vp-copy-link [path]="'/iniciativa/' + i.iniId" />
    </div>
  `,
  styles: `
    /* A row of a list (.items, styles.css): no box of its own. On the initiative's page the title is the page heading. */
    :host { display: grid; gap: 8px; min-width: 0; }
    h3 { margin: 0; font: inherit; }
    h1 { margin: 0; font-size: clamp(22px, 2.8vw, 30px); line-height: 1.25; text-wrap: pretty; }
  `
})
export class InitiativeCardComponent {
  readonly item = input.required<Initiative>();
  /** How the list (or the page) was chosen: the row's receipt. */
  readonly src = input.required<SourceRef>();
  /** Its first-reading vote, when there is one. */
  readonly vote = input<Vote | null>(null);
  readonly parties = input<string[]>([]);
  readonly highlight = input<string>();
  /** The competent committee's name (null: none named). */
  readonly theme = input<string | null | undefined>(undefined);
  /** "Proposto por …" (a party's own lists leave it out: it is the party). */
  readonly showAuthors = input(true);
  /** In a list the title opens the initiative's page; on that page it is the heading. */
  readonly linkTitle = input(true);

  readonly date = ptDate;
  readonly dateIn = ptDateIn;
  readonly authors = authorLine;
  readonly themeName = computed(() => this.theme() === undefined ? '' : this.theme() ?? NO_THEME);

  readonly receipt = computed((): ReceiptItem[] => {
    const i = this.item();
    return [{
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nProposto por ${authorText(i.authors)}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: this.src(),
      verifyUrl: i.url
    }];
  });
}
