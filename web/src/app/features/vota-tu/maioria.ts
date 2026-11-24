/*
 * «Maioria» (the game that took Cartas' place, 2026-11-24): the reader marks what they want done with a few real laws («Aprovar» / «Travar»),
 * then builds a majority of the real chamber, party by party, and sees which of those laws their majority would pass. The game's own question:
 * «Com quem precisavas de governar?». The rule is one sentence: a law passes when the parties of your majority that voted FOR it add up to an
 * absolute majority of the deputies (116 of 230). Positions and seats are the recorded ones; nothing is estimated.
 * Pure: no DOM, no imports at runtime (tools/test/lib/ts.mjs). tools/test/vota-tu-maioria.test.mjs pins it.
 */

/** A candidacy as this game counts it: its seats, and its groups with theirs (the AD is PSD + CDS-PP; a vote is recorded per group). */
export interface Unit { code: string; seats: number; groups: { code: string; seats: number }[] }
/** What the reader wants done with one law. */
export type Want = 'F' | 'C';
/** One law of the agenda: the groups' recorded positions and what the reader wants. */
export interface Pick { pos: Record<string, string | null | undefined>; want: Want }

/** An absolute majority of the chamber: 116 of 230. */
export const majorityOf = (units: readonly Unit[]): number => Math.floor(units.reduce((t, u) => t + u.seats, 0) / 2) + 1;
/** The seats of a set of candidacies. */
export const seatsOf = (units: readonly Unit[], set: ReadonlySet<string>): number => units.reduce((t, u) => t + (set.has(u.code) ? u.seats : 0), 0);
/** The deputies of a set of candidacies that voted for a law: group by group (an AD split counts each group's own vote). */
export const forSeats = (units: readonly Unit[], set: ReadonlySet<string>, pos: Pick['pos']): number =>
  units.reduce((t, u) => t + (set.has(u.code) ? u.groups.reduce((s, g) => s + (pos[g.code] === 'F' ? g.seats : 0), 0) : 0), 0);
/** The rule of the game: with this majority, the law passes. */
export const passes = (units: readonly Unit[], set: ReadonlySet<string>, pos: Pick['pos'], maj: number): boolean => forSeats(units, set, pos) >= maj;
/** Whether one law of the agenda goes the reader's way: «Aprovar» passes, «Travar» does not. */
export const goesYourWay = (units: readonly Unit[], set: ReadonlySet<string>, p: Pick, maj: number): boolean => passes(units, set, p.pos, maj) === (p.want === 'F');
/** How many laws of the agenda go the reader's way with this majority. */
export const metOf = (units: readonly Unit[], set: ReadonlySet<string>, picks: readonly Pick[], maj: number): number =>
  picks.filter(p => goesYourWay(units, set, p, maj)).length;

/** Every set of candidacies, as code lists (2^n: nine candidacies are 512 sets). */
function allSets(units: readonly Unit[]): string[][] {
  const out: string[][] = [];
  for (let m = 1; m < 1 << units.length; m++) out.push(units.filter((_, i) => m & (1 << i)).map(u => u.code));
  return out;
}
/** The sets that reach a majority of seats: the only ones that can govern. */
export const majorities = (units: readonly Unit[], maj = majorityOf(units)): string[][] => allSets(units).filter(s => seatsOf(units, new Set(s)) >= maj);

/**
 * A law is worth dealing when the majority you choose changes its fate: some majority passes it and some majority does not.
 * A law every majority passes (or none does) gives the game nothing to build.
 */
export function decisive(units: readonly Unit[], pos: Pick['pos'], maj = majorityOf(units), sets = majorities(units, maj)): boolean {
  let yes = false, no = false;
  for (const s of sets) { if (passes(units, new Set(s), pos, maj)) yes = true; else no = true; if (yes && no) return true; }
  return false;
}

export interface Best {
  /** The most laws any majority sends the reader's way. */
  met: number;
  /** The smallest majorities that do it: fewest candidacies, then fewest seats; every tie, in the units' order. */
  smallest: string[][];
  /** In every majority that reaches `met`: the candidacies you cannot do without. Empty when none is. */
  needed: string[];
}
/** The answer the game compares the reader's majority with. */
export function bestOf(units: readonly Unit[], picks: readonly Pick[], maj = majorityOf(units)): Best {
  const sets = majorities(units, maj).map(s => ({ s, met: metOf(units, new Set(s), picks, maj), seats: seatsOf(units, new Set(s)) }));
  const met = Math.max(0, ...sets.map(x => x.met)), top = sets.filter(x => x.met === met);
  const fewest = Math.min(...top.map(x => x.s.length)), small = top.filter(x => x.s.length === fewest), seats = Math.min(...small.map(x => x.seats));
  const order = (s: string[]) => s.map(c => units.findIndex(u => u.code === c));
  const smallest = small.filter(x => x.seats === seats).map(x => x.s).sort((a, b) => { const x = order(a), y = order(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
  const needed = units.map(u => u.code).filter(c => top.length > 0 && top.every(x => x.s.includes(c)));
  return { met, smallest, needed };
}

/** For one law your majority does not send your way: the members whose vote stood in the way (for «Aprovar», those not in favour; for «Travar», those in favour). */
export function inTheWay(units: readonly Unit[], set: ReadonlySet<string>, p: Pick): string[] {
  return units.filter(u => set.has(u.code) && u.groups.some(g => p.want === 'F' ? p.pos[g.code] !== 'F' : p.pos[g.code] === 'F')).map(u => u.code);
}
/** How many laws of the agenda a candidacy voted the way the reader wants (every group of it): for «Aprovar», for; for «Travar», not for. */
export function withYou(u: Unit, picks: readonly Pick[]): { yes: number; of: number } {
  const known = picks.filter(p => u.groups.every(g => p.pos[g.code] === 'F' || p.pos[g.code] === 'A' || p.pos[g.code] === 'C'));
  return { yes: known.filter(p => u.groups.every(g => (p.pos[g.code] === 'F') === (p.want === 'F'))).length, of: known.length };
}
