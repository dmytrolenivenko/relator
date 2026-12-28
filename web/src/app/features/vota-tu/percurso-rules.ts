/*
 * «O teu percurso», the new rules as pure functions (Máscaras Fora plan §9, plano-percurso-9): the bills of act 3, the field, the result with its two
 * truths (§9.4), «Frente a frente» and the save that lets a journey resume (§9.8). No DOM, no clock of its own: the caller passes
 * `now`. Imports types only (tools/test/lib/ts.mjs); tools/test/vota-tu-percurso-rules.test.mjs pins each rule.
 */
import type { Law } from './vota-tu-data';
import { titleWords } from './familias';
import type { Candidatura } from './candidaturas';
/** What the rules rank: a candidacy's points and how many answers measured it (percurso-pontos.ts `Pts`); `pts` null = not measured. */
export interface Scored { pts: number | null; n: number }

/**
 * Two candidacies within CLOSE_POINTS points are «too close to call» (one quote, or one proposal and a vote). «Frente a frente» deals N_FRENTE vote cards, then
 * up to N_TIEBREAK more while the two are still that close; and N_FRENTE_BILLS bills of each.
 */
/** The result is «dois perto de ti» (not one winner) when the first leads the second by CLOSE_POINTS or less, or by less than CLOSE_SHARE of its own points (panel 17-12: +17 against +13 headlined one party). */
export const CLOSE_SHARE = 0.25;
/** Percurso 12 (panel r5: «Dividida» at +3 against 0 read as dodging): two points or less is a tie (one answer each way). */
// Extra cards 2 → 0 (final round, Magdalena and Mika: «muito perto» is enough; the result already shows the two).
export const CLOSE_POINTS = 2, N_FRENTE = 3, N_TIEBREAK = 0, N_FRENTE_BILLS = 2, N_FRENTE_DIZ = 2; // debate sentence rounds 3 → 2 (length; simulation: no change, p 1.0); vote cards stay 3 (simulation 28-12-2026: 2 cards lost 1% of clones, p < 0.001; it is the act that decides)
/**
 * The proposer cap (2026-11-24, docs/ToDo/plano-pontos-2.md; the Questionário's «at most 2 per proposer» brought here): the panel's
 * Percurso dealt one finalist 11–12 of its own bills against 4–7 for the others, and every «queria» on them paid the proposer. So Frente
 * a frente's vote cards hold at most MAX_OWN_FINAL bills of each finalist, never one more than the other has had; and every finalist's
 * dossier lists the same number of proposals (the one with fewest, at least MIN_DOSSIER).
 */
export const MAX_OWN_FINAL = 2, MIN_DOSSIER = 2;

/**
 * The candidates a capped deal may take next, in the same order: a law written by one of `ps` is allowed only while that one has
 * fewer than `max` of its own among `dealt` and no more than any other of `ps`. Soft, like the Questionário's rules: when the cap
 * would leave nothing, every candidate stays.
 */
export function capOwn<T>(cands: readonly T[], dealt: readonly T[], ps: readonly string[], authorsOf: (x: T) => readonly string[], max = MAX_OWN_FINAL): T[] {
  const own = Object.fromEntries(ps.map(p => [p, dealt.filter(x => authorsOf(x).includes(p)).length]));
  const low = Math.min(...ps.map(p => own[p]));
  const ok = cands.filter(x => authorsOf(x).filter(p => ps.includes(p)).every(p => own[p] < max && own[p] <= low));
  return ok.length ? ok : [...cands];
}

/** Every finalist's dossier cut to the same length: the shortest list, but never under `min` (a finalist with fewer keeps all it has). Order kept. */
export function evenLists<T>(by: Record<string, readonly T[]>, min = MIN_DOSSIER): Record<string, T[]> {
  const ns = Object.values(by).map(xs => xs.length), n = ns.length ? Math.max(min, Math.min(...ns)) : 0;
  return Object.fromEntries(Object.entries(by).map(([k, xs]) => [k, xs.slice(0, n)]));
}
/** The fewest and most candidacies the reader can choose to play with (all of them is the other choice), and the most bills act 3 deals. */
export const MIN_FIELD = 3, MAX_FIELD = 5;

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

