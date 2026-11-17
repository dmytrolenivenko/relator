/*
 * The rules of the voting record kept in this browser (RegistoService stores it): pure functions, no DOM, no storage, so
 * tools/test/registo.test.mjs pins each one. This module may import only types.
 */
import type { Law } from '../../features/vota-tu/vota-tu-data';
import type { Answered } from '../../features/vota-tu/vota-tu-types';

export type RegistoAns = 'F' | 'A' | 'C';
export type RegistoVia = 'percurso' | 'funil' | 'cartas' | 'dia' | 'duo';
export const REGISTO_VIAS: RegistoVia[] = ['percurso', 'funil', 'cartas', 'dia', 'duo'];

/**
 * One answer to one vote. `pos` is a snapshot of how each party voted (only F/A/C), taken when the answer was given: it lets the
 * seat be worked out from the record alone, without loading the 4.7 MB votes file on the home page.
 */
export interface RegistoVote { a: RegistoAns; at: string; via: RegistoVia; pos?: Record<string, RegistoAns> }
export interface Registo { v: 1; votes: Record<string, RegistoVote> }
export interface RegistoItem { id: string; a: string; pos?: Record<string, string | null | undefined> }

export const REGISTO_KEY = 'relator.votaTu.registo';
export const emptyRegisto = (): Registo => ({ v: 1, votes: {} });

const isAns = (a: unknown): a is RegistoAns => a === 'F' || a === 'A' || a === 'C';

/** The stored text as a record. Anything unreadable, or of another version, is an empty record: never a crash. */
export function parseRegisto(raw: string | null | undefined): Registo {
  if (!raw) return emptyRegisto();
  try {
    const r = JSON.parse(raw) as Partial<Registo> | null;
    if (!r || r.v !== 1 || !r.votes || typeof r.votes !== 'object') return emptyRegisto();
    const votes: Record<string, RegistoVote> = {};
    for (const [id, v] of Object.entries(r.votes)) if (v && isAns(v.a) && typeof v.at === 'string' && REGISTO_VIAS.includes(v.via)) votes[id] = v;
    return { v: 1, votes };
  } catch { return emptyRegisto(); }
}

/** Only the positions the scoring counts (F/A/C); anything else is dropped. */
const compactPos = (pos: RegistoItem['pos']): Record<string, RegistoAns> | undefined => {
  const out: Record<string, RegistoAns> = {};
  for (const [p, v] of Object.entries(pos ?? {})) if (isAns(v)) out[p] = v;
  return Object.keys(out).length ? out : undefined;
};

/** The record after these answers: one entry per vote id, a later answer replaces the earlier one, "não sei" (skip) is never stored. */
export function merge(record: Registo, items: RegistoItem[], via: string, today: string): Registo {
  const v: RegistoVia = REGISTO_VIAS.includes(via as RegistoVia) ? via as RegistoVia : 'funil';
  const votes = { ...record.votes };
  for (const it of items) {
    if (!it.id || !isAns(it.a)) continue;
    const pos = compactPos(it.pos) ?? votes[it.id]?.pos;
    votes[it.id] = { a: it.a, at: today, via: v, ...(pos ? { pos } : {}) };
  }
  return { v: 1, votes };
}

/** The record joined to the pool, as answers for scoring.ts. A vote no longer in the pool is ignored. */
export function toAnswered(record: Registo, laws: Law[]): Answered[] {
  const byId = new Map(laws.map(l => [l.id, l]));
  const out: Answered[] = [];
  for (const [id, v] of Object.entries(record.votes)) { const law = byId.get(id); if (law) out.push({ law, a: v.a }); }
  return out;
}

/**
 * The record as answers for the seat rule, from the party positions stored with each answer: no votes file needed (home page).
 * The "law" is only its id and positions, which is all scoring.seatOf reads.
 */
export function toSeatAnswers(record: Registo): Answered[] {
  return Object.entries(record.votes).filter(([, v]) => v.pos).map(([id, v]) => ({ law: { id, pos: v.pos } as unknown as Law, a: v.a }));
}
