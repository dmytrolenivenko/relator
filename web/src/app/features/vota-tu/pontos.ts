/**
 * The people and party dots of the Vota tu screens, as plain SVG strings. Owner rule (09-12 and 10-12-2026): no faces and no smiles,
 * ever. A person is a flat disc with the plain account icon in white (the same icon as A dois and the entry pickers); a party is a flat
 * disc in its colour (`icon: false`), its initials next to it in the markup. Nothing here blinks or changes mood; a screen that wants
 * motion moves the whole dot (CSS), never a face.
 */
const INK = '#1C2621';
/** The citizen greys, first and second player: a person never gets a party colour. */
export const CITIZEN = ['#C3BAA8', '#B5ADA5'] as const;
const f = (n: number): number => Math.round(n * 100) / 100;

export interface PontosOpts {
  cx: number; cy: number; r: number; fill: string;
  /** false: a party (a flat disc, no icon). Default true: a person (the account icon on the disc). */
  icon?: boolean;
}

/** One person (or, with `icon: false`, one party): a soft ground shadow and a flat disc, the account icon on it. Never a face. */
export function pontos(o: PontosOpts): string {
  const { cx, cy, r, fill, icon = true } = o, k = r / 26;
  let s = `<ellipse cx="${cx}" cy="${f(cy + r)}" rx="${f(22 * k)}" ry="${f(3.7 * k)}" fill="${INK}" opacity=".12"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  if (icon) {
    const z = (r * 1.5) / 24, x = cx - 12 * z, y = cy - 12 * z;
    s += `<g transform="translate(${f(x)} ${f(y)}) scale(${z.toFixed(3)})" fill="#fff"><circle cx="12" cy="8" r="4.2"/><path d="M4.6 20.4c.6-3.9 3.7-6.5 7.4-6.5s6.8 2.6 7.4 6.5Z"/></g>`;
  }
  return s;
}

/** A phone with one card on it (the yellow rule is the law), centred on 0,0 and `s` times its 18 × 30 size. */
export function phoneShape(s = 1): string {
  return `<g transform="scale(${s})"><rect x="-9" y="-15" width="18" height="30" rx="3.6" fill="${INK}"/><rect x="-7" y="-12" width="14" height="23" rx="1.6" fill="#fff"/><rect x="-5" y="-9" width="10" height="2.4" rx="1.2" fill="#FFD500"/><rect x="-5" y="-5" width="8" height="1.6" rx=".8" fill="#C9D1CC"/><rect x="-5" y="-2" width="9" height="1.6" rx=".8" fill="#C9D1CC"/><circle cx="0" cy="13" r=".9" fill="#56625B"/></g>`;
}
