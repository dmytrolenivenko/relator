import { Stage } from '../../core/models/activity.models';
import { Position, VoteSummaryData } from '../../core/models/vote.models';
import { RowNum } from './row-num';

/** The one number of a row: a typed model with a fixed vocabulary, see row-num.ts (docs/design.md §7.3). */
export type ListRowNum = RowNum;
export { ROW_WORDS, rowNumText } from './row-num';
export type { RowNum, RowWord, MoneyWord } from './row-num';

/** Why a vote is worth a second look, by a fixed rule over the official line (features/home/vote-hook.ts): the words and the rule. */
export interface ListRowHook { text: string; why: string }

/** The label chip of a row: the theme of its committee (the Parliament lists) or the type of an organisation (Registo UE). */
export type ListRowLabel =
  | { kind: 'theme'; committee: string | null; ended: boolean }
  | { kind: 'org'; category: string };

/** One fact of an opened row: a name, its value and, when it leads somewhere of ours, where. */
export interface ListRowFact { label: string; value: string; link?: string[]; query?: Record<string, string> }

/** What the opened part (vp-list-row-open) draws: each list kind has its own block, the order and the actions are the same. */
export type ListRowOpen =
  | {
      kind: 'initiative'; iniId: string;
      stage: Stage | null; end: Stage['end'];
      /** The official or counted fact line shown when there is no AI summary. */
      fact: string | null;
      committee: string | null; ended: boolean;
      /** Who proposed it; null when the data does not say. */
      authors: string | null;
      /** The day of its last step (ISO). */
      lastDate: string | null;
      /** The vote the row is (Votações): its bar and counts. */
      vote: VoteSummaryData | null;
      /** What this list does not know and so must not say: `route` (the Percurso steps, the end) or `committee` (the «Comissão» fact). */
      unknown?: ('route' | 'committee')[];
      /** More facts of the opened part, after the committee, who proposed it and the last step. */
      facts?: ListRowFact[];
    }
  | { kind: 'hearing'; subject: string; who: string[]; facts: ListRowFact[] }
  | {
      kind: 'plenary';
      /** `positions`: each group's vote, drawn as the one vote of the site (vp-vote-bar, parties); `line` then holds only what the
       *  positions cannot (a deputy listed by name, a word the rules do not know). */
      votes: { head: string; result: string | null; tone: '' | 'ok' | 'no'; line: string | null; positions?: Record<string, Position | null> | null }[];
      who: string[]; note: string | null; facts: ListRowFact[];
      /** The proposing parties (codes), drawn as party tags with their colour. */
      authors?: string[];
    }
  | { kind: 'org'; text: string | null; tags: string[]; facts: ListRowFact[] };

/**
 * Everything one row of the seven lists needs (docs/design.md §7.3, `.ltab`). A pure value built by one adapter per list
 * (vote-row.ts, initiative-row.ts, law-row.ts, hearing-row.ts, eu-row.ts): the row (vp-list-row) and its opened part
 * (vp-list-row-open) read nothing else, so every list draws the same row.
 */
export interface ListRow {
  /** The address of the opened row (?abrir=): the initiative's id, the vote's id, the hearing's id. */
  key: string;
  /** Our own page of it (/votacao/:id, /iniciativa/:id, /audicao/:id…); null: the row has no page of its own (Plenário). */
  link: string[] | null;
  /** Query parameters of `link` (the contract page's ?d=), when the page needs them. */
  linkQuery?: Record<string, string>;
  /** The official pages, one or two ("Página oficial", "Sítio da organização"). */
  official: { href: string; label: string }[];
  /** The date of the state the row shows, ISO (the first column). */
  date: string | null;
  kicker: {
    /** "PJL 528/XVII": the type is shortened, with its full name as the abbreviation's title (null: no abbreviation). */
    id: string; idTitle: string | null;
    /** What follows the id, in order: a second name ("Lei 63/2026"), the stage, who was heard… */
    parts: string[];
    /** The green deadline flag ("Consulta até 02-12-2026"). */
    flag: string | null;
    /** «Aprovada com PSD e CDS-PP contra», «Só 9 lugares de diferença»: set only where a list asks for it (the home); absent = none. */
    hook?: ListRowHook | null;
  };
  title: string;
  /** "e mais N": further names beside the first one of a hearing (0 = none). */
  more: number;
  /** One muted line under the title (what a hearing is about); null = none. */
  sub: string | null;
  /** The chip; null = none (the Plenário rows have no committee). */
  label: ListRowLabel | null;
  num: ListRowNum;
  open: ListRowOpen;
}

const KINDS: Record<string, string> = {
  'Projeto de Lei': 'PJL', 'Proposta de Lei': 'PPL', 'Projeto de Resolução': 'PJR', 'Proposta de Resolução': 'PPR'
};
/** "Projeto de Lei" → PJL (the short form Parlamento itself writes); any other kind (deliberação, apreciação parlamentar…) is written in full rather than given an abbreviation of ours. */
export const shortKind = (type: string): { short: string; full: string } => ({ short: KINDS[type] ?? type, full: type });

/** The id line of an initiative or a vote: "PJL 528/XVII", the type in full as its title. */
export function kindId(type: string, number: string): { id: string; idTitle: string | null } {
  const k = shortKind(type);
  return { id: `${k.short} ${number}`.trim(), idTitle: k.full };
}

/** A stage fit to draw a rail from: only one that carries its step number (older data files do not). */
export function listStage(s: { label: string; end: Stage['end']; date: string | null; i?: number; n?: number } | null | undefined): Stage | null {
  return s && typeof s.i === 'number' && typeof s.n === 'number' ? { label: s.label, end: s.end, date: s.date, i: s.i, n: s.n } : null;
}
/** The verdict of a stage, in the row's colours: a published law green, a rejected one red, the rest none. */
export const stageTone = (end: Stage['end'] | undefined): '' | 'ok' | 'no' => end === 'publicada' ? 'ok' : end === 'rejeitada' ? 'no' : '';

/** The longest a title is while its row is closed: it is cut at a word, so the chevron stays at the end of the last line. */
export const TITLE_CUT = 140;
/** The title as a closed row writes it. */
export function cutTitle(s: string, max = TITLE_CUT): string {
  if (s.length <= max) return s;
  const at = s.lastIndexOf(' ', max - 4);
  return s.slice(0, at > 40 ? at : max - 4).replace(/[\s,;:.\-–(]+$/, '') + '…';
}

/** A click on the head of a row opens it, unless it landed on a link or a control (those do their own thing). Used by every row that opens (docs/design.md §3, §7.3). */
export const rowToggles = (e: MouseEvent): boolean => !(e.target as HTMLElement).closest('a, button, select, input');
