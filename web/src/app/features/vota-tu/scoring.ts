/*
 * The published rules of Vota tu as pure functions: no DOM, no closures, no randomness. Every number a result screen
 * shows comes from here, and tools/test/vota-tu-scoring.test.mjs pins each rule. The rule texts shown to the player
 * (RULE_SCORE, RULE_LINES, RULE_FINAL) stay next to the screens; change a rule here and change its text there.
 */
import type { Position } from '../../core/models/vote.models';
import type { Law } from './vota-tu-data';
import type { Candidatura } from './candidaturas';
import type { Ans, Answered, FinalAns, FinalItem, Pair, Score } from './vota-tu-types';

// Runtime twins of `has` / `isPair` in vota-tu-types.ts: this module may import only types (tools/test/lib/ts.mjs).
/**
 * A unit is a group or a candidacy. A candidacy of several groups (AD = PSD + CDS-PP) has, on each law, a joined position `law.pos[<its code>]`:
 * the groups' positions in order joined by «|» («F|F», «F|C»), so both groups always count. Evidence stays by group (law.pos.PSD);
 * the joined position is only what scoring and places read, so a candidacy takes one place and its points are its groups' added up.
 */
const parts = (p: Position | string | null | undefined): string[] | null => typeof p === 'string' && p.includes('|') ? p.split('|') : null;
const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C' || parts(v) !== null;
const isPair = (x: FinalItem): x is Pair => 'pair' in x;

/** How many parties fall into the funnel: with only 3 of the 10, the red lines had nobody left to cut. */
export const FUNNEL = 5;
export type Mark = 'F' | 'C';
export interface Line { law: Law; mark: Mark }

/**
 * ONE point system for every game and the Percurso (2026-11-23): on a law the reader wants or does not want, a party that voted like the reader
 * gains, one that voted the other way loses, one that abstained stays put; the AUTHOR of the law counts 3 times (scoreOf's `authorOf`).
 * Here on a 0–2 scale so a share of «pontos possíveis» can be shown: same position = 2 (+1), party abstained = 1 (0), opposite = 0 (−1).
 * The reader's own «Abstenho-me» counts for nobody, like «Não sei»: it used to give 2 to every party that abstained, so a party that abstains
 * a lot came first for a random player (CH in 24% of deals). Nothing to count = null.
 */
const ptsOne = (a: Ans, p: Position | null | undefined): 0 | 1 | 2 | null => a === 'skip' || a === 'A' || !(p === 'F' || p === 'A' || p === 'C') ? null : a === p ? 2 : p === 'A' ? 1 : 0;
/** How much an author's law weighs against a party's vote (percurso-pontos W_AUTHOR / W_VOTE). */
export const AUTHOR_WEIGHT = 1.25;
/** For a candidacy of several groups: 2 only when every group voted like the reader, 0 only when every group voted against, else 1. */
export const pts = (a: Ans, p: Position | null | undefined): 0 | 1 | 2 | null => {
  const ps = parts(p);
  if (!ps) return ptsOne(a, p);
  const v = ps.map(x => ptsOne(a, x as Position)).filter((x): x is 0 | 1 | 2 => x !== null);
  return !v.length ? null : v.every(x => x === 2) ? 2 : v.every(x => x === 0) ? 0 : 1;
};
/** The exact points of one card for a unit: the sum over its groups and how many groups counted (a candidacy of two groups is worth 2 × 2). */
export function ptsSum(a: Ans, p: Position | null | undefined, one: typeof ptsOne = ptsOne): { s: number; n: number } | null {
  const ps = parts(p);
  if (!ps) { const v = one(a, p); return v === null ? null : { s: v, n: 1 }; }
  const v = ps.map(x => one(a, x as Position)).filter((x): x is 0 | 1 | 2 => x !== null);
  return v.length ? { s: v.reduce<number>((t, x) => t + x, 0), n: v.length } : null;
}
/** How alike two positions are, to DESCRIBE a vote (surpriseOf), not to score it: the reader's «Abstenho-me» still matches an abstention. */
const likeOne = (a: Ans, p: Position | null | undefined): 0 | 1 | 2 | null => a === 'skip' || !(p === 'F' || p === 'A' || p === 'C') ? null : a === p ? 2 : (a === 'A' || p === 'A') ? 1 : 0;

/**
 * «Surpresa»: one line for the back of a card when the vote was out of the ordinary, from the positions alone (null: nothing odd).
 * Needs 3 candidacies with a position. «Como tu» = every part of the candidacy voted as the reader (ptsSum 2 of 2), «ao contrário»
 * = every part voted the opposite. A «todos» claim is made only when every candidacy in play has a position, and `all` says
 * whether those in play are every candidacy (else the line says how many are in play). Never names anyone: it fits masked cards.
 */
export function surpriseOf(a: Ans, positions: readonly (Position | null | undefined)[], all: boolean): string | null {
  if (a === 'skip') return null;
  const r = positions.map(p => ptsSum(a, p, likeOne)).filter((x): x is { s: number; n: number } => !!x), n = r.length;
  if (n < 3) return null;
  const same = r.filter(x => x.s === 2 * x.n).length, opp = r.filter(x => x.s === 0).length, every = n === positions.length;
  const who = all ? 'Todos os partidos' : `Os ${n} em jogo`;
  if (every && same === n) return `${who} votaram como tu.`;
  if (every && opp === n) return `${who} votaram ao contrário de ti.`;
  if (same === 0) return 'Ficaste sozinho: nenhum partido votou como tu.';
  if (same === 1) return 'Só um partido votou como tu.';
  if (every && same === n - 1) return 'Todos menos um votaram como tu.';
  return null;
}

