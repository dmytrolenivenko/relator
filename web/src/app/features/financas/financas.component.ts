import { Component, computed, inject } from '@angular/core';
import { moneyYears } from '../../core/models/budget.models';
import { IconComponent } from '../../core/ui/icon.component';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BudgetService } from '../../core/data/budget.service';
import { ConcursosService } from '../../core/data/concursos.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { DerivedService } from '../../core/data/derived.service';
import { InfoComponent } from '../../core/ui/info.component';
import { pageTitle } from '../../core/site/page-title';
import { SECTIONS } from '../../core/site/sections';
import { orgColor, orgTypeKey, sioeType } from '../../core/site/org-types';
import { areaColor, areaTheme, ministryArea, ministryColor, themeKey } from '../../core/site/themes';
import { MiniViz, MiniVizComponent } from '../../shared/mini-viz.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { TYPE_SHORT } from '../barometro/barometro.figures';
import { dec, nf } from '../barometro/barometro.util';
import { ptDate } from '../votes/vote-receipts';
import { marketsOf } from './categoria.util';
import { AREA_SHORT, eurS, sentence, shortName } from './fin-format';
import { MONTHS_SHORT } from '../../core/format';

/** Ways of awarding, in the order of the outlook's arrays and of --kind-0..3 (Painel's KIND_SHORT). */
const KIND_LABEL = ['Concurso', 'Consulta prévia', 'Sem concurso', 'Outro'];

/**
 * Finanças: the landing page of the money side, as /influencia. The year's contracts in one line, the one way in most readers
 * want (a company or body by name or NIF), then one card per screen in the order of the strip: its name, one number with its
 * year, one small chart from its own data. The whole card is one link to its screen and nothing in it is a
 * link or a button of its own (as /parlamento): a card is one action, wherever it is clicked.
 */
@Component({
  selector: 'vp-financas',
  standalone: true,
  host: { '[style.--sec]': 'tint' },
  imports: [RouterLink, IconComponent, MiniVizComponent, RevealDirective, InfoComponent, CheckedTagComponent],
  template: `
    <div class="hub">
      <vp-checked [files]="checkedFiles()" />
      <header class="hub-head">
        <h1 style="view-transition-name: vt-sec-financas">Finanças</h1>
        <p class="lede">@if (answer(); as a) { O Estado assinou <b>{{ a.big }}</b> em contratos públicos em {{ a.year }}.<vp-info label="Sobre este valor">Todos os contratos publicados no Portal BASE: ministérios, municípios, regiões, empresas públicas e outros organismos. É o preço ao assinar, não o que já foi pago: um contrato de vários anos conta todo no ano em que foi assinado. M€ são milhões de euros; mil M€ são mil milhões de euros. 2025 é o último ano completo; 2026 ainda está a decorrer.</vp-info> } @else { Quanto dinheiro tem o Estado, em que o gasta e com quem contrata. }</p>
      </header>

      <!-- One card per screen, the whole card one link to it: its name, one number with one line of words, one small chart. -->
      <ul class="hub-cards five" vpReveal>
        <li><a class="hub-card" routerLink="/orcamento">
          <span class="hub-k"><vp-icon name="orcamento" />{{ screen('orcamento').label }}</span>
          @if (orcamento(); as o) {
            <p class="hub-n"><b>{{ o.big }}</b> aprovados para {{ o.year }}</p>
            <div class="hub-viz"><vp-mini-viz [viz]="o.viz" label="As áreas com mais dinheiro no Orçamento" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/contratos">
          <span class="hub-k"><vp-icon name="contratos" />{{ screen('contratos').label }}</span>
          @if (contratos(); as c) {
            <p class="hub-n"><b>{{ c.big }}</b> contratados pelos ministérios em {{ c.year }}@if (c.share !== null) { · {{ c.share }}% de todos os compradores }</p>
            <div class="hub-viz"><vp-mini-viz [viz]="c.viz" label="Os ministérios que mais contrataram" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/entidades">
          <span class="hub-k"><vp-icon name="entidades" />{{ screen('entidades').label }}</span>
          @if (entidades(); as e) {
            <p class="hub-n"><b>{{ nf(e.n) }}</b> empresas e organismos</p>
            <div class="hub-viz"><vp-mini-viz [viz]="e.viz" label="Quem mais comprou em contratos públicos, 2025 e 2026, por tipo de organismo" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/concorrencia">
          <span class="hub-k"><vp-icon name="concorrencia" />{{ screen('concorrencia').label }}</span>
          @if (concorrencia(); as h) {
            <p class="hub-n"><b>{{ h.big }}</b> dos contratos sem concurso em {{ h.year }}@if (h.money) { · só {{ h.money }} do dinheiro }</p>
            @if (h.viz; as v) { <div class="hub-viz"><vp-mini-viz [viz]="v" label="Parte dos contratos sem concurso, por tipo de contrato" /></div> }
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/mercado">
          <span class="hub-k"><vp-icon name="oportunidades" /><span>{{ screen('oportunidades').label }} <small class="tag">para empresas</small></span></span>
          @if (mercado(); as m) {
            <p class="hub-n"><b>{{ m.big }}</b> a acabar até {{ m.to }}</p>
            <div class="hub-viz"><vp-mini-viz [viz]="m.viz" [label]="'Por mês do fim previsto; o pico em ' + m.peak" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
      </ul>

      @if (dataDates().length) { <p class="note"><span>{{ dataDates().join(' · ') }}</span><a routerLink="/seguir">♡ Seguidos ›</a></p> }
    </div>
  `,
  styles: `
    :host { display: block; }
    .lede b { color: var(--ink); font-weight: 600; }
    .tag { margin-left: 6px; padding: 2px 8px; border-radius: 999px; background: var(--green-soft); font-size: 13px; font-weight: 600; letter-spacing: 0; vertical-align: 3px; }
    .note { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; margin: 0; color: var(--muted); font-size: 13px; }
    .note a { font-weight: 600; color: var(--sec, var(--green)); }
  `
})
export class FinancasComponent {
  /** The section's colour for the symbols on its cards (sections.ts). */
  readonly tint = SECTIONS.financas.tint;
  private readonly derived = inject(DerivedService);
  readonly date = ptDate;
  readonly nf = nf;

