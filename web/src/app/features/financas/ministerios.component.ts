import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DerivedService } from '../../core/derived.service';
import { Government, Ministry, TutelasFile } from '../../core/models/derived.models';
import { pageTitle } from '../../core/page-title';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { sourceKey } from '../../core/provenance/provenance.service';
import { fold } from '../../core/text';
import { nf } from '../barometro/barometro.util';
import { CategoryInlineComponent } from './category-inline.component';
import { ContractsFlowComponent } from './contracts-flow.component';
import { CONTRATOS_TABS, FinHeadComponent } from './fin-head.component';
import { InfoComponent } from '../../core/info.component';
import { FinCount, FinCountsComponent } from './fin-counts.component';
import { FinNextComponent } from './fin-next.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { base, baseEuros, eurS, short } from './fin-format';
import { LIST_PAGE } from '../../core/list-page';
import { NO_THEME_FILTER, areaColor, THEME_RULE, THEME_SUBS, ThemeFilter, areaTheme, filterAreas, matchesMinistry, ministryArea, ministryColor, themeFilterOn, themeKey } from '../../core/themes';
import { leaveTheme, themeFromRoute, themeQuery } from '../../core/theme-route';
import { ThemeActiveComponent, ThemePickComponent } from '../../shared/theme-pick.component';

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
 * contracts grew after signing, each beside the whole government's. A row opens in place into its bodies, what it buys (each
 * category opens too) and its suppliers. Few words: the numbers carry the page.
 */
