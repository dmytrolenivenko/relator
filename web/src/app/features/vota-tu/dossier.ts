/*
 * «O dossiê» of the journey (vota-tu-percurso.ts) as pure functions: what a party proposed in the reader's themes and what
 * became of it, what it voted against, who it votes with, how it stands on the Government's proposals, and the rule that
 * turns the reader's reactions into who stays for the final. No DOM, no randomness; tools/test/vota-tu-dossier.test.mjs pins it.
 * Everything comes from the vote file (the Law fields): nothing here is a score of the party or advice to vote.
 */
import type { Position } from '../../core/models/vote.models';
import type { Law } from './vota-tu-data';

const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C';
/** The one position of a unit on a law: a group's own, or a candidacy's when its groups agree («F|F» is «F»); null when they differ or there is none (a candidacy is one place, its split votes are no position). */
export const one = (v: Position | string | null | undefined): 'F' | 'A' | 'C' | null => { if (typeof v === 'string' && v.includes('|')) { const s = new Set(v.split('|')); return s.size === 1 ? one([...s][0]) : null; } return has(v as Position) ? (v as 'F' | 'A' | 'C') : null; };

/** How many proposals of each party the dossier shows, how many the reader must react to, and how many laws two parties need in common to say how often they vote alike. */
export const SHOWN = 3, MIN_REACT = 2, MIN_COMMON = 5;

export const authorsOf = (l: Law): string[] => l.auth.split(', ');
/** The groups of each candidacy, set once by the game (a candidacy that is no key is its own group): a candidacy wrote what any of its groups wrote. */
let UNIT_GROUPS: Record<string, readonly string[]> = {};
export const setUnits = (m: Record<string, readonly string[]>): void => { UNIT_GROUPS = m; };
export const writtenBy = (l: Law, party: string): boolean => { const gs = UNIT_GROUPS[party]; return authorsOf(l).some(a => a === party || (gs?.includes(a) ?? false)); };

/** What became of a law: it became law (published), it fell (rejected on its first vote or later), or it is still on its way. */
export type Outcome = 'lei' | 'caiu' | 'curso';
export const outcomeOf = (l: Law): Outcome => l.end === 'publicada' ? 'lei' : l.end === 'rejeitada' || l.res === 'Rejeitado' ? 'caiu' : 'curso';

const newest = (a: Law, b: Law): number => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

/** Laws the party wrote (alone or with others) that `mine` keeps, newest first. */
export const proposedBy = (laws: Law[], party: string, mine: (l: Law) => boolean): Law[] =>
  laws.filter(l => writtenBy(l, party) && mine(l)).sort(newest);

/** Laws written by others that the party voted against, that `mine` keeps, newest first. */
export const votedAgainst = (laws: Law[], party: string, mine: (l: Law) => boolean): Law[] =>
  laws.filter(l => !writtenBy(l, party) && one(l.pos[party]) === 'C' && mine(l)).sort(newest);

/** Up to n laws that show the spread: the newest of each outcome in turn (law, fell, on its way), then the newest left. */
export function spreadPick(laws: Law[], n: number): Law[] {
  const sorted = [...laws].sort(newest), out: Law[] = [];
  for (const o of ['lei', 'caiu', 'curso'] as Outcome[]) { const x = sorted.find(l => outcomeOf(l) === o && !out.includes(l)); if (x && out.length < n) out.push(x); }
  for (const l of sorted) if (out.length < n && !out.includes(l)) out.push(l);
  return out.sort(newest);
}

export function tally(laws: Law[]): Record<Outcome, number> {
  const t: Record<Outcome, number> = { lei: 0, caiu: 0, curso: 0 };
  for (const l of laws) t[outcomeOf(l)]++;
  return t;
}

/** The parties that voted against a law (the ones that wrote it do not count), in the given order. */
export const againstIt = (l: Law, parties: string[]): string[] => parties.filter(p => one(l.pos[p]) === 'C' && !writtenBy(l, p));

/** A proposal in the dossier; `other` = it is from a theme the reader did not pick (shown only when the party wrote too little in the picked ones). */
export interface Item { law: Law; other: boolean }

/** The proposals to show for one party: spread over outcomes, in the reader's themes; topped up from other themes when it wrote fewer than two there. */
export function proposalsFor(laws: Law[], party: string, mine: (l: Law) => boolean, n = SHOWN): { items: Item[]; inThemes: Law[] } {
  const inThemes = proposedBy(laws, party, mine), items: Item[] = spreadPick(inThemes, n).map(law => ({ law, other: false }));
  const need = Math.min(2, n) - items.length;
  if (need > 0) items.push(...spreadPick(proposedBy(laws, party, l => !mine(l)), need).map(law => ({ law, other: true })));
  return { items, inThemes };
}

