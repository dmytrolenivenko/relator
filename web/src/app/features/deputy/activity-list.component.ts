import { Component, computed, effect, input, signal, untracked } from '@angular/core';
import { fold } from '../../core/text';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteSummaryComponent } from '../party/vote-summary.component';
import { ClampDirective } from '../../core/clamp.directive';

const PAGE = 10;
/** Longer titles (e.g. a joint debate: every initiative in the subject) show 3 lines and a "Mostrar tudo" toggle. */
const LONG_TITLE = 200;

/** One row of a deputy's activity, already in the words of the official file. */
export interface ActivityRow {
  key: string;
  title: string;
  url: string | null;
  meta: string;
  note?: string | null;
  badge?: { text: string; tone: 'ok' | 'no' | 'muted' } | null;
  vote?: Vote | null;
  /** YYYY-MM-DD, for the year filter. */
  date?: string | null;
  /** Values for the list's filters (deputy-activity.ts, FACETS), as the official file writes them. */
  facets?: Record<string, string | string[] | null>;
}

/** One filter of a list: a field of the rows and its label. */
export interface ActivityFacet { key: string; label: string }

/** A deputy's activity of one kind: official text, dates, links, paginated. */
@Component({
  selector: 'vp-activity-list',
  standalone: true,
  imports: [SourceChipComponent, VoteSummaryComponent, ClampDirective],
  template: `
    <div class="head">
      <span>{{ rows().length }} {{ rows().length === 1 ? one() : many() }}, {{ order() ?? 'mais recentes primeiro' }}</span>
      <vp-src [items]="receipt()" [title]="title()" />
    </div>
    @if (rows().length > filterFrom) {
      <div class="list-filters" role="search" [attr.aria-label]="'Filtrar ' + many()">
        <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Procurar nesta lista" [attr.aria-label]="'Procurar em ' + many()">
        @if (years().length > 1) {
          <select (change)="year.set($any($event.target).value)" aria-label="Ano">
            <option value="" [selected]="!year()">Todos os anos</option>
            @for (y of years(); track y.value) { <option [value]="y.value" [selected]="year() === y.value">{{ y.value }} ({{ y.n }})</option> }
          </select>
        }
        @for (f of facetOptions(); track f.key) {
          <select (change)="pick(f.key, $any($event.target).value)" [attr.aria-label]="f.label">
            <option value="" [selected]="!picked()[f.key]">{{ f.label }}: todos</option>
            @for (o of f.options; track o.value) { <option [value]="o.value" [selected]="picked()[f.key] === o.value">{{ o.value }} ({{ o.n }})</option> }
          </select>
        }
        @if (active()) {
          <p class="list-filters-count">{{ filtered().length }} de {{ rows().length }} <button type="button" class="clamp-toggle" (click)="clear()">Limpar filtros</button></p>
        }
      </div>
    }
    @if (active() && !filtered().length) { <p class="empty">Nenhum registo com estes filtros.</p> }
    <ol>
      @for (r of visible(); track r.key) {
        <li>
          @if (r.url) { <a class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)" [href]="r.url" target="_blank" rel="noopener">{{ r.title }} <span class="ext" aria-hidden="true">↗</span><span class="sr-only"> (página oficial, abre noutro separador)</span></a> } @else { <span class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)">{{ r.title }}</span> }
          @if (clamped(r) ? hidden().has(r.key) : r.title.length > longTitle) {
            <button type="button" class="clamp-toggle" [attr.aria-expanded]="!clamped(r)" (click)="toggleTitle(r.key)">{{ clamped(r) ? 'Mostrar tudo' : 'Mostrar menos' }}</button>
          }
          <small>
            @if (r.badge; as b) { <span class="badge" [class]="'badge ' + b.tone">{{ b.text }}</span> }
            {{ r.meta }}
          </small>
          @if (r.note) { <p class="note">{{ r.note }}</p> }
          @if (r.vote; as v) { <vp-vote-summary [vote]="v" [parties]="parties()" [highlight]="highlight()" /> }
        </li>
      }
    </ol>
    @if (filtered().length > limit()) {
      <button type="button" class="more" (click)="more()">Mostrar mais ({{ filtered().length - limit() }})</button>
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 13px; color: var(--muted); }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    li { display: grid; gap: 3px; padding: 2px 0 2px 12px; border-left: 3px solid var(--line); }
    small { font-size: 12.5px; color: var(--muted); }
    .empty { margin: 0; font-size: 14px; color: var(--muted); }
    .note { margin: 0; font-size: 12.5px; color: var(--ink); white-space: pre-line; }
    .badge { display: inline-block; font-weight: 600; border-radius: 4px; padding: 0 8px; margin-right: 4px; }
    /* Neutral on purpose: whether a question was answered is the Government's doing, not a mark on the deputy. */
    .badge.ok, .badge.no { color: var(--ink); background: var(--band); border: 1px solid var(--line); }
    .badge.muted { color: var(--muted); background: var(--band); }
  `
})
export class ActivityListComponent {
  readonly rows = input.required<ActivityRow[]>();
  readonly title = input.required<string>();
  readonly src = input.required<SourceRef>();
  readonly one = input('registo');
  readonly many = input('registos');
  readonly order = input<string | undefined>(undefined);
  readonly parties = input<string[]>([]);
  readonly highlight = input<string>();
  readonly facets = input<ActivityFacet[]>([]);
  /** Which list this is (deputy + tile). The rows are rebuilt when a later file arrives (votes.json); only a new list resets the filters. */
  readonly listId = input.required<string>();

