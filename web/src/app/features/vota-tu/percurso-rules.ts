/*
 * «O teu percurso», the new rules as pure functions (Máscaras Fora plan §9): the nine duels of act 2, the result with its two
 * truths (§9.4), «Frente a frente» and the save that lets a journey resume (§9.8). No DOM, no clock of its own: the caller passes
 * `now`. Imports types only (tools/test/lib/ts.mjs); tools/test/vota-tu-percurso-rules.test.mjs pins each rule.
 */
import type { Law } from './vota-tu-data';
import type { Candidatura } from './candidaturas';
import type { Score } from './vota-tu-types';

/** How many duels act 2 deals, and the gap in points (on the map) under which two candidacies are «too close to call». */
export const N_BILL_DUELS = 9, CLOSE_POINTS = 5, N_FRENTE = 4;

/** mulberry32: a small seeded generator, so a journey can be replayed and tested. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(xs: readonly T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Who meets whom: the codes in a seeded ring, each facing the next one, so every code is in exactly two pairings against two different codes (nine candidacies, nine pairings). */
export function ringPairs(codes: readonly string[], seed: number): [string, string][] {
  const r = rng(seed), ring = shuffle(codes, r), n = ring.length;
  if (n < 2) return [];
  const out: [string, string][] = n === 2 ? [[ring[0], ring[1]]] : ring.map((c, i) => [c, ring[(i + 1) % n]] as [string, string]);
  return shuffle(out, r);
}

/** One duel of act 2: two bills of two different candidacies; `other` = at least one is from outside the reader's themes («Outro tema»). */
export interface BillDuel { a: Law; b: Law; ca: string; cb: string; other: boolean }

const newest = (x: Law, y: Law): number => y.date.localeCompare(x.date) || y.id.localeCompare(x.id);

/**
 * The nine duels of act 2. Nine candidacies, nine duels, each candidacy in exactly two against two different opponents. Each side is
 * a bill its candidacy wrote (`owner` says whose a law is, or null), never used twice, at most one that became law per candidacy;
 * the same sub-theme when it can be, then the reader's themes (`first` before `mine`), then any theme (`other`). A candidacy with no
 * bill at all sits out: its duels are dropped and it «não perde por isso». Which side is on the left is a coin toss.
 */
export function billDuels(cands: readonly string[], laws: readonly Law[], owner: (l: Law) => string | null, first: (l: Law) => boolean, mine: (l: Law) => boolean, seed: number, n = N_BILL_DUELS): BillDuel[] {
  const r = rng(seed ^ 0x9E3779B9), used = new Set<string>(), becameLaw = new Set<string>();
  const rank = (l: Law): number => first(l) ? 0 : mine(l) ? 1 : 2;
  const pool = new Map<string, Law[]>(cands.map(c => [c, laws.filter(l => owner(l) === c).sort((x, y) => rank(x) - rank(y) || newest(x, y))]));
  const take = (c: string, like?: Law): Law | null => {
    const free = (pool.get(c) ?? []).filter(l => !used.has(l.id) && !(l.end === 'publicada' && becameLaw.has(c)));
    if (!free.length) return null;
    const best = Math.min(...free.map(rank));
    const level = free.filter(l => rank(l) === best);
    return (like && level.find(l => l.theme === like.theme)) || level[0];
  };
  const out: BillDuel[] = [];
  for (const [x, y] of ringPairs(cands, seed)) {
    if (out.length >= n) break;
    const a = take(x), b = a ? take(y, a) : take(y);
    if (!a || !b) continue;
    for (const [l, c] of [[a, x], [b, y]] as [Law, string][]) { used.add(l.id); if (l.end === 'publicada') becameLaw.add(c); }
    const flip = r() < 0.5;
    out.push({ a: flip ? b : a, b: flip ? a : b, ca: flip ? y : x, cb: flip ? x : y, other: rank(a) === 2 || rank(b) === 2 });
  }
  return out;
}

/** What a duel's answer says about the bills: the chosen one is «queria» (it gives 1 of 1 to its author), the other «não queria»; «nenhuma» says nothing. */
export function verdictsOf(d: Pick<BillDuel, 'a' | 'b'>, pick: 'a' | 'b' | 'none'): Record<string, 'y' | 'n'> {
  return pick === 'none' ? {} : { [pick === 'a' ? d.a.id : d.b.id]: 'y', [pick === 'a' ? d.b.id : d.a.id]: 'n' };
}

/* ---------- The result: two truths (plan §9.4) ---------- */

export type Verdict =
  /** The closest on the map overall is also one of those who stayed. */
  | { kind: 'agree'; code: string }
  /** The closest on the map overall is out because of the reader's own lines: both are told. */
  | { kind: 'differ'; code: string; overall: string }
  /** The first two of those who stayed are within CLOSE_POINTS: an honest tie, never a forced winner. */
  | { kind: 'tie'; code: string; other: string; overall: string | null }
  /** Nobody can be measured. */
  | { kind: 'none' };

const key = (sc: Score | undefined): number => !sc || sc.pct === null ? -1 : (sc.s + 1) / (sc.m + 2);

/**
 * The result among those who stayed (always one of them), and what the map says without the lines. `sc` is by candidacy code.
 * A candidacy that is not measured never wins; two within CLOSE_POINTS of each other are a tie.
 */
