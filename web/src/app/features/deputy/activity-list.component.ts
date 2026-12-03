import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { NO_THEME_FILTER, ThemeFilter, committeeCode, matchesCommitteeName, themeFilterOn } from '../../core/site/themes';
import { ThemeActiveComponent, ThemePickComponent, themePickCounts } from '../../shared/theme-pick.component';
import { fold } from '../../core/util/text';
import { SourceRef } from '../../core/models/party.models';
import { VoteSummaryData } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteSummaryComponent } from '../party/vote-summary.component';
import { ClampDirective } from '../../core/ui/clamp.directive';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { LIST_PAGE } from '../../core/site/list-page';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';

const PAGE = LIST_PAGE;
/** The year, as one more group of the filter menu. */
const YEAR = '__year';
/** Longer titles (e.g. a joint debate: every initiative in the subject) show 3 lines and a "Mostrar tudo" toggle. */
const LONG_TITLE = 200;

/** One row of a deputy's activity, already in the words of the official file. */
export interface ActivityRow {
  key: string;
  title: string;
  url: string | null;
  /** Our own page for it (an initiative → /iniciativa/:id): the title opens it, and the official page is not the title. */
  link?: string[] | null;
  /** The law the row is about: its simple title (ia/titulos.json) shows instead of `title` until «Título oficial» is pressed. */
  iniId?: string | null;
  meta: string;
  note?: string | null;
  badge?: { text: string; tone: 'ok' | 'no' | 'muted' } | null;
  vote?: VoteSummaryData | null;
  /** Official documents under the row (a question's answer PDFs), in `.item-links`. */
  links?: { text: string; url: string }[];
  /** YYYY-MM-DD, for the year filter. */
  date?: string | null;
  /** Values for the list's filters (deputy-activity.ts, FACETS), as the official file writes them. */
  facets?: Record<string, string | string[] | null>;
  /**
   * The competent committee's name, for the page's theme filter (docs/design.md §6.6). Absent (undefined) in a list whose
   * file names no committee (that list's Tema is switched off); null for a row of a themed list with none named.
   */
  committee?: string | null;
}

/** One filter of a list: a field of the rows and its label. */
export interface ActivityFacet { key: string; label: string }

