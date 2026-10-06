import { Component, computed, inject, input, signal } from '@angular/core';
import { GLOSSARY_URL, GlossaryService } from '../../core/glossary/glossary.service';
import { SourceRef } from '../../core/models/party.models';
import { Initiative } from '../../core/models/activity.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ptDate, ptDateIn } from '../votes/vote-receipts';
import { VoteSummaryComponent } from './vote-summary.component';

const PAGE = 10;

/** The initiatives behind a count: official title, number, dates, status and the official page. */
@Component({
  selector: 'vp-initiative-list',
  standalone: true,
  imports: [SourceChipComponent, VoteSummaryComponent],
  template: `
    @if (definition(); as d) {
      <p class="def"><strong>{{ d.term }}:</strong> {{ d.definition }}
        @for (s of d.seeAlso ?? []; track s) { <br>V. {{ s }} }
        <a [href]="glossaryUrl" target="_blank" rel="noopener">Glossário oficial da Assembleia da República ↗</a></p>
    }
    <div class="head">
      <span>{{ items().length }} {{ items().length === 1 ? 'iniciativa' : 'iniciativas' }}</span>
      <vp-src [items]="receipt()" [title]="title()" />
    </div>
    <ol>
      @for (i of visible(); track i.iniId) {
        <li>
          <a [href]="i.url" target="_blank" rel="noopener">{{ i.title }}</a>
          <small>
            {{ i.type }} {{ i.number }} · entrada {{ date(i.entrada) }}
            @if (i.finalApproved) { · aprovado na votação final global a {{ date(i.finalApproved) }} }
            @if (i.status) { · última fase: {{ dateIn(i.status) }} }
          </small>
          @if (voteOf(i.iniId); as v) {
            <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" />
          }
        </li>
      }
    </ol>
    @if (items().length > limit()) {
      <button type="button" class="more" (click)="limit.set(limit() + page)">Mostrar mais ({{ items().length - limit() }})</button>
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; padding: 10px 0 4px; }
    .def { white-space: pre-line; margin: 0; font-size: 12.5px; line-height: 1.5; color: var(--ink); background: var(--bg); border-left: 3px solid var(--green); border-radius: 0 8px 8px 0; padding: 8px 12px; }
    .def a { font-size: 12.5px; color: var(--green); margin-left: 4px; }
    .head { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--muted); }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    li { display: grid; gap: 2px; padding-left: 10px; border-left: 2px solid var(--green-soft); }
    a { color: var(--ink); font-size: 14px; line-height: 1.4; text-decoration-color: var(--line); text-underline-offset: 3px; }
    a:hover { color: var(--green); text-decoration-color: var(--green); }
    small { font-size: 12.5px; color: var(--muted); }
    .more { justify-self: start; font: 500 12.5px var(--sans); color: var(--green); background: none; border: 1px solid var(--green); border-radius: 8px; padding: 6px 12px; cursor: pointer; }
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

  readonly visible = computed(() => this.items().slice(0, Math.max(this.limit(), this.initial())));

  readonly receipt = computed((): ReceiptItem[] =>
    this.visible().map(i => ({
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: this.src(),
      verifyUrl: i.url
    })));
}
