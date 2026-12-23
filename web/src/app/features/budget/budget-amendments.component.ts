import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { AmendmentsService } from '../../core/data/amendments.service';
import { AmendmentGroup, AmendmentRow, BudgetAmendments } from '../../core/models/amendments.models';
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

        <vp-stat-strip [cells]="[
          { n: nf(b.total.value.proposed), label: 'Propostas' },
          { n: nf(b.total.value.approved), label: 'Aprovadas' },
          { n: nf(b.total.value.partial), label: 'Aprovadas em parte' },
          { n: nf(b.total.value.rejected), label: 'Rejeitadas' }
        ]" />

        <!-- One row per proposer, as Partidos' «No Parlamento» (.rank-list): who and how it voted the Budget, its proposals as one
             split bar (the key above it), how many. Seat order, no position number: not a ranking. A row is a choice (aria-pressed): it filters the proposals below. -->
        <ul class="wk-legend">
          <li><i class="approved"></i>Aprovadas</li><li><i class="part"></i>Aprovadas em parte</li><li><i class="rejected"></i>Rejeitadas</li><li><i class="no"></i>Não votadas</li>
        </ul>
        <ol class="rank-list am-rows">
          @for (g of b.groups.value; track g.key) {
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
          <div>
            <vp-more mode="all" [shown]="0" [total]="n" [noun]="b.others ? ['proposta', 'propostas'] : ['aprovada', 'aprovadas']" [expanded]="open()" (more)="open.set(!open())" />
          </div>
          @if (open()) {
            <div class="panel" id="alteracoes-lista" tabindex="-1">
              @if (restState() === 'loading') { <p class="section-note" role="status">A carregar as propostas não aprovadas…</p> }
              @if (restState() === 'error') { <p class="section-note" role="status">As propostas não aprovadas não carregaram: a lista mostra só as aprovadas.</p> }
              <!-- The list's filters (docs/design.md §7.3): official words with their counts; on a phone, the Filtros sheet. -->
              <vp-filters [defs]="filterDefs()" [values]="filterValues()" (changed)="onFilter($event)" (cleared)="clear()">
                <p hits class="hits" role="status"><b>{{ nf(shown().length) }}</b> {{ shown().length === 1 ? 'proposta' : 'propostas' }}@if (filtered()) { de {{ nf(all().length) }} }</p>
              </vp-filters>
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
    :host ::ng-deep .panel .fx-bar { position: static; padding-top: 0; }
  `
})
export class BudgetAmendmentsComponent {
  /** The budget year /orcamento shows. */
  readonly year = input.required<number>();
  /** How each group voted that Budget in the final vote (budget.json), said on its row. */
  readonly positions = input<Record<string, 'F' | 'A' | 'C' | 'M'> | null>(null);
  private readonly doc = inject(DOCUMENT);

  /** The longest bar is the proposer with most proposals; every bar is on that one scale. */
  readonly maxProposed = computed(() => Math.max(1, ...(this.b()?.groups.value ?? []).map(g => g.counts.proposed)));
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
    this.who.set(again ? '' : key);
    this.open.set(true);
    this.reset();
    if (!again) setTimeout(() => this.doc.getElementById('alteracoes-lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  private readonly service = inject(AmendmentsService);
  private readonly file = toSignal(this.service.file$);
  readonly b = computed((): BudgetAmendments | null => this.file()?.budgets.find(x => x.year === this.year()) ?? null);

  readonly open = signal(false);
  /* The list's filters: search, official state, proposer, official theme. */
  readonly q = signal('');
  readonly state = signal('');
  readonly who = signal('');
  readonly theme = signal('');
  readonly kind = signal('');
  readonly month = signal('');
  readonly voted = signal('');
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
    if (this.themes().length) defs.push({ kind: 'select', key: 'theme', label: 'Tema (Parlamento)', group: g, options: [{ value: '', label: 'Todos os temas (Parlamento)' }, ...items(this.themes())] });
    return defs;
  });
  readonly filterValues = computed((): FilterValues => ({ q: this.q(), state: this.state(), who: this.who(), kind: this.kind(), month: this.month(), voted: this.voted(), theme: this.theme() }));
  onFilter(c: FilterChange): void {
    const s: Record<string, { set(v: string): void }> = { q: this.q, state: this.state, who: this.who, kind: this.kind, month: this.month, voted: this.voted, theme: this.theme };
    s[c.key]?.set(c.key === 'q' ? c.value.trim() : c.value);
    this.reset();
  }
  clear(): void { this.q.set(''); this.state.set(''); this.who.set(''); this.theme.set(''); this.kind.set(''); this.month.set(''); this.voted.set(''); this.reset(); }
  readonly filtered = computed(() => !!(this.q() || this.state() || this.who() || this.theme() || this.kind() || this.month() || this.voted()));

  /* ---------- the amendments not approved: their own file, loaded the first time the list opens for that year */
  private readonly rest = signal<{ file: string; rows: AmendmentRow[]; src: SourceRef } | null>(null);
  readonly restState = signal<'idle' | 'loading' | 'ok' | 'error'>('idle');
  private readonly loadRest = effect(() => {
    const file = this.b()?.others?.file;
    if (!this.open() || !file || untracked(this.rest)?.file === file) return;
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
    const q = fold(this.q()), s = this.state(), w = this.who(), t = this.theme(), k = this.kind(), mo = this.month(), v = this.voted();
    return this.all().filter(a =>
      (!s || (a.state ?? '') === s) && (!w || a.proposer === w) && (!t || (a.themes ?? []).includes(t)) &&
      (!k || a.type === k) && (!mo || (a.date ?? '').slice(0, 7) === mo) && (!v || (v === 'com') === (a.votes !== undefined)) &&
      (!q || fold(`${a.number} ${a.about ?? ''} ${a.title ?? ''}`).includes(q)));
  });
  /** Filter options in the file's own words, with how many of the list each has (docs/design.md §7.3). */
  private count(values: string[]): { value: string; count: number }[] {
    const m = new Map<string, number>();
    for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value, 'pt'));
  }
  readonly states = computed(() => this.count(this.all().map(a => a.state ?? '').filter(Boolean)));
  readonly types = computed(() => this.count(this.all().map(a => a.type ?? '').filter(Boolean)));
  readonly months = computed(() => this.count(this.all().map(a => (a.date ?? '').slice(0, 7)).filter(Boolean)).sort((a, b) => a.value.localeCompare(b.value)));
  readonly themes = computed(() => this.count(this.all().flatMap(a => a.themes ?? [])));
  /** Proposers in seat order (the table's order), only those with a row in the list. */
  readonly proposers = computed(() => {
    const n = new Map<string, number>();
    for (const a of this.all()) n.set(a.proposer, (n.get(a.proposer) ?? 0) + 1);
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
