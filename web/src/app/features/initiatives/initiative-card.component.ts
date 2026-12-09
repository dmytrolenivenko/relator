import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { RouterLink } from '@angular/router';
import { Initiative } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { StageLineComponent } from '../../shared/stage-line.component';
import { VoteSummaryComponent } from '../party/vote-summary.component';
import { ThemeChipComponent } from '../../core/ui/theme-chip.component';
import { NO_THEME, ptDate, ptDateIn, stageItem, voteItems } from '../votes/vote-receipts';
import { authorLine, authorText } from '../party/initiative-authors';

/**
 * One initiative, the site's initiative row, built as the vote row (vp-vote-card): in the lists that are not the seven list-row
 * lists; its own page (/iniciativa/:id) is an L3 page and does not use it. The title opens our page; the official page is a link.
 */
@Component({
  selector: 'vp-initiative-card',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, CopyLinkComponent, VoteSummaryComponent, StageLineComponent, ThemeChipComponent],
  // In a list: a row of .items (styles.css), split from the next by a rule, never boxed (docs/design.md §7.3).
  host: { class: 'listed' },
  template: `
    @let i = item();
    <div class="card listed" [class.staged]="!!i.stage">
    <div class="item-meta">
      <b>{{ i.type }} {{ i.number }}</b>
      <span class="in">entrada <span class="nw">{{ date(i.entrada) }}</span></span>
      <!-- Phones: who proposed it takes the place of the number (the initiative's page has the number). -->
      @if (showAuthors()) { <span class="by">{{ authors(i.authors) }}</span> }
      @if (themeDot() && theme() !== undefined) {
        <!-- One label for every list (core/ui/theme-chip.component.ts): the theme as a door to its page, the committee beside it. -->
        <vp-theme-chip [committee]="theme()" [ended]="!!i.stage?.end" />
      } @else if (themeName()) { <span class="th">{{ themeName() }}</span> }
    </div>

    <h3><a class="item-title" [routerLink]="['/iniciativa', i.iniId]" [attr.title]="simple() ? 'Título oficial: ' + i.title : null">@if (simple(); as s) { <span class="lr-sp" aria-label="Em palavras simples">✦</span>{{ s }} } @else { {{ i.title }} }</a></h3>

    <!-- Where it is, said once: the route (vp-stage-line) when the file has one, else the last phase here; the final vote here
         only when there is no vote row under it (the vote row says it). -->
    @if (showAuthors() || (!i.stage && i.status) || (i.finalApproved && !vote())) {
      <div class="item-line">
        @if (showAuthors()) { <span class="by-line">{{ authors(i.authors) }}</span> }
        @if (i.finalApproved && !vote()) { <span class="result ok">Aprovado na votação final global a {{ date(i.finalApproved) }}</span> }
        @if (!i.stage && i.status) { <span>Última fase: {{ dateIn(i.status) }}</span> }
      </div>
    }
    <!-- Where it is; the initiative's page has the whole route. -->
    @if (i.stage) { <vp-stage-line [stage]="i.stage" /> }
    @if (vote(); as v) {
      <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" />
    }

    <div class="item-links">
      <a [href]="i.url" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a>
      <vp-copy-link class="copy" [path]="'/iniciativa/' + i.iniId" />
      <!-- Phones, in a list without the authors line (a party's page): the sources sit here, not alone on a line of their own. -->
    </div>
    </div>
  `,
  styles: `
    /* A row of a list (.items, styles.css): no box of its own. */
    :host { display: block; min-width: 0; container-type: inline-size; }
    .card { display: grid; gap: 8px; min-width: 0; }
    .item-meta b { font-weight: 500; }
    .item-meta .by { display: none; }
    /* A narrow list column: the theme's committee and the copy link stay on the initiative's page. */
    @container (max-width: 560px) {
      .card.listed .th, .card.listed .copy { display: none; }
      .card.listed vp-theme-chip { --tc-com-display: none; --tc-duo: 0; }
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
      .card.listed :is(vp-src, vp-stage-line, vp-vote-summary, .item-links, .item-meta a) { position: relative; z-index: 1; }
      .card.listed .item-links { gap: 8px; margin-top: 2px; }
      .card.listed .item-links a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: 999px;
        background: var(--surface); font: 600 14px var(--sans); text-decoration: none; }
    }
    h3 { margin: 0; font: inherit; }
  `
})
export class InitiativeCardComponent {
  readonly item = input.required<Initiative>();
  /** The law's simple title (its explanation package, ia/titulos.json, the list rows' file); the official title is the tooltip and the
   *  law's own page. null without a package: the official title shows. */
  private readonly simpleTitles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  readonly simple = computed(() => this.simpleTitles()[this.item().iniId] ?? null);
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
  /** Lists and the initiative page: the theme label (vp-theme-chip) leads the meta line, the committee beside it; a narrow column or phone keeps the theme only. */
  readonly themeDot = input(true);

  readonly date = ptDate;
  readonly dateIn = ptDateIn;
  readonly authors = authorLine;
  readonly themeName = computed(() => this.theme() === undefined ? '' : this.theme() ?? NO_THEME);

  readonly receipt = computed((): ReceiptItem[] => {
    const i = this.item();
    const stage = stageItem(i.stage, i.url);
    return [{
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nProposto por ${authorText(i.authors)}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: this.src(),
      verifyUrl: i.url
    }, ...(stage ? [stage] : []), ...(this.vote() ? voteItems(this.vote()!) : [])];
  });
}
