import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { DatePipe } from '@angular/common';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterOrder, FilterValues, keyToTheme, themeToKey } from '../../shared/filters/filters.model';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { InfoComponent } from '../../core/ui/info.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, Scroll } from '@angular/router';
import { filter, take } from 'rxjs';
import { ActivityService } from '../../core/data/activity.service';
import { Initiative } from '../../core/models/activity.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/util/text';
import { OpenRowDirective } from '../../shared/open-row.directive';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { ListRow } from '../../shared/list-row/list-row';
import { initiativeRow } from './initiative-row';

import { NO_THEME } from '../votes/vote-receipts';
import { dateMonth, dateNum as pt } from '../../core/format';
import { MonthPick, MonthsComponent } from './months.component';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';
import { LIST_PAGE } from '../../core/site/list-page';
import { NO_THEME_FILTER, ThemeFilter, committeeCode, matchesCommitteeName, readThemeFilter, themeFilterLabel, themeFilterOn } from '../../core/site/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { themePickCounts } from '../../shared/theme-pick.component';
import { MoreComponent } from '../../shared/ui/more.component';

const PAGE = LIST_PAGE;
const FINAL_APPROVED = 'final-aprovado';
/** Type option covering both kinds of law (?tipo=leis), the chart's own set. */
const LAWS = 'leis';
/** ?generalidade= value → the official result it matches (null = no vote in that phase). */
const GEN_VALUES: Record<string, string | null> = { aprovado: 'Aprovado', rejeitado: 'Rejeitado', sem: null };

