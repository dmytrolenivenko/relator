import { Fact, Source } from './party.models';

/** tools/lib/amendments.mjs buckets: each a fixed list of official states (STATE_RULE in the receipt). */
export interface AmendmentCounts {
  proposed: number;
  approved: number;
  partial: number;
  rejected: number;
  notVoted: number;
  /** No state in the file yet: a budget still being voted. */
  pending: number;
  /** A state the rules did not list when this was built: counted, word for word in byState, never read as approved/rejected. Absent in older files. */
  other?: number;
}

/** One proposer row, in seat order (never a ranking). */
export interface AmendmentGroup {
  /** "CH", "PSD, CDS-PP" (joint, as the file writes it) or "deputados:PSD" (deputies signing by name, not the group). */
  key: string;
  kind: 'group' | 'joint' | 'deputies';
  parties: string[];
  counts: AmendmentCounts;
  /** Count per official state, word for word. */
  byState: Record<string, number>;
}

/**
 * One vote on an amendment as Parliament publishes it (tools/lib/amendments.mjs, votesOf): an amendment voted in parts has one per
 * part, never merged. `vote`: F, A, C, X (absent) or ? (a word the rules do not know, in `text`). `name`: a deputy listed on their own.
 */
export interface AmendmentVote {
  date: string | null;
  what: string | null;
  result: string | null;
  positions: { code: string | null; name?: string; vote: string; text?: string }[];
}

/** A request to bring the amendment to a plenary vote (Requerimento de Avocação), word for word; `approved` = the Aprovado field. */
export interface AmendmentRequest {
  date: string | null;
  title: string | null;
  note?: string;
  approved: boolean | null;
  pdf: string | null;
}

/** One amendment. The optional fields are absent in files built before they were added (30 Oct and 1 Nov 2026). */
export interface ApprovedAmendment {
  id: string;
  number: string | null;
  title: string | null;
  /** Official titles of the articles it touches. */
  about: string | null;
  /** The official state, word for word (null: none yet). */
  state: string | null;
  proposer: string;
  date: string | null;
  /** The official PDF: the only place with the amendment's text and its euros. */
  pdf: string | null;
  /** Official Tipo (Aditamento, Substituição, Eliminação…). */
  type?: string | null;
  /** Official Tema, split on ";". */
  themes?: string[];
  /** Every vote, as published; empty for one never voted (its state says why). */
  votes?: AmendmentVote[];
  /** Only when it has any. */
  requests?: AmendmentRequest[];
}
export type AmendmentRow = ApprovedAmendment;

export interface BudgetAmendments {
  year: number;
  total: Fact<AmendmentCounts>;
  groups: Fact<AmendmentGroup[]>;
  approved: Fact<ApprovedAmendment[]>;
  /** Every other amendment of the year (rejected, not voted, still to vote) is in its own file, loaded when the list opens. */
  others?: { file: string; count: number } | null;
}

/** web/public/data/orcamento-alteracoes/<ano>.json (tools/amendments.mjs): the amendments not approved, one year. */
export interface AmendmentsYearFile {
  generatedAt: string;
  legislature: string;
  year: number;
  sources: Source[];
  others: Fact<AmendmentRow[]>;
}

/** web/public/data/orcamento-alteracoes.json (tools/amendments.mjs). */
export interface AmendmentsFile {
  generatedAt: string;
  legislature: string;
  names: Record<string, string>;
  sources: Source[];
  budgets: BudgetAmendments[];
}
