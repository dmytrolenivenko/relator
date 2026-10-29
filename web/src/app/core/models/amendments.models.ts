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

export interface ApprovedAmendment {
  id: string;
  number: string | null;
  title: string | null;
  /** Official titles of the articles it touches. */
  about: string | null;
  state: string;
  proposer: string;
  date: string | null;
  /** The official PDF: the only place with the amendment's text and its euros. */
  pdf: string | null;
}

export interface BudgetAmendments {
  year: number;
  total: Fact<AmendmentCounts>;
  groups: Fact<AmendmentGroup[]>;
  approved: Fact<ApprovedAmendment[]>;
}

/** web/public/data/orcamento-alteracoes.json (tools/amendments.mjs). */
export interface AmendmentsFile {
  generatedAt: string;
  legislature: string;
  names: Record<string, string>;
  sources: Source[];
  budgets: BudgetAmendments[];
}
