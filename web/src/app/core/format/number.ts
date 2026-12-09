/**
 * The site's one way to write a plain number (docs/design.md §7.0 «Numbers», §11). Pure functions, no Angular.
 * Every screen formats through here: nothing writes `toLocaleString('pt-PT')` or its own `nf`/`pct`.
 */

/** A non-breaking space: a number and its unit never split over two lines. */
export const NBSP = ' ';

/** 6580 → "6 580", 1234567 → "1 234 567", 12.4 → "12" (rounded; groups with a non-breaking space from four digits). */
export const nf = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

/** 53 → "53,0", (3.14159, 2) → "3,14": fixed decimals with the comma. */
export const dec = (n: number, digits = 1): string => n.toFixed(digits).replace('.', ',');

/** 0.35 → "0,35", 12 → "12", 1234.5 → "1 234,5": up to `max` decimals, trailing zeros dropped. */
export const decUpTo = (n: number, max = 2): string => {
  const [int, frac = ''] = n.toFixed(max).replace(/\.?0+$/, '').split('.');
  return `${nf(Number(int))}${frac ? `,${frac}` : ''}`;
};

/** (53, 100) → "53,0%"; "—" when there is nothing to divide. */
export const pct = (num: number, den: number): string => den > 0 ? `${dec(100 * num / den)}%` : '—';

/** A fraction as a percentage: 0.532 → "53,2%"; null → "—". */
export const pctOf = (f: number | null | undefined): string => f == null ? '—' : `${dec(100 * f)}%`;

/** A percentage value written short: 0.03 → "< 0,1%", 4.26 → "4,3%", 12.4 → "12%", 0 → "0%". */
export const pctAuto = (v: number): string => v > 0 && v < 0.05 ? `<${NBSP}0,1%` : `${dec(v, v >= 10 || v === 0 ? 0 : 1)}%`;

/** A change in percent with the real minus: 12 → "+12%", −3.4 → "−3%", 0 → "0%". */
export const signedPct = (v: number): string => `${v > 0 ? '+' : v < 0 ? '−' : ''}${dec(Math.abs(v), 0)}%`;

/** A signed number with the real minus (U+2212): 3 → "+3", −3 → "−3", 0 → "0". */
export const signed = (n: number, digits = 0): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${dec(Math.abs(n), digits)}`;

/** (1, 'contrato', 'contratos') → "1 contrato"; (5, …) → "5 contratos". */
export const plural = (n: number, one: string, many: string): string => `${nf(n)} ${n === 1 ? one : many}`;

/** A percentage value to whole numbers: 45.6 → "46%"; null → "—". */
export const pctRound = (v: number | null | undefined): string => v == null ? '—' : `${Math.round(v)}%`;

/** (a, b) → whole percent, "<1%" when it is above zero but under one; "—" with nothing to divide. */
export const pctShare = (a: number, b: number): string => { if (!(b > 0)) return '—'; const p = 100 * a / b; return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`; };
