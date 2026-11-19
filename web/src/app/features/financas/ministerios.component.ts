import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DerivedService } from '../../core/data/derived.service';
import { Government, Ministry, TutelasFile } from '../../core/models/derived.models';
import { pageTitle } from '../../core/site/page-title';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { sourceKey } from '../../core/provenance/provenance.service';
import { fold } from '../../core/util/text';
import { AnalyticsService } from '../../core/site/analytics.service';
import { downloadCsv } from '../../core/util/csv';
import { nf } from '../barometro/barometro.util';
import { ContractsFlowComponent } from './contracts-flow.component';
import { CONTRATOS_TABS, FinHeadComponent } from './fin-head.component';
import { InfoComponent } from '../../core/ui/info.component';
import { FinCount, FinCountsComponent } from './fin-counts.component';
import { FinNextComponent } from './fin-next.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { base, baseEuros, eurS } from './fin-format';
import { LIST_PAGE } from '../../core/site/list-page';
import { NO_THEME_FILTER, THEME_SUBS, ThemeFilter, areaTheme, filterAreas, matchesMinistry, ministryArea, themeFilterOn, themeOf } from '../../core/site/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { ThemeActiveComponent, ThemePickComponent } from '../../shared/theme-pick.component';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';

type Region = Ministry['region'];
const REGIONS: { key: Region; label: string }[] = [
  { key: 'republica', label: 'Governo' }, { key: 'acores', label: 'Açores' }, { key: 'madeira', label: 'Madeira' }
];
/** Ministries (and a ministry's markets) shown at first, and added per «Ver mais». */
const PAGE = LIST_PAGE;
const pct = (a: number, b: number): number | null => b > 0 ? 100 * a / b : null;
const pc = (v: number | null): string => v === null ? '—' : `${Math.round(v)}%`;

/** One rate of a ministry beside its government's: the bar, the tick, the words. */
interface Line { q: string; value: string; note: string; pct: number; tick: number | null; ref: string; vs: string }

/**
 * Ministérios (/ministerios): who answers for the money. Every public buyer joined to its ministry by NIF (SIOE), one row per
 * ministry by amount (never by a rate): its money, how much was without a tender, how many tenders had one bidder, how much its
 * contracts grew after signing, each beside the whole government's. A row (vp-orow) opens in place into its rates, its biggest
 * bodies and suppliers and what it buys (each category links to Categorias). Few words: the numbers carry the page.
 */
