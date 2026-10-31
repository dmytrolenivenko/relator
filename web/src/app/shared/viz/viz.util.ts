/** Shared by the Dinheiro charts: the colour ramps. */

export type Palette = 'green' | 'warn';
const RAMP: Record<Palette, [number[], number[]]> = {
  green: [[214, 228, 218], [4, 106, 56]],
  warn: [[228, 208, 198], [128, 52, 24]]
};

/** 0..1 → "rgb(…)" on the site's quiet ramp (pale → the amount colour, or light brick → brick). */
export function ramp(t: number, palette: Palette): string {
  const [a, b] = RAMP[palette], k = Math.pow(Math.max(0, Math.min(1, t)), .75);
  // An amount ramp runs from a pale wash to the page's amount colour (--amount, the section tint; docs/design.md §4.5).
  if (palette === 'green') return `color-mix(in srgb, var(--amount) ${Math.round(12 + 88 * k)}%, #FFFFFF)`;
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}

/** Where `v` sits between `lo` and `hi`, 0..1. */
export const norm = (v: number, lo: number, hi: number): number => hi > lo ? (v - lo) / (hi - lo) : 0;
