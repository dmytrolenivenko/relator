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
  // In a list: the last phase in its own column (a strip on top when the card is narrow), as /votacoes.
  host: { '[class.boxed]': 'linkTitle()' },
  template: `
    @let i = item();
    <div class="card" [class.boxed]="linkTitle()" [class.staged]="!!i.stage">
    @if (linkTitle()) {
      <div class="st">
        <span class="k">Última fase</span>
        @if (phase(); as ph) {
          <span class="v" [class.long]="ph.name.length > 22">{{ ph.name }}</span>
          @if (ph.date) { <span class="s">{{ ph.date }}</span> }
        } @else { <span class="v">A fonte não indica</span> }
        @if (i.finalApproved) { <span class="fin ok">Aprovado na votação final global a {{ date(i.finalApproved) }}</span> }
      </div>
    }
    <div class="body">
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

    <!-- On the page without a route (older data): the final vote and the last phase here. With one, the route below says it. -->
    @if (showAuthors() || (!linkTitle() && !i.stage && (i.status || i.finalApproved))) {
      <div class="item-line">
        @if (showAuthors()) { <span>{{ authors(i.authors) }}</span> }
        @if (!linkTitle() && !i.stage) {
          @if (i.finalApproved) { <span>Aprovado na votação final global a {{ date(i.finalApproved) }}</span> }
          @if (i.status) { <span>Última fase: {{ dateIn(i.status) }}</span> }
        }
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
    </div>
  `,
  styles: `
    /* A row of a list (.items, styles.css): no box of its own. On the initiative's page the title is the page heading. */
    :host { display: block; min-width: 0; container-type: inline-size; }
    .card { display: grid; gap: 8px; min-width: 0; }
    /* The chip as a door to its theme: no underline; pointed at, the ring of its own colour. */
    .body { display: grid; gap: 8px; min-width: 0; }
    .item-meta b { font-weight: 500; }
    /* In a list: a light box, the last phase in a tinted column on the left (the same box as a vote row). */
    .card.boxed { grid-template-columns: 150px minmax(0, 1fr); gap: 0; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: var(--surface); }
    .card.boxed .body { padding: 14px 16px; }
    .st { background: var(--band); padding: 14px; display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
    .st .k { font-size: 11.5px; }
    .st .v { font-size: 17px; font-weight: 600; color: var(--ink); line-height: 1.25; overflow-wrap: anywhere; }
    .st .v.long { font-size: 14px; }
    .st .ok { color: var(--pos-f); }
    .st .fin { margin-top: 8px; font-weight: 600; line-height: 1.35; }
    @container (max-width: 560px) {
      .card.boxed { grid-template-columns: minmax(0, 1fr); }
      .st { flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; padding: 8px 12px; }
      .st .v { font-size: 15px; }
      .st .fin { margin-top: 0; flex-basis: 100%; }
      .card.boxed .body { padding: 12px; }
      /* As the phone design: the theme and the copy link stay on the initiative's own page. */
      .card.boxed .th, .card.boxed .copy { display: none; }
      .st .v.long { font-size: 14px; }
    }
    .item-meta .by { display: none; }
    .links-src { display: none; }
    /* Phones: no box. A row between hairlines: where it is now in one small first line (the route's line when there is one,
       else the last phase), the title, one muted line, the vote, the link as a button. The whole row opens the initiative. */
    @media (max-width: 560px) {
      :host(.boxed) { padding: 6px 0 16px; border-bottom: 1px solid var(--line); }
      .card.boxed { position: relative; gap: 6px; border: 0; border-radius: 0; overflow: visible; background: none; }
      .card.boxed .body { padding: 0; gap: 8px; }
      .card.boxed .st { padding: 0; background: none; gap: 2px 6px; font-size: 13px; }
      .card.boxed .st .k { display: none; }
      .card.boxed .st .v, .card.boxed .st .v.long { font-size: 13px; }
      .card.boxed .st .s::before { content: '· '; }
      .card.boxed .st .fin { font-size: 13px; font-weight: 500; }
      .card.boxed.staged .st { display: none; }
      .card.boxed vp-stage-line { order: -2; }
      .card.boxed h3 { order: -1; }
      .card.boxed .item-title { font-size: 16px; line-height: 1.35; }
      .card.boxed .item-title::after { content: ''; position: absolute; inset: 0; }
      .card.boxed .item-meta { font-size: 13px; }
      .card.boxed .item-meta > b, .card.boxed .item-meta .in, .card.boxed .item-line { display: none; }
      .card.boxed .item-meta .by { display: inline; }
      .card.boxed .item-meta:not(:has(.by)) { display: none; }
      .card.boxed .links-src { display: inline-flex; align-items: center; margin-left: auto; }
      .card.boxed :is(vp-src, vp-stage-line, vp-vote-summary, .item-links) { position: relative; z-index: 1; }
      .card.boxed .item-links { gap: 8px; margin-top: 2px; }
      .card.boxed .item-links a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: 999px;
        background: var(--surface); font: 600 14px var(--sans); text-decoration: none; }
      /* Its own page: the title at app size, no committee line, the links as two buttons side by side (more wrap under). */
      .card:not(.boxed) h1 { font-size: 22px; line-height: 1.3; }
      .card:not(.boxed) .th { display: none; }
      .card:not(.boxed) .item-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 4px; }
      .card:not(.boxed) .item-links a { display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 12px; border: 1px solid var(--line-strong);
        border-radius: 999px; background: var(--surface); font: 600 14px var(--sans); text-align: center; text-decoration: none; }
      .card:not(.boxed) .item-links vp-copy-link { display: flex; align-items: center; justify-content: center; min-height: 44px; border: 1px solid var(--line-strong); border-radius: 999px; }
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
  /** The last phase split for the status column: "Anúncio (2026-10-09)" → Anúncio · 09-10-2026 (as the file writes it otherwise). */
  readonly phase = computed(() => {
    const s = this.item().status;
    if (!s) return null;
    const m = s.match(/^(.*) \((\d{4}-\d{2}-\d{2})\)$/);
    return m ? { name: m[1], date: ptDate(m[2]) } : { name: s, date: null };
  });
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