/** How many of its own bills each candidacy shows in act 3: more when fewer play, so every one is measured on more than one bill (3 → 3, 4–5 → 2, more → 1). */
export const billsPerCand = (n: number): number => n <= 3 ? 3 : n <= 5 ? 2 : 1;
/** How many go to the dossier after the red lines: five, or one fewer than are playing when fewer play (so the lines always take someone out, and never most of the field). */
// Panel r7 (all four): five of nine let in parties at zero or below and hid who was left out; three is a real final.
export const finalistsFor = (n: number): number => Math.max(1, Math.min(3, n - 1));

/**
 * After the red lines, the `n` that go on: the most points (`key`, the red lines already in it at −3 each), then the order given. Nobody leaves
 * by a line, only by points (2026-11-23: a crossed line used to cut first, so the field depended on the card draw).
 */
export function finalistsByPoints(alive: readonly string[], key: (u: string) => number, n: number): string[] {
  return alive.map((u, i) => ({ u, i, k: key(u) })).sort((a, b) => (b.k === a.k ? 0 : b.k > a.k ? 1 : -1) || a.i - b.i).slice(0, n).map(r => r.u);
}

/** One bill of act 3 and the candidacy that wrote it (the Government's bills belong to the candidacy that forms it). */
export interface Bill { law: Law; c: string }

const newest = (x: Law, y: Law): number => y.date.localeCompare(x.date) || y.id.localeCompare(x.id);

/**
 * Act 3 «O que queres»: `per` bills of each candidacy, one at a time, the author hidden. Each is a bill its candidacy wrote (`owner` says
 * whose a law is, or null), never twice, at most one that became law per candidacy (so the stamps vary); the reader's first theme
 * (`first`) before the other picked ones (`mine`) before any theme, newest first, and a theme not yet shown for that candidacy before a
 * repeat. Dealt in rounds (every candidacy once, then again), each round in a seeded order. A candidacy with no bill simply has fewer.
 */
export function billsFor(cands: readonly string[], laws: readonly Law[], owner: (l: Law) => string | null, first: (l: Law) => boolean, mine: (l: Law) => boolean, seed: number, per = billsPerCand(cands.length)): Bill[] {
  // Panel r7 (Mika: eight bills of housing when she picked three themes): the first theme counts double, never all; every theme of the reader shares the deal.
  const r = rng(seed ^ 0x9E3779B9), rank = (l: Law): number => first(l) || mine(l) ? 0 : 1;
  const pool = new Map<string, Law[]>(cands.map(c => [c, laws.filter(l => owner(l) === c).sort((x, y) => rank(x) - rank(y) || newest(x, y))]));
  const taken = new Map<string, Law[]>(cands.map(c => [c, []]));
  const out: Bill[] = [];
  for (let round = 0; round < per; round++) {
    for (const c of shuffle(cands, r)) {
      const had = taken.get(c)!, lawDone = had.some(l => l.end === 'publicada');
      const free = (pool.get(c) ?? []).filter(l => !had.includes(l) && !(lawDone && l.end === 'publicada'));
      if (!free.length) continue;
      const load = (l: Law): number => out.filter(b => b.law.theme === l.theme).length / (first(l) ? 2 : 1);
      const best = Math.min(...free.map(rank)), inRank = free.filter(l => rank(l) === best), low = Math.min(...inRank.map(load)), level = inRank.filter(l => load(l) === low);
      // Panel r5 (Magdalena: eight «chumbada» in a row read as a stacked deck): after a law that passed, one that did not, and back, when the level has both.
      const passed = (l: Law): boolean => l.end === 'publicada', last = out[out.length - 1], turn = (l: Law): boolean => !last || passed(l) !== passed(last.law);
      const newTheme = (l: Law): boolean => !had.some(h => h.theme === l.theme);
      const pick = level.find(l => newTheme(l) && turn(l)) ?? level.find(newTheme) ?? level.find(turn) ?? level[0];
      had.push(pick); out.push({ law: pick, c });
    }
  }
  // Panel r15 (Jimmy: 7 of 8 «chumbada», «as if nothing ever works»; the simulation: 11 % of journeys showed none that became law). At least
  // MIN_PASSED that did, when the reader's pool has them: a candidacy's bill is swapped for one of its own that became law, of the same rank or better.
  const passedN = (): number => out.filter(b => b.law.end === 'publicada').length;
  for (let k = out.length - 1; k >= 0 && passedN() < MIN_PASSED; k--) {
    const b = out[k]; if (b.law.end === 'publicada') continue;
    const alt = (pool.get(b.c) ?? []).find(l => l.end === 'publicada' && rank(l) <= rank(b.law) && !out.some(o => o.law === l));
    if (alt) out[k] = { law: alt, c: b.c };
  }
  return out;
}
/** Act 3 shows at least this many bills that became law, when the reader's themes have them (billsFor). */
export const MIN_PASSED = 2;