/** How often two parties took the same position on the laws `mine` keeps (both must have one). pct is null without enough laws in common. */
export function sameVote(laws: Law[], a: string, b: string, mine: (l: Law) => boolean): { pct: number | null; n: number } {
  const c = laws.filter(l => mine(l) && one(l.pos[a]) && one(l.pos[b]));
  return { n: c.length, pct: c.length >= MIN_COMMON ? Math.round(100 * c.filter(l => one(l.pos[a]) === one(l.pos[b])).length / c.length) : null };
}

/** Who the party votes with most (`close`) and least (`far`) in the reader's themes, ties by file order. */
export function companyOf(laws: Law[], party: string, parties: string[], mine: (l: Law) => boolean): { close: { p: string; pct: number; n: number }[]; far: { p: string; pct: number; n: number } | null } {
  const r = parties.filter(p => p !== party).map((p, i) => ({ p, i, ...sameVote(laws, party, p, mine) })).filter(x => x.pct !== null) as { p: string; i: number; pct: number; n: number }[];
  r.sort((x, y) => y.pct - x.pct || x.i - y.i);
  const strip = ({ p, pct, n }: { p: string; pct: number; n: number }) => ({ p, pct, n });
  return { close: r.slice(0, 2).map(strip), far: r.length > 2 ? strip(r[r.length - 1]) : null };
}

/** Every other party with how often it voted like `party` (same law, same position), most alike first; parties with no law in common are left out. */
export function companyAll(laws: Law[], party: string, parties: string[], mine: (l: Law) => boolean): { p: string; pct: number; n: number }[] {
  return parties.filter(p => p !== party).map((p, i) => ({ p, i, ...sameVote(laws, party, p, mine) })).filter(x => x.pct !== null)
    .sort((x, y) => (y.pct as number) - (x.pct as number) || x.i - y.i).map(({ p, pct, n }) => ({ p, pct: pct as number, n }));
}

/** The Government's proposals the party took a position on, and how many of them it voted for. */
export function governoSupport(laws: Law[], party: string, mine: (l: Law) => boolean): { n: number; yes: number } {
  const g = laws.filter(l => authorsOf(l).includes('Governo') && mine(l) && one(l.pos[party]));
  return { n: g.length, yes: g.filter(l => one(l.pos[party]) === 'F').length };
}

/** The reader's reactions to proposals ('y' = convence-me, 'n' = não me convence), counted for the proposals of one party. */
export function reactionsFor(items: Item[], reactions: Record<string, 'y' | 'n'>): { y: number; n: number; share: number | null } {
  const y = items.filter(i => reactions[i.law.id] === 'y').length, n = items.filter(i => reactions[i.law.id] === 'n').length;
  return { y, n, share: y + n ? y / (y + n) : null };
}

/**
 * Who goes on to the final after the dossier. With two finalists, both. With three, the one the reader found least convincing
 * leaves (the lowest share of «convence-me»); if two or three share the lowest share, nobody leaves and the final has all of them.
 */
export function afterDossier(finalists: string[], shares: Record<string, number | null>): { keep: string[]; out: string[] } {
  if (finalists.length <= 2) return { keep: [...finalists], out: [] };
  const v = finalists.map(p => [p, shares[p] ?? 0] as const), lo = Math.min(...v.map(x => x[1])), low = v.filter(x => x[1] === lo).map(x => x[0]);
  return low.length === 1 ? { keep: finalists.filter(p => p !== low[0]), out: low } : { keep: [...finalists], out: [] };
}

/** The reaction the dossier asks for: at least MIN_REACT per party, or all of them when it has fewer proposals than that. */
export const reactionsNeeded = (items: Item[]): number => Math.min(MIN_REACT, items.length);

/** The seats of one district in the current Parliament, by party: how many of the district's deputies each party holds now (not the election result: later changes count). */
export function seatsIn(deps: { party: string; district: string }[], district: string): { total: number; by: Record<string, number> } {
  const here = deps.filter(d => d.district === district), by: Record<string, number> = {};
  for (const d of here) by[d.party] = (by[d.party] ?? 0) + 1;
  return { total: here.length, by };
}

/** What a party tried to change in the given theme: the laws it wrote (alone or with others) that were voted, and what became of them. */
export function activityOf(laws: Law[], party: string, inTheme: (l: Law) => boolean): { n: number } & Record<Outcome, number> {
  const mine = proposedBy(laws, party, inTheme);
  return { n: mine.length, ...tally(mine) };
}

