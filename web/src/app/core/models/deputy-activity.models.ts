import { Source, SourceRef } from './party.models';
import { Position } from './vote.models';

export interface SharedInitiative { iniId: string; type: string; number: string; title: string; url: string }

export interface Question {
  id: string;
  kind: string;
  number: string;
  subject: string | null;
  date: string | null;
  /** Official document (PDF) of the question. */
  file: string | null;
  recipients: { name: string | null; sent: string | null; answers: string[]; extended: boolean; withdrawn: boolean }[];
  /** null = not yet in the Perguntas e Requerimentos file. */
  answered: boolean | null;
}

export interface Speech {
  id: string; date: string | null; type: string | null; subject: string | null; summary: string | null;
  dar: { number: string; pages: string | null; url: string | null } | null;
}

export interface Hearing { kind: string; id: string; number: string | null; date: string | null; subject: string | null; committee: string | null; entity: string | null }

export interface DissentVote {
  voteId: string; iniId: string; type: string; number: string; title: string; date: string | null;
  position: Position; groupPosition: Position | null; result: string | null; line: string | null; url: string;
}

export interface DeputyActivity {
  generatedAt: string;
  legislature: string;
  id: string;
  name: string;
  src: {
    initiatives: SourceRef; speeches: SourceRef; questions: SourceRef; rapporteur: SourceRef;
    hearings: SourceRef; votos: SourceRef; trips: SourceRef; dissent: SourceRef; dates: string;
    /** The flag rule; absent in files written before flags existed. */
    flags?: string;
  };
  sources: Source[];
  /** Ids into SharedActivity.initiatives / .questions, most recent first. */
  initiatives: string[];
  questions: string[];
  speeches: Speech[];
  rapporteur: {
    initiatives: { iniId: string; type: string | null; number: string; title: string | null; phase: string | null; date: string | null; url: string }[];
    petitions: { id: string; number: string; subject: string | null; date: string | null }[];
    european: { id: string; reference: string | null; title: string | null; date: string | null }[];
  };
  hearings: Hearing[];
  votos: { id: string; type: string | null; number: string | null; subject: string | null; date: string | null }[];
  trips: { name: string | null; place: string | null; from: string | null; to: string | null; committee: string | null }[];
  dissent: DissentVote[];
  /** Counts that fell below half of the previous published version (tools/deputies-activity.mjs, flagsFor). */
  flags?: ActivityFlag[];
}

/** A count published as the file gives it, next to the previous one: the file may be wrong. */
export interface ActivityFlag {
  list: 'initiatives' | 'speeches' | 'questions' | 'rapporteur' | 'hearings' | 'votos' | 'trips';
  /** The previous count, from the official file version of wasDate. */
  was: number;
  now: number;
  wasDate: string | null;
}

export interface SharedActivity {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  initiatives: Record<string, SharedInitiative>;
  questions: Record<string, Question>;
}
