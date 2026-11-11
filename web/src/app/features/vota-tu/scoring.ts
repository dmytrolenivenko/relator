/*
 * The published rules of Vota tu as pure functions: no DOM, no closures, no randomness. Every number a result screen
 * shows comes from here, and tools/test/vota-tu-scoring.test.mjs pins each rule. The rule texts shown to the player
 * (RULE_SCORE, RULE_LINES, RULE_FINAL) stay next to the screens; change a rule here and change its text there.
 */
import type { Position } from '../../core/models/vote.models';
import type { Law } from './vota-tu-data';
import type { Ans, Answered, FinalAns, FinalItem, Pair, Score } from './vota-tu-types';

// Runtime twins of `has` / `isPair` in vota-tu-types.ts: this module may import only types (tools/test/lib/ts.mjs).
const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C';
const isPair = (x: FinalItem): x is Pair => 'pair' in x;

/** How many parties fall into the funnel: with only 3 of the 10, the red lines had nobody left to cut. */
export const FUNNEL = 5;
export type Mark = 'F' | 'C';
export interface Line { law: Law; mark: Mark }

/** One card against one party: same position = 2, abstention on one side = 1, opposite = 0, nothing to count = null. */
export const pts = (a: Ans, p: Position | null | undefined): 0 | 1 | 2 | null => a === 'skip' || !has(p) ? null : a === p ? 2 : (a === 'A' || p === 'A') ? 1 : 0;

export function scoreOf(parties: string[], answers: Answered[]): Record<string, Score> {
  const r: Record<string, Score> = {};
  for (const p of parties) {
    let s = 0, m = 0;
    for (const x of answers) { const v = pts(x.a, x.law.pos[p]); if (v === null) continue; const w = x.double ? 2 : 1; s += v * w; m += 2 * w; }
    r[p] = { s, m, pct: m ? Math.round(100 * s / m) : null };
  }
  return r;
}

export function rankOf(parties: string[], answers: Answered[]): ({ p: string; i: number } & Score)[] {
  const sc = scoreOf(parties, answers);
  return parties.map((p, i) => ({ p, i, ...sc[p] })).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || a.i - b.i);
}

/** Top 5, plus everyone tied with the 5th: never cut by seat order. */
export function shortlist(parties: string[], answers: Answered[], funnel = FUNNEL): { top: string[]; tied: string[]; pct: number | null } {
  const r = rankOf(parties, answers).filter(x => x.pct !== null);
  if (r.length <= funnel) return { top: r.map(x => x.p), tied: [], pct: null };
  const p3 = r[funnel - 1].pct as number;
  return { top: r.filter(x => (x.pct as number) > p3).map(x => x.p), tied: r.filter(x => x.pct === p3).map(x => x.p), pct: p3 };
}

export const isTie = (s: { top: string[]; tied: string[] }, funnel = FUNNEL): boolean => s.top.length + s.tied.length > funnel;

/** A red line is crossed only by a party that voted the opposite way; abstention, absence or no position do not cross. */
export function crossedOn(mark: Mark | undefined, law: Law, party: string): boolean {
  return (mark === 'F' && law.pos[party] === 'C') || (mark === 'C' && law.pos[party] === 'F');
}

export function crosses(lines: Line[], party: string): number {
  return lines.filter(l => crossedOn(l.mark, l.law, party)).length;
}

/** The parties that crossed the fewest lines (all of them when no line is marked). `skipLawId` leaves one line out. */
export function survivors(top: string[], lines: Line[], skipLawId?: string): string[] {
  const c = top.map(p => [p, lines.filter(l => l.law.id !== skipLawId && crossedOn(l.mark, l.law, p)).length] as const);
  const m = Math.min(...c.map(x => x[1]));
  return c.filter(x => x[1] === m).map(x => x[0]);
}

/** Every card scores each finalist 2 / 1 / 0 against the answer (the same rule as the first round); the totals decide. */
export function finalWins(finalists: string[], items: FinalItem[], answers: FinalAns[]): Record<string, number> {
  const w: Record<string, number> = Object.fromEntries(finalists.map(p => [p, 0]));
  answers.forEach((a, i) => {
    const it = items[i];
    if (a === 'skip' || isPair(it)) return;
    for (const p of finalists) { const v = pts(a as Ans, it.pos[p]); if (v !== null) w[p] += v; }
  });
  return w;
}

export function finalState(finalists: string[], items: FinalItem[], answers: FinalAns[]): { w: Record<string, number>; sorted: [string, number][]; leaders: string[]; winner: string | null } {
  const w = finalWins(finalists, items, answers), sorted = Object.entries(w).sort((a, b) => b[1] - a[1]);
  const leaders = sorted.filter(([, n]) => n === sorted[0][1]).map(([p]) => p);
  return { w, sorted, leaders, winner: leaders.length === 1 ? leaders[0] : null };
}

