import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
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
import { LIST_PAGE } from '../../core/site/list-page';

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
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'menuOpen.set(false)' },
  imports: [RouterLink, SourceChipComponent, VoteSummaryComponent, ClampDirective, ThemePickComponent, ThemeActiveComponent],
  template: `
    <div class="head">
      <span>{{ rows().length }} {{ rows().length === 1 ? one() : many() }}, {{ order() ?? 'mais recentes primeiro' }}</span>
      <vp-src [items]="receipt()" [title]="title()" />
      @if (themed()) { <vp-theme-active [value]="theme()" (clear)="themeChange.emit(noTheme)" /> }
    </div>
    @if (rows().length > filterFrom || themeOn()) {
      <!-- PC: the search (it takes the room the filters leave) and every filter as the site's usual dropdown, its name above.
           Phones: search and one "Filtros" button with every filter in a menu; the chosen ones show as chips (× removes). -->
      <div class="bar" role="search" [attr.aria-label]="'Filtrar ' + many()">
        <label class="fs"><span class="lt">Procurar</span>
          <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Procurar nesta lista" [attr.aria-label]="'Procurar em ' + many()">
        </label>
        <!-- The page's theme (the address keeps it from list to list); off where the file names no committee. -->
        <div class="ft theme-field"><span class="theme-label">Tema</span>
          <vp-theme-pick [value]="themed() ? theme() : noTheme" [counts]="themeCounts()" [off]="!themed()" (themeChange)="themeChange.emit($event)" />
        </div>
        @for (g of groups(); track g.key) {
          <label class="fl">{{ g.label }}
            <select (change)="set(g.key, $any($event.target).value)">
              <option value="" [selected]="!current(g.key)">Todos</option>
              @for (o of g.options; track o.value) { <option [value]="o.value" [selected]="current(g.key) === o.value">{{ o.value }} ({{ o.n }})</option> }
            </select>
          </label>
        }
        @if (groups().length) {
          <div class="fwrap">
            <button type="button" class="fbtn" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())">Filtros@if (chips().length) { <b>{{ chips().length }}</b> }</button>
            @if (menuOpen()) {
              <div class="fmenu" role="dialog" aria-label="Filtros">
                @for (g of groups(); track g.key) {
                  <div class="fgroup" role="group" [attr.aria-label]="g.label">
                    <span class="fh">{{ g.label }}</span>
                    <button type="button" [class.on]="!current(g.key)" [attr.aria-pressed]="!current(g.key)" (click)="set(g.key, '')">Todos</button>
                    @for (o of g.options; track o.value) {
                      <button type="button" [class.on]="current(g.key) === o.value" [attr.aria-pressed]="current(g.key) === o.value" (click)="set(g.key, o.value)">{{ o.value }}<i>{{ o.n }}</i></button>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
      @if (active()) {
        <div class="chips">
          @for (c of chips(); track c.key) {
            <span class="chip">{{ c.label }}: {{ c.value }}<button type="button" [attr.aria-label]="'Remover filtro ' + c.label" (click)="set(c.key, '')">×</button></span>
          }
          <span class="count">{{ filtered().length }} de {{ rows().length }}</span>
          <button type="button" class="clamp-toggle" (click)="clearAll()">Limpar</button>
        </div>
      }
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
          @if (r.link) { <a class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)" [routerLink]="r.link">{{ r.title }}</a> }
          @else if (r.url) { <a class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)" [href]="r.url" target="_blank" rel="noopener">{{ r.title }} <span class="ext" aria-hidden="true">↗</span><span class="sr-only"> (página oficial, abre noutro separador)</span></a> } @else { <span class="item-title" [class.clamp-3]="clamped(r)" (vpClamp)="setHidden(r.key, $event)">{{ r.title }}</span> }
          @if (clamped(r) ? hidden().has(r.key) : r.title.length > longTitle) {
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
    .bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px 10px; }
    /* PC: as the site's other filters: the name above in small bold grey, the usual field below. */
    .fs, .fl { display: grid; gap: 4px; min-width: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
    /* The search takes whatever room the filters leave (a list with few filters gets a long search). */
    .fs { flex: 1 1 220px; }
    .fl { flex: 0 1 auto; }
    .fl select { max-width: 260px; text-overflow: ellipsis; }
    .ft { flex: 0 1 260px; }
    .fwrap { display: none; }
    @media (max-width: 560px) {
      .bar { align-items: center; gap: 8px; }
      .fs { flex: 1 1 0; }
      .lt, .fl { display: none; }
      .fwrap { display: block; }
      /* The theme is the page's, not one of this list's: its own full line under the search, as in the filter sheets. */
      .ft { flex: 1 1 100%; order: 1; }
    }
    /* PC shows the values in the fields: the chips are for phones. */
    @media (min-width: 561px) { .chips .chip { display: none; } }
    .fwrap { position: relative; flex: none; }
    .fbtn { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px; font: 600 14px var(--sans); color: var(--ink);
      background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; cursor: pointer; }
    .fbtn::after { content: ''; width: 6px; height: 6px; margin-left: 2px; border: solid var(--green); border-width: 0 1.5px 1.5px 0; transform: translateY(-2px) rotate(45deg); }
    .fbtn[aria-expanded="true"]::after { transform: translateY(1px) rotate(-135deg); }
    .fbtn:hover { border-color: var(--green); }
    .fbtn b { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: var(--green); color: #fff; font-size: 12px; }
    /* The menu: one group per filter, its name as a clear heading, a thin line between groups. */
    .fmenu { position: absolute; right: 0; top: calc(100% + 6px); z-index: 15; width: min(320px, calc(100vw - 32px)); max-height: 380px; overflow-y: auto; overscroll-behavior: contain;
      padding: 6px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 12px 32px rgba(28, 38, 33, .16), 0 2px 6px rgba(28, 38, 33, .06); }
    .fgroup { display: grid; }
    .fgroup + .fgroup { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--line); }
    .fh { padding: 8px 10px 4px; font: 700 12.5px var(--sans); letter-spacing: .06em; text-transform: uppercase; color: var(--ink); }
    .fgroup button { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 36px; padding: 0 10px; border-radius: 8px; text-align: left;
      font: 14px var(--sans); color: var(--ink); background: none; border: 0; cursor: pointer; }
    .fgroup button i { font-style: normal; color: var(--muted); }
    .fgroup button:hover { background: var(--band); }
    .fgroup button.on { background: var(--green-soft); font-weight: 600; }
    .chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 13px; color: var(--muted); }
    .chip { display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px 2px 10px; border-radius: 999px; background: var(--green-soft); color: var(--green); font-weight: 600; }
    .chip button { display: grid; place-items: center; width: 22px; height: 22px; border: 0; border-radius: 50%; background: none; color: var(--green); font-size: 15px; cursor: pointer; }
    .chip button:hover { background: rgba(4, 106, 56, .12); }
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
  readonly menuOpen = signal(false);
  /** The menu's groups: the year (when the list spans several), then the list's own filters. */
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
  /** The chosen filters, as chips. */
  readonly chips = computed(() => this.groups().filter(g => this.current(g.key)).map(g => ({ key: g.key, label: g.label, value: this.current(g.key) })));
  /** A click outside the menu, or Escape, closes it. */
  outside(e: Event): void {
    if (this.menuOpen() && !(e.target as Element | null)?.closest?.('.fwrap')) this.menuOpen.set(false);
  }

  constructor() {
    // Another list (another tile or deputy): start without filters, one page, titles folded.
    effect(() => {
      this.listId();
      untracked(() => { this.clear(); this.expanded.set(null); this.openTitles.set(new Set()); this.hidden.set(new Set()); });
    }, { allowSignalWrites: true });
  }

  clear(): void {
    this.query.set(''); this.year.set(''); this.picked.set({}); this.menuOpen.set(false);
  }
  /** "Limpar": this list's filters and the page's theme. */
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
    return this.rows().filter(r =>
      matchesCommitteeName(r.committee, tf) &&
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
