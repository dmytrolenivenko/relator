/*
 * Candidacies: what was on the ballot, against groups: what votes in Parliament. As pure functions: no DOM, no party named in code.
 * PSD and CDS-PP are two groups but were one list (AD) in 2025, with one programme. Two levels, never mixed:
 *   1. Evidence is by group: a vote was cast by PSD or by CDS-PP, and a card shows exactly that.
 *   2. Places are by candidacy: a top five, three finalists, a winner, a ballot row hand a place to a candidacy, with its groups inside.
 * The facts come from web/public/data/candidaturas.json (tools/candidaturas.mjs, from the official map). When the next election has other
 * coalitions, or none, that file changes and this code does not. tools/test/vota-tu-candidaturas.test.mjs pins every rule.
 * Imports types only (tools/test/lib/ts.mjs).
 */
import type { Position } from '../../core/models/vote.models';
import type { Law } from './vota-tu-data';
import type { Score } from './vota-tu-types';

export interface Candidatura {
  code: string;
  /** The name is feminine in Portuguese (a Aliança Democrática, a Iniciativa Liberal): sentences say «da AD», «dela». Absent = masculine. */
  fem?: boolean;
  /** The list's code as the official map prints it («PCP-PEV»). */
  ballotCode: string;
  /** The name printed on the 2025 ballot. */
  ballotName: string;
  /** Another name in one circle (the coalition ran as «PSD/CDS/PPM» in the Açores), keyed by the circle's name. */
  ballotNameBy?: Record<string, string>;
  /** Its parliamentary groups, in the file's order. */
  groups: string[];
  /** The candidacy that forms the Government. One per legislature. */
  government: boolean;
  /** The programme's code in ideias-frases.json, or null (no national programme). */
  programme: string | null;
  note?: string;
}

export interface CandidaturasFile { election: string; candidaturas: Candidatura[] }

const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C';

/** The candidacy a group belongs to; the group's own code when no candidacy names it (so a missing file degrades to «one group, one place»). */
export function candOf(cands: readonly Candidatura[], group: string): string {
  return cands.find(c => c.groups.includes(group))?.code ?? group;
}

/** A candidacy's groups, in the file's order; a code that is no candidacy is a group of its own. */
export function groupsOf(cands: readonly Candidatura[], code: string): string[] {
  return cands.find(c => c.code === code)?.groups ?? [code];
}

/** The candidacy that forms the Government, or null. */
export const governmentOf = (cands: readonly Candidatura[]): string | null => cands.find(c => c.government)?.code ?? null;

/**
 * Bill card: the one candidacy an author list counts for, or null (signed across candidacies, or by someone we do not know).
 * «Governo» counts for the candidacy that forms the Government. Replaces gameParty() of ideias-scoring.ts.
 */
export function candOfAuthors(cands: readonly Candidatura[], authors: readonly string[]): string | null {
  if (!authors.length) return null;
  const gov = governmentOf(cands);
  const owners = new Set(authors.map(a => a === 'Governo' ? gov : (cands.find(c => c.groups.includes(a))?.code ?? null)));
  return owners.size === 1 && !owners.has(null) ? [...owners][0] : null;
}

/** Vote cards: a candidacy's points = its groups' points added up (s and m both summed, so a group that voted on more cards weighs more). */
export function pooledByCand(cands: readonly Candidatura[], byGroup: Record<string, Score>): Record<string, Score> {
  const out: Record<string, Score> = {};
  for (const g of Object.keys(byGroup)) {
    const code = candOf(cands, g), s = byGroup[g], at = out[code] ?? { s: 0, m: 0, pct: null };
    at.s += s.s; at.m += s.m; out[code] = at;
  }
  for (const k of Object.keys(out)) out[k].pct = out[k].m ? Math.round(100 * out[k].s / out[k].m) : null;
  return out;
}

/** Red lines: lines crossed by a candidacy = the mean over its groups (AD: 2 and 1 → 1.5). */
export function crossesOfCand(cands: readonly Candidatura[], crossesOfGroup: (g: string) => number, code: string): number {
  const gs = groupsOf(cands, code);
  return gs.reduce((n, g) => n + crossesOfGroup(g), 0) / gs.length;
}

/** True when the candidacy's groups took different positions on this law (only groups with a recorded position are compared). */
export function splitOn(cands: readonly Candidatura[], code: string, law: Pick<Law, 'pos'>): boolean {
  return new Set(groupsOf(cands, code).map(g => law.pos[g]).filter(has)).size > 1;
}

/**
 * The first n candidacies of a ranking made by group (or by anything with a `code` that is a group): one place each, the first row of a
 * candidacy keeps it and the place a second group would have taken goes to the next candidacy.
 */
export function topCands<T extends { code: string }>(cands: readonly Candidatura[], ranked: readonly T[], n: number): T[] {
  const seen = new Set<string>(), out: T[] = [];
  for (const r of ranked) {
    const c = candOf(cands, r.code);
    if (seen.has(c)) continue;
    seen.add(c); out.push(r);
    if (out.length === n) break;
  }
  return out;
}

/** The name printed on the ballot, in a circle if the list ran under another name there. */
export function ballotNameFor(cands: readonly Candidatura[], code: string, circle?: string): string {
  const c = cands.find(x => x.code === code);
  return !c ? code : (circle && c.ballotNameBy?.[circle]) || c.ballotName;
}

/** The one position a candidacy's groups share on a law, or null when they differ (or none has one). */
export function positionOfCand(cands: readonly Candidatura[], code: string, law: Pick<Law, 'pos'>): Position | null {
  const ps = new Set(groupsOf(cands, code).map(g => law.pos[g]).filter(has));
  return ps.size === 1 ? [...ps][0] : null;
}

/**
 * «Concorreu como CDU»: the short name a list ran under when it is not its group's code («CDU — Coligação Democrática Unitária» → «CDU» for PCP).
 * Null when the ballot name does not start with an acronym of its own (AD stays AD). Added for the A dois result; shown small after a reveal (plan R6).
 */
export function ranAs(c: Pick<Candidatura, 'code' | 'ballotName'> | undefined): string | null {
  const m = /^([A-ZÀ-Ú]{2,6})\s+[—–-]\s/.exec(c?.ballotName ?? '');
  return c && m && m[1] !== c.code ? m[1] : null;
}
