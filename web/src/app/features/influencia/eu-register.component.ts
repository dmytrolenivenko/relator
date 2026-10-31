import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { InfluenceService } from '../../core/influence.service';
import { InfoComponent } from '../../core/info.component';
import { EuRegistrant } from '../../core/models/influence.models';
import { pageTitle } from '../../core/page-title';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinHeadComponent } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/text';
import { RevealDirective } from '../../shared/reveal.directive';
import { LobbyNoteComponent } from './lobby-note.component';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { ThemePickComponent } from '../../shared/theme-pick.component';
import { ORG_TYPE_RULE, euType, orgColor, orgTypeKey } from '../../core/org-types';
import { PAGE, counted, euPt, euUrl, moneyShort, moneyText, nf, ownTap, phoneSignal, ptDate } from './influencia.util';

/** "0.75" → "0,75". */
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
  imports: [InfoComponent, SourceChipComponent, RevealDirective, LobbyNoteComponent, FinHeadComponent, FinCountsComponent, FinNextComponent, FilterSheetComponent, ThemePickComponent, SwitchComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head section="influencia" screen="registo-ue" [files]="[file()]">
        <span lede>O que as organizações com sede em Portugal declaram em Bruxelas: interesses, pessoas, custos e clientes.</span>
        <ng-container top>@if (counts(); as c) { <vp-fin-counts [items]="c" /> }</ng-container>
      </vp-fin-head>
    @if (file(); as f) {
      <!-- As "Quem mais compra e vende" on /entidades: buttons, the count and the tiles that open a set in the list, one bar per name. -->
      <section class="sec" aria-labelledby="h-top">
        <div class="section-head">
          <h2 id="h-top">Por categoria <small>último ano encerrado</small></h2>
          <vp-src [items]="totalItems()" title="Registo de Transparência da UE nesta página" />
        </div>
        <vp-switch label="Medir por" wide="chips" [options]="measureOptions" [value]="measure()" (pick)="setMeasure($any($event))" />
        <div class="wk-sum">
          <p class="wk-when"><b>{{ nf(ranked().length) }}</b> {{ measure() === 'custos' ? 'declaram custos de lobby' : 'declaram pessoas envolvidas' }}@if (concentration(); as c) { · as 10 maiores têm <b>{{ c }}%</b> {{ measure() === 'custos' ? 'dos custos' : 'das pessoas' }} }</p>
          <div class="wk-tiles">
            <button type="button" class="wk-tile" (click)="pickTop(10)"><b>10</b><span>com mais {{ unit() }}</span></button>
            <button type="button" class="wk-tile" (click)="pickTop(50)"><b>50</b><span>com mais {{ unit() }}</span></button>
          </div>
        </div>
        <ol class="hbars cat-bars" vpReveal [attr.aria-label]="measure() === 'custos' ? 'Custos declarados por categoria' : 'Pessoas declaradas por categoria'">
          @for (c of byCategory(); track c.key) {
            <li><button type="button" class="hbar" [class.on]="c.on" [attr.aria-pressed]="c.on" [style.--bar]="c.color" (click)="pickCategory(c.key)">
              <span class="hbar-label">{{ c.label }} <small>{{ nf(c.n) }} {{ c.n === 1 ? 'organização' : 'organizações' }}</small></span>
              <span class="hbar-track"><i [style.width.%]="c.w"></i></span>
              <span class="hbar-n">{{ c.text }}</span>
            </button></li>
          }
        </ol>
        <p class="ot-key">@for (k of barKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }</p>
        <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada barra é uma categoria do registo: a soma {{ measure() === 'custos' ? 'dos custos de representação de interesses que as suas organizações declaram no último ano encerrado (de um intervalo conta o valor mais baixo; de «até X», o próprio X)' : 'das pessoas envolvidas na representação de interesses que as suas organizações declaram' }}, e quantas declaram. Declarado pela própria organização. Clica numa barra para ver essas organizações na lista, ou num número acima para ver as que mais declaram. {{ orgTypeRule }}</vp-info></p>
      </section>

      <span id="lista" class="anchor"></span>
      <div class="filter-bar"><vp-filter-sheet>
        <label class="search"><span class="sr-only">Procurar organização ou cliente</span>
          <input type="search" autocomplete="off" [value]="query()" (input)="set(query, $any($event.target).value)" [placeholder]="phone() ? 'Procurar organização' : 'Procurar organização, sigla ou cliente — ex.: Galp, APED, consultoria'">
        </label>
        <label><span class="sr-only">Categoria</span>
          <select (change)="set(category, $any($event.target).value)">
            <option value="" [selected]="!category()">Todas as categorias</option>
            @for (c of categories(); track c.value) { <option [value]="c.value" [selected]="category() === c.value">{{ c.label }} ({{ c.count }})</option> }
          </select>
        </label>
        <label><span class="sr-only">Área de interesse</span>
          <select (change)="set(interest, $any($event.target).value)">
            <option value="" [selected]="!interest()">Todas as áreas de interesse</option>
            @for (c of interests(); track c.value) { <option [value]="c.value" [selected]="interest() === c.value">{{ c.label }} ({{ c.count }})</option> }
          </select>
        </label>
        <!-- No official link from a registrant to a subject (docs/design.md §6.6): the theme control is here, switched off, with its line. -->
        <div class="theme-field"><span class="theme-label sr-only">Tema</span><vp-theme-pick [off]="true" /></div>
        @if (active()) { <button type="button" class="reset" (click)="reset()">Limpar filtros</button> }
      </vp-filter-sheet></div>

      <section class="sec" aria-label="Lista">
      <p class="hits" role="status"><b>{{ nf(filtered().length) }}</b> {{ filtered().length === 1 ? 'organização' : 'organizações' }}@if (active()) { de {{ nf(f.rows.length) }} }@if (top()) { · as {{ top() }} com mais {{ unit() }} }
        <vp-src [items]="shownItems()" title="Organizações com estes filtros" />
        <vp-info label="Sobre esta lista">Os dados são declarados por cada organização e publicados pela Comissão Europeia. As categorias, as áreas de interesse e o que cada organização representa estão nos termos da versão portuguesa do registo; o resto (nome, forma jurídica, clientes) nas palavras de cada organização. Ficam de fora as pessoas singulares (trabalhadores por conta própria), as moradas, os telefones e os nomes das pessoas. O número do registo não é um NIF: estas organizações não se ligam às páginas de Finanças.</vp-info></p>
      <vp-lobby-note>É o registo de Bruxelas. O registo português (RTRI) funciona por inteiro a partir de 1 de janeiro de 2027, com clientes, rendimentos e apoios públicos declarados.</vp-lobby-note>

      <ul class="items">
        @for (r of shown(); track r.id) {
          <!-- On a phone the row is its category, its name and one line of what it declares; a tap opens the rest in place. -->
          <li [class.tap]="phone()" [class.on]="phone() && opened().has(r.id)" [attr.tabindex]="phone() ? 0 : null" [attr.aria-expanded]="phone() ? opened().has(r.id) : null"
            (click)="phone() && ownTap($event) && toggle(r.id)" (keydown.enter)="phone() && ownTap($event) && toggle(r.id)">
            <p class="item-meta"><b class="cat"><i class="ot-dot" [style.background]="typeColor(r.category)" [title]="typeLabel(r.category)"></i>{{ euPt(r.category) }}</b>@if (r.form) { <span class="reg">{{ r.form }}</span> }<span class="reg">N.º {{ r.id }}</span>
              @if (r.registered) { <span class="reg">Inscrita a {{ ptDate(r.registered) }}</span> }
              @if (r.updated) { <span class="reg">Atualizada a {{ ptDate(r.updated) }}</span> }
            </p>
            <p class="who">{{ r.name }}@if (r.acronym && r.acronym !== r.name) { <span class="sep" aria-hidden="true">·</span><span>{{ r.acronym }}</span> }</p>
            @if (phone()) {
              @if (sum(r); as s) { <p class="sum">{{ s }}</p> }
              <p class="reg-ph">@if (r.form) { {{ r.form }} · }N.º {{ r.id }}@if (r.registered) { · inscrita a {{ ptDate(r.registered) }} }@if (r.updated) { · atualizada a {{ ptDate(r.updated) }} }</p>
            }
            <dl class="facts">
              @if (yearText(r); as y) { <div><dt>Ano declarado</dt><dd>{{ y }}</dd></div> }
              @if (money(r.costs); as m) { <div><dt>Custos de representação</dt><dd>{{ m }}</dd></div> }
              @if (money(r.revenue); as m) { <div><dt>Receitas anuais</dt><dd>{{ m }}</dd></div> }
              @if (money(r.budget); as m) { <div><dt>Orçamento total</dt><dd>{{ m }}</dd></div> }
              @if (r.people != null) { <div><dt>Pessoas envolvidas</dt><dd>{{ dec(r.people) }}@if (r.fte != null) { (equivalente a {{ dec(r.fte) }} a tempo inteiro) }</dd></div> }
              @if (r.ep) { <div><dt>Acessos ao Parlamento Europeu</dt><dd>{{ r.ep }}</dd></div> }
            </dl>
            @if (r.represents) { <p class="note">{{ euPt(r.represents) }}</p> }
            @if (r.interests.length) {
              @let cap = phone() ? 2 : 6;
              @if (unfolded().has(r.id) || r.interests.length <= cap) {
                <p class="tags">@for (i of r.interests; track i) { <span>{{ euPt(i) }}</span> }</p>
              } @else {
                <p class="tags">@for (i of r.interests.slice(0, cap); track i) { <span>{{ euPt(i) }}</span> }
                  <button type="button" class="clamp-toggle" (click)="unfold(r.id)">{{ phone() ? '+' : 'Mais ' }}{{ r.interests.length - cap }}</button></p>
              }
            }
            @if (r.clients.length) {
              <div class="pair">
                <div><h3>Clientes declarados ({{ r.clients.length }})</h3>
                  <ul>@for (c of r.clients; track $index) { <li>{{ c.name }}@if (money(c.revenue); as m) { <span class="d"> · {{ m }}</span> }@if (c.about) { <span class="d"> · {{ c.about }}</span> }</li> }</ul>
                </div>
              </div>
            }
            @if (r.intermediaries.length) {
              <div class="pair">
                <div><h3>Consultoras contratadas ({{ r.intermediaries.length }})</h3>
                  <ul>@for (c of r.intermediaries; track $index) { <li>{{ c.name }}@if (money(c.cost); as m) { <span class="d"> · {{ m }}</span> }</li> }</ul>
                </div>
              </div>
            }
            @if (r.grants.length) {
              <div class="pair">
                <div><h3>Financiamento da UE declarado ({{ r.grants.length }})</h3>
                  <ul>@for (g of r.grants; track $index) { <li>{{ g.from }}@if (money(g.amount); as m) { <span class="d"> · {{ m }}</span> }</li> }</ul>
                </div>
              </div>
            }
            <p class="item-links">
              <a [href]="url(r.id)" target="_blank" rel="noopener">Página no registo ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a>
              @if (site(r.web); as w) { <a [href]="w" target="_blank" rel="noopener nofollow">Sítio da organização ↗<span class="sr-only"> (abre noutro separador)</span></a> }
            </p>
          </li>
        } @empty {
          <li class="empty">Nenhuma organização com estes filtros. <button type="button" class="reset" (click)="reset()">Limpar filtros</button></li>
        }
      </ul>
      @if (filtered().length > limit()) {
        <button type="button" class="more" (click)="limit.set(limit() + page)">Ver mais {{ nf(min(page, filtered().length - limit())) }}<span>faltam {{ nf(filtered().length - limit()) }}</span></button>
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
    .reg-ph { margin: 0; font-size: 13px; color: var(--muted); }
    /* The type of organisation (core/org-types.ts): the bars' fill, a dot before each row's category, the key under the chart. */
    .cat { display: inline-flex; align-items: center; gap: 6px; }
    .ot-dot { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    .cat-bars { margin-top: 12px; }
    .cat-bars .hbar-label small { font-size: 12px; font-weight: 400; color: var(--muted); white-space: nowrap; }
    .cat-bars .hbar.on .hbar-label { color: var(--green); font-weight: 600; }
    .cat-bars .hbar-n { white-space: nowrap; }
    .cat-bars .hbar { grid-template-columns: minmax(0, 1.4fr) minmax(60px, 1fr) 6.5em; } /* a fixed last column: every row's bar starts and ends in the same place */
    .ot-key { margin: 6px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 11.5px; color: var(--muted); }
    .ot-key span { display: inline-flex; align-items: center; gap: 5px; }
    .ot-key i { width: 8px; height: 8px; border-radius: 2px; flex: none; }
    @media (max-width: 560px) {
      .items .item-meta { margin: 0; }
      .items .item-meta .reg { display: none; }
      .items .who { font-size: 16px; }
      .sum { margin: 0; font-size: 13px; color: var(--muted); }
      /* Opened, the facts say it in full; the register's own data closes the detail, just above its links. */
      .items > li.on > .sum { display: none; }
      .items > li.on > .reg-ph { order: 1; }
      .items > li.on > .item-links { order: 2; }
      .facts dd { font-size: 14.5px; }
    }
  `
})
export class EuRegisterComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly file = toSignal(inject(InfluenceService).eu$);
  readonly nf = nf;
  readonly ptDate = ptDate;
  readonly dec = dec;
  readonly money = moneyText;
  readonly euPt = euPt;
  readonly page = PAGE;

  private readonly params = this.route.snapshot.queryParamMap;
  readonly query = signal(this.params.get('q') ?? '');
  readonly category = signal(this.params.get('categoria') ?? '');
  readonly interest = signal(this.params.get('interesse') ?? '');
  readonly limit = signal(PAGE);
  readonly filtersOpen = signal(false);

  private readonly rows = computed(() => this.file()?.rows ?? []);
  private readonly haystack = computed(() => new Map(this.rows().map(r =>
    [r.id, fold([r.name, r.acronym, r.id, ...r.clients.map(c => c.name), ...r.intermediaries.map(c => c.name)].filter(Boolean).join(' '))])));
  /** A select's options: the register's term as the value (the address), its Portuguese as the label, A to Z by the label. */
  private readonly labelled = (xs: string[]) => counted(xs).map(c => ({ ...c, label: euPt(c.value) })).sort((a, b) => a.label.localeCompare(b.label, 'pt'));
  readonly categories = computed(() => this.labelled(this.rows().map(r => r.category)));
  readonly interests = computed(() => this.labelled(this.rows().flatMap(r => r.interests)));

  readonly active = computed(() => [!!this.query().trim(), !!this.category(), !!this.interest(), !!this.top()].filter(Boolean).length);
  readonly filtered = computed(() => {
    const q = fold(this.query().trim()), hay = this.haystack();
    // A tile: the N that declare most, in that order.
    const base = this.top() ? this.ranked().slice(0, this.top()) : this.rows();
    return base.filter(r =>
      (!q || hay.get(r.id)!.includes(q)) && (!this.category() || r.category === this.category()) && (!this.interest() || r.interests.includes(this.interest())));
  });
  readonly shown = computed(() => this.filtered().slice(0, this.limit()));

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
  readonly ranked = computed(() => this.rows().filter(r => this.value(r) > 0).sort((a, b) => this.value(b) - this.value(a) || a.name.localeCompare(b.name, 'pt')));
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
  typeColor(category: string): string { return orgColor(euType(category)); }
  typeLabel(category: string): string { return euType(category)?.label ?? 'Sem tipo'; }
  readonly concentration = computed(() => {
    const all = this.ranked().reduce((s, r) => s + this.value(r), 0);
    return all ? Math.round(100 * this.ranked().slice(0, 10).reduce((s, r) => s + this.value(r), 0) / all) : null;
  });
  setMeasure(m: 'custos' | 'pessoas'): void { this.measure.set(m); this.top.set(0); this.sync(); }
  pickTop(n: number): void {
    this.query.set(''); this.top.set(n); this.limit.set(Math.max(PAGE, n));
    this.sync();
    setTimeout(() => document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth' }), 60);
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

  readonly unfolded = signal(new Set<string>());
  unfold(id: string): void { this.unfolded.set(new Set(this.unfolded()).add(id)); }

  /* ---------- a phone: rows closed by default, opened in place by a tap */
  readonly phone = phoneSignal();
  readonly ownTap = ownTap;
  readonly opened = signal(new Set<string>());
  toggle(id: string): void { const s = new Set(this.opened()); s.has(id) ? s.delete(id) : s.add(id); this.opened.set(s); }
  /** "Custos 500 000 € a 599 999 € · 2 pessoas": what a closed row says, the costs first, else the budget, else the revenue. */
  sum(r: EuRegistrant): string {
    const m = moneyText(r.costs), b = moneyText(r.budget), v = moneyText(r.revenue);
    const p = [m ? 'Custos ' + m : b ? 'Orçamento ' + b : v ? 'Receitas ' + v : ''];
    if (r.people != null) p.push(`${dec(r.people)} ${r.people === 1 ? 'pessoa' : 'pessoas'}`);
    return p.filter(Boolean).join(' · ');
  }

  yearText(r: EuRegistrant): string | null {
    return r.year?.from && r.year?.to ? `${ptDate(r.year.from)} a ${ptDate(r.year.to)}` : null;
  }
  url(id: string): string { return euUrl(id); }
  /** The organisation's own site, only when the register gives a full web address (never completed by us). */
  site(web: string | null): string | null { return web && /^https?:\/\//i.test(web) ? web : null; }

  set<T>(s: { set(v: T): void }, v: T): void { s.set(v); this.limit.set(PAGE); this.sync(); }
  reset(): void { this.query.set(''); this.category.set(''); this.interest.set(''); this.top.set(0); this.limit.set(PAGE); this.sync(); }

  /**
   * The filters into the address, after each change by the reader (not from an effect: navigating there wrote signals during
   * change detection, NG0600). Merged, so what this page does not own (?tema= ?sub= ?abrir=) stays.
   */
  private sync(): void {
    const queryParams = { q: this.query().trim() || null, categoria: this.category() || null, interesse: this.interest() || null,
      medir: this.measure() === 'pessoas' ? 'pessoas' : null, top: this.top() || null };
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  private readonly title = pageTitle(
    () => 'Registo UE',
    () => 'Empresas, associações e outras organizações com sede em Portugal no Registo de Transparência da UE: interesses, pessoas envolvidas, custos e clientes declarados.'
  );

}
