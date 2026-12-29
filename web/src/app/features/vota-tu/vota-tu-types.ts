import { Position } from '../../core/models/vote.models';
import { Law } from './vota-tu-data';

/* Types shared by the hub and the three games. */

export type Ans = 'F' | 'A' | 'C' | 'skip';
export type FinalAns = Ans | 'none' | 0 | 1;
export interface Answered { law: Law; a: Ans; double?: boolean }
export interface Pair { pair: [Law, Law] }
export type FinalItem = Law | Pair;
export interface Tb { law: Law; parties: string[]; pct: number | null }
export type GameId = 'hub' | 'funil' | 'cartas' | 'cegas' | 'primeira' | 'percurso' | 'claras' | 'dois' | 'mini';
export type Arg = string | number | undefined;
/** Where the games write the reader's answers (the voting record, kept in this browser by RegistoService): the widget never touches storage itself. */
export interface RegistoSink { record(items: { id: string; a: string; pos: Record<string, string | null | undefined> }[], via: string): void }
/** «Seguir estes partidos» on a result (FollowService, this browser only): the widget never touches storage itself. Groups by code (PS), not candidacies. */
export interface FollowSink { has(group: string): boolean; follow(groups: { code: string; name: string }[]): void; unfollow(groups: string[]): void }
/** `s` of `m` points and `pct`: how often the unit voted like the reader (shown). `fit` / `exp`: the universal score that orders (scoring.fitOf). */
export interface Score { s: number; m: number; pct: number | null; fit?: number | null; exp?: number | null }
/** One line of the end report (S.report): the question, the reader's answer (word and tone) and the parties by what they did: like the reader (w), the other way (x), in between (m). */
export interface RepRow { q: string; a: string; tone: 'S' | 'N' | 'q'; w: readonly string[]; x: readonly string[]; m: readonly string[] }

export interface Cad { funil?: string; cartas?: string; cegas?: string; funilP?: string[]; cartasP?: string[]; cegasP?: string[]; /** Each game's last two results, keyed by the laws played (S.lastTime). */ res?: Record<string, { k: string; now: string[]; prev?: string[] }> }

export const isPair = (x: FinalItem): x is Pair => 'pair' in x;
export const lawsOf = (x: FinalItem): Law[] => isPair(x) ? x.pair : [x];
export const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C' || (typeof v === 'string' && (v as string).includes('|'));
