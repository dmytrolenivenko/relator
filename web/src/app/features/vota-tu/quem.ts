/*
 * «Caso aberto · O quadro» (vota-tu-quem.ts) as pure functions (Máscaras Fora plan §11): four fixed suspects (candidacies, AD once),
 * nine pieces of evidence (bills with the author hidden), what a guess is worth, the closing sentence about the reader's own wishes,
 * the accusation and the quick mode. No DOM; randomness only through a seed. Imports types only (tools/test/lib/ts.mjs);
 * tools/test/vota-tu-quem.test.mjs pins every rule. «Who owns a bill» is passed in (candidaturas.candOfAuthors), so no party is named here.
 */
import type { Law } from './vota-tu-data';

/** Points: a right guess; with «Tenho a certeza» double, wrong costs SURE_LOSS; a right accusation. Case size, suspects, evidence per suspect, «Tenho a certeza» per case. */
export const BASE = 2, SURE_LOSS = 2, SURES = 2, ACCUSE = 3;
export const N_CASE = 9, N_SUS = 4, PER_SUS = 3, MIN_BILLS = 3;
/** The fewest suspects a case can have: the reader may play with only two candidacies («Com quem jogas?»). */
export const MIN_SUS = 2;
/** «Rápido»: rounds of «qual destas três é do partido?», and what each is worth. */
export const N_QUICK = 6, QUICK = 2;

export type Outcome = 'lei' | 'caiu' | 'curso';
export const outcomeOf = (l: Pick<Law, 'end' | 'res'>): Outcome => l.end === 'publicada' ? 'lei' : l.end === 'rejeitada' || l.res === 'Rejeitado' ? 'caiu' : 'curso';

/** mulberry32, so the day's four suspects can be replayed and tested. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(xs: readonly T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** One number per calendar day («2026-11-16»): the day's four suspects. */
export const daySeed = (iso: string): number => iso.split('-').reduce((n, x) => n * 100 + (Number(x) || 0), 7);

/**
 * A bill that is never evidence (plan R5): it names the Government in its title («Autoriza o Governo…», which gives the author away) or is
 * the State Budget or the Grandes Opções (nobody can answer «querias isto?» about a whole budget).
 */
export const isBlocked = (title: string): boolean => /\bGoverno\b/.test(title) || /Or[cç]amento do Estado|Grandes Op[cç][õo]es/i.test(title);

/** True when the bill is the Government's own (proposta), as opposed to a group's projeto. */
export const isGovBill = (l: Pick<Law, 'auth'>): boolean => l.auth.split(', ').includes('Governo');

const newest = (a: Law, b: Law): number => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);

const votedAgainst = (p: string | null | undefined): boolean => typeof p === 'string' && p.split('|').every(x => x === 'C');

/** The bills each candidacy can be evidence for, in a theme: owned by one candidacy (`owner`), not blocked. */
export function billsByOwner(laws: readonly Law[], owner: (l: Law) => string | null, inTheme: (l: Law) => boolean): Map<string, Law[]> {
  const out = new Map<string, Law[]>();
  for (const l of laws) {
    if (!inTheme(l) || isBlocked(l.title)) continue;
    const o = owner(l);
    // A bill its own author voted against (withdrawn, replaced) would make the clue lie: it is never evidence.
    if (o && !votedAgainst(l.pos[o])) out.set(o, [...(out.get(o) ?? []), l]);
  }
  return out;
}

/** How many candidacies could be suspects in a theme (at least MIN_BILLS usable bills each). The theme tile is off below MIN_SUS. */
export const dealable = (by: Map<string, Law[]>): number => [...by.values()].filter(x => x.length >= MIN_BILLS).length;

/** The four suspects: candidacies with enough bills, drawn by the day's seed, in a seeded order. The same four for the whole case. */
export function chooseSuspects(by: Map<string, Law[]>, order: readonly string[], seed: number, n = N_SUS): string[] {
  const ok = order.filter(c => (by.get(c)?.length ?? 0) >= MIN_BILLS);
  return shuffle(ok, rng(seed)).slice(0, n);
}

/** One piece of evidence: the bill and its true author (a candidacy). */
export interface Evidence { law: Law; who: string }

/**
 * The case: up to `per` bills for each suspect, `total` in all, in a shuffled order. Within a suspect: bills this browser has not seen first,
 * at most one that became law (a governing candidacy would otherwise be all laws), the outcomes mixed; and for the candidacy that forms the
 * Government (`gov`), its own bills and the Government's alternate, own first (plan R5). Fewer than `total` when the pool is short.
 */
