import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { DatePipe } from '@angular/common';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterOrder, FilterValues, keyToTheme, themeToKey } from '../../shared/filters/filters.model';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, Scroll } from '@angular/router';
import { filter, take } from 'rxjs';
import { Vote } from '../../core/models/vote.models';
import { sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/util/text';
import { VotesService } from '../../core/data/votes.service';
import { ActivityService } from '../../core/data/activity.service';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { OpenRowDirective } from '../../shared/open-row.directive';
import { ListRow } from '../../shared/list-row/list-row';
import { voteRow } from './vote-row';
import { WeekComponent, WeekPick } from './week.component';

import { NO_THEME } from './vote-receipts';
import { dateNum as pt, nf } from '../../core/format';
import { SwitchComponent } from '../../shared/switch.component';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';
import { LIST_PAGE } from '../../core/site/list-page';
import { NO_THEME_FILTER, ThemeFilter, committeeCode, matchesCommitteeName, readThemeFilter, themeFilterLabel, themeFilterOn } from '../../core/site/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { themePickCounts } from '../../shared/theme-pick.component';
import { PlenaryComponent } from './plenary.component';
import { MoreComponent } from '../../shared/ui/more.component';

type KindFilter = 'lei' | 'recomendacao' | 'todas';

const PAGE = LIST_PAGE;

/** Result filter value: approved in the final overall vote (the home page's "Aprovados recentemente"). */
const FINAL_APPROVED = 'final-aprovado';

/** "Votações": every first-reading plenary vote, filterable, no game. */
@Component({
  selector: 'vp-votes',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, StatStripComponent, DatePipe, SourceChipComponent, CheckedTagComponent, ListRowComponent, OpenRowDirective, WeekComponent, SwitchComponent, ParliamentTabsComponent, FiltersComponent, PlenaryComponent],
  templateUrl: './votes.component.html',
  styleUrl: './votes.component.css'
})
export class VotesComponent {
  private readonly votes = inject(VotesService);
  readonly file = toSignal(this.votes.file$);
  /** For "Deputado": who signed each vote's initiative (activity.json, the same file as /iniciativas). */
  private readonly activity = toSignal(inject(ActivityService).file$);
  readonly checkedFiles = computed(() => this.deputy() !== 'all' ? [this.file(), this.activity()] : [this.file()]);

