import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivityService } from '../../core/data/activity.service';
import { GLOSSARY_URL, GlossaryService } from '../../core/glossary/glossary.service';
import { Initiative } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { initiativeRow } from '../initiatives/initiative-row';
import { ListRow } from '../../shared/list-row/list-row';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { ptDate, ptDateIn } from '../votes/vote-receipts';
import { authorText } from './initiative-authors';
import { LIST_PAGE } from '../../core/site/list-page';
import { MoreComponent } from '../../shared/ui/more.component';

export { authorLine, authorText } from './initiative-authors';

const PAGE = LIST_PAGE;

/** The initiatives behind a count: the site's list row (vp-list-row, as /iniciativas), five at a time. */
@Component({
  selector: 'vp-initiative-list',
  standalone: true,
  imports: [MoreComponent, SourceChipComponent, ListRowComponent],
  template: `
    @if (definition(); as d) {
      <p class="def"><strong>{{ d.term }}:</strong> {{ d.definition }}
        @for (s of d.seeAlso ?? []; track s) { <br>V. {{ s }} }
        <a [href]="glossaryUrl" target="_blank" rel="noopener">Glossário oficial da Assembleia da República ↗</a></p>
    }
    @if (showHead()) {
      <div class="head">
        <span>{{ items().length }} {{ items().length === 1 ? 'iniciativa' : 'iniciativas' }}</span>
      </div>
      <p class="strip-src"><vp-src [items]="receipt()" [title]="title()" /></p>
    }
    <div class="ltab">
      <ol class="lrows">
        @for (r of rows(); track r.key) {
          <li><vp-list-row [row]="r" [parties]="parties()" [open]="opened() === r.key" (toggle)="opened.set(opened() === r.key ? null : r.key)" /></li>
        }
      </ol>
    </div>
    @if (items().length > visible().length) {
      @if (moreLink(); as q) {
        <vp-more link="/iniciativas" [query]="q" [total]="items().length" [noun]="['iniciativa', 'iniciativas']" />
      } @else {
        <vp-more [shown]="visible().length" [total]="items().length" [step]="page" (more)="limit.set(limit() + page)" />
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; padding: 10px 0 4px; }
    .def { white-space: pre-line; margin: 0; font-size: 13px; line-height: 1.5; color: var(--ink); background: var(--band); border-left: 3px solid var(--green); border-radius: 0 8px 8px 0; padding: 8px 12px; }
    .def a { font-size: 13px; color: var(--green); margin-left: 4px; }
    .head { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); }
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
  /** Official glossary term to explain above the list, when the glossary has it. */
  readonly term = input<string>();
  /** Count + Fontes line above the list (off when the page already shows both). */
  readonly showHead = input(true);
  /** Set: past `initial`, a "Ver todas" link to /iniciativas with these filters replaces "Mostrar mais". */
  readonly moreLink = input<Record<string, string> | null>(null);

  private readonly glossary = inject(GlossaryService);
  readonly glossaryUrl = GLOSSARY_URL;
  readonly definition = computed(() => {
    const term = this.term();
    const entry = term ? this.glossary.lookup(term) : undefined;
    return entry?.definition ? entry : null;
  });

  /** The committee names (activity.json, already loaded wherever these lists are). */
  private readonly activity = toSignal(inject(ActivityService).file$);
  private readonly themeNames = computed(() => new Map((this.activity()?.themes ?? []).map(t => [t.id, t.name])));
  private themeOf(i: Initiative): string | null {
    return i.themeId ? this.themeNames().get(i.themeId) ?? null : null;
  }

  /** The row that is open, one at a time. */
  readonly opened = signal<string | null>(null);
  readonly rows = computed((): ListRow[] => this.visible().map(i => {
    const row = initiativeRow(i, this.themeOf(i));
    const vote = this.votesByIni()?.get(i.iniId) ?? null;
    return vote && row.open.kind === "initiative" ? { ...row, open: { ...row.open, vote } } : row;
  }));

  readonly page = PAGE;
  readonly limit = signal(PAGE);

  readonly visible = computed(() => this.items().slice(0, this.moreLink() ? this.initial() : Math.max(this.limit(), this.initial())));

  readonly receipt = computed((): ReceiptItem[] =>
    this.visible().map(i => ({
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nProposto por ${authorText(i.authors)}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: this.src(),
      verifyUrl: i.url
    })));
}
