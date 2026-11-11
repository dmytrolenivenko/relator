import { Fact, Source, SourceRef } from './party.models';
import { Vote } from './vote.models';

/** A projeto or proposta de lei approved in the final overall vote ("votação final global"). */
export interface ApprovedInitiative {
  iniId: string;
  type: Fact<string>;
  /** e.g. "20/XVII" — unique only together with the type. */
  number: string;
  numberSrc: SourceRef;
  /** Official title, word for word. */
  title: Fact<string>;
  authors: Vote['authors'];
  /** The competent committee, as the vote row has it (tools/summary.mjs); absent in files built before it. */
  theme?: Vote['theme'];
  /** Date of that final overall vote (ISO). */
  finalDate: Fact<string>;
  finalResult: Fact<string | null>;
  /** The initiative's official page. */
  link: string;
}

/** One option of the /votacoes theme filter, with the number of votes it shows for type "Todas". */
export interface ThemeCount {
  /** Committee id; null = no competent committee (the filter's "none"). */
  id: string | null;
  /** Official committee name, exactly as in votes.json; null for no committee. */
  name: string | null;
  src: SourceRef;
  count: Fact<number>;
}

/** Shape of public/data/summary.json, as produced by tools/summary.mjs: what the home page shows, small. */
export interface SummaryFile {
  generatedAt: string;
  legislature: string;
  numbers: {
    /** First-reading votes, the same count as /votacoes. */
    votes: Fact<number>;
    /** Projetos and propostas de lei approved in the final overall vote. */
    approved: Fact<number>;
    /** Votes not flagged unanimous, the same count as the party pages. */
    contested: Fact<number>;
    /** Seats counted. */
    seats: Fact<number>;
    /** Parties in the parliamentary list. */
    parties: Fact<number>;
  };
  /** Party codes, official order (the columns of every vote). */
  parties: string[];
  partiesSrc: SourceRef;
  /** The newest first-reading votes, rows exactly as in votes.json. */
  latestVotes: Vote[];
  latestVotesSrc: SourceRef;
  /** The 10 newest contested first-reading votes, the home page's question deck. Absent in a file written before it existed. */
  deckVotes?: Vote[];
  deckVotesSrc?: SourceRef;
  recentlyApproved: ApprovedInitiative[];
  recentlyApprovedSrc: SourceRef;
  /** Permanent committees in official order, then "no committee" (when any vote has none). */
  themes: ThemeCount[];
  themesSrc: SourceRef;
  sources: Source[];
}