/* ---------------------------------------------------------------------------------------------------------------------------------
 * THE UNIVERSAL SCORE (docs/ToDo/plano-vota-tu-menos-e-melhor.md, 29-12-2026): one rule for every game that asks Sim / Não on laws.
 *
 * Score = «como tu» − «ao contrário» (an abstention 0; the author of a law counts like any vote, no bonus), the SAME in every game, so
 * what the screen counts is exactly what orders the parties. First place is shared only on an equal score.
 *
 * The bias it does not fix by itself: parties say «a favor» to very different shares of the contested bills (AD 20 %, PAN 78 %, JPP 79 %;
 * most bills are the opposition's). With a random deck, a reader who says Não a lot got AD first 49 % of the time. That is fixed where it
 * starts, in the DECK: every game deals laws that keep each party's «for» and «against» votes close to even (balancedDeck here,
 * mini-rules balancedHalf), which brings it to about 24 % with nothing hidden.
 *
 * Tried and dropped the same day: weighting each answer by how rare it is for the reader (a Sim 2·(1 − y), a Não 2·y). It removed the
 * bias on paper but the panel (29-12-2026) showed what it costs: a party with 2 «como tu» and 4 «ao contrário» above one with 6 and 2
 * (Mika), and a reader who honestly agreed with all ten laws got a four-way tie of PS (4 · 5) and Livre (8 · 1) (Magdalena). In the
 * simulation 19 % of winners were beaten on both counts by another party. A rule the reader cannot see on the screen is not fair to them.
 * ------------------------------------------------------------------------------------------------------------------------------- */

/** First place is shared below this gap: with whole-number scores, only an equal score is a tie. */
export const TIE_FIT = 0.5;

/** Every unit's score: +1 per law it voted like the reader, 0 abstained (or a candidacy split), −1 the other way (×2 on a double card). */
export function fitOf(parties: readonly string[], answers: readonly { law: Pick<Law, 'pos'>; a: Ans; double?: boolean }[]): Record<string, { fit: number | null; exp: null }> {
  const r: Record<string, { fit: number | null; exp: null }> = {};
  for (const p of parties) {
    let fit = 0, any = false;
    for (const x of answers) {
      if (x.a !== 'F' && x.a !== 'C') continue;
      const v = pts(x.a, x.law.pos[p]); if (v === null) continue;
      any = true; fit += (v - 1) * (x.double ? 2 : 1);
    }
    r[p] = { fit: any ? fit : null, exp: null };
  }
  return r;
}

/**
 * Each unit's Score: `s` of `m` points and `pct` say how often it voted like the reader (a fact, shown on screen); `fit` is the
 * universal score (como tu − ao contrário) that ORDERS the units. The author of a law no longer counts more (29-12-2026: one rule, the vote decides); `authorOf`
 * is accepted and ignored so older callers keep compiling.
 */
export function scoreOf(parties: string[], answers: Answered[], _authorOf?: (law: Law) => readonly string[]): Record<string, Score> {
  const r: Record<string, Score> = {}, f = fitOf(parties, answers);
  for (const p of parties) {
    let s = 0, m = 0;
    // A candidacy of several groups counts ONCE per law, like every other party (pts: 2 when all its groups voted like the reader,
    // 0 when all voted the other way, 1 when they split). Summing its groups (ptsSum) made the AD swing ±2 where a party swings ±1 (panel 2026-12-04).
    for (const x of answers) { const v = pts(x.a, x.law.pos[p]); if (v === null) continue; const w = x.double ? 2 : 1; s += v * w; m += 2 * w; }
    r[p] = { s, m, pct: m ? Math.round(100 * s / m) : null, fit: f[p].fit, exp: f[p].exp };
  }
  return r;
}

/** The order of every ranking: the universal score, then (equal) more agreement, then the given order. Not measured = last. */
export const fitKey = (sc: Score | undefined): number => !sc || sc.pct === null ? -Infinity : (sc.fit ?? 0) * 1e4 + sc.pct;

export function rankOf(parties: string[], answers: Answered[], authorOf?: (law: Law) => readonly string[]): ({ p: string; i: number } & Score)[] {
  const sc = scoreOf(parties, answers, authorOf);
  return parties.map((p, i) => ({ p, i, ...sc[p] })).sort((a, b) => fitKey(b) - fitKey(a) || a.i - b.i);
}

/** The units sharing first place: within TIE_FIT of the best score. Empty when nobody is measured. */
export function leadersOf(sc: Record<string, Score>, parties: readonly string[]): string[] {
  const m = parties.filter(p => sc[p] && sc[p].pct !== null);
  if (!m.length) return [];
  const best = Math.max(...m.map(p => sc[p].fit ?? 0));
  return m.filter(p => best - (sc[p].fit ?? 0) < TIE_FIT);
}

/** Top 5, plus everyone tied with the 5th (same universal score): never cut by seat order. `pct` is the 5th's agreement, kept for older texts. */
export function shortlist(parties: string[], answers: Answered[], funnel = FUNNEL, authorOf?: (law: Law) => readonly string[]): { top: string[]; tied: string[]; pct: number | null } {
  const r = rankOf(parties, answers, authorOf).filter(x => x.pct !== null);
  if (r.length <= funnel) return { top: r.map(x => x.p), tied: [], pct: null };
  const cut = fitKey(r[funnel - 1]);
  return { top: r.filter(x => fitKey(x) > cut).map(x => x.p), tied: r.filter(x => fitKey(x) === cut).map(x => x.p), pct: r[funnel - 1].pct };
}

export const isTie = (s: { top: string[]; tied: string[] }, funnel = FUNNEL): boolean => s.top.length + s.tied.length > funnel;

/** A red line is crossed only by a party that voted the opposite way; abstention, absence or no position do not cross. */
export function crossedOn(mark: Mark | undefined, law: Law, party: string): boolean {
  return crossShare(mark, law, party) === 1;
}
/** How much of a unit crossed the line: 1 or 0 for a group; for a candidacy the share of its groups that voted the opposite way (AD: 0, ½ or 1). */
export function crossShare(mark: Mark | undefined, law: Law, party: string): number {
  const ps = parts(law.pos[party]) ?? [law.pos[party]];
  return ps.filter(p => (mark === 'F' && p === 'C') || (mark === 'C' && p === 'F')).length / ps.length;
}

export function crosses(lines: Line[], party: string): number {
  return lines.reduce((n, l) => n + crossShare(l.mark, l.law, party), 0);
}
/** On how many marked lines a unit abstained (a candidacy counts its groups' share): they cost W_LINE_ABST each, so the text must say so. */
export function abstainsOn(lines: Line[], party: string): number {
  return lines.reduce((n, l) => { if (!l.mark) return n; const ps = parts(l.law.pos[party]) ?? [l.law.pos[party]]; return n + ps.filter(p => p === 'A').length / ps.length; }, 0);
}