/** A deputy's activity of one kind: official text, dates, links, paginated. */
@Component({
  selector: 'vp-activity-list',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, SourceChipComponent, VoteSummaryComponent, ClampDirective, ThemePickComponent, ThemeActiveComponent, FilterSheetComponent],
  template: `
    @if (rows().length > filterFrom || themeOn()) {
      <!-- The standard filter panel (docs/design.md, .filter-bar): search, the list's filters each named, Limpar + order, the count. -->
      <div class="filter-bar" role="search" [attr.aria-label]="'Filtrar ' + many()"><vp-filter-sheet>
        <label class="search"><span class="sr-only">Procurar em {{ many() }}</span>
          <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Procurar nesta lista" autocomplete="off">
        </label>
        <p class="group-label">{{ many() }}</p>
        <!-- The page's theme (the address keeps it from list to list); off where the file names no committee. -->
        <div class="theme-field"><span class="sr-only">Tema</span>
          <vp-theme-pick [value]="themed() ? theme() : noTheme" [counts]="themeCounts()" [off]="!themed()" (themeChange)="themeChange.emit($event)" />
        </div>
        @for (g of groups(); track g.key) {
          <label><span class="sr-only">{{ g.label }}</span>
            <select (change)="set(g.key, $any($event.target).value)">
              <option value="" [selected]="!current(g.key)">Todos</option>
              @for (o of g.options; track o.value) { <option [value]="o.value" [selected]="current(g.key) === o.value">{{ o.value }} ({{ o.n }})</option> }
            </select>
          </label>
        }
        <div class="fb-foot">
          @if (active() || oldest()) { <button type="button" class="reset" (click)="clearAll()">Limpar filtros</button> }
          @if (!order()) { <button type="button" class="order" (click)="oldest.set(!oldest())">{{ oldest() ? 'Mais antigas primeiro' : 'Mais recentes primeiro' }}</button> }
        </div>
      </vp-filter-sheet>
        <p class="hits" role="status"><b>{{ filtered().length }}</b>@if (active()) { de {{ rows().length }} } {{ filtered().length === 1 ? one() : many() }} · {{ orderLabel() }}
          <vp-src [items]="receipt()" [title]="title()" />
          @if (themed()) { <vp-theme-active [value]="theme()" (clear)="themeChange.emit(noTheme)" /> }
        </p>
      </div>
      <!-- Phones: each chosen filter as a chip, × removes it in one tap (a PC shows the values in the fields). -->
      @if (chips().length) {
        <div class="chips">
          @for (c of chips(); track c.key) {
            <span class="chip">{{ c.label }}: {{ c.value }}<button type="button" [attr.aria-label]="'Remover filtro ' + c.label" (click)="set(c.key, '')">×</button></span>
          }
        </div>
      }
    } @else {
      <div class="head">
        <span>{{ rows().length }} {{ rows().length === 1 ? one() : many() }}, {{ orderLabel() }}</span>
        <vp-src [items]="receipt()" [title]="title()" />
        @if (themed()) { <vp-theme-active [value]="theme()" (clear)="themeChange.emit(noTheme)" /> }
      </div>
    }
    @if (active() && !filtered().length) { <p class="empty">Nenhum registo com estes filtros.</p> }
    <!-- The site's rows (.items): the meta line (badge, type, date…), the title, the note, the vote. -->
    <ol class="items">
      @for (r of visible(); track r.key) {
        <li>
          <div class="item-meta">
            @if (r.badge; as b) { <span [class]="'badge ' + b.tone">{{ b.text }}</span> }
            <span>{{ r.meta }}</span>
          </div>
          <ng-template #sp>@if (simpleShown(r)) { <span class="lr-sp" aria-label="Em palavras simples">✦</span> }</ng-template>
          @if (r.link) { <a class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)" [routerLink]="r.link" [attr.title]="hint(r)"><ng-container [ngTemplateOutlet]="sp" />{{ shown(r) }}</a> }
          @else if (r.url) { <a class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)" [href]="r.url" target="_blank" rel="noopener" [attr.title]="hint(r)"><ng-container [ngTemplateOutlet]="sp" />{{ shown(r) }} <span class="ext" aria-hidden="true">↗</span><span class="sr-only"> (página oficial, abre noutro separador)</span></a> } @else { <span class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)" [attr.title]="hint(r)"><ng-container [ngTemplateOutlet]="sp" />{{ shown(r) }}</span> }
          @if (simpleOf(r)) {
            <button type="button" class="clamp-toggle" [attr.aria-expanded]="!simpleShown(r)" (click)="toggleTitle(r.key)">{{ simpleShown(r) ? 'Título oficial' : 'Título simples' }}</button>
          } @else if (clamped(r) ? hidden().has(r.key) : r.title.length > longTitle) {
            <button type="button" class="clamp-toggle" [attr.aria-expanded]="!clamped(r)" (click)="toggleTitle(r.key)">{{ clamped(r) ? 'Mostrar tudo' : 'Mostrar menos' }}</button>
          }
          @if (r.note) { <p class="note">{{ r.note }}</p> }
          @if (r.links?.length) {
            <p class="item-links">@for (l of r.links; track l.url) { <a [href]="l.url" target="_blank" rel="noopener">{{ l.text }} ↗<span class="sr-only"> (PDF oficial, abre noutro separador)</span></a> }</p>
          }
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
    /* The chosen filters as chips, × removes one: phones only (a PC shows the values in the fields). */
    .chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 13px; color: var(--muted); }
    .chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px 2px 10px; border-radius: 999px; background: var(--green-soft); color: var(--green); font-weight: 600; }
    .chip button { display: grid; place-items: center; width: 22px; height: 22px; border: 0; border-radius: 50%; background: none; color: var(--green); font-size: 15px; cursor: pointer; }
    .chip button:hover { background: rgba(4, 106, 56, .12); }
    @media (min-width: 561px) { .chips { display: none; } }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 13px; color: var(--muted); }
    .empty { margin: 0; font-size: 14px; color: var(--muted); }
    .note { margin: 0; font-size: 12.5px; color: var(--ink); white-space: pre-line; }
    .items .item-links { margin: 0; }
    .items > li:last-child { border-bottom: 0; }
    .badge { display: inline-block; font-weight: 600; border-radius: 4px; padding: 0 8px; }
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

  /** The page's theme filter (?tema=&sub=, docs/design.md §6.6): kept from list to list, so the page owns it. */
  readonly theme = input<ThemeFilter>(NO_THEME_FILTER);
  readonly themeChange = output<ThemeFilter>();
  readonly noTheme = NO_THEME_FILTER;
  /** The list names a committee per row (initiatives, dissent, reports, hearings, trips); the others cannot be filtered by theme. */
  readonly themed = computed(() => this.rows().some(r => r.committee !== undefined));
  readonly themeOn = computed(() => this.themed() && themeFilterOn(this.theme()));
  readonly themeCounts = computed(() => this.themed() ? themePickCounts(this.rows().map(r => committeeCode(r.committee))) : null);

  /** Lists this short need no filters. */
  readonly filterFrom = 10;
  readonly query = signal('');
  readonly year = signal('');
  readonly picked = signal<Record<string, string>>({});
  readonly active = computed(() => !!this.query().trim() || !!this.year() || Object.values(this.picked()).some(Boolean) || this.themeOn());
  /** «Mais antigas primeiro» (Votações' order button): the rows come newest first; only where the page gives no other order. */
  readonly oldest = signal(false);
  readonly orderLabel = computed(() => this.order() ?? (this.oldest() ? 'mais antigas primeiro' : 'mais recentes primeiro'));
  /** The filters: the year (when the list spans several), then the list's own filters. */
  readonly groups = computed(() => [
    ...(this.years().length > 1 ? [{ key: YEAR, label: 'Ano', options: this.years() }] : []),
    ...this.facetOptions()
  ]);
  current(key: string): string {
    return key === YEAR ? this.year() : this.picked()[key] ?? '';
  }
  set(key: string, value: string): void {
    if (key === YEAR) this.year.set(value); else this.pick(key, value);
  }

  constructor() {
    // Another list (another tile or deputy): start without filters, one page, titles folded.
    effect(() => {
      this.listId();
      untracked(() => { this.clear(); this.expanded.set(null); this.openTitles.set(new Set()); this.hidden.set(new Set()); });
    }, { allowSignalWrites: true });
  }

  clear(): void {
    this.query.set(''); this.year.set(''); this.picked.set({}); this.oldest.set(false);
  }
  /** The chosen filters, as chips (phones). */
  readonly chips = computed(() => this.groups().filter(g => this.current(g.key)).map(g => ({ key: g.key, label: g.label, value: this.current(g.key) })));
  /** «Limpar filtros»: this list's filters, its order and the page's theme. */
  clearAll(): void {
    this.clear();
    if (this.themeOn()) this.themeChange.emit(NO_THEME_FILTER);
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
    const tf = this.themeOn() ? this.theme() : NO_THEME_FILTER;
    const rows = this.rows().filter(r =>
      matchesCommitteeName(r.committee, tf) &&
      (!y || r.date?.startsWith(y)) &&
      picked.every(([k, v]) => this.valuesOf(r, k).includes(v)) &&
      (!q || fold([r.title, this.simpleOf(r), r.meta, r.note, r.badge?.text].filter(Boolean).join(' ')).includes(q)));
    return this.oldest() && !this.order() ? rows.reverse() : rows;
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
    return !this.simpleShown(r) && r.title.length > LONG_TITLE && !this.openTitles().has(r.key);
  }

  /** Simple titles of the laws with an explanation package (the list rows' file); {} when it is missing, so the official titles stay. */
  private readonly simpleTitles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  simpleOf(r: ActivityRow): string | null { return r.iniId ? this.simpleTitles()[r.iniId] ?? null : null; }
  /** The simple title until the row's «Título oficial» is pressed (the same toggle as a long title's «Mostrar tudo»). */
  simpleShown(r: ActivityRow): boolean { return !!this.simpleOf(r) && !this.openTitles().has(r.key); }
  shown(r: ActivityRow): string { return this.simpleShown(r) ? this.simpleOf(r)! : r.title; }
  hint(r: ActivityRow): string | null { return this.simpleShown(r) ? 'Título oficial: ' + r.title : null; }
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