@Component({
  selector: 'vp-ministerios',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, SourceChipComponent, CategoryInlineComponent, ContractsFlowComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, InfoComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head screen="contratos" [tabs]="tabs" active="ministerios" [files]="[file()]">
        <ng-container top>
          <vp-fin-counts [items]="findings()" />
        </ng-container>
      </vp-fin-head>

      @if (file(); as f) {
        @if (gov(); as g) {

          <!-- The ministry's answers, whole: opened under the flow or under its row in the list. -->
          <ng-template #panelTpl let-m="m" let-g="g">
                    <div class="panel open">
                      <!-- Its three rates as tiles (.answers): the number, a bar with the Government's tick, the Government's number. -->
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

                      <div class="three">
                        <section>
                          <h3>Organismos</h3>
                          <ol class="rank-list mini">
                            @for (b of m.bodies.slice(0, cap('org', 6)); track b.nif) {
                              <li class="rank-row">
                                @if (b.linked) { <a class="rank-name" [routerLink]="['/entidade', b.nif]">{{ b.name }}</a> } @else { <span class="rank-name">{{ b.name }}</span> }
                                <span class="rank-bar"><i data-grow="x" [style.width.%]="100 * (b.euros ?? 0) / top(m.bodies)"></i></span>
                                <span class="rank-value sm">{{ eur(b.euros ?? 0) }}</span>
                              </li>
                            }
                          </ol>
                          @if (cap('org', 6) < Math.min(6, m.bodies.length)) { <button type="button" class="see-all" (click)="more.set(more().concat('org'))">Ver mais</button> }
                        </section>
                        <section>
                          <h3>Em quê</h3>
                          <ol class="rank-list mini">
                            @for (d of m.divisions.slice(0, emShown(m)); track d.division) {
                              <li class="rank-row" [class.on]="cat() === d.division">
                                <button type="button" class="rank-name link" [attr.aria-expanded]="cat() === d.division" (click)="cat.set(cat() === d.division ? null : d.division)">{{ d.name }}</button>
                                <span class="rank-bar"><i data-grow="x" [style.width.%]="100 * d.euros / top(m.divisions)"></i></span>
                                <span class="rank-value sm">{{ eur(d.euros) }}</span>
                              </li>
                            }
                          </ol>
                          @if (emShown(m) < m.divisions.length) { <button type="button" class="see-all" (click)="more.set(more().concat('em'))">Ver mais</button> }
                        </section>
                        <section>
                          <h3>Fornecedores</h3>
                          <ol class="rank-list mini">
                            @for (s of m.suppliers.slice(0, cap('sup', 6)); track s.nif) {
                              <li class="rank-row">
                                @if (s.linked) { <a class="rank-name" [routerLink]="['/entidade', s.nif]">{{ s.name }}</a> } @else { <span class="rank-name">{{ s.name }}</span> }
                                <span class="rank-bar"><i data-grow="x" [style.width.%]="100 * (s.euros ?? 0) / top(m.suppliers)"></i></span>
                                <span class="rank-value sm">{{ eur(s.euros ?? 0) }}</span>
                              </li>
                            }
                          </ol>
                          @if (cap('sup', 6) < Math.min(6, m.suppliers.length)) { <button type="button" class="see-all" (click)="more.set(more().concat('sup'))">Ver mais</button> }
                        </section>
                      </div>
                      @if (cat(); as c) { <div class="panel inner"><p class="country">Esta categoria em todo o país</p><vp-category-inline [code]="c" /></div> }

                    </div>
          </ng-template>

          <!-- The whole picture first: the biggest buyers and whom they paid. -->
          <vp-contracts-flow [theme]="themeF()" />

          <!-- As "O que fez cada partido" on /partidos: who (the government), what to see, the count, one column per ministry. -->
          <section class="sec" aria-labelledby="h-top">
            <div class="section-head">
              <h2 id="h-top">O que gastou cada ministério</h2>
              <vp-src [items]="receipts()" title="Ministérios" />
            </div>
            <div class="choice" role="group" aria-label="Governo">
              @for (r of regionOptions; track r.key) {
                <button type="button" [class.on]="region() === r.key" [attr.aria-pressed]="region() === r.key" (click)="go({ governo: r.key === 'republica' ? null : r.key, abrir: null })">{{ r.label }}</button>
              }
            </div>
            <p class="wk-when"><b>{{ cols().length }}</b> {{ cols().length === 1 ? 'ministério' : 'ministérios' }} · {{ f.year }} · {{ viewNote() }}</p>
            <div class="wk-chart solid" role="group" aria-label="Ministérios: como comprou">
              @for (c of cols(); track c.name) {
                <div class="wk-col" [class.now]="(peek() ?? opened()) === c.name">
                  <span class="wk-n">{{ c.top }}</span>
                  <div class="wk-stack" [style.height.%]="c.h">
                    @for (g of c.segs; track g.cls) {
                      @if (g.n) { <button type="button" [class]="'wk-seg ' + g.cls" [style.flex-grow]="g.n" [style.background]="segColor(g.cls, c.color)" [style.box-shadow]="g.cls === 'no' ? 'inset 0 0 0 1px ' + c.color : null" [title]="c.name + ': ' + g.title" [attr.aria-label]="c.name + ': ' + g.title" (click)="pickMinistry(c.name)"></button> }
                    }
                  </div>
                  <button type="button" class="wk-day who" [title]="c.name" (click)="pickMinistry(c.name)">{{ c.label }}</button>
                </div>
              }
            </div>
            <!-- One colour per column, the ministry's theme (who); what happened is the split: solid with a tender, a light tint of the
                 same colour without one (docs/design.md §4.3, "one row shows both"). Two unrelated colours made a grey column unreadable. -->
            <ul class="wk-legend"><li><i class="tone" [style.--tc]="legendColor"></i>Com concurso ou outro procedimento</li><li><i class="tone light" [style.--tc]="legendColor"></i>Sem concurso: a parte clara</li></ul>
            <p class="th-key">@for (k of chartKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }<vp-info label="Sobre as cores">{{ themeRule }}</vp-info></p>
            <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada coluna é um ministério, com os organismos que dele dependem, em {{ f.year }}: os {{ cols().length }} que mais gastaram. Clica numa coluna para ver esse ministério aqui mesmo.</vp-info></p>
            @if (peeked(); as m) {
              <div class="peek">
                <div class="peek-head"><h3>{{ m.name }}</h3><span class="peek-actions"><button type="button" class="link" (click)="openInList(m.name)">Ver na lista ›</button><button type="button" class="link" (click)="peek.set(null)">Fechar</button></span></div>
                <ng-container *ngTemplateOutlet="panelTpl; context: { m: m, g: g }" />
              </div>
            }
          </section>

          <section class="sec" aria-label="Lista dos ministérios">
            <span id="lista" class="anchor"></span>
            <!-- The same bar on every Finanças list: search, narrowing, order, Limpar; pinned while the list scrolls. -->
            <div class="filter-bar"><vp-filter-sheet>
              <div class="choice" role="group" aria-label="Ordenar por">
                <span class="choice-label">Ordenar por</span>
                @for (o of sorts; track o.key) {
                  <button type="button" [class.on]="sort() === o.key" [attr.aria-pressed]="sort() === o.key" (click)="sort.set($any(o.key))">{{ o.label }}</button>
                }
              </div>
              <label class="search"><span class="sr-only">Procurar um ministério</span>
                <input type="search" [value]="q()" (input)="q.set($any($event.target).value)" placeholder="Procurar um ministério" autocomplete="off">
              </label>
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
              @if (filtered()) { <button type="button" class="reset" (click)="reset()">Limpar filtros</button> }
            </vp-filter-sheet></div>
            <p class="hits" role="status"><b>{{ rows().length }}</b> {{ rows().length === 1 ? 'linha' : 'linhas' }}@if (filtered()) { de {{ list().length }} } <vp-theme-active [value]="themeF()" (clear)="clearTheme()" /> · {{ sortLabel() }}@if (joint(); as j) { @if (!phone) { · {{ j }} de organismos com dois ou três ministérios } }</p>
            <p class="th-key">@for (k of listKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }</p>
            <ol class="rank-list mins ph-list">
              @for (m of shownRows(); track m.name) {
                @let y = head(m);
                <li>
                  <button type="button" class="rank-row" [attr.aria-expanded]="opened() === m.name" (click)="go({ abrir: opened() === m.name ? null : m.name })">
                    <span class="rank-who">
                      <span class="rank-name">{{ m.name }}<span class="caret" aria-hidden="true"></span></span>
                      <span class="rank-meta">{{ pc(pct(y.direct, base(y))) }} sem concurso · +{{ eur(m.rises.exceedsEuros) }}</span>
                    </span>
                    <span class="vs-bar" aria-hidden="true"><i class="fill" data-grow="x" [style.width.%]="barOf(m)" [style.background]="color(m.name)"></i></span>
                    <span class="rank-value">{{ valueText(m) }}</span>
                  </button>
                  @if (opened() === m.name) {
                    <ng-container *ngTemplateOutlet="panelTpl; context: { m: m, g: g }" />
                  }
                </li>
              }
              @empty { <li><p class="hint">@if (noArea()) { Nenhum ministério: o Orçamento não separa este assunto. } @else { Nenhum ministério com estes filtros. }</p></li> }
            </ol>
            @if (rows().length > limit()) {
              <button type="button" class="more" (click)="limit.set(limit() + PAGE)">Ver mais {{ Math.min(PAGE, rows().length - limit()) }}<span>faltam {{ rows().length - limit() }}</span></button>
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
    .wk-col.now .wk-day { color: var(--ink); font-weight: 600; }
    .filter-bar .theme-field { flex: 0 1 260px; min-width: 0; }
    .wk-n { font-variant-numeric: normal; }
    .wk-day.who { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    .mins .rank-row { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; grid-template-areas: "who bar value"; padding: 11px 6px; }
    .mins .rank-row > .vs-bar { grid-area: bar; }
    .mins .rank-value { font-variant-numeric: normal; }
    /* Themed bars darken on hover and when open, as everywhere else: they never turn the site green. */
    .wk-legend i.tone { background: var(--tc); }
    .wk-legend i.tone.light { background: color-mix(in srgb, var(--tc) 38%, #fff); box-shadow: inset 0 0 0 1px var(--tc); }
    .wk-seg.no:hover,
    .wk-seg.ok:hover, .mins .rank-row:is(:hover, [aria-expanded="true"]) .vs-bar > .fill { filter: brightness(.88); }
    /* The themes' key, as .mv-key: each theme present once, then "Sem tema". */
    .th-key { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; margin: 6px 0 0; font-size: 11.5px; line-height: 1.3; color: var(--muted); }
    .th-key > span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
    .th-key i { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 28px; }
    .three h3 { margin: 0 0 6px; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    /* Name on its own line, bar and amount under it: three narrow columns never squeeze a name into five lines. */
    .mini .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who who" "bar value"; gap: 4px 10px; padding: 8px 2px; }
    .mini .rank-bar { grid-area: bar; }
    .mini .rank-name { grid-area: who; font-size: 13.5px; font-weight: 600; color: var(--green); text-decoration: none; text-align: left; overflow-wrap: anywhere; }
    .mini a.rank-name:hover, .mini .rank-name.link:hover { text-decoration: underline; text-underline-offset: 3px; }
    .mini .rank-row.on { background: var(--green-soft); }
    .mini .rank-bar i { background: var(--green-2); }
    .mini .rank-value.sm { font-size: 14px; font-variant-numeric: normal; }
    .find { color: var(--green); font-weight: 500; text-decoration: none; }
    .find:hover { text-decoration: underline; text-underline-offset: 3px; }
    .names { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
    .names li { display: flex; justify-content: space-between; gap: 10px; font-size: 14px; line-height: 1.35; }
    .names a, .names .link { min-width: 0; font-weight: 600; color: var(--green); text-decoration: none; text-align: left; }
    .names a:hover, .names .link:hover { text-decoration: underline; text-underline-offset: 3px; }
    .names b { flex: none; font-weight: 600; white-space: nowrap; }
    .link { padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
    .inner { padding: 16px; }
    .country { margin: 0 0 8px; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
    .peek { display: grid; gap: 14px; margin-top: 14px; }
    .peek-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .peek-head h3 { margin: 0; font-size: 17px; line-height: 1.35; color: var(--ink); }
    .peek-actions { display: flex; gap: 16px; white-space: nowrap; }
    .link { font: 600 13px var(--sans); color: var(--green); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
    @media (max-width: 760px) { .three { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 560px) {
      /* Its three lists: five names each (Ver mais for the rest), name and amount on one line, no bars. */
      .three { gap: 22px; }
      .three h3 { margin-bottom: 2px; }
      .mini .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value"; gap: 12px; align-items: baseline; padding: 11px 0; }
      .mini .rank-bar { display: none; }
      .mini .rank-name { font-size: 15px; line-height: 1.35; overflow-wrap: break-word; }
      .mini .rank-row.on { margin: 0 -16px; padding: 11px 16px; }
      .inner { padding: 16px 0 0; border: 0; border-radius: 0; background: none; border-top: 1px solid var(--line); }
    }
  `
})
export class MinisteriosComponent {
  /** The legend swatch: the theme of COFOG 01, whose colour Ministérios bars take. */
  readonly legendColor = areaColor('01');
  private readonly router = inject(Router);
  /** ?governo= acores | madeira; ?abrir= the ministry's name. */
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => ({ governo: p.get('governo') ?? '', abrir: p.get('abrir') }))), { initialValue: { governo: '', abrir: null as string | null } });
  readonly tabs = CONTRATOS_TABS;
  readonly file = toSignal(inject(DerivedService).tutelas$);
  readonly regions = REGIONS;
  readonly cat = signal<string | null>(null);
  /** On a phone an opened ministry lists the site's list size (5) per list; "Ver mais" shows the rest of that list (org, em, sup). */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly more = signal<string[]>([]);
  readonly Math = Math;
  cap(list: string, n: number): number { return this.phone && !this.more().includes(list) ? Math.min(PAGE, n) : n; }
  readonly shown = signal(8);
  /** Narrowing the list: by name, by size (contracts of the year), ordered by one number. */
  readonly q = signal('');
  readonly size = signal('');
  readonly sort = signal<'valor' | 'rises' | 'contratos'>('valor');
  /** The list shows PAGE rows, then PAGE more at a time; an opened ministry further down is always shown. Back to PAGE on any filter. */
  readonly PAGE = PAGE;
  readonly limit = signal(PAGE);
  private readonly limitReset = effect(() => { this.q(); this.size(); this.sort(); this.region(); this.themeF(); untracked(() => this.limit.set(PAGE)); });
  readonly sorts = [{ key: 'valor', label: 'Valor' }, { key: 'contratos', label: 'Contratos' }, { key: 'rises', label: 'Mais caro depois' }];
  readonly filtered = computed(() => !!(this.q().trim() || this.size() || this.sort() !== 'valor') || this.themeOn());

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
  reset(): void { this.clear(); if (this.themeOn() && !this.themeFixed()) this.setTheme(NO_THEME_FILTER); }
  readonly sortLabel = computed(() => 'por ' + this.sorts.find(o => o.key === this.sort())!.label.toLowerCase());
  readonly eur = eurS;
  readonly nf = nf;
  readonly pc = pc;
  readonly pct = pct;
  readonly base = base;
  readonly themeRule = THEME_RULE;
  /** A ministry's colour: the theme of the budget area it runs (themes.ts), as on Orçamento; grey with none (joint, regional). */
  readonly color = ministryColor;
  /** A column part's colour: the ministry's theme, solid with a tender, a light tint of it without one. */
  segColor(cls: string, color: string): string | null {
    return cls === 'ok' ? color : cls === 'no' ? `color-mix(in srgb, ${color} 38%, #fff)` : null;
  }
  private themeOf(name: string) { const a = ministryArea(name); return a ? areaTheme(a) : null; }
  /** The keys under the chart and over the list: only the themes their bars show. */
  readonly chartKey = computed(() => themeKey(this.cols().map(c => this.themeOf(c.name))));
  readonly listKey = computed(() => themeKey(this.shownRows().map(m => this.themeOf(m.name))));

  private readonly title = pageTitle(() => 'Contratos: quem gasta, por ministério',
    () => 'Quanto gastou cada ministério em contratos públicos, quanto foi sem concurso, quantos concursos tiveram um só concorrente e quanto ficou mais caro depois de assinado. Do Portal BASE e do SIOE.');

  readonly region = computed((): Region => REGIONS.some(r => r.key === this.params().governo) ? this.params().governo as Region : 'republica');
  readonly opened = computed(() => this.params().abrir);
  /** Rows of bodies under two or three ministries ("A / B"), listed apart from the ministries themselves. */
  readonly joint = computed(() => this.rows().filter(m => m.name.includes(' / ')).length);
  /** Arriving with a ministry already open (?abrir=, from a bar on the Finanças card): once the list is drawn, go to it. */
  private arrived = false;
  private readonly arrive = effect(() => {
    if (!this.file() || this.arrived) return;
    this.arrived = true;
    if (untracked(this.opened)) setTimeout(() => document.querySelector('.panel.open')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  });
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
    return this.list().filter(m => this.head(m).contracts >= min && this.inTheme(m.name) && words.every(w => fold(m.name).includes(w))).sort((a, b) => this.metric(b) - this.metric(a) || this.head(b).euros - this.head(a).euros);
  });
  readonly shownRows = computed(() => {
    const all = this.rows(), head = all.slice(0, this.limit()), o = this.opened();
    return o && !head.some(m => m.name === o) ? [...head, ...all.filter(m => m.name === o)] : head;
  });
  /** A ministry's markets: the first PAGE until «Ver mais». */
  emShown(m: Ministry): number { return this.more().includes('em') ? m.divisions.length : this.cap('em', Math.min(PAGE, m.divisions.length)); }
  private readonly rowMax = computed(() => Math.max(1e-9, ...this.rows().map(m => this.metric(m))));
  barOf(m: Ministry): number { return 100 * Math.max(0, this.metric(m)) / this.rowMax(); }
  valueText(m: Ministry): string {
    const v = this.metric(m), o = this.sort();
    return o === 'contratos' ? nf(v) : o === 'rises' ? '+' + eurS(v) : eurS(v);
  }
  clear(): void { this.q.set(''); this.size.set(''); this.sort.set('valor'); }
  readonly max = computed(() => Math.max(1, ...this.list().map(m => this.head(m).euros)));

  /** The biggest amount in a short list, the scale of its bars. */
  top(list: { euros?: number | null }[]): number { return Math.max(1, ...list.map(x => x.euros ?? 0)); }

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
        { n: eurS(euros), label: `Em contratos, ${f.year}`, info: `Os contratos públicos dos ministérios deste tema (${ms.map(m => m.name).join('; ') || 'nenhum'}), pelo NIF de cada organismo no SIOE.` },
        { n: nf(ms.length), label: ms.length === 1 ? 'Ministério' : 'Ministérios', info: 'Um ministério tem o tema da área do Orçamento que tutela, por uma lista fixa do Relator.pt (os ficheiros oficiais não ligam ministérios a áreas).' },
        { n: pc(pct(direct, of)), label: `Sem concurso, ${f.year}`, info: 'A parte dos contratos feita por ajuste direto, sem contar os contratos ao abrigo de acordos-quadro. Conta contratos, não dinheiro.' }
      ];
    }
    return [
      { n: eurS(g.euros), label: `Em contratos, ${f.year}`, info: 'Todos os contratos públicos do Portal BASE cujo comprador depende de um ministério (pelo NIF, no SIOE).' },
      { n: nf(this.list().filter(m => !m.name.includes(' / ')).length), label: 'Ministérios', info: 'Cada ministério junta os organismos que dele dependem no SIOE. Os organismos que dependem de dois ou três ministérios aparecem à parte, numa linha conjunta.' },
      { n: pc(pct(g.direct, base(g))), label: `Sem concurso, ${f.year}`, info: 'A parte dos contratos feita por ajuste direto, sem contar os contratos ao abrigo de acordos-quadro. Conta contratos, não dinheiro.' }
    ];
  });

  /** The government buttons over the chart. */
  readonly regionOptions = REGIONS.map(r => ({ key: r.key, label: r.label }));
  readonly regionLabel = computed(() => REGIONS.find(r => r.key === this.region())!.label);
  readonly viewNote = computed(() => { const g = this.gov(); return g ? `${pc(pct(g.directEuros, baseEuros(g)))} do valor sem concurso` : ''; });
  /** One column per ministry (the 12 that spent most): with a tender or other procedure, and by direct award; its height is the amount. */
  readonly cols = computed(() => {
    // Under a theme only its ministries (docs/design.md §6.6).
    const mins = this.list().filter(m => !m.name.includes(' / ') && this.inTheme(m.name)).slice(0, 12);
    const raw = mins.map(m => {
      const y = this.head(m);
      const label = m.name.replace(/^(Ministério|Secretaria Regional) d[aeo]s? /, '').split(/[ ,]/)[0];
      return { name: m.name, label, color: ministryColor(m.name), total: y.euros, top: eurS(y.euros), segs: [
        { cls: 'ok', n: y.euros - y.directEuros, title: `${eurS(y.euros - y.directEuros)} com concurso ou outro procedimento` },
        { cls: 'no', n: y.directEuros, title: `${eurS(y.directEuros)} sem concurso (${pc(pct(y.direct, base(y)))} dos contratos)` }] };
    });
    const max = Math.max(1, ...raw.map(c => c.total));
    return raw.map(c => ({ ...c, h: 100 * c.total / max }));
  });
  /** A column of the chart: the ministry opens under the chart, where the eye already is (on a phone too). */
  readonly peek = signal<string | null>(null);
  readonly peeked = computed(() => { const n = this.peek(); return n ? this.list().find(m => m.name === n) ?? null : null; });
  pickMinistry(name: string): void { this.peek.set(this.peek() === name ? null : name); }
  /** "Ver na lista": the same ministry opened in the list below. */
  openInList(name: string): void {
    this.peek.set(null);
    this.clear();
    this.go({ abrir: this.opened() === name ? null : name });
    setTimeout(() => document.querySelector('.panel.open')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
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

  go(q: { governo?: string | null; abrir?: string | null }): void {
    this.cat.set(null);
    this.more.set([]);
    void this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