/**
 * How sharply a law splits the parties: the smaller of its two sides, for and against (abstention or no vote is on neither side; a
 * candidacy split inside counts its share). Read from the votes themselves, never from a list, so a new law is measured the day it lands.
 */
export function sharpSide(law: Law, parties: readonly string[]): number {
  let f = 0, c = 0;
  for (const u of parties) {
    const ps = parts(law.pos[u]) ?? [law.pos[u]];
    f += ps.filter(p => p === 'F').length / ps.length;
    c += ps.filter(p => p === 'C').length / ps.length;
  }
  return Math.min(f, c);
}
/**
 * A red line must split the field, not single out one party (owner 18-12-2026: «red lines SHOULD have sharp laws»): at least this many
 * parties on each side, for and against. 176 of the 519 contested laws of 12-2026 had one party alone on a side; they never become lines.
 */
export const SHARP_MIN = 2;
/** Sharp enough to be a red line among `parties` (a field of 2 or 3 asks one on each side). */
export const isSharp = (law: Law, parties: readonly string[]): boolean => sharpSide(law, parties) >= Math.min(SHARP_MIN, Math.floor(parties.length / 2));
/** Sharper than the floor: these come first, so the lines on offer are the closest splits there are. */
export const isSharper = (law: Law, parties: readonly string[]): boolean => sharpSide(law, parties) > Math.min(SHARP_MIN, Math.floor(parties.length / 2));
/** The rule as published on both games' «Regras». */
export const RULE_SHARP = `Só entram leis que dividiram mesmo os partidos: pelo menos ${SHARP_MIN} a favor e ${SHARP_MIN} contra (contado a partir dos votos, também nas leis novas); primeiro as mais divididas. Uma lei em que um partido ficou sozinho nunca é linha vermelha.`;

/** A crossed red line costs this many points, the same as an author's weight: a veto on whoever voted the other way, never a cut (2026-11-23). */
export const W_LINE = 2;
/** The rule as the reader sees it, one sentence for every screen that has red lines. */
export const RULE_LINE_COST = 'Cada linha vermelha custa 2 pontos a quem votou ao contrário de ti e 1 a quem se absteve (num tema que não negoceias, abster-se não é ficar do teu lado). Nenhum partido perde mais de 3 pontos com as linhas, por muitas que cruze: uma lei não apaga tudo o resto. Ninguém sai por uma linha: saem os que têm menos pontos.';
/** Abstaining on a red line costs half a crossing (the panel r13, owner 18-12-2026). */
export const W_LINE_ABST = W_LINE / 2;
/** No party loses more than one and a half lines to the red lines (panel r13: one flipped line wiped out the whole left; r14: at −4 six parties sat on the cap). */
export const LINE_CAP = W_LINE + W_LINE_ABST;
/** What one line costs a unit before the cap: W_LINE for voting the other way, W_LINE_ABST for abstaining (a candidacy pays its groups' share). */
export function lineCost(mark: Mark | undefined, law: Law, party: string): number {
  if (!mark) return 0;
  const ps = parts(law.pos[party]) ?? [law.pos[party]];
  return ps.reduce((t, p) => t + ((mark === 'F' && p === 'C') || (mark === 'C' && p === 'F') ? W_LINE : p === 'A' ? W_LINE_ABST : 0), 0) / ps.length;
}
/** Each line's cost to a unit in the lines' order, capped so the sum never passes LINE_CAP (the first lines are paid in full). */
export function lineCosts(lines: readonly Line[], party: string): number[] {
  let left = LINE_CAP;
  return lines.map(l => { const c = Math.min(lineCost(l.mark, l.law, party), left); left -= c; return c; });
}
/** What the marked lines cost one unit (lineCosts, summed). `skipLawId` leaves one line out. A cost, so never positive. */
export function linePenalty(lines: Line[], party: string, skipLawId?: string): number {
  return 0 - lineCosts(lines.filter(l => l.law.id !== skipLawId), party).reduce((a, b) => a + b, 0) || 0;
}
/** A card tally on the signed scale (+1 like you, 0 abstained, −1 against, author ×AUTHOR_WEIGHT): s − m/2. */
export const netOf = (sc: Score | undefined): number => !sc ? 0 : sc.fit !== undefined && sc.fit !== null ? sc.fit : sc.s - sc.m / 2;
/**
 * The `n` units with the most points; everybody tied with the last of them goes too, and never fewer than `min` while that many exist.
 * Nobody leaves by a line: they leave only by points.
 */
export function topByTotal(parties: readonly string[], total: Record<string, number>, n = 3, min = 2): string[] {
  const r = parties.map((p, i) => ({ p, i, t: total[p] ?? 0 })).sort((a, b) => b.t - a.t || a.i - b.i);
  if (r.length <= Math.max(n, min)) return r.map(x => x.p);
  const cut = r[Math.max(n, min) - 1].t;
  return r.filter(x => x.t >= cut).map(x => x.p);
}

/** Every card scores each finalist 2 / 1 / 0 against the answer (the same rule as the first round); the totals decide. */
export function finalWins(finalists: string[], items: FinalItem[], answers: FinalAns[], _authorOf?: (law: Law) => readonly string[]): Record<string, number> {
  const w: Record<string, number> = Object.fromEntries(finalists.map(p => [p, 0]));
  answers.forEach((a, i) => {
    const it = items[i];
    if (a === 'skip' || isPair(it)) return;
    for (const p of finalists) { const v = pts(a as Ans, it.pos[p]); if (v !== null) w[p] += v; }
  });
  return w;
}

export function finalState(finalists: string[], items: FinalItem[], answers: FinalAns[], authorOf?: (law: Law) => readonly string[]): { w: Record<string, number>; sorted: [string, number][]; leaders: string[]; winner: string | null } {
  const w = finalWins(finalists, items, answers, authorOf), sorted = Object.entries(w).sort((a, b) => b[1] - a[1]);
  const leaders = sorted.filter(([, n]) => n === sorted[0][1]).map(([p]) => p);
  return { w, sorted, leaders, winner: leaders.length === 1 ? leaders[0] : null };
}