import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-ministerios',
  standalone: true,
  imports: [RouterLink, OrowComponent, OrowNameComponent, SourceChipComponent, ContractsFlowComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, InfoComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent, SwitchComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head screen="contratos" [tabs]="tabs" active="ministerios" [files]="[file()]">
        <ng-container top>
          <vp-fin-counts [items]="findings()" />
        </ng-container>
      </vp-fin-head>

      @if (file(); as f) {
        @if (gov(); as g) {

          <!-- The whole picture first: the biggest buyers and whom they paid. -->
          <vp-contracts-flow [theme]="themeF()" [region]="region()" [total]="scopeEuros()" [year]="f.year" [scope]="scopeLabel()" />

          <!-- One list of the ministries (user, 9 Nov 2026: the bar chart above it showed the same ministries and the same money).
               Each row (vp-orow): the name and the bar its money, split into what was signed with a tender or another procedure, without
               one, and under a framework agreement (what happened): the key shows only those kinds; the theme is said in words in the
               opened part (docs/design.md §4.3: colour is never both on one mark). Ordered by another number, the bar is that number alone. Money is never drawn as vertical columns (§8). -->
          <section class="sec" aria-labelledby="h-top">
            <span id="lista" class="anchor"></span>
            <div class="section-head">
              <h2 id="h-top">Quanto contratou cada ministério <small>{{ f.year }}</small><vp-info label="Como ler esta lista">Cada linha é um ministério, com os organismos que dele dependem: o valor dos contratos que assinaram em {{ f.year }}. É o preço ao assinar, não o que já foi pago: um contrato de vários anos conta todo no ano em que foi assinado. A parte cor de tijolo da barra foi sem concurso (ajuste direto); a cinzenta, ao abrigo de acordos-quadro, fica fora da conta do «sem concurso». Os organismos que dependem de dois ou três ministérios têm uma linha conjunta. Clica num ministério para o abrir aqui mesmo.</vp-info></h2>
              <vp-src [items]="receipts()" title="Ministérios" />
            </div>
            <vp-switch label="Governo" wide="chips" [options]="regionOptions" [value]="region()" (pick)="go({ governo: $event === 'republica' ? null : $any($event), abrir: null })" />
            <p class="wk-when"><b>{{ nMinistries() }}</b> {{ nMinistries() === 1 ? 'ministério' : 'ministérios' }} · {{ f.year }} · {{ viewNote() }}</p>
            <!-- The same bar on every Finanças list: search, narrowing, order, Limpar; pinned while the list scrolls. -->
            <div class="filter-bar"><vp-filter-sheet>
              <label class="search"><span class="sr-only">Procurar um ministério</span>
                <input type="search" [value]="q()" (input)="setQ($any($event.target).value)" placeholder="Procurar um ministério" autocomplete="off">
              </label>
              <p class="group-label">O ministério</p>
              @if (!themeFixed()) {
                <div class="theme-field"><span class="sr-only">Tema</span>
                  <vp-theme-pick [value]="themeF()" [counts]="themeCounts()" (themeChange)="setTheme($event)" />
                </div>
              }
              <label><span class="sr-only">Tamanho</span>
                <select [value]="size()" (change)="size.set($any($event.target).value)">
                  <option value="">Todos os tamanhos</option>
                  <option value="300">300 ou mais contratos</option>
                  <option value="3000">3 000 ou mais contratos</option>
                </select>
              </label>
              <label><span class="sr-only">Valor dos contratos</span>
                <select [value]="band()" (change)="band.set($any($event.target).value)">
                  @for (o of bands; track o.key) { <option [value]="o.key">{{ o.label }}</option> }
                </select>
              </label>
              <label><span class="sr-only">Organismos</span>
                <select [value]="bodies()" (change)="bodies.set($any($event.target).value)">
                  <option value="">Qualquer número de organismos</option>
                  <option value="5">5 ou mais organismos</option>
                  <option value="20">20 ou mais organismos</option>
                  <option value="50">50 ou mais organismos</option>
                </select>
              </label>
              <label><span class="sr-only">Sem concurso</span>
                <select [value]="direct()" (change)="direct.set($any($event.target).value)">
                  <option value="">Qualquer parte sem concurso</option>
                  <option value="10">10% ou mais dos contratos sem concurso</option>
                  <option value="25">25% ou mais dos contratos sem concurso</option>
                  <option value="50">50% ou mais dos contratos sem concurso</option>
                </select>
              </label>
              <label><span class="sr-only">Depois de assinar</span>
                <select [value]="rise()" (change)="rise.set($any($event.target).value)">
                  <option value="">Com ou sem aumentos depois de assinar</option>
                  <option value="com">Com aumentos depois de assinar</option>
                  <option value="sem">Sem aumentos depois de assinar</option>
                </select>
              </label>
              <!-- The panel's last row (the standard filter panel): Limpar on the left, «Ordenar por» on the right. -->
              <div class="fb-foot">
                @if (filtered()) { <button type="button" class="reset" (click)="reset()">Limpar filtros</button> }
                <label><span class="sr-only">Ordenar por</span>
                  <select (change)="sort.set($any($event.target).value)">
                    @for (o of sorts; track o.key) { <option [value]="o.key" [selected]="sort() === o.key">{{ o.label }}</option> }
                  </select>
                </label>
              </div>
            </vp-filter-sheet>
              <p class="hits" role="status"><b>{{ rows().length }}</b> {{ rows().length === 1 ? 'linha' : 'linhas' }}@if (filtered()) { de {{ list().length }} } <vp-theme-active [value]="themeF()" (clear)="clearTheme()" /> · {{ sortLabel() }}@if (joint(); as j) { @if (!phone) { · {{ j }} de organismos com dois ou três ministérios } }@if (rows().length) { · <button type="button" class="link" (click)="csv()">Folha de cálculo (CSV)</button> }</p>
            </div>
            @if (sort() === 'valor') {
              <ul class="wk-legend"><li><i class="sz"></i>Com concurso ou outro procedimento</li><li><i class="dir"></i>Sem concurso (ajuste direto)</li><li><i class="fw"></i>Ao abrigo de acordo-quadro</li></ul>
            }
            <ol class="orows mins">
              @for (m of shownRows(); track m.name) {
                @let y = head(m);
                <li vp-orow [open]="opened() === m.name" [key]="keyOf(m)" [label]="m.name" (toggle)="go({ abrir: opened() === m.name ? null : m.name })">
                  <div class="mrow">
                    <span class="rank-who">
                      <vp-orow-name>{{ m.name }}</vp-orow-name>
                      <span class="rank-meta">Sem concurso: {{ pc(pct(y.direct, base(y))) }} dos contratos, {{ pc(pct(y.directEuros, baseEuros(y))) }} do dinheiro · +{{ eur(m.rises.exceedsEuros) }} depois de assinar</span>
                    </span>
                    <span class="vs-bar" aria-hidden="true">
                      @if (sort() === 'valor') {
                        @let s = split(m);
                        <i class="split" data-grow="x" [style.width.%]="barOf(m)"><b class="ok" [style.width.%]="s.ok"></b><b class="no" [style.width.%]="s.no"></b></i>
                      } @else { <i class="fill" data-grow="x" [style.width.%]="barOf(m)"></i> }
                    </span>
                    <span class="rank-value">{{ valueText(m) }}</span>
                  </div>
                  @let t = themeOf(m.name);
                  @let ar = area(m.name);
                  @if (opened() === m.name) {
                    <!-- Opened (level 2, docs/design.md §7.3): what it is → its rates as tiles → who → what it buys (small chart) → at most two ways on. -->
                    <div orow-open class="od">
                      <p class="od-what">{{ nf(y.bodies) }} {{ y.bodies === 1 ? 'organismo' : 'organismos' }}@if (t) { · Tema {{ t.label }} }</p>
                      <ul class="answers">
                        @for (l of lines(m, g); track l.q) {
                          <li>
                            <div><p class="answer-q">{{ l.q }}</p><p class="answer-t">{{ l.note }}</p></div>
                            <div class="answer-v">
                              <span class="answer-n"><b>{{ l.value }}</b><span class="vs-word">{{ l.vs }}</span></span>
                              <span class="vs-bar"><i class="fill" data-grow="x" [style.width.%]="l.pct"></i>@if (l.tick !== null) { <i class="tick" [style.left]="'calc(' + l.tick + '% - 1.5px)'"></i> }</span>
                              <span class="answer-n">{{ l.ref }}</span>
                            </div>
                          </li>
                        }
                      </ul>
                      @if (m.bodies.length || m.suppliers.length) {
                        <div class="od-who">
                          @for (b of m.bodies.slice(0, 3); track b.nif) {
                            @if (b.linked) { <a class="od-card" [routerLink]="['/entidade', b.nif]"><small>Organismo · {{ eur(b.euros ?? 0) }}</small><b>{{ b.name }} ›</b></a> }
                            @else { <span class="od-card"><small>Organismo · {{ eur(b.euros ?? 0) }}</small><b>{{ b.name }}</b></span> }
                          }
                          @for (s of m.suppliers.slice(0, 3); track s.nif) {
                            @if (s.linked) { <a class="od-card" [routerLink]="['/entidade', s.nif]"><small>Fornecedor · {{ eur(s.euros ?? 0) }}</small><b>{{ s.name }} ›</b></a> }
                            @else { <span class="od-card"><small>Fornecedor · {{ eur(s.euros ?? 0) }}</small><b>{{ s.name }}</b></span> }
                          }
                        </div>
                      }
                      @if (m.divisions.length) {
                        <section class="od-chart" aria-label="Em quê">
                          <h4>Em quê</h4>
                          <ol class="hbars">
                            @for (d of m.divisions.slice(0, 5); track d.division) {
                              <li class="hbar">
                                <span class="hbar-label"><a routerLink="/contratos" [queryParams]="{ lista: 'categorias', abrir: d.division }" fragment="lista">{{ d.name }} ›</a></span>
                                <span class="hbar-track"><i data-grow="x" [style.width.%]="100 * d.euros / m.divisions[0].euros"></i></span>
                                <span class="hbar-n">{{ eur(d.euros) }}</span>
                              </li>
                            }
                          </ol>
                        </section>
                      }
                      @if (ar || t) {
                        <p class="od-acts">
                          @if (ar) { <a class="od-btn" [routerLink]="['/orcamento/area', ar]">Ver a área no Orçamento ›</a> }
                          @if (t) { <a class="od-btn" [routerLink]="['/tema', t.key]">Ver o tema {{ t.label }} ›</a> }
                        </p>
                      }
                    </div>
                  }
                </li>
              }
              @empty { <li><p class="hint">@if (noArea()) { Nenhum ministério: o Orçamento não separa este assunto. } @else { Nenhum ministério com estes filtros. }</p></li> }
            </ol>
            @if (rows().length > limit()) {
              <button type="button" class="more" (click)="limit.set(limit() + PAGE)">Ver mais {{ Math.min(PAGE, rows().length - limit()) }}<span>{{ rows().length - limit() === 1 ? "falta" : "faltam" }} {{ rows().length - limit() }}</span></button>
            }
          </section>

          <vp-fin-next screen="contratos" [extra]="[{ label: 'Quem aprovou o dinheiro', link: '/orcamento', fragment: 'quem-aprovou' }]">Fontes: Portal BASE (contratos de {{ f.year }}) e SIOE (organismo → ministério).</vp-fin-next>
        }
      } @else if (file() === null) {
        <p class="hint">Os dados por ministério não estão disponíveis.</p>
      } @else {
        <p class="hint" data-loading>A carregar…</p>
      }
    </div>
  `,
  styleUrls: ['./rows.phone.css', './answers.phone.css'],
  styles: `
    :host { display: block; }
    .strip-n { font-variant-numeric: normal; }
    .filter-bar .theme-field { flex: 0 1 240px; min-width: 0; }
    .filter-bar label:not(.search) { flex: 0 1 220px; min-width: 0; } .filter-bar select { width: 100%; }
    /* A row: the shell's head holds this grid (name and its meta, the bar, the value); under «por valor» the bar is split (tender · without one · framework, the grey rest). */
    .mrow { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; grid-template-areas: "who bar value"; gap: 4px 14px; align-items: center; padding: 11px 6px; font-size: 15px; }
    .mrow > .vs-bar { grid-area: bar; }
    .mrow .rank-value { font-variant-numeric: normal; }
    .mrow .rank-who { display: block; }
    .mrow .rank-meta { display: block; margin-top: 1px; }
    .mins .vs-bar { height: 12px; }
    /* Only the split bar drops the track: its own grey ground is the framework part. The other orders keep the plain track. */
    .mins .vs-bar:has(> .split) { background: none; }
    .mins .vs-bar > i.split { position: absolute; inset: 0 auto 0 0; display: flex; overflow: hidden; border-radius: 3px; background: var(--none); transition: width var(--move); }
    .mins .split > b { display: block; height: 100%; flex: none; }
    .mins .split > b.ok { background: var(--amount); }
    .mins .split > b.no { min-width: 2px; background: var(--kind-2); box-shadow: -2px 0 0 var(--surface), 2px 0 0 var(--surface); }
    .wk-legend i.sz { background: var(--amount); } .wk-legend i.dir { background: var(--kind-2); } .wk-legend i.fw { background: var(--none); }
    /* The split bar darkens on hover and when open, as the plain ones do. */
    .mins .orow:not(.open):hover .vs-bar > .split, .mins .orow.open .vs-bar > .split { filter: brightness(.88); }
    /* The opened part: the small chart of what it buys. */
    .od-chart { display: grid; gap: 4px; }
    .od-chart h4 { margin: 0; font-size: 12.5px; font-weight: 600; color: var(--muted); }
    .od-chart .hbar { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; cursor: default; }
    .od-chart .hbar-n { font-variant-numeric: normal; }
    .od-chart .hbar-label a { font-weight: 600; color: var(--green); text-decoration: none; }
    .od-chart .hbar-label a:hover { text-decoration: underline; text-underline-offset: 3px; }
    @media (max-width: 560px) {
      .mrow { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; padding: 12px 0; }
      .mrow .rank-value { font-size: 17px; align-self: start; }
      .mrow > .vs-bar { height: 6px; }
      .od-chart .hbar { grid-template-columns: minmax(0, 1fr) auto; }
    }
  `
})
export class MinisteriosComponent {
  private readonly router = inject(Router);
  /** ?governo= acores | madeira; ?abrir= the ministry's name. */
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => ({ governo: p.get('governo') ?? '', abrir: p.get('abrir'), q: p.get('q') ?? '' }))), { initialValue: { governo: '', abrir: null as string | null, q: '' } });
  readonly tabs = CONTRATOS_TABS;
  readonly file = toSignal(inject(DerivedService).tutelas$);
  readonly regions = REGIONS;
  /** A phone drops the joint-rows note from the line over the list. */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly Math = Math;
  readonly shown = signal(8);
  /** Narrowing the list: by name (in the address, ?q=, as Entidades), by size (contracts of the year), ordered by one number. */
  readonly q = computed(() => this.params().q);
  setQ(v: string): void { this.go({ q: v.trim() ? v : null }); }
  readonly size = signal('');
  readonly band = signal('');
  readonly direct = signal('');
  readonly bodies = signal('');
  readonly rise = signal('');
  readonly bands = [{ key: '', label: 'Todos os valores', min: 0, max: Infinity }, { key: 'a', label: 'Até 10 M€', min: 0, max: 10e6 }, { key: 'b', label: '10 a 100 M€', min: 10e6, max: 100e6 }, { key: 'c', label: '100 a 500 M€', min: 100e6, max: 500e6 }, { key: 'd', label: '500 M€ ou mais', min: 500e6, max: Infinity }];
  readonly sort = signal<'valor' | 'rises' | 'contratos'>('valor');
  /** The list shows PAGE rows, then PAGE more at a time; an opened ministry further down is always shown. Back to PAGE on any filter. */
  readonly PAGE = PAGE;
  readonly limit = signal(PAGE);
  private readonly limitReset = effect(() => { this.q(); this.size(); this.band(); this.direct(); this.bodies(); this.rise(); this.sort(); this.region(); this.themeF(); untracked(() => this.limit.set(PAGE)); });
  readonly sorts = [{ key: 'valor', label: 'Valor' }, { key: 'contratos', label: 'Contratos' }, { key: 'rises', label: 'Mais caro depois' }];
  readonly filtered = computed(() => !!(this.q().trim() || this.size() || this.band() || this.direct() || this.bodies() || this.rise() || this.sort() !== 'valor') || this.themeOn());

  /* ---------- the theme filter (docs/design.md §6.6): a ministry passes through the budget area it runs (AREA_MINISTRIES) */
  private readonly route = inject(ActivatedRoute);
  private readonly qpAll = toSignal(this.route.queryParamMap);
  private readonly pm = toSignal(this.route.paramMap);
  /** ?tema=social&sub=saude, or /tema/social/contratos (the theme fixed by the path: no control, and the ✕ leaves the theme). */
  private readonly rt = computed(() => { this.qpAll(); this.pm(); return themeFromRoute(this.route); });
  readonly themeF = computed(() => this.rt().filter);
  readonly themeFixed = computed(() => this.rt().fixed);
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));
  /** A sub-theme with no budget area (Agricultura, Assuntos externos, Reforma do Estado) has no ministry. */
  readonly noArea = computed(() => this.themeOn() && filterAreas(this.themeF())!.size === 0);
  inTheme(name: string): boolean { return matchesMinistry(name, this.themeF()); }
  /** Ministries of the chosen government per theme and sub-theme (joint rows and ministries with no area count for none). */
  readonly themeCounts = computed(() => {
    const m = new Map<string, number>();
    for (const x of this.list()) {
      const a = ministryArea(x.name), s = a ? THEME_SUBS.find(t => t.area === a) : undefined;
      if (!s) continue;
      m.set(s.theme, (m.get(s.theme) ?? 0) + 1);
      m.set(`${s.theme}:${s.key}`, (m.get(`${s.theme}:${s.key}`) ?? 0) + 1);
    }
    return m;
  });
  setTheme(f: ThemeFilter): void { void this.router.navigate([], { queryParams: { ...themeQuery(f, this.themeFixed()), abrir: null }, queryParamsHandling: 'merge', replaceUrl: true }); }
  clearTheme(): void { if (this.themeFixed()) leaveTheme(this.router, this.route, 'contratos'); else this.setTheme(NO_THEME_FILTER); }
  /** Limpar: every filter of the bar, the theme too (inside a theme page the theme stays: the ✕ on its chip leaves it). */
  reset(): void {
    const q = this.clear();
    void this.router.navigate([], { queryParams: { ...q, ...(this.themeOn() && !this.themeFixed() ? themeQuery(NO_THEME_FILTER, false) : {}) }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  private readonly analytics = inject(AnalyticsService);
  /** Every row as filtered (not only the page shown), with the filters and the sources in the file's header. */
  csv(): void {
    const f = this.file(), t = this.themeF();
    if (!f) return;
    downloadCsv({
      screen: 'Contratos · Ministérios', url: this.router.url, sources: f.sources,
      filters: [`Governo: ${this.regionLabel()}`, `Ano: ${f.year}`, this.q().trim() && `Pesquisa: ${this.q().trim()}`, this.size() && `Tamanho: ${this.size()} ou mais contratos`, this.band() && `Valor: ${this.bands.find(b => b.key === this.band())!.label}`, this.direct() && `Sem concurso: ${this.direct()}% ou mais dos contratos`, this.rise() && `Depois de assinar: ${this.rise() === 'com' ? 'com' : 'sem'} aumentos`, themeFilterOn(t) && `Tema: ${themeOf(t.theme!).label}`, `Ordem: ${this.sortLabel()}`].filter((x): x is string => !!x),
      head: ['Ministério', 'Contratos', 'Valor (€)', 'Contratos sem concurso', 'Valor sem concurso (€)', 'Valor acrescentado depois de assinar (€)', 'Organismos'],
      rows: this.rows().map(m => { const y = this.head(m); return [m.name, y.contracts, y.euros, y.direct, y.directEuros, m.rises.exceedsEuros, y.bodies]; })
    });
    this.analytics.event('download', { path: '/contratos' });
  }
  readonly sortLabel = computed(() => 'por ' + this.sorts.find(o => o.key === this.sort())!.label.toLowerCase());
  readonly eur = eurS;
  readonly nf = nf;
  readonly pc = pc;
  readonly pct = pct;
  readonly base = base;
  readonly baseEuros = baseEuros;
  /** The budget area a ministry runs (null: joint, regional or none), and its theme in words, for the opened row. */
  readonly area = ministryArea;
  themeOf(name: string) { const a = ministryArea(name); return a ? areaTheme(a) : null; }
  /** The row's id for aria-controls: the name without accents or spaces. */
  keyOf(m: Ministry): string { return 'min-' + fold(m.name).replace(/[^a-z0-9]+/g, '-'); }

  private readonly title = pageTitle(() => 'Contratos: quem contrata, por ministério',
    () => 'Quanto contratou cada ministério em contratos públicos, quanto foi sem concurso, quantos concursos tiveram um só concorrente e quanto ficou mais caro depois de assinado. Do Portal BASE e do SIOE.');

  readonly region = computed((): Region => REGIONS.some(r => r.key === this.params().governo) ? this.params().governo as Region : 'republica');
  readonly opened = computed(() => this.params().abrir);
  /** Rows of bodies under two or three ministries ("A / B"), listed apart from the ministries themselves. */
  readonly joint = computed(() => this.rows().filter(m => m.name.includes(' / ')).length);
  readonly gov = computed((): Government | null => this.file()?.governments.find(g => g.region === this.region()) ?? null);
  readonly list = computed(() => (this.file()?.ministries ?? []).filter(m => m.region === this.region() && this.head(m).contracts > 0)
    .sort((a, b) => this.head(b).euros - this.head(a).euros));
  /** The number the list is ordered by: euros, contracts or euros added after signing; never a rate (a named body is not ranked by a share). */
  private metric(m: Ministry): number {
    const y = this.head(m), o = this.sort();
    return o === 'contratos' ? y.contracts : o === 'rises' ? m.rises.exceedsEuros : y.euros;
  }
  readonly rows = computed(() => {
    const words = fold(this.q()).split(' ').filter(Boolean), min = Number(this.size()) || 0;
    const b = this.bands.find(x => x.key === this.band())!, d = Number(this.direct()) || 0, r = this.rise();
    return this.list().filter(m => this.head(m).contracts >= min && this.head(m).bodies >= (+this.bodies() || 0) && this.head(m).euros >= b.min && this.head(m).euros < b.max
      && (!d || (pct(this.head(m).direct, base(this.head(m))) ?? -1) >= d) && (!r || (r === 'com') === (m.rises.exceedsEuros > 0)) && this.inTheme(m.name) && words.every(w => fold(m.name).includes(w))).sort((a, b) => this.metric(b) - this.metric(a) || this.head(b).euros - this.head(a).euros);
  });
  readonly shownRows = computed(() => {
    const all = this.rows(), head = all.slice(0, this.limit()), o = this.opened();
    return o && !head.some(m => m.name === o) ? [...head, ...all.filter(m => m.name === o)] : head;
  });
  private readonly rowMax = computed(() => Math.max(1e-9, ...this.rows().map(m => this.metric(m))));
  barOf(m: Ministry): number { return 100 * Math.max(0, this.metric(m)) / this.rowMax(); }
  valueText(m: Ministry): string {
    const v = this.metric(m), o = this.sort();
    return o === 'contratos' ? nf(v) : o === 'rises' ? '+' + eurS(v) : eurS(v);
  }
  /** The bar's own filters; the search lives in the address, so it goes in the same navigation as whatever comes next. */
  clear(): { q: null } { this.size.set(''); this.band.set(''); this.direct.set(''); this.bodies.set(''); this.rise.set(''); this.sort.set('valor'); return { q: null }; }
  readonly max = computed(() => Math.max(1, ...this.list().map(m => this.head(m).euros)));

  byName(name: string): Ministry | null { return this.list().find(m => m.name === name) ?? null; }

  /** The key numbers, as Deputados has them: the Government's money in contracts and how many ministries. */
  readonly findings = computed((): FinCount[] => {
    const g = this.gov(), f = this.file();
    if (!g || !f) return [];
    // Under a theme: the theme's ministries added up, named (one rate over all their contracts, as the Government's).
    if (this.themeOn()) {
      const ms = this.list().filter(m => !m.name.includes(' / ') && this.inTheme(m.name)), ys = ms.map(m => this.head(m));
      const euros = ys.reduce((t, y) => t + y.euros, 0), direct = ys.reduce((t, y) => t + y.direct, 0), of = ys.reduce((t, y) => t + base(y), 0);
      return [
        { n: eurS(euros), label: `Contratos dos ministérios, ${f.year}`, info: `O preço ao assinar, não o que já foi pago. Os contratos públicos dos ministérios deste tema (${ms.map(m => m.name).join('; ') || 'nenhum'}), pelo NIF de cada organismo no SIOE.` },
        { n: nf(ms.length), label: ms.length === 1 ? 'Ministério' : 'Ministérios', info: 'Um ministério tem o tema da área do Orçamento que tutela, por uma lista fixa do Relator.pt (os ficheiros oficiais não ligam ministérios a áreas).' },
        this.directCount(direct, of, ys.reduce((t, y) => t + y.directEuros, 0), ys.reduce((t, y) => t + baseEuros(y), 0), f.year)
      ];
    }
    return [
      { n: eurS(g.euros), label: `Contratos dos ministérios, ${f.year}`, info: `Só os contratos públicos do Portal BASE cujo comprador depende de um ministério (pelo NIF, no SIOE): sem câmaras nem outros compradores (Categorias conta todos). É o preço ao assinar, não o que já foi pago: um contrato de vários anos conta todo em ${f.year}.` },
      { n: nf(this.nMinistries()), label: 'Ministérios', info: 'Cada ministério junta os organismos que dele dependem no SIOE. Os organismos que dependem de dois ou três ministérios aparecem à parte, numa linha conjunta.' },
      this.directCount(g.direct, base(g), g.directEuros, baseEuros(g), f.year)
    ];
  });
  /** «Sem concurso» never as the count share alone next to euros: the share of the contracts and the share of the money, side by side (R9). */
  private directCount(n: number, of: number, euros: number, ofEuros: number, year: number): FinCount {
    return { n: `${pc(pct(n, of))} · ${pc(pct(euros, ofEuros))}`, label: `Sem concurso, ${year}: dos contratos · do dinheiro`,
      info: `Por ajuste direto, sem contar os contratos ao abrigo de acordos-quadro: ${nf(n)} de ${nf(of)} contratos (${pc(pct(n, of))}), mas só ${eurS(euros)} de ${eurS(ofEuros)} (${pc(pct(euros, ofEuros))} do dinheiro). Os ajustes diretos são muitos e pequenos.` };
  }
  /** The ministries the tile counts (under a theme, the theme's): the chart's "12 dos 13". */
  readonly nMinistries = computed(() => this.list().filter(m => !m.name.includes(' / ') && this.inTheme(m.name)).length);
  /** The total the tile above shows (the government, or the theme's ministries), so the flow's share is of the same money. */
  readonly scopeEuros = computed(() => {
    if (!this.themeOn()) return this.gov()?.euros ?? 0;
    return this.list().filter(m => !m.name.includes(' / ') && this.inTheme(m.name)).reduce((t, m) => t + this.head(m).euros, 0);
  });
  readonly scopeLabel = computed(() => this.themeOn() ? 'dos ministérios deste tema' : this.region() === 'republica' ? 'dos ministérios' : `do Governo Regional (${this.regionLabel()})`);

  /** The government buttons over the chart. */
  readonly regionOptions = REGIONS.map(r => ({ key: r.key, label: r.label }));
  readonly regionLabel = computed(() => REGIONS.find(r => r.key === this.region())!.label);
  readonly viewNote = computed(() => { const g = this.gov(); return g ? `sem concurso: ${pc(pct(g.direct, base(g)))} dos contratos, ${pc(pct(g.directEuros, baseEuros(g)))} do dinheiro` : ''; });
  /** A row's bar under «por valor», as shares of its own length: with a tender or another procedure, without one (direct award); the
   *  rest of the bar (framework agreements, outside the «sem concurso» count: R9) is the bar's grey ground. */
  split(m: Ministry): { ok: number; no: number } {
    const y = this.head(m);
    return y.euros > 0 ? { ok: 100 * (baseEuros(y) - y.directEuros) / y.euros, no: 100 * y.directEuros / y.euros } : { ok: 0, no: 0 };
  }

  head(m: Ministry) { return m.years.find(y => y.year === this.file()!.year)!; }

  lines(m: Ministry, g: Government): Line[] {
    const y = this.head(m);
    const line = (q: string, v: number | null, r: number | null, value: string, note: string, ref: string): Line | null => {
      if (v === null) return null;
      const max = Math.max(v, r ?? 0) * 1.1 || 1;
      const vs = r === null ? '' : v > r * 7 / 6 ? 'acima do Governo' : v < r * 5 / 6 ? 'abaixo do Governo' : 'perto do Governo';
      return { q, value, note, pct: 100 * v / max, tick: r === null ? null : 100 * r / max, ref, vs };
    };
    // A rate is only shown from N_CELL contracts (30): fewer is too few to compare.
    const dRate = base(y) >= 30 ? pct(y.direct, base(y)) : null, gDirect = pct(g.direct, base(g));
    const sRate = m.single.procedures >= 10 ? pct(m.single.single, m.single.procedures) : null, gSingle = pct(g.single.single, g.single.procedures);
    const rRate = y.contracts >= 30 ? pct(m.rises.exceedsEuros, y.euros) : null, gRises = pct(g.rises.exceedsEuros, g.euros);
    return [
      line('Sem concurso', dRate, gDirect, pc(dRate), `${nf(y.direct)} de ${nf(base(y))} contratos sem acordo-quadro`, `Governo: ${pc(gDirect)}`),
      line('Um só concorrente', sRate, gSingle, pc(sRate), `${nf(m.single.single)} de ${nf(m.single.procedures)} procedimentos com concorrentes`, `Governo: ${pc(gSingle)}`),
      line('Mais caro depois de assinado', rRate, gRises, `+${eurS(m.rises.exceedsEuros)}`, `${nf(m.rises.exceeds)} contratos · ${rRate === null ? '—' : (rRate < 1 ? rRate.toFixed(1).replace('.', ',') : Math.round(rRate))}% do valor`, `Governo: ${gRises === null ? '—' : gRises.toFixed(1).replace('.', ',')}% do valor`)
    ].filter((l): l is Line => !!l);
  }

  readonly receipts = computed(() => {
    const f = this.file() as TutelasFile | null | undefined;
    if (!f) return [];
    return (Object.keys(f.rules) as (keyof TutelasFile['rules'])[]).map(k => ({
      label: { join: 'Organismo → ministério', totals: 'Valor e sem concurso', single: 'Um só concorrente', rises: 'Mais caro depois de assinado', lists: 'Organismos, categorias e fornecedores' }[k],
      value: `${f.ministries.length} ministérios`,
      src: { source: sourceKey(f.sources, k === 'join' ? 'sioe' : k === 'rises' ? `base-mod-${f.year}` : `base-${f.year}`), field: k === 'join' ? 'Ministério/Secretaria Regional, NIPC' : 'adjudicante, precoContratual, tipoprocedimento', rule: f.rules[k] }
    }));
  });

  go(q: { governo?: string | null; abrir?: string | null; q?: string | null }): void {
    void this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
