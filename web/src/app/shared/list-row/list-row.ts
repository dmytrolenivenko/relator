import { Stage } from '../../core/models/activity.models';
import { Vote } from '../../core/models/vote.models';
import { committeeCode, themeChip } from '../../core/themes';

/** The one number of a row: how many were heard (Leis), the step reached (Iniciativas) or the vote's result (Votações). */
export type ListRowNum =
  | { kind: 'count'; n: number; one: string; many: string }
  | { kind: 'step'; stage: Stage | null }
  | { kind: 'vote'; vote: Vote };

/**
 * Everything one row of the initiative and vote lists needs (docs/design.md §7.3, `.ltab`). A pure value built by an adapter of
 * each list (law-row.ts, initiative-row.ts, vote-row.ts): the row itself (vp-list-row) and its opened part (vp-list-row-open)
 * read nothing else, so the five lists draw the same row.
 */
export interface ListRow {
  /** The address of the opened row (?abrir=): the initiative's id, the vote's id on Votações. */
  key: string;
  /** Our own page of it (/iniciativa/:id, /votacao/:id). */
  link: string[];
  /** The official page. */
  official: string | null;
  /** "Projeto de Lei", "817/XVII" (the type is shortened, with its full name as the abbreviation's title). */
  type: string;
  number: string;
  /** A second name it has: the law it became ("Lei 63/2026"). */
  idExtra: string | null;
  title: string;
  /** The competent committee's official name (the theme chip's source); null = none named. */
  committee: string | null;
  /** The life of the initiative has ended (no committee then says "Sem comissão"). */
  ended: boolean;
  /** How its route ended (null = still on its way); kept apart from `stage` because a row with no step number has no `stage`. */
  end: Stage['end'];
  /** Where it is on its route, with the step number; null when the data has no step (the rail is then left out). */
  stage: Stage | null;
  /** The state, in words, and its colour (ok / no only for a verdict or a published law). */
  state: { label: string; tone: '' | 'ok' | 'no' };
  /** Where it is, written beside the id on a vote row (the state there is the verdict). */
  stageNote: string | null;
  /** The one date under the state, ISO. */
  date: string | null;
  /** The green deadline flag that replaces the date ("Consulta até 02-12-2026"). */
  flag: string | null;
  num: ListRowNum;
  iniId: string;
  /** The official or counted fact line shown when there is no AI summary. */
  fact: string | null;
  /** Who proposed it; null when the data does not say. */
  authors: string | null;
  /** The day of its last step (ISO). */
  lastDate: string | null;
  /** The vote the row is (Votações): its bar and counts. */
  vote: Vote | null;
}

const KINDS: Record<string, string> = {
  'Projeto de Lei': 'PJL', 'Proposta de Lei': 'PPL', 'Projeto de Resolução': 'PJR', 'Proposta de Resolução': 'PPR'
};
/** "Projeto de Lei" → PJL (the short form Parlamento itself writes); any other kind (deliberação, apreciação parlamentar…) is written in full rather than given an abbreviation of ours. */
export const shortKind = (type: string): { short: string; full: string } => ({ short: KINDS[type] ?? type, full: type });

/** The colour of a row's spine: its theme's. */
export const spineColor = (r: Pick<ListRow, 'committee' | 'ended'>): string => themeChip(r.committee, r.ended, committeeCode(r.committee)).color;

/** A stage fit to draw a rail from: only one that carries its step number (older data files do not). */
export function listStage(s: { label: string; end: Stage['end']; date: string | null; i?: number; n?: number } | null | undefined): Stage | null {
  return s && typeof s.i === 'number' && typeof s.n === 'number' ? { label: s.label, end: s.end, date: s.date, i: s.i, n: s.n } : null;
}
/** The verdict of a stage, in the row's colours: a published law green, a rejected one red, the rest none. */
export const stageTone = (end: Stage['end'] | undefined): '' | 'ok' | 'no' => end === 'publicada' ? 'ok' : end === 'rejeitada' ? 'no' : '';
