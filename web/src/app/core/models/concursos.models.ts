import { Source, SourceRef } from './party.models';

/** One open tender (tools/concursos.mjs, rules T1–T7 in tools/lib/concursos.mjs). Days are "AAAA-MM-DD". */
export interface Tender {
  /** The notice number, "17842/2026". */
  id: string;
  published: string;
  /** The latest deadline for proposals of the notice and its changes. */
  deadline: string;
  nif: string;
  name: string;
  description: string;
  types: string[];
  model: string | null;
  /** CPV division of the first CPV ("45"). */
  division: string | null;
  /** PrecoBase when the notice gives a number; never zero for "unknown". */
  price: number | null;
  /** The notice in the Diário da República (PDF). */
  dr: string | null;
  /** The procedure documents on the buyer's platform. */
  documents: string | null;
  lots: number;
  urgent: boolean;
  /** A change notice joined it (often a later deadline). */
  changed: boolean;
  /** The buyer has an entity page. */
  page: boolean;
  /** T8: days the notice gave for proposals (PrazoPropostas); null when it gives none; absent in files before 1 Nov 2026. */
  window?: number | null;
}

/** web/public/data/concursos.json. */
export interface ConcursosFile {
  generatedAt: string;
  /** The day "open" was judged on; the site re-checks each deadline against the reader's own day. */
  asOf: string;
  /** The newest notice in the current year's file. */
  newestNotice: string | null;
  years: number[];
  rules: Record<string, string>;
  counts: { notices: number; procedures: number; changes: number; attached: number; noDeadline: number; unreadable: number };
  srcs: SourceRef[];
  /** T8: the country's median days for proposals and each listed buyer's [median, procedures], over every procedure of the files (absent before 1 Nov 2026). */
  windows?: { min: number; national: { median: number | null; p10: number | null; p90: number | null; n: number }; buyers: Record<string, [median: number, procedures: number]> };
  rows: Tender[];
  sources: Source[];
}
