import { BarometroFile, Category, CategoriasFile, CategoryYear } from '../../core/models/derived.models';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { MONTHS, dec, nf } from '../barometro/barometro.util';
import { base, baseEuros, catShort, eurS } from './fin-format';

const NBSP = ' ';

const pc = (v: number): string => v > 0 && v < 0.05 ? `<${NBSP}0,1%` : `${dec(v, v >= 10 || v === 0 ? 0 : 1)}%`;
const signed = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${dec(Math.abs(v), 0)}%`;
const times = (v: number): string => `${dec(v, v >= 10 ? 0 : 1)} vezes`;
const share = (a: number, b: number): number | null => b > 0 ? 100 * a / b : null;

/** The cells under which a rate is not shown (tools/lib/constants.mjs N_CELL, MIN_PROCEDURES_PERCENT). */
const N_CELL = 30;
const MIN_PROCEDURES = 10;
/** The wall is read only when at least this many direct awards sit just under 20 000 €. */
const MIN_WALL = 10;

/** One CPV division with everything the Barómetro also knows about it, for the year the category file speaks of. */
export interface Market {
  c: Category;
  code: string;
  name: string;
  y: CategoryYear;
  prev: CategoryYear | null;
  euros: number;
  /** % of all contracts of the year. */
  ofTotal: number | null;
  growth: number | null;
  direct: number | null;
  directEuros: number | null;
  single: { single: number; procedures: number; pct: number } | null;
  wallRatio: number | null;
  publishDays: number | null;
  framework: number | null;
  peaks: string[];
  renew: { withSuccessor: number; leads: number; sameSupplier: number } | null;
  /** % of the value added after signing (B10's rule): price rises over the year's value. */
  rises: number | null;
}

/** The national figure of each rate (all contracts), the reference beside a category's own. */
export interface Nation {
  year: number;
  contracts: number;
  euros: number;
  direct: number | null;
  directEuros: number | null;
  growth: number | null;
  single: number | null;
  wallRatio: number | null;
  topShare: number | null;
  pairsShare: number | null;
  rises: number | null;
  risesEuros: number | null;
}

export function marketsOf(file: CategoriasFile, baro: BarometroFile | null | undefined): { markets: Market[]; nation: Nation } {
  const yr = file.year;
  const at = (ys: CategoryYear[], y: number) => ys.find(x => x.year === y) ?? null;
  const tot = at(file.total, yr)!, totPrev = at(file.total, yr - 1);
  const it = baro?.items;
  const b7 = (d: string) => it?.B7.values.find(v => v.year === yr && v.division === d) ?? null;
  const all7 = b7('*');
  const nWall = it?.B1.values.find(v => v.family === 'direct' && v.year === yr && v.level === 20000);
  const markets = file.divisions.map((c): Market => {
    const y = at(c.years, yr) ?? { year: yr, contracts: 0, euros: 0, direct: 0, directEuros: 0, small: 0 };
    const prev = at(c.years, yr - 1);
    const s7 = b7(c.division);
    const enough = y.contracts >= N_CELL;
    const b8 = it?.B8.values.find(v => v.division === c.division);
    const b9 = it?.B9.values.find(v => v.division === c.division);
    const b6 = it?.B6.divisions.find(v => v.key === c.division);
    return {
      c, code: c.division, name: c.name, y, prev, euros: y.euros,
      ofTotal: share(y.euros, tot.euros),
      growth: enough && prev && prev.contracts >= N_CELL && prev.euros > 0 ? 100 * (y.euros / prev.euros - 1) : null,
      direct: base(y) >= N_CELL ? share(y.direct, base(y)) : null,
      directEuros: base(y) >= N_CELL ? share(y.directEuros, baseEuros(y)) : null,
      single: s7 && s7.procedures >= MIN_PROCEDURES ? { single: s7.single, procedures: s7.procedures, pct: 100 * s7.single / s7.procedures } : null,
      wallRatio: c.wall.below >= MIN_WALL ? c.wall.below / Math.max(1, c.wall.above) : null,
      publishDays: b8 && b8.publish.n >= N_CELL ? b8.publish.median : null,
      framework: b9 ? share(b9.framework, b9.n) : null,
      peaks: (it?.B4.rows ?? []).filter(r => r.division === c.division).map(r => MONTHS[r.month - 1]),
      renew: b6 ? { withSuccessor: b6.withSuccessor, leads: b6.leads, sameSupplier: b6.sameSupplier } : null,
      rises: enough && c.rises && y.euros > 0 ? 100 * c.rises.exceedsEuros / y.euros : null
    };
  });
  const nation: Nation = {
    year: yr, contracts: tot.contracts, euros: tot.euros,
    direct: share(tot.direct, base(tot)), directEuros: share(tot.directEuros, baseEuros(tot)),
    growth: totPrev && totPrev.euros > 0 ? 100 * (tot.euros / totPrev.euros - 1) : null,
    single: all7 && all7.procedures ? 100 * all7.single / all7.procedures : null,
    wallRatio: nWall && nWall.above ? nWall.below / nWall.above : null,
    topShare: file.distribution.topShare.p50, pairsShare: file.distribution.pairsShare.p50,
    rises: file.totalRises && tot.euros > 0 ? 100 * file.totalRises.exceedsEuros / tot.euros : null,
    risesEuros: file.totalRises?.exceedsEuros ?? null
  };
  return { markets, nation };
}

/* ------------------------------------------------------------------ *
 * Lenses: the one list of categories, read by one number at a time
 * ------------------------------------------------------------------ */

export type LensKey = 'valor' | 'crescimento' | 'sem-concurso' | 'um-concorrente' | 'concentracao' | 'mais-caro' | 'parede';

export interface Lens {
  key: LensKey;
  label: string;
  /** What the list shows, under the buttons. */
  note: (n: Nation) => string;
  value: (m: Market) => number | null;
  text: (v: number) => string;
  /** The reference drawn as a tick on every bar, and its name. */
  ref: (n: Nation) => number | null;
  refLabel: string;
  /** The line under each name. */
  meta: (m: Market) => string;
}

export const LENSES: Lens[] = [
  { key: 'valor', label: 'Valor', value: m => m.euros, text: eurS, ref: () => null, refLabel: '',
    note: n => `Valor dos contratos de ${n.year}.`,
    meta: m => `${nf(m.y.contracts)} contratos · ${m.ofTotal === null ? '—' : pc(m.ofTotal)} do total` },
  { key: 'crescimento', label: 'Crescimento', value: m => m.growth, text: signed, ref: n => n.growth, refLabel: 'todas as categorias',
    note: n => `De ${n.year - 1} para ${n.year}. Todas: ${n.growth === null ? '—' : signed(n.growth)}.`,
    meta: m => m.prev ? `${eurS(m.prev.euros)} → ${eurS(m.euros)}` : '' },
  { key: 'sem-concurso', label: 'Sem concurso', value: m => m.direct, text: pc, ref: n => n.direct, refLabel: 'todas as categorias',
    note: n => `Parte dos contratos sem concurso (ajuste direto), sem contar acordos-quadro. Todas: ${n.direct === null ? '—' : pc(n.direct)} dos contratos, ${n.directEuros === null ? '—' : pc(n.directEuros)} do dinheiro.`,
    meta: m => m.direct === null ? '' : `${pc(m.direct)} dos contratos${m.directEuros === null ? '' : ` · ${pc(m.directEuros)} do dinheiro`}` },
  { key: 'um-concorrente', label: 'Um só concorrente', value: m => m.single?.pct ?? null, text: pc, ref: n => n.single, refLabel: 'todas as categorias',
    note: n => `Concursos com uma só empresa. Todas: ${n.single === null ? '—' : pc(n.single)}.`,
    meta: m => m.single ? `${nf(m.single.single)} de ${nf(m.single.procedures)} concursos` : '' },
  { key: 'concentracao', label: 'Poucas empresas', value: m => m.c.topShare, text: pc, ref: n => n.topShare, refLabel: 'a mediana',
    note: n => `Valor nas 3 maiores empresas. Mediana: ${n.topShare === null ? '—' : pc(n.topShare)}.`,
    meta: m => `${nf(m.c.suppliers)} empresas` },
  { key: 'mais-caro', label: 'Mais caro depois', value: m => m.rises, text: v => `${dec(v, v >= 10 ? 0 : 1)}%`, ref: n => n.rises, refLabel: 'todas as categorias',
    note: n => `Valor acrescentado depois de assinar. Todas: ${n.rises === null ? '—' : dec(n.rises, 1) + '%'}.`,
    meta: m => m.c.rises ? `+${eurS(m.c.rises.exceedsEuros)} em ${nf(m.c.rises.exceeds)} contratos` : '' },
  { key: 'parede', label: 'Abaixo dos 20 mil', value: m => m.wallRatio, text: times, ref: n => n.wallRatio, refLabel: 'todas as categorias',
    note: n => `Ajustes diretos logo abaixo de 20 000 € por cada um logo acima. Todas: ${n.wallRatio === null ? '—' : times(n.wallRatio)}.`,
    meta: m => `${nf(m.c.wall.below)} abaixo · ${nf(m.c.wall.above)} acima` }
];
export const lensOf = (key: string | null | undefined): Lens => LENSES.find(l => l.key === key) ?? LENSES[0];

/* ------------------------------------------------------------------ *
 * The landing page's four findings: each one a sentence and the category it points to
 * ------------------------------------------------------------------ */

export interface Finding { big: string; text: string; code: string | null; lens: LensKey }

export function findings(markets: Market[], n: Nation): Finding[] {
  const byEuros = [...markets].sort((a, b) => b.euros - a.euros);
  const [a, b] = byEuros;
  const out: Finding[] = [];
  if (a && b) out.push({ big: pc(100 * (a.euros + b.euros) / n.euros), lens: 'valor', code: a.code, text: `do dinheiro em 2 categorias: ${catShort(a.code, a.name)} e ${catShort(b.code, b.name)}` });
  if (n.direct !== null && n.directEuros !== null) out.push({ big: pc(n.direct), lens: 'sem-concurso', code: null, text: `dos contratos sem concurso: só ${pc(n.directEuros)} do dinheiro` });
  const wall = markets.filter(m => m.wallRatio !== null && m.c.wall.below >= N_CELL).sort((x, y) => y.wallRatio! - x.wallRatio!)[0];
  if (wall) out.push({ big: times(wall.wallRatio!), lens: 'parede', code: wall.code, text: `mais contratos logo abaixo de 20 000 €: ${catShort(wall.code, wall.name)}` });
  if (n.risesEuros) out.push({ big: `+${eurS(n.risesEuros)}`, lens: 'mais-caro', code: null, text: 'acrescentados depois de assinar' });
  return out;
}

/* ------------------------------------------------------------------ *
 * A category's answers: one question, one sentence, the category beside the reference
 * ------------------------------------------------------------------ */

export interface Answer {
  key: string;
  q: string;
  text: string;
  /** Bar: the category's value and the reference on one scale (0–100); null when there is nothing to compare. */
  bar: { pct: number; tick: number | null; value: string; ref: string } | null;
  /** Above / below the reference by more than a sixth: said in words beside the bar, never only in colour. */
  vs: 'acima' | 'abaixo' | 'perto' | null;
}

const compare = (v: number, r: number | null): Answer['vs'] => r === null ? null : v > r * 7 / 6 ? 'acima' : v < r * 5 / 6 ? 'abaixo' : 'perto';
const scaled = (v: number, r: number | null, text: (x: number) => string, refName: string, max = Math.max(v, r ?? 0) * 1.1 || 1) =>
  ({ pct: 100 * v / max, tick: r === null ? null : 100 * r / max, value: text(v), ref: r === null ? '' : `${refName}: ${text(r)}` });

export function answers(m: Market, n: Nation): Answer[] {
  const out: Answer[] = [];
  const c = m.c;
  out.push({ key: 'valor', q: 'Quanto se contratou', text: `${eurS(m.euros)} · ${nf(m.y.contracts)} contratos`,
    bar: m.growth === null ? null : { ...scaled(Math.max(0, m.growth), n.growth === null ? null : Math.max(0, n.growth), signed, 'Todas'), value: signed(m.growth) },
    vs: m.growth === null ? null : compare(m.growth, n.growth) });
  if (c.topShare !== null) out.push({ key: 'concentracao', q: 'Nas 3 maiores empresas', text: `de ${nf(c.suppliers)} que venderam`,
    bar: scaled(c.topShare, n.topShare, pc, 'Mediana'), vs: compare(c.topShare, n.topShare) });
  if (m.direct !== null) out.push({ key: 'sem-concurso', q: 'Sem concurso', text: `${nf(m.y.direct)} de ${nf(base(m.y))} contratos sem acordo-quadro${m.directEuros === null ? '' : `; ${pc(m.directEuros)} do dinheiro`}`,
    bar: scaled(m.direct, n.direct, pc, 'Todas'), vs: compare(m.direct, n.direct) });
  if (m.single) out.push({ key: 'um-concorrente', q: 'Um só concorrente', text: `${nf(m.single.single)} de ${nf(m.single.procedures)} concursos`,
    bar: scaled(m.single.pct, n.single, pc, 'Todas'), vs: compare(m.single.pct, n.single) });
  if (m.rises !== null && c.rises) out.push({ key: 'mais-caro', q: 'Mais caro depois de assinado', text: `+${eurS(c.rises.exceedsEuros)} em ${nf(c.rises.exceeds)} contratos`,
    bar: scaled(m.rises, n.rises, v => `${dec(v, 1)}%`, 'Todas'), vs: compare(m.rises, n.rises) });
  if (c.pairsShare !== null) out.push({ key: 'pares', q: 'Os mesmos pares', text: 'comprador e fornecedor com 3+ contratos',
    bar: scaled(c.pairsShare, n.pairsShare, pc, 'Mediana'), vs: compare(c.pairsShare, n.pairsShare) });
  if (m.wallRatio !== null) out.push({ key: 'parede', q: 'Abaixo dos 20 mil', text: `${nf(c.wall.below)} abaixo · ${nf(c.wall.above)} acima`,
    bar: scaled(m.wallRatio, n.wallRatio, times, 'Todas'), vs: compare(m.wallRatio, n.wallRatio) });
  return out;
}

/** One receipt line per rule the category page reads, for each file year it names. */
export function categoryReceipts(file: CategoriasFile, keys: (keyof CategoriasFile['rules'])[], label: string, value: string): ReceiptItem[] {
  const ys = keys.some(k => k === 'totals' || k === 'direct') ? file.years : [file.year];
  return keys.flatMap(k => ys.map(y => ({
    label: `${label} (ficheiro de ${y})`, value,
    src: { source: sourceKey(file.sources, `base-${y}`), field: k === 'totals' ? 'cpv, precoContratual' : k === 'direct' ? 'tipoprocedimento, cpv' : 'adjudicante, adjudicatarios, cpv, precoContratual', rule: file.rules[k] }
  })));
}