/**
 * The «Iniciativas» filter: a party that wrote no law at all in the reader's main theme leaves. If that would leave fewer than
 * `minKeep` parties, or nobody is without one, nobody leaves: there is not enough to go on, and it is never cut by seat order.
 */
export function afterInitiative(alive: string[], counts: Record<string, number>, minKeep = 3): { keep: string[]; out: string[] } {
  const keep = alive.filter(p => (counts[p] ?? 0) > 0);
  return keep.length < minKeep || keep.length === alive.length ? { keep: [...alive], out: [] } : { keep, out: alive.filter(p => !keep.includes(p)) };
}
/* ---------- «O que queres»: the reader's verdict on what the parties themselves proposed ---------- */
export interface Share { s: number; m: number; pct: number | null }
/**
 * «Quer o que tu queres»: for each party, how many of its own proposals the reader wanted, out of those answered (a co-written
 * proposal counts for every author that is a party). The Government's bills count for the groups in `govGroups` (the candidacy that forms it), or for nobody when none is given.
 */
export function wantOf(laws: Law[], reactions: Record<string, 'y' | 'n'>, parties: string[], govGroups: readonly string[] = []): Record<string, Share> {
  const r: Record<string, Share> = Object.fromEntries(parties.map(p => [p, { s: 0, m: 0, pct: null }]));
  for (const l of laws) {
    const v = reactions[l.id];
    if (!v) continue;
    // «Governo» is the candidacy that forms the Government (plan R5): its bills count for that candidacy's groups.
    for (const a of authorsOf(l).flatMap(x => x === 'Governo' ? govGroups : [x])) { const x = r[a]; if (!x) continue; x.m++; if (v === 'y') x.s++; }
  }
  for (const p of parties) { const x = r[p]; x.pct = x.m ? Math.round(100 * x.s / x.m) : null; }
  return r;
}
/** The map and the ranking: «quer o que tu queres» and «vota como tu» weigh the same; a party measured on only one of them stands on that one, so a party with no proposals of its own is never pulled down for it. */
export function combine(vote: Record<string, Share>, want: Record<string, Share>, parties: string[]): Record<string, Share> {
  return Object.fromEntries(parties.map(p => {
    const v = vote[p]?.pct ?? null, w = want[p]?.pct ?? null;
    return [p, { s: (vote[p]?.s ?? 0) + (want[p]?.s ?? 0), m: (vote[p]?.m ?? 0) + (want[p]?.m ?? 0), pct: v === null ? w : w === null ? v : Math.round((v + w) / 2) }];
  }));
}
/**
 * The map with three kinds of evidence (plan «O teu percurso 3→8», §6): «O que prometem», «quer o que tu queres» and «vota como tu»
 * weigh the same, each a share of points. A candidacy not measured on one of them stands on the others, so one with no programme
 * or no proposals of its own is never pulled down for it; with no part measured at all it has no score.
 */
export function combineAll(parts: readonly Record<string, Share>[], parties: string[]): Record<string, Share> {
  return Object.fromEntries(parties.map(p => {
    const got = parts.map(x => x[p]).filter((x): x is Share => !!x && x.pct !== null);
    return [p, { s: parts.reduce((t, x) => t + (x[p]?.s ?? 0), 0), m: parts.reduce((t, x) => t + (x[p]?.m ?? 0), 0), pct: got.length ? Math.round(got.reduce((t, x) => t + (x.pct as number), 0) / got.length) : null }];
  }));
}
/**
 * The proposals «O que queres» deals: one per party per round, in the order given (the caller shuffles it), from the main theme
 * first and then the other picked themes; within a party, the outcome used least so far first (so laws, failures and laws on their
 * way all show), then the newest. Only proposals a party wrote; at most three rounds.
 */
export function pickWants(laws: Law[], order: string[], first: (l: Law) => boolean, mine: (l: Law) => boolean, n: number): Law[] {
  const out: Law[] = [], ids = new Set<string>(), seen: Record<Outcome, number> = { lei: 0, caiu: 0, curso: 0 };
  const best = (c: Law[]): Law | undefined => c.sort((a, b) => seen[outcomeOf(a)] - seen[outcomeOf(b)] || newest(a, b))[0];
  for (let round = 0; round < 3 && out.length < n; round++) for (const p of order) {
    if (out.length >= n) break;
    const own = laws.filter(l => !ids.has(l.id) && writtenBy(l, p));
    const l = best(own.filter(first)) ?? best(own.filter(mine));
    if (l) { out.push(l); ids.add(l.id); seen[outcomeOf(l)]++; }
  }
  return out;
}
