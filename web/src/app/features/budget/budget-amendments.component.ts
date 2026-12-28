import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { AmendmentsService } from '../../core/data/amendments.service';
import { AmendmentCounts, AmendmentGroup, AmendmentRow, BudgetAmendments } from '../../core/models/amendments.models';
import { ActivatedRoute, Router } from '@angular/router';
import { NO_THEME_FILTER, THEME_FILTER_OFF, committeeCode, matchesCommittee, themeFilterLabel, themeFilterOn } from '../../core/site/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { keyToTheme, themeToKey } from '../../shared/filters/filters.model';
import { SourceRef } from '../../core/models/party.models';
import { InfoComponent } from '../../core/ui/info.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/site/party-colors';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterValues } from '../../shared/filters/filters.model';
import { nf } from '../../core/format';
import { LIST_PAGE } from '../../core/site/list-page';
import { RowListComponent } from '../../shared/list-row/row-list.component';
import { ListRow } from '../../shared/list-row/list-row';
import { amendmentRow } from './amendment-row';
import { MoreComponent } from '../../shared/ui/more.component';
import { StatStripComponent } from '../../shared/ui/stat-strip.component';

/** For the search: no case, no accents. */
const fold = (s: string | null | undefined) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type Counts = Required<AmendmentCounts>;
/** Official states per bucket: the pipeline's own lists (tools/lib/amendments.mjs STATES), word for word; keep the two in step. */
const STATES: Record<'approved' | 'partial' | 'rejected' | 'notVoted' | 'pending', readonly string[]> = {
  approved: ['Aprovado(a) em Comissão', 'Aprovado(a) por Unanimidade em Comissão', 'Aprovado(a) em Plenário', 'Aprovado(a) por Unanimidade em Plenário'],
  partial: ['Aprovado(a) Parcialmente em Comissão', 'Aprovado(a) Parcialmente em Plenário'],
  rejected: ['Rejeitado(a) em Comissão', 'Rejeitado(a) em Plenário'],
  notVoted: ['Retirado(a)', 'Não Admitida', 'Prejudicado(a)'],
  pending: ['Entrada (via IPA)', 'Admitida', 'Aguarda Voto em Comissão']
};
/** An amendment's bucket: no state yet is pending (a budget still being voted); a state the lists do not have is «other». */
function bucketOf(state: string | null | undefined): keyof Omit<Counts, 'proposed'> {
  if (!state) return 'pending';
  for (const [k, xs] of Object.entries(STATES)) if (xs.includes(state)) return k as keyof typeof STATES;
  return 'other';
}

/**
 * D1.1, a section of /orcamento: the State Budget amendments each group proposed and what happened to them (counts,
 * docs/produto.md §2 rule 5's exception), then every amendment one by one: approved, rejected or never voted, each with who
 * proposed it, its official type and state, and each group's vote, so a reader can see who voted a proposal down. Seat order,
 * never a ranking. No euros: Parliament's file has no amount field, so each amendment links to its official PDF instead.
 * The approved ones come with the page's file; the others (~2 000 a year) are loaded when the list opens. Files built before
 * 1 Nov 2026 have only the approved ones, and before 30 Oct 2026 no votes or themes: the list then shows what it always showed.
 */
