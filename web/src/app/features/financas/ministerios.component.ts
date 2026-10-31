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
import { NO_THEME_FILTER, THEME_RULE, THEME_SUBS, ThemeFilter, areaTheme, filterAreas, matchesMinistry, ministryArea, ministryColor, themeFilterOn, themeKey } from '../../core/themes';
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
import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-ministerios',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, SourceChipComponent, CategoryInlineComponent, ContractsFlowComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, InfoComponent, FilterSheetComponent, ThemePickComponent, ThemeActiveComponent, SwitchComponent],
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
          <vp-contracts-flow [theme]="themeF()" [region]="region()" [total]="scopeEuros()" [year]="f.year" [scope]="scopeLabel()" />

          <!-- One row per ministry, as the site's other bars (.hbars): the theme is the square before the name (who); the bar is its
               money, split into what was signed with a tender or another procedure and what was signed without one (what happened):
               docs/design.md §4.3, never both on one mark. Money is never drawn as vertical columns (§8). -->
          <section class="sec" aria-labelledby="h-top">
            <div class="section-head">
              <h2 id="h-top">Quanto contratou cada ministério <small>{{ f.year }}</small><vp-info label="Como ler este gráfico">Cada barra é um ministério, com os organismos que dele dependem: o valor dos contratos que assinaram em {{ f.year }}. É o preço ao assinar, não o que já foi pago: um contrato de vários anos conta todo no ano em que foi assinado. A parte cor de tijolo foi sem concurso (ajuste direto); a cinzenta, ao abrigo de acordos-quadro, fica fora da conta do «sem concurso». Os {{ cols().length }} que mais contrataram. Clica num ministério para o ver aqui mesmo.</vp-info></h2>
              <vp-src [items]="receipts()" title="Ministérios" />
            </div>
            <vp-switch label="Governo" wide="chips" [options]="regionOptions" [value]="region()" (pick)="go({ governo: $event === 'republica' ? null : $any($event), abrir: null })" />
            <p class="wk-when"><b>{{ cols().length }}</b>@if (cols().length < nMinistries()) { dos {{ nMinistries() }} } {{ nMinistries() === 1 ? 'ministério' : 'ministérios' }} · {{ f.year }} · {{ viewNote() }}</p>
            <ol class="hbars mbars" aria-label="Ministérios: quanto contrataram e quanto foi sem concurso">
              @for (c of cols(); track c.name) {
                <li><button type="button" class="hbar" [class.on]="(peek() ?? opened()) === c.name" [attr.aria-expanded]="peek() === c.name" [title]="c.name" (click)="pickMinistry(c.name)">
                  <span class="hbar-label"><span class="nm"><i class="sq" aria-hidden="true" [style.background]="c.color"></i>{{ c.label }}</span><small>{{ c.sub }}</small></span>
                  <span class="hbar-track" aria-hidden="true"><i class="split" [style.width.%]="c.w"><b class="ok" [style.width.%]="c.ok"></b><b class="no" [style.width.%]="c.no"></b></i></span>
                  <span class="hbar-n">{{ c.top }}</span>
                </button></li>
              }
            </ol>
            <ul class="wk-legend"><li><i class="sz"></i>Com concurso ou outro procedimento</li><li><i class="dir"></i>Sem concurso (ajuste direto)</li><li><i class="fw"></i>Ao abrigo de acordo-quadro</li></ul>
            <p class="th-key">@for (k of chartKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }<vp-info label="Sobre as cores">{{ themeRule }}</vp-info></p>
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
              <label class="search"><span class="sr-only">Procurar um ministério</span>
                <input type="search" [value]="q()" (input)="setQ($any($event.target).value)" placeholder="Procurar um ministério" autocomplete="off">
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
              <!-- The order as a select, as on Categorias and Municípios: three chips on a row of their own left the bar on two rows. -->
              <label><span class="sr-only">Ordenar por</span>
                <select (change)="sort.set($any($event.target).value)">
                  @for (o of sorts; track o.key) { <option [value]="o.key" [selected]="sort() === o.key">Ordenar por {{ o.label.toLowerCase() }}</option> }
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
                      <span class="rank-meta">Sem concurso: {{ pc(pct(y.direct, base(y))) }} dos contratos, {{ pc(pct(y.directEuros, baseEuros(y))) }} do dinheiro · +{{ eur(m.rises.exceedsEuros) }} depois de assinar</span>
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
    .mins .rank-row { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 7em; grid-template-areas: "who bar value"; padding: 11px 6px; }
    .mins .rank-row > .vs-bar { grid-area: bar; }
    .mins .rank-value { font-variant-numeric: normal; }
    /* An opened row arriving from a link lands under the sticky filter bar, not behind it. */
    .mins .rank-row { scroll-margin-top: calc(var(--header-h, 0px) + 84px); }
    /* The chart: name (with its theme square) and the share without a tender, the split bar, the amount. Every bar starts at one x. */
    .mbars .hbar { grid-template-columns: minmax(0, 24em) minmax(0, 1fr) 6.5em; padding: 6px 8px; margin-left: -8px; border: 0; border-radius: 6px; background: none; font: inherit; text-align: left; }
    .mbars .hbar-label { display: grid; gap: 1px; font-weight: 600; }
    .mbars .hbar-label .nm { display: inline-flex; align-items: baseline; gap: 6px; }
    .mbars .hbar-label small { font-size: 12.5px; font-weight: 400; color: var(--muted); }
    .mbars .sq { flex: none; width: 9px; height: 9px; border-radius: 2px; transform: translateY(-1px); }
    .mbars .hbar-track { height: 12px; }
    .mbars .hbar-track > i.split { display: flex; overflow: hidden; background: var(--none); }
    .mbars .split > b { display: block; height: 100%; flex: none; }
    .mbars .split > b.ok { background: var(--amount); }
    .mbars .split > b.no { min-width: 2px; background: var(--kind-2); box-shadow: -2px 0 0 var(--surface), 2px 0 0 var(--surface); }
    .mbars .hbar-n { font-variant-numeric: normal; }
    .wk-legend i.sz { background: var(--amount); } .wk-legend i.dir { background: var(--kind-2); } .wk-legend i.fw { background: var(--none); }
    /* Themed bars darken on hover and when open, as everywhere else: they never turn the site green. */
    .mins .rank-row:is(:hover, [aria-expanded="true"]) .vs-bar > .fill { filter: brightness(.88); }
    @media (max-width: 560px) { .mbars .hbar { grid-template-columns: minmax(0, 1fr) auto; margin: 0; padding: 8px 0; } }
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
    .mini .rank-bar i { background: var(--amount); }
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
  private readonly router = inject(Router);
  /** ?governo= acores | madeira; ?abrir= the ministry's name. */
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => ({ governo: p.get('governo') ?? '', abrir: p.get('abrir'), q: p.get('q') ?? '' }))), { initialValue: { governo: '', abrir: null as string | null, q: '' } });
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
  /** Narrowing the list: by name (in the address, ?q=, as Entidades), by size (contracts of the year), ordered by one number. */
  readonly q = computed(() => this.params().q);
  setQ(v: string): void { this.go({ q: v.trim() ? v : null }); }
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
  reset(): void {
    const q = this.clear();
    void this.router.navigate([], { queryParams: { ...q, ...(this.themeOn() && !this.themeFixed() ? themeQuery(NO_THEME_FILTER, false) : {}) }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  readonly sortLabel = computed(() => 'por ' + this.sorts.find(o => o.key === this.sort())!.label.toLowerCase());
  readonly eur = eurS;
  readonly nf = nf;
  readonly pc = pc;
  readonly pct = pct;
  readonly base = base;
  readonly baseEuros = baseEuros;
  readonly themeRule = THEME_RULE;
  /** A ministry's colour: the theme of the budget area it runs (themes.ts), as on Orçamento; grey with none (joint, regional). */
  readonly color = ministryColor;
  private themeOf(name: string) { const a = ministryArea(name); return a ? areaTheme(a) : null; }
  /** The keys under the chart and over the list: only the themes their bars show. */
  readonly chartKey = computed(() => themeKey(this.cols().map(c => this.themeOf(c.name))));
  readonly listKey = computed(() => themeKey(this.shownRows().map(m => this.themeOf(m.name))));

  private readonly title = pageTitle(() => 'Contratos: quem contrata, por ministério',
    () => 'Quanto contratou cada ministério em contratos públicos, quanto foi sem concurso, quantos concursos tiveram um só concorrente e quanto ficou mais caro depois de assinado. Do Portal BASE e do SIOE.');

  readonly region = computed((): Region => REGIONS.some(r => r.key === this.params().governo) ? this.params().governo as Region : 'republica');
  readonly opened = computed(() => this.params().abrir);
  /** Rows of bodies under two or three ministries ("A / B"), listed apart from the ministries themselves. */
  readonly joint = computed(() => this.rows().filter(m => m.name.includes(' / ')).length);
  /** Arriving with a ministry already open (?abrir=, from a bar on the Finanças card): once the list is drawn, go to it. */
  private arrived = false;
  private readonly arrive = effect(() => {
    if (!this.file() || this.arrived) return;
    this.arrived = true;
    // The opened row itself, under the sticky filter bar (scroll-margin), so the reader sees its name and what it opened.
    if (untracked(this.opened)) setTimeout(() => document.querySelector('.mins .rank-row[aria-expanded="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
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
  /** The bar's own filters; the search lives in the address, so it goes in the same navigation as whatever comes next. */
  clear(): { q: null } { this.size.set(''); this.sort.set('valor'); return { q: null }; }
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
  /** One bar per ministry (the 12 that contracted most): its length the amount, split into with a tender or another procedure and by direct award. */
  readonly cols = computed(() => {
    // Under a theme only its ministries (docs/design.md §6.6).
    const mins = this.list().filter(m => !m.name.includes(' / ') && this.inTheme(m.name)).slice(0, 12);
    const raw = mins.map(m => {
      const y = this.head(m);
      const label = m.name.replace(/^(Ministério|Secretaria Regional) d[aeo]s? /, '');
      return { name: m.name, label: label.charAt(0).toUpperCase() + label.slice(1), color: ministryColor(m.name), total: y.euros, top: eurS(y.euros),
        ok: y.euros > 0 ? 100 * (baseEuros(y) - y.directEuros) / y.euros : 0, no: y.euros > 0 ? 100 * y.directEuros / y.euros : 0,
        sub: `sem concurso: ${pc(pct(y.directEuros, baseEuros(y)))} do dinheiro, ${pc(pct(y.direct, base(y)))} dos contratos` };
    });
    const max = Math.max(1, ...raw.map(c => c.total));
    return raw.map(c => ({ ...c, w: 100 * c.total / max }));
  });
  /** A bar of the chart: the ministry opens under the chart, where the eye already is (on a phone too). */
  readonly peek = signal<string | null>(null);
  readonly peeked = computed(() => { const n = this.peek(); return n ? this.list().find(m => m.name === n) ?? null : null; });
  pickMinistry(name: string): void { this.peek.set(this.peek() === name ? null : name); }
  /** "Ver na lista": the same ministry opened in the list below. */
  openInList(name: string): void {
    this.peek.set(null);
    this.go({ ...this.clear(), abrir: this.opened() === name ? null : name });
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

  go(q: { governo?: string | null; abrir?: string | null; q?: string | null }): void {
    this.cat.set(null);
    this.more.set([]);
    void this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