/** Cards where `party` scored 0 against the answer (voted the opposite way), newest first (by law.date desc, then id desc). */
export function disagreements(party: string, answers: Answered[]): Answered[] {
  return answers.filter(x => x.a !== 'skip' && pts(x.a, x.law.pos[party]) === 0).sort((a, b) => b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id));
}

/** For the proof card: n = answers that count (not skip, party has a position), m = those where the party scored 2. */
export function provaCounts(party: string, answers: Answered[]): { n: number; m: number } {
  let n = 0, m = 0;
  for (const x of answers) { const v = pts(x.a, x.law.pos[party]); if (v === null) continue; n++; if (v === 2) m++; }
  return { n, m };
}

/** How many different positions the given parties took on this law: 0 when fewer than two of them have one. */
export function spread(law: Law, parties: string[]): number {
  const ps = parties.map(p => law.pos[p]).filter(has);
  return ps.length < 2 ? 0 : new Set(ps).size;
}

/**
 * True when `left` more cards can no longer change who enters the funnel: exactly `funnel` parties are in, and the worst the
 * five could end up (they score 0 on every remaining card) is still at least one point of percentage above the best any
 * other party could reach (it scores 2 on every remaining card). Conservative: any tie at the limit says false.
 */
export function fieldLocked(parties: string[], answers: Answered[], left: number, funnel = FUNNEL): boolean {
  const sc = scoreOf(parties, answers), x = 2 * Math.max(0, left), s = shortlist(parties, answers, funnel);
  const inside = [...s.top, ...s.tied];
  if (inside.length !== funnel || parties.length <= funnel) return false;
  const lo = (p: string) => sc[p].m + x ? sc[p].s / (sc[p].m + x) : -1;
  const hi = (p: string) => sc[p].m + x ? (sc[p].s + x) / (sc[p].m + x) : -1;
  const loMin = Math.min(...inside.map(lo)), hiMax = Math.max(...parties.filter(p => !inside.includes(p)).map(hi), -1);
  return (loMin - hiMax) * 100 >= 1;
}

export interface Seat { code: string | null; pct: number | null; n: number; measurable: boolean; reason: 'poucos' | 'empate' | 'curto' | null }
/** Where the person sits: the party with the highest agreement over their whole record; not measurable with fewer than MIN_VOTES counted, on a tie, or with a lead under MIN_LEAD points of pct. */
export const MIN_VOTES = 10, MIN_LEAD = 5;
/** The seat rule as the reader sees it, word for word (record page and home caption). Change the rule above, change this. */
export const RULE_SEAT = 'O teu lugar é ao lado do partido com maior percentagem de votos iguais aos teus em todo o teu registo, pela mesma regra dos jogos. Só conta a partir de 10 leis; com empate no primeiro lugar, ou com menos de 5 pontos de avanço, o lugar fica por decidir.';
export function seatOf(parties: string[], answers: Answered[]): Seat {
  const n = answers.filter(x => x.a !== 'skip').length;
  const ranked = rankOf(parties, answers).filter(x => x.pct !== null);
  const first = ranked[0], second = ranked[1];
  if (n < MIN_VOTES || !first) return { code: null, pct: null, n, measurable: false, reason: 'poucos' };
  if (second && second.pct === first.pct) return { code: null, pct: null, n, measurable: false, reason: 'empate' };
  if (second && (first.pct as number) - (second.pct as number) < MIN_LEAD) return { code: null, pct: null, n, measurable: false, reason: 'curto' };
  return { code: first.p, pct: first.pct, n, measurable: true, reason: null };
}

/**
 * The parties that most often voted against the reader on laws the official result also went against: 'wanted' = the reader said
 * F, the law was Rejeitado and the party voted C; 'unwanted' = the reader said C, the law was Aprovado and the party voted F.
 * Sorted by count (ties by file order), only parties with a count, at most 3.
 */
export function countsAgainst(parties: string[], answers: Answered[], kind: 'wanted' | 'unwanted'): { p: string; n: number }[] {
  const [a, res, pos] = kind === 'wanted' ? ['F', 'Rejeitado', 'C'] : ['C', 'Aprovado', 'F'];
  return parties.map((p, i) => ({ p, i, n: answers.filter(x => x.a === a && x.law.res === res && x.law.pos[p] === pos).length }))
    .filter(x => x.n > 0).sort((x, y) => y.n - x.n || x.i - y.i).slice(0, 3).map(({ p, n }) => ({ p, n }));
}
