/*
 * «Questionário · 10 perguntas» (docs/ToDo/plano-mini-percurso-perguntas.md §9-10): the pure rules. Which written questions can be asked for the
 * reader's life cards and parties, and which one comes next. No DOM and no points table of its own: the caller hands in `movesOf(law)`
 * (percurso-pontos.ts: proposed ±2, voted ±1, abstained 0, null = not measured), so this file stays pure (tools/test/lib/ts.mjs) and the
 * game and its tests read the same numbers. tools/test/vota-tu-mini.test.mjs pins it.
 */
import type { Law } from './vota-tu-data';

/** One question as `tools/perguntas/queue.cjs publish` writes it (web/public/ia/perguntas.json). */
export interface MiniItem {
  tipo: 'lei' | 'recomendacao';
  q: string;
  situacao: string | null;
  palavras: { palavra: string; texto: string }[];
  /** 1 = a small group, 2 = a large group, 3 = almost everyone. Orders the questions; never changes a point. */
  alcance: 1 | 2 | 3;
  /** What is asked: the game asks one question per group. */
  grupo: string;
  /** Sub-topic: never two of the same in a row. */
  tema: string;
  /** The life cards it counts for (vida.ts ids). */
  cards: string[];
  wave: 1 | 2;
  /** The card text of a resolution that has no package of its own. */
  cartao?: string;
}
export interface MiniFile { generatedAt: string; brief: string; items: Record<string, MiniItem> }

/** What one answered question does to each candidacy when the reader says «Sim» (`want`); null = not measured. */
export type Moves = Record<string, number | null>;

/** A question that can be asked: its item, its law, and its moves for «Sim». */
export interface Cand { iniId: string; item: MiniItem; law: Law; moves: Moves }
/** One answer given: the question and whether the reader said Sim (true) or Não (false). «Não sei» is not an answer here. */
export interface Given { cand: Cand; want: boolean }

/** A question splits when, among the candidacies in play, the best and the worst differ by at least this much. */
export const MIN_SPLIT = 2;
/** Questions in a game. */
export const N_QUESTIONS = 10;
/** At most this many questions of `alcance` 1 (a small group) in one game. */
export const MAX_SMALL = 2;
/** Fewer distinct questions than this and the start screen says the card is thin. */
export const THIN = 10;
/**
 * What proposing is worth here: wrote it = voted for it (+1) and wrote it (+1). This game counted it twice first (playtest 2026-11-23:
 * at three times a vote, whoever proposed most won); since 2026-11-24 every game and the Percurso do the same (percurso-pontos W_AUTHOR).
 */
export const MINI_AUTHOR = 1.25;
/** At most this many questions of one game from the same proposer (a soft rule: dropped when nothing else is left). */
export const MAX_PER_AUTHOR = 2;

/** At most this many recommendations («Recomendação ao Governo», not a law) in one game: at least 7 of 10 are laws. Soft, like the others. */
export const MAX_REC = 3;
/** Words too common to say two questions are about the same thing. */
const COMMON = new Set(['estrangeiros', 'trabalhadores', 'familias', 'famílias', 'portugal', 'portugueses', 'pessoas', 'devem', 'durante', 'quando', 'sobre', 'também', 'através', 'obrigatória', 'obrigatório', 'público', 'pública', 'públicos', 'públicas', 'nacional', 'estado']);
/** The subject words of a question (7 letters or more, not common): two questions that share one are about the same thing. */
export const keywords = (q: string): Set<string> => new Set(q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 7 && !COMMON.has(w)));

/** The points table of the other games, the proposer at ±MINI_AUTHOR (a no-op since they count it twice too; kept so a ±3 table can never leak in). */
export function miniMoves(m: Moves): Moves {
  return Object.fromEntries(Object.entries(m).map(([u, v]) => [u, v === 3 ? MINI_AUTHOR : v === -3 ? -MINI_AUTHOR : v]));
}
/** The units in play that proposed the question (their move for «Sim» is the proposer's). */
export const authorsOf = (c: Cand, units: readonly string[]): string[] => units.filter(u => c.moves[u] === MINI_AUTHOR);

/** The spread of a question among the units in play: best minus worst of the measured ones; 0 with fewer than two measured. */
export function spread(moves: Moves, units: readonly string[]): number {
  const v = units.map(u => moves[u]).filter((x): x is number => x !== null && x !== undefined);
  return v.length < 2 ? 0 : Math.max(...v) - Math.min(...v);
}

/**
 * Every question the reader could be asked: its life cards meet the chosen ones, its law is known, and it splits at least one pair of the
 * units in play. `lawOf` finds the law (or resolution) by initiative id; `movesOf` is the points table for «Sim».
 */
export function candidates(items: Record<string, MiniItem>, cards: readonly string[], units: readonly string[], lawOf: (iniId: string) => Law | undefined, movesOf: (law: Law) => Moves): Cand[] {
  const out: Cand[] = [];
  for (const [iniId, item] of Object.entries(items)) {
    if (!item.cards.some(c => cards.includes(c))) continue;
    const law = lawOf(iniId);
    if (!law) continue;
    const moves = movesOf(law);
    if (spread(moves, units) >= MIN_SPLIT) out.push({ iniId, item, law, moves });
  }
  return out;
}

/** How many different questions (one per group) the game could ask: what the start screen prints. */
export const countGroups = (pool: readonly Cand[]): number => new Set(pool.map(c => c.item.grupo)).size;

