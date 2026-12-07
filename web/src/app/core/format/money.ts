import { NBSP, dec, nf } from './number';

/**
 * The site's one way to write euros (docs/design.md §7.0 «Money», §11): «M€» glued, «mil M€» for thousands of millions,
 * a non-breaking space before the symbol, an en dash without spaces in a range. Pure functions, no Angular.
 */

/** 345.5 → "345,50 €" (under 1 000 to the cent); 345000 → "345 000 €". */
export const eurFull = (n: number): string => Math.abs(n) < 1000 ? `${n.toFixed(2).replace('.', ',')}${NBSP}€` : `${nf(n)}${NBSP}€`;

/** To the cent, for receipts: 888983.13 → "888 983,13 €". */
export const eurCent = (n: number): string => `${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)}${NBSP}€`;

/** Whole euros: 533549 → "533 549 €". */
export const eurWhole = (n: number): string => `${nf(n)}${NBSP}€`;

/** The short form for a list column or a tile: 8727000000 → "8,7 mil M€", 3139664 → "3,1 M€", 585950 → "586 mil €", 345 → "345 €". */
export const eurShort = (n: number): string => Math.abs(n) >= 1e9 ? `${dec(n / 1e9)}${NBSP}mil${NBSP}M€`
  : Math.abs(n) >= 1e6 ? `${dec(n / 1e6)}${NBSP}M€`
  : Math.abs(n) >= 1e3 ? `${nf(n / 1e3)}${NBSP}mil${NBSP}€` : eurWhole(n);

/** The same short form for an amount given in millions of euros: 26665.3 → "26,7 mil M€", 874.2 → "874 M€". */
export const eurMillions = (m: number): string => Math.abs(m) >= 1000 ? `${dec(m / 1000)}${NBSP}mil${NBSP}M€` : `${nf(m)}${NBSP}M€`;

/** A long phrase for a sentence: 584131785.88 → "584,1 milhões de €"; from a thousand millions "mil milhões de €". */
export const eurLong = (e: number): string => Math.abs(e) >= 1e9 ? `${dec(e / 1e9)} mil milhões de €` : `${dec(e / 1e6)} milhões de €`;

/** One decimal, dropped when it is a zero: 1.0 → "1", 0.9 → "0,9". */
const dec1 = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');

/** A range in few characters: (700000, 800000) → "700–800 mil €", (900000, 1000000) → "0,9–1 M€". */
export const eurRange = (min: number, max: number): string => {
  const inM = max >= 999_500;
  const part = (n: number) => inM ? dec1(n / 1e6) : nf(n / 1e3);
  return `${part(min)}–${part(max)}${NBSP}${inM ? 'M€' : `mil${NBSP}€`}`;
};

/** An amount as the Transparency Register gives it (`abs`, or a band `min`/`max`). */
export interface DeclaredMoney { abs?: number | null; min?: number | null; max?: number | null }

/** The register's text form: "533 549 €", "100 000 € a 199 999 €", "até 10 000 €", "1 000 € ou mais"; null without an amount. */
export function eurDeclared(m: DeclaredMoney | null | undefined): string | null {
  if (!m) return null;
  if (m.abs != null) return eurWhole(m.abs);
  if (m.min != null && m.max != null) return `${eurWhole(m.min)} a ${eurWhole(m.max)}`;
  if (m.max != null) return `até ${eurWhole(m.max)}`;
  if (m.min != null) return `${eurWhole(m.min)} ou mais`;
  return null;
}

/** The register's amount in few characters, for a card: "533 mil €", "700–800 mil €", "1,2 M€", "até 10 mil €"; null without one. */
export function eurDeclaredShort(m: DeclaredMoney | null | undefined): string | null {
  if (!m) return null;
  if (m.abs != null) return eurShort(m.abs);
  if (m.min != null && m.max != null) return eurRange(m.min, m.max);
  if (m.max != null) return `até ${eurShort(m.max)}`;
  if (m.min != null) return `${eurShort(m.min)} ou mais`;
  return null;
}
