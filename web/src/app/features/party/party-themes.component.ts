import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { InfoComponent } from '../../core/ui/info.component';
import { ActivityFile, Initiative } from '../../core/models/activity.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/util/text';
import { NO_THEME_FILTER, THEMES, THEME_GREY, ThemeFilter, committeeCode, readThemeFilter, subColor, subOfCommittee, subsOf, themeFilterParams, themeOf } from '../../core/site/themes';
import { LIST_PAGE } from '../../core/site/list-page';
import { SwitchComponent } from '../../shared/switch.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { ThemeActiveComponent, ThemePickComponent, themePickCounts } from '../../shared/theme-pick.component';
import { InitiativeListComponent } from './initiative-list.component';

/** The kind of change: a bill changes the law, a resolution recommends to the Government. ?tipo= on the page. */
type Kind = 'all' | 'lei' | 'resolucao' | 'outras';
const KIND_OF = (type: string): Exclude<Kind, 'all'> => type === 'Projeto de Lei' ? 'lei' : type === 'Projeto de Resolução' ? 'resolucao' : 'outras';

/** Where it got to (Initiative.stage.end): ?estado= on the page. */
type State = 'all' | 'curso' | 'publicada' | 'rejeitada' | 'outra';
const STATE_OF = (i: Initiative): Exclude<State, 'all'> | null => {
  const s = i.stage;
  if (!s) return null;
  return s.end === null ? 'curso' : s.end === 'publicada' ? 'publicada' : s.end === 'rejeitada' ? 'rejeitada' : 'outra';
};
const STATES: { key: State; label: string; title: string }[] = [
  { key: 'all', label: 'Todas', title: 'Todas as iniciativas' },
  { key: 'curso', label: 'Em curso', title: 'Ainda a caminho no Parlamento' },
  { key: 'publicada', label: 'Publicadas', title: 'Aprovadas e publicadas no Diário da República ou da Assembleia' },
  { key: 'rejeitada', label: 'Rejeitadas', title: 'Rejeitadas numa votação' },
  { key: 'outra', label: 'Outras', title: 'Retiradas, não admitidas ou caducadas' }
];

/** One row of the chart: a theme (or a sub-theme once a theme is open). */
interface Row { key: string; label: string; color: string; n: number; pct: number; ref: number; pctText: string; refText: string; word: string; filter: ThemeFilter | 'none' }

const pct = (n: number, of: number): number => of ? Math.round(1000 * n / of) / 10 : 0;
/** 2,5% under 10, whole numbers from there (Portuguese decimal comma). */
const pctText = (p: number): string => (p < 10 ? p : Math.round(p)).toLocaleString('pt-PT') + '%';

/**
 * "O que quer mudar" on a party page: the party's initiatives by theme, each beside the same share among every other
 * parliamentary group's (the dark tick), so the page says what this party pushes more than the rest, not only how much.
 * A theme opens into its sub-themes; the list under the chart follows the chart and the filters (theme, state, words).
 * Theme = the competent committee named by Parliament (core/site/themes.ts); a committee with no theme, or none named, is "Sem tema".
 */
