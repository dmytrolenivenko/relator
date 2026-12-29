/*
 * «A dois · A mesa» (vota-tu-dois.ts) as pure functions (Máscaras Fora plan §12): the verdict on one card, the cards where people split
 * (the most evenly divided laws first, no small matters), who is among the cards both settled, and the sentences of «O acordo».
 * No DOM; imports types only (tools/test/lib/ts.mjs); tools/test/vota-tu-dois.test.mjs pins every rule. Evidence is by group (a law's
 * position per group), places are by candidacy (a unit: AD = PSD + CDS-PP, whose joined position reads «F|C»), as plan §6.
 */
import type { Law } from './vota-tu-data';

export type Ans = 'F' | 'A' | 'C' | 'skip';

/** Cards in a game, how many of them can come back for a joint answer, the fewest answers that make a name worth saying. */
export const N_CARDS = 8, MAX_SETTLE = 3, MIN_NAME = 3;

/* ---------- One card: the verdict ---------- */

export type Kind = 'same' | 'half' | 'opp' | 'skip';

/** Iguais (same answer), Quase (one abstained), Separaram-se (for and against), Não conta («não sei» by one or both). */
export function kindOf(a: Ans, b: Ans): Kind {
  if (a === 'skip' || b === 'skip') return 'skip';
  return a === b ? 'same' : a === 'A' || b === 'A' ? 'half' : 'opp';
}
export const VERDICT: Record<Kind, string> = { same: 'Iguais', half: 'Quase', opp: 'Separaram-se', skip: 'Não conta' };
export const ANSWER: Record<Ans, string> = { F: 'Concordo', A: 'Abstenho-me', C: 'Discordo', skip: 'Não sei' };

/* ---------- The deck: where people split ---------- */

const pos = (l: Pick<Law, 'pos'>, g: string): 'F' | 'A' | 'C' | null => { const p = l.pos[g]; return p === 'F' || p === 'A' || p === 'C' ? p : null; };

/**
 * How evenly the groups divide on a law: |for − against| over the groups that have a position (0 = as split as it gets). Abstentions do not
 * count on either side. A law with fewer than 4 positions is as uneven as it gets (nothing to split).
 */
export function unevenness(law: Pick<Law, 'pos'>, groups: readonly string[]): number {
  const ps = groups.map(g => pos(law, g)).filter((x): x is 'F' | 'A' | 'C' => x !== null);
  if (ps.length < 4) return 99;
  return Math.abs(ps.filter(p => p === 'F').length - ps.filter(p => p === 'C').length);
}

/**
 * The pool of cards for two people: no small matter (plan 7.5: none at all in this game), the most evenly divided laws first, laws not seen in
 * this sitting before laws seen, newest first; at most ceil(count / themes) from one theme so every picked theme is heard. Returns `count` laws
 * (or fewer when the pool is short); the caller balances the deck by candidacy (scoring.balancedDeck) over a bigger slice of it.
 */
