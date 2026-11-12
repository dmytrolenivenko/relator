/*
 * The hemicycle's geometry, in SVG units (viewBox 520 × 282): 8 arcs around (CX, CY), seats spread along each arc.
 * One place for the home chart (hemicycle.component.ts) and the seat card drawn on a canvas (vota-tu/seat-card.ts), so the two
 * can never drift. Pure: no imports.
 */
export const ROWS = 8, CX = 260, CY = 270, R0 = 110, DR = 20, SEAT_R = 7.5;
export const VIEW_W = 520, VIEW_H = 282;

export interface Spot { x: number; y: number; t: number; row: number }

/**
 * `total` seat positions, ordered left to right by angle (then by row): the first seats belong to the first party in the
 * file's order, and so on. Rows get seats in proportion to their radius.
 */
export function spotsFor(total: number): Spot[] {
  if (!total) return [];
  const radii = Array.from({ length: ROWS }, (_, i) => R0 + i * DR);
  const sum = radii.reduce((a, b) => a + b, 0);
  const perRow = radii.map(r => Math.round((total * r) / sum));
  perRow[ROWS - 1] += total - perRow.reduce((a, b) => a + b, 0);
  const spots: Spot[] = [];
  radii.forEach((r, row) => {
    const n = perRow[row];
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? Math.PI / 2 : Math.PI - (Math.PI * k) / (n - 1);
      spots.push({ x: CX + r * Math.cos(t), y: CY - r * Math.sin(t), t, row });
    }
  });
  return spots.sort((a, b) => b.t - a.t || a.row - b.row);
}
