import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AREA_MINISTRIES, matchesMinistry, themeFilterOn } from '../../core/site/themes';
import { themeFromRoute, themeQuery } from '../../core/site/theme-route';
import { fold } from '../../core/util/text';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterValues, keyToTheme, themeToKey } from '../../shared/filters/filters.model';
import { GovernoService } from '../../core/data/governo.service';
import { Ministry } from '../../core/models/governo.models';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { pageTitle } from '../../core/site/page-title';
import { InfoComponent } from '../../core/ui/info.component';
import { dateNum, nf, pctShare } from '../../core/format';
import { ListRow } from '../../shared/list-row/list-row';
import { RowListComponent } from '../../shared/list-row/row-list.component';
import { hearingUrl } from '../influencia/influencia.util';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';
import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';

/** «Saúde» → «Ministério da Saúde», the name AREA_MINISTRIES keeps (null when the ministry heads no budget area). */
const govMinistry = (area: string): string | null =>
  Object.values(AREA_MINISTRIES).flat().find(n => n.replace(/^Ministério d[aoe]s? /, '') === area) ?? null;

/** Hearings listed in an opened row. */
const HEARINGS_OPEN = 3;
type SortKey = 'area' | 'due' | 'answered' | 'open' | 'median' | 'hearings';

/**
 * Governo (/governo, 03-12-2026): who holds each ministry of the Government in office and what the Parliament's files say about the
 * post, built as Deputados is (docs/design.md §6.5, «A Parlamento list screen»): the title, the key numbers, then one row per ministry
 * that opens in place (vp-orow), its name a link to the minister's page (/ministro/:slug). The Prime Minister is the first row of the
 * same list (no page of his own: his name is plain text, his opened row has the Portal do Governo). Alphabetical and never ranked, like
 * «Respostas às perguntas» on /deputados: the same counts, by the same rule. Reads governo.json (tools/governo.mjs).
 */