/* ---------- The result: two truths (plan §9.4) ---------- */

/**
 * Act 4's turn by author (the owner, 2026-11-20): the candidacy with the fewest of its OWN bills shown so far (acts 3 and 4) is dealt next,
 * so every party is judged on as many of its own proposals as the others. Most of the pool is opposition bills, and dealing by date alone
 * left the government with almost none of its own: it only ever lost points for voting no. Ties go round the field, moving one place per
 * card (`k`), so no candidacy is always first. `shown` = the author candidacies of each law shown.
 */
export function authorTurn(units: readonly string[], shown: readonly (readonly string[])[], k: number): string[] {
  const n = units.length, count = (u: string): number => shown.filter(a => a.includes(u)).length;
  return units.map((u, i) => ({ u, c: count(u), o: (i - k % n + n) % n })).sort((a, b) => a.c - b.c || a.o - b.o).map(x => x.u);
}

export type Verdict =
  /** The closest on the map overall is also one of those who stayed. */
  | { kind: 'agree'; code: string }
  /** The closest on the map overall is out because of the reader's own lines: both are told. */
  | { kind: 'differ'; code: string; overall: string }
  /** The first two of those who stayed are within CLOSE_POINTS: an honest tie, never a forced winner. */
  | { kind: 'tie'; code: string; other: string; overall: string | null }
  /** Nobody can be measured. */
  | { kind: 'none' };

/**
 * The one ranking the whole journey uses (map, result, «E se…», Frente a frente): the points the map shows, and on equal points the
 * one measured on more answers. Never a second, hidden formula: what the reader sees first is first. Not measured = last.
 */
export const scoreKey = (sc: Scored | undefined): number => key(sc);
const key = (sc: Scored | undefined): number => !sc || sc.pts === null ? -Infinity : sc.pts * 1e6 + Math.min(sc.n, 999_999);
const has = (sc: Scored | undefined): boolean => !!sc && sc.pts !== null;
/** Sort helper for keys that may be -Infinity (b − a would give NaN for two of them). */
const desc = (a: number, b: number): number => a === b ? 0 : b > a ? 1 : -1;
/** First against second: within CLOSE_POINTS, or within CLOSE_SHARE of the first's points. */
export const isClose = (first: number, second: number): boolean => first - second <= CLOSE_POINTS || (first > 0 && first - second <= CLOSE_SHARE * first);

/**
 * The result among those who stayed (always one of them), and what the map says without the lines. `sc` is by candidacy code.
 * A candidacy that is not measured never wins; two within CLOSE_POINTS of each other are a tie.
 */
export function verdictOf(stay: readonly string[], sc: Record<string, Scored>, codes: readonly string[]): Verdict {
  const best = (xs: readonly string[]): string[] => [...xs].filter(c => has(sc[c])).sort((a, b) => desc(key(sc[a]), key(sc[b])) || xs.indexOf(a) - xs.indexOf(b));
  const inStay = best(stay), overall = best(codes);
  if (!inStay.length) return { kind: 'none' };
  const win = inStay[0], second = inStay[1];
  const gap = second ? (sc[win].pts ?? 0) - (sc[second].pts ?? 0) : null;
  if (second && gap !== null && isClose(sc[win].pts ?? 0, sc[second].pts ?? 0)) return { kind: 'tie', code: win, other: second, overall: overall[0] && overall[0] !== win && overall[0] !== second ? overall[0] : null };
  return overall[0] && overall[0] !== win ? { kind: 'differ', code: win, overall: overall[0] } : { kind: 'agree', code: win };
}

/* ---------- Frente a frente (plan §9.3) ---------- */

/** The first two on the map when they are within CLOSE_POINTS («muito perto»), else null. */
export function isCloseTwo(sc: Record<string, Scored>, codes: readonly string[]): [string, string] | null {
  const r = codes.filter(c => has(sc[c])).sort((a, b) => desc(key(sc[a]), key(sc[b])));
  return r.length >= 2 && (sc[r[0]].pts ?? 0) - (sc[r[1]].pts ?? 0) <= CLOSE_POINTS ? [r[0], r[1]] : null;
}

