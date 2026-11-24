import { Position } from '../../core/models/vote.models';
import { Law } from './vota-tu-data';

/* Types shared by the hub and the three games. */

export type Ans = 'F' | 'A' | 'C' | 'skip';
export type FinalAns = Ans | 'none' | 0 | 1;
export interface Answered { law: Law; a: Ans; double?: boolean }
export interface Pair { pair: [Law, Law] }
export type FinalItem = Law | Pair;
export interface Tb { law: Law; parties: string[]; pct: number | null }
export type GameId = 'hub' | 'funil' | 'cartas' | 'cegas' | 'primeira' | 'percurso' | 'quem' | 'claras' | 'dois' | 'mini';
export type Arg = string | number | undefined;
/** Where the games write the reader's answers (the voting record, kept in this browser by RegistoService): the widget never touches storage itself. */
export interface RegistoSink { record(items: { id: string; a: string; pos: Record<string, string | null | undefined> }[], via: string): void }
export interface Score { s: number; m: number; pct: number | null }

export interface Cad { funil?: string; cartas?: string; cegas?: string; funilP?: string[]; cartasP?: string[]; cegasP?: string[] }

export const isPair = (x: FinalItem): x is Pair => 'pair' in x;
export const lawsOf = (x: FinalItem): Law[] => isPair(x) ? x.pair : [x];
export const has = (v: Position | null | undefined): v is 'F' | 'A' | 'C' => v === 'F' || v === 'A' || v === 'C' || (typeof v === 'string' && (v as string).includes('|'));
