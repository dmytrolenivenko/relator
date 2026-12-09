
/**
 * The games' thumbnails, as markup. One place for the Vota tu hub (`vota-tu-hub.ts`, through `vota-tu-shared.ts`) and the home page
 * (`vp-game-pic`), so a game looks the same wherever it is offered (owner, 07-12-2026: «why don't we use the existing thumbs?»).
 * Neutral colours on purpose: no party is shown as closer. The CSS for them lives with whoever shows them (`.vt .pic-*` in
 * vota-tu.component.css, `.gp .pic-*` in game-pic.component.ts).
 */

/** The ten neutral dots of the Íman picture. */
export const NEUTRAL = ['#046A38', '#8FB9A1', '#E6C200', '#56625B', '#C9D1CC', '#2C5E47', '#B39A5A', '#0F3D2A', '#6E9C84', '#9AA59F'];

/**
 * "Íman": you are the dot in the middle; three neutral dots drift in, the rest drift away and fade. `sides` (the hub tile, owner
 * 3-12-2026): only three dots move (the top one and the two sides), all at once, in around you, and nothing moves away; the CSS turns
 * it into a hover transition.
 */
export function imanPic(sides = false): string {
  const near = sides ? [0, 3, 8] : [1, 4, 8];
  const HUB: Record<number, [number, number]> = { 0: [50, 27], 3: [63, 58], 8: [37, 58] };
  const dots = NEUTRAL.map((c, i) => {
    const a = 2 * Math.PI * i / 10 - Math.PI / 2, j = near.indexOf(i), b = 2 * Math.PI * j / 3 - Math.PI / 2;
    const x0 = 50 + 32 * Math.cos(a), y0 = 50 + 36 * Math.sin(a);
    const x2 = sides ? (j < 0 ? x0 : HUB[i][0]) : j < 0 ? 50 + 46 * Math.cos(a) : 50 + 11 * Math.cos(b);
    const y2 = sides ? (j < 0 ? y0 : HUB[i][1]) : j < 0 ? 50 + 48 * Math.sin(a) : 50 + 15 * Math.sin(b);
    return `<i class="${j < 0 ? '' : 'p'}" style="--c:${c};--x0:${x0.toFixed(1)}%;--y0:${y0.toFixed(1)}%;--x2:${x2.toFixed(1)}%;--y2:${y2.toFixed(1)}%;--d:${(i * .06).toFixed(2)}s"></i>`;
  }).join('');
  return `<span class="pic pic-fg" aria-hidden="true"><span class="ring"></span><span class="you"></span>${dots}</span>`;
}

/** «Maioria»: a clean half-circle of seats in three even rows, a bit more than half of them (from the left) lit in dark green, a dashed line down the middle. */
export const maioriaPic = (): string => {
  const rows = [[80, 21], [61, 16], [42, 11]], seats: { a: number; x: number; y: number }[] = [];
  for (const [r, n] of rows) for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / (n - 1)); seats.push({ a, x: 100 + r * Math.cos(a), y: 96 - r * Math.sin(a) }); }
  seats.sort((p, q) => q.a - p.a);
  const lit = Math.ceil(seats.length / 2) + 1;
  const dots = seats.map((s, i) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="5"${i < lit ? '' : ' class="off"'}/>`).join('');
  return `<span class="pic pic-mj" aria-hidden="true"><svg viewBox="0 0 200 104" role="img">${dots}<line class="maj" x1="100" y1="4" x2="100" y2="92"/></svg></span>`;
};

/** «Às cegas»: lines of text, the highlighted one is the proposal. */
export const cegasPic = (): string => '<span class="pic pic-b" aria-hidden="true"><span></span><span></span><span class="r"></span><span></span></span>';

/** The picture of a game by its id, for the three the home shows; '' when a game has none here. */
export function gamePic(id: string): string {
  return id === 'funil' ? imanPic(true) : id === 'cartas' ? maioriaPic() : id === 'cegas' ? cegasPic() : '';
}