/**
 * Who the debate is about: the first N_DEBATE of those who stayed, by the map's ranking (unmeasured last, in the given order).
 * Always played when two or more stayed; close or not, it is the last test of the lead (null: only one stayed).
 */
export function duoOf(sc: Record<string, Scored>, codes: readonly string[], n = N_DEBATE): string[] | null {
  const r = [...codes].sort((a, b) => desc(key(sc[a]), key(sc[b])) || codes.indexOf(a) - codes.indexOf(b));
  return r.length >= 2 ? r.slice(0, n) : null;
}
/** How many of those who stayed go to the debate (panel r10: «only the top 2» made it thin; owner 18-12-2026: three). */
export const N_DEBATE = 3;

/** Up to n laws that split exactly these two (both have a position and the positions differ), unseen first, newest first. Ordinary vote cards. */
export function frenteLaws(laws: readonly Law[], groupsOf: (code: string) => string[], a: string, b: string, used: ReadonlySet<string>, n = N_FRENTE): Law[] {
  const pos = (l: Law, code: string): string | null => { const ps = new Set(groupsOf(code).map(g => l.pos[g]).filter((v): v is NonNullable<typeof v> => v === 'F' || v === 'A' || v === 'C')); return ps.size === 1 ? [...ps][0] : null; };
  return laws.filter(l => !used.has(l.id) && pos(l, a) !== null && pos(l, b) !== null && pos(l, a) !== pos(l, b)).sort(newest).slice(0, n);
}

/* ---------- Save and resume (plan §9.8) ---------- */

export const SAVE_KEY = 'relator.votaTu.percurso', SAVE_VERSION = 10, SAVE_DAYS = 30;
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
export interface Promise2025 { id: string; party: string; theme: string; text: string; page: number; cont?: 1; /** Curation layer: 3 = game sentence, 2 = «O que defendem» (docs/frases-curadoria-2026-12-18.md). */ c?: number }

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
  // By the curation: only chosen sentences (a file with no layers: all), the game ones first in each theme, then the file's order.
  const layered = pledges.some(p => p.c);
  const ok = pledges.filter(p => p.party === code && !p.cont && inPicks(subOfPledge(p.theme)) && words(p) >= 8 && words(p) <= 35 && (!layered || (p.c ?? 0) >= 2))
    .map((p, i) => ({ p, i })).sort((a, b) => Number(b.p.c === 3) - Number(a.p.c === 3) || a.i - b.i).map(x => x.p);
  const subs = [...new Set(ok.map(p => subOfPledge(p.theme)))].sort((a, b) => rank(a) - rank(b));
  const out: Promise2025[] = [];
  for (let round = 0; out.length < n && round < n; round++) for (const s of subs) {
    if (out.length >= n) break;
    const x = ok.filter(p => subOfPledge(p.theme) === s)[round];
    if (x) out.push(x);
  }
  return out;
}

/**
 * Debate sentences (§13 item 3, panel r19). A sentence that opens with a fragment in capitals (Jimmy: «REDUÇÃO CORRESPONDENTE DA DÍVIDA
 * PÚBLICA…», a heading cut out of a table) is not read as a sentence: skipped.
 */
export function shoutFragment(q: string): boolean {
  const head = q.replace(/^[^\p{L}]+/u, '').slice(0, 30).replace(/[^\p{L}]/gu, '');
  return head.length >= 8 && head === head.toUpperCase();
}
/**
 * Two debate sentences that say the same thing (Pedro: two «cuidados continuados» options): at least 3 meaningful words in common and
 * over a third of them. Calibrated on defendem.json 12-2026 (pairs of parties on one topic): from 0.36 up they are the same proposal in
 * other words («1% do Orçamento para a Cultura»); below, different ones.
 */
export function twinQuotes(a: string, b: string): boolean {
  const x = titleWords(a), y = titleWords(b);
  let i = 0; for (const w of x) if (y.has(w)) i++;
  return i >= 3 && i / (x.size + y.size - i || 1) >= 0.36;
}
/** A debate round can be played: no capitals fragment, no two of its sentences twins. */
export function debateRoundOk(quotes: readonly string[]): boolean {
  if (quotes.some(shoutFragment)) return false;
  for (let i = 0; i < quotes.length; i++) for (let j = i + 1; j < quotes.length; j++) if (twinQuotes(quotes[i], quotes[j])) return false;
  return true;
}
