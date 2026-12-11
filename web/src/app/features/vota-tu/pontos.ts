/**
 * The explainer's "Pontos" people, as plain SVG strings for the A dois screens (art.js is the source of the proportions:
 * eyes ±.3r at cy − .1r, cheeks ±.56r, mouth at cy + .26r, hands r .23r at ±1.02r, highlight top-left). Motion is CSS only
 * (`.pp-eye` blinks, `.pp-wave` waves, `.pp-fly` carries the phone), so a screen can be redrawn without losing it.
 * Players are the explainer's citizen greys, never a party colour.
 */
const INK = '#1C2621';
/** The explainer's citizen greys, first and second player: A dois never gives a player a party colour. */
export const CITIZEN = ['#C3BAA8', '#B5ADA5'] as const;
const f = (n: number): number => Math.round(n * 100) / 100;

export interface PontosOpts {
  cx: number; cy: number; r: number; fill: string;
  /** Eyes closed (a plain arc each) and the gaze turned away: "I am not looking". */
  shut?: boolean;
  mouth?: 'smile' | 'grin' | 'open' | 'frown' | 'flat';
  /** The right hand is up and waves. */
  wave?: boolean;
  /** Both hands up (a cheer, art.js's `clap`), or both low and in (art.js's `sad`). */
  hands?: 'up' | 'low';
  /** Blink period in seconds and its start offset, so the two never blink together. */
  blink?: number; delay?: number;
}

/** One person: ground shadow, hands, the dot, cheeks, eyes and mouth. */
export function pontos(o: PontosOpts): string {
  const { cx, cy, r, fill, shut = false, wave = false, hands, blink = 4.4, delay = 0 } = o, k = r / 26;
  const hand = (x: number, y: number, extra = ''): string =>
    `<g ${extra}><circle cx="${f(x)}" cy="${f(y)}" r="${f(6 * k)}" fill="${fill}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(6 * k)}" fill="${INK}" opacity=".18"/></g>`;
  const ey = cy - .1 * r, dx = shut ? -2.2 * k : 0;
  let s = `<ellipse cx="${cx}" cy="${f(cy + r)}" rx="${f(22 * k)}" ry="${f(3.7 * k)}" fill="${INK}" opacity=".12"/>`;
  if (hands === 'up') s += hand(cx - 1.08 * r, cy - .62 * r) + hand(cx + 1.08 * r, cy - .62 * r);
  else if (hands === 'low') s += hand(cx - .78 * r, cy + .72 * r) + hand(cx + .78 * r, cy + .72 * r);
  else s += hand(cx - 1.02 * r, cy + .38 * r) + (wave ? hand(cx + 1.05 * r, cy - .5 * r, 'class="pp-wave"') : hand(cx + 1.02 * r, cy + .38 * r));
  s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/><circle cx="${f(cx - .38 * r)}" cy="${f(cy - .44 * r)}" r="${f(.2 * r)}" fill="#fff" opacity=".25"/>`;
  for (const d of [-1, 1]) s += `<circle cx="${f(cx + d * .56 * r)}" cy="${f(cy + .18 * r)}" r="${f(3.9 * k)}" fill="#F08F7F" opacity=".4"/>`;
  for (const d of [-1, 1]) {
    const x = cx + d * .3 * r + dx;
    s += shut
      ? `<path d="M${f(x - 3.2 * k)} ${f(ey)}Q${f(x)} ${f(ey + 2.6 * k)} ${f(x + 3.2 * k)} ${f(ey)}" stroke="${INK}" stroke-width="${f(2 * k)}" fill="none" stroke-linecap="round"/>`
      : `<g class="pp-eye" style="animation-duration:${blink}s;animation-delay:${delay}s"><ellipse cx="${f(x)}" cy="${f(ey)}" rx="${f(2.9 * k)}" ry="${f(3.8 * k)}" fill="${INK}"/><circle cx="${f(x + .95 * k)}" cy="${f(ey - 1.3 * k)}" r="${f(1.05 * k)}" fill="#fff"/></g>`;
  }
  return s + pontosMouth(o);
}

/** Just the mouth of `pontos(o)`, so a picture can swap a face's mood without drawing (and cross-fading) the whole person twice. */
export function pontosMouth(o: PontosOpts): string {
  const { cx, cy, r, shut = false, mouth = 'smile' } = o, k = r / 26, dx = shut ? -2.2 * k : 0;
  const mx = cx + dx * .5, my = cy + .26 * r, P = (a: number, b: number): string => `${f(mx + a * k)} ${f(my + b * k)}`;
  return mouth === 'flat'
    ? `<path d="M${P(-3.6, 1.4)}L${P(3.6, 1.4)}" stroke="${INK}" stroke-width="${f(2.1 * k)}" fill="none" stroke-linecap="round"/>`
    : mouth === 'frown'
    ? `<path d="M${P(-4, 2.6)}Q${P(0, -1.2)} ${P(4, 2.6)}" stroke="${INK}" stroke-width="${f(2.1 * k)}" fill="none" stroke-linecap="round"/>`
    : mouth === 'open'
    ? `<path d="M${P(-3.8, -.6)}Q${P(0, 6)} ${P(3.8, -.6)}Z" fill="${INK}" stroke="${INK}" stroke-width="${f(k)}" stroke-linejoin="round"/>`
    : mouth === 'grin'
      ? `<path d="M${P(-5.8, -1.2)}Q${P(0, 8.2)} ${P(5.8, -1.2)}Z" fill="${INK}" stroke="${INK}" stroke-width="${f(k)}" stroke-linejoin="round"/><path d="M${P(-2.8, 2.6)}Q${P(0, 4.6)} ${P(2.8, 2.6)}Q${P(0, 1.2)} ${P(-2.8, 2.6)}Z" fill="#E7776B"/>`
      : `<path d="M${P(-4.7, -.6)}Q${P(0, 3.9)} ${P(4.7, -.6)}" stroke="${INK}" stroke-width="${f(2.1 * k)}" fill="none" stroke-linecap="round"/>`;
}

/** A phone with one card on it (the yellow rule is the law), centred on 0,0 and `s` times its 18 × 30 size. */
export function phoneShape(s = 1): string {
  return `<g transform="scale(${s})"><rect x="-9" y="-15" width="18" height="30" rx="3.6" fill="${INK}"/><rect x="-7" y="-12" width="14" height="23" rx="1.6" fill="#fff"/><rect x="-5" y="-9" width="10" height="2.4" rx="1.2" fill="#FFD500"/><rect x="-5" y="-5" width="8" height="1.6" rx=".8" fill="#C9D1CC"/><rect x="-5" y="-2" width="9" height="1.6" rx=".8" fill="#C9D1CC"/><circle cx="0" cy="13" r=".9" fill="#56625B"/></g>`;
}
