import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DerivedService } from '../../core/derived.service';
import { CategoriasFile } from '../../core/models/derived.models';
type Market = ReturnType<typeof marketsOf>['markets'][number];
import { pageTitle } from '../../core/page-title';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { InfoComponent } from '../../core/info.component';
import { fold } from '../../core/text';
import { BarItem, BarsComponent } from '../../shared/viz/bars.component';
import { FLOW_REST, FlowComponent, FlowLink, FlowNode } from '../../shared/viz/flow.component';
import { norm } from '../../shared/viz/viz.util';
import { nf } from '../barometro/barometro.util';
import { CategoryDetailComponent } from './category-detail.component';
import { CONTRATOS_TABS, FinHeadComponent } from './fin-head.component';
import { FinCount, FinCountsComponent } from './fin-counts.component';
import { FinNextComponent } from './fin-next.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { LENSES, Lens, LensKey, Nation, categoryReceipts, findings, lensOf, marketsOf } from './categoria.util';
import { eurS, catShort } from './fin-format';
import { LIST_PAGE } from '../../core/list-page';
import { ThemePickComponent } from '../../shared/theme-pick.component';

/** "acima de todas as categorias", "acima da mediana": the preposition joins the article. */
const joinDe = (w: string, ref: string): string => ref.startsWith('a ') ? `${w} da ${ref.slice(2)}` : ref.startsWith('o ') ? `${w} do ${ref.slice(2)}` : `${w} de ${ref}`;
const above = (ref: string) => joinDe('acima', ref), below = (ref: string) => joinDe('abaixo', ref);
/** Rows shown before "Mostrar todas". */
const FOLD = LIST_PAGE;

/**
 * Categorias (/categorias): where the money goes, market by market. Four findings that join the figures (two categories hold half
 * the money; most contracts are without a tender but small; the wall at 20 000 €; what grew), then the 45 markets (CPV divisions)
 * in one list, read through one lens at a time (value, growth, no tender, one bidder, few companies, the wall) against all
 * categories. A row opens in place into its answers, who sells and who buys, and its biggest contracts; /categoria/:cpv has all
 * of it. The lens and the opened row are in the address (?ver=, ?abrir=), so a view can be shared.
 */
