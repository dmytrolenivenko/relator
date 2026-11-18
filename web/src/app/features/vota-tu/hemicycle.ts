/*
 * The hemicycle drawn on the back of a card in «O teu percurso» (act 4). Pure, no imports, so tools/test can run it.
 */
const GREEN = '#046A38', LINE = '#C9D1CC';

/**
 * The hemicycle of a card's back: every deputy a seat on seven arcs, the seats dealt by angle so each candidacy is a wedge like in the
 * real chamber, in the order given (the caller passes a neutral, per-journey order, never left to right). Seats of the candidacies in
 * `lit` are green. Returns the SVG and the seats lit and in all. Pure: the same inputs give the same drawing.
 */
export function hemicycleOf(units: readonly { code: string; seats: number }[], lit: ReadonlySet<string>): { svg: string; lit: number; total: number } {
  const total = units.reduce((t, u) => t + u.seats, 0), rows = 7, radii = Array.from({ length: rows }, (_, i) => 40 + i * 19), sum = radii.reduce((t, r) => t + r, 0);
  const counts = radii.map(r => Math.round(total * r / sum));
  counts[rows - 1] += total - counts.reduce((t, n) => t + n, 0);
  const seats = radii.flatMap((r, row) => Array.from({ length: counts[row] }, (_, i) => ({ r, a: Math.PI * (i + .5) / counts[row] }))).sort((x, y) => x.a - y.a || x.r - y.r);
  const owner: string[] = units.flatMap(u => Array.from({ length: u.seats }, () => u.code));
  let on = 0;
  const dots = seats.map((s, i) => {
    const isLit = lit.has(owner[i] ?? ''); if (isLit) on++;
    return `<circle cx="${(180 - s.r * 1.55 * Math.cos(s.a)).toFixed(1)}" cy="${(176 - s.r * Math.sin(s.a)).toFixed(1)}" r="3.9" fill="${isLit ? GREEN : LINE}"/>`;
  }).join('');
  return { svg: `<svg viewBox="0 0 360 186" role="img" aria-label="${on} de ${total} deputados votaram como tu">${dots}</svg>`, lit: on, total };
}