@Component({
  selector: 'vp-budget-amendments',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, StatStripComponent, RowListComponent, SourceChipComponent, InfoComponent, FiltersComponent],
  template: `
    @if (b(); as b) {
      <section aria-labelledby="alteracoes">
        <vp-section-head id="alteracoes" title="O que o Parlamento mudou" note="propostas de alteração ao Orçamento de {{ b.year }}" [src]="items(b)" [srcTitle]="'Propostas de alteração ao Orçamento de ' + b.year" />
        <p class="section-note"><vp-info label="Sobre as propostas">Cada proposta conta uma vez, pelo estado que o Parlamento lhe dá. Uma proposta conjunta conta na linha conjunta.
            O ficheiro do Parlamento não indica o valor em euros de cada proposta: está no texto de cada uma, no PDF oficial.
            @if (hasVotes(b)) { Cada proposta abre-se para mostrar o voto de cada partido, votação a votação, como o Parlamento os publica: uma proposta votada por partes tem uma votação por parte. Uma proposta que nunca foi votada mostra o estado oficial, que diz porquê. }
            {{ colorRule }}</vp-info></p>

        @let v = view()!;
        @if (themeOn()) { <p class="section-note" role="status">@if (v.loading) { A contar as propostas de {{ themeLabel() }}… } @else { Só as propostas votadas nas comissões de {{ themeLabel() }}. }</p> }
        <vp-stat-strip [cells]="[
          { n: nf(v.total.proposed), label: 'Propostas' },
          { n: nf(v.total.approved), label: 'Aprovadas' },
          { n: nf(v.total.partial), label: 'Aprovadas em parte' },
          { n: nf(v.total.rejected), label: 'Rejeitadas' }
        ]" />

        <!-- One row per proposer, as Partidos' «No Parlamento» (.rank-list): who and how it voted the Budget, its proposals as one
             split bar (the key above it), how many. Seat order, no position number: not a ranking. A row is a choice (aria-pressed): it filters the proposals below. -->
        <ul class="wk-legend">
          <li><i class="approved"></i>Aprovadas</li><li><i class="part"></i>Aprovadas em parte</li><li><i class="rejected"></i>Rejeitadas</li><li><i class="no"></i>Não votadas</li>
        </ul>
        <ol class="rank-list am-rows">
          @for (g of v.groups; track g.key) {
            <li>
              <button type="button" class="rank-row" [class.on]="open() && who() === g.key" [attr.aria-pressed]="open() && who() === g.key" [attr.aria-label]="'Ver as ' + nf(g.counts.proposed) + ' propostas de ' + label(g)" (click)="pick(g.key)">
                <span class="rank-who">
                  <span class="rank-name who">
                    @if (g.kind === 'deputies') { <span class="dep">Deputados do</span> }
                    @for (p of g.parties; track p) { <span class="ptag" [title]="name(p)"><i [style.background]="color(p)"></i>{{ p }}</span> }
                  </span>
                  <span class="rank-meta">@if (voteWord(g); as v) { <b [class]="'vw ' + v.key">{{ v.word }}</b> · }<b class="ok">{{ nf(g.counts.approved + g.counts.partial) }}</b> {{ g.counts.approved + g.counts.partial === 1 ? 'aprovada' : 'aprovadas' }}@if (g.counts.partial) { ({{ nf(g.counts.partial) }} em parte) } · {{ nf(g.counts.rejected) }} {{ g.counts.rejected === 1 ? 'rejeitada' : 'rejeitadas' }}</span>
                </span>
                <span class="bar-track" aria-hidden="true">
                  <span class="segs" [style.width.%]="100 * g.counts.proposed / maxProposed()">
                    @if (g.counts.approved) { <i class="approved" [style.flex-grow]="g.counts.approved"></i> }
                    @if (g.counts.partial) { <i class="part" [style.flex-grow]="g.counts.partial"></i> }
                    @if (g.counts.rejected) { <i class="rejected" [style.flex-grow]="g.counts.rejected"></i> }
                    @if (unvoted(g.counts)) { <i class="no" [style.flex-grow]="unvoted(g.counts)"></i> }
                  </span>
                </span>
                <span class="rank-value">{{ nf(g.counts.proposed) }}<small> propostas</small></span>
              </button>
            </li>
          }
        </ol>

        @if (listCount(b); as n) {
          <!-- The list's filters (docs/design.md §6.5), always in sight; any filter opens the list. On a phone, the Filtros sheet. -->
          <vp-filters [defs]="filterDefs()" [values]="filterValues()" (changed)="onFilter($event)" (cleared)="clear()">
            <p hits class="hits" role="status">@if (open()) { <b>{{ nf(shown().length) }}</b> {{ shown().length === 1 ? 'proposta' : 'propostas' }}@if (filtered()) { de {{ nf(all().length) }} } } @else { <b>{{ nf(themeOn() ? v.total.proposed : n) }}</b> {{ b.others ? 'propostas' : 'aprovadas' }}, uma a uma, com o PDF oficial e o voto de cada partido }</p>
          </vp-filters>
          <div>
            <vp-more mode="all" [shown]="0" [total]="themeOn() ? v.total.proposed : n" [noun]="b.others ? ['proposta', 'propostas'] : ['aprovada', 'aprovadas']" [expanded]="open()" (more)="setOpen(!open())" />
          </div>
          @if (open()) {
            <div class="panel" id="alteracoes-lista" tabindex="-1">
              @if (restState() === 'loading') { <p class="section-note" role="status">A carregar as propostas não aprovadas…</p> }
              @if (restState() === 'error') { <p class="section-note" role="status">As propostas não aprovadas não carregaram: a lista mostra só as aprovadas.</p> }
              <vp-row-list [rows]="rows()" [parties]="partyOrder()" label="Propostas de alteração" />
              @if (!shown().length) { <p class="section-note">Nenhuma proposta com estes filtros.</p> }
              @if (shown().length > limit()) {
                <vp-more [shown]="limit()" [total]="shown().length" [step]="PAGE" (more)="limit.set(limit() + PAGE)" />
              }
            </div>
          }
        }
      </section>
    }
  `,
  styles: `
    section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap); align-content: start; min-width: 0; }
    /* The proposers (.rank-list, styles.css) as buttons: no position and no logo column, so who · bar · how many. */
    .am-rows .rank-row { width: 100%; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.5fr) 7.5em; grid-template-areas: "who bar value";
      border-width: 0 0 1px; background: none; font: inherit; text-align: left; cursor: pointer; }
    .am-rows .rank-row:hover .rank-name > .ptag, .am-rows .rank-row.on .rank-name > .ptag { box-shadow: var(--hover-ring); }
    /* The chosen rule (docs/design.md §3): the proposer whose proposals are listed. */
    .am-rows .rank-row.on { background: var(--green-soft); border-color: var(--green); box-shadow: inset 0 0 0 1px var(--green); }
    .am-rows .rank-value { font-size: 18px; }
    .am-rows .rank-meta b { font-weight: 600; }
    .am-rows .rank-meta b.ok, .vw.F { color: var(--pos-f); }
    .vw.C { color: var(--pos-c); }
    .vw.A, .vw.M { color: var(--ink); }
    /* The bar's parts, in the legend's colours (styles.css: .wk-legend .approved / .rejected / .no). */
    .segs .approved { background: var(--pos-f); }
    .segs .rejected { background: var(--pos-c); }
    .segs .no { background: var(--rest); }
    /* «Em parte»: the approved green, lighter. */
    .wk-legend .part, .segs .part { background: color-mix(in srgb, var(--pos-f) 45%, var(--surface)); }
    @media (max-width: 560px) {
      .am-rows .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; }
    }
    .who { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    .dep { font-size: 13px; font-weight: 400; color: var(--muted); }
    /* The list sits on the page as every list does (Iniciativas): no card around it, PC and phone alike. */
    .panel { display: grid; gap: 12px; min-width: 0; padding: 0; border: 0; background: none; }
    /* The list's filters sit inside the opened fold: not sticky (the fold is short-lived), on the panel's white. */
    :host ::ng-deep .fx-bar { position: static; padding-top: 0; }
  `
})
export class BudgetAmendmentsComponent {
  /** The budget year /orcamento shows. */
  readonly year = input.required<number>();
  /** How each group voted that Budget in the final vote (budget.json), said on its row. */
  readonly positions = input<Record<string, 'F' | 'A' | 'C' | 'M'> | null>(null);
  private readonly doc = inject(DOCUMENT);