@Component({
  selector: 'vp-governo',
  standalone: true,
  imports: [RouterLink, ParliamentTabsComponent, CheckedTagComponent, InfoComponent, StatStripComponent, SectionHeadComponent, OrowComponent, OrowNameComponent, RowListComponent, FiltersComponent],
  template: `
    <section class="intro">
      <vp-parliament-tabs tab="governo" />
      @if (file(); as f) {
        <vp-stat-strip [cells]="stripCells()" />
        <vp-checked [files]="[f]" />
      }
    </section>

    @if (file(); as f) {

      <section aria-labelledby="h-min">
      <vp-section-head id="h-min" title="Ministérios" [note]="f.ministries.length + ' ministérios e o Primeiro-Ministro'" [src]="stripItems()" srcTitle="Ministérios, perguntas e propostas de lei" />
      <!-- The one filter bar of the site (docs/design.md §6.5): search, theme, unanswered; every value in the address. The column
           headers stay the order. -->
      <vp-filters [defs]="filterDefs()" [values]="filterValues()" (changed)="onFilter($event)" (cleared)="clearFilters()">
        <p hits class="hits" role="status"><b>{{ rows().length + (showPm() ? 1 : 0) }}</b>@if (filtered()) { de {{ f.ministries.length + 1 }} } {{ rows().length + (showPm() ? 1 : 0) === 1 ? 'linha' : 'linhas' }}@if (themeOn()) { · só os ministérios com uma área do Orçamento no tema }</p>
      </vp-filters>
      <div class="stats" style="--n: 5">
        <div class="stats-head">
          @for (c of cols; track c.key) {
            <span [class.first]="c.key === 'area'" [attr.aria-sort]="ariaSort(c.key)">
              <button type="button" class="sort" [class.on]="sortKey() === c.key" (click)="sortBy(c.key)">{{ c.label }}<i aria-hidden="true">{{ arrow(c.key) }}</i></button>
            </span>
          }
        </div>
        <ol class="orows">
          <!-- The Prime Minister: always the first row of the same list (unless a filter leaves him out). No page of his own, so his name is plain text. -->
          @if (showPm()) {
          <li vp-orow [open]="opened() === 'pm'" key="pm" [label]="f.primeMinister.name" (toggle)="toggle('pm')">
            <div class="grow">
              <span class="who"><vp-orow-name>{{ f.primeMinister.name }}</vp-orow-name><span class="meta">Primeiro-Ministro</span></span>
              @if (f.primeMinister.answers; as a) {
                <span class="v" data-label="Perguntas"><span class="sr-only">Perguntas com o prazo terminado: </span>{{ a.due }}</span>
                <span class="v" data-label="Respondidas"><span class="sr-only">Respondidas: </span>{{ a.answered }} <small>{{ pct(a.answered, a.due) }}</small></span>
                <span class="v main" [class.zero]="!a.open" data-label="sem resposta"><span class="sr-only">Sem resposta: </span>{{ a.open }}</span>
                <span class="v" data-label="Metade em" [class.zero]="a.median == null"><span class="sr-only">Metade respondida em: </span>{{ a.median != null ? a.median + ' dias' : '—' }}</span>
              } @else {
                <span class="v zero" data-label="Perguntas">—</span>
                <span class="v zero" data-label="Respondidas">—</span>
                <span class="v main none zero" data-label="sem resposta">—</span>
                <span class="v zero" data-label="Metade em">—</span>
              }
              <span class="v zero" data-label="Audições">—</span>
            </div>
            @if (opened() === 'pm') {
              <div orow-open class="od">
                <p class="od-what">Primeiro-Ministro, {{ f.government.name }}.</p>
                @if (f.primeMinister.answers; as a) {
                  <p class="line">{{ a.answered }} de {{ a.due }} perguntas dos deputados respondidas;@if (a.open) { <b>{{ a.open }} sem resposta</b> com o prazo terminado; } @if (a.median != null) { metade respondida em {{ a.median }} dias. }
                    <vp-info label="O que querem dizer as contagens">Perguntas e requerimentos que os deputados enviaram a cada ministério e cujo prazo de resposta já terminou. Respondida: tem resposta no ficheiro do Parlamento, mesmo que tenha chegado depois do prazo. Metade em: metade das respostas chegou nesse número de dias ou menos, desde o envio.</vp-info></p>
                }
                <p class="od-acts"><a [href]="f.primeMinister.page" target="_blank" rel="noopener">Portal do Governo ↗</a></p>
              </div>
            }
          </li>
          }
          @for (m of rows(); track m.slug) {
            <li vp-orow [open]="opened() === m.slug" [key]="m.slug" [label]="m.name" (toggle)="toggle(m.slug)">
              <div class="grow">
                <span class="who">
                  <vp-orow-name [link]="['/ministro', m.slug]">{{ m.name }}</vp-orow-name>
                  <span class="meta">{{ m.area }} · desde <span class="nw">{{ date(m.since) }}</span>@if (m.before.at(-1); as b) { · antes: {{ b.name }} }</span>
                </span>
                <span class="v" data-label="Perguntas" [class.zero]="!m.answers?.due"><span class="sr-only">Perguntas com o prazo terminado: </span>{{ m.answers?.due ?? 'nenhuma' }}</span>
                <span class="v" data-label="Respondidas"><span class="sr-only">Respondidas: </span>@if (m.answers; as a) { {{ a.answered }} <small>{{ pct(a.answered, a.due) }}</small> } @else { — }</span>
                <span class="v main" data-label="sem resposta" [class.zero]="!m.answers?.open" [class.none]="!m.answers"><span class="sr-only">Sem resposta: </span>{{ m.answers?.open ?? '—' }}</span>
                <span class="v" data-label="Metade em" [class.zero]="m.answers?.median == null"><span class="sr-only">Metade respondida em: </span>{{ m.answers?.median != null ? m.answers!.median + ' dias' : '—' }}</span>
                <span class="v" data-label="Audições" [class.zero]="!m.hearings.n"><span class="sr-only">Audições em comissão: </span>{{ m.hearings.n }}</span>
              </div>
              @if (opened() === m.slug) {
                <div orow-open class="od">
                  <p class="od-what">{{ m.post }}, {{ f.government.name }}.@if (m.before.length) { Antes: @for (b of m.before; track b.name; let last = $last) { {{ b.name }} ({{ date(b.since) }} a {{ date(b.until) }}){{ last ? '.' : ', ' }} } }</p>
                  @if (m.answers; as a) {
                    <p class="line">{{ a.answered }} de {{ a.due }} perguntas dos deputados respondidas;@if (a.open) { <b>{{ a.open }} sem resposta</b> com o prazo terminado; } @if (a.median != null) { metade respondida em {{ a.median }} dias. }</p>
                  }
                  @if (m.hearings.last.length) {
                    <vp-row-list [rows]="hearingRowsBy().get(m.slug) ?? []" label="Audições em comissão" />
                  }
                  <p class="od-acts">
                    <a class="lrow-go" [routerLink]="['/ministro', m.slug]">Ver página completa ›</a>
                    <a [href]="m.page" target="_blank" rel="noopener">Portal do Governo ↗</a>
                  </p>
                </div>
              }
            </li>
          }
        </ol>
      </div>
      </section>

      <p class="hub-also">
        <a routerLink="/contratos" [queryParams]="{ lista: 'ministerios' }">Contratos por ministério ›</a>
        <a routerLink="/deputados" fragment="respostas">Respostas às perguntas dos deputados ›</a>
      </p>
      <p class="updated">Dados: Portal do Governo (quem tem cada ministério e desde quando) e Assembleia da República (perguntas e requerimentos, audições, iniciativas).</p>
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
    .intro { display: grid; gap: 14px; }
    .note { margin: 0; color: var(--muted); }
    /* The Deputados table (deputies.component.ts), the same columns rule: name, then the counts right-aligned. */
    .stats { --cols: minmax(0, 1fr) repeat(var(--n, 5), 100px); }
    .stats-head, .grow { display: grid; grid-template-columns: var(--cols); align-items: center; column-gap: 8px; }
    .stats-head { padding: 0 calc(8px + var(--orow-gutter)) 8px 8px; border-bottom: 1px solid var(--line-strong); font: 600 12px/1.3 var(--sans); color: var(--muted); align-items: end; }
    .stats-head span { text-align: right; } .stats-head .first { text-align: left; }
    .sort { display: inline-flex; align-items: baseline; gap: 4px; padding: 2px 0; background: none; border: 0; font: inherit; color: inherit; cursor: pointer; }
    .sort:hover, .sort.on { color: var(--green); }
    .sort i { font-style: normal; display: inline-block; min-width: 10px; font-size: 12px; }
    .stats .orows { border-top: 0; }
    .grow { padding: 10px 8px; color: var(--ink); }
    .who { display: block; min-width: 0; }
    .who .meta { display: block; margin-top: 1px; font-size: 13px; color: var(--muted); }
    .v { text-align: right; font-size: 15px; font-weight: 500; }
    .v.zero { color: var(--muted); font-weight: 400; }
    .v small { margin-left: 4px; font-size: 13px; font-weight: 400; color: var(--muted); }
    .od { display: grid; gap: 10px; }
    .od p { margin: 0; font-size: 14px; line-height: 1.5; }
    .od .od-what { font-size: 15px; }
    .od-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
    @media (max-width: 1023px) {
      .stats-head { display: none; }
      .stats .orows { border-top: 1px solid var(--line-strong); }
      .grow { grid-template-columns: repeat(5, minmax(0, 1fr)); row-gap: 8px; }
      .who { grid-column: 1 / -1; }
      .v { text-align: left; font-size: 14px; }
      .v::before { content: attr(data-label); display: block; font-size: 12px; font-weight: 400; color: var(--muted); }
    }
    @media (max-width: 560px) {
      /* The same phone row as the deputies' list: the name, and one number on the right (here the unanswered, the page's point); the rest is in the opened row. */
      .stats .orows { border-top: 0; }
      .grow { grid-template-columns: minmax(0, 1fr) auto; padding: 12px 0; }
      .who { grid-column: auto; }
      .grow .v { display: none; }
      .grow .v.main { display: block; text-align: right; font-size: 15px; font-weight: 500; }
      .grow .v.main::before { display: none; }
      .grow .v.main::after { content: ' ' attr(data-label); font-size: 12px; font-weight: 400; color: var(--muted); }
      .grow .v.main.none::after { content: none; }
    }
  `
})
export class GovernoComponent {
  readonly file = toSignal(inject(GovernoService).file$);
  readonly hearingsOpen = HEARINGS_OPEN;
  /** Each minister's latest committee hearings as rows of the shared list (vp-row-list), built once per file. */
  readonly hearingRowsBy = computed(() => new Map((this.file()?.ministries ?? []).map(m => [m.slug, m.hearings.last.slice(0, HEARINGS_OPEN).map((h): ListRow => ({
    key: h.id, link: ['/audicao', h.id], official: [{ href: hearingUrl('audicao', h.id), label: 'Página oficial' }], date: h.date,
    kicker: { id: 'Audição', idTitle: null, parts: [], flag: null },
    title: h.subject, more: 0, sub: null, label: { kind: 'theme', committee: h.committee, ended: true },
    num: { kind: 'result', text: '', tone: '' },
    open: { kind: 'org', text: null, tags: [], facts: [{ label: 'Comissão', value: h.committee }] }
  }))])));
  readonly date = (iso: string | null | undefined) => iso ? dateNum(iso) : '—';
  readonly pct = pctShare;