/** The final's cards on the universal score (+1 / 0 / −1 per card, the author like any vote): the same points the cards of round one give. */
export function finalNet(finalists: string[], items: FinalItem[], answers: FinalAns[], _authorOf?: (law: Law) => readonly string[]): Record<string, number> {
  const w: Record<string, number> = Object.fromEntries(finalists.map(p => [p, 0]));
  answers.forEach((a, i) => {
    const it = items[i];
    if (!it || isPair(it) || (a !== 'F' && a !== 'C')) return;
    for (const p of finalists) { const v = pts(a, it.pos[p]); if (v !== null) w[p] += v - 1; }
  });
  return w;
}
/** The final on ONE running total: what each finalist brought from the cards and lines (`base`) plus the final's own points. The highest total wins. */
export function finalTotals(finalists: string[], items: FinalItem[], answers: FinalAns[], authorOf?: (law: Law) => readonly string[], base: Record<string, number> = {}): { w: Record<string, number>; net: Record<string, number>; sorted: [string, number][]; leaders: string[]; winner: string | null } {
  const net = finalNet(finalists, items, answers, authorOf), w = Object.fromEntries(finalists.map(p => [p, (base[p] ?? 0) + net[p]]));
  const sorted = Object.entries(w).sort((a, b) => b[1] - a[1]), leaders = sorted.filter(([, n]) => n === sorted[0][1]).map(([p]) => p);
  return { w, net, sorted, leaders, winner: leaders.length === 1 ? leaders[0] : null };
}

/** Cards where `party` scored 0 against the answer (voted the opposite way), newest first (by law.date desc, then id desc). */
export function disagreements(party: string, answers: Answered[]): Answered[] {
  // A law the party itself signed is never «onde votou contra ti»: it voted for its own text and the reader disagreed with it (F9, the dossier lists those as «o que propôs»).
  return answers.filter(x => x.a !== 'skip' && pts(x.a, x.law.pos[party]) === 0 && !x.law.auth.split(', ').includes(party)).sort((a, b) => b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id));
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
  // Universal score: one more card moves a unit by at most 1, so `left` cards move it by `left` either way.
  const sc = scoreOf(parties, answers), x = Math.max(0, left), s = shortlist(parties, answers, funnel);
  const inside = [...s.top, ...s.tied];
  if (inside.length !== funnel || parties.length <= funnel) return false;
  const f = (p: string) => sc[p].pct === null ? null : sc[p].fit ?? 0;
  const loMin = Math.min(...inside.map(p => (f(p) ?? -Infinity) - x));
  const hiMax = Math.max(...parties.filter(p => !inside.includes(p)).map(p => (f(p) ?? -Infinity) + x), -Infinity);
  return loMin - hiMax >= TIE_FIT;
}

export interface Seat { code: string | null; pct: number | null; n: number; measurable: boolean; reason: 'poucos' | 'empate' | 'curto' | null }
/** Where the person sits: the first by the universal score over their whole record; not measurable with fewer than MIN_VOTES counted, on a tie, or with a lead under MIN_LEAD % of the laws counted (at least TIE_FIT). */
export const MIN_VOTES = 10, MIN_LEAD = 5;
/** The seat rule as the reader sees it, word for word (record page and home caption). Change the rule above, change this. */
export const RULE_SEAT = 'O teu lugar é ao lado do partido que mais vota como tu em todo o teu registo, pela mesma regra dos jogos: votou como tu menos votou ao contrário. Só conta a partir de 10 leis; com empate no primeiro lugar, ou com um avanço menor do que 5 % das leis, o lugar fica por decidir.';
export function seatOf(parties: string[], answers: Answered[]): Seat {
  const n = answers.filter(x => x.a !== 'skip').length;
  const ranked = rankOf(parties, answers).filter(x => x.pct !== null);
  const first = ranked[0], second = ranked[1];
  if (n < MIN_VOTES || !first) return { code: null, pct: null, n, measurable: false, reason: 'poucos' };
  const gap = second ? (first.fit ?? 0) - (second.fit ?? 0) : Infinity;
  if (gap <= 0) return { code: null, pct: null, n, measurable: false, reason: 'empate' };
  // One law more in agreement moves the signed score by 2 (at 50/50): a lead of MIN_LEAD % of the laws is 2·MIN_LEAD·n/100.
  if (gap < Math.max(TIE_FIT, 2 * MIN_LEAD * n / 100)) return { code: null, pct: null, n, measurable: false, reason: 'curto' };
  return { code: first.p, pct: first.pct, n, measurable: true, reason: null };
}

/**
 * The parties that most often voted against the reader on laws the official result also went against: 'wanted' = the reader said
 * F, the law was Rejeitado and the party voted C; 'unwanted' = the reader said C, the law was Aprovado and the party voted F.
 * Sorted by count (ties by file order), only parties with a count, the first 3 plus any tied with the 3rd (ties are never split).
 */
export function countsAgainst(parties: string[], answers: Answered[], kind: 'wanted' | 'unwanted'): { p: string; n: number }[] {
  const [a, res, pos] = kind === 'wanted' ? ['F', 'Rejeitado', 'C'] : ['C', 'Aprovado', 'F'];
  return parties.map((p, i) => ({ p, i, n: answers.filter(x => x.a === a && x.law.res === res && x.law.pos[p] === pos).length }))
    .filter(x => x.n > 0).sort((x, y) => y.n - x.n || x.i - y.i).filter((x, i, a) => i < 3 || x.n === a[2].n).map(({ p, n }) => ({ p, n }));
}

/* ---------- O teu percurso (vota-tu-percurso.ts): duels, the pooled count, the shortlist from any score, and «Certeza» ---------- */

/** A duel: two real laws, authors hidden; the reader picks the one they would rather see pass. */
export interface Duel { a: Law; b: Law; pick: 'a' | 'b' | null }
const RANK = { F: 2, A: 1, C: 0 } as const;
/**
 * One duel against one party, on the cards' 2 / 1 / 0 scale: the party voted better on the law you picked than on the other
 * (a favor over abstenção or contra, abstenção over contra) = 2, the same on both = 1, better on the other = 0.
 * Nothing to count (null) without a pick, or when the party has no clear position on either law.
 */