  /** Every type by default, everywhere (a plain /votacoes, a theme, a link from another page): the lede's count is the list's. */
  readonly kind = signal<KindFilter>('todas');
  /** The theme filter (docs/design.md §6.6), and "no committee named", the one option of this list's own. */
  readonly themeF = signal<ThemeFilter>(NO_THEME_FILTER);
  readonly noCommittee = signal(false);
  /** Inside a theme page (/tema/:key/votacoes) the theme is fixed by the path: no theme control, and the ✕ leaves the theme. */
  themeFixed = false;
  clearTheme(): void { if (this.themeFixed) leaveTheme(this.router, this.route, 'votacoes'); else this.setTheme(NO_THEME_FILTER); }
  readonly month = signal<string>('all');     // 'YYYY-MM' or 'all'
  readonly result = signal<string>('all');
  readonly author = signal<string>('all');
  /** A deputy who signed the initiative (IniAutorDeputados id), as the /iniciativas "Deputado" filter. */
  readonly deputy = signal<string>('all');
  /** "How did party X vote": a group code and its position (F, A, C or 'other' = no single position). */
  readonly party = signal<string>('all');
  readonly position = signal<string>('all');
  /** Pair: another group, and whether the two voted the same way ('mesmo') or not ('diferente'). */
  readonly other = signal<string>('all');
  readonly sense = signal<string>('all');
  readonly hideUnanimous = signal(false);
  readonly newestFirst = signal(true);
  readonly query = signal('');
  /** A date range (?desde=&ate=, from "Esta semana no Parlamento"): no control of its own, cleared by Limpar filtros. */
  readonly from = signal('');
  readonly to = signal('');
  readonly limit = signal(PAGE);
  /** The opened row (?abrir=<vote id>): one at a time, in the address; a change of filters closes it. */
  readonly abrir = signal<string | null>(null);
  private readonly rows = new Map<string, ListRow>();
  /** A vote's row, made once (the same object on every pass, so the row does not redraw). */
  row(v: Vote): ListRow { let r = this.rows.get(v.id); if (!r) this.rows.set(v.id, r = voteRow(v)); return r; }
  toggle(id: string): void { this.abrir.set(this.abrir() === id ? null : id); }
  /** A theme is chosen: the plenary folds (motions, elections) have no committee and step aside. */
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));


  /** "Votou", "Comparar com" and "Sentido" depend on "Partido" (and "Sentido" on "Comparar com"): a stale value never stays. */
  private readonly dependents = effect(() => {
    const p = this.party(), o = this.other();
    untracked(() => {
      if (p === 'all') { this.position.set('all'); this.other.set('all'); this.sense.set('all'); }
      else if (o === p || o === 'all') { if (o === p) this.other.set('all'); this.sense.set('all'); }
    });
  }, { allowSignalWrites: true });

  /** A month or an author that the chosen type does not have is dropped (the select would go blank and show nothing). */
  private readonly offered = effect(() => {
    const months = this.months(), authors = this.authors(), deputies = this.deputies(), signersIn = !!this.activity();
    if (!this.file()) return;
    untracked(() => {
      if (this.month() !== 'all' && !months.includes(this.month())) this.month.set('all');
      if (this.author() !== 'all' && !authors.includes(this.author())) this.author.set('all');
      // Only once the signers are in: a deputy with no vote of this type (or a file without signers) is dropped.
      if (signersIn && this.deputy() !== 'all' && !deputies.some(d => d.id === this.deputy())) this.deputy.set('all');
    });
  }, { allowSignalWrites: true });

  private readonly byKind = computed(() =>
    (this.file()?.votes ?? []).filter(v => this.kind() === 'todas' || v.kind === this.kind()));

  readonly months = computed(() =>
    [...new Set(this.byKind().map(v => (v.dates.generalidade ?? '').slice(0, 7)).filter(Boolean))].sort().reverse());

  readonly authors = computed(() =>
    [...new Set(this.byKind().flatMap(v => v.authors.kind === 'deputados' ? [] : v.authors.names))].sort((a, b) => a.localeCompare(b, 'pt')));
  /** "Autor" split as on /iniciativas: the parliamentary groups (official order), then the other authors. */
  readonly authorGroups = computed(() => (this.file()?.parties ?? []).filter(p => this.authors().includes(p)));
  readonly otherAuthors = computed(() => this.authors().filter(a => !this.file()?.parties.includes(a)));

  private signersOf(v: Vote): string[] {
    return this.activity()?.initiatives[v.iniId]?.authors.signers ?? [];
  }
  /** "Deputado": every deputy who signed an initiative voted here (this type), A to Z, with how many votes. Empty = hidden. */
  readonly deputies = computed(() => {
    const names = this.activity()?.deputyNames;
    if (!names) return [];
    const n = new Map<string, number>();
    for (const v of this.byKind()) for (const id of this.signersOf(v)) n.set(id, (n.get(id) ?? 0) + 1);
    return [...n].filter(([id]) => names[id]).map(([id, count]) => ({ id, name: names[id], count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  });

  /** Votes per theme and sub-theme for the chosen type, and "no committee named" ('none'). */
  readonly themeCounts = computed(() => {
    const counts = themePickCounts(this.byKind().map(v => committeeCode(v.theme.name)));
    counts.set('none', this.byKind().filter(v => !v.theme.id).length);
    return counts;
  });
  readonly themeExtras = computed(() => [{ key: 'none', label: this.noTheme }]);
  setTheme(f: ThemeFilter): void { this.noCommittee.set(false); this.set(this.themeF, f); }
  setNoCommittee(): void { this.themeF.set(NO_THEME_FILTER); this.set(this.noCommittee, true); }

  readonly filtered = computed(() => {
    const q = fold(this.query().trim());
    const rows = this.byKind().filter(v =>
      (this.noCommittee() ? !v.theme.id : matchesCommitteeName(v.theme.name, this.themeF())) &&
      (this.month() === 'all' || (v.dates.generalidade ?? '').startsWith(this.month())) &&
      (!this.from() || (v.dates.generalidade ?? '') >= this.from()) && (!this.to() || (v.dates.generalidade ?? '') <= this.to()) &&
      (this.result() === 'all' || (this.result() === FINAL_APPROVED ? v.finalResult?.value === 'Aprovado' : v.result.value === this.result())) &&
      (this.author() === 'all' || v.authors.names.includes(this.author())) &&
      (this.deputy() === 'all' || this.signersOf(v).includes(this.deputy())) &&
      this.matchesPosition(v) && this.matchesPair(v) &&
      (!this.hideUnanimous() || !v.unanimous) &&
      (!q || fold(v.title.value).includes(q) || fold(v.number).includes(q)));
    return this.newestFirst() ? rows : [...rows].reverse();
  });

  /** Party filter on: the votes behind the party page's "Como vota" counts, same rule (not marked unanimous, counted once, a line with positions). */
  readonly positionOn = computed(() => this.party() !== 'all' && this.position() !== 'all');

  private matchesPosition(v: Vote): boolean {
    if (!this.positionOn()) return true;
    if (v.unanimous || v.duplicateOf || !v.vote.positions) return false;
    const x = v.vote.positions[this.party()];
    const single = x === 'F' || x === 'A' || x === 'C';
    return this.position() === 'other' ? !single : x === this.position();
  }

  /** Pair filter on: the votes behind the party page's "Com quem vota" percentage, same rule (both with a single position). */
  readonly pairOn = computed(() => this.party() !== 'all' && this.other() !== 'all' && this.other() !== this.party() && this.sense() !== 'all');

  private matchesPair(v: Vote): boolean {
    if (!this.pairOn()) return true;
    if (v.unanimous || v.duplicateOf || !v.vote.positions) return false;
    const a = v.vote.positions[this.party()], b = v.vote.positions[this.other()];
    const single = (x: unknown) => x === 'F' || x === 'A' || x === 'C';
    if (!single(a) || !single(b)) return false;
    return this.sense() === 'mesmo' ? a === b : a !== b;
  }

  readonly positionOptions = [
    { key: 'F', label: 'A favor' }, { key: 'A', label: 'Abstenção' }, { key: 'C', label: 'Contra' }, { key: 'other', label: 'Sem posição única' }
  ];

  /** Rows vs initiatives: an initiative voted more than once at first reading has a row per vote. */
  readonly initiativesShown = computed(() => new Set(this.filtered().map(v => v.iniId)).size);

  /** Visible rows grouped by month of the vote, in the current order. */
  readonly groups = computed(() => {
    const out: { month: string; total: number; votes: Vote[] }[] = [];
    const totals = new Map<string, number>();
    for (const v of this.filtered()) {
      const m = (v.dates.generalidade ?? '').slice(0, 7);
      totals.set(m, (totals.get(m) ?? 0) + 1);
    }
    for (const v of this.filtered().slice(0, this.limit())) {
      const m = (v.dates.generalidade ?? '').slice(0, 7);
      if (out.at(-1)?.month !== m) out.push({ month: m, total: totals.get(m) ?? 0, votes: [] });
      out.at(-1)!.votes.push(v);
    }
    return out;
  });

  /** The key numbers under the tabs: the votes and the legislature they belong to. */
  readonly stripCells = computed((): StatCell[] => {
    const f = this.file();
    if (!f) return [];
    return [
      { n: nf(f.votes.length), label: 'votações na generalidade',
        info: 'Cada linha é uma votação oficial no plenário, registada na fase «Votação na generalidade» de um projeto ou proposta de lei, ou de um projeto de resolução.' },
      { n: f.legislature, label: 'legislatura', text: true }
    ];
  });

  readonly totalItems = computed(() => {
    const f = this.file();
    if (!f) return [];
    const laws = f.votes.filter(v => v.kind === 'lei').length;
    const key = sourceKey(f.sources, 'ar-iniciativas');
    return [
      { label: 'Votações na generalidade', value: String(f.votes.length), src: { source: key, field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[]', rule: 'Uma linha por cada votação registada na fase "Votação na generalidade" de projetos de lei, propostas de lei e projetos de resolução, na legislatura atual. Projetos de resolução votados só na fase "Votação Deliberação" não estão incluídos. Uma votação registada em mais de uma iniciativa aparece em cada uma delas.' } },
      { label: 'Projetos e propostas de lei', value: String(laws), src: { source: key, field: 'IniDescTipo', rule: 'IniDescTipo = "Projeto de Lei" ou "Proposta de Lei".' } },
      { label: 'Projetos de resolução', value: String(f.votes.length - laws), src: { source: key, field: 'IniDescTipo', rule: 'IniDescTipo = "Projeto de Resolução".' } }
    ];
  });

  /** "de 19-09-2026 a 25-09-2026", for the count line. */
  readonly range = computed(() => {
    return this.from() && this.to() ? (this.from() === this.to() ? `a ${pt(this.from())}` : `de ${pt(this.from())} a ${pt(this.to())}`) : this.from() ? `desde ${pt(this.from())}` : this.to() ? `até ${pt(this.to())}` : '';
  });

  readonly noTheme = NO_THEME;
  readonly finalApproved = FINAL_APPROVED;

  /** The type tabs, with how many votes each holds. */
  readonly kindOptions = [
    { key: 'todas', label: 'Todas' },
    { key: 'lei', label: 'Projetos e propostas de lei' },
    { key: 'recomendacao', label: 'Projetos de resolução' }
  ];

  /**
   * Filters ↔ URL, as /iniciativas: ?tipo=…&tema=…&mes=…&resultado=…&autor=…&partido=…&posicao=…&com=…&sentido=…
   * &unanimes=nao&ordem=antigas&q=…&desde=…&ate=…, so Back, a reload or a copied link shows the same list.
   * No tipo = every type, the default everywhere (so the lede's count is the list's). A value that is not an option of its
   * filter is ignored.
   */
  private readonly route = inject(ActivatedRoute);
  constructor() {
    const route = this.route;
    // A link ending in #lista (the bars on /partidos): once the list is in, go to it, as a click on the bars here does.
    this.votes.file$.pipe(take(1), takeUntilDestroyed()).subscribe(() => { if (route.snapshot.fragment === 'lista') this.toList(); });
    this.votes.file$.pipe(take(1), takeUntilDestroyed()).subscribe(f => {
      const p = route.snapshot.queryParamMap, get = (k: string) => p.get(k);
      // A real date only (2026-13-45 is ignored).
      const day = (x: string | null): x is string => !!x && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
      const res = get('resultado');
      if (res === FINAL_APPROVED || res === 'Aprovado' || res === 'Rejeitado') this.result.set(res);
      const partido = get('partido'), posicao = get('posicao'), com = get('com'), sentido = get('sentido'), autor = get('autor');
      if (partido && f.parties.includes(partido)) {
        this.party.set(partido);
        if (this.positionOptions.some(o => o.key === posicao)) this.position.set(posicao!);
        if (com && com !== partido && f.parties.includes(com)) {
          this.other.set(com);
          if (sentido === 'mesmo' || sentido === 'diferente') this.sense.set(sentido);
        }
      }
      if (autor && f.votes.some(v => v.authors.names.includes(autor))) { this.author.set(autor); }
      const deputado = get('deputado');
      if (deputado && /^\d+$/.test(deputado)) { this.deputy.set(deputado); }
      const desde = get('desde'), ate = get('ate');
      if (day(desde)) { this.from.set(desde); }
      if (day(ate)) { this.to.set(ate); }
      const q = get('q');
      if (q) { this.query.set(q); }
      // /tema/social/votacoes or ?tema=social&sub=saude; an old ?tema=<committee id> is read as the sub-theme of that committee.
      const tema = get('tema'), rt = themeFromRoute(route);
      this.themeFixed = rt.fixed;
      if (tema === 'none' && !rt.fixed) { this.noCommittee.set(true); }
      else {
        const tf = rt.fixed || !tema ? rt.filter : readThemeFilter(f.themes.find(t => t.id === tema)?.name ?? tema, get('sub'));
        if (themeFilterOn(tf)) { this.themeF.set(tf); }
      }
      const mes = get('mes');
      if (mes && /^\d{4}-\d{2}$/.test(mes)) this.month.set(mes);
      if (get('unanimes') === 'nao') this.hideUnanimous.set(true);
      if (get('ordem') === 'antigas') this.newestFirst.set(false);
      const tipo = get('tipo');
      this.kind.set(tipo === 'lei' || tipo === 'recomendacao' ? tipo : 'todas');
      // An opened row from the address: its page of the list is shown.
      const abrir = get('abrir');
      if (abrir) {
        this.abrir.set(abrir);
        const at = this.filtered().findIndex(v => v.id === abrir);
        if (at >= this.limit()) this.limit.set(at + 1);
      }
      this.ready.set(true);
    });
  }

  private readonly router = inject(Router);
  private readonly ready = signal(false);
  private readonly writeUrl = effect(() => {
    if (!this.ready()) return;
    const v = (s: string) => (s === 'all' ? null : s);
    const rest = {
      ...(this.noCommittee() ? { tema: 'none', sub: null } : themeQuery(this.themeF(), this.themeFixed)), mes: v(this.month()), resultado: v(this.result()), autor: v(this.author()), deputado: v(this.deputy()),
      partido: v(this.party()), posicao: v(this.position()), com: v(this.other()), sentido: v(this.sense()),
      unanimes: this.hideUnanimous() ? 'nao' : null, ordem: this.newestFirst() ? null : 'antigas',
      q: this.query().trim() || null, desde: this.from() || null, ate: this.to() || null, abrir: this.abrir()
    };
    const queryParams = { tipo: this.kind() === 'todas' ? null : this.kind(), ...rest };
    // Outside the effect: navigating closes the receipt panel, a signal write effects may not do.
    queueMicrotask(() => this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true }));
  });

  /** A click on the weekly bars: the list below shows that week, with the bar's type and result, then scrolls to it; the theme stays. */
  pickWeek(p: WeekPick): void {
    const tf = this.themeF(), none = this.noCommittee();
    this.reset();
    this.kind.set(p.kind ?? 'todas');
    this.from.set(p.from);
    this.to.set(p.to);
    if (p.result !== 'all') this.result.set(p.result);
    this.themeF.set(tf); this.noCommittee.set(none);
    this.toList();
  }

  /** Scroll to the list and focus it (the weekly bars here, or a link from another page ending in #lista). */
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

  set<T>(sig: { set(v: T): void }, value: T): void {
    sig.set(value);
    this.limit.set(PAGE);
    this.abrir.set(null);
  }

  /** The filters of the list (vp-filters): same order as /iniciativas, who and what first, then the vote itself, then the parties. The page keeps the state, the bar draws it. */
  private readonly dates = new DatePipe('en-US');
  readonly filterDefs = computed((): FilterDef[] => {
    const f = this.file();
    if (!f) return [];
    const all = (label: string) => ({ value: '', label });
    const parties = f.parties.map(p => ({ value: p, label: p }));
    const g1 = 'A iniciativa', g2 = 'A votação', g3 = 'Os partidos';
    const defs: FilterDef[] = [
      { kind: 'search', key: 'query', label: 'Procurar no título', placeholder: 'Procurar no título — ex.: habitação, IRS, 20/XVII', placeholderPhone: 'Procurar no título' },
      { kind: 'select', key: 'author', label: 'Autor', group: g1, options: [all('Todos os autores'),
        ...this.authorGroups().map(a => ({ value: a, label: a, group: 'Grupos parlamentares' })), ...this.otherAuthors().map(a => ({ value: a, label: a, group: 'Outros autores' }))] }
    ];
    if (this.deputies().length) defs.push({ kind: 'select', key: 'deputy', label: 'Deputado', group: g1, options: [all('Todos os deputados'), ...this.deputies().map(d => ({ value: d.id, label: d.name, count: d.count }))] });
    if (this.themeFixed) defs.push({ kind: 'tag', key: 'tema', label: 'Tema' });
    else defs.push({ kind: 'theme', key: 'tema', label: 'Tema', counts: this.themeCounts(), extras: this.themeExtras(), group: g1 });
    defs.push(
      { kind: 'select', key: 'month', label: 'Mês da votação', primary: true, group: g2, options: [all('Todos os meses'), ...this.months().map(m => ({ value: m, label: this.dates.transform(this.monthStart(m), 'MMMM y', '', 'pt') ?? m }))] },
      { kind: 'select', key: 'result', label: 'Resultado', primary: true, group: g2, options: [all('Todos os resultados'), { value: 'Aprovado', label: 'Aprovado' }, { value: 'Rejeitado', label: 'Rejeitado' }, { value: this.finalApproved, label: 'Aprovado na votação final global' }] },
      { kind: 'select', key: 'party', label: 'Partido', group: g3, options: [all('Todos os partidos'), ...parties] },
      { kind: 'select', key: 'position', label: 'Votou', group: g3, off: this.party() === 'all', options: [all('Qualquer posição'), ...this.positionOptions.map(o => ({ value: o.key, label: o.label }))] },
      { kind: 'select', key: 'other', label: 'Comparar com', group: g3, off: this.party() === 'all', options: [all('Nenhum'), ...parties.filter(p => p.value !== this.party())] },
      { kind: 'select', key: 'sense', label: 'Sentido', group: g3, off: this.party() === 'all' || this.other() === 'all', options: [all('Qualquer'), { value: 'mesmo', label: 'Mesmo sentido' }, { value: 'diferente', label: 'Sentido diferente' }] },
      { kind: 'toggle', key: 'unan', label: 'Esconder unânimes', group: g3 },
      { kind: 'select', key: 'kind', label: 'Tipo', group: g1, options: [all('Todos os tipos'), ...this.kindOptions.slice(1).map(o => ({ value: o.key, label: o.label }))] },
      { kind: 'tag', key: 'range', label: 'Período' }
    );
    return defs;
  });
  readonly filterValues = computed((): FilterValues => {
    const n = (v: string) => v === 'all' ? '' : v;
    return {
      query: this.query(), author: n(this.author()), deputy: n(this.deputy()), month: n(this.month()), result: n(this.result()), party: n(this.party()), position: n(this.position()),
      other: n(this.other()), sense: n(this.sense()), unan: this.hideUnanimous() ? 'on' : '', newest: this.newestFirst() ? '' : '1',
      tema: this.themeFixed ? (themeFilterLabel(this.themeF())?.label ?? '') : this.noCommittee() ? 'none' : themeToKey(this.themeF()),
      kind: this.kind() === 'todas' ? '' : this.kind(), range: this.from() || this.to() ? this.range() : ''
    };
  });
  readonly filterOrder: FilterOrder = { kind: 'toggle', key: 'newest', on: 'Mais antigas primeiro', off: 'Mais recentes primeiro' };
  onFilter(c: FilterChange): void {
    const v = c.value || 'all';
    switch (c.key) {
      case 'query': this.set(this.query, c.value); break;
      case 'author': this.set(this.author, v); break;
      case 'deputy': this.set(this.deputy, v); break;
      case 'month': this.set(this.month, v); break;
      case 'result': this.set(this.result, v); break;
      case 'party': this.set(this.party, v); break;
      case 'position': this.set(this.position, v); break;
      case 'other': this.set(this.other, v); break;
      case 'sense': this.set(this.sense, v); break;
      case 'unan': this.set(this.hideUnanimous, c.value !== ''); break;
      case 'newest': this.set(this.newestFirst, c.value === ''); break;
      case 'kind': this.set(this.kind, c.value || 'todas'); break;
      case 'range': this.from.set(''); this.to.set(''); this.limit.set(PAGE); this.abrir.set(null); break;
      case 'tema': if (c.value === 'none') this.setNoCommittee(); else if (!c.value) this.clearTheme(); else this.setTheme(keyToTheme(c.value)); break;
    }
  }
  reset(): void {
    this.kind.set('todas'); this.themeF.set(NO_THEME_FILTER); this.noCommittee.set(false); this.month.set('all'); this.result.set('all');
    this.author.set('all'); this.deputy.set('all'); this.party.set('all'); this.position.set('all'); this.other.set('all'); this.sense.set('all'); this.hideUnanimous.set(false); this.newestFirst.set(true); this.query.set('');
    this.from.set(''); this.to.set('');
    this.limit.set(PAGE);
    this.abrir.set(null);
  }

  more(): void {
    this.limit.update(n => n + PAGE);
  }

  monthStart(month: string): string {
    return `${month}-01`;
  }
}