export function verdictOf(stay: readonly string[], sc: Record<string, Score>, codes: readonly string[]): Verdict {
  const best = (xs: readonly string[]): string[] => [...xs].filter(c => sc[c]?.pct !== null && sc[c]?.pct !== undefined).sort((a, b) => key(sc[b]) - key(sc[a]) || xs.indexOf(a) - xs.indexOf(b));
  const inStay = best(stay), overall = best(codes);
  if (!inStay.length) return { kind: 'none' };
  const win = inStay[0], second = inStay[1];
  const gap = second ? (sc[win].pct ?? 0) - (sc[second].pct ?? 0) : null;
  if (second && gap !== null && gap < CLOSE_POINTS) return { kind: 'tie', code: win, other: second, overall: overall[0] && overall[0] !== win && overall[0] !== second ? overall[0] : null };
  return overall[0] && overall[0] !== win ? { kind: 'differ', code: win, overall: overall[0] } : { kind: 'agree', code: win };
}

/* ---------- Frente a frente (plan §9.3) ---------- */

/** True when the first two on the map are within CLOSE_POINTS: only then does «Frente a frente» appear. */
export function isCloseTwo(sc: Record<string, Score>, codes: readonly string[]): [string, string] | null {
  const r = codes.filter(c => sc[c]?.pct !== null && sc[c]?.pct !== undefined).sort((a, b) => key(sc[b]) - key(sc[a]));
  return r.length >= 2 && (sc[r[0]].pct ?? 0) - (sc[r[1]].pct ?? 0) <= CLOSE_POINTS ? [r[0], r[1]] : null;
}

/** Up to n laws that split exactly these two (both have a position and the positions differ), unseen first, newest first. Ordinary vote cards. */
export function frenteLaws(laws: readonly Law[], groupsOf: (code: string) => string[], a: string, b: string, used: ReadonlySet<string>, n = N_FRENTE): Law[] {
  const pos = (l: Law, code: string): string | null => { const ps = new Set(groupsOf(code).map(g => l.pos[g]).filter((v): v is NonNullable<typeof v> => v === 'F' || v === 'A' || v === 'C')); return ps.size === 1 ? [...ps][0] : null; };
  return laws.filter(l => !used.has(l.id) && pos(l, a) !== null && pos(l, b) !== null && pos(l, a) !== pos(l, b)).sort(newest).slice(0, n);
}

/* ---------- Save and resume (plan §9.8) ---------- */

export const SAVE_KEY = 'relator.votaTu.percurso', SAVE_VERSION = 3, SAVE_DAYS = 30;
export interface SaveFile<T> { v: number; at: number; P: T }

export const makeSave = <T>(P: T, now: number): string => JSON.stringify({ v: SAVE_VERSION, at: now, P } satisfies SaveFile<T>);

/**
 * A saved journey, or null: other version, older than 30 days, unreadable, or naming a law that is no longer in the pool, are dropped
 * silently (`ids` lists every law id the state holds, `known` says if the pool still has one).
 */
export function readSave<T>(raw: string | null, now: number, ids: (P: T) => string[], known: (id: string) => boolean): T | null {
  if (!raw) return null;
  try {
    const f = JSON.parse(raw) as Partial<SaveFile<T>>;
    if (!f || f.v !== SAVE_VERSION || typeof f.at !== 'number' || !f.P || typeof f.P !== 'object') return null;
    if (now - f.at > SAVE_DAYS * 86_400_000 || f.at > now + 86_400_000) return null;
    return ids(f.P).every(known) ? f.P : null;
  } catch { return null; }
}

/** Convenience for callers: the candidacy codes with their groups, as the files list them. */
export const codesOf = (cs: readonly Candidatura[]): string[] => cs.map(c => c.code);

/* ---------- «O que prometeu» (plan §9.6) ---------- */

/** One sentence of a candidacy's 2025 programme, word for word, with its page. `theme` is the programme's own key (saude, habitacao…). */
export interface Promise2025 { id: string; party: string; theme: string; text: string; page: number; cont?: 1 }

/** The programme's `infraestruturas` is the site's sub-theme `habitacao` («Infraestruturas e habitação»); every other key is the same. */
export const subOfPledge = (theme: string): string => theme === 'infraestruturas' ? 'habitacao' : theme;

/**
 * Up to n sentences of the programme `code` in the reader's themes: whole sentences of 8 to 35 words (never one that starts mid-list),
 * one per sub-theme before a second from the same one, the reader's first theme first, then in file order. `inPicks(sub)` says if a sub-theme is in
 * the reader's themes and `rank(sub)` how early (0 = the main theme). Null programme (no national programme): an empty list.
 */
export function promisesOf(pledges: readonly Promise2025[], code: string | null, inPicks: (sub: string) => boolean, rank: (sub: string) => number, n = 3): Promise2025[] {
  if (!code) return [];
  const words = (p: Promise2025): number => p.text.trim().split(/\s+/).length;
  const ok = pledges.filter(p => p.party === code && !p.cont && inPicks(subOfPledge(p.theme)) && words(p) >= 8 && words(p) <= 35);
  const subs = [...new Set(ok.map(p => subOfPledge(p.theme)))].sort((a, b) => rank(a) - rank(b));
  const out: Promise2025[] = [];
  for (let round = 0; out.length < n && round < n; round++) for (const s of subs) {
    if (out.length >= n) break;
    const x = ok.filter(p => subOfPledge(p.theme) === s)[round];
    if (x) out.push(x);
  }
  return out;
}
