import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { DerivedService } from '../../core/data/derived.service';
import { pageTitle } from '../../core/site/page-title';
import { FinHeadComponent } from '../financas/fin-head.component';
import { InfoComponent } from '../../core/ui/info.component';
import { SwitchComponent } from '../../shared/switch.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { BarometroQuestionsComponent, figureRows } from './barometro-questions.component';
import { FiltersComponent } from '../../shared/filters/filters.component';
import { FilterChange, FilterDef, FilterValues } from '../../shared/filters/filters.model';
import { FIGURES, TOPICS, WALL_LAW, hasFigure, yearOf } from './barometro.figures';
import { dataDay, dec, eurN, isAll, nf, pct, ptDate } from './barometro.util';
import { marketsOf } from '../financas/categoria.util';
import { base, catShort } from '../financas/fin-format';

/** The four ways to read "is there competition?" in the one chart: the tabs above it. */
type View = 'sem-concurso' | 'um-concorrente' | 'limite' | 'desconto';
const VIEWS: { key: View; label: string }[] = [
  { key: 'sem-concurso', label: 'Sem concurso' }, { key: 'um-concorrente', label: 'Um só concorrente' },
  { key: 'limite', label: 'Abaixo de 20 mil €' }, { key: 'desconto', label: 'Desconto' }
];
/** `group`: the name of a run of columns, under its first one (Bens under 24 25 26); `aria`: the column in full. */
interface ChartCol { key: string; label: string; group?: string; aria?: string; top: string; hi?: boolean; gs?: boolean; h: number; segs: { cls: string; n: number; title: string }[] }
/** `named`: the columns carry names, not years (on a phone the names stand upright under them). */
interface Chart { fig: string; byYear: boolean; named?: boolean; big: string; text: string; info: string; label: string; ver: string | null; cols: ChartCol[]; legend: { cls: string; label: string }[] }

/**
 * Concorrência (/concorrencia, was the Barómetro): market-wide figures from the public contracts of Portal BASE. The question,
 * two key numbers, one chart (four ways to read it), then the six strongest figures as compact rows and the others folded under
 * "Mais gráficos" by subject (vp-baro-questions). One chip per subject, with its count, narrows the rows (?assunto=); a row opens
 * in place (?figura=: the reading, the number, the data day) and leads to the figure's own page (/concorrencia/b1…, where the
 * whole chart is); embeds stay at /barometro/embed/…. Observations only: counts and shares side by side, no cause, no ranking of named bodies.
 */