/** "Iniciativas": every initiative of the official file, any author, filterable. */
@Component({
  selector: 'vp-initiatives',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, InfoComponent, DatePipe, SourceChipComponent, CheckedTagComponent, ListRowComponent, OpenRowDirective, MonthsComponent, ParliamentTabsComponent, FiltersComponent],
  templateUrl: './initiatives.component.html',
  styleUrls: ['../votes/votes.component.css', './initiatives.component.css']
})
export class InitiativesComponent {
  private readonly activity = inject(ActivityService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly file = toSignal(this.activity.file$);
  readonly checkedFiles = computed(() => [this.file()]);

  readonly author = signal('all');   // group code, or the file's other author name
  readonly deputy = signal('all');   // idCadastro of a deputy who signed it
  readonly type = signal('all');
  /** The theme filter (docs/design.md §6.6), and "no committee named", the one option of this list's own. */
  readonly themeF = signal<ThemeFilter>(NO_THEME_FILTER);
  readonly noCommittee = signal(false);
  /** Inside a theme page (/tema/:key/iniciativas) the theme is fixed by the path: no theme control, and the ✕ leaves the theme. */
  themeFixed = false;
  clearTheme(): void { if (this.themeFixed) leaveTheme(this.router, this.route, 'iniciativas'); else this.setTheme(NO_THEME_FILTER); }
  readonly phase = signal('all');    // last phase name, as in the file
  readonly month = signal('all');    // entry month 'YYYY-MM'
  /** Entry-date range (?desde=&ate=, from the weekly bars): no control of its own, cleared by Limpar filtros. */
  readonly from = signal('');
  readonly to = signal('');
  readonly gen = signal('all');      // first-reading result: GEN_VALUES key or 'all'
  readonly finalOnly = signal(false);
  readonly newestFirst = signal(true);
  readonly query = signal('');
  readonly limit = signal(PAGE);
  /** The initiative's row that is open (?abrir=<IniId>), one at a time. */
  readonly abrir = signal<string | null>(null);


  readonly noTheme = NO_THEME;
  readonly laws = LAWS;

  /** Most recent entry first; the same tie rule as the party lists (higher IniId first). */
  private readonly all = computed(() =>
    Object.values(this.file()?.initiatives ?? {})
      .sort((a, b) => b.entrada.localeCompare(a.entrada) || Number(b.iniId) - Number(a.iniId)));

  readonly total = computed(() => this.all().length);
  readonly groups = computed(() => this.file()?.parties ?? []);
  readonly otherAuthors = computed(() =>
    [...new Set(this.all().filter(i => !i.authors.groups.length).map(i => i.authors.other).filter((x): x is string => !!x))]
      .sort((a, b) => a.localeCompare(b, 'pt')));
  readonly types = computed(() => [...new Set(this.all().map(i => i.type))].sort((a, b) => a.localeCompare(b, 'pt')));
  readonly phases = computed(() => [...new Set(this.all().map(i => phaseOf(i)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')));
  readonly months = computed(() => [...new Set(this.all().map(i => i.entrada.slice(0, 7)))].sort().reverse());
  /**
   * "Deputado": every deputy who signed an initiative (IniAutorDeputados, party initiatives too), A to Z, with how many.
   * Empty (the filter hidden) for a file made before the signers were kept.
   */
  readonly deputies = computed(() => {
    const names = this.file()?.deputyNames;
    if (!names) return [];
    const n = new Map<string, number>();
    for (const i of this.all()) for (const id of i.authors.signers ?? []) n.set(id, (n.get(id) ?? 0) + 1);
    return [...n].filter(([id]) => names[id]).map(([id, count]) => ({ id, name: names[id], count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  });

  /** The competent committee's name of each committee id in the file (initiatives carry only the id). */
  private readonly committeeNames = computed(() => new Map((this.file()?.themes ?? []).map(t => [t.id, t.name])));
  private committeeOf(i: Initiative): string | null { return i.themeId ? this.committeeNames().get(i.themeId) ?? null : null; }

  /** Initiatives per theme and sub-theme, and "no committee named" ('none'). */
  readonly themeCounts = computed(() => {
    const counts = themePickCounts(this.all().map(i => committeeCode(this.committeeOf(i))));
    counts.set('none', this.all().filter(i => !i.themeId).length);
    return counts;
  });
  readonly themeExtras = computed(() => [{ key: 'none', label: this.noTheme }]);
  setTheme(f: ThemeFilter): void { this.noCommittee.set(false); this.set(this.themeF, f); }
  setNoCommittee(): void { this.themeF.set(NO_THEME_FILTER); this.set(this.noCommittee, true); }

  readonly filtered = computed(() => {
    const q = fold(this.query().trim());
    const a = this.author(), groups = this.groups();
    const rows = this.all().filter(i =>
      (a === 'all' || (groups.includes(a) ? i.authors.groups.includes(a) : !i.authors.groups.length && i.authors.other === a)) &&
      (this.deputy() === 'all' || !!i.authors.signers?.includes(this.deputy())) &&
      (this.type() === 'all' || (this.type() === LAWS ? i.type === 'Projeto de Lei' || i.type === 'Proposta de Lei' : i.type === this.type())) &&
      (this.noCommittee() ? !i.themeId : matchesCommitteeName(this.committeeOf(i), this.themeF())) &&
      (this.phase() === 'all' || phaseOf(i) === this.phase()) &&
      (this.month() === 'all' || i.entrada.startsWith(this.month())) &&
      (!this.from() || i.entrada >= this.from()) && (!this.to() || i.entrada <= this.to()) &&
      (this.gen() === 'all' || (i.genResult ?? null) === GEN_VALUES[this.gen()]) &&
      (!this.finalOnly() || !!i.finalApproved) &&
      (!q || fold(i.title).includes(q) || fold(i.number).includes(q)));
    return this.newestFirst() ? rows : [...rows].reverse();
  });

  /** Visible rows grouped by month of entry, in the current order. */
  readonly monthGroups = computed(() => {
    const totals = new Map<string, number>();
    for (const i of this.filtered()) totals.set(i.entrada.slice(0, 7), (totals.get(i.entrada.slice(0, 7)) ?? 0) + 1);
    const out: { month: string; total: number; items: Initiative[] }[] = [];
    for (const i of this.filtered().slice(0, this.limit())) {
      const m = i.entrada.slice(0, 7);
      if (out.at(-1)?.month !== m) out.push({ month: m, total: totals.get(m) ?? 0, items: [] });
      out.at(-1)!.items.push(i);
    }
    return out;
  });

  /** The rows of the visible initiatives, by month (the row is a pure value of the initiative). */
  readonly monthRows = computed(() => this.monthGroups().map(g => ({ month: g.month, total: g.total, rows: g.items.map((i): ListRow => initiativeRow(i, this.committeeOf(i))) })));

  toggle(key: string): void { this.abrir.update(a => (a === key ? null : key)); }

  readonly totalItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? [{ label: 'Iniciativas na legislatura', value: String(this.all().length), src: f.src.all }] : [];
  });

  readonly shownItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? [{ label: 'Iniciativas com estes filtros', value: String(this.filtered().length), src: f.src.all }] : [];
  });

  /** Filters ↔ URL: ?partido=CH&tipo=…&tema=…&fase=…&mes=…&resultado=final-aprovado&q=…&ordem=antigas */
  constructor() {
    // A link ending in #lista (the bars on /partidos): once the list is in, go to it, as a click on the bars here does.
    this.activity.file$.pipe(take(1), takeUntilDestroyed()).subscribe(() => { if (this.route.snapshot.fragment === 'lista') this.toList(); });
    this.activity.file$.pipe(take(1), takeUntilDestroyed()).subscribe(() => {
      const p = this.route.snapshot.queryParamMap;
      const pick = (key: string, ok: string[]) => { const v = p.get(key); return v && ok.includes(v) ? v : 'all'; };
      this.author.set(pick('partido', [...this.groups(), ...this.otherAuthors()]));
      this.deputy.set(pick('deputado', this.deputies().map(d => d.id)));
      this.type.set(pick('tipo', [LAWS, ...this.types()]));
      // /tema/social/iniciativas or ?tema=social&sub=saude; an old ?tema=<committee id> is read as the sub-theme of that committee.
      const tema = p.get('tema'), rt = themeFromRoute(this.route);
      this.themeFixed = rt.fixed;
      if (tema === 'none' && !rt.fixed) this.noCommittee.set(true);
      else this.themeF.set(rt.fixed || !tema ? rt.filter : readThemeFilter(this.committeeNames().get(tema) ?? tema, p.get('sub')));
      this.phase.set(pick('fase', this.phases()));
      this.month.set(pick('mes', this.months()));
      // A real date only (2026-13-45 is ignored).
      const iso = (x: string | null) => x && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x ? x : '';
      this.from.set(iso(p.get('desde')));
      this.to.set(iso(p.get('ate')));
      this.gen.set(pick('generalidade', Object.keys(GEN_VALUES)));
      this.finalOnly.set(p.get('resultado') === FINAL_APPROVED);
      this.newestFirst.set(p.get('ordem') !== 'antigas');
      this.query.set(p.get('q') ?? '');
      // A link to an open row: make sure it is within the rows drawn.
      const open = p.get('abrir');
      if (open) {
        this.abrir.set(open);
        const at = this.filtered().findIndex(i => i.iniId === open);
        if (at >= 0) this.limit.set(Math.max(PAGE, Math.ceil((at + 1) / PAGE) * PAGE));
      }
      this.ready.set(true);
    });
  }

  private readonly ready = signal(false);
  private readonly writeUrl = effect(() => {
    if (!this.ready()) return;
    const v = (s: string) => (s === 'all' ? null : s);
    const queryParams = {
      partido: v(this.author()), deputado: v(this.deputy()), tipo: v(this.type()),
      ...(this.noCommittee() ? { tema: 'none', sub: null } : themeQuery(this.themeF(), this.themeFixed)), fase: v(this.phase()), mes: v(this.month()), desde: this.from() || null, ate: this.to() || null, generalidade: v(this.gen()),
      resultado: this.finalOnly() ? FINAL_APPROVED : null, ordem: this.newestFirst() ? null : 'antigas', q: this.query().trim() || null, abrir: this.abrir()
    };
    // Outside the effect: navigating closes the receipt panel, a signal write effects may not do.
    queueMicrotask(() => this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true }));
  });

  set<T>(sig: { set(v: T): void }, value: T): void {
    sig.set(value);
    this.abrir.set(null);
    this.limit.set(PAGE);
  }

  /** The filters of the list (vp-filters), as /votacoes: who and what first, then the path. The page keeps the state, the bar draws it. */
  private readonly dates = new DatePipe('en-US');
  readonly filterDefs = computed((): FilterDef[] => {
    if (!this.file()) return [];
    const all = (label: string) => ({ value: '', label }), g1 = 'A iniciativa', g2 = 'O percurso';
    const defs: FilterDef[] = [
      { kind: 'search', key: 'query', label: 'Procurar no título', placeholder: 'Procurar no título — ex.: habitação, IRS, 20/XVII', placeholderPhone: 'Procurar no título' },
      { kind: 'select', key: 'author', label: 'Autor', primary: true, group: g1, options: [all('Todos os autores'),
        ...this.groups().map(a => ({ value: a, label: a, group: 'Grupos parlamentares' })), ...this.otherAuthors().map(a => ({ value: a, label: a, group: 'Outros autores' }))] }
    ];
    if (this.deputies().length) defs.push({ kind: 'select', key: 'deputy', label: 'Deputado', group: g1, options: [all('Todos os deputados'), ...this.deputies().map(d => ({ value: d.id, label: d.name, count: d.count }))] });
    defs.push({ kind: 'select', key: 'type', label: 'Tipo', primary: true, group: g1, options: [all('Todos os tipos'), { value: this.laws, label: 'Projetos e propostas de lei' }, ...this.types().map(t => ({ value: t, label: t }))] });
    if (this.themeFixed) defs.push({ kind: 'tag', key: 'tema', label: 'Tema' });
    else defs.push({ kind: 'theme', key: 'tema', label: 'Tema', counts: this.themeCounts(), extras: this.themeExtras(), group: g1 });
    defs.push(
      { kind: 'select', key: 'month', label: 'Mês de entrada', group: g2, options: [all('Todos os meses'), ...this.months().map(m => ({ value: m, label: this.dates.transform(this.monthStart(m), 'MMMM y', '', 'pt') ?? m }))] },
      { kind: 'select', key: 'phase', label: 'Última fase', group: g2, options: [all('Todas as fases'), ...this.phases().map(p => ({ value: p, label: p }))] },
      { kind: 'select', key: 'gen', label: 'Votação na generalidade', group: g2, options: [all('Qualquer votação na generalidade'), { value: 'aprovado', label: 'Aprovado' }, { value: 'rejeitado', label: 'Rejeitado' }, { value: 'sem', label: 'Sem esta votação' }] },
      { kind: 'toggle', key: 'final', label: 'Aprovadas na votação final global', group: g2 },
      { kind: 'tag', key: 'range', label: 'Período' }
    );
    return defs;
  });
  readonly filterValues = computed((): FilterValues => {
    const n = (v: string) => v === 'all' ? '' : v;
    return {
      query: this.query(), author: n(this.author()), deputy: n(this.deputy()), type: n(this.type()), month: n(this.month()), phase: n(this.phase()), gen: n(this.gen()),
      final: this.finalOnly() ? 'on' : '', newest: this.newestFirst() ? '' : '1',
      tema: this.themeFixed ? (themeFilterLabel(this.themeF())?.label ?? '') : this.noCommittee() ? 'none' : themeToKey(this.themeF()),
      range: this.from() || this.to() ? this.range() : ''
    };
  });
  readonly filterOrder: FilterOrder = { kind: 'toggle', key: 'newest', on: 'Mais antigas primeiro', off: 'Mais recentes primeiro' };
  onFilter(c: FilterChange): void {
    const v = c.value || 'all';
    switch (c.key) {
      case 'query': this.set(this.query, c.value); break;
      case 'author': this.set(this.author, v); break;
      case 'deputy': this.set(this.deputy, v); break;
      case 'type': this.set(this.type, v); break;
      case 'month': this.set(this.month, v); break;
      case 'phase': this.set(this.phase, v); break;
      case 'gen': this.set(this.gen, v); break;
      case 'final': this.set(this.finalOnly, c.value !== ''); break;
      case 'newest': this.set(this.newestFirst, c.value === ''); break;
      case 'range': this.from.set(''); this.to.set(''); this.limit.set(PAGE); this.abrir.set(null); break;
      case 'tema': if (c.value === 'none') this.setNoCommittee(); else if (!c.value) this.clearTheme(); else this.setTheme(keyToTheme(c.value)); break;
    }
  }
  reset(): void {
    this.author.set('all'); this.deputy.set('all'); this.type.set('all'); this.themeF.set(NO_THEME_FILTER); this.noCommittee.set(false); this.phase.set('all'); this.month.set('all'); this.gen.set('all');
    this.from.set(''); this.to.set('');
    this.finalOnly.set(false); this.newestFirst.set(true); this.query.set('');
    this.limit.set(PAGE);
    this.abrir.set(null);
  }

  /** A click on the monthly bars (or a total): the list below shows those laws (that month, that result), then scrolls to it. */
  pickMonth(p: MonthPick): void {
    // The bars follow the page's theme: it stays.
    const tf = this.themeF(), none = this.noCommittee();
    this.reset();
    this.type.set(LAWS);
    if (p.month) this.month.set(p.month);
    if (p.from) this.from.set(p.from);
    if (p.to) this.to.set(p.to);
    if (p.gen !== 'all') this.gen.set(p.gen);
    this.themeF.set(tf); this.noCommittee.set(none);
    this.toList();
  }

  /** Scroll to the list and focus it (the monthly bars here, or a link from another page ending in #lista). */
  private toList(): void {
    const go = () => {
      const list = document.getElementById('lista');
      list?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      list?.focus({ preventScroll: true });
    };
    // The filters go into the URL, and the router scrolls to the top after that navigation: scroll again after it.
    const sub = this.router.events.pipe(filter((e): e is Scroll => e instanceof Scroll), take(1)).subscribe(() => setTimeout(go));
    setTimeout(() => sub.unsubscribe(), 2000);
    setTimeout(go);
  }

  more(): void {
    this.limit.update(n => n + PAGE);
  }

  /** "de 25-09-2026 a 01-10-2026", for the count line. */
  readonly range = computed(() => {
    return this.from() && this.to() ? `entradas de ${pt(this.from())} a ${pt(this.to())}` : this.from() ? `entradas desde ${pt(this.from())}` : this.to() ? `entradas até ${pt(this.to())}` : '';
  });

  monthStart(month: string): string {
    return `${month}-01`;
  }

  listTitle(month: string): string {
    return 'Iniciativas com entrada em ' + dateMonth(month);
  }
}

/** "Votação na generalidade (2026-09-18)" → "Votação na generalidade": the official phase name. */
function phaseOf(i: Initiative): string {
  return (i.status ?? '').replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, '');
}