  private readonly title = pageTitle(
    () => 'Finanças',
    () => 'Quanto dinheiro tem o Estado e para onde vai, quem contrata, em quê e com quem, se compra com concorrência, e os contratos a terminar, com a fonte de cada número.'
  );

  private readonly budget = toSignal(inject(BudgetService).file$);
  private readonly index = toSignal(this.derived.index$);
  private readonly barometro = toSignal(this.derived.barometro$);
  private readonly categorias = toSignal(this.derived.categorias$);
  private readonly tutelas = toSignal(this.derived.tutelas$);
  private readonly agenda = toSignal(this.derived.agendaIndex$);
  private readonly concursos = toSignal(inject(ConcursosService).file$);
  /** The files the hub reads: the page's «Verificado na fonte a …» is the oldest check of them. */
  readonly checkedFiles = computed(() => [this.budget(), this.index(), this.categorias(), this.barometro(), this.agenda(), this.concursos()]);

  /** A screen by its key: the cards name it the same way as the strip. */
  screen(key: string) { return SECTIONS.financas.screens.find(x => x.key === key)!; }

  /** The answer, said first: the money in the year's public contracts, every body that publishes on Portal BASE. */
  readonly answer = computed(() => {
    const f = this.categorias();
    if (!f) return null;
    const { nation } = marketsOf(f, null);
    return { big: eurS(nation.euros), year: nation.year };
  });

  /** Orçamento: the newest budget's total, and its three biggest areas as shares of it; a bar opens its area (?area=). */
  readonly orcamento = computed(() => {
    const f = this.budget(), y = moneyYears(f?.years).at(-1);
    if (!f || !y || !(y.plan.total > 0)) return null;
    const top = f.areas.map(a => ({ code: a.code, name: AREA_SHORT[a.code] ?? sentence(a.name.value), v: y.plan.byArea[a.code] ?? 0 }))
      .sort((a, b) => b.v - a.v).slice(0, 3);
    const viz: MiniViz = { kind: 'rows', rows: top.map(a => ({
      label: a.name, pct: 100 * a.v / y.plan.total, text: `${Math.round(100 * a.v / y.plan.total)}%`, color: areaColor(a.code) })) };
    return { big: eurS(y.plan.total * 1e6), year: y.year, viz };
  });

  /**
   * Contratos: the Government's ministries (Portugal, not the regions) and their share of all public contracts, and the three that
   * spent most as bars. The number and the bars speak of the same bodies.
   */
  readonly contratos = computed(() => {
    const t = this.tutelas(), g = t?.governments.find(x => x.region === 'republica'), c = this.categorias();
    const total = g?.years.find(y => y.year === t!.year)?.euros ?? 0;
    if (!t || !g || !(total > 0)) return null;
    const val = (m: (typeof t.ministries)[number]) => m.years.find(y => y.year === t.year)?.euros ?? 0;
    const top = t.ministries.filter(m => m.region === 'republica' && !m.name.includes(' / ')).sort((a, b) => val(b) - val(a)).slice(0, 3);
    if (!top.length) return null;
    const max = Math.max(1, ...top.map(val));
    // Each ministry in the theme of the budget area it runs (themes.ts AREA_MINISTRIES), as on Orçamento; grey with none.
    const viz: MiniViz = { kind: 'rows', rows: top.map(m => ({
      label: m.name.replace(/^Ministério d[aeo]s? /, ''), pct: 100 * val(m) / max, text: eurS(val(m)), color: ministryColor(m.name) })),
      key: themeKey(top.map(m => { const a = ministryArea(m.name); return a ? areaTheme(a) : null; })) };
    const all = c ? marketsOf(c, null).nation : null;
    return { big: eurS(total), year: t.year, viz,
      all: all && all.year === t.year ? eurS(all.euros) : '', share: all && all.year === t.year && all.euros > 0 ? Math.round(100 * total / all.euros) : null };
  });

