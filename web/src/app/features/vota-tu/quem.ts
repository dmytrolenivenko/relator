/*
 * «Caso aberto» (vota-tu-quem.ts) as pure functions: which proposals are dealt, who the suspects are, what a round is worth,
 * the final round and the rank. No DOM; randomness only through the `shuffle` the caller passes. tools/test/vota-tu-quem.test.mjs pins it.
 */
import type { Law } from './vota-tu-data';

/** Points: a right guess, a right guess with the clue, a right answer in the final round; what a lost bet costs; from which streak a right guess earns +1; bets per game. */
export const BASE = 2, CLUE = 1, FINAL = 3, BET_LOSS = 2, STREAK_FROM = 3, BETS = 2;
/** Main rounds: how many parties, how many proposals each; final rounds. */
export const N_PARTIES = 5, PER_PARTY = 2, N_FINALS = 2;

export type Shuffle = <T>(xs: T[]) => T[];
export type Outcome = 'lei' | 'caiu' | 'curso';
export const outcomeOf = (l: Law): Outcome => l.end === 'publicada' ? 'lei' : l.end === 'rejeitada' || l.res === 'Rejeitado' ? 'caiu' : 'curso';
/** The parties among a law's authors (the Government and others are not parties). */
export const partiesOf = (l: Law, parties: string[]): string[] => l.auth.split(', ').filter(a => parties.includes(a));
const newest = (a: Law, b: Law): number => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
/** Proposals this browser has not dealt yet come first, so «Jogar outra vez» opens a new case instead of the same one. */
const unseen = (seen: Set<string>) => (a: Law, b: Law): number => (seen.has(a.id) ? 1 : 0) - (seen.has(b.id) ? 1 : 0);

export interface Round { law: Law; who: string }
/**
 * The main rounds: the first `nParties` parties of `order` (the caller shuffles it) that wrote at least `perParty` proposals in
 * the theme, `perParty` each. A proposal written with other parties counts (the round is dealt to one of them). Within a party,
 * one not `seen` before first, then the outcome used least so far, then the newest. A law is dealt once. The rounds come back
 * party by party; the caller shuffles them.
 */
export function deal(laws: Law[], parties: string[], order: string[], inTheme: (l: Law) => boolean, nParties = N_PARTIES, perParty = PER_PARTY, seen: Set<string> = new Set()): Round[] {
  const pool = laws.filter(l => inTheme(l) && partiesOf(l, parties).length > 0);
  const out: Round[] = [], ids = new Set<string>(), used: Record<Outcome, number> = { lei: 0, caiu: 0, curso: 0 }, fresh = unseen(seen);
  let n = 0;
  for (const p of order) {
    if (n >= nParties) break;
    const own = pool.filter(l => !ids.has(l.id) && partiesOf(l, parties).includes(p));
    if (own.length < perParty) continue;
    for (let k = 0; k < perParty; k++) {
      const l = own.filter(x => !ids.has(x.id)).sort((a, b) => fresh(a, b) || used[outcomeOf(a)] - used[outcomeOf(b)] || newest(a, b))[0];
      out.push({ law: l, who: p }); ids.add(l.id); used[outcomeOf(l)]++;
    }
    n++;
  }
  return out;
}
/** How many parties could be dealt in a theme (the theme tile is off below `nParties`). */
export const dealable = (laws: Law[], parties: string[], inTheme: (l: Law) => boolean, perParty = PER_PARTY): number =>
  parties.filter(p => laws.filter(l => inTheme(l) && partiesOf(l, parties).includes(p)).length >= perParty).length;

/**
 * The four suspects: the party the round was dealt to, the two parties that vote most like it (`close`: share of laws with the
 * same position, from the whole file; the hard ones, so every round is about as hard), and one drawn from the rest. The law's
 * co-authors are never suspects, so exactly one answer is right.
 */
export function suspectsOf(r: Round, parties: string[], close: Record<string, number | null>, shuffle: Shuffle): string[] {
  const co = partiesOf(r.law, parties);
  const pool = parties.filter(p => p !== r.who && !co.includes(p));
  const near = pool.filter(p => close[p] != null).sort((a, b) => (close[b] as number) - (close[a] as number) || parties.indexOf(a) - parties.indexOf(b)).slice(0, 2);
  const rest = shuffle(pool.filter(p => !near.includes(p))).slice(0, 3 - near.length);
  return shuffle([r.who, ...near, ...rest]);
}