import { SwitchComponent } from '../../shared/switch.component';
@Component({
  selector: 'vp-categorias',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink, SourceChipComponent, CategoryDetailComponent, InfoComponent, FlowComponent, BarsComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, FilterSheetComponent, ThemePickComponent, SwitchComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head screen="contratos" [tabs]="tabs" active="categorias" [files]="[file()]">
        <ng-container top>
          <vp-fin-counts [items]="plain()" />
        </ng-container>
      </vp-fin-head>

      @if (data(); as d) {
        <!-- As "Os mais ativos" on /deputados: a tab per group, a button per number, the count and the tiles that open a set in the list, one bar per category. -->
        <section class="sec" aria-labelledby="h-ends">
          <div class="section-head">
            <h2 id="h-ends">Cada categoria <small>{{ d.nation.year }}, todos os compradores</small><vp-info label="Como ler este gráfico">Cada barra é uma categoria, com os contratos de {{ d.nation.year }} de todos os compradores públicos (ministérios, câmaras, empresas públicas e outros); só as que têm casos para medir. Clica numa barra para ver a categoria aqui mesmo, ou num número acima para ver essas categorias.</vp-info></h2>
            @if (file(); as f) { <vp-src [items]="receiptsFor(f)" title="Categorias de contratos públicos" /> }
          </div>
          <vp-switch label="Medir por" wide="chips" [options]="lensOptions" [value]="lens().key" (pick)="setLens($any($event))" />
          <div class="wk-sum">
            <p class="wk-when"><b>{{ bars().length }}</b> {{ bars().length === 1 ? 'categoria medida' : 'categorias medidas' }} · {{ lens().note(d.nation) }}</p>
            @if (tiles().length) {
              <div class="wk-tiles">
                @for (t of tiles(); track t.label) {
                  <button type="button" class="wk-tile" (click)="pickSubset(t)"><b [class.zero]="!t.codes.length">{{ t.codes.length }}</b><span>{{ t.label }}</span></button>
                }
              </div>
            }
          </div>
          <vp-bars [items]="bars()" [key]="lens().key" [selected]="opened()" [label]="'Categorias, ' + lens().label.toLowerCase()" hi="maior" lo="menor" (pick)="peekCat($event)" />
          @if (peekedRow(); as r) {
            @if (file(); as f) {
              <div class="panel open peek" role="region" [attr.aria-label]="r.m.name">
                <div class="peek-head"><h3>{{ r.m.name }}</h3><span class="peek-actions"><button type="button" class="link" (click)="toggleTo(r.m.code)">Ver na lista ›</button><button type="button" class="link" (click)="peek.set(null)">Fechar</button></span></div>
                <ng-container *ngTemplateOutlet="detail; context: { $implicit: r, d: d, f: f }" />
              </div>
            }
          }
          <ng-template #detail let-r let-d="d" let-f="f">
            <vp-flow [left]="fanOf(r.m).buy.left" [right]="fanOf(r.m).buy.right" [links]="fanOf(r.m).buy.links" leftCaption="Quem compra" rightCaption="" [height]="fanOf(r.m).buy.h" label="Quem compra esta categoria" (pick)="openParty($event.key)" />
            <vp-flow [left]="fanOf(r.m).sell.left" [right]="fanOf(r.m).sell.right" [links]="fanOf(r.m).sell.links" leftCaption="" rightCaption="Quem vende" [height]="fanOf(r.m).sell.h" label="Quem vende nesta categoria" (pick)="openParty($event.key)" />
            <vp-category-detail [market]="r.m" [nation]="d.nation" [file]="f" [page]="true" />
            <p class="go-on"><a routerLink="/mercado" [queryParams]="{ c: r.m.code }" fragment="contratos">Contratos desta categoria a terminar ›</a> <a routerLink="/concorrencia">Concorrência em todas as categorias ›</a></p>
          </ng-template>
        </section>

        <section class="sec" aria-label="Lista das categorias">
          <span id="lista" class="anchor"></span>
          <!-- The same bar on every Finanças list: search, narrowing, order, Limpar; pinned while the list scrolls. -->
          <div class="filter-bar"><vp-filter-sheet>
            <label class="search"><span class="sr-only">Procurar uma categoria ou código CPV</span>
              <input type="search" [value]="q()" (input)="setQ($any($event.target).value)" [placeholder]="phone ? 'Categoria ou código CPV' : 'Procurar uma categoria ou código CPV'" autocomplete="off">
            </label>
            <label><span class="sr-only">Tamanho</span>
              <select [value]="size()" (change)="size.set($any($event.target).value)">
                @for (s of sizes; track s.key) { <option [value]="s.key">{{ s.label }}</option> }
              </select>
            </label>
            <label><span class="sr-only">Ordenar por</span>
              <select (change)="dir.set($any($event.target).value)">
                <option value="desc" [selected]="dir() === 'desc'">Ordenar: maior primeiro</option>
                <option value="asc" [selected]="dir() === 'asc'">Ordenar: menor primeiro</option>
              </select>
            </label>
            <!-- The site's theme filter, switched off: CPV says what was bought, not what for (docs/design.md §6.6). -->
            <div class="theme-field"><span class="sr-only">Tema</span><vp-theme-pick [off]="true" /></div>
            @if (filtered()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
          </vp-filter-sheet></div>
          <p class="hits" role="status">
            <b>{{ ranked().length }}</b> {{ ranked().length === 1 ? 'categoria' : 'categorias' }}@if (filtered()) { de {{ d.markets.length }} } · por {{ lens().label.toLowerCase() }}@if (subset(); as sub) { · {{ sub.label }} }
            @if (opened() && !phone) { · <button type="button" class="link" (click)="toggle(opened()!)">Fechar a categoria aberta</button> }
          </p>
          <ol class="rank-list cats ph-list">
            @for (r of shown(); track r.m.code) {
              <li>
                <button type="button" class="rank-row" [id]="'row-' + r.m.code" [attr.aria-expanded]="opened() === r.m.code" [attr.aria-controls]="'cat-' + r.m.code" (click)="toggle(r.m.code)">
                  <span class="rank-who">
                    <span class="rank-name">{{ r.m.name }}<span class="caret" aria-hidden="true"></span></span>
                    <span class="rank-meta">{{ lens().meta(r.m) }}</span>
                  </span>
                  @if (r.v === null) {
                    <span class="few">poucos casos para medir</span>
                  } @else {
                    <span class="vs-bar" aria-hidden="true"><i class="fill" data-grow="x" [style.width.%]="r.pct" [style.background]="warnLens() ? 'var(--warn)' : null"></i>@if (r.tick !== null) { <i class="tick" [style.left]="'calc(' + r.tick + '% - 1.5px)'"></i> }</span>
                    <span class="rank-value">{{ lens().text(r.v) }}</span>
                  }
                </button>
                @if (opened() === r.m.code && file(); as f) {
                  <div class="panel open" [id]="'cat-' + r.m.code">
                    <ng-container *ngTemplateOutlet="detail; context: { $implicit: r, d: d, f: f }" />
                  </div>
                }
              </li>
            }
          </ol>
          @if (!filtered() && ranked().length > fold) {
            <button type="button" class="more" (click)="all.set(!all())">{{ all() ? 'Ver só as ' + fold : 'Ver todas as ' + ranked().length }}</button>
          }
          @if (!ranked().length) { <p class="hint">Nenhuma categoria com estes filtros.</p> }
        </section>
      } @else if (file() === null) {
        <p class="hint">As categorias de contratos não estão disponíveis.</p>
      } @else {
        <p class="hint" data-loading>A carregar…</p>
      }

      <vp-fin-next screen="contratos">Fontes: Portal BASE (contratos por código CPV).</vp-fin-next>
    </div>
  `,
  styleUrl: './rows.phone.css',
  styles: `
    :host { display: block; }
    .filter-bar .theme-field { flex: 0 1 260px; min-width: 0; }
    .peek { display: grid; gap: 14px; margin-top: 14px; }
    .peek-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .peek-head h3 { margin: 0; font-size: 17px; color: var(--ink); }
    .peek-actions { display: flex; gap: 16px; white-space: nowrap; }
    .link { font: 600 13px var(--sans); color: var(--green); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
    .go-on { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 0; font-size: 14px; font-weight: 600; }
    .cats .rank-row { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 6.5em; grid-template-areas: "who bar value"; padding: 11px 6px; }
    .cats .rank-name { line-height: 1.35; }
    /* An opened row arriving from a link lands under the sticky filter bar, not behind it. */
    .cats .rank-row { scroll-margin-top: calc(var(--header-h, 0px) + 84px); }
    .cats .rank-row > .vs-bar { grid-area: bar; }
    /* No tabular digits on money and shares: in this font they widen the comma ("8 , 7"). */
    .cats .rank-value { font-variant-numeric: normal; }
    .cats .few { grid-column: bar / value; font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) {
      .cats .rank-row { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "who value" "bar bar"; }
      /* Phone: 45 bars of a long tail are a smear; the tiles above and the ranked list below say the same. */
      vp-bars { display: none; }
      .cats .few { grid-column: 1 / -1; }
      .go-on { display: grid; gap: 0; }
      .go-on a { display: flex; align-items: center; min-height: 44px; border-top: 1px solid var(--line); }
    }
  `
})
export class CategoriasComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly derived = inject(DerivedService);
  readonly all = signal(false);
  /** A phone gets a shorter search placeholder (the long one is cut mid-word). */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  /** Narrowing the list: by size (contracts in the year) and by direction; the lens and the opened row live in the address. */
  readonly size = signal('');
  readonly dir = signal<'desc' | 'asc'>('desc');
  readonly sizes = [{ key: '', label: 'Todos os tamanhos' }, { key: '30', label: '30 ou mais contratos' }, { key: '1000', label: '1 000 ou mais contratos' }, { key: '10000', label: '10 000 ou mais contratos' }];
  /** A set of categories picked from a tile above the chart: no control of its own, cleared by Limpar filtros. */
  readonly subset = signal<{ label: string; codes: string[] } | null>(null);
  readonly filtered = computed(() => !!(this.q().trim() || this.size() || this.dir() !== 'desc' || this.subset()));
  /** The two sets the summary line opens: above and below the reference, or (for value) the few that hold half the money. */
  readonly tiles = computed((): { label: string; codes: string[] }[] => {
    const d = this.data(), l = this.lens();
    if (!d) return [];
    const rows = d.markets.map(m => ({ m, v: l.value(m) })).filter(r => r.v !== null).sort((a, b) => b.v! - a.v!);
    if (l.key === 'valor') {
      const half: string[] = []; let sum = 0;
      for (const r of rows) { if (sum >= d.nation.euros / 2) break; half.push(r.m.code); sum += r.v!; }
      return [{ label: 'com metade do dinheiro', codes: half }, { label: 'com menos de 1% cada', codes: rows.filter(r => (r.m.ofTotal ?? 0) < 1).map(r => r.m.code) }];
    }
    const ref = l.ref(d.nation);
    if (l.key === 'crescimento') return [{ label: 'cresceram', codes: rows.filter(r => r.v! > 0).map(r => r.m.code) }, { label: 'caíram', codes: rows.filter(r => r.v! < 0).map(r => r.m.code) }];
    return ref === null ? [] : [
      { label: above(l.refLabel), codes: rows.filter(r => r.v! > ref).map(r => r.m.code) },
      { label: below(l.refLabel), codes: rows.filter(r => r.v! <= ref).map(r => r.m.code) }
    ];
  });
  pickSubset(t: { label: string; codes: string[] }): void {
    this.clear();
    this.subset.set({ label: t.codes.length + ' ' + t.label, codes: t.codes });
    this.jump();
  }
  /** The search, in the address (?q=, as Entidades), so a filtered list can be shared and Back keeps it. */
  readonly q = computed(() => this.params().q);
  setQ(v: string): void { void this.router.navigate([], { queryParams: { q: v.trim() ? v : null }, queryParamsHandling: 'merge', replaceUrl: true }); }
  readonly lensOptions = LENSES.map(l => ({ key: l.key, label: l.label }));
  readonly nf = nf;
  readonly eur = eurS;
  readonly lenses = LENSES;
  readonly fold = FOLD;
  /** The key numbers, as Deputados has them: the year's money in contracts and the categories. */
  readonly plain = computed((): FinCount[] => {
    const d = this.data();
    if (!d) return [];
    return [
      { n: eurS(d.nation.euros), label: `Contratos de todos os compradores, ${d.nation.year}`, info: `Todos os contratos públicos de ${d.nation.year} no Portal BASE, de todos os compradores: ministérios, câmaras, regiões, empresas públicas e outros (por isso é mais do que a soma dos ministérios). É o preço ao assinar, não o que já foi pago.` },
      { n: nf(d.markets.length), label: 'Categorias', info: 'As divisões do vocabulário comum dos contratos públicos (CPV, 2 dígitos): o que o Estado compra.' }
    ];
  });
  readonly tabs = CONTRATOS_TABS;
  /** A national rate as its lens writes it ("62%"), or a dash. */
  rate(key: LensKey, v: number | null): string { return v === null ? '—' : lensOf(key).text(v); }

  private readonly title = pageTitle(
    () => 'Contratos: em quê, por categoria',
    () => 'As 45 categorias de contratos públicos: quanto se contratou em cada uma, quanto cresceu, quanto foi sem concurso e com um só concorrente, quem vende e quem compra. Do Portal BASE, com a fonte de cada número.'
  );

  readonly file = toSignal(this.derived.categorias$);
  private readonly barometro = toSignal(this.derived.barometro$);
  private readonly params = toSignal(this.route.queryParamMap.pipe(map(p => ({ ver: p.get('ver'), abrir: p.get('abrir'), q: p.get('q') ?? '' }))), { initialValue: { ver: null, abrir: null, q: '' } });
  /** Arriving with a category open (?abrir=, a shared link or /categoria/:cpv): once the list is drawn, its row is put on screen. */
  private arrived = false;
  private readonly arrive = effect(() => {
    if (!this.data() || this.arrived) return;
    this.arrived = true;
    const code = untracked(this.opened);
    if (code) setTimeout(() => document.getElementById('row-' + code)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  });

  readonly data = computed(() => { const f = this.file(); return f ? marketsOf(f, this.barometro()) : null; });
  readonly keyFindings = computed(() => { const d = this.data(); return d ? findings(d.markets, d.nation) : []; });
  readonly lens = computed((): Lens => lensOf(this.params().ver));
  readonly opened = computed(() => this.params().abrir);

  /** Every category by the lens's number, largest first; those it cannot measure last, by value. */
  readonly ranked = computed(() => {
    const d = this.data(), l = this.lens();
    if (!d) return [];
    const words = fold(this.q()).split(' ').filter(Boolean);
    const min = Number(this.size()) || 0, up = this.dir() === 'asc' ? -1 : 1;
    const sub = this.subset();
    const rows = d.markets.filter(m => (!sub || sub.codes.includes(m.code)) && m.y.contracts >= min && words.every(w => fold(m.name).includes(w) || m.code.startsWith(w))).map(m => ({ m, v: l.value(m) }));
    const measured = rows.filter(r => r.v !== null).sort((a, b) => up * (b.v! - a.v!) || b.m.euros - a.m.euros);
    const rest = rows.filter(r => r.v === null).sort((a, b) => b.m.euros - a.m.euros);
    const ref = l.ref(d.nation);
    const max = Math.max(1e-9, ...measured.map(r => Math.max(0, r.v!)), ref ?? 0);
    return [...measured, ...rest].map(r => ({ ...r, pct: r.v === null ? 0 : 100 * Math.max(0, r.v) / max, tick: ref === null ? null : 100 * Math.max(0, ref) / max }));
  });
  /** The first rows, or all; an opened row further down is always shown. */
  readonly shown = computed(() => {
    const list = this.ranked(), open = this.opened();
    if (this.all() || this.filtered()) return list;
    const head = list.slice(0, FOLD);
    const extra = open && !head.some(r => r.m.code === open) ? list.filter(r => r.m.code === open) : [];
    return [...head, ...extra];
  });

  /** Lenses that read a rate to be looked at twice (not value, not growth): the map and the list turn from green to brick. */
  readonly warnLens = computed(() => !['valor', 'crescimento'].includes(this.lens().key));
  /** One bar per measured category, in the list's order and under its filters. */
  readonly bars = computed((): BarItem[] => this.ranked().filter(r => r.v !== null).map(r => ({
    key: r.m.code, label: catShort(r.m.code, r.m.name), value: Math.max(0, r.v!), text: this.lens().text(r.v!), sub: this.lens().meta(r.m) || undefined, color: this.warnLens() ? 'var(--warn)' : undefined
  })));
  /** A card row (or a ribbon): the category opens in the list below, the filters that would hide it let go. */
  toggleTo(code: string): void {
    if (this.opened() !== code) this.clear();
    this.toggle(code);
    if (this.opened() !== code) setTimeout(() => document.getElementById('cat-' + code)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }
  clear(): void { if (this.q()) this.setQ(''); this.size.set(''); this.dir.set('desc'); this.subset.set(null); }
  /** A name opens its page; the grey «Todos os outros» takes the reader to the lists under the flows (the ten biggest of each side). */
  openParty(nif: string): void {
    if (nif === 'outros') { const code = this.opened(); setTimeout(() => document.querySelector(`#cat-${code} vp-category-detail`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); return; }
    const row = this.openedRow(), c = row?.m.c;
    const p = [...(c?.topBuyers ?? []), ...(c?.topSuppliers ?? [])].find(x => x.nif === nif);
    if (p?.linked) void this.router.navigate(['/entidade', nif]);
  }
  /** Who buys (left, into the category) and who sells (the category, out to the right): by amount only, plain ribbons, a name opens its page. */
  private readonly fans = new WeakMap<object, ReturnType<CategoriasComponent['buildFan']>>();
  /** The flows of one category (the list's opened one, or the one picked on the chart): built once per category. */
  fanOf(m: Market): ReturnType<CategoriasComponent['buildFan']> {
    let f = this.fans.get(m);
    if (!f) { f = this.buildFan(m); this.fans.set(m, f); }
    return f;
  }
  readonly peek = signal<string | null>(null);
  readonly peekedRow = computed(() => this.ranked().find(r => r.m.code === this.peek()) ?? null);
  /** A bar: the category opens under the chart, where the eye already is. */
  peekCat(code: string): void { this.peek.set(this.peek() === code ? null : code); }
  private buildFan(m: Market) {
    const c = m.c, label = m ? catShort(m.code, m.name) : '';
    const empty = { left: [] as FlowNode[], right: [] as FlowNode[], links: [] as FlowLink[], h: 200 };
    if (!c) return { buy: empty, sell: empty };
    const side = (list: typeof c.topBuyers, mine: 'l' | 'r') => {
      const rows = list.filter(x => (x.euros ?? 0) > 0).slice(0, 6);
      // The category's own bar is its whole year: what the 6 named ones do not hold goes to one grey "Todos os outros" node.
      const total = m!.euros ?? 0, rest = Math.max(0, total - rows.reduce((t, x) => t + (x.euros ?? 0), 0));
      const me: FlowNode = { key: 'cat', label, value: total, text: eurS(total) };
      const them = rows.map((x): FlowNode => ({ key: x.nif ?? x.name ?? '', label: x.name ?? '', value: x.euros ?? 0, text: eurS(x.euros ?? 0), sub: `${nf(x.contracts ?? 0)} ${x.contracts === 1 ? 'contrato' : 'contratos'}` }));
      if (rest > 0) them.push({ key: 'outros', label: 'Todos os outros', value: rest, text: eurS(rest), color: FLOW_REST });
      const links = them.map((x): FlowLink => ({ l: mine === 'r' ? x.key : 'cat', r: mine === 'r' ? 'cat' : x.key, value: x.value, tone: 0, color: x.key === 'outros' ? FLOW_REST : undefined }));
      return { left: mine === 'r' ? them : [me], right: mine === 'r' ? [me] : them, links, h: Math.min(380, 90 + 40 * rows.length) };
    };
    return { buy: side(c.topBuyers, 'r'), sell: side(c.topSuppliers, 'l') };
  }
  readonly openedRow = computed(() => this.ranked().find(r => r.m.code === this.opened()) ?? null);
  pickTile(key: string): void {
    if (key === '__rest') { setTimeout(() => document.querySelector('.cats')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); return; }
    this.toggle(key);
    if (this.opened() !== key) setTimeout(() => document.getElementById('cat-' + key)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  }

  receiptsFor = (f: CategoriasFile) => categoryReceipts(f, ['totals', 'direct', 'topShare', 'wall'], 'Categorias de contratos', `${f.divisions.length} categorias`);

  setLens(key: LensKey): void {
    this.subset.set(null);
    void this.router.navigate([], { queryParams: { ver: key === 'valor' ? null : key }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  toggle(code: string): void {
    void this.router.navigate([], { queryParams: { abrir: this.opened() === code ? null : code }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** A finding's link: the list, scrolled into view, with the finding's category open. */
  jump(): void {
    setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
}