  /**
   * Entidades: how many companies and bodies have a page, and the three public bodies that bought most, each in the colour of its
   * type (org-types.ts: SIOE). Read from the head of the list, which holds the biggest buyers. Sellers have no official type.
   */
  private readonly lista = toSignal(this.derived.entidadesTop$);
  readonly entidades = computed(() => {
    const d = this.lista();
    if (!d?.rows.length) return null;
    const top = [...d.rows].sort((a, b) => b[3] - a[3] || (a[0] < b[0] ? -1 : 1)).slice(0, 3), max = Math.max(1, top[0][3]);
    const type = (x: (typeof top)[number]) => d.withTypes ? sioeType(d.types[x[8]]?.key) : null;
    const viz: MiniViz = { kind: 'rows', rows: top.map(x => ({ label: shortName(x[1]), pct: 100 * x[3] / max, text: eurS(x[3]), color: orgColor(type(x)) })),
      key: orgTypeKey(top.map(type)) };
    return { n: d.total, viz };
  });

  /** Concorrência: the site's «sem concurso» count share beside its money share (never the count alone, R9), and the count share per kind of contract as bars. */
  readonly concorrencia = computed(() => {
    // The number is the site's one «sem concurso» (every contract of the year, R9), as on Concorrência and Contratos; the bars are
    // the same count share per kind of contract (Barómetro B2). Its row on Concorrência speaks of the money instead.
    const b = this.barometro(), c = this.categorias(), n = c ? marketsOf(c, null).nation : null;
    if (!b?.items.B2 || n?.direct == null) return null;
    const rows = b.items.B2.values.filter(v => v.year === n.year && v.n > 0);
    // A rate to look at twice, so brick (--warn), never the size green (docs/design.md §2).
    const viz: MiniViz | null = rows.length ? { kind: 'rows', rows: rows.map(v => ({ label: TYPE_SHORT[v.category] ?? v.label, pct: 100 * v.direct / v.n,
      text: `${dec(100 * v.direct / v.n)}%`, color: 'var(--warn)' })) } : null;
    const t = c!.total.find(x => x.year === n.year);
    return { big: `${dec(n.direct)}%`, money: n.directEuros == null ? null : `${dec(n.directEuros)}%`, viz, year: n.year, of: t?.ofContracts ? `${nf(t.direct)} de ${nf(t.ofContracts)} contratos` : null };
  });

  /** Oportunidades: the contracts ending in the next 12 months, one column per month, stacked by way of awarding (--kind-0..3, as Painel). */
  readonly mercado = computed(() => {
    const o = this.agenda()?.outlook;
    if (!o?.months?.length) return null;
    const lab = (k: string) => MONTHS_SHORT[+k.slice(5, 7) - 1] + ' ' + k.slice(2, 4);
    const tot = o.months.map(m => m.euros.reduce((t, v) => t + v, 0)), max = Math.max(1, ...tot), top = tot.indexOf(Math.max(...tot));
    const viz: MiniViz = { kind: 'cols', axis: [lab(o.months[0].month), lab(o.months.at(-1)!.month)], cols: o.months.map((m, i) => ({
      h: 100 * tot[i] / max, title: lab(m.month) + ': ' + eurS(tot[i]),
      segs: tot[i] > 0 ? m.euros.map((v, k) => ({ share: v / tot[i], color: `var(--kind-${k})` })) : undefined })),
      key: KIND_LABEL.map((label, k) => ({ label, color: `var(--kind-${k})` })) };
    return { big: eurS(o.total.euros), contracts: o.total.contracts, to: lab(o.months.at(-1)!.month), peak: lab(o.months[top].month), viz };
  });

  readonly asOf = () => {
    const d = this.index()?.sourceDates;
    return d ? [d['base-2025'], d['base-2026']].filter(Boolean).sort()[0] ?? null : null;
  };

  /** One part per source, each with its own file's date, the oldest first; a part whose file is missing is left out. Contracts: the older of the two BASE years. */
  readonly dataDates = computed((): string[] => {
    const fetched = this.budget()?.sources.map(s => s.fetchedAt.slice(0, 10)).sort().at(-1);
    const parts: [string | null | undefined, string][] = [
      [this.asOf(), 'Contratos: ficheiro do Portal BASE de'], [this.concursos()?.asOf, 'Concursos abertos:'], [fetched, 'Orçamento:']
    ];
    return parts.filter((p): p is [string, string] => !!p[0]).sort((a, b) => a[0].localeCompare(b[0])).map(([day, label]) => `${label} ${ptDate(day)}`);
  });

}