  readonly cols: { key: SortKey; label: string }[] = [
    { key: 'area', label: 'Ministério' }, { key: 'due', label: 'Perguntas' }, { key: 'answered', label: 'Respondidas' },
    { key: 'open', label: 'Sem resposta' }, { key: 'median', label: 'Metade em' }, { key: 'hearings', label: 'Audições' }
  ];
  /** Opens A to Z by ministry; a click on a header sorts by it, a second click reverses (the owner asked for it, 04-12-2026). The Prime Minister stays first. */
  readonly sortKey = signal<SortKey>('area');
  readonly sortDir = signal<1 | -1>(1);
  sortBy(k: SortKey): void {
    if (this.sortKey() === k) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else { this.sortKey.set(k); this.sortDir.set(k === 'area' ? 1 : -1); }
  }
  arrow(k: SortKey): string { return this.sortKey() !== k ? '' : this.sortDir() === 1 ? '▲' : '▼'; }
  ariaSort(k: SortKey): string { return this.sortKey() !== k ? 'none' : this.sortDir() === 1 ? 'ascending' : 'descending'; }

  readonly rows = computed<Ministry[]>(() => {
    const k = this.sortKey(), dir = this.sortDir();
    const val = (m: Ministry): number | null => k === 'due' ? (m.answers?.due ?? 0) : k === 'answered' ? (m.answers?.answered ?? 0)
      : k === 'open' ? (m.answers?.open ?? 0) : k === 'median' ? (m.answers?.median ?? null) : k === 'hearings' ? m.hearings.n : null;
    const q = fold(this.q() ?? '').trim(), r = this.resposta(), t = this.themeF();
    const keep = (m: Ministry) => (!q || fold(`${m.name} ${m.area} ${m.post}`).includes(q)) && (!r || (m.answers?.open ?? 0) > 0)
      && (!t.theme || matchesMinistry(govMinistry(m.area), t));
    return (this.file()?.ministries ?? []).filter(keep).sort((a, b) => {
      if (k === 'area') return dir * a.area.localeCompare(b.area, 'pt');
      const x = val(a), y = val(b);
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1; // no value: always last
      return dir * (x - y) || a.area.localeCompare(b.area, 'pt');
    });
  });
  /* ---------- the filter bar: ?q (a minister, an area or a post), ?tema/&sub (the site's theme, through the ministry's budget area,
     as Contratos › Ministérios), ?resposta=sem (only those with questions past their deadline still unanswered) */
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly qp = toSignal(this.route.queryParamMap);
  readonly q = computed(() => this.qp()?.get('q') ?? '');
  readonly resposta = computed(() => this.qp()?.get('resposta') ?? '');
  readonly themeF = computed(() => { this.qp(); return themeFromRoute(this.route).filter; });
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));
  readonly filtered = computed(() => !!(this.q() || this.resposta() || this.themeOn()));
  /** The Prime Minister heads no area: out under a theme or «sem resposta» he has none; in when the search names him. */
  readonly showPm = computed(() => {
    const f = this.file(), q = fold(this.q()).trim();
    if (!f || this.themeOn()) return false;
    if (this.resposta() && !(f.primeMinister.answers?.open)) return false;
    return !q || fold(`${f.primeMinister.name} primeiro-ministro`).includes(q);
  });
  readonly filterDefs = computed((): FilterDef[] => [
    { kind: 'search', key: 'q', label: 'Procurar', placeholder: 'Procurar um ministro ou um ministério' },
    { kind: 'theme', key: 'tema', label: 'Tema', primary: true },
    { kind: 'select', key: 'resposta', label: 'Respostas', primary: true, options: [{ value: '', label: 'Todas as respostas' }, { value: 'sem', label: 'Com perguntas sem resposta' }] }
  ]);
  readonly filterValues = computed((): FilterValues => ({ q: this.q(), resposta: this.resposta(), tema: themeToKey(this.themeF()) }));
  onFilter(c: FilterChange): void {
    const q = c.key === 'tema' ? themeQuery(keyToTheme(c.value), false) : { [c.key]: c.value || null };
    void this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }
  clearFilters(): void { void this.router.navigate([], { queryParams: { q: null, resposta: null, tema: null, sub: null }, queryParamsHandling: 'merge', replaceUrl: true }); }

  /** The open row: a ministry's slug, or 'pm' for the Prime Minister. */
  readonly opened = signal<string | null>(null);
  toggle(slug: string): void { this.opened.set(this.opened() === slug ? null : slug); }

  /** The whole Government's answers: the ministries and the Prime Minister. */
  readonly total = computed(() => {
    const f = this.file();
    const all = [...(f?.ministries.map(m => m.answers) ?? []), f?.primeMinister.answers].filter(a => !!a);
    return { due: all.reduce((n, a) => n + a!.due, 0), answered: all.reduce((n, a) => n + a!.answered, 0) };
  });

  /** The three key numbers under the title. */
  readonly stripCells = computed((): StatCell[] => {
    const f = this.file();
    if (!f) return [];
    const t = this.total();
    return [
      { n: String(f.ministries.length), label: 'Ministérios',
        info: `As áreas de governo do Portal do Governo (${f.government.name}, desde ${this.date(f.government.since)}). Cada nome abre a página do ministro ou da ministra.` },
      { n: this.pct(t.answered, t.due), label: 'Perguntas dos deputados respondidas',
        info: `Perguntas e requerimentos dos deputados ao Governo (Primeiro-Ministro e ministérios) cujo prazo de resposta já terminou: ${nf(t.answered)} de ${nf(t.due)} têm resposta no ficheiro oficial.` },
      { n: String(f.bills.voted), label: `Propostas de lei votadas, ${f.bills.approvedFinal} aprovadas`,
        info: `Propostas de lei do Governo com votação no ficheiro do Parlamento. ${f.bills.approvedFinal} aprovadas na votação final global, ${f.bills.rejected} rejeitadas.` }
    ];
  });

  readonly stripItems = computed<ReceiptItem[]>(() => {
    const f = this.file();
    if (!f) return [];
    return [
      { label: 'Ministérios', value: String(f.ministries.length), src: f.src.ministries },
      { label: 'Perguntas respondidas', value: `${this.total().answered} de ${this.total().due}`, src: f.src.answers },
      { label: 'Propostas de lei do Governo votadas', value: `${f.bills.voted} (${f.bills.approvedFinal} aprovadas)`, src: f.src.bills }
    ];
  });

  private readonly title = pageTitle(() => 'Governo', () => this.file() ? `${this.file()!.government.name}: quem tem cada ministério, desde quando, e se responde às perguntas dos deputados.` : null);
}
