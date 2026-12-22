/*
 * «O teu percurso» on points (docs/ToDo/plano-percurso-pontos.md): every answer gives or takes points from every candidacy in play,
 * and the journey is the running sum. One table for the whole game:
 *   a law the reader WANTED / did NOT want:  the candidacy that proposed it +W_AUTHOR (1.25) / −W_AUTHOR; each other one +1 if it voted the reader's way,
 *   −1 if it voted the other way, 0 if it abstained; nothing when it has no clear position (absent, or its groups split).
 *   a programme quote: the one the reader would sign first (★) +1, the one never (✕) −1, the others 0.
 * Pure: no DOM, types only (tools/test/lib/ts.mjs); tools/test/vota-tu-pontos.test.mjs pins it.
 */
import type { Law } from './vota-tu-data';

/**
 * The weights: proposing a law weighs two votes (2026-11-24, docs/ToDo/plano-pontos-2.md: at ×3 the parties that propose most won for
 * readers who are not their voters, in a simulation on the real votes and in a Percurso panel run); a programme quote (★/✕) 1 since 2026-12-04 (owner: «they always promise too much»; at 3, the 8 act-1 rounds outweighed all 16 laws).
 */
/**
 * Percurso 12 (panel r5, 18-12-2026): writing a law weighs one vote, like voting for it. At 1.25 the screen rounded it to «+1» or «+3» and
 * the rules said 2 or 3; one bill swung a small party more than a big one's many votes. One law, one point for each side that backed it.
 */
export const W_AUTHOR = 1, W_VOTE = 1, W_QUOTE = 1, W_LINE = 2;
/**
 * Percurso 13 (panel r7–r9, every tester: a one-deputy party with no programme won for opposite moods): JPP votes for 86% of contested
 * laws and against 4%, PAN 83% and 7%, the PSD 18% and 67%. A plain ±1 then scored «how often you said yes», not agreement: a reader
 * saying yes to 70% of random laws got JPP or PAN half the time (a simulation on the real votes, 18-12-2026). A vote is now read
 * against half the party's own habit (lean: its mean position, F = 1, C = −1, over the contested laws): a «for» from a party that
 * votes for nearly everything gives less, an «against» from it costs more, and the other way round for a party that nearly always
 * votes no. Abstention stays 0, the author keeps its full point. Clone recovery 73% → 71%, the best a random or yes-leaning reader can
 * hand any party 32% → 16%.
 */
export const HABIT = 0.5;
/** How many of a finalist's proposals the dossier lists (its own, in the reader's themes, not seen yet). */
export const N_DOSSIER = 5;

export type Proof = 'diz' | 'faz' | 'vota' | 'linha';
/** One candidacy's points, by proof and in all. `n` = answers that measured it; with none it has no score (`pts` null), never 0. */
export interface Pts { diz: number; faz: number; vota: number; linha: number; pts: number | null; n: number }
/** What one answer did to each candidacy: points (0 included), or null where it was not measured. */
export type Moves = Record<string, number | null>;
/** Why a candidacy moved on a law: it wrote it, or how it voted. */
export type Why = 'autor' | 'F' | 'A' | 'C';

/**
 * One law the reader answered. `want`: true = queria (a card «a favor»), false = não queria («contra»). `authorOf(u)`: the candidacy
 * wrote the law (the Government's bills count for the candidacy that forms it). `posOf(u)`: its one position, or null. `w`: ×2 on an
 * «importa-me muito» card, the author's points included.
 */
export function lawMoves(want: boolean, units: readonly string[], authorOf: (u: string) => boolean, posOf: (u: string) => 'F' | 'A' | 'C' | null, w = 1, lean: (u: string) => number = () => 0): Moves {
  const sign = want ? 1 : -1;
  return Object.fromEntries(units.map(u => {
    if (authorOf(u)) return [u, sign * W_AUTHOR * w];
    const p = posOf(u);
    return [u, p === null ? null : p === 'A' ? 0 : ((p === 'F' ? 1 : -1) - HABIT * lean(u)) * sign * W_VOTE * w];
  }));
}
/** Why each candidacy moved on that law (for the line under the answer). */
export function lawWhy(units: readonly string[], authorOf: (u: string) => boolean, posOf: (u: string) => 'F' | 'A' | 'C' | null): Record<string, Why | null> {
  return Object.fromEntries(units.map(u => [u, authorOf(u) ? 'autor' : posOf(u)]));
}

/** A red line: −2 × the share of the candidacy that voted the other way (`crossed(u)`: 0, ½ or 1). Whoever did not cross is not measured by it: a line costs, it never gives and it never cuts. */
export function lineMoves(crossed: (u: string) => number, units: readonly string[]): Moves {
  return Object.fromEntries(units.map(u => { const x = crossed(u); return [u, x > 0 ? -W_LINE * x : null]; }));
}

/**
 * A programme topic: every ★ +1, every ✕ −1 (any number of each, 2026-12-04: the sentences are not a vote, several can be good), the
 * others 0; a candidacy with no quote on it is not measured. Nothing at all when nothing is marked. A single id (an older saved journey,
 * Frente a frente's one pick) reads as a list of one.
 */
