import { Fact, Source, SourceRef } from './party.models';
import { Stage } from './activity.models';

/**
 * F = a favor, C = contra, A = abstenção, X = ausência, null = não consta da linha.
 * M = the party appears in more than one column of the official line (no single position);
 * it does not claim the group split.
 */
export type Position = 'F' | 'C' | 'A' | 'X' | 'M';

export interface Dissenter {
  name: string;
  party: string;
  position: Position;
}

/**
 * What the list rows (vp-vote-bar) shows of a vote. A full Vote has all of it; the deputy page builds it from the brief in deputados/shared.json
 * (SharedVote), so it does not load votes.json.
 */
export interface VoteSummaryData {
  id: string;
  result: { value: string | null };
  finalResult: { value: string | null } | null;
  dates: { generalidade: string | null; finalGlobal: string | null };
  unanimous: boolean;
  conflict: string | null;
  vote: { positions: Record<string, Position | null> | null };
}

export interface Vote {
  /** Official vote id. */
  id: string;
  iniId: string;
  kind: 'lei' | 'recomendacao';
  type: Fact<string>;
  /** e.g. "20/XVII" — unique only together with the type. */
  number: string;
  numberSrc: SourceRef;
  /** Official title, word for word (not trimmed). */
  title: Fact<string>;
  /** The vote's own official description (e.g. the substitute text voted), word for word. */
  description: Fact<string> | null;
  /** The official note of the "Votação na generalidade" phase, word for word. */
  phaseNote: Fact<string> | null;
  authors: { kind: 'grupo' | 'outro' | 'deputados' | 'desconhecido'; names: string[]; src: SourceRef };
  theme: { id: string | null; name: string | null; src: SourceRef };
  /** Only when `theme` has no committee: the games' theme, from the initiatives debated together with it (votes.mjs JOINT_THEME_RULE). Absent in files built before it. */
  jointTheme?: { id: string; name: string; from: string[]; src: SourceRef } | null;
  dates: { entrada: string | null; generalidade: string | null; finalGlobal: string | null; src: SourceRef };
  result: Fact<string | null>;
  finalResult: Fact<string | null> | null;
  status: Fact<string> | null;
  /** Where its initiative is on its route (absent in files built before the Percurso). */
  stage?: Stage | null;
  /** The official field unanime is "unanime". */
  unanimous: boolean;
  unanime: Fact<string | null>;
  /** Set when the source contradicts itself (flagged unanimous, line shows different positions). */
  conflict: string | null;
  absences: Fact<string[]> | null;
  /** Other records of the same vote in the official file. */
  alsoRecordedAs: { id: string; iniId: string; type: string; number: string }[];
  sameVoteSrc: SourceRef | null;
  /** Set on the records that do not count (the one with the lowest vote id counts). */
  duplicateOf: string | null;
  vote: {
    /** The official vote line as plain text, one column per line. */
    line: string | null;
    positions: Record<string, Position | null> | null;
    counts: Record<string, Partial<Record<Position, number>>> | null;
    dissent: Dissenter[];
    src: SourceRef;
  };
  links: { official: string; text: string | null; notaTecnica: string | null };
}

export interface Theme {
  id: string;
  name: string;
  committee: string;
}

/** Shape of public/data/votes.json, as produced by tools/votes.mjs. */
export interface VotesFile {
  generatedAt: string;
  legislature: string;
  parties: string[];
  partiesSrc: SourceRef;
  themes: Theme[];
  themesSrc: SourceRef;
  sources: Source[];
  /** The stage rule (Vote.stage). */
  stageSrc?: SourceRef;
  votes: Vote[];
  /** Published votes gone from or changed in the official file (tools/votes.mjs). */
  flags?: VoteFlag[];
}

/**
 * A published vote no longer in the file, or whose result or official line changed: values as the file gives them now.
 * final-results-differ: an initiative whose final overall votes disagree (id = IniId). Sentences: core/flags/flag-catalog.ts.
 */
export interface VoteFlag {
  kind: 'vote-gone' | 'vote-changed' | 'final-results-differ';
  id: string;
  vote?: string;
  date?: string | null;
  /** The day of the official file version the earlier values came from. */
  wasDate: string | null;
  wasResult?: string | null;
  wasLine?: string | null;
  nowResult?: string | null;
  nowLine?: string | null;
}

export interface GlossaryTerm {
  term: string;
  /** Official text, word for word: paragraphs separated by a blank line, line breaks as on the page. */
  definition?: string;
  /** The page's "V. …" cross-references, as written there. */
  seeAlso?: string[];
}

export interface GlossaryFile {
  generatedAt: string;
  sources: Source[];
  src: SourceRef;
  terms: GlossaryTerm[];
}
