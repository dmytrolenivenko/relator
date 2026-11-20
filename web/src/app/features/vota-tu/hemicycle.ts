/*
 * The hemicycle drawn on the back of a card in «O teu percurso» (act 4). Pure, no imports, so tools/test can run it.
 * The geometry is the home chart's (home/hemicycle-geometry.ts: 8 arcs, the same radii and seat size), copied because a tested
 * module may not import a sibling; tools/test/vota-tu-prometem.test.mjs checks that the two give the same seats, so they cannot drift.
 */
const GREEN = '#046A38', LINE = '#D5DCD8';
const ROWS = 8, CX = 260, CY = 270, R0 = 110, DR = 20, SEAT_R = 7.5, VIEW_W = 520, VIEW_H = 282;

/** `total` seat positions, left to right by angle then by row, exactly as home/hemicycle-geometry.ts `spotsFor`. */
export function seatSpots(total: number): { x: number; y: number; t: number; row: number }[] {
  if (!total) return [];
  const radii = Array.from({ length: ROWS }, (_, i) => R0 + i * DR), sum = radii.reduce((a, b) => a + b, 0);
  const perRow = radii.map(r => Math.round((total * r) / sum));
  perRow[ROWS - 1] += total - perRow.reduce((a, b) => a + b, 0);
  const spots = radii.flatMap((r, row) => Array.from({ length: perRow[row] }, (_, k) => {
    const n = perRow[row], t = n === 1 ? Math.PI / 2 : Math.PI - (Math.PI * k) / (n - 1);
    return { x: CX + r * Math.cos(t), y: CY - r * Math.sin(t), t, row };
  }));
  return spots.sort((a, b) => b.t - a.t || a.row - b.row);
}

/**
 * The hemicycle of a card's back: every deputy a seat, the seats dealt left to right so each candidacy is a wedge like in the
 * real chamber, in the order given (the caller passes a neutral, per-journey order, never left to right). Seats of the candidacies in
 * `lit` are green. Returns the SVG and the seats lit and in all. Pure: the same inputs give the same drawing.
 */
export function hemicycleOf(units: readonly { code: string; seats: number }[], lit: ReadonlySet<string>): { svg: string; lit: number; total: number } {
  const total = units.reduce((t, u) => t + u.seats, 0), spots = seatSpots(total);
  const owner: string[] = units.flatMap(u => Array.from({ length: u.seats }, () => u.code));
  let on = 0;
  const dots = spots.map((s, i) => {
    const isLit = lit.has(owner[i] ?? ''); if (isLit) on++;
    return `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${SEAT_R}" fill="${isLit ? GREEN : LINE}"/>`;
  }).join('');
  return { svg: `<svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" role="img" aria-label="${on} de ${total} deputados votaram como tu">${dots}</svg>`, lit: on, total };
}
