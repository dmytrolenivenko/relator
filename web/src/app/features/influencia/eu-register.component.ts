import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { InfoComponent } from '../../core/ui/info.component';
import { EuRegistrant } from '../../core/models/influence.models';
import { pageTitle } from '../../core/site/page-title';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinHeadComponent } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/util/text';
import { RevealDirective } from '../../shared/reveal.directive';
import { LobbyNoteComponent } from './lobby-note.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { ThemePickComponent } from '../../shared/theme-pick.component';
import { ORG_TYPE_RULE, euType, orgColor, orgTypeKey } from '../../core/site/org-types';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { OpenRowDirective } from '../../shared/open-row.directive';
import { euRow } from './eu-row';
import { PAGE, counted, euPt, moneyShort, nf, phoneSignal } from './influencia.util';

/** "0.75" → "0,75". */
/** A name as it sorts: the register's own spelling, but leading punctuation (one name starts with «*») does not decide the place. */
const sortName = (n: string): string => n.replace(/^[^\p{L}\p{N}]+/u, '');
const dec = (n: number): string => n.toLocaleString('pt-PT', { maximumFractionDigits: 2 });

/**
 * Registo UE (/registo-ue): the organisations with a Portuguese head office in the EU Transparency Register, as the register
 * publishes them (tools/eu-register.mjs). The register's fixed vocabulary (categories, what it represents, areas of interest) is
 * shown in the register's Portuguese (influencia.util euPt); what each organisation writes itself stays word for word. The chart
 * is the declared costs or people by category (a distribution, not a ranking of names); a bar filters the list, and the tiles open
 * the top 10 or 50 in the list (by amount only, R16). Filters are written into the address on each change, merged with what is
 * already there (?tema= ?sub= ?abrir= survive), never from an effect. Self-declared by each organisation; the register's id is not a NIF, so nothing here links to Dinheiro.
 */