export function splitPool(laws: readonly Law[], groups: readonly string[], isSmall: (title: string) => boolean, seen: ReadonlySet<string>, count: number): Law[] {
  const ok = laws.filter(l => !isSmall(l.title));
  const order = [...ok].sort((a, b) => unevenness(a, groups) - unevenness(b, groups) || (seen.has(a.id) ? 1 : 0) - (seen.has(b.id) ? 1 : 0) || b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const themes = [...new Set(order.map(l => l.theme))], cap = Math.ceil(count / Math.max(1, themes.length)), per = new Map<string, number>(), out: Law[] = [];
  for (const l of order) { if ((per.get(l.theme) ?? 0) >= cap) continue; per.set(l.theme, (per.get(l.theme) ?? 0) + 1); out.push(l); if (out.length >= count) break; }
  for (const l of order) { if (out.length >= count) break; if (!out.includes(l)) out.push(l); }
  return out;
}

/* ---------- Where they split, and the joint answer ---------- */

/** One answer each, by card index. */
export type Answers = (Ans | undefined)[];
/** A joint answer for a card they split on: a position, or «none» (Sem acordo). */
export type Joint = Record<number, Ans | 'none'>;

/** The cards they split on: both answered with a position and they differ («Separaram-se» before «Quase»), at most `max`, in card order within a kind. */
export function splitCards(a: Answers, b: Answers, max = MAX_SETTLE): number[] {
  const idx = a.map((_, i) => i).filter(i => a[i] !== undefined && b[i] !== undefined && ['half', 'opp'].includes(kindOf(a[i]!, b[i]!)));
  return [...idx.filter(i => kindOf(a[i]!, b[i]!) === 'opp'), ...idx.filter(i => kindOf(a[i]!, b[i]!) === 'half')].slice(0, max);
}

/** The position they hold in common on a card: the same answer (never «não sei»), or what they settled on; null when none. */
export function commonOf(i: number, a: Answers, b: Answers, joint: Joint): 'F' | 'A' | 'C' | null {
  const x = a[i], y = b[i];
  if (x === undefined || y === undefined) return null;
  if (kindOf(x, y) === 'same') return x === 'skip' ? null : x;
  const j = joint[i];
  return j === 'F' || j === 'A' || j === 'C' ? j : null;
}

/** How many cards have a common position, of how many cards both answered. */
export function commonCount(a: Answers, b: Answers, joint: Joint): { common: number; total: number; same: number } {
  const both = a.map((_, i) => i).filter(i => a[i] !== undefined && b[i] !== undefined);
  return { common: both.filter(i => commonOf(i, a, b, joint) !== null).length, total: both.length, same: both.filter(i => kindOf(a[i]!, b[i]!) === 'same' && a[i] !== 'skip').length };
}

/* ---------- Who is closest ---------- */

const one = (a: Ans, p: string): 0 | 1 | 2 | null => a === 'skip' || !(p === 'F' || p === 'A' || p === 'C') ? null : a === p ? 2 : (a === 'A' || p === 'A') ? 1 : 0;

/** A unit's counts over cards: `m` cards where it has a position and the answer counts, `n` where every group in it took exactly that position. */
export interface Like { n: number; m: number }
export function likeOf(unit: string, items: readonly { law: Pick<Law, 'pos'>; a: Ans }[]): Like {
  let n = 0, m = 0;
  for (const x of items) {
    const raw = x.law.pos[unit], ps = typeof raw === 'string' ? raw.split('|') : [];
    const v = ps.map(p => one(x.a, p)).filter((t): t is 0 | 1 | 2 => t !== null);
    if (!v.length) continue;
    m++; if (v.every(t => t === 2)) n++;
  }
  return { n, m };
}
/** Ranking key that does not let «1 de 1» beat «5 de 6». */
const key = (x: Like): number => (x.n + 1) / (x.m + 2);
/** The same key, for the live strip (vota-tu-dois.ts `live`), so it ranks exactly as closestOf does. */
export const likeKey = key;

/**
 * The fewest laws a unit must have voted on, among the answers that count, to be named: half of them (owner Q2, playtest 14-12-2026:
 * «JPP (5 de 5)» beat parties that voted on every law), and never under MIN_NAME.
 */
export const minLaws = (counted: number): number => Math.max(MIN_NAME, Math.ceil(counted / 2));

/**
 * The universal score of every game (scoring.ts fitOf, written again here because this file imports types only, and pinned against it
 * in tools/test/vota-tu-universal.test.mjs): per law +1 voted like the answer, 0 abstained (or a candidacy split), −1 the other way:
 * «como tu − ao contrário». Only Sim / Não count. null = never measured.
 */
export const TIE_FIT = 0.5;
export function fitsOf(units: readonly string[], items: readonly { law: Pick<Law, 'pos'>; a: Ans }[]): Record<string, number | null> {
  const said = items.filter(x => x.a === 'F' || x.a === 'C');
  const r: Record<string, number | null> = {};
  for (const u of units) {
    let f = 0, any = false;
    for (const x of said) {
      const raw = x.law.pos[u], ps = typeof raw === 'string' ? raw.split('|') : [];
      const v = ps.map(p => one(x.a, p)).filter((t): t is 0 | 1 | 2 => t !== null);
      if (!v.length) continue;
      any = true;
      const s = v.every(t => t === 2) ? 1 : v.every(t => t === 0) ? -1 : 0;
      f += s;
    }
    r[u] = any ? f : null;
  }
  return r;
}

/**
 * The unit(s) closest to a set of answers by the universal score (fitsOf), all within TIE_FIT of the best (an honest tie, never a coin
 * toss), with their counts. Null with fewer than MIN_NAME answers that count: a name on two cards says nothing. A unit that voted on fewer
 * than half of them is never named.
 */
export function closestOf(units: readonly string[], items: readonly { law: Pick<Law, 'pos'>; a: Ans }[]): { codes: string[]; like: Like } | null {
  const counted = items.filter(x => x.a !== 'skip').length;
  if (counted < MIN_NAME) return null;
  const fit = fitsOf(units, items);
  const rows = units.map(u => ({ u, like: likeOf(u, items), f: fit[u] })).filter(r => r.like.m >= minLaws(counted) && r.f !== null);
  if (!rows.length) return null;
  const best = Math.max(...rows.map(r => r.f as number));
  const top = rows.filter(r => best - (r.f as number) < TIE_FIT);
  return { codes: top.map(r => r.u), like: top[0].like };
}

/* ---------- The sentences of «O acordo» ---------- */

const join = (xs: readonly string[]): string => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];

export interface AcordoInput {
  names: [string, string]; total: number; common: number; /** Of the common, how many were the same answer; the rest they settled in «O acordo». */ same?: number;
  joint: { codes: string[]; like: Like } | null; a: { codes: string[]; like: Like } | null; b: { codes: string[]; like: Like } | null;
}
/**
 * The ending (plan §12.1): «O vosso acordo: em 6 de 8 leis têm uma posição comum. Quem mais votou como o vosso acordo: PS (5 de 6). Mais perto
 * de Ana: IL. Mais perto de Rui: BE.» Counts, never percentages. Everything agreed: «Estão de acordo em tudo o que viram: 8 de 8.»
 * «de» and not «da/do»: a name says nothing about who is behind it.
 */
export function acordoSentences(i: AcordoInput): { head: string; joint: string; near: string } {
  const all = i.total > 0 && i.common === i.total;
  const head = all ? `De acordo em tudo: ${i.total} de ${i.total}.` : `Em comum: ${i.common} de ${i.total} leis${i.same !== undefined && i.common > i.same ? ` (${i.common - i.same} ${i.common - i.same === 1 ? 'combinada' : 'combinadas'} por vocês)` : ''}.`;
  // When the named party did not vote on every common law, say so (playtest 14-12-2026: «JPP (5 de 5)» read as a perfect score).
  const jl = i.joint?.like, part = jl && jl.m < i.common ? `; votou em ${jl.m} das ${i.common}` : '';
  const joint = i.joint && jl ? `Mais perto do acordo: ${join(i.joint.codes)} (${jl.n} de ${jl.m}${part}).` : i.common ? `Poucas posições comuns (${i.common}) para dar um nome ao acordo.` : '';
  const near = [i.a ? `Mais perto de ${i.names[0]}: ${join(i.a.codes)}.` : '', i.b ? `Mais perto de ${i.names[1]}: ${join(i.b.codes)}.` : ''].filter(Boolean).join(' ');
  return { head, joint, near };
}
