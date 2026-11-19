import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DerivedService } from '../../core/data/derived.service';
import { Municipio } from '../../core/models/derived.models';
import { noIndex } from '../../core/site/page-title';
import { InfoComponent } from '../../core/ui/info.component';
import { AnalyticsService } from '../../core/site/analytics.service';
import { downloadCsv } from '../../core/util/csv';
import { fold } from '../../core/util/text';
import { eurM, nf } from '../barometro/barometro.util';
import { eurS } from '../financas/fin-format';
import { CONTRATOS_TABS, FinHeadComponent } from '../financas/fin-head.component';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { BarItem, BarsComponent } from '../../shared/viz/bars.component';
import { SwitchComponent } from '../../shared/switch.component';
import { MunicipioInlineComponent } from './municipio-inline.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { LIST_PAGE } from '../../core/site/list-page';
import { ThemePickComponent } from '../../shared/theme-pick.component';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';

/** "Município de Faro", "Câmara Municipal da Calheta" → "Faro", "Calheta": the place, which is what a reader looks for. */
/** Rows per screenful. */
const PAGE = LIST_PAGE;
const place = (name: string): string => name.replace(/^(município|câmara municipal)\s+(de|da|do|das|dos)\s+/i, '');

/**
 * Contratos › Municípios: every município with its contracts and euros as a bar (by amount, contracts or name; never by a rate).
 * The same parts as the other lists: the Finanças head with its key numbers, one chart, the filter bar, rows that open in place
 * (?abrir= the NIF; /municipio/:nif redirects here). Its file only exists when the build ran with the SIOE flag (D-1).
 */