export function dealCase(by: Map<string, Law[]>, suspects: readonly string[], seed: number, seen: ReadonlySet<string>, gov: string | null, total = N_CASE, per = PER_SUS, twin: (a: Law, b: Law) => boolean = () => false): Evidence[] {
  // Fewer suspects than N_SUS: each brings more bills, so the case keeps its length when the bills are there.
  per = Math.max(per, Math.ceil(total / Math.max(1, suspects.length)));
  const r = rng(seed ^ 0x51ED270B), picks = new Map<string, Law[]>(), taken: Law[] = [];
  for (const c of suspects) {
    const all = [...(by.get(c) ?? [])].sort((a, b) => (seen.has(a.id) ? 1 : 0) - (seen.has(b.id) ? 1 : 0) || newest(a, b));
    let order = all;
    if (c === gov) {
      const own = all.filter(l => !isGovBill(l)), govs = all.filter(isGovBill), mix: Law[] = [];
      for (let k = 0; k < Math.max(own.length, govs.length); k++) { if (own[k]) mix.push(own[k]); if (govs[k]) mix.push(govs[k]); }
      order = mix;
    }
    const got: Law[] = [], used: Record<Outcome, number> = { lei: 0, caiu: 0, curso: 0 };
    let made = 0;
    const pool = [...order];
    // Never two bills of one subject in a case (panel round 2: three funeral-allowance bills, three Lusa bills): the first pass refuses a near-twin of anything already dealt, the second only fills what is missing.
    const clash = (l: Law): boolean => taken.some(t => twin(t, l)) || got.some(t => twin(t, l));
    for (const strict of [true, false]) {
      while (got.length < per && pool.length) {
        const src = strict ? pool.filter(l => !clash(l)) : pool;
        if (!src.length) break;
        // Least-used outcome first among the next few, never a second law.
        const near = src.slice(0, 4), base = near.filter(l => !(l.end === 'publicada' && made >= 1));
        if (!base.length) { for (const l of near) pool.splice(pool.indexOf(l), 1); continue; }
        const l = c === gov ? base[0] : [...base].sort((x, y) => used[outcomeOf(x)] - used[outcomeOf(y)])[0];
        pool.splice(pool.indexOf(l), 1);
        got.push(l); used[outcomeOf(l)]++; if (l.end === 'publicada') made++;
      }
    }
    taken.push(...got);
    picks.set(c, got);
  }
  const out: Evidence[] = [];
  for (let k = 0; k < per && out.length < total; k++) for (const c of shuffle(suspects, r)) { const l = picks.get(c)?.[k]; if (l && out.length < total) out.push({ law: l, who: c }); }
  return shuffle(out, r);
}

/**
 * The suspects the clue removes: a candidacy whose every group voted against the bill cannot have written it (an author never votes against
 * its own bill). `pos` is the unit's position on the law: one of F/A/C, or groups joined by «|» («C|C», «F|C»). The clue is shown only when this is not empty.
 */
export function eliminated(law: Pick<Law, 'pos'>, suspects: readonly string[], author: string): string[] {
  const out = suspects.filter(s => {
    if (s === author) return false;
    return votedAgainst(law.pos[s]);
  });
  // Never down to one: a clue that leaves only the author gave the answer away (and «Tenho a certeza» for free). Panel, 2026-11-23.
  return out.slice(0, Math.max(0, suspects.length - 2));
}

/** One answered piece of evidence. */
export interface Logged { law: Law; who: string; want: boolean | null; guess: string | null; sure: boolean }

/** A round's points: right = BASE (double when sure); wrong costs SURE_LOSS only when sure. */
export function roundPoints(right: boolean, sure: boolean): number {
  return right ? BASE * (sure ? 2 : 1) : sure ? -SURE_LOSS : 0;
}
/** The running total (never below zero). */
export function total(log: readonly Pick<Logged, 'who' | 'guess' | 'sure'>[]): number {
  return log.reduce((t, x) => x.guess ? Math.max(0, t + roundPoints(x.guess === x.who, x.sure)) : t, 0);
}
export const rightCount = (log: readonly Pick<Logged, 'who' | 'guess'>[]): number => log.filter(x => x.guess && x.guess === x.who).length;

const count = (xs: readonly string[]): [string, number][] => { const m = new Map<string, number>(); xs.forEach(x => m.set(x, (m.get(x) ?? 0) + 1)); return [...m]; };

/** The case against the reader's own wishes: the bills they wanted, where they put them, who really wrote them. */
export interface Closing {
  wanted: number;
  /** The suspect the reader put most of the wanted bills on (ties: the first in `suspects`), with how many. */
  guessed: { code: string; n: number } | null;
  /** The real authors of the wanted bills, most first (ties in the suspects' order). */
  real: { code: string; n: number }[];
  /** The suspect(s) with the biggest SHARE of their bills wanted («2 de 2» beats «3 de 4»), the way the board shows them; ties: all of them. */
  top: string[];
}
export function closingOf(log: readonly Logged[], suspects: readonly string[]): Closing {
  const w = log.filter(x => x.want === true), idx = (c: string) => suspects.indexOf(c);
  const real = count(w.map(x => x.who)).map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n || idx(a.code) - idx(b.code));
  const g = count(w.filter(x => x.guess).map(x => x.guess as string)).map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n || idx(a.code) - idx(b.code))[0] ?? null;
  // By share, not by count: the case deals 3 bills to one suspect and 2 to the others, so by count the one with 3 won whenever the reader wanted everything.
  const shown = new Map(count(log.map(x => x.who))), share = (x: { code: string; n: number }) => x.n / (shown.get(x.code) ?? 1);
  const best = Math.max(0, ...real.map(share));
  return { wanted: w.length, guessed: g, real, top: real.filter(x => share(x) === best).map(x => x.code) };
}