import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-eu-register',
  standalone: true,
  imports: [InfoComponent, SourceChipComponent, ListRowComponent, OpenRowDirective, RevealDirective, LobbyNoteComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, FilterSheetComponent, ThemePickComponent, SwitchComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head section="influencia" screen="registo-ue" [files]="[file()]">
        <span lede>O que as organizações com sede em Portugal declaram em Bruxelas.</span>
        <ng-container top>@if (counts(); as c) { <vp-fin-counts [items]="c" /> }</ng-container>
      </vp-fin-head>
    @if (file(); as f) {
      <!-- As "Quem mais compra e vende" on /entidades: buttons, the count and the tiles that open a set in the list, one bar per name. -->
      <section class="sec" aria-labelledby="h-top">
        <div class="section-head">
          <h2 id="h-top">Por categoria <small>último ano encerrado</small></h2>
          <vp-src [items]="totalItems()" title="Registo de Transparência da UE nesta página" />
        </div>
        <vp-switch label="Medir por" caption="Medir por" wide="chips" [options]="measureOptions" [value]="measure()" (pick)="setMeasure($any($event))" />
        <div class="wk-sum">
          <p class="wk-when"><b>{{ nf(ranked().length) }}</b> {{ measure() === 'custos' ? 'declaram custos de lobby' : 'declaram pessoas envolvidas' }}@if (concentration(); as c) { · as 10 maiores têm <b>{{ c }}%</b> {{ measure() === 'custos' ? 'dos custos' : 'das pessoas' }} }</p>
          <div class="wk-tiles">
            <button type="button" class="wk-tile" [class.on]="top() === 10" [attr.aria-pressed]="top() === 10" (click)="pickTop(10)"><b>10</b><span>com mais {{ unit() }}</span></button>
            <button type="button" class="wk-tile" [class.on]="top() === 50" [attr.aria-pressed]="top() === 50" (click)="pickTop(50)"><b>50</b><span>com mais {{ unit() }}</span></button>
          </div>
        </div>
        <ol class="hbars cat-bars" vpReveal [attr.aria-label]="measure() === 'custos' ? 'Custos declarados por categoria' : 'Pessoas declaradas por categoria'">
          @for (c of byCategory(); track c.key) {
            <li><button type="button" class="hbar" [class.on]="c.on" [attr.aria-pressed]="c.on" [style.--bar]="c.color" (click)="pickCategory(c.key)">
              <span class="hbar-label"><i class="cm-dot" [style.background]="c.color"></i><span>{{ c.label }} <small>{{ nf(c.n) }} {{ c.n === 1 ? 'organização' : 'organizações' }}</small></span></span>
              <span class="hbar-track"><i [style.width.%]="c.w"></i></span>
              <span class="hbar-n">{{ c.text }}</span>
            </button></li>
          }
        </ol>
        <ul class="wk-legend">@for (k of barKey(); track k.label) { <li><i [style.background]="k.color"></i>{{ k.label }}</li> }</ul>
        <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada barra é uma categoria do registo: a soma {{ measure() === 'custos' ? 'dos custos de representação de interesses que as suas organizações declaram no último ano encerrado (de um intervalo conta o valor mais baixo; de «até X», o próprio X)' : 'das pessoas envolvidas na representação de interesses que as suas organizações declaram' }}, e quantas declaram. Declarado pela própria organização. Clica numa barra para ver essas organizações na lista, ou num número acima para ver as que mais declaram. {{ orgTypeRule }}</vp-info></p>
      </section>

      <span id="lista" class="anchor"></span>
      <div class="filter-bar"><vp-filter-sheet>
        <label class="search"><span class="sr-only">Procurar organização ou cliente</span>
          <input type="search" autocomplete="off" [value]="query()" (input)="set(query, $any($event.target).value)" [placeholder]="phone() ? 'Procurar organização' : 'Procurar organização, sigla ou cliente — ex.: Galp, APED'">
        </label>
        <p class="group-label">A organização</p>
        <label><span class="sr-only">Categoria</span>
          <select (change)="set(category, $any($event.target).value)">
            <option value="" [selected]="!category()">Todas as categorias</option>
            @for (c of categories(); track c.value) { <option [value]="c.value" [selected]="category() === c.value">{{ c.label }} ({{ c.count }})</option> }
          </select>
        </label>
        <label><span class="sr-only">Área de interesse</span>
          <select (change)="set(interest, $any($event.target).value)">
            <option value="" [selected]="!interest()">Todas as áreas</option>
            @for (c of interests(); track c.value) { <option [value]="c.value" [selected]="interest() === c.value">{{ c.label }} ({{ c.count }})</option> }
          </select>
        </label>
        <label><span class="sr-only">Forma jurídica</span>
          <select (change)="set(form, $any($event.target).value)">
            <option value="" [selected]="!form()">Todas as formas jurídicas</option>
            @for (c of forms(); track c.value) { <option [value]="c.value" [selected]="form() === c.value">{{ c.label }} ({{ c.count }})</option> }
          </select>
        </label>
        <label><span class="sr-only">Nível de ação</span>
          <select (change)="set(level, $any($event.target).value)">
            <option value="" [selected]="!level()">Todos os níveis de ação</option>
            @for (c of levelOpts(); track c.value) { <option [value]="c.value" [selected]="level() === c.value">{{ c.label }} ({{ c.count }})</option> }
          </select>
        </label>
        <label><span class="sr-only">O que declara</span>
          <select (change)="set(declares, $any($event.target).value)">
            <option value="" [selected]="!declares()">Tudo o que declara</option>
            @for (d of declareOpts; track d.key) { <option [value]="d.key" [selected]="declares() === d.key">{{ d.label }}</option> }
          </select>
        </label>
        <label><span class="sr-only">Pessoas envolvidas</span>
          <select (change)="set(people, $any($event.target).value)">
            <option value="" [selected]="!people()">Qualquer número de pessoas</option>
            <option value="5" [selected]="people() === '5'">5 ou mais pessoas</option>
            <option value="20" [selected]="people() === '20'">20 ou mais pessoas</option>
            <option value="100" [selected]="people() === '100'">100 ou mais pessoas</option>
          </select>
        </label>
        <label><span class="sr-only">Registada desde</span>
          <select (change)="set(since, $any($event.target).value)">
            <option value="" [selected]="!since()">Em qualquer ano</option>
            @for (y of sinceYears(); track y.value) { <option [value]="y.value" [selected]="since() === y.value">{{ y.value }} ({{ y.count }})</option> }
          </select>
        </label>
        <!-- No official link from a registrant to a subject (docs/design.md §6.6): the theme control is here, switched off, with its line. -->
        <div class="theme-field"><span class="theme-label sr-only">Tema</span><vp-theme-pick [off]="true" /></div>
        <div class="fb-foot">
          @if (active() || order() !== 'nome') { <button type="button" class="reset" (click)="reset()">Limpar filtros</button> }
          @if (!top()) {
            <label><span class="sr-only">Ordenar por</span>
              <select (change)="set(order, $any($event.target).value)">
                @for (o of orders; track o.key) { <option [value]="o.key" [selected]="order() === o.key">{{ o.label }}</option> }
              </select>
            </label>
          }
        </div>
      </vp-filter-sheet>
        <p class="hits" role="status"><b>{{ nf(filtered().length) }}</b> {{ filtered().length === 1 ? 'organização' : 'organizações' }}@if (active()) { de {{ nf(f.rows.length) }} }@if (top()) { · as {{ top() }} com mais {{ unit() }} } @else if (order() !== 'nome') { · {{ orderLabel().toLowerCase() }} }
        <vp-src [items]="shownItems()" title="Organizações com estes filtros" />
        <vp-info label="Sobre esta lista">Os dados são declarados por cada organização e publicados pela Comissão Europeia. As categorias, as áreas de interesse e o que cada organização representa estão nos termos da versão portuguesa do registo; o resto (nome, forma jurídica, clientes) nas palavras de cada organização. Ficam de fora as pessoas singulares (trabalhadores por conta própria), as moradas, os telefones e os nomes das pessoas. O número do registo não é um NIF: estas organizações não se ligam às páginas de Finanças.</vp-info></p>
      </div>

      <section class="sec" aria-label="Lista">
      <vp-lobby-note>É o registo de Bruxelas. O registo português (RTRI) funciona por inteiro a partir de 1 de janeiro de 2027, com clientes, rendimentos e apoios públicos declarados.</vp-lobby-note>

      <!-- One row for every list (docs/design.md §7.3): it opens in place, one at a time, in the address (?abrir=). -->
      <div class="ltab">
        @if (listRows().length) {
          <ol class="lrows">
            @for (r of listRows(); track r.key) {
              <li [vpOpenRow]="opened() === r.key"><vp-list-row [row]="r" [open]="opened() === r.key" (toggle)="toggle(r.key)" /></li>
            }
          </ol>
        } @else { <p class="hint">Nenhuma organização com estes filtros. <button type="button" class="reset" (click)="reset()">Limpar filtros</button></p> }
      </div>
      @if (filtered().length > shownCount()) {
        <button type="button" class="more" (click)="limit.set(shownCount() + page)">Ver mais {{ nf(min(page, filtered().length - shownCount())) }}<span>faltam {{ nf(filtered().length - shownCount()) }}</span></button>
      }
      </section>

      <vp-fin-next section="influencia" screen="registo-ue">Fonte: Comissão Europeia, Registo de Transparência (ficheiro XML aberto).</vp-fin-next>
    } @else {
      <p class="hint" data-loading>A carregar…</p>
    }
    </div>
  `,
  styleUrls: ['./influencia-list.css'],
  styles: `
    .filter-bar .theme-field { flex: 0 1 260px; align-self: flex-start; }
    /* The type of organisation (core/site/org-types.ts): the bars' fill, the chip of each row, the key under the chart. */
    .wk-tile.on { border-color: var(--green); background: var(--green-soft); }
    .cat-bars { margin-top: 12px; }
    .cat-bars .hbar-label { display: flex; align-items: center; gap: 8px; }
    .cm-dot { width: 9px; height: 9px; border-radius: 2px; flex: none; }
    .cat-bars .hbar-label small { font-size: 12px; font-weight: 400; color: var(--muted); white-space: nowrap; }
    .cat-bars .hbar.on .hbar-label { color: var(--green); font-weight: 600; }
    .cat-bars .hbar-n { white-space: nowrap; }
    .cat-bars .hbar { grid-template-columns: minmax(0, 1.4fr) minmax(60px, 1fr) 6.5em; } /* a fixed last column: every row's bar starts and ends in the same place */
  `
})
export class EuRegisterComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly file = toSignal(inject(InfluenceService).eu$);
  readonly nf = nf;
  readonly dec = dec;
  readonly page = PAGE;

  private readonly params = this.route.snapshot.queryParamMap;
  readonly query = signal(this.params.get('q') ?? '');
  readonly category = signal(this.params.get('categoria') ?? '');
  readonly interest = signal(this.params.get('interesse') ?? '');
  readonly form = signal(this.params.get('forma') ?? '');
  readonly level = signal(this.params.get('nivel') ?? '');
  readonly people = signal(this.params.get('pessoas') ?? '');
  readonly since = signal(this.params.get('registo') ?? '');
  readonly sinceYears = computed(() => counted(this.rows().map(r => (r.registered ?? '').slice(0, 4)).filter(Boolean)).sort((a, b) => b.value.localeCompare(a.value)));
  readonly declares = signal(this.params.get('declara') ?? '');
  /** What an organisation says it has: costs, clients, public grants, people with a European Parliament pass (all from the register's own fields). */
  readonly declareOpts = [
    { key: 'custos', label: 'Declara custos', test: (r: EuRegistrant) => r.costs !== null },
    { key: 'clientes', label: 'Declara clientes', test: (r: EuRegistrant) => r.clients.length > 0 },
    { key: 'subvencoes', label: 'Declara subvenções', test: (r: EuRegistrant) => r.grants.length > 0 },
    { key: 'passe', label: 'Tem pessoas com acesso ao Parlamento Europeu', test: (r: EuRegistrant) => (r.ep ?? 0) > 0 }
  ];
  readonly limit = signal(PAGE);
  readonly filtersOpen = signal(false);

  private readonly rows = computed(() => this.file()?.rows ?? []);
  private readonly haystack = computed(() => new Map(this.rows().map(r =>
    [r.id, fold([r.name, r.acronym, r.id, ...r.clients.map(c => c.name), ...r.intermediaries.map(c => c.name)].filter(Boolean).join(' '))])));
  /** A select's options: the register's term as the value (the address), its Portuguese as the label, A to Z by the label. */
  private readonly labelled = (xs: string[]) => counted(xs).map(c => ({ ...c, label: euPt(c.value) })).sort((a, b) => a.label.localeCompare(b.label, 'pt'));
  readonly categories = computed(() => this.labelled(this.rows().map(r => r.category)));
  readonly interests = computed(() => this.labelled(this.rows().flatMap(r => r.interests)));
  readonly forms = computed(() => this.labelled(this.rows().map(r => r.form ?? '').filter(Boolean)));
  readonly levelOpts = computed(() => this.labelled(this.rows().flatMap(r => r.levels)));

  readonly active = computed(() => [!!this.query().trim(), !!this.category(), !!this.interest(), !!this.form(), !!this.level(), !!this.declares(), !!this.people(), !!this.since(), !!this.top()].filter(Boolean).length);
  readonly filtered = computed(() => {
    const q = fold(this.query().trim()), hay = this.haystack();
    // A tile: the N that declare most, in that order.
    const base = this.top() ? this.ranked().slice(0, this.top()) : this.sorted();
    return base.filter(r =>
      (!q || hay.get(r.id)!.includes(q)) && (!this.category() || r.category === this.category()) && (!this.interest() || r.interests.includes(this.interest()))
      && (!this.people() || (r.people ?? 0) >= +this.people()) && (!this.since() || (r.registered ?? '').slice(0, 4) === this.since()) && (!this.form() || r.form === this.form()) && (!this.level() || r.levels.includes(this.level())) && (!this.declares() || this.declareOpts.find(d => d.key === this.declares())?.test(r) !== false));
  });
  /** «Ordenar por» (?ordem=): A to Z (the file's order), or by a date of the register, newest first. Never by amount here: that is the tiles' (R16). */
  readonly orders = [{ key: 'nome', label: 'Nome (A a Z)' }, { key: 'registo', label: 'Registo mais recente' }, { key: 'atualizado', label: 'Atualizado há menos tempo' }] as const;
  readonly order = signal<'nome' | 'registo' | 'atualizado'>(this.orders.find(o => o.key === this.params.get('ordem'))?.key ?? 'nome');
  /** An organisation never updated was last touched when it registered. */
  private readonly sorted = computed(() => {
    const o = this.order();
    if (o === 'nome') return this.rows();
    const at = (r: EuRegistrant) => (o === 'registo' ? r.registered : r.updated ?? r.registered) ?? '';
    return [...this.rows()].sort((a, b) => at(b).localeCompare(at(a)) || sortName(a.name).localeCompare(sortName(b.name), 'pt'));
  });
  readonly orderLabel = computed(() => this.orders.find(o => o.key === this.order())!.label);
  /** The page of rows (eu-row.ts). */
  readonly listRows = computed(() => this.filtered().slice(0, this.shownCount()).map(euRow));

  readonly totalItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? [
      { label: 'Organizações com sede em Portugal', value: nf(f.rows.length), src: f.src },
      { label: 'Organizações em todo o registo', value: nf(f.total), src: { ...f.src, field: 'metaData.numberOfIR' } },
      { label: 'Pessoas singulares deixadas de fora', value: nf(f.individuals), src: f.src }
    ] : [];
  });
  readonly shownItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? [{ label: 'Organizações com estes filtros', value: nf(this.filtered().length), src: f.src }] : [];
  });

  readonly min = Math.min;
  readonly measures = [{ key: 'custos', label: 'Custos declarados' }, { key: 'pessoas', label: 'Pessoas envolvidas' }] as const;
  readonly measureOptions = [...this.measures];
  readonly measure = signal<'custos' | 'pessoas'>(this.params.get('medir') === 'pessoas' ? 'pessoas' : 'custos');
  /** ?top=N: only the N that declare most (a tile); ?medir=pessoas: people instead of costs. */
  readonly top = signal(Number(this.params.get('top')) || 0);
  readonly unit = computed(() => this.measure() === 'custos' ? 'custos' : 'pessoas');
  private value(r: EuRegistrant): number { return this.measure() === 'custos' ? (r.costs ? (r.costs.abs ?? r.costs.min ?? r.costs.max ?? 0) : 0) : (r.people ?? 0); }
  /** Organisations by the chosen measure, by amount only (R16): never by a rate. */
  readonly ranked = computed(() => this.rows().filter(r => this.value(r) > 0).sort((a, b) => this.value(b) - this.value(a) || sortName(a.name).localeCompare(sortName(b.name), 'pt')));
  /**
   * The chart: per category of the register, the sum of what its organisations declare (costs or people) and how many declare
   * it, the biggest sum first. A distribution, never a ranking of names (QA 30-10); the bar's colour is the type of organisation.
   */
  readonly byCategory = computed(() => {
    const by = new Map<string, { n: number; v: number }>();
    for (const r of this.ranked()) { const e = by.get(r.category) ?? { n: 0, v: 0 }; e.n++; e.v += this.value(r); by.set(r.category, e); }
    const rows = [...by].sort((a, b) => b[1].v - a[1].v || a[0].localeCompare(b[0])), max = Math.max(1, ...rows.map(([, e]) => e.v));
    return rows.map(([key, e]) => ({ key, label: euPt(key), n: e.n, w: 100 * e.v / max, on: this.category() === key, color: orgColor(euType(key)),
      text: this.measure() === 'custos' ? moneyShort({ abs: e.v }) ?? '' : `${dec(e.v)} ${e.v === 1 ? 'pessoa' : 'pessoas'}` }));
  });
  /** The types of organisation in the chart, each named once (orgTypeKey). */
  readonly barKey = computed(() => orgTypeKey(this.byCategory().map(c => euType(c.key))));
  readonly orgTypeRule = ORG_TYPE_RULE;
  readonly concentration = computed(() => {
    const all = this.ranked().reduce((s, r) => s + this.value(r), 0);
    return all ? Math.round(100 * this.ranked().slice(0, 10).reduce((s, r) => s + this.value(r), 0) / all) : null;
  });
  setMeasure(m: 'custos' | 'pessoas'): void { this.measure.set(m); this.top.set(0); this.sync(); }
  pickTop(n: number): void {
    const on = this.top() === n;
    this.query.set(''); this.top.set(on ? 0 : n); this.limit.set(Math.max(PAGE, on ? 0 : n));
    this.sync();
    if (!on) setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth' }), 60);
  }
  /** A bar shows its category in the list; the chosen one, again, lets go. */
  pickCategory(c: string): void {
    const on = this.category() === c;
    this.top.set(0); this.set(this.category, on ? '' : c);
    if (!on) setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth' }), 60);
  }

  readonly counts = computed((): FinCount[] | null => {
    const f = this.file();
    return f ? [
      { n: nf(f.rows.length), label: 'organizações com sede em Portugal', info: `De ${nf(f.total)} no registo inteiro. Ficam de fora ${nf(f.individuals)} pessoas singulares.` },
      { n: nf(f.rows.filter(r => r.costs).length), label: 'declaram custos de lobby', info: 'Organizações que declaram no registo europeu quanto gastaram em representação de interesses no último ano fechado, como valor ou como intervalo. As restantes não declararam um valor, o que não quer dizer que não gastem. Cada organização abre com o que declarou.' },
      { n: nf(f.rows.filter(r => r.clients.length).length), label: 'trabalham para clientes', info: 'Consultoras e escritórios que declaram representar os interesses de outros, com a lista desses clientes.' }
    ] : null;
  });

  /* ---------- the opened row (?abrir=<register id>): one at a time, in the address; any filter closes it */
  readonly phone = phoneSignal();
  readonly opened = signal<string | null>(this.params.get('abrir'));
  toggle(id: string): void { this.opened.set(this.opened() === id ? null : id); this.sync(true); }
  /** How many rows are drawn: the page, or up to the opened row when a link opens one beyond it (derived, never written from an effect: NG0600). */
  readonly shownCount = computed(() => {
    const id = this.opened(), at = id ? this.filtered().findIndex(r => r.id === id) : -1;
    return Math.max(this.limit(), at + 1);
  });

  set<T>(s: { set(v: T): void }, v: T): void { s.set(v); this.limit.set(PAGE); this.sync(); }
  reset(): void { this.query.set(''); this.category.set(''); this.interest.set(''); this.form.set(''); this.level.set(''); this.declares.set(''); this.people.set(''); this.since.set(''); this.top.set(0); this.order.set('nome'); this.limit.set(PAGE); this.sync(); }

  /**
   * The filters into the address, after each change by the reader (not from an effect: navigating there wrote signals during
   * change detection, NG0600). Merged, so what this page does not own (?tema= ?sub= ?abrir=) stays.
   */
  private sync(keepOpen = false): void {
    if (!keepOpen) this.opened.set(null);
    const queryParams = { abrir: this.opened(), q: this.query().trim() || null, categoria: this.category() || null, interesse: this.interest() || null, forma: this.form() || null, nivel: this.level() || null, declara: this.declares() || null, pessoas: this.people() || null, registo: this.since() || null,
      medir: this.measure() === 'pessoas' ? 'pessoas' : null, top: this.top() || null, ordem: this.order() === 'nome' ? null : this.order() };
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  private readonly title = pageTitle(
    () => 'Registo UE',
    () => 'Empresas, associações e outras organizações com sede em Portugal no Registo de Transparência da UE: interesses, pessoas envolvidas, custos e clientes declarados.'
  );

}