  /** The longest bar is the proposer with most proposals; every bar is on that one scale. */
  readonly maxProposed = computed(() => Math.max(1, ...(this.view()?.groups ?? []).map(g => g.counts.proposed)));
  /** A row's vote on the Budget, in words: one word when its groups voted alike; none for deputies signing in their own name. */
  voteWord(g: AmendmentGroup): { key: string; word: string } | null {
    const pos = this.positions();
    if (!pos || g.kind === 'deputies') return null;
    const ks = [...new Set(g.parties.map(p => pos[p]))];
    if (ks.length !== 1 || !ks[0]) return null;
    const many = g.parties.length > 1;
    const word = { F: many ? 'Votaram a favor' : 'Votou a favor', A: many ? 'Abstiveram-se' : 'Absteve-se', C: many ? 'Votaram contra' : 'Votou contra', M: 'Votou em mais de uma coluna' }[ks[0]];
    return { key: ks[0], word };
  }
  /** A proposer's row: its proposals in the list below (the list opens filtered to it); the same row again lets the filter go. */
  pick(key: string): void {
    const again = this.open() && this.who() === key;
    this.go({ pquem: again ? null : key, propostas: '1' });
    this.reset();
    if (!again) setTimeout(() => this.doc.getElementById('alteracoes-lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  private readonly service = inject(AmendmentsService);
  private readonly file = toSignal(this.service.file$);
  readonly b = computed((): BudgetAmendments | null => this.file()?.budgets.find(x => x.year === this.year()) ?? null);

  /*
   * Every filter of the list is in the address (docs/design.md §6.5 «every filter that changes what a page shows is in its address»),
   * under its own keys so they never clash with the areas' (?q, ?gasto): ?propostas=1 opens the list, ?pq ?pestado ?pquem ?ptipo
   * ?pmes ?pvoto narrow it. The theme is the site's own (?tema/&sub, or /tema/:key/orcamento), the same one the areas read.
   */
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly qp = toSignal(this.route.queryParamMap);
  private readonly pm = toSignal(this.route.paramMap);
  private param(k: string): string { return this.qp()?.get(k) ?? ''; }
  readonly open = computed(() => this.param('propostas') === '1');
  readonly q = computed(() => this.param('pq'));
  readonly state = computed(() => this.param('pestado'));
  readonly who = computed(() => this.param('pquem'));
  readonly kind = computed(() => this.param('ptipo'));
  readonly month = computed(() => this.param('pmes'));
  readonly voted = computed(() => this.param('pvoto'));
  private readonly KEYS: Record<string, string> = { q: 'pq', state: 'pestado', who: 'pquem', kind: 'ptipo', month: 'pmes', voted: 'pvoto' };
  private go(q: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true, preserveFragment: true });
  }
  setOpen(on: boolean): void { this.go({ propostas: on ? '1' : null }); }

  /* The site's theme (docs/design.md §6.6, «only the theme»): an amendment belongs to a theme through the committee that voted it. */
  private readonly rt = computed(() => { this.qp(); this.pm(); return themeFromRoute(this.route); });
  readonly themeF = computed(() => this.rt().filter);
  readonly themeFixed = computed(() => this.rt().fixed);
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));
  readonly themeLabel = computed(() => themeFilterLabel(this.themeF())?.label ?? '');
  /** The file names the committee without «Comissão de/da» («Saúde», «Reforma do Estado e Poder Local»). */
  private inTheme(a: AmendmentRow): boolean {
    if (!this.themeOn()) return true;
    return (a.themes ?? []).some(t => matchesCommittee(committeeCode(t) ?? committeeCode('Comissão de ' + t) ?? committeeCode('Comissão da ' + t), this.themeF()));
  }
  monthName(m: string): string { const [y, mm] = m.split('-'); return ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][+mm - 1] + ' ' + y; }
  /** The proposals shown: PAGE at first, PAGE more at a time. */
  readonly PAGE = LIST_PAGE;
  readonly limit = signal(LIST_PAGE);
  readonly Math = Math;
  reset(): void { this.limit.set(this.PAGE); }
  /** The filters of the list (vp-filters): official words with their counts; the page keeps the state, the bar draws it. */
  readonly filterDefs = computed((): FilterDef[] => {
    const g = 'A proposta', items = (xs: { value: string; count: number }[], label = (v: string) => v) => xs.map(o => ({ value: o.value, label: label(o.value), count: o.count }));
    const defs: FilterDef[] = [
      { kind: 'search', key: 'q', label: 'Procurar proposta', placeholder: 'Procurar número ou título' },
      { kind: 'select', key: 'state', label: 'Resultado', primary: true, group: g, options: [{ value: '', label: 'Todos os resultados' }, ...items(this.states())] },
      { kind: 'select', key: 'who', label: 'Quem propôs', primary: true, group: g, options: [{ value: '', label: 'Todos os proponentes' }, ...this.proposers().map(o => ({ value: o.value, label: o.label, count: o.count }))] }
    ];
    if (this.types().length) defs.push({ kind: 'select', key: 'kind', label: 'Tipo de proposta', group: g, options: [{ value: '', label: 'Todos os tipos' }, ...items(this.types())] });
    if (this.months().length) defs.push({ kind: 'select', key: 'month', label: 'Mês da proposta', group: g, options: [{ value: '', label: 'Todos os meses' }, ...items(this.months(), v => this.monthName(v))] });
    defs.push({ kind: 'select', key: 'voted', label: 'Votação', group: g, options: [{ value: '', label: 'Com ou sem votos por partido' }, { value: 'com', label: 'Com votos por partido' }, { value: 'sem', label: 'Sem votos por partido' }] });
    // The site's one theme control, the same value as the areas above (it changes both).
    if (this.themeFixed()) defs.push({ kind: 'tag', key: 'tema', label: 'Tema' });
    else if (this.hasThemes()) defs.push({ kind: 'theme', key: 'tema', label: 'Tema', group: g });
    else defs.push({ kind: 'theme', key: 'tema', label: 'Tema', group: g, off: true, offText: THEME_FILTER_OFF });
    return defs;
  });
  readonly filterValues = computed((): FilterValues => ({ q: this.q(), state: this.state(), who: this.who(), kind: this.kind(), month: this.month(), voted: this.voted(),
    tema: this.themeFixed() ? this.themeLabel() : themeToKey(this.themeF()) }));
  onFilter(c: FilterChange): void {
    if (c.key === 'tema') {
      if (this.themeFixed() && !c.value) leaveTheme(this.router, this.route, 'orcamento');
      else this.go({ ...themeQuery(keyToTheme(c.value), this.themeFixed()), propostas: '1' });
    } else if (this.KEYS[c.key]) this.go({ [this.KEYS[c.key]]: (c.key === 'q' ? c.value.trim() : c.value) || null, propostas: '1' });
    this.reset();
  }
  clear(): void {
    this.go({ pq: null, pestado: null, pquem: null, ptipo: null, pmes: null, pvoto: null, ...(this.themeOn() && !this.themeFixed() ? themeQuery(NO_THEME_FILTER, false) : {}) });
    this.reset();
  }
  readonly filtered = computed(() => !!(this.q() || this.state() || this.who() || this.themeOn() || this.kind() || this.month() || this.voted()));
  /** Files built before 30 Oct 2026 have no committee on their rows: the theme cannot be read, so the control is off. */
  readonly hasThemes = computed(() => (this.b()?.approved.value ?? []).some(a => a.themes?.length));

  /* ---------- the amendments not approved: their own file, loaded the first time the list opens for that year */
  private readonly rest = signal<{ file: string; rows: AmendmentRow[]; src: SourceRef } | null>(null);
  readonly restState = signal<'idle' | 'loading' | 'ok' | 'error'>('idle');
  private readonly loadRest = effect(() => {
    const file = this.b()?.others?.file;
    // Under a theme the counts above are recounted from every row, so the rest is needed at once, not only when the list opens.
    if (!(this.open() || this.themeOn()) || !file || untracked(this.rest)?.file === file) return;
    untracked(() => this.restState.set('loading'));
    this.service.others(file).subscribe(f => {
      if (f?.others?.value && this.b()?.others?.file === file) { this.rest.set({ file, rows: f.others.value, src: f.others.src }); this.restState.set('ok'); }
      else if (this.b()?.others?.file === file) this.restState.set('error');
    });
  });
  /** The year's rows, if loaded for this year. */
  private readonly restRows = computed(() => { const r = this.rest(), f = this.b()?.others?.file; return r && r.file === f ? r : null; });

  /** Every amendment the list can show: the approved ones, and the others once loaded; in the file's order (proposers in seat order, then number). */
  readonly all = computed((): AmendmentRow[] => {
    const b = this.b();
    if (!b) return [];
    const rows = [...b.approved.value, ...(this.restRows()?.rows ?? [])];
    const at = new Map(b.groups.value.map((g, i) => [g.key, i]));
    const num = (id: string) => Number(id) || 0;
    return rows.sort((x, y) => (at.get(x.proposer) ?? 999) - (at.get(y.proposer) ?? 999) || num(x.id) - num(y.id) || x.id.localeCompare(y.id));
  });
  readonly shown = computed((): AmendmentRow[] => {
    const q = fold(this.q()), s = this.state(), w = this.who(), k = this.kind(), mo = this.month(), v = this.voted();
    return this.inThemeRows().filter(a =>
      (!s || (a.state ?? '') === s) && (!w || a.proposer === w) &&
      (!k || a.type === k) && (!mo || (a.date ?? '').slice(0, 7) === mo) && (!v || (v === 'com') === (a.votes !== undefined)) &&
      (!q || fold(`${a.number} ${a.about ?? ''} ${a.title ?? ''}`).includes(q)));
  });
  /** Filter options in the file's own words, with how many of the list each has (docs/design.md §7.3). */
  private count(values: string[]): { value: string; count: number }[] {
    const m = new Map<string, number>();
    for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value, 'pt'));
  }
  readonly states = computed(() => this.count(this.inThemeRows().map(a => a.state ?? '').filter(Boolean)));
  readonly types = computed(() => this.count(this.inThemeRows().map(a => a.type ?? '').filter(Boolean)));
  readonly months = computed(() => this.count(this.inThemeRows().map(a => (a.date ?? '').slice(0, 7)).filter(Boolean)).sort((a, b) => a.value.localeCompare(b.value)));
  /** Every row of the theme (all of them with no theme on). */
  readonly inThemeRows = computed(() => this.themeOn() ? this.all().filter(a => this.inTheme(a)) : this.all());

  /**
   * The proposers' rows and the totals. With no theme, the file's own counts. Under a theme they are recounted from the theme's rows,
   * each state in its bucket by the pipeline's own word lists (tools/lib/amendments.mjs STATES); a proposer with none in the theme is left out.
   */
  readonly view = computed((): { groups: AmendmentGroup[]; total: Counts; loading: boolean } | null => {
    const b = this.b();
    if (!b) return null;
    if (!this.themeOn()) return { groups: b.groups.value, total: { other: 0, ...b.total.value }, loading: false };
    const loading = !!b.others && !this.restRows();
    const rows = this.inThemeRows(), zero = (): Counts => ({ proposed: 0, approved: 0, partial: 0, rejected: 0, notVoted: 0, pending: 0, other: 0 });
    const by = new Map<string, Counts>(), total = zero();
    for (const a of rows) {
      const c = by.get(a.proposer) ?? zero(), k = bucketOf(a.state);
      for (const x of [c, total]) { x.proposed++; x[k]++; }
      by.set(a.proposer, c);
    }
    return { groups: b.groups.value.filter(g => by.has(g.key)).map(g => ({ ...g, counts: by.get(g.key)! })), total, loading };
  });
  /** Proposers in seat order (the table's order), only those with a row in the list. */
  readonly proposers = computed(() => {
    const n = new Map<string, number>();
    for (const a of this.inThemeRows()) n.set(a.proposer, (n.get(a.proposer) ?? 0) + 1);
    return (this.b()?.groups.value ?? []).filter(g => n.has(g.key)).map(g => ({ value: g.key, label: this.label(g), count: n.get(g.key)! }));
  });

  /** The rows of the shared list (vp-row-list, docs/design.md §7.3), one per amendment shown, built by amendmentRow as every list builds its own. */
  readonly rows = computed((): ListRow[] => {
    return this.shown().slice(0, this.limit()).map(a => amendmentRow(a, this.labelOf(a.proposer)));
  });
  /** The groups in seat order (the proposers' order in the file), then any other group a vote names: the order of every vote drawn in the list. */
  readonly partyOrder = computed((): string[] => {
    const out = new Set<string>();
    for (const g of this.b()?.groups.value ?? []) if (g.kind !== 'deputies') g.parties.forEach(p => out.add(p));
    for (const a of this.all()) for (const v of a.votes ?? []) for (const p of v.positions) if (p.code && !p.name) out.add(p.code);
    return [...out];
  });
  hasVotes(b: BudgetAmendments): boolean { return b.approved.value.some(a => a.votes?.length) || !!b.others; }
  /** How many the list holds: the approved ones, plus the others when the file points to them. */
  listCount(b: BudgetAmendments): number { return b.approved.value.length + (b.others?.count ?? 0); }

  readonly nf = nf;
  readonly color = partyColor;
  readonly colorRule = PARTY_COLOR_RULE;
  name(code: string): string { return this.file()?.names[code] ?? code; }
  label(g: AmendmentGroup): string { return g.kind === 'deputies' ? `Deputados do ${g.parties[0]}` : g.key; }
  labelOf(key: string): string { const g = this.b()?.groups.value.find(x => x.key === key); return g ? this.label(g) : key; }
  /** Everything with no vote: still to vote, withdrawn / not admitted, or a state the rules do not list yet. Rows add up to Propostas. */
  unvoted(c: { notVoted: number; pending: number; other?: number }): number { return c.notVoted + c.pending + (c.other ?? 0); }
  hasDeputies(b: BudgetAmendments): boolean { return b.groups.value.some(g => g.kind === 'deputies'); }

  items(b: BudgetAmendments): ReceiptItem[] {
    const t = b.total.value, rest = this.restRows();
    return [
      { label: `Propostas de alteração, ${b.year}`, value: `${nf(t.proposed)} propostas: ${nf(t.approved)} aprovadas, ${nf(t.partial)} em parte, ${nf(t.rejected)} rejeitadas, ${nf(this.unvoted(t))} não votadas`, src: b.total.src },
      { label: `Por proponente, ${b.year}`, value: b.groups.value.map(g => `${this.label(g)}: ${nf(g.counts.proposed)} (${nf(g.counts.approved)} aprovadas, ${nf(g.counts.partial)} em parte)`).join('; '), src: b.groups.src },
      { label: `Propostas aprovadas, ${b.year}`, value: `${nf(b.approved.value.length)} propostas, cada uma com o seu PDF oficial`, src: b.approved.src },
      ...(rest ? [{ label: `Propostas não aprovadas, ${b.year}`, value: `${nf(rest.rows.length)} propostas (rejeitadas, não votadas ou por votar), cada uma com o seu PDF oficial e os votos publicados`, src: rest.src }] : [])
    ];
  }
}