@Component({
  selector: 'vp-municipios',
  standalone: true,
  imports: [RouterLink, OrowComponent, OrowNameComponent, InfoComponent, BarsComponent, SwitchComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, MunicipioInlineComponent, FilterSheetComponent, ThemePickComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head screen="contratos" [tabs]="tabs" active="municipios" [files]="[file()]">
        <ng-container top>
          <vp-fin-counts [items]="plain()" />
        </ng-container>
      </vp-fin-head>

      @if (file(); as f) {
        <!-- As "Os mais ativos" on /deputados: a tab per number, the count and the tiles that open a set in the list, one bar per município. -->
        <section class="sec" aria-labelledby="h-ends">
          <div class="section-head"><h2 id="h-ends">Cada município <small>2025 e 2026, só a câmara</small><vp-info label="Como ler este gráfico">Cada barra é uma câmara municipal: os contratos que assinou em 2025 e no que já vai de 2026 (o ficheiro dos municípios junta os dois anos, por isso este separador não é só 2025 como os outros). Por valor e por número de contratos: não é uma classificação de qualidade, e sem a população um concelho grande contrata sempre mais. Clica numa barra para abrir o município na lista, ou num número acima para ver esses municípios.</vp-info></h2></div>
          <vp-switch label="Medir por" [options]="metrics" [value]="metric()" (pick)="setMetric($any($event))" />
          <div class="wk-sum">
            <p class="wk-when"><b>{{ nf(bars().length) }}</b> municípios · {{ metricNote() }}</p>
            <div class="wk-tiles">
              @for (t of tiles(); track t.label) {
                <button type="button" class="wk-tile" (click)="pickSubset(t)"><b [class.zero]="!t.nifs.length">{{ nf(t.nifs.length) }}</b><span>{{ t.label }}</span></button>
              }
            </div>
          </div>
          <vp-bars [items]="bars()" [key]="metric()" [selected]="opened()" label="Municípios" hi="mais" lo="menos" (pick)="pickBar($event)" />
        </section>

        <section class="sec" aria-label="Lista dos municípios">
          <span id="lista" class="anchor"></span>
          <!-- The same bar on every Finanças list: search, order, Limpar; pinned while the list scrolls. -->
          <div class="filter-bar"><vp-filter-sheet>
            <label class="search"><span class="sr-only">Procurar um município</span>
              <input type="search" placeholder="Procurar um município" autocomplete="off" [value]="query()" (input)="setQuery($any($event.target).value)">
            </label>
            <p class="group-label">O município</p>
            <label><span class="sr-only">Tamanho</span>
              <select (change)="size.set($any($event.target).value)">
                @for (o of sizes; track o.key) { <option [value]="o.key" [selected]="o.key === size()">{{ o.label }}</option> }
              </select>
            </label>
            <label><span class="sr-only">Valor dos contratos</span>
              <select (change)="band.set($any($event.target).value)">
                @for (o of bands; track o.key) { <option [value]="o.key" [selected]="o.key === band()">{{ o.label }}</option> }
              </select>
            </label>
            <label><span class="sr-only">Onde gasta mais</span>
              <select (change)="cat.set($any($event.target).value)">
                <option value="" [selected]="!cat()">Todas as categorias</option>
                @for (c of cats(); track c.key) { <option [value]="c.key" [selected]="c.key === cat()">{{ c.label }}</option> }
              </select>
            </label>
            @if (hasPrr()) {
              <label><span class="sr-only">Fundos PRR</span>
                <select (change)="prr.set($any($event.target).value)">
                  <option value="" [selected]="!prr()">Com ou sem fundos PRR</option>
                  <option value="com" [selected]="prr() === 'com'">Com beneficiários do PRR na sede</option>
                  <option value="sem" [selected]="prr() === 'sem'">Sem beneficiários do PRR na sede</option>
                </select>
              </label>
            }
            <!-- The site's theme filter, switched off: a câmara's contracts have no subject in the official files (docs/design.md §6.6). -->
            <div class="theme-field"><span class="sr-only">Tema</span><vp-theme-pick [off]="true" /></div>
            <div class="fb-foot">
              @if (filtered()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
              <label><span class="sr-only">Ordenar por</span>
                <select (change)="order.set($any($event.target).value)">
                  @for (o of orders; track o.key) { <option [value]="o.key" [selected]="o.key === order()">{{ o.label }}</option> }
                </select>
              </label>
            </div>
          </vp-filter-sheet>
            <p class="hits" role="status"><b>{{ nf(shown().length) }}</b> {{ shown().length === 1 ? 'município' : 'municípios' }}@if (filtered()) { de {{ nf(rows().length) }} }@if (subset(); as sub) { · {{ sub.label }} }@if (shown().length) { · <button type="button" class="link" (click)="csv()">Folha de cálculo (CSV)</button> }
            <vp-info label="Sobre esta lista">Os contratos que cada município celebrou em 2025 e 2026 no Portal BASE. A barra mede a ordem escolhida e cada linha abre o município.</vp-info></p>
          </div>
          <ol class="orows muns">
            @for (r of visible(); track r.m.nif) {
              <li vp-orow [open]="opened() === r.m.nif" [key]="r.m.nif" [label]="r.m.name" (toggle)="toggle(r.m.nif)">
                <div class="mrow">
                  <span class="rank-pos">{{ order() === 'nome' ? '' : r.pos }}</span>
                  <span class="rank-who"><vp-orow-name [link]="['/entidade', r.m.nif]">{{ r.m.name }}</vp-orow-name><span class="rank-meta">{{ nf(r.m.contracts) }} contratos@if (r.m.directShare.value != null && !r.m.few) { · {{ round(r.m.directShare.value!) }}% dos contratos sem concurso }</span></span>
                  <span class="vs-bar" aria-hidden="true"><i class="fill" data-grow="x" [style.width.%]="r.pct"></i></span>
                  <span class="rank-value">{{ order() === 'contratos' ? nf(r.m.contracts) : eur(r.m.euros) }}</span>
                </div>
                @if (opened() === r.m.nif) { <vp-municipio-inline orow-open [nif]="r.m.nif" /> }
              </li>
            }
            @empty { <li><p class="hint">Nenhum município com estes filtros.</p></li> }
          </ol>
          @if (shown().length > visible().length) {
            <button type="button" class="more" (click)="count.set(count() + PAGE)">Ver mais {{ nf(min(PAGE, shown().length - count())) }}<span>{{ shown().length - count() === 1 ? 'falta' : 'faltam' }} {{ nf(shown().length - count()) }}</span></button>
          }
        </section>

        <vp-fin-next screen="contratos">Fontes: Portal BASE (contratos do próprio município, pelo NIF).</vp-fin-next>
      } @else if (file() === null) {
        <p class="hint">Esta lista ainda não está disponível.</p>
      } @else {
        <p class="loading" data-loading>A carregar…</p>
      }
    </div>
  `,
  styleUrl: '../financas/rows.phone.css',
  styles: `
    :host { display: block; }
    .filter-bar .theme-field { flex: 0 1 260px; min-width: 0; }
    .mrow { display: grid; grid-template-columns: 2.2em minmax(0, 1.4fr) minmax(0, 1.4fr) 6.5em; grid-template-areas: "pos who bar value"; gap: 4px 14px; align-items: center; padding: 11px 6px; font-size: 15px; }
    .mrow > .vs-bar { grid-area: bar; }
    .mrow .rank-who { display: block; }
    .mrow .rank-meta { display: block; margin-top: 1px; }
    .mrow .rank-value { font-size: 17px; font-variant-numeric: normal; }
    @media (max-width: 560px) {
      .mrow { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; padding: 12px 0; }
      .mrow .rank-pos { display: none; }
      .mrow > .vs-bar { height: 6px; }
    }
    @media (max-width: 560px) {
      /* 308 bars are a smear on a phone; the tiles above and the list below say the same. */
      vp-bars { display: none; }
      .wk-tiles { flex-direction: row; }
      .wk-tiles > .wk-tile { flex: 1 1 0; }
    }
  `
})
export class MunicipiosComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  /** undefined while loading, null when the file is missing (it only exists behind the SIOE flag). */
  readonly file = toSignal(inject(DerivedService).municipios$);
  readonly nf = nf;
  readonly eur = eurS;
  readonly eur2 = eurM;
  readonly round = Math.round;
  readonly tabs = CONTRATOS_TABS;

  private readonly robots = noIndex(() => !this.file());

  /** ?abrir= the NIF of the opened município. */
  readonly opened = toSignal(this.route.queryParamMap.pipe(map(p => p.get('abrir'))), { initialValue: null });
  readonly orders: { key: 'nome' | 'valor' | 'contratos'; label: string }[] = [{ key: 'nome', label: 'Nome' }, { key: 'valor', label: 'Valor' }, { key: 'contratos', label: 'Contratos' }];
  readonly order = signal<'nome' | 'valor' | 'contratos'>('valor');
  /** More filters, all on numbers the file already holds (never a rate: a named câmara is not ranked by one). */
  readonly sizes = [{ key: '', label: 'Todos os tamanhos' }, { key: '100', label: '100 ou mais contratos' }, { key: '500', label: '500 ou mais contratos' }, { key: '1000', label: '1 000 ou mais contratos' }];
  readonly bands = [{ key: '', label: 'Todos os valores' }, { key: 'a', label: 'Até 1 M€', min: 0, max: 1e6 }, { key: 'b', label: '1 a 5 M€', min: 1e6, max: 5e6 }, { key: 'c', label: '5 a 20 M€', min: 5e6, max: 20e6 }, { key: 'd', label: '20 M€ ou mais', min: 20e6, max: Infinity }];
  readonly size = signal('');
  readonly band = signal('');
  readonly cat = signal('');
  readonly prr = signal('');
  /** The category each câmara spends most on, once each. */
  readonly cats = computed(() => {
    const m = new Map<string, string>();
    for (const x of this.file()?.municipios ?? []) { const t = x.topCategories[0]; if (t) m.set(t.division, t.name); }
    return [...m].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, 'pt'));
  });
  readonly hasPrr = computed(() => (this.file()?.municipios ?? []).some(m => m.prr));
  /** The search, in the address (?q=, as Entidades): read on every change (Back, a pasted link), not once. */
  readonly query = toSignal(this.route.queryParamMap.pipe(map(p => p.get('q') ?? '')), { initialValue: this.route.snapshot.queryParamMap.get('q') ?? '' });
  setQuery(v: string): void { void this.router.navigate([], { queryParams: { q: v.trim() ? v : null }, queryParamsHandling: 'merge', replaceUrl: true }); }
  private readonly analytics = inject(AnalyticsService);
  /** Every município as filtered (not only the rows shown), with the filters and the sources in the file's header. */
  csv(): void {
    const f = this.file();
    if (!f) return;
    downloadCsv({
      screen: 'Contratos · Municípios', url: this.router.url, sources: f.sources,
      filters: [this.query().trim() && `Pesquisa: ${this.query().trim()}`, this.subset() && `Conjunto: ${this.subset()!.label}`, this.size() && `Tamanho: ${this.sizes.find(o => o.key === this.size())!.label}`, this.band() && `Valor: ${this.bands.find(o => o.key === this.band())!.label}`, this.cat() && `Categoria: ${this.cats().find(c => c.key === this.cat())?.label}`, this.prr() && `PRR: ${this.prr() === 'com' ? 'com' : 'sem'} beneficiários na sede`, `Ordem: ${this.orders.find(o => o.key === this.order())!.label.toLowerCase()}`].filter((x): x is string => !!x),
      head: ['Município', 'NIF', 'Contratos', 'Valor (€)'],
      rows: this.shown().map(r => [r.m.name, r.m.nif, r.m.contracts, r.m.euros])
    });
    this.analytics.event('download', { path: '/contratos' });
  }
  readonly rows = computed(() => [...(this.file()?.municipios ?? [])].sort((a, b) => fold(place(a.name)).localeCompare(fold(place(b.name)), 'pt')));

  readonly total = computed(() => (this.file()?.municipios ?? []).reduce((t, m) => t + m.euros, 0));
  readonly median = computed(() => { const p = this.file()?.distribution['directShare']?.p50; return p == null ? '—' : Math.round(p) + '%'; });
  readonly topShare = computed(() => {
    const all = [...(this.file()?.municipios ?? [])].sort((a, b) => b.euros - a.euros), total = this.total();
    return total > 0 ? Math.round(100 * all.slice(0, 10).reduce((t, m) => t + m.euros, 0) / total) + '%' : '—';
  });
  /** The key numbers, as Deputados has them: how many municípios and their money in contracts. */
  readonly plain = computed((): FinCount[] => {
    const f = this.file();
    if (!f?.municipios.length) return [];
    return [
      { n: nf(f.municipios.length), label: 'Municípios', info: 'Só os contratos da própria câmara, pelo NIF: sem empresas municipais nem freguesias.' },
      { n: eurS(this.total()), label: 'Contratos das câmaras, 2025 e 2026', info: 'Os contratos da própria câmara em 2025 e no que já vai de 2026, pelo preço ao assinar (não o que já foi pago). Os outros separadores contam só 2025: este ficheiro junta os dois anos.' }
    ];
  });
  /** The chart's tabs: one number each, never a score. */
  /** Measured by amount or count only: a named câmara is never ranked by a rate (rule 27); its rate is in its opened row, beside the median. */
  readonly metrics = [{ key: 'valor', label: 'Valor' }, { key: 'contratos', label: 'Contratos' }];
  readonly metric = signal<'valor' | 'contratos' | 'direto'>('valor');
  setMetric(k: 'valor' | 'contratos' | 'direto'): void { this.metric.set(k); this.subset.set(null); }
  private val(m: Municipio): number | null {
    const k = this.metric();
    return k === 'valor' ? m.euros : k === 'contratos' ? m.contracts : m.few || m.directShare?.value == null ? null : m.directShare.value;
  }
  private text(v: number): string { const k = this.metric(); return k === 'valor' ? eurS(v) : k === 'contratos' ? nf(v) + ' contratos' : Math.round(v) + '% dos contratos sem concurso'; }
  /** Every município the number can be read for, the highest first. */
  private readonly ranked = computed(() => (this.file()?.municipios ?? []).map(m => ({ m, v: this.val(m) })).filter((r): r is { m: Municipio; v: number } => r.v !== null).sort((a, b) => b.v - a.v || (a.m.nif < b.m.nif ? -1 : 1)));
  readonly bars = computed((): BarItem[] => this.ranked().map(r => ({ key: r.m.nif, label: place(r.m.name), value: r.v, text: this.text(r.v), sub: this.metric() === 'contratos' ? eurS(r.m.euros) : nf(r.m.contracts) + ' contratos' })));
  readonly metricNote = computed(() => {
    const f = this.file(), k = this.metric(), med = f?.distribution['directShare']?.p50;
    return k === 'direto' ? (med == null ? 'parte dos contratos sem concurso' : 'parte dos contratos sem concurso; mediana ' + Math.round(med) + '%') : k === 'valor' ? 'valor dos contratos' : 'número de contratos';
  });
  /** The sets the summary line opens in the list. */
  readonly tiles = computed((): { label: string; nifs: string[] }[] => {
    const r = this.ranked(), k = this.metric(), med = this.file()?.distribution['directShare']?.p50;
    const unit = k === 'valor' ? 'valor' : k === 'contratos' ? 'contratos' : 'sem concurso';
    const out = [{ label: 'com mais ' + unit, nifs: r.slice(0, 10).map(x => x.m.nif) }];
    if (k === 'direto' && med != null) out.push({ label: 'acima da mediana', nifs: r.filter(x => x.v > med).map(x => x.m.nif) });
    else out.push({ label: 'com menos ' + unit, nifs: r.slice(-10).map(x => x.m.nif) });
    return out;
  });
  /** A set picked from a tile: no control of its own, cleared by Limpar filtros. */
  readonly subset = signal<{ label: string; nifs: string[] } | null>(null);
  readonly filtered = computed(() => !!(this.query().trim() || this.subset() || this.order() !== 'valor' || this.size() || this.band() || this.cat() || this.prr()));
  pickSubset(t: { label: string; nifs: string[] }): void {
    this.setQuery('');
    this.subset.set({ label: 'os ' + t.nifs.length + ' ' + t.label, nifs: t.nifs });
    setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  clear(): void { if (this.query()) this.setQuery(''); this.subset.set(null); this.order.set('valor'); this.size.set(''); this.band.set(''); this.cat.set(''); this.prr.set(''); }
  toggle(nif: string): void {
    void this.router.navigate([], { queryParams: { abrir: this.opened() === nif ? null : nif }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  /** A bar: the município opens in the list below (its row scrolls itself into view), the filters that would hide it let go. */
  pickBar(nif: string): void {
    const willOpen = this.opened() !== nif;
    if (willOpen) this.clear();
    this.toggle(nif);
    if (willOpen) setTimeout(() => document.querySelector(`[aria-controls="orow-${nif}"]`)?.closest(".orow")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }

  /** Filtered by name, in the chosen order (by name: the place, A to Z; by amount or contracts: never a rate), each with its bar against the biggest shown. */
  readonly shown = computed(() => {
    const q = fold(this.query().trim()), o = this.order();
    const sub = this.subset();
    const minN = +this.size() || 0, b = this.bands.find(x => x.key === this.band() && x.key), cat = this.cat(), prr = this.prr();
    const list = this.rows().filter(m => (!q || fold(m.name).includes(q)) && (!sub || sub.nifs.includes(m.nif))
      && m.contracts >= minN && (!b || (m.euros >= b.min! && m.euros < b.max!)) && (!cat || m.topCategories[0]?.division === cat)
      && (!prr || (prr === 'com') === !!m.prr));
    if (o !== 'nome') list.sort((a, b) => (o === 'valor' ? b.euros - a.euros : b.contracts - a.contracts) || (a.nif < b.nif ? -1 : 1));
    const key = (m: (typeof list)[number]): number => o === 'contratos' ? m.contracts : m.euros;
    const max = Math.max(1, ...list.map(key));
    return list.map((m, i) => ({ m, pct: 100 * key(m) / max, pos: i + 1 }));
  });
  /** The site's list size at a time (5 on a phone, 10 on a PC); a município opened further down is always shown. New filters start again there. */
  readonly PAGE = PAGE;
  readonly min = Math.min;
  readonly count = signal(PAGE);
  private readonly restart = effect(() => { this.query(); this.order(); this.subset(); this.size(); this.band(); this.cat(); this.prr(); untracked(() => this.count.set(PAGE)); });
  readonly visible = computed(() => {
    const all = this.shown(), head = all.slice(0, this.count()), open = this.opened();
    const extra = open && !head.some(r => r.m.nif === open) ? all.find(r => r.m.nif === open) : undefined;
    return extra ? [...head, extra] : head;
  });
}