/** The running sum of the answers, by unit (only measured moves count; the sign flips on «Não»). */
export function runningSum(given: readonly Given[], units: readonly string[]): Record<string, number> {
  const sum: Record<string, number> = Object.fromEntries(units.map(u => [u, 0]));
  for (const g of given) for (const u of units) { const m = g.cand.moves[u]; if (m !== null && m !== undefined) sum[u] += g.want ? m : -m; }
  return sum;
}

/** The two units in front after the answers so far (ties broken by the order of `units`); empty before two answers. */
export function leadersOf(given: readonly Given[], units: readonly string[]): [string, string] | null {
  if (given.length < 2) return null;
  const s = runningSum(given, units), ord = [...units].sort((a, b) => s[b] - s[a] || units.indexOf(a) - units.indexOf(b));
  return ord.length >= 2 ? [ord[0], ord[1]] : null;
}

/** A question's weight: how much it splits the field, and ×3 how much it splits the two in front (once two answers are in). */
export function weight(c: Cand, units: readonly string[], lead: [string, string] | null): number {
  const base = spread(c.moves, units);
  if (!lead) return base;
  const a = c.moves[lead[0]], b = c.moves[lead[1]];
  return base + (a === null || a === undefined || b === null || b === undefined ? 0 : Math.abs(a - b) * 3);
}

/**
 * The deck balance (29-12-2026, docs/ToDo/plano-vota-tu-menos-e-melhor.md): the questions are mostly opposition bills (PSD voted for 13 %
 * of them, JPP 97 %), so a plain count rewarded whoever votes «a favor» most when the reader says Sim a lot, and the government side when
 * the reader says Não. Each new question is drawn only from the better-balanced half of what is left: the half that keeps every party's
 * «for» and «against» votes in the questions asked so far closest to even. On the real votes this cuts the «Não» reader's AD-first rate
 * from 49 % to about 24 % with nothing hidden: the score stays a plain «como tu − ao contrário». tools/test/vota-tu-mini.test.mjs.
 */
const dirOf = (m: number | null | undefined): number => m === null || m === undefined || m === 0 ? 0 : m > 0 ? 1 : -1;
export function balanceCost(c: Cand, asked: readonly Cand[], units: readonly string[]): number {
  let cost = 0;
  for (const u of units) { const b = asked.reduce((t, a) => t + dirOf(a.moves[u]), 0) + dirOf(c.moves[u]); cost += b * b; }
  return cost;
}
export function balancedHalf(ok: readonly Cand[], asked: readonly Cand[], units: readonly string[]): Cand[] {
  if (ok.length < 2) return [...ok];
  const costs = ok.map(c => balanceCost(c, asked, units)), sorted = [...costs].sort((a, b) => a - b), median = sorted[Math.floor((sorted.length - 1) / 2)];
  return ok.filter((_, i) => costs[i] <= median);
}

/**
 * The next question: the heaviest one that is not a repeat, from the better-balanced half (balancedHalf). One per group; never two of the same `tema` in a row (unless nothing else is
 * left); at most MAX_SMALL of `alcance` 1; the first one is of `alcance` 3 when there is one. Ties are drawn with `rnd` (0 ≤ x < 1).
 */
export function pickNext(pool: readonly Cand[], asked: readonly Cand[], given: readonly Given[], units: readonly string[], rnd: () => number, seen: ReadonlySet<string> = new Set()): Cand | null {
  const groups = new Set(asked.map(c => c.item.grupo)), ids = new Set(asked.map(c => c.iniId));
  const small = asked.filter(c => c.item.alcance === 1).length, lastTema = asked.length ? asked[asked.length - 1].item.tema : null;
  let ok = pool.filter(c => !ids.has(c.iniId) && !groups.has(c.item.grupo) && !(c.item.alcance === 1 && small >= MAX_SMALL));
  if (!asked.length && ok.some(c => c.item.alcance === 3)) ok = ok.filter(c => c.item.alcance === 3);
  // Soft rules, in this order, each dropped when it would leave nothing: not the same tema twice in a row; no more than MAX_PER_AUTHOR
  // questions from one proposer; a tema not yet asked in this game.
  const byAuthor = new Map<string, number>(), temas = new Set(asked.map(c => c.item.tema));
  for (const c of asked) for (const u of authorsOf(c, units)) byAuthor.set(u, (byAuthor.get(u) ?? 0) + 1);
  const recs = asked.filter(c => c.item.tipo === 'recomendacao').length, keys = asked.map(c => keywords(c.item.q));
  const soft: ((c: Cand) => boolean)[] = [
    c => c.item.tipo !== 'recomendacao' || recs < MAX_REC,
    // A law shown in an earlier game in this browser (S.SEEN) only when no unseen one fits (owner 16-12-2026: «Jogar com leis novas»).
    c => !seen.has(c.law.id),
    c => !keys.some(k => { for (const w of keywords(c.item.q)) if (k.has(w)) return true; return false; }),
    c => c.item.tema !== lastTema,
    c => authorsOf(c, units).every(u => (byAuthor.get(u) ?? 0) < MAX_PER_AUTHOR),
    c => !temas.has(c.item.tema)
  ];
  for (const f of soft) { const r = ok.filter(f); if (r.length) ok = r; }
  if (!ok.length) return null;
  ok = balancedHalf(ok, asked, units);
  const lead = leadersOf(given, units);
  let best: Cand[] = [], top = -Infinity;
  for (const c of ok) { const w = weight(c, units, lead); if (w > top) { top = w; best = [c]; } else if (w === top) best.push(c); }
  return best[Math.min(best.length - 1, Math.floor(rnd() * best.length))];
}

/** A small seeded generator (mulberry32), so a game's ties are drawn the same way in a test. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