@Component({
  selector: 'vp-barometro',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink, InfoComponent, SwitchComponent, FinHeadComponent, FinNextComponent, StatStripComponent, BarometroQuestionsComponent, FiltersComponent],
  templateUrl: './barometro.component.html',
  styleUrl: './barometro.component.css'
})
export class BarometroComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  /** undefined while loading, null when the file is missing. */
  readonly file = toSignal(inject(DerivedService).barometro$);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  /**
   * The subject chosen (?assunto=direto), so a filtered view can be shared. It was ?tema= until the site's theme filter took that
   * name (docs/design.md §6.6): an old ?tema=<subject> is read as the subject and the address rewritten; a ?tema=<site theme> stays.
   */
  readonly topic = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => TOPICS.some(t => t.key === p.get('assunto')) ? p.get('assunto') : null)), { initialValue: null });
  private readonly legacyTopic = (() => {
    const old = this.route.snapshot.queryParamMap.get('tema');
    if (old && TOPICS.some(t => t.key === old)) queueMicrotask(() => void this.router.navigate([], { queryParams: { tema: null, assunto: old }, queryParamsHandling: 'merge', replaceUrl: true, preserveFragment: true }));
    return true;
  })();
  readonly topicNow = computed(() => TOPICS.find(t => t.key === this.topic()) ?? null);
  /** The search, in the address (?q=), so a narrowed list can be shared. */
  readonly q = signal(this.route.snapshot.queryParamMap.get('q') ?? '');
  setQ(v: string): void {
    this.q.set(v);
    void this.router.navigate([], { queryParams: { q: v.trim() ? v : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  /** Which figures: all, the six strongest (shown as rows) or the others (folded under «Mais gráficos»). */
  readonly scope = signal(this.route.snapshot.queryParamMap.get('quais') ?? '');
  setScope(v: string): void {
    this.scope.set(v);
    void this.router.navigate([], { queryParams: { quais: v || null, figura: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  readonly date = ptDate;
  /** The national «sem concurso» of Contratos (categorias.json, R9), so both screens say the same number. */
  private readonly categorias = toSignal(inject(DerivedService).categorias$);
  readonly nation = computed(() => { const c = this.categorias(); return c ? marketsOf(c, null).nation : null; });
  /** The contracts the national «sem concurso» is a share of: the year's contracts without a framework agreement (R9). */
  private readonly nationBase = computed(() => { const c = this.categorias(), t = c?.total.find(x => x.year === c.year); return t ? base(t) : null; });
  private readonly ofNation = (): string => { const b = this.nationBase(), n = this.nation(); return b && n?.direct != null ? `${nf(n.direct * b / 100)} de ${nf(b)} contratos de ${n.year}` : ''; };

  /** The key numbers, as Deputados has them: the two figures that answer the question first. */
  readonly plain = computed((): StatCell[] => {
    const f = this.file();
    if (!f) return [];
    const it = f.items, out: StatCell[] = [], n = this.nation();
    // The site's one «sem concurso» (R9): every contract of the year, framework agreements left out; the same number as Contratos.
    // A count share never stands alone near euros (QA audit 30 Oct 2026): the money share of the same contracts beside it.
    if (n?.direct != null) {
      const money = n.directEuros != null ? pct(n.directEuros, 100) : null;
      out.push({ n: pct(n.direct, 100), label: `dos contratos sem concurso, ${n.year}${money ? ` · ${money} do dinheiro` : ''}`,
        info: `${this.ofNation() || 'Contratos de ' + n.year} foram sem concurso (ajuste direto), sem contar os feitos ao abrigo de acordos-quadro.${money ? ` Em dinheiro são ${money} do valor desses contratos: muitos contratos pequenos, pouco dinheiro.` : ''}` });
    }
    if (hasFigure(f, 'B7')) {
      const y = yearOf(it.B7.years), a = it.B7.values.find(v => v.year === y && isAll(v.division));
      if (a) out.push({ n: pct(a.single, a.procedures), label: `Um só concorrente, ${y}`, info: `${nf(a.single)} de ${nf(a.procedures)} procedimentos com concorrência de ${y} (concursos, consultas prévias e outros; os contratos sem concurso não entram) em que o Portal BASE indica um só concorrente.` });
    }
    return out;
  });

  /** The chips: every subject with how many figures it has (with data). */
  readonly topics = computed(() => { const f = this.file(); return f ? TOPICS.map(t => ({ ...t, n: t.ids.filter(id => hasFigure(f, id)).length })).filter(t => t.n) : []; });
  readonly total = computed(() => this.topics().reduce((s, t) => s + t.n, 0));
  /** How many figures the chip and the search leave (the count line over the list). */
  readonly shown = computed(() => { const f = this.file(); return f ? figureRows(f, { topic: this.topic() ?? '', query: this.q(), scope: this.scope() }).total : 0; });
  setTopic(key: string | null): void { void this.router.navigate([], { queryParams: { assunto: key, figura: null }, queryParamsHandling: 'merge', replaceUrl: true }); }
  /** The filters of the list: subject chips, search, which figures; the theme control is switched off (docs/design.md §6.6, "later"). */
  readonly filterDefs = computed((): FilterDef[] => [
    { kind: 'chips', key: 'assunto', label: 'Assunto', options: [{ value: '', label: 'Todos', count: this.total() }, ...this.topics().map(t => ({ value: t.key, label: t.label, count: t.n }))] },
    { kind: 'search', key: 'q', label: 'Procurar um gráfico', placeholder: 'Procurar um gráfico' },
    { kind: 'select', key: 'quais', label: 'Quais gráficos', primary: true, options: [{ value: '', label: 'Todos os gráficos' }, { value: 'fortes', label: 'Os mais fortes' }, { value: 'outros', label: 'Os outros' }] },
    { kind: 'theme', key: 'tema', label: 'Tema', off: true, offText: 'Por tema, ainda não: precisa de uma contagem por tema na recolha diária.', group: 'Os gráficos' }
  ]);
  readonly filterValues = computed((): FilterValues => ({ assunto: this.topic() ?? '', q: this.q(), quais: this.scope() }));
  onFilter(c: FilterChange): void {
    if (c.key === 'assunto') this.setTopic(c.value || null);
    else if (c.key === 'q') this.setQ(c.value);
    else if (c.key === 'quais') this.setScope(c.value);
  }
  clear(): void { this.q.set(''); this.scope.set(''); void this.router.navigate([], { queryParams: { assunto: null, figura: null, q: null, quais: null }, queryParamsHandling: 'merge', replaceUrl: true }); }

  /** A column: its figure opens in place below (?figura=), scrolled into view. */
  /** A group starts after a spacer column of its own (a margin would take the width from the group's first bar); null: one even row. */
  groupedColumns(cols: ChartCol[]): string | null {
    return cols.some(c => c.gs) ? cols.map(c => (c.gs ? '18px ' : '') + 'minmax(0, 1fr)').join(' ') : null;
  }

  openFigure(slug: string): void {
    this.q.set('');
    void this.router.navigate([], { queryParams: { figura: slug, assunto: null, q: null }, queryParamsHandling: 'merge', replaceUrl: true });
    setTimeout(() => document.getElementById('fig-' + slug)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }

  /**
   * The one chart, switched between the four figures that answer "is there competition?" (?grafico=), each drawn from that figure's
   * own counts (never a new one), one year at a time (?ano=) where the columns are not already years. A column opens its figure below.
   */
  readonly views = VIEWS;
  private readonly qp = toSignal(inject(ActivatedRoute).queryParamMap, { initialValue: null });
  readonly view = computed((): View => { const v = this.qp()?.get('grafico'); return VIEWS.some(x => x.key === v) ? v as View : 'sem-concurso'; });
  readonly chartYears = computed(() => this.file()?.years.display ?? []);
  readonly chartYear = computed(() => { const ys = this.chartYears(), y = Number(this.qp()?.get('ano')); return ys.includes(y) ? y : yearOf(ys); });
  readonly yearOptions = computed(() => this.chartYears().map(y => ({ key: '' + y, label: '' + y })));
  setChart(q: { grafico?: string | null; ano?: number | null }): void {
    // Only the keys passed are touched: a year change must not send an undefined grafico, which merge would turn into "drop the tab".
    const qp: Record<string, string | number | null> = {};
    if (q.ano !== undefined) qp['ano'] = q.ano;
    if (q.grafico !== undefined) qp['grafico'] = q.grafico === 'sem-concurso' ? null : q.grafico;
    void this.router.navigate([], { queryParams: qp, queryParamsHandling: 'merge', replaceUrl: true });
  }
  readonly chart = computed((): Chart | null => {
    const f = this.file();
    if (!f) return null;
    const it = f.items, y = this.chartYear(), v = this.view();
    // A split column (two parts) is always full height: its parts are shares, so the brick part is drawn at the rate printed above
    // it (QA audit 30 Oct 2026: columns as tall as their counts drew 23,7% as a stub and 52,1% shorter than 53,0%). A one-part
    // column (the discount) is as tall as its value against the largest.
    const done = (c: Omit<Chart, 'cols'> & { cols: Omit<ChartCol, 'h'>[] }): Chart => {
      const sum = (x: Omit<ChartCol, 'h'>) => x.segs.reduce((t, g) => t + g.n, 0), max = Math.max(1, ...c.cols.map(sum));
      return { ...c, cols: c.cols.map(x => ({ ...x, h: x.segs.length > 1 ? (sum(x) ? 100 : 0) : 100 * sum(x) / max })) };
    };
    if (v === 'um-concorrente') {
      // As "Sem concurso": one column per category (the 8 with the most procedures), as tall as its procedures, the part with a
      // single competitor on top. Eight, not twelve: on a phone a ninth column would be too thin to name.
      const b7 = it.B7, all = b7.values.find(x => isAll(x.division) && x.year === y);
      const cats = b7.values.filter(x => !isAll(x.division) && x.year === y && x.procedures >= b7.minProcedures)
        .sort((a, b) => b.procedures - a.procedures || a.division.localeCompare(b.division)).slice(0, 8);
      return done({ fig: 'b7', byYear: false, named: true, big: all ? pct(all.single, all.procedures) : '—', text: `dos concursos de ${y} tiveram um só concorrente; por categoria:`,
        info: all ? `${nf(all.single)} de ${nf(all.procedures)} procedimentos com concorrência de ${y}. Cada coluna: os procedimentos de uma das 8 categorias com mais procedimentos, de 0 a 100%; em cima, a parte com um só concorrente, a percentagem escrita por cima.` : '',
        label: 'Concursos com um só concorrente, nas 8 categorias com mais concursos', ver: 'um-concorrente',
        cols: cats.map(x => {
          const name = catShort(x.division, x.name);
          return { key: x.division, label: name.split(/,| e /)[0], aria: `${name}, ${y}`, top: pct(x.single, x.procedures), segs: [
            { cls: 'ok', n: x.procedures - x.single, title: nf(x.procedures - x.single) + ' com mais de um concorrente' },
            { cls: 'no', n: x.single, title: nf(x.single) + ' com um só concorrente' }] };
        }),
        legend: [{ cls: 'ok', label: 'Mais de um concorrente' }, { cls: 'no', label: 'Um só concorrente' }] });
    }
    if (v === 'limite') {
      const b = it.B1, cell = (lvl: number) => b.values.find(x => x.family === 'direct' && x.year === y && x.level === lvl);
      const h = cell(b.headline.level);
      // B1 counts every ajuste direto, frameworks included (lib/barometro.mjs): not the page's «sem concurso», so not that word.
      return done({ fig: 'b1', byYear: false, big: h ? nf(h.below) : '—', text: `contratos por ajuste direto logo abaixo de ${eurN(b.headline.level)} em ${y}; ${h ? nf(h.above) : '—'} logo acima`,
        info: h ? `Dos ${nf(h.below + h.above)} contratos por ajuste direto de ${y} entre 95% e 105% de ${eurN(b.headline.level)}, ${nf(h.below)} (${pct(h.below, h.below + h.above)}) ficam abaixo${h.above ? `: ${dec(h.below / h.above)} vezes mais do que acima` : ''}. ${WALL_LAW} Cada coluna: os contratos de 95% a 105% de um valor, de 0 a 100%; em cima, a parte logo abaixo do valor, a percentagem escrita por cima. Contam também os ajustes diretos ao abrigo de acordos-quadro.` : '',
        label: 'Contratos por ajuste direto logo abaixo e logo acima de cada valor redondo', ver: null,
        cols: b.levels.map(lvl => { const c = cell(lvl); return { key: '' + lvl, label: lvl >= 1000 ? nf(lvl / 1000) + ' mil' : nf(lvl), hi: lvl === b.headline.level,
          top: c && c.below + c.above ? pct(c.below, c.below + c.above) : '—', segs: [
          { cls: 'ok', n: c?.above ?? 0, title: nf(c?.above ?? 0) + ' logo acima de ' + eurN(lvl) },
          { cls: 'no', n: c?.below ?? 0, title: nf(c?.below ?? 0) + ' logo abaixo de ' + eurN(lvl) }] }; }),
        legend: [{ cls: 'ok', label: 'Logo acima do valor' }, { cls: 'no', label: 'Logo abaixo do valor' }] });
    }
    if (v === 'desconto' && it.B13) {
      const b = it.B13, cell = (k: string) => b.values.find(x => x.year === y && x.division === '*' && x.bucket === k);
      const many = cell('5+'), one = cell('1');
      const atBase = one && one.n ? `; dos ${nf(one.n)} com um só concorrente, ${nf(one.atBase)} (${pct(one.atBase, one.n)}) assinaram pelo próprio preço base` : '';
      return done({ fig: 'b13', byYear: false, big: many?.median != null ? dec(100 * many.median) + '%' : '—', text: `de desconto mediano com 5 ou mais concorrentes, em ${y}`,
        info: many ? `Mediana dos ${nf(many.n)} procedimentos de ${y} com 5 ou mais concorrentes${atBase}. Cada coluna: o desconto mediano com esse número de concorrentes.` : '',
        label: 'Desconto mediano sobre o preço base, por número de concorrentes', ver: null,
        cols: b.buckets.map(k => { const c = cell(k.key), m = c?.median ?? 0; return { key: k.key, label: k.label.replace(' concorrentes', '').replace(' concorrente', ''),
          top: c?.median == null ? '—' : dec(100 * m) + '%', segs: [{ cls: 'ok', n: Math.round(10000 * m), title: k.label + ': ' + dec(100 * m) + '% de desconto mediano' }] }; }),
        legend: [{ cls: 'ok', label: 'Desconto mediano sobre o preço base' }] });
    }
    const short: Record<string, string> = { goods: 'Bens', services: 'Serviços', works: 'Obras' };
    const vals = it.B2.values.filter(x => f.years.display.includes(x.year)).sort((a, b) => a.category.localeCompare(b.category) || a.year - b.year);
    // The big number is the site's one «sem concurso» (every contract, R9), not a sum of the columns: a contract with two parts
    // counts in both of their kinds there.
    const n = this.nation();
    const money = n?.directEuros != null ? pct(n.directEuros, 100) : null;
    return done({ fig: 'b2', byYear: true, big: n?.direct != null ? pct(n.direct, 100) : '—', text: `dos contratos de ${n?.year ?? y} foram sem concurso${money ? ` (${money} do dinheiro)` : ''}; por tipo de contrato, em número:`,
      info: `${this.ofNation() || 'Contratos'} foram sem concurso, sem contar acordos-quadro${money ? `: ${money} do dinheiro` : ''}. Cada coluna: os contratos de um tipo num ano (bens, serviços, obras), de 0 a 100%; em cima, a parte sem concurso, a percentagem escrita por cima. Conta contratos, não dinheiro. Um contrato com duas partes conta nos dois tipos.`, label: 'Sem concurso por tipo de contrato', ver: 'sem-concurso',
      cols: vals.map((x, i) => ({ key: x.category + x.year, label: String(x.year), aria: (short[x.category] ?? x.label) + ' ' + x.year, group: i === 0 || vals[i - 1].category !== x.category ? short[x.category] ?? x.label : undefined, gs: i > 0 && vals[i - 1].category !== x.category, top: pct(x.direct, x.n), segs: [
        { cls: 'ok', n: x.n - x.direct, title: nf(x.n - x.direct) + ' com concurso ou outro procedimento' },
        { cls: 'no', n: x.direct, title: nf(x.direct) + ' sem concurso' }] })),
      legend: [{ cls: 'ok', label: 'Com concurso ou outro procedimento' }, { cls: 'no', label: 'Sem concurso' }] });
  });

  private readonly title = pageTitle(
    () => 'Concorrência',
    () => 'O Estado compra com concorrência? Quanto se compra sem concurso, com um só concorrente, logo abaixo dos 20 000 € e quanto fica mais caro depois de assinar. Números do Portal BASE, com a fonte de cada um.'
  );

  /** The oldest publication day of the files the figures read (R18): once, at the end. */
  readonly day = computed(() => { const f = this.file(); return f ? dataDay(f, Object.values(f.items).flatMap(i => i.src)) : null; });

  /** The figures used to be one long page with anchors (/barometro#b3): those links now open the figure in place. */
  private readonly oldAnchor = effect(() => {
    const id = this.fragment();
    if (id && FIGURES.some(x => x.slug === id)) this.openFigure(id);
  });
  /** Arriving with a figure already open (?figura=, from a bar on the Finanças card): once the figures are drawn, go to it. */
  private arrived = false;
  private readonly arrive = effect(() => {
    if (!this.file() || this.arrived) return;
    this.arrived = true;
    const slug = this.route.snapshot.queryParamMap.get('figura');
    if (slug) setTimeout(() => document.getElementById('fig-' + slug)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  });
}