/**
 * The one sentence a person can repeat (plan §11.1): «Querias 5 propostas. Achavas que 3 eram do PS. Eram: 3 do CH, 1 do PS, 1 do L.»
 * Counts only. Nothing wanted: «Não querias nenhuma das 9.»
 */
export function sentenceOf(c: Closing, of: number): { head: string; truth: string } {
  if (!c.wanted) return { head: `Não querias nenhuma das ${of}.`, truth: '' };
  const head = `Querias ${c.wanted} ${c.wanted === 1 ? 'proposta' : 'propostas'}.${c.guessed ? ` Achavas que ${c.guessed.n} ${c.guessed.n === 1 ? 'era' : 'eram'} do ${c.guessed.code}.` : ''}`;
  return { head, truth: `${c.wanted === 1 ? 'Era' : 'Eram'}: ${c.real.map(x => `${x.n} do ${x.code}`).join(', ')}.` };
}

/** The accusation: what the reader accused and who really wrote most of what they wanted. Right when the accused is among the top. `null` when nothing was wanted. */
export function accusationOf(c: Closing, accused: string): { right: boolean; line: string } | null {
  if (!c.wanted) return null;
  const right = c.top.includes(accused);
  const names = c.top.length === 1 ? c.top[0] : c.top.slice(0, -1).join(', ') + ' e ' + c.top[c.top.length - 1];
  return { right, line: `Acusaste o ${accused}. A maior parte das propostas que querias, contando a parte de cada suspeito: ${names}${c.top.length > 1 ? ' (empate)' : ''}.` };
}
export const accusePoints = (right: boolean): number => right ? ACCUSE : 0;

/** The highest score without «Tenho a certeza»: the rank is measured against it. */
export const maxBase = (cards: number, accusation = true): number => cards * BASE + (accusation ? ACCUSE : 0);
/** The rank, by the share of maxBase: words that do not change with gender; `level` 0..3. */
export function rankOf(score: number, max: number): { title: string; line: string; level: 0 | 1 | 2 | 3 } {
  const r = max ? score / max : 0;
  return r >= .85 ? { title: 'Chefe de investigação', line: 'Lês as candidaturas pelo que escrevem, não pelo que dizem.', level: 3 }
    : r >= .6 ? { title: 'Detetive', line: 'Já reconheces a letra de quase todos.', level: 2 }
      : r >= .35 ? { title: 'Agente', line: 'Uns apanhas logo; outros escrevem coisas que não esperavas.', level: 1 }
        : { title: 'Principiante', line: 'As candidaturas escrevem mais coisas do que parece. Experimenta outro tema.', level: 0 };
}

/** «A dois»: of the bills both players answered «querias?», how many they answered the same. */
export function agreeOf(ids: readonly string[], a: Record<string, boolean>, b: Record<string, boolean>): { both: number; same: number } {
  const both = ids.filter(id => a[id] !== undefined && b[id] !== undefined);
  return { both: both.length, same: both.filter(id => a[id] === b[id]).length };
}

/** How many dealt bills this browser remembers (oldest dropped first), and the list after a deal: new ones last, no repeats. */
export const SEEN_CAP = 400;
export function remember(prev: readonly string[], ids: readonly string[], cap = SEEN_CAP): string[] {
  const add = new Set(ids);
  return [...prev.filter(id => !add.has(id)), ...add].slice(-cap);
}

/* ---------- «Rápido»: qual destas três é da candidatura? ---------- */

export interface Trio { target: string; options: Law[] }
/**
 * One quick round: a bill the target wrote and two written by two other suspects, none used before, the target's bill in a seeded place.
 * Null when the target or two others have nothing left.
 */
export function trioFor(by: Map<string, Law[]>, suspects: readonly string[], target: string, used: ReadonlySet<string>, seen: ReadonlySet<string>, seed: number): Trio | null {
  const free = (c: string): Law[] => (by.get(c) ?? []).filter(l => !used.has(l.id)).sort((a, b) => (seen.has(a.id) ? 1 : 0) - (seen.has(b.id) ? 1 : 0) || newest(a, b));
  const mine = free(target)[0];
  if (!mine) return null;
  const decoys: Law[] = [];
  for (const c of shuffle(suspects.filter(x => x !== target), rng(seed))) { const l = free(c)[0]; if (l && decoys.length < 2) decoys.push(l); }
  return decoys.length < Math.min(2, suspects.length - 1) || !decoys.length ? null : { target, options: shuffle([mine, ...decoys], rng(seed ^ 0xA5A5)) };
}