export function quoteMoves(quoteOf: (u: string) => string | null, pick: { star?: string | string[]; veto?: string | string[] } | undefined, units: readonly string[]): Moves {
  const ids = (x: string | string[] | undefined): string[] => x === undefined ? [] : Array.isArray(x) ? x : [x];
  const star = ids(pick?.star), veto = ids(pick?.veto);
  if (!star.length && !veto.length) return {};
  return Object.fromEntries(units.map(u => { const q = quoteOf(u); return [u, q === null ? null : star.includes(q) ? W_QUOTE : veto.includes(q) ? -W_QUOTE : 0]; }));
}

/** The running sum: each answer's moves in its proof. A candidacy no answer measured has `pts` null. */
export function ledger(entries: readonly { proof: Proof; moves: Moves }[], units: readonly string[]): Record<string, Pts> {
  const r: Record<string, Pts> = Object.fromEntries(units.map(u => [u, { diz: 0, faz: 0, vota: 0, linha: 0, pts: null, n: 0 }]));
  for (const e of entries) for (const u of units) {
    const d = e.moves[u];
    if (d === null || d === undefined) continue;
    r[u][e.proof] += d; r[u].n++;
  }
  for (const u of units) if (r[u].n) r[u].pts = r[u].diz + r[u].faz + r[u].vota + r[u].linha;
  return r;
}

/** The one ranking: points, then (equal points) the one measured on more answers. Not measured = last. */
export const keyOf = (x: { pts: number | null; n: number } | undefined): number => !x || x.pts === null ? -Infinity : x.pts * 1e6 + Math.min(x.n, 999_999);

/** A signed number as the game prints it: «+3», «−1» (a real minus), «0». */
export { signed } from '../../core/format';

/** The moves of one answer grouped by value, biggest first, for a one-line summary: [{ d: 3, us: [x] }, { d: 1, us: [y, z] }…]. */
export function groupMoves(moves: Moves, order: readonly string[]): { d: number; us: string[] }[] {
  // By direction (HABIT makes the points uneven: +0.59 and +1.25 are both «gained»), shown as the group's mean, rounded.
  const by = new Map<number, string[]>();
  for (const u of order) { const d = moves[u]; if (d === null || d === undefined) continue; const k = Math.sign(d); if (!by.has(k)) by.set(k, []); by.get(k)!.push(u); }
  return [...by].map(([k, us]) => ({ d: k === 0 ? 0 : k * Math.max(1, Math.round(Math.abs(us.reduce((t, u) => t + (moves[u] ?? 0), 0) / us.length))), us })).sort((a, b) => b.d - a.d);
}

/**
 * What being the government cost a candidacy in this journey (the 2026-11-20 panel: the governing candidacy came last for nearly every
 * reader). Over the laws the reader WANTED that it did not write: how many it voted against, and the points that took. Opposition bills are
 * most of the pool, so the party that governs loses here by construction; the result says so instead of leaving it a mystery.
 */
export function govAgainst(answers: readonly { want: boolean; w: number; author: boolean; pos: 'F' | 'A' | 'C' | null }[]): { n: number; pts: number } {
  const xs = answers.filter(a => a.want && !a.author && a.pos === 'C');
  return { n: xs.length, pts: xs.reduce((s, a) => s + W_VOTE * a.w, 0) };
}

/** The candidacies that wrote a law: every author's candidacy, the Government's bills for the candidacy that forms it. */
export function authorUnits(l: Law, unitOf: (group: string) => string, gov: string | null): string[] {
  return [...new Set(l.auth.split(', ').flatMap(a => a === 'Governo' ? (gov ? [gov] : []) : [unitOf(a)]))];
}

/*
 * Percurso 11, the ledger with the price of silence (owner 17-12-2026). The points stay plain sums, so every figure on screen adds up
 * (panel round 2: a per-measure rescaling gave +1 cards that moved a total by 0 and made the order change after the cut; and in the
 * simulated readers it recovered the clone no more often than the plain sum, tools/test/vota-tu-percurso-accuracy.test.mjs G1).
 * Silence is punished: a party that has proposed nothing and written nothing in one of the reader's themes loses `W_SILENCE_FIRST` points
 * (the reader's 1st theme) or `W_SILENCE_OTHER` (the others); and it cannot be named the winner when it is silent on the 1st theme.
 */
/** Percurso 12 (panel r5): silence is a gap in the data, not a position. It costs nothing and takes no one out; the result still says who was silent. */
export const W_SILENCE_FIRST = 0, W_SILENCE_OTHER = 0;
/** The points a party loses for being silent on the reader's themes: `silent[k]` = silent on the reader's k-th theme (0 = the first, which weighs most). */
export const silencePenalty = (silent: readonly boolean[]): number => silent.reduce((s, x, k) => s + (x ? (k === 0 ? W_SILENCE_FIRST : W_SILENCE_OTHER) : 0), 0);
/** The plain ledger with each silent party's penalty taken off its total (and shown on its own). A party no answer measured stays unmeasured. */
export function ledgerFair(entries: readonly { proof: Proof; moves: Moves }[], units: readonly string[], silence: Readonly<Record<string, number>> = {}): Record<string, Pts> {
  const raw = ledger(entries, units);
  return Object.fromEntries(units.map(u => { const x = raw[u], pen = silence[u] ?? 0; return [u, x.pts === null ? x : { ...x, pts: x.pts - pen }]; }));
}