/** A round's points. `streak` counts the right answers in a row, this one included. A lost bet costs BET_LOSS. */
export function roundPoints(o: { right: boolean; clue: boolean; bet: boolean; streak: number }): number {
  if (!o.right) return o.bet ? -BET_LOSS : 0;
  return (o.clue ? CLUE : BASE) * (o.bet ? 2 : 1) + (o.streak >= STREAK_FROM ? 1 : 0);
}
/** The running total over the rounds answered so far, in order (never below zero), with each round's points and streak. */
export function tally(rs: { right: boolean; clue: boolean; bet: boolean }[]): { total: number; each: { pts: number; streak: number }[] } {
  let total = 0, streak = 0;
  const each = rs.map(r => { streak = r.right ? streak + 1 : 0; const pts = roundPoints({ ...r, streak }); total = Math.max(0, total + pts); return { pts, streak }; });
  return { total, each };
}

export interface Final { target: string; options: Law[] }
/**
 * A final round: «qual destas é do <target>?». One proposal the target wrote (alone, so the question has one answer) and two
 * written by others without it, all in the theme and not dealt before; the others are the two parties that vote most like the
 * target when they have one, then anyone; within each, one not `seen` before first, then the newest. Null when the target has nothing left.
 */
export function finalFor(laws: Law[], parties: string[], target: string, used: Set<string>, inTheme: (l: Law) => boolean, close: Record<string, number | null>, shuffle: Shuffle, seen: Set<string> = new Set()): Final | null {
  const free = laws.filter(l => !used.has(l.id) && inTheme(l)), pick = (a: Law, b: Law) => unseen(seen)(a, b) || newest(a, b);
  const mine = free.filter(l => { const a = partiesOf(l, parties); return a.length === 1 && a[0] === target; }).sort(pick)[0];
  if (!mine) return null;
  const notMine = free.filter(l => { const a = partiesOf(l, parties); return a.length > 0 && !a.includes(target) && l.id !== mine.id; });
  const order = parties.filter(p => p !== target).sort((a, b) => (close[b] ?? -1) - (close[a] ?? -1) || parties.indexOf(a) - parties.indexOf(b));
  const decoys: Law[] = [];
  for (const p of order) { if (decoys.length >= 2) break; const l = notMine.filter(x => partiesOf(x, parties).includes(p) && !decoys.includes(x)).sort(pick)[0]; if (l) decoys.push(l); }
  return decoys.length < 2 ? null : { target, options: shuffle([mine, ...decoys]) };
}

/** «A dois»: of the proposals both players answered «querias?» (yes or no), how many they answered the same. */
export function agreeOf(ids: string[], a: Record<string, 'y' | 'n'>, b: Record<string, 'y' | 'n'>): { both: number; same: number } {
  const both = ids.filter(id => a[id] && b[id]);
  return { both: both.length, same: both.filter(id => a[id] === b[id]).length };
}

/** How many dealt proposals this browser remembers (oldest dropped first). */
export const SEEN_CAP = 400;
/** The remembered ids after a deal: the new ones moved to the end, no repeats, at most `cap`. */
export function remember(prev: string[], ids: string[], cap = SEEN_CAP): string[] {
  const add = new Set(ids);
  return [...prev.filter(id => !add.has(id)), ...add].slice(-cap);
}

/** The highest score without bets or streaks: what the rank is measured against. */
export const maxBase = (rounds: number, finals: number): number => rounds * BASE + finals * FINAL;
/** The rank, by the share of maxBase: words that do not change with gender; `level` 0..3 picks its colour. */
export function rankOf(score: number, max: number): { title: string; line: string; level: 0 | 1 | 2 | 3 } {
  const r = max ? score / max : 0;
  return r >= .85 ? { title: 'Chefe de investigação', line: 'Lês os partidos pelo que escrevem, não pelo que dizem.', level: 3 }
    : r >= .6 ? { title: 'Detetive', line: 'Já reconheces a letra de quase todos.', level: 2 }
    : r >= .35 ? { title: 'Agente', line: 'Uns apanhas logo; outros escrevem coisas que não esperavas.', level: 1 }
    : { title: 'Principiante', line: 'Os partidos escrevem mais coisas do que parece. Experimenta outro tema.', level: 0 };
}