  /** Lists this short need no filters. */
  readonly filterFrom = 10;
  readonly query = signal('');
  readonly year = signal('');
  readonly picked = signal<Record<string, string>>({});
  readonly active = computed(() => !!this.query().trim() || !!this.year() || Object.values(this.picked()).some(Boolean));

  constructor() {
    // Another list (another tile or deputy): start without filters, one page, titles folded.
    effect(() => {
      this.listId();
      untracked(() => { this.clear(); this.expanded.set(null); this.openTitles.set(new Set()); this.hidden.set(new Set()); });
    }, { allowSignalWrites: true });
  }

  clear(): void {
    this.query.set(''); this.year.set(''); this.picked.set({});
  }
  pick(key: string, value: string): void {
    this.picked.set({ ...this.picked(), [key]: value });
  }

  /** Each value of a row's field, as a list (a question can have several recipients). */
  private valuesOf(r: ActivityRow, key: string): string[] {
    const v = r.facets?.[key];
    return v == null ? [] : Array.isArray(v) ? [...new Set(v)] : [v];
  }
  private count(values: string[]): { value: string; n: number }[] {
    const by = new Map<string, number>();
    for (const v of values) by.set(v, (by.get(v) ?? 0) + 1);
    return [...by].map(([value, n]) => ({ value, n }));
  }
  readonly years = computed(() => this.count(this.rows().map(r => r.date?.slice(0, 4)).filter((y): y is string => !!y))
    .sort((a, b) => b.value.localeCompare(a.value)));
  /** The filters with at least two values, options by frequency (then alphabetical), counted over the whole list. */
  readonly facetOptions = computed(() => this.facets()
    .map(f => ({ ...f, options: this.count(this.rows().flatMap(r => this.valuesOf(r, f.key)))
      .sort((a, b) => b.n - a.n || a.value.localeCompare(b.value, 'pt')) }))
    .filter(f => f.options.length > 1));

  readonly filtered = computed(() => {
    const q = fold(this.query().trim()), y = this.year(), picked = Object.entries(this.picked()).filter(([, v]) => v);
    return this.rows().filter(r =>
      (!y || r.date?.startsWith(y)) &&
      picked.every(([k, v]) => this.valuesOf(r, k).includes(v)) &&
      (!q || fold([r.title, r.meta, r.note, r.badge?.text].filter(Boolean).join(' ')).includes(q)));
  });

  /** "Mostrar mais" belongs to the list it was pressed on: another list starts at one page again. */
  private readonly expanded = signal<{ list: string; limit: number } | null>(null);
  readonly limit = computed(() => this.expanded()?.list === this.listId() ? this.expanded()!.limit : PAGE);
  readonly visible = computed(() => this.filtered().slice(0, this.limit()));

  readonly longTitle = LONG_TITLE;
  /** Rows whose clamp hides text at the current width (ClampDirective). */
  readonly hidden = signal<ReadonlySet<string>>(new Set());
  setHidden(key: string, hides: boolean): void {
    if (this.hidden().has(key) === hides) return;
    const s = new Set(this.hidden());
    hides ? s.add(key) : s.delete(key);
    this.hidden.set(s);
  }
  private readonly openTitles = signal<ReadonlySet<string>>(new Set());
  clamped(r: ActivityRow): boolean {
    return r.title.length > LONG_TITLE && !this.openTitles().has(r.key);
  }
  toggleTitle(key: string): void {
    const s = new Set(this.openTitles());
    s.has(key) ? s.delete(key) : s.add(key);
    this.openTitles.set(s);
  }

  more(): void {
    this.expanded.set({ list: this.listId(), limit: this.limit() + PAGE });
  }

  readonly receipt = computed((): ReceiptItem[] => [
    { label: this.title(), value: String(this.rows().length), src: this.src() },
    ...this.visible().map(r => ({ label: r.meta, value: r.title + (r.note ? '\n' + r.note : ''), src: this.src(), ...(r.url ? { verifyUrl: r.url } : {}) }))
  ]);
}
