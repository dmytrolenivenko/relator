/*
 * «O teu percurso» with a friend (panel r15: all four testers' first wish, «Juntar um amigo»). The link carries only the sender's rounded points
 * per candidacy and who their result named: no name, no answer, nothing stored on a server (data minimisation, RGPD). The friend plays their own
 * journey; at the end both maps are drawn on one plate. No verdict on anyone: only how close the two journeys came.
 * Pure: no DOM; tools/test/vota-tu-par.test.mjs pins it.
 */

/** A journey as the link carries it: points per candidacy (integers) and the result's name(s). */
export interface Par { s: Record<string, number>; w: string[] }

/** The query parameter the link uses: /vota-tu/percurso?par=… */
export const PAR_KEY = 'par';

/** «AD.-3_CH.5_PS.0~L»: one token per candidacy, then the result. Only the given units, rounded, clamped to ±99. */
export function encodePar(p: Par, units: readonly string[]): string {
  const s = units.filter(u => typeof p.s[u] === 'number' && Number.isFinite(p.s[u])).map(u => `${u}.${Math.max(-99, Math.min(99, Math.round(p.s[u])))}`).join('_');
  return `${s}~${p.w.filter(u => units.includes(u)).join('.')}`;
}

/** The friend's journey from a link, or null when it is not one: unknown candidacies dropped, at least MIN_PAR of them, numbers only. */
export function decodePar(raw: string | null | undefined, units: readonly string[]): Par | null {
  if (!raw || raw.length > 400) return null;
  const [sPart, wPart = ''] = raw.split('~');
  const s: Record<string, number> = {};
  for (const tok of sPart.split('_')) {
    const k = tok.lastIndexOf('.'), u = tok.slice(0, k), v = Number(tok.slice(k + 1));
    if (k > 0 && units.includes(u) && Number.isInteger(v) && Math.abs(v) <= 99) s[u] = v;
  }
  if (Object.keys(s).length < MIN_PAR) return null;
  return { s, w: wPart.split('.').filter(u => units.includes(u)).slice(0, 2) };
}
/** Fewer candidacies in common than this, and two maps say nothing about each other. */
export const MIN_PAR = 3;

/**
 * How alike two maps are: the correlation of the two sets of points over the candidacies both have (−1 opposite, 1 the same order and
 * spacing). Null with fewer than MIN_PAR in common, or when either gave every candidacy the same points.
 */
export function closeness(a: Record<string, number | null>, b: Record<string, number | null>, units: readonly string[]): number | null {
  const us = units.filter(u => typeof a[u] === 'number' && typeof b[u] === 'number');
  if (us.length < MIN_PAR) return null;
  const xs = us.map(u => a[u] as number), ys = us.map(u => b[u] as number);
  const mx = xs.reduce((t, x) => t + x, 0) / xs.length, my = ys.reduce((t, y) => t + y, 0) / ys.length;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < us.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/** The closeness in five steps, as the plate says it. */
export type ParLevel = 'igual' | 'perto' | 'meio' | 'longe' | 'oposto';
export const parLevel = (r: number): ParLevel => r >= 0.75 ? 'igual' : r >= 0.35 ? 'perto' : r >= -0.1 ? 'meio' : r >= -0.5 ? 'longe' : 'oposto';
export const PAR_WORD: Record<ParLevel, string> = { igual: 'Quase o mesmo mapa', perto: 'Perto', meio: 'Meio caminho', longe: 'Longe', oposto: 'Mapas opostos' };

/**
 * The rows the plate shows (never too many): each one's first three, together, at most `n`, the closest to either of them first.
 * `near(u)` for each of the two = its points over its own best (1 = the one closest to that reader, 0 or less = far).
 */
export function parRows(a: Record<string, number | null>, b: Record<string, number>, units: readonly string[], n = 5): { u: string; me: number | null; them: number | null }[] {
  const top = (sc: Record<string, number | null>): string[] => units.filter(u => typeof sc[u] === 'number').sort((x, y) => (sc[y] as number) - (sc[x] as number)).slice(0, 3);
  const scale = (sc: Record<string, number | null>) => { const vs = units.flatMap(u => typeof sc[u] === 'number' ? [sc[u] as number] : []), hi = Math.max(...vs), lo = Math.min(...vs), span = Math.max(1, hi - lo); return (u: string): number | null => typeof sc[u] === 'number' ? ((sc[u] as number) - lo) / span : null; };
  const na = scale(a), nb = scale(b);
  const pick = [...new Set([...top(a), ...top(b)])].sort((x, y) => Math.max(na(y) ?? 0, nb(y) ?? 0) - Math.max(na(x) ?? 0, nb(x) ?? 0)).slice(0, n);
  return pick.map(u => ({ u, me: na(u), them: nb(u) }));
}
