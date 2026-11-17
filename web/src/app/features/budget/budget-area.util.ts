import { BudgetFile, BudgetYear } from '../../core/models/budget.models';
import { TutelasFile } from '../../core/models/derived.models';
import { AREA_MINISTRIES } from '../../core/site/themes';

/**
 * An Orçamento area worked out once for its two places (docs/design.md §7.3): the row opened in place on /orcamento (level 2) and
 * the area's own page /orcamento/area/:code (level 3). Arithmetic on budget.json and tutelas.json only; nothing is scored.
 */

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "26665.3" (millions) → "26,7 mil M€"; under a thousand millions → "874 M€". */
export const eurM = (m: number): string => Math.abs(m) >= 1000
  ? `${(m / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil M€`
  : `${Math.round(m).toLocaleString('pt-PT')} M€`;

export const pctOf = (a: number, b: number): number => b > 0 ? Math.round(100 * a / b) : 0;

/** One COFOG group of an area: its euros in the headline year (Eurostat), its share of the area, and its years when the file has them. */
export interface AreaPart { i: number; name: string; v: number | null; share: number | null; bar: number; years: { year: number; v: number | null }[] }

/** The area's groups, most money first; a group with no value last ("sem valor", never 0). */
export function areaParts(f: BudgetFile, code: string, includes: string[]): AreaPart[] {
  const gm = f.groupMoney, vals = gm.byArea[code] ?? [];
  const total = vals.reduce((t: number, v) => t + (v ?? 0), 0);
  const hist = gm.history?.[code], years = gm.years ?? [];
  return includes.map((name, i) => {
    const v = vals[i] ?? null;
    return {
      i, name, v, share: v === null || total <= 0 ? null : 100 * v / total, bar: total > 0 ? 100 * (v ?? 0) / total : 0,
      years: hist ? years.map((year, k) => ({ year, v: hist[i]?.[k] ?? null })) : []
    };
  }).sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
}

/** "81%", "<1%" or "" (no value). */
export const shareText = (s: number | null): string => s === null ? '' : s > 0 && s < 1 ? '<1%' : `${Math.round(s)}%`;

/** The opened row's one line: what the area is mostly made of ("Sobretudo Velhice (81%) e Sobrevivência (9%)."). */
export function partsLine(parts: AreaPart[]): string {
  const top = parts.filter(p => p.share !== null && p.share >= 5).slice(0, 2);
  if (!top.length) return '';
  const w = top.map(p => `${p.name} (${shareText(p.share)})`);
  return `Sobretudo ${w.join(' e ')}.`;
}

/** The ministries that run an area (themes.ts AREA_MINISTRIES), with what their bodies contracted in tutelas.json's year. */
export function areaMinistries(t: TutelasFile | null | undefined, code: string) {
  const by = new Map((t?.ministries ?? []).map(m => [m.name, m]));
  return (AREA_MINISTRIES[code] ?? []).filter(n => by.has(n)).map(name => {
    const m = by.get(name)!, y = m.years.find(x => x.year === t!.year);
    return { name, short: name.replace(/^Ministério d[aeo]s? /, ''), euros: y?.euros ?? 0, contracts: y?.contracts ?? 0, year: t!.year, bodies: m.bodies };
  });
}

/**
 * The area's pace at one month of the year: spent so far over its approved money, the even pace of the months gone by (only while
 * the year runs), and the same month of the year before over that year's approved. Null without that month's file.
 */
export function areaPace(y: BudgetYear | null, prev: BudgetYear | null, month: number | null, code: string) {
  const plan = y?.plan.byArea[code] ?? 0, m = month ? y?.months?.find(x => x.month === month) : null;
  if (!m || !(plan > 0)) return null;
  const spent = m.byArea[code] ?? 0, pct = pctOf(spent, plan);
  const even = m.month < 12 ? Math.round(100 * m.month / 12) : null;
  const b = prev?.months?.find(x => x.month === m.month), bPlan = prev?.plan.byArea[code] ?? 0;
  return {
    month: MONTHS[m.month - 1], monthN: m.month, spent, pct, even,
    // The row's brick word: well behind the months gone by.
    under: even !== null && pct < even - 10,
    before: b && bPlan > 0 ? pctOf(b.byArea[code] ?? 0, bPlan) : null, prevYear: prev?.year ?? null
  };
}
