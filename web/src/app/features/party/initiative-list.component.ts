import { Component, computed, inject, input, signal } from '@angular/core';
import { GLOSSARY_URL, GlossaryService } from '../../core/glossary/glossary.service';
import { SourceRef } from '../../core/models/party.models';
import { RouterLink } from '@angular/router';
import { Initiative, InitiativeAuthors } from '../../core/models/activity.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ptDate, ptDateIn } from '../votes/vote-receipts';
import { VoteSummaryComponent } from './vote-summary.component';

const PAGE = 10;
/** Deputies named on a row before "e mais N" (the receipt lists them all). */
const DEPUTIES_SHOWN = 3;

/** Every author the file gives, in full: for the receipt. */
export function authorText(a: InitiativeAuthors): string {
  if (a.groups.length) return a.groups.join(', ');
  return [a.other, a.committee, a.deputies.join(', ')].filter(Boolean).join(' · ') || 'A fonte não indica';
}

/** The same, shortened on the page when many deputies are named. */
export function authorLine(a: InitiativeAuthors): string {
  if (a.groups.length || a.deputies.length <= DEPUTIES_SHOWN) return 'Autor: ' + authorText(a);
  const named = a.deputies.slice(0, DEPUTIES_SHOWN).join(', ') + ` e mais ${a.deputies.length - DEPUTIES_SHOWN}`;
  return 'Autor: ' + [a.other, a.committee, named].filter(Boolean).join(' · ');
}

/** The initiatives behind a count: official title, number, dates, status and the official page. */
@Component({
  selector: 'vp-initiative-list',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteSummaryComponent],
  template: `
    @if (definition(); as d) {
      <p class="def"><strong>{{ d.term }}:</strong> {{ d.definition }}
        @for (s of d.seeAlso ?? []; track s) { <br>V. {{ s }} }
        <a [href]="glossaryUrl" target="_blank" rel="noopener">Glossário oficial da Assembleia da República ↗</a></p>
    }
    @if (showHead()) {
      <div class="head">
        <span>{{ items().length }} {{ items().length === 1 ? 'iniciativa' : 'iniciativas' }}</span>
        <vp-src [items]="receipt()" [title]="title()" />
      </div>
    }
    <ol>
      @for (i of visible(); track i.iniId) {
        <li>
          <span class="kind">{{ i.type }} {{ i.number }} · entrada {{ date(i.entrada) }}</span>
          <a class="item-title" [href]="i.url" target="_blank" rel="noopener">{{ i.title }} <span class="ext" aria-hidden="true">↗</span><span class="sr-only"> (página oficial, abre noutro separador)</span></a>
          @if (showAuthors()) { <span class="by">{{ authorLine(i.authors) }}</span> }
          @if (i.status || i.finalApproved) {
            <span class="phase">
              @if (i.finalApproved) { Aprovado na votação final global a {{ date(i.finalApproved) }}@if (i.status) { · } }
              @if (i.status) { Última fase: {{ dateIn(i.status) }} }
            </span>
          }
          @if (voteOf(i.iniId); as v) {
            <vp-vote-summary class="vote" [vote]="v" [parties]="parties()" [highlight]="highlight()" />
          }
        </li>
      }
    </ol>
    @if (items().length > visible().length) {
      @if (moreLink(); as q) {
        <a class="more" routerLink="/iniciativas" [queryParams]="q">Ver todas ({{ items().length }}) ›</a>
      } @else {
        <button type="button" class="more" (click)="limit.set(limit() + page)">Mostrar mais ({{ items().length - visible().length }})</button>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; padding: 10px 0 4px; }
    .def { white-space: pre-line; margin: 0; font-size: 12.5px; line-height: 1.5; color: var(--ink); background: var(--band); border-left: 3px solid var(--green); border-radius: 0 8px 8px 0; padding: 8px 12px; }
    .def a { font-size: 12.5px; color: var(--green); margin-left: 4px; }
    .head { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--muted); }
    /* One initiative per row, rows split by a rule: type and date, the title (a link), the phase, then the vote in a tinted box. */
    ol { list-style: none; margin: 0; padding: 0; display: grid; }
    li { display: grid; gap: 4px; padding: 14px 0; border-top: 1px solid var(--line); }
    li:first-child { border-top: 0; padding-top: 4px; }
    .kind { font-size: 12.5px; font-weight: 600; color: var(--muted); }
    .phase { font-size: 13px; color: var(--muted); }
    .by { font-size: 13px; color: var(--ink); }
    .vote { margin-top: 6px; padding: 8px 12px; background: var(--band); border-radius: 6px; }
  `
})
export class InitiativeListComponent {
  readonly items = input.required<Initiative[]>();
  readonly title = input.required<string>();
  /** How the list was chosen; shown in the receipt. */
  readonly src = input.required<SourceRef>();
  readonly initial = input(PAGE);
  /** First-reading vote of each initiative, from votes.json; absent while it loads. */
  readonly votesByIni = input<Map<string, Vote> | null>(null);
  readonly parties = input<string[]>([]);
  readonly highlight = input<string>();
  /** Official glossary term to explain above the list, when the glossary has it. */
  readonly term = input<string>();
  /** Count + Fontes line above the list (off when the page already shows both). */
  readonly showHead = input(true);
  /** Author line on each row (the /iniciativas page; a party's own lists don't need it). */
  readonly showAuthors = input(false);
  /** Set: past `initial`, a "Ver todas" link to /iniciativas with these filters replaces "Mostrar mais". */
  readonly moreLink = input<Record<string, string> | null>(null);

  private readonly glossary = inject(GlossaryService);
  readonly glossaryUrl = GLOSSARY_URL;
  readonly definition = computed(() => {
    const term = this.term();
    const entry = term ? this.glossary.lookup(term) : undefined;
    return entry?.definition ? entry : null;
  });

  voteOf(iniId: string): Vote | null {
    return this.votesByIni()?.get(iniId) ?? null;
  }

  readonly page = PAGE;
  readonly limit = signal(PAGE);
  readonly date = ptDate;
  readonly dateIn = ptDateIn;

  readonly visible = computed(() => this.items().slice(0, this.moreLink() ? this.initial() : Math.max(this.limit(), this.initial())));

  readonly authorLine = authorLine;

  readonly receipt = computed((): ReceiptItem[] =>
    this.visible().map(i => ({
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nAutor: ${authorText(i.authors)}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: this.src(),
      verifyUrl: i.url
    })));
}