export function duelPts(d: Duel, party: string): 0 | 1 | 2 | null {
  if (!d.pick) return null;
  const x = (d.pick === 'a' ? d.a : d.b).pos[party], y = (d.pick === 'a' ? d.b : d.a).pos[party];
  if (!has(x) || !has(y)) return null;
  return RANK[x] > RANK[y] ? 2 : RANK[x] === RANK[y] ? 1 : 0;
}
const tally = (parties: string[], count: (p: string) => { s: number; m: number }): Record<string, Score> =>
  Object.fromEntries(parties.map(p => { const { s, m } = count(p); return [p, { s, m, pct: m ? Math.round(100 * s / m) : null }]; }));
export function duelScoreOf(parties: string[], duels: Duel[]): Record<string, Score> {
  return tally(parties, p => duels.reduce((t, d) => { const v = duelPts(d, p); return v === null ? t : { s: t.s + v, m: t.m + 2 }; }, { s: 0, m: 0 }));
}
/** Everything the journey counted on one scale: each card answer and each duel is worth up to 2 points per party, no other weight. */
export function pooledOf(parties: string[], answers: Answered[], duels: Duel[]): Record<string, Score> {
  const c = scoreOf(parties, answers), d = duelScoreOf(parties, duels);
  return tally(parties, p => ({ s: c[p].s + d[p].s, m: c[p].m + d[p].m }));
}
/** shortlist() for any score table: the top `funnel` by pct, plus everyone tied with the last of them. Parties with nothing counted are left out. */
export function shortlistOf(parties: string[], sc: Record<string, Score>, funnel = FUNNEL): string[] {
  const r = parties.map((p, i) => ({ p, i, k: fitKey(sc[p]) })).filter(x => x.k !== -Infinity).sort((a, b) => b.k - a.k || a.i - b.i);
  if (r.length <= funnel) return r.map(x => x.p);
  const cut = r[funnel - 1].k;
  return r.filter(x => x.k >= cut).map(x => x.p);
}
/**
 * The funnel's filter after the cards and after the duels: the top `n` of `parties` by pct plus everyone tied with the last of
 * them. With fewer than 3 parties measured (every answer was «não sei», say) nobody is filtered out: there is nothing to go on.
 */
export function keepTop(parties: string[], sc: Record<string, Score>, n: number): string[] {
  return parties.filter(p => sc[p]?.pct != null).length < 3 ? [...parties] : shortlistOf(parties, sc, n);
}
/** True when `party` is within MIN_LEAD points of the best pct in the table (the first itself included); null when it cannot be measured. */
export function nearTop(sc: Record<string, Score>, party: string): boolean | null {
  const x = sc[party];
  if (!x || x.pct === null) return null;
  if (x.fit === undefined) { const best = Math.max(...Object.values(sc).map(y => y.pct ?? -1)); return best < 0 ? null : best - x.pct <= MIN_LEAD; }
  const best = Math.max(...Object.values(sc).filter(y => y.pct !== null).map(y => y.fit ?? 0));
  return best - (x.fit ?? 0) < TIE_FIT;
}

/** The four checks behind «Certeza», each true (agrees with the result), false (does not) or null (not measured). */
export interface Checks { cartas: boolean | null; duelos: boolean | null; linhas: boolean | null; final: boolean | null }
export type Certainty = 'firme' | 'boa' | 'dividida' | 'pouca';
/** The minimum the instruments need before they say anything: card answers and counted duels. */
export const MIN_CARDS = 4, MIN_DUELS = 3;
export const RULE_CERTEZA = 'A certeza não é uma nota ao partido: diz se os teus instrumentos apontam para o mesmo resultado. São quatro: as Cartas (o resultado está a 5 pontos ou menos do primeiro, contando só as cartas), os Duelos (o mesmo, contando só os duelos), as Linhas vermelhas (o resultado não cruzou nenhuma) e a Final (houve um vencedor). Firme: todos os que mediram concordam. Boa: só um não concorda. Dividida: dois ou mais não concordam, ou a final ficou empatada. Pouca: menos de três instrumentos mediram (menos de 4 cartas respondidas ou menos de 3 duelos que contem).';
/** «Certeza»: how many measured instruments agree with the result. A tied final is always «dividida». */
export function certaintyOf(c: Checks, tie: boolean): { level: Certainty; agree: number; measured: number } {
  const v = [c.cartas, c.duelos, c.linhas, c.final], measured = v.filter(x => x !== null).length, agree = v.filter(x => x === true).length;
  const level: Certainty = tie ? 'dividida' : measured < 3 ? 'pouca' : agree === measured ? 'firme' : measured - agree === 1 ? 'boa' : 'dividida';
  return { level, agree, measured };
}

/** «Sem saberes»: who proposed the laws you agreed with (cards answered «concordo», duels won), counted by author as the file names them. */
export function authorsOf(answers: Answered[], duels: Duel[], kind: 'yes' | 'no'): { auth: string; n: number }[] {
  const laws = [
    ...answers.filter(x => x.a === (kind === 'yes' ? 'F' : 'C')).map(x => x.law),
    ...duels.filter(d => d.pick).map(d => (d.pick === 'a') === (kind === 'yes') ? d.a : d.b)
  ];
  const n = new Map<string, number>();
  for (const l of laws) for (const a of l.auth.split(', ')) n.set(a, (n.get(a) ?? 0) + 1);
  return [...n].map(([auth, k]) => ({ auth, n: k })).sort((x, y) => y.n - x.n || x.auth.localeCompare(y.auth));
}

/* ---------- Ranked themes, importance, the per-theme result and «Porque te puxou» ---------- */

