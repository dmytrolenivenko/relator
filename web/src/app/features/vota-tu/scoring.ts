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
  const r = parties.map((p, i) => ({ p, i, pct: sc[p]?.pct ?? null })).filter(x => x.pct !== null).sort((a, b) => (b.pct as number) - (a.pct as number) || a.i - b.i);
  if (r.length <= funnel) return r.map(x => x.p);
  const cut = r[funnel - 1].pct as number;
  return r.filter(x => (x.pct as number) >= cut).map(x => x.p);
}
/**
 * The funnel's filter after the cards and after the duels: the top `n` of `parties` by pct plus everyone tied with the last of
 * them. With fewer than 3 parties measured (every answer was «não sei», say) nobody is filtered out: there is nothing to go on.
 */
export function keepTop(parties: string[], sc: Record<string, Score>, n: number): string[] {
  return parties.filter(p => sc[p]?.pct != null).length < 3 ? [...parties] : shortlistOf(parties, sc, n);
}
/**
 * After the red lines, the `n` parties that go to the dossier: the ones that voted against the fewest of the reader's lines,
 * then the most points (the cards and duels together), then file order. Always `n` while `n` parties are left.
 */
export function finalistsOf(alive: string[], lines: Line[], sc: Record<string, Score>, n = 3): string[] {
  return alive.map((p, i) => ({ p, i, x: crosses(lines, p), pct: sc[p]?.pct ?? -1 }))
    .sort((a, b) => a.x - b.x || b.pct - a.pct || a.i - b.i).slice(0, n).map(x => x.p);
}
/** True when `party` is within MIN_LEAD points of the best pct in the table (the first itself included); null when it cannot be measured. */
export function nearTop(sc: Record<string, Score>, party: string): boolean | null {
  const v = sc[party]?.pct, best = Math.max(...Object.values(sc).map(x => x.pct ?? -1));
  return v === null || v === undefined || best < 0 ? null : best - v <= MIN_LEAD;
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
export const MAX_IMPORTANT = 3;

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
