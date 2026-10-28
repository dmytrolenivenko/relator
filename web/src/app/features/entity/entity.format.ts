import { dec, nf } from '../barometro/barometro.util';

const NBSP = ' ';

/** Euros as the page writes them: under 1 000 € to the cent ("345,50 €"), above it whole euros with a thin grouping ("345 000 €"). */
export const eurFull = (n: number): string => Math.abs(n) < 1000
  ? `${n.toFixed(2).replace('.', ',')}${NBSP}€`
  : `${nf(n)}${NBSP}€`;

/** The same for a tile: from a million on "1,2 M€". */
/** The site's one short form (as Finanças): "1,0 mil M€" from a thousand millions, "517,8 M€" from a million, else to the euro. */
export const eurShort = (n: number): string => Math.abs(n) >= 1e9 ? `${dec(n / 1e9)}${NBSP}mil${NBSP}M€` : Math.abs(n) >= 1e6 ? `${dec(n / 1e6)}${NBSP}M€` : eurFull(n);

/** To the cent, for receipts and the JSON: "888 983,13 €". */
export const eurCent = (n: number): string => `${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)}${NBSP}€`;

/** "1 contrato", "5 contratos". */
export const plural = (n: number, one: string, many: string): string => `${nf(n)} ${n === 1 ? one : many}`;

/** Today as dd-mm-aaaa (the "consultado em" of Como citar). */
export const today = (): string => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
};