/** The cards of the journey are shared among the picked themes by rank: with two themes 3 : 2, with three 2 : 1 : 1 (12 cards = 6 / 3 / 3). */
const THEME_WEIGHTS: number[][] = [[1], [3, 2], [2, 1, 1]];
export function cardQuotas(nThemes: number, total: number): number[] {
  const w = THEME_WEIGHTS[Math.min(Math.max(nThemes, 1), 3) - 1], sum = w.reduce((a, b) => a + b, 0);
  const raw = w.map(x => total * x / sum), q = raw.map(Math.floor);
  let left = total - q.reduce((a, b) => a + b, 0);
  // Largest remainder first; on a tie the higher ranked theme.
  raw.map((r, i) => ({ i, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f || a.i - b.i).forEach(x => { if (left > 0) { q[x.i]++; left--; } });
  return q;
}
/** Which theme (index, 0 = the biggest) gets the next card: the one furthest below its quota; a tie goes to the higher ranked. -1 when every quota is met. */
export function themeBehind(quotas: number[], counts: number[]): number {
  let best = -1, gap = 0;
  quotas.forEach((q, i) => { const g = q - (counts[i] ?? 0); if (g > gap) { gap = g; best = i; } });
  return best;
}

/** A card answered with «Importa-me muito» counts double (Answered.double); at most this many per journey, so not everything is «very important». */
export const MAX_IMPORTANT = 2;

/** The fewest counted answers in a theme before the game says who led it. */
export const MIN_THEME = 3;
export interface ThemeRow { key: string; n: number; sc: Record<string, Score>; leaders: string[]; measured: boolean }
/** The result theme by theme: each picked theme scored on its own cards (and final cards) only, so a party strong overall and weak on your first theme shows. */
export function themeBreakdown(parties: string[], answers: Answered[], themes: { key: string; has: (l: Law) => boolean }[]): ThemeRow[] {
  return themes.map(t => {
    const mine = answers.filter(x => t.has(x.law)), n = mine.filter(x => x.a !== 'skip').length, sc = scoreOf(parties, mine), measured = n >= MIN_THEME;
    return { key: t.key, n, sc, measured, leaders: measured ? shortlistOf(parties, sc, 1) : [] };
  });
}

/** The cards where `party` voted like the reader (2 points): the ones marked important first, then the newest. The other half of `disagreements`. */
export function agreements(party: string, answers: Answered[]): Answered[] {
  return answers.filter(x => x.a !== 'skip' && pts(x.a, x.law.pos[party]) === 2)
    .sort((a, b) => Number(!!b.double) - Number(!!a.double) || b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id));
}

/* ---------------------------------------------------------------------------------------------------------------------------------
 * The balanced deck (Máscaras Fora F3). Two thirds of the pool are opposition bills that the governing parties vote down, and two
 * one-deputy parties vote for almost everything: with a deck picked by date alone, a player who says «concordo» to everything got JPP
 * at 87% and a player who says «discordo» to everything got PSD at 73%, whatever they thought. The deck is now picked so that every
 * candidacy has voted for about half the dealt laws and against the other half: one answer given to everything moves nobody ahead.
 * ------------------------------------------------------------------------------------------------------------------------------- */

const sign = (p: Position | null | undefined): number => p === 'F' ? 1 : p === 'C' ? -1 : 0;

/** What each candidacy did on one law: (for − against) of its groups, a group of a two-group candidacy counting half. A group with no recorded position counts for nothing. */
function candVotes(law: Law, cands: readonly Candidatura[], only?: readonly string[]): Map<string, number> {
  const owner = new Map<string, Candidatura>();
  for (const c of cands) for (const g of c.groups) owner.set(g, c);
  const out = new Map<string, number>();
  for (const [g, p] of Object.entries(law.pos)) {
    if (!has(p)) continue;
    const c = owner.get(g);
    if (only && !only.includes(c?.code ?? g)) continue;
    out.set(c?.code ?? g, (out.get(c?.code ?? g) ?? 0) + sign(p) / (c ? c.groups.length : 1));
  }
  return out;
}

/** A law that divides: at least 2 groups for and 2 against (412 of 526 today). The others barely move the balance. */
export const dividesTwoTwo = (law: Law): boolean => {
  const v = Object.values(law.pos);
  return v.filter(p => p === 'F').length >= 2 && v.filter(p => p === 'C').length >= 2;
};

/**
 * Order-preserving pick of the next card: among `cands`, the law that leaves the for/against balance of the candidacies as even as possible,
 * given what was already dealt (the sum of the squared balances after adding it, lowest wins). Laws that divide (2 for, 2 against) first;
 * the others only when none of those is left. Ties: the caller's own order (the date). null when `cands` is empty.
 */
/** The balance of every candidacy over what was dealt: (for − against), a group of a two-group candidacy counting half. */
export function balanceOf(dealt: readonly Law[], cs: readonly Candidatura[], only?: readonly string[]): Map<string, number> {
  const bal = new Map<string, number>();
  for (const l of dealt) for (const [k, v] of candVotes(l, cs, only)) bal.set(k, (bal.get(k) ?? 0) + v);
  return bal;
}

/** How uneven the candidacies would be after dealing `law` on top of `bal` (the sum of the squared balances): lower is better. */
export function balanceCost(law: Law, bal: Map<string, number>, cs: readonly Candidatura[], only?: readonly string[]): number {
  const add = candVotes(law, cs, only);
  let sum = 0;
  for (const k of new Set([...bal.keys(), ...add.keys()])) { const b = (bal.get(k) ?? 0) + (add.get(k) ?? 0); sum += b * b; }
  return sum;
}

/** `only`: balance just these candidacies (the parties still in play). A party that almost never votes against (JPP: 5% of the laws) otherwise survives every «tem de passar» line and wins the final on «concordo» alone. */
export function mostBalancing(cands: readonly Law[], dealt: readonly Law[], cs: readonly Candidatura[], only?: readonly string[]): Law | null {
  if (!cands.length) return null;
  const bal = balanceOf(dealt, cs, only);
  const pool = cands.some(dividesTwoTwo) ? cands.filter(dividesTwoTwo) : cands;
  let best: Law | null = null, bestScore = Infinity;
  for (const l of pool) {
    const sum = balanceCost(l, bal, cs, only);
    if (sum < bestScore - 1e-9) { best = l; bestScore = sum; }
  }
  return best;
}

/** How far a deck is from even: the biggest |for − against| of any candidacy, as a share of the cards. 0 = every candidacy for half, against half. */
export function deckSkew(deck: readonly Law[], cs: readonly Candidatura[]): number {
  const bal = new Map<string, number>();
  for (const l of deck) for (const [k, v] of candVotes(l, cs)) bal.set(k, (bal.get(k) ?? 0) + v);
  return deck.length ? Math.max(0, ...[...bal.values()].map(Math.abs)) / deck.length : 0;
}

export interface DeckEnv { byDate: (a: Law, b: Law) => number; cands: readonly Candidatura[];
  /** Balance only these candidacies (a red-line round, a final). Without it, every candidacy. */
  only?: readonly string[] }

/**
 * The published picking rule: alternate rejected / approved, one law per author while possible, your themes first (`isMine`), and among the
 * laws that fit the first tier with any, the one that keeps the candidacies even (mostBalancing). Was «the newest that fits».
 */
export function balancedDeck(env: DeckEnv, pool: Law[], n: number, isMine: (l: Law) => boolean, extra?: ((l: Law) => boolean) | null, authorFirst?: boolean): Law[] {
  const out: Law[] = [], authors = new Set<string>(), ok = extra || (() => true);
  const list = [...pool].sort(env.byDate);
  for (let k = 0; k < n; k++) {
    const want = k % 2 === 0 ? 'Rejeitado' : 'Aprovado';
    const tiers: ((c: Law) => boolean)[] = authorFirst ? [
      c => isMine(c) && c.res === want && !authors.has(c.auth),
      c => c.res === want && !authors.has(c.auth),
      c => isMine(c) && !authors.has(c.auth),
      c => !authors.has(c.auth),
      c => isMine(c) && c.res === want,
      () => true
    ] : [
      c => isMine(c) && c.res === want && !authors.has(c.auth),
      c => isMine(c) && c.res === want,
      c => c.res === want && !authors.has(c.auth),
      c => c.res === want,
      c => isMine(c) && !authors.has(c.auth),
      c => !authors.has(c.auth),
      () => true
    ];
    let pick: Law | null = null;
    const twin = (c: Law) => out.some(o => o.theme === c.theme && o.date === c.date);
    // Two laws of one debate (same theme, same day: e.g. four bills on the apátrida statute) never share a deck: a shorter deck is better
    // than the same law twice in other words (panel 2026-12-04, Faz maioria). Was a soft rule, dropped when the strict pass found nothing.
    for (const t of tiers) { pick = mostBalancing(notSmallEarly(list.filter(c => !out.includes(c) && ok(c) && !twin(c) && t(c)), k), out, env.cands, env.only); if (pick) break; }
    if (!pick) break;
    out.push(pick); authors.add(pick.auth);
  }
  return out;
}

/** What the Funil's deck needs from the app: the pool, and the theme rules of core/site/themes.ts as closures. */
export interface FunnelEnv extends DeckEnv { all: readonly Law[]; lifeRank: (life: string[], l: Law) => number; inPick: (pick: string, l: Law) => boolean; inPicks: (picks: string[], l: Law) => boolean;
  /** Whether a law is TAGGED with one life card (its title, vida.ts): with life cards picked and enough tagged laws, only those are dealt. */
  lifeTag?: (card: string, l: Law) => boolean }

/** The Funil's cards: your themes take turns, alternating rejected / approved, no two laws of one committee voted the same day, each pick the most balancing of its tier. `themes` are pick keys. */
export function dealFunnelDeck(env: FunnelEnv, themes: string[], n: number, life: string[] = []): Law[] {
  if (!themes.length) return [];
  const out: Law[] = [], authors = new Set<string>(), list = [...env.all].sort((a, b) => env.lifeRank(life, b) - env.lifeRank(life, a) || env.byDate(a, b));
  // Life cards picked and enough laws tagged with them: the deck is ONLY those laws, the cards taking turns (a committee is too wide: «Casa» sits in a committee that also holds taxis).
  const tag = env.lifeTag, tagged = tag && life.length ? list.filter(c => life.some(id => tag(id, c))) : [], byCard = tagged.length >= n;
  const mine = (c: Law) => byCard ? life.some(id => tag!(id, c)) : env.inPicks(themes, c);
  for (let k = 0; k < n; k++) {
    const th = themes[(k + Math.floor(k / themes.length)) % themes.length], card = life[(k + Math.floor(k / Math.max(1, life.length))) % Math.max(1, life.length)], want = k % 2 === 0 ? 'Rejeitado' : 'Aprovado';
    const twin = (c: Law) => out.some(o => o.theme === c.theme && o.date === c.date), inTh = (c: Law) => byCard ? tag!(card, c) : env.inPick(th, c);
    const tiers: ((c: Law) => boolean)[] = [
      c => inTh(c) && c.res === want && !authors.has(c.auth), c => inTh(c) && !authors.has(c.auth), c => inTh(c) && c.res === want, inTh,
      c => mine(c) && c.res === want && !authors.has(c.auth), c => mine(c) && !authors.has(c.auth), mine
    ];
    let pick: Law | null = null;
    for (const strict of [true, false]) {
      for (const t of tiers) { pick = mostBalancing(notSmallEarly(list.filter(c => !out.includes(c) && (!strict || !twin(c)) && t(c)), k), out, env.cands); if (pick) break; }
      if (pick) break;
    }
    if (!pick) break;
    out.push(pick); authors.add(pick.auth);
  }
  if (out.length < n) out.push(...balancedDeck(env, (byCard ? tagged : env.all).filter(l => !out.includes(l)), n - out.length, mine));
  return out;
}

/* ---------------------------------------------------------------------------------------------------------------------------------
 * Small samples (Máscaras Fora F4): «1 de 1 = 100%» is not a finding. Every result line prints a score through shown().
 * ------------------------------------------------------------------------------------------------------------------------------- */

/** Fewer than 3 counted cards (m = 2 points per card, so m < 6): the count only, never a percentage. */
export const MIN_POINTS = 6;

/** What to print for s points out of m: «11 de 14» and 79 when there is enough to say it; «1 de 2» and no percentage (few) when not. */
export function shown(sc: Score): { text: string; pct: number | null; few: boolean } {
  if (!sc.m) return { text: '—', pct: null, few: true };
  const few = sc.m < MIN_POINTS;
  return { text: `${sc.s} de ${sc.m}`, pct: few ? null : Math.round(100 * sc.s / sc.m), few };
}

/** The line a screen prints: «79%», «poucas respostas (1 de 2)» or «—». */
export function shownLine(sc: Score): string {
  const x = shown(sc);
  return x.text === '—' ? '—' : x.few ? `poucas respostas (${x.text})` : `${x.pct}%`;
}

/** Ranking key that does not let «1 de 1» beat «5 de 6»: (s + 1) / (m + 2), as ideias-scoring.rankOf does. */
export const rankKey = (sc: Score): number => (sc.s + 1) / (sc.m + 2);

/* ---------------------------------------------------------------------------------------------------------------------------------
 * No law twice in one sitting (Máscaras Fora F5): laws the reader already answered in this browser tab are dealt last.
 * ------------------------------------------------------------------------------------------------------------------------------- */

/** The laws not yet seen, when they still make a deck of `n`; otherwise all of them (a short pool repeats rather than shrinks the game). */
export function unseenFirst(laws: readonly Law[], seen: ReadonlySet<string>, n: number): Law[] {
  const fresh = laws.filter(l => !seen.has(l.id));
  return fresh.length >= n ? fresh : [...laws];
}

/**
 * «Small matters»: a law that raises one named place to vila or cidade, creates or renames one parish, or changes the statute of one
 * professional order. Judged on the official title only. Kept out of the first cards of a deck, so the first thing a reader answers is not
 * a village. The patterns are listed at gate G0 (tools/test/vota-tu-small.test.mjs prints them with the laws they match).
 */
export const SMALL_PATTERNS: readonly RegExp[] = [
  /\b(?:Elevação|Eleva)\b[^.]{0,60}\s(?:à|a)\s+(?:categoria|condição)\s+de\s+(?:vila|cidade)\b/i,
  /\b(?:criação|cria)\b[^.]{0,40}\bfreguesia\b/i,
  /\b(?:agregação|desagregação|reposição|alteração\s+da\s+denominação)\b[^.]{0,80}\bfreguesias?\b/i,
  /\b(?:Estatuto|Estatutos)\s+da\s+Ordem\s+dos\b/i
];
export const isSmallMatter = (title: string): boolean => SMALL_PATTERNS.some(r => r.test(title));

/** How many cards at the start of a deck are kept free of small matters. */
export const SMALL_FIRST = 6;
/** In the first SMALL_FIRST cards, the laws that are not small matters, when there are any; otherwise all of them. */
export function notSmallEarly(laws: Law[], k: number): Law[] {
  if (k >= SMALL_FIRST) return laws;
  const big = laws.filter(l => !isSmallMatter(l.title));
  return big.length ? big : laws;
}

/**
 * The units that can no longer reach the funnel (F11: the Funil's counters move during the card round): with `left` cards still to come,
 * a unit whose best possible score (it scores 2 on every remaining card) is below the funnel's last place's worst possible score
 * (it scores 0 on every remaining card) by at least one point of percentage. Conservative, like fieldLocked: a tie at the limit says «still in».
 */
export function outOfReach(parties: string[], answers: Answered[], left: number, funnel = FUNNEL): string[] {
  if (parties.length <= funnel) return [];
  const sc = scoreOf(parties, answers), x = 2 * Math.max(0, left);
  const lo = (p: string) => sc[p].m + x ? sc[p].s / (sc[p].m + x) : -1, hi = (p: string) => sc[p].m + x ? (sc[p].s + x) / (sc[p].m + x) : -1;
  const kth = [...parties].map(lo).sort((a, b) => b - a)[funnel - 1];
  return parties.filter(p => (kth - hi(p)) * 100 >= 1);
}

/*
 * «O mais importante» (owner 11-12-2026: the theme slots said «O mais importante · Opcional · Opcional» and nothing changed). The reader's
 * themes in tap order share the deck: the first takes the biggest part, the others split the rest. A law in two picked themes counts for the
 * earlier one. A theme with too few laws gives its place back to the others (the deck is never short because of the quota). The shares are
 * the Percurso's own (cardQuotas: 2 themes 3 : 2, 3 themes 2 : 1 : 1), so 10 cards are 6 · 4 or 5 · 3 · 2 in every game.
 */
/** Which ranks may still give the next card of an n-card game: those under their quota. Empty when every quota is met (then any). */
export function openRanks(n: number, k: number, taken: readonly number[]): number[] {
  const q = cardQuotas(k, n), used = q.map((_, i) => taken.filter(r => r === i).length);
  return q.map((_, i) => i).filter(i => used[i] < q[i]);
}
/**
 * A deck dealt by quota: `deal(ok, m, taken)` is the game's own deal (its balance rules) over the laws `ok` lets through. First each theme's
 * share, then whatever is short from any theme. The cards come back interleaved, the first theme leading, so it is never one theme's block.
 */
export function quotaDeal<T>(n: number, k: number, rankOf: (x: T) => number, deal: (ok: (x: T) => boolean, m: number, taken: readonly T[]) => T[]): T[] {
  if (k <= 1) return deal(() => true, n, []);
  const q = cardQuotas(k, n), out: T[] = [];
  q.forEach((m, i) => { if (m > 0) out.push(...deal(x => rankOf(x) === i && !out.includes(x), m, out.slice()).slice(0, m)); });
  if (out.length < n) out.push(...deal(x => !out.includes(x), n - out.length, out.slice()).slice(0, n - out.length));
  const parts: T[][] = q.map(() => []);
  for (const x of out) parts[Math.max(0, Math.min(k - 1, rankOf(x)))].push(x);
  const left = parts.map(p => p.length), size = left.slice(), res: T[] = [];
  while (res.length < out.length) {
    let best = -1;
    for (let i = 0; i < k; i++) if (left[i] && (best < 0 || left[i] / size[i] > left[best] / size[best])) best = i;
    res.push(parts[best][size[best] - left[best]]); left[best]--;
  }
  return res;
}
