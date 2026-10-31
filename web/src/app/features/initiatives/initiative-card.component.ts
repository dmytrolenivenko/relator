import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Initiative } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { StageLineComponent } from '../../shared/stage-line.component';
import { VoteSummaryComponent } from '../party/vote-summary.component';
import { IconComponent } from '../../core/icon.component';
import { committeeCode, subOfCommittee, themeChip } from '../../core/themes';
import { NO_THEME, ptDate, ptDateIn, stageItem } from '../votes/vote-receipts';
import { authorLine, authorText } from '../party/initiative-authors';

/**
 * One initiative, the site's initiative row, built as the vote row (vp-vote-card): in every list, and on the
 * initiative's own page (/iniciativa/:id) as the page heading. The title opens our page; the official page is a link.
 */
@Component({
  selector: 'vp-initiative-card',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, CopyLinkComponent, VoteSummaryComponent, StageLineComponent, IconComponent],
  // In a list: a row of .items (styles.css), split from the next by a rule, never boxed (docs/design.md §7.3).
  host: { '[class.listed]': 'linkTitle()' },
  template: `
    @let i = item();
    <div class="card" [class.listed]="linkTitle()" [class.staged]="!!i.stage">
    <div class="item-meta">
      <b>{{ i.type }} {{ i.number }}</b>
      <span class="in">entrada {{ date(i.entrada) }}</span>
      <!-- Phones: who proposed it takes the place of the number (the initiative's page has the number). -->
      @if (linkTitle() && showAuthors()) { <span class="by">{{ authors(i.authors) }}</span> }
      @if (themeDot() && theme() !== undefined) {
        <!-- Every theme square is a door (docs/design.md §6.6): the chip opens its theme's page, on the committee's sub-theme. -->
        @if (door(); as d) {
          <a class="theme-chip" [routerLink]="d.link" [queryParams]="d.query" [style.--tc]="chip().color" [title]="'Ver o tema ' + chip().label"><i aria-hidden="true">@if (chip().icon; as ic) { <vp-icon [name]="ic" /> }</i><span class="sr-only">Tema: </span>{{ chip().label }}</a>
        } @else {
          <span class="theme-chip" [class.none]="chip().none" [style.--tc]="chip().color"><i aria-hidden="true">@if (chip().icon; as ic) { <vp-icon [name]="ic" /> }</i><span class="sr-only">Tema: </span>{{ chip().label }}</span>
        }
        @if (chip().committee) { <span class="th">{{ chip().committee }}</span> }
      } @else if (themeName()) { <span class="th">{{ themeName() }}</span> }
      <vp-src [items]="receipt()" [title]="i.type + ' ' + i.number" />
    </div>

    @if (linkTitle()) {
      <h3><a class="item-title" [routerLink]="['/iniciativa', i.iniId]">{{ i.title }}</a></h3>
    } @else {
      <h1>{{ i.title }}</h1>
    }

    <!-- Where it is, said once: the route (vp-stage-line) when the file has one, else the last phase here; the final vote here
         only when there is no vote row under it (the vote row says it). -->
    @if (showAuthors() || (!i.stage && i.status) || (i.finalApproved && !vote())) {
      <div class="item-line">
        @if (showAuthors()) { <span class="by-line">{{ authors(i.authors) }}</span> }
        @if (i.finalApproved && !vote()) { <span class="result ok">Aprovado na votação final global a {{ date(i.finalApproved) }}</span> }
        @if (!i.stage && i.status) { <span>Última fase: {{ dateIn(i.status) }}</span> }
      </div>
    }
    <!-- In lists only: the initiative's page has the whole route below. -->
    @if (i.stage && linkTitle()) { <vp-stage-line [stage]="i.stage" /> }
    @if (vote(); as v) {
      <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" />
    }

    <div class="item-links">
      <a [href]="i.url" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a>
      <vp-copy-link class="copy" [path]="'/iniciativa/' + i.iniId" />
      <!-- Phones, in a list without the authors line (a party's page): the sources sit here, not alone on a line of their own. -->
      @if (linkTitle() && !showAuthors()) { <vp-src class="links-src" [items]="receipt()" [title]="i.type + ' ' + i.number" /> }
    </div>
    </div>
  `,
  styles: `
    /* A row of a list (.items, styles.css): no box of its own. On the initiative's page the title is the page heading. */
    :host { display: block; min-width: 0; container-type: inline-size; }
    .card { display: grid; gap: 8px; min-width: 0; }
    .item-meta b { font-weight: 500; }
    .item-meta .by { display: none; }
    .links-src { display: none; }
    /* A narrow list column: the theme's committee and the copy link stay on the initiative's own page. */
    @container (max-width: 560px) {
      .card.listed .th, .card.listed .copy { display: none; }
    }
    /* Phones: the row between hairlines (the list's own rule): where it is now first (the route's line), the title, one muted
       line, the vote, the link as a button. The whole row opens the initiative. */
    @media (max-width: 560px) {
      .card.listed { position: relative; gap: 6px; }
      .card.listed vp-stage-line { order: -2; }
      .card.listed h3 { order: -1; }
      .card.listed .item-title { font-size: 16px; line-height: 1.35; }
      .card.listed .item-title::after { content: ''; position: absolute; inset: 0; }
      .card.listed .item-meta { font-size: 13px; }
      .card.listed .item-meta > b, .card.listed .item-meta .in, .card.listed .by-line { display: none; }
      .card.listed .item-meta .by { display: inline; }
      .card.listed .item-meta:not(:has(.by)) { display: none; }
      .card.listed .links-src { display: inline-flex; align-items: center; margin-left: auto; }
      .card.listed :is(vp-src, vp-stage-line, vp-vote-summary, .item-links, .item-meta a) { position: relative; z-index: 1; }
      .card.listed .item-links { gap: 8px; margin-top: 2px; }
      .card.listed .item-links a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: 999px;
        background: var(--surface); font: 600 14px var(--sans); text-decoration: none; }
      /* Its own page: the title at app size, no committee line, the links as two buttons side by side (more wrap under). */
      .card:not(.listed) h1 { font-size: 22px; line-height: 1.3; }
      .card:not(.listed) .th { display: none; }
      .card:not(.listed) .item-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 4px; }
      .card:not(.listed) .item-links a { display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 12px; border: 1px solid var(--line-strong);
        border-radius: 999px; background: var(--surface); font: 600 14px var(--sans); text-align: center; text-decoration: none; }
      .card:not(.listed) .item-links vp-copy-link { display: flex; align-items: center; justify-content: center; min-height: 44px; border: 1px solid var(--line-strong); border-radius: 999px; }
    }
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
  /** Lists and the initiative page: the theme label (.theme-chip, styles.css) leads the meta line, the committee's short name after it; also on phones. */
  readonly themeDot = input(true);

  readonly date = ptDate;
  readonly dateIn = ptDateIn;
  readonly authors = authorLine;
  readonly themeName = computed(() => this.theme() === undefined ? '' : this.theme() ?? NO_THEME);
  readonly chip = computed(() => themeChip(this.theme(), !!this.item().stage?.end));
  /** The chip's door: the theme page of the committee's sub-theme (none for a committee with no theme). */
  readonly door = computed(() => {
    const s = subOfCommittee(committeeCode(this.theme()));
    return s ? { link: ['/tema', s.theme], query: { sub: s.key } } : null;
  });

  readonly receipt = computed((): ReceiptItem[] => {
    const i = this.item();
    const stage = stageItem(i.stage, i.url);
    return [{
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nProposto por ${authorText(i.authors)}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: this.src(),
      verifyUrl: i.url
    }, ...(stage ? [stage] : [])];
  });
}