@Component({
  selector: 'vp-party-themes',
  standalone: true,
  imports: [FormsModule, InfoComponent, SourceChipComponent, SwitchComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent, InitiativeListComponent],
  template: `
    <div class="card pt">
      <div class="card-head">
        <h3>O que quer mudar, por tema</h3>
        <vp-src [items]="receipt()" [title]="'Temas das iniciativas de ' + code()" />
        <vp-info label="Sobre este gráfico">
          Cada barra é a parte das iniciativas de {{ code() }} sobre um tema. O traço escuro é a mesma parte nas iniciativas de todos os
          outros grupos parlamentares: uma barra que passa o traço é um tema em que {{ code() }} insiste mais do que os outros.
          O tema é o da comissão parlamentar competente indicada pelo Parlamento; sem comissão, ou numa comissão sem tema, fica em "Sem tema".
          Iniciativas apresentadas com outros partidos contam para todos os autores.
        </vp-info>
      </div>

      <vp-switch label="Tipo" [options]="kindOptions()" [value]="kind()" (pick)="setKind($any($event))" />

      @if (open()) {
        <button type="button" class="pt-back" (click)="pickTheme(null)">‹ Todos os temas</button>
      }
      <ul class="pt-rows" [attr.aria-label]="'Iniciativas de ' + code() + ' por tema'">
        @for (r of rows(); track r.key) {
          <li>
            <button type="button" class="pt-row" [class.on]="isOn(r)" [attr.aria-pressed]="isOn(r)" (click)="pickRow(r)"
                    [attr.aria-label]="r.label + ': ' + r.n + ' iniciativas, ' + r.pctText + ' das de ' + code() + '; outros partidos ' + r.refText">
              <span class="pt-name"><i class="sq" [style.background]="r.color" aria-hidden="true"></i>{{ r.label }}</span>
              <span class="vs-bar" aria-hidden="true">
                <i class="fill" data-grow="x" [style.width.%]="100 * r.pct / scale()" [style.background]="r.color"></i>
                <i class="tick" [style.left]="'calc(' + (100 * r.ref / scale()) + '% - 1.5px)'"></i>
              </span>
              <span class="pt-val"><b>{{ r.pctText }}</b><small>{{ r.n }}</small></span>
              <span class="pt-word" [class.up]="r.word.startsWith('mais')">{{ r.word }}</span>
            </button>
          </li>
        }
      </ul>
      <p class="pt-key" aria-hidden="true"><span><i class="k-fill"></i>{{ code() }}</span><span><i class="k-tick"></i>Outros partidos</span>
        <span class="hint">Toca ou clica num tema para ver as iniciativas{{ open() ? '' : ' e os seus subtemas' }}.</span></p>

      <!-- The list follows the chart: same type, same theme; then its own filters. -->
      <!-- The site's list bar: pinned while the list scrolls; on a phone the search and "Filtros", the rest in a bottom sheet. -->
      <div class="filter-bar pt-filters" role="group" aria-label="Filtrar as iniciativas"><vp-filter-sheet>
        <label class="search"><span class="sr-only">Procurar no título</span>
          <input type="search" [ngModel]="query()" (ngModelChange)="setQuery($event)" [placeholder]="phone ? 'Procurar no título' : 'Procurar no título — ex.: IRS, imigração'"></label>
        <p class="group-label">A iniciativa</p>
        <div class="theme-field"><span class="sr-only">Tema</span>
          <vp-theme-pick [value]="theme()" [counts]="themeCounts()" [extras]="extras" [extraValue]="none() ? 'none' : null"
                         (themeChange)="setTheme($event)" (extra)="setNone()" /></div>
        <label><span class="sr-only">Tipo de iniciativa</span>
          <select [ngModel]="type()" (ngModelChange)="type.set($event)">
            <option value="">Todos os tipos</option>
            @for (t of types(); track t.value) { <option [value]="t.value">{{ t.value }} ({{ t.n }})</option> }
          </select>
        </label>
        <label><span class="sr-only">Ano de entrada</span>
          <select [ngModel]="year()" (ngModelChange)="year.set($event)">
            <option value="">Todos os anos</option>
            @for (y of years(); track y.value) { <option [value]="y.value">{{ y.value }} ({{ y.n }})</option> }
          </select>
        </label>
        <label><span class="sr-only">Resultado na generalidade</span>
          <select [ngModel]="result()" (ngModelChange)="result.set($event)">
            <option value="">Qualquer resultado</option>
            @for (r of results(); track r.value) { <option [value]="r.value">{{ r.value }} ({{ r.n }})</option> }
            <option value="final">Aprovada na votação final global</option>
          </select>
        </label>
        <label><span class="sr-only">Autoria</span>
          <select [ngModel]="joint()" (ngModelChange)="joint.set($event)">
            <option value="">Sozinho ou com outros</option>
            <option value="so">Só deste partido</option>
            <option value="com">Com outros grupos</option>
          </select>
        </label>
        <div class="choice" role="group" aria-label="Estado">
          <span class="choice-label">Estado</span>
          @for (s of states; track s.key) {
            <button type="button" [class.on]="state() === s.key" [attr.aria-pressed]="state() === s.key" [title]="s.title" (click)="setState(s.key)">
              {{ s.label }}<b>{{ stateCounts().get(s.key) ?? 0 }}</b></button>
          }
        </div>
        <div class="fb-foot">@if (filtered()) { <button type="button" class="reset" (click)="reset()">Limpar filtros</button> }</div>
      </vp-filter-sheet>
        <p class="hits pt-hits" role="status"><b>{{ list().length }}</b> {{ list().length === 1 ? 'iniciativa' : 'iniciativas' }}
          <vp-src [items]="listReceipt()" [title]="listTitle()" />
          @if (none()) { <vp-theme-active extraLabel="sem tema" (clear)="setTheme(noFilter)" /> }
          @else { <vp-theme-active [value]="theme()" (clear)="setTheme(noFilter)" /> }
        </p>
      </div>
      @for (k of [listKey()]; track k) {
        @if (list().length) {
          <vp-initiative-list [items]="list()" [initial]="page" [showHead]="false" [title]="listTitle()" [src]="file().src.themes" [votesByIni]="votesByIni()" [parties]="parties()" [highlight]="code()" />
        } @else {
          <p class="hint">Nenhuma iniciativa de {{ code() }} com estes filtros.</p>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    /* The page's card head (party.component.css), here because component styles do not cross into this one. */
    .pt { display: grid; gap: 12px; min-width: 0; }
    .card-head { display: flex; align-items: baseline; gap: 10px; padding-bottom: 6px; border-bottom: 1px solid var(--line); }
    .card-head h3 { margin: 0 auto 0 0; font-size: 16px; font-weight: 600; }
    .pt-back { justify-self: start; font: 600 13px var(--sans); color: var(--green); background: none; border: 0; padding: 4px 0; cursor: pointer; }
    .pt-rows { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
    .pt-row { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.6fr) 4.6em 9.5em; grid-template-areas: "name bar val word"; align-items: center; gap: 4px 14px;
      width: 100%; padding: 10px 8px; font: inherit; text-align: left; background: none; border: 0; border-bottom: 1px solid var(--line); cursor: pointer; transition: background .15s; }
    .pt-row:hover { background: var(--green-soft); }
    .pt-row:hover .pt-name { color: var(--green); }
    .pt-row.on { background: var(--green-soft); }
    .pt-row:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
    .pt-name { grid-area: name; display: flex; align-items: center; gap: 8px; min-width: 0; font-weight: 600; color: var(--ink); }
    .pt-name .sq { width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .pt-row .vs-bar { grid-area: bar; }
    .pt-val { grid-area: val; display: grid; justify-items: end; line-height: 1.15; }
    .pt-val b { font-size: 16px; font-weight: 600; color: var(--ink); }
    .pt-val small { font-size: 12px; color: var(--muted); }
    .pt-word { grid-area: word; font-size: 12.5px; color: var(--muted); white-space: nowrap; }
    .pt-word.up { color: var(--ink); font-weight: 600; }
    .pt-key { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin: 0; font-size: 12.5px; color: var(--muted); }
    .pt-key > span { display: inline-flex; align-items: center; gap: 6px; }
    .pt-key .k-fill { width: 18px; height: 8px; border-radius: 2px; background: var(--muted); }
    .pt-key .k-tick { width: 3px; height: 14px; border-radius: 1px; background: var(--ink); }
    .pt-key .hint { margin: 0; }
    .choice button { white-space: nowrap; }
    .pt > * { min-width: 0; }
    /* Phone (the phone layer, styles.css): rows full-bleed, the open one a tinted band to the screen edges; name and share on
       one line, the bar under them, then the comparison and the count in small type. The key's sentence goes (the rows say it). */
    @media (max-width: 560px) {
      .pt-rows { margin: 0 -16px; }
      .pt-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "name val" "bar bar" "word n"; gap: 4px 10px; padding: 10px 16px; }
      .pt-row:hover:not(.on) { background: none; }
      .pt-name { font-size: 15px; }
      .pt-val { display: contents; }
      .pt-val b { grid-area: val; justify-self: end; font-size: 15px; }
      .pt-val small { grid-area: n; justify-self: end; font-size: 12.5px; }
      .pt-val small::after { content: ' iniciativas'; }
      .pt-row .vs-bar { height: 6px; }
      .pt-row .vs-bar > .tick { top: -4px; height: 14px; }
      .pt-word { font-size: 12.5px; }
      .pt-key .hint { display: none; }
      .pt-back { min-height: 40px; }
    }
  `
})
export class PartyThemesComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly code = input.required<string>();
  readonly file = input.required<ActivityFile>();
  /** This party's initiatives, most recent first (the page's allInitiatives). */
  readonly items = input.required<Initiative[]>();
  readonly votesByIni = input<Map<string, Vote>>(new Map());
  readonly parties = input<string[]>([]);

  readonly page = LIST_PAGE;
  /** Phones: a short placeholder in the search (the example would be cut mid-word), as on /iniciativas. */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly states = STATES;
  readonly noFilter = NO_THEME_FILTER;
  readonly extras = [{ key: 'none', label: 'Sem tema' }];

  readonly kind = signal<Kind>('all');
  /** More filters, on fields the file states: the kind of initiative, the year it entered, and whether other groups signed it too. */
  readonly type = signal('');
  readonly year = signal('');
  readonly joint = signal('');
  readonly result = signal('');
  readonly results = computed(() => this.count(this.mine().map(i => i.genResult ?? '')));
  private count(values: string[]): { value: string; n: number }[] {
    const m = new Map<string, number>();
    for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].map(([value, n]) => ({ value, n })).sort((a, b) => a.value.localeCompare(b.value, 'pt'));
  }
  readonly types = computed(() => this.count(this.mine().map(i => i.type)));
  readonly years = computed(() => this.count(this.mine().map(i => (i.entrada ?? '').slice(0, 4))).reverse());
  private passesMore(i: Initiative): boolean {
    return (!this.type() || i.type === this.type()) && (!this.year() || (i.entrada ?? '').slice(0, 4) === this.year())
      && (!this.result() || (this.result() === 'final' ? !!i.finalApproved : i.genResult === this.result())) && (!this.joint() || (this.joint() === 'com') === (i.authors.groups.length > 1));
  }
  readonly theme = signal<ThemeFilter>(NO_THEME_FILTER);
  /** "Sem tema" chosen (no committee, or a committee with no theme). */
  readonly none = signal(false);
  readonly state = signal<State>('all');
  readonly query = signal('');

  /** The committee code of each initiative's competent committee (initiatives carry only its id). */
  private readonly codes = computed(() => new Map((this.file().themes ?? []).map(t => [t.id, committeeCode(t.name)])));
  private codeOf(i: Initiative): string | null { return i.themeId ? this.codes().get(i.themeId) ?? null : null; }

  private readonly ofKind = (i: Initiative): boolean => this.kind() === 'all' || KIND_OF(i.type) === this.kind();
  /** The party's initiatives of the chosen type; the reference = every other group's (by any group but this one). */
  private readonly mine = computed(() => this.items().filter(this.ofKind));
  private readonly others = computed(() => {
    const me = this.code();
    return Object.values(this.file().initiatives).filter(i => i.authors.groups.length && !i.authors.groups.includes(me) && this.ofKind(i));
  });

  readonly kindOptions = computed(() => {
    const n = (k: Kind) => k === 'all' ? this.items().length : this.items().filter(i => KIND_OF(i.type) === k).length;
    return ([
      { key: 'all', label: 'Tudo' }, { key: 'lei', label: 'Projetos de lei' }, { key: 'resolucao', label: 'Resoluções' }, { key: 'outras', label: 'Outras' }
    ] as { key: Kind; label: string }[]).map(o => ({ ...o, count: n(o.key) })).filter(o => o.key === 'all' || o.count);
  });

  /** The theme opened in the chart (its sub-themes are drawn), from the filter. */
  readonly open = computed(() => this.none() ? null : this.theme().theme);

  /** Theme rows (or sub-theme rows under an open theme), most of the party's first; "Sem tema" last. */
  readonly rows = computed((): Row[] => {
    const mine = this.mine(), others = this.others(), open = this.open();
    const keyOf = (i: Initiative): string | null => {
      const s = subOfCommittee(this.codeOf(i));
      return !s ? null : open ? (s.theme === open ? s.key : null) : s.theme;
    };
    const count = (list: Initiative[]) => { const m = new Map<string | null, number>(); for (const i of list) { const k = keyOf(i); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
    const a = count(mine), b = count(others);
    // Under an open theme the shares are of that theme's initiatives, so the sub-themes add up to 100%.
    const inA = open ? mine.filter(i => keyOf(i) !== null).length : mine.length, inB = open ? others.filter(i => keyOf(i) !== null).length : others.length;
    const row = (key: string, label: string, color: string, filter: Row['filter']): Row => {
      const n = a.get(key === 'none' ? null : key) ?? 0, p = pct(n, inA), ref = pct(b.get(key === 'none' ? null : key) ?? 0, inB);
      return { key, label, color, n, pct: p, ref, pctText: pctText(p), refText: pctText(ref), filter, word: compare(p, ref) };
    };
    const out = open
      ? subsOf(open).map(s => row(s.key, s.label, subColor(s), { theme: open, sub: s.key }))
      : THEMES.map(t => row(t.key, t.label, t.color, { theme: t.key, sub: null }));
    out.sort((x, y) => y.n - x.n || y.ref - x.ref);
    const shown = out.filter(r => r.n || r.ref);
    if (!open) { const r = row('none', 'Sem tema', THEME_GREY, 'none'); if (r.n) shown.push(r); }
    return shown;
  });
  /** The bars' 100%: the biggest share drawn, party or reference, so the two read on one scale. */
  readonly scale = computed(() => Math.max(1, ...this.rows().flatMap(r => [r.pct, r.ref])));

  isOn(r: Row): boolean {
    if (r.filter === 'none') return this.none();
    return !this.none() && this.theme().theme === r.filter.theme && this.theme().sub === r.filter.sub;
  }
  pickRow(r: Row): void {
    if (this.isOn(r)) { this.setTheme(r.filter === 'none' || !r.filter.sub ? NO_THEME_FILTER : { theme: r.filter.theme, sub: null }); return; }
    if (r.filter === 'none') this.setNone(); else this.setTheme(r.filter);
  }
  pickTheme(f: ThemeFilter | null): void { this.setTheme(f ?? NO_THEME_FILTER); }

  private passesTheme(i: Initiative): boolean {
    const s = subOfCommittee(this.codeOf(i)), f = this.theme();
    if (this.none()) return !s;
    return !f.theme || (!!s && s.theme === f.theme && (!f.sub || s.key === f.sub));
  }
  private passesQuery(i: Initiative): boolean {
    const q = fold(this.query().trim());
    return !q || fold(i.title).includes(q) || fold(i.number).includes(q);
  }

  /** Counts for the theme control: the party's initiatives of this type and state. */
  readonly themeCounts = computed(() => {
    const list = this.mine().filter(i => (this.state() === 'all' || STATE_OF(i) === this.state()) && this.passesQuery(i));
    const m = themePickCounts(list.map(i => this.codeOf(i)));
    m.set('none', list.filter(i => !subOfCommittee(this.codeOf(i))).length);
    return m;
  });
  /** Counts per state: the party's initiatives of this type and theme. */
  readonly stateCounts = computed(() => {
    const list = this.mine().filter(i => this.passesTheme(i) && this.passesQuery(i));
    const m = new Map<State, number>([['all', list.length]]);
    for (const i of list) { const s = STATE_OF(i); if (s) m.set(s, (m.get(s) ?? 0) + 1); }
    return m;
  });

  readonly list = computed(() => this.mine().filter(i => this.passesTheme(i) && this.passesMore(i) && (this.state() === 'all' || STATE_OF(i) === this.state()) && this.passesQuery(i)));
  /** A new list (new filters) starts again at the first page. */
  readonly listKey = computed(() => [this.kind(), this.none(), this.theme().theme, this.theme().sub, this.state(), this.query(), this.type(), this.year(), this.joint(), this.result()].join('|'));
  readonly filtered = computed(() => this.kind() !== 'all' || this.none() || !!this.theme().theme || this.state() !== 'all' || !!this.type() || !!this.year() || !!this.joint() || !!this.result() || !!this.query().trim());
  readonly listTitle = computed(() => {
    const t = this.none() ? 'Sem tema' : this.theme().sub ? subsOf(this.theme().theme!).find(s => s.key === this.theme().sub)?.label : this.theme().theme ? themeOf(this.theme().theme!).label : 'Todos os temas';
    return `${t}: iniciativas de ${this.code()}`;
  });

  readonly listReceipt = computed((): ReceiptItem[] => [{ label: this.listTitle(), value: String(this.list().length), src: this.file().src.themes }]);

  readonly receipt = computed((): ReceiptItem[] => {
    const src = this.file().src.themes, me = this.mine().length, ot = this.others().length, open = this.open();
    return [
      { label: `Iniciativas de ${this.code()} (${this.kindOptions().find(o => o.key === this.kind())?.label ?? 'Tudo'})`, value: String(me), src },
      { label: 'Iniciativas dos outros grupos parlamentares', value: String(ot), src },
      ...this.rows().map(r => ({ label: r.label, value: `${this.code()}: ${r.n} iniciativas, ${r.pctText} ${open ? 'das do tema' : 'de ' + me} · outros grupos: ${r.refText}`, src }))
    ];
  });

  setKind(k: Kind): void { this.kind.set(k); }
  setTheme(f: ThemeFilter): void { this.none.set(false); this.theme.set(f); }
  setNone(): void { this.theme.set(NO_THEME_FILTER); this.none.set(true); }
  setState(s: State): void { this.state.set(s); }
  setQuery(q: string): void { this.query.set(q); }
  reset(): void { this.kind.set('all'); this.theme.set(NO_THEME_FILTER); this.none.set(false); this.state.set('all'); this.type.set(''); this.year.set(''); this.joint.set(''); this.result.set(''); this.query.set(''); }

  /** Filters ↔ URL (?tipo=&tema=&sub=&estado=&q=), so a filtered view can be shared; read once, then written on every change. */
  private ready = false;
  constructor() {
    const p = this.route.snapshot.queryParamMap;
    const tipo = p.get('tipo'), estado = p.get('estado');
    if (tipo && ['lei', 'resolucao', 'outras'].includes(tipo)) this.kind.set(tipo as Kind);
    if (estado && STATES.some(s => s.key === estado)) this.state.set(estado as State);
    if (p.get('tema') === 'none') this.none.set(true); else this.theme.set(readThemeFilter(p.get('tema'), p.get('sub')));
    this.query.set(p.get('q') ?? '');
    this.ready = true;
  }
  private readonly writeUrl = effect(() => {
    const queryParams = {
      tipo: this.kind() === 'all' ? null : this.kind(),
      ...(this.none() ? { tema: 'none', sub: null } : themeFilterParams(this.theme())),
      estado: this.state() === 'all' ? null : this.state(), q: this.query().trim() || null
    };
    if (!this.ready) return;
    queueMicrotask(() => this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true, preserveFragment: true }));
  });
}

/** The comparison in words, never by colour alone (styles.css .vs-word rule). Within 1.5 points reads as the same. */
function compare(p: number, ref: number): string {
  if (!p && !ref) return '';
  if (Math.abs(p - ref) < 1.5) return 'como os outros';
  if (ref && p >= 2 * ref) return `mais: ${(Math.round(10 * p / ref) / 10).toLocaleString('pt-PT')}× os outros`;
  return p > ref ? `mais: +${Math.round(p - ref)} p.p.` : `menos: −${Math.round(ref - p)} p.p.`;
}
