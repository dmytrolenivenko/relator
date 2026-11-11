import { Source, SourceRef } from './party.models';
import { Position } from './vote.models';

export interface SharedInitiative {
  iniId: string; type: string; number: string; title: string; url: string;
  /** Date approved in the final global vote; null = not approved there; absent in files built before it. */
  finalApproved?: string | null;
  /** The initiative's vote on the generalidade (the one with the latest date), as votes.json has it; absent in files built before it. */
  vote?: SharedVote | null;
}

/** The part of a vote the deputy page shows (tools/lib/deputies-shared.mjs voteBrief); same values as votes.json. */
export interface SharedVote {
  id: string;
  result: string | null;
  general: string | null;
  finalResult: string | null;
  finalGlobal: string | null;
  unanimous: boolean;
  conflict: string | null;
  positions: Record<string, Position | null> | null;
}

export interface Question {
  id: string;
  kind: string;
  number: string;
  subject: string | null;
  date: string | null;
  /** Official document (PDF) of the question: in deputados/perguntas-documentos.json now; only files built before that carry it here. */
  file?: string | null;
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
    /** Absent in files built before these lists. */
    youth?: SourceRef; friendship?: SourceRef; delegations?: SourceRef;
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
  trips: { name: string | null; place: string | null; from: string | null; to: string | null; committee: string | null; kind?: string | null }[];
  dissent: DissentVote[];
  /** Parlamento dos Jovens sessions (absent in files built before it). */
  youth?: { date: string | null; school: string | null; district: string | null; kind: string | null; session: string | null }[];
  /** Parliamentary friendship groups. */
  friendship?: { id: string; name: string | null; role: string | null; from: string | null; to: string | null }[];
  /** Permanent delegations to international organisations, with their meetings. */
  delegations?: { name: string | null; role: string | null; meetings: { title: string | null; place: string | null; from: string | null; to: string | null }[] }[];
  /** Counts below half or above double the previous published version (tools/deputies-activity.mjs, flagsFor). */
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
  /** The parties the votes' positions are listed for (absent in files built before it). */
  voteParties?: string[];
  /** iniId → the competent committee's name (as activity.json writes it), for every initiative the deputy pages list; a missing id = none. Absent in files built before it. */
  committees?: Record<string, string>;
  initiatives: Record<string, SharedInitiative>;
  questions: Record<string, Question>;
}

/** The lists /deputados can rank by: one count each, the number of entries on the deputy's page. */
export type CountedList = 'speeches' | 'questions' | 'initiatives' | 'rapporteur' | 'dissent' | 'hearings' | 'trips' | 'votos';

/** Values computed from the lists (not a count of one list): initiatives approved, speaking days, answer wait, trip days, youth sessions. */
export type ExtraValue = 'approved' | 'speakingDays' | 'answerDays' | 'tripDays' | 'youth';

/** What /deputados can rank by: the counts and the computed values. */
export type ListedValue = CountedList | ExtraValue;

/** Shape of public/data/deputados/counts.json, as produced by tools/deputies-activity.mjs. */
export interface DeputyCounts {
  generatedAt: string;
  legislature: string;
  src: Record<CountedList, SourceRef>;
  sources: Source[];
  counts: Record<string, Record<CountedList, number>>;
  /** Each deputy's newest date in each dated list (absent in files built before it existed). */
  last?: Record<string, Partial<Record<CountedList, string>>>;
  lastSrc?: string;
  /** Each deputy's 3 most frequent initiative themes (competent committee). */
  themes?: Record<string, { name: string; n: number }[]>;
  themesRule?: string;
  /** The deputy page's comparison values: one per deputy (answerDays null without any answer). */
  extra?: Record<string, Record<ExtraValue, number | null>>;
  extraSrc?: Record<ExtraValue, SourceRef>;
}

/** One recipient of the deputies' questions (tools/lib/respostas.mjs): its name as the file writes it, and how it answered. */
export interface RecipientAnswers {
  name: string;
  /** The name starts with a Government title (Ministro/Ministra, Secretário/Secretária de Estado, Primeiro-Ministro…). */
  gov: boolean;
  /** Questions sent to it (withdrawn and returned ones left out). */
  sent: number;
  /** Of those, with the answer deadline over on the file's date. */
  due: number;
  /** Of `due`, with at least one answer. */
  answered: number;
  /** Of `due`, with no answer. */
  open: number;
  /** Median days from sending to the first answer, over the answered ones; null with none. */
  median: number | null;
}

/** deputados/respostas.json: optional, the block is not shown without it. */
export interface AnswersFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  src: SourceRef;
  /** The file's newest entry date: the day the deadlines are judged on. */
  asOf: string;
  rows: RecipientAnswers[];
}

/** One document of an answer (deputados/respostas-documentos.json), as the file links it. */
export interface AnswerDoc { to: string; date: string | null; type: string | null; url: string }

/** deputados/perguntas-documentos.json: each question's official document link, loaded only when a question list opens. */
export interface QuestionDocsFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  src: SourceRef;
  files: Record<string, string>;
}

/** deputados/respostas-documentos.json: each question's answer documents, loaded only when a question list opens. */
export interface AnswerDocsFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  src: SourceRef;
  docs: Record<string, AnswerDoc[]>;
}
