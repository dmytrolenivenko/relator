import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Vote } from '../../core/models/vote.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteBarComponent } from './vote-bar.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { StageLineComponent } from '../../shared/stage-line.component';
import { IconComponent } from '../../core/icon.component';
import { committeeCode, subOfCommittee, themeChip } from '../../core/themes';
import { NO_THEME, POSITION_LABEL, authorsText, dissentSummary, ptDate, voteItems } from './vote-receipts';

/**
 * One first-reading vote, the site's one vote row: on /votacoes and on the vote's own page (/votacao/:id) in full;
 * compact (no official notes, no dissent detail) on the home page and the party lists.
 */
@Component({
  selector: 'vp-vote-card',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteBarComponent, CopyLinkComponent, StageLineComponent, IconComponent],
  // In a list: a row of .items (styles.css), split from the next by a rule, never boxed (docs/design.md §7.3).
  host: { '[class.listed]': 'linkTitle()' },
  template: `
    @let v = vote();
    <div class="card" [class.listed]="linkTitle()">
    <div class="item-meta">
      <b>{{ v.type.value }} {{ v.number }}</b>
      <span class="when">{{ date(v.dates.generalidade) }}</span>
      <!-- Phones: who proposed it takes the place of the number (the vote's page has the number). -->
      @if (linkTitle()) { <span class="by">Proposto por {{ authorText(v) }}</span> }
      @if (themeDot()) {
        <!-- Every theme square is a door (docs/design.md §6.6): the chip opens its theme's page, on the committee's sub-theme. -->
        @if (door(); as d) {
          <a class="theme-chip" [routerLink]="d.link" [queryParams]="d.query" [style.--tc]="chip().color" [title]="'Ver o tema ' + chip().label"><i aria-hidden="true">@if (chip().icon; as ic) { <vp-icon [name]="ic" /> }</i><span class="sr-only">Tema: </span>{{ chip().label }}</a>
        } @else {
          <span class="theme-chip" [class.none]="chip().none" [style.--tc]="chip().color"><i aria-hidden="true">@if (chip().icon; as ic) { <vp-icon [name]="ic" /> }</i><span class="sr-only">Tema: </span>{{ chip().label }}</span>
        }
        @if (chip().committee) { <span class="th">{{ chip().committee }}</span> }
      } @else { <span class="th">{{ v.theme.name ?? noTheme }}</span> }
      <vp-src [items]="items(v)" [title]="v.type.value + ' ' + v.number" />
    </div>

    @if (linkTitle()) {
      <h3><a class="item-title" [routerLink]="['/votacao', v.id]">{{ v.title.value }}</a></h3>
    } @else {
      <h1>{{ v.title.value }}</h1>
    }
    @if (!compact()) {
      @if (v.description) { <p class="official-note"><b>Descrição oficial da votação:</b> {{ v.description.value }}</p> }
      @if (v.phaseNote) { <p class="official-note"><b>Nota oficial:</b> {{ v.phaseNote.value }}</p> }
      <!-- On the vote's own page the records are linked under the card (vote.component.ts). -->
      @if (v.alsoRecordedAs.length && linkTitle()) {
        <p class="official-note">Votação registada também em
          @for (o of v.alsoRecordedAs; track o.id; let last = $last) { {{ o.type }} {{ o.number }}{{ last ? '' : ', ' }} }
          (mesma data, reunião, descrição, nota da fase, linha e resultado).@if (!v.unanimous) { Conta uma vez no Vota tu e nas percentagens de «Como vota» e «Com quem vota».}</p>
      }
    }

    <!-- The result, said once: the badge here (the stage line below leaves out a route that only repeats it). -->
    <div class="item-line">
      <span class="result" [class.ok]="v.result.value === 'Aprovado'" [class.no]="v.result.value === 'Rejeitado'">{{ v.result.value ?? 'A fonte não indica' }}</span>
      @if (v.finalResult) { <span class="fin">Votação final global: {{ v.finalResult.value }} ({{ date(v.dates.finalGlobal) }})</span> }
      <span class="by-line">Proposto por {{ authorText(v) }}</span>
    </div>
    <!-- Where its initiative is now (this vote may be months behind it). In lists only: the vote's page has the whole route below. -->
    @if (v.stage && linkTitle() && v.stage.end !== 'rejeitada') { <vp-stage-line [stage]="v.stage" /> }

    @if (v.conflict) {
      <p class="conflict"><b>A fonte contradiz-se.</b> {{ v.conflict }}</p>
    }
    @if (v.unanimous && !v.conflict) {
      <p class="unan">Marcada como unânime no ficheiro oficial.@if (v.vote.line && !compact()) { Linha oficial: {{ v.vote.line }} }</p>
    } @else if (v.vote.positions) {
      <vp-vote-bar [vote]="v" [parties]="parties()" [highlight]="highlight()" />
      @if (dissent(v).length && !compact()) {
        <details class="dissent" [open]="!linkTitle()">
          <summary>
            @for (d of dissent(v); track d.party + d.position; let last = $last) {
              {{ d.count }} {{ d.count === 1 ? 'deputado' : 'deputados' }} do {{ d.party }} na coluna {{ positionLabel[d.position].toLowerCase() }}{{ last ? '' : ' · ' }}
            }
          </summary>
          <p>
            @for (d of dissent(v); track d.party + d.position) {
              @if (d.names.length) { <span><b>{{ d.party }}, {{ positionLabel[d.position].toLowerCase() }}:</b> {{ d.names.join(', ') }}</span> }
            }
          </p>
        </details>
      }
    }

    <div class="item-links">
      <!-- Its own page leads on to the initiative it voted (its whole route, its other votes). -->
      @if (!linkTitle()) { <a class="ini" [routerLink]="['/iniciativa', v.iniId]">Ver a iniciativa ›</a> }
      <a [href]="v.links.official" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a>
      @if (v.links.text) { <a [href]="v.links.text" target="_blank" rel="noopener">Texto integral ↗<span class="sr-only"> (abre noutro separador)</span></a> }
      @if (v.links.notaTecnica && !compact()) { <a class="nt" [href]="v.links.notaTecnica" target="_blank" rel="noopener">Nota técnica ↗<span class="sr-only"> (abre noutro separador)</span></a> }
      <vp-copy-link class="copy" [path]="'/votacao/' + v.id" />
    </div>
    </div>
  `,
  styles: `
    /* A row of a list (.items, styles.css): no box of its own. On the vote's page the title is the page heading. */
    :host { display: block; min-width: 0; container-type: inline-size; }
    .card { display: grid; gap: 8px; min-width: 0; }
    .item-meta b { font-weight: 500; }
    .item-meta .by { display: none; }
    .item-links .ini { font-weight: 600; }
    /* A narrow list column: the theme's committee and the copy link stay on the vote's own page. */
    @container (max-width: 560px) {
      .card.listed .th, .card.listed .copy { display: none; }
    }
    /* Phones: the row between hairlines (the list's own rule): the title first, one muted line, the result, the bar, the
       links as buttons. The whole row opens the vote (the title's link covers it; what does something of its own sits above). */
    @media (max-width: 560px) {
      .card.listed { position: relative; gap: 6px; }
      .card.listed h3 { order: -1; }
      .card.listed .item-title { font-size: 16px; line-height: 1.35; }
      .card.listed .item-title::after { content: ''; position: absolute; inset: 0; }
      .card.listed .item-meta { font-size: 13px; }
      .card.listed .item-meta > b { display: none; }
      .card.listed .item-meta .by { display: inline; }
      .card.listed .by-line, .card.listed .official-note, .card.listed .item-links a.nt { display: none; }
      .card.listed :is(vp-src, vp-stage-line, vp-vote-bar, .dissent, .conflict, .item-links, .item-meta a) { position: relative; z-index: 1; }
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
    .unan { margin: 0; font-size: 13px; color: var(--muted); white-space: pre-line; }
    .official-note { margin: 0; font-size: 13px; line-height: 1.45; color: var(--ink); white-space: pre-line; }
    .conflict { margin: 0; font-size: 13.5px; line-height: 1.45; color: var(--ink); background: var(--band); border-left: 3px solid var(--green-2); border-radius: 0 6px 6px 0; padding: 8px 12px; }
    .dissent { font-size: 13px; }
    /* A fold row: 44px tall on a phone, a tap target. */
    .dissent summary { cursor: pointer; color: var(--ink); font-weight: 600; }
    @media (max-width: 560px) { .dissent summary { display: flex; align-items: center; min-height: 44px; } }
    .dissent p { margin: 6px 0 0; display: grid; gap: 4px; color: var(--muted); }
  `
})
export class VoteCardComponent {
  readonly vote = input.required<Vote>();
  /** Party codes in the official order. */
  readonly parties = input.required<string[]>();
  /** In a list the title links to the vote's page; on that page it is the page heading. */
  readonly linkTitle = input(true);
  /** Lists elsewhere (home, party pages): the row without the official notes and the dissent detail. */
  readonly compact = input(false);
  /** The group whose page this is: its tag is outlined. */
  readonly highlight = input<string>();
  /** Lists and the vote page: the theme label (.theme-chip, styles.css) leads the meta line, the committee's short name after it; also on phones. */
  readonly themeDot = input(true);
  readonly chip = computed(() => themeChip(this.vote().theme.name, !!this.vote().stage?.end));
  /** The chip's door: the theme page of the committee's sub-theme (none for a committee with no theme). */
  readonly door = computed(() => {
    const s = subOfCommittee(committeeCode(this.vote().theme.name));
    return s ? { link: ['/tema', s.theme], query: { sub: s.key } } : null;
  });

  readonly positionLabel = POSITION_LABEL;
  readonly noTheme = NO_THEME;
  readonly authorText = authorsText;
  readonly items = voteItems;
  readonly dissent = dissentSummary;
  readonly date = ptDate;
}
