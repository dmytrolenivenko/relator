import { Source, SourceRef } from './party.models';

/** One candidacy on one line: v places it on the strip (null = too few cases), text is the sentence shown, n the cases behind it. */
export interface CofreCell { v: number | null; text: string; n: number; axis?: string }

/** One of the 8 lines of the public party dossier (dossie/tools/cofre/publico.mjs). */
export interface CofreLine {
  id: string;
  q: string;
  /** One fixed sentence of context, the same for every party (who the line favours), shown when the line is opened. */
  note?: string;
  /** Strip ends (null on «lado», whose ends are the topic's own two sides). */
  lo: string | null;
  hi: string | null;
  scale?: 'log';
  /** An AI reading is part of the number. */
  ai: boolean;
  rule: string;
  src: SourceRef;
  by: Record<string, CofreCell>;
}

/** One of the 9 dividing topics: each candidacy's mean vote from −1 (side a) to +1 (side b). */
export interface CofreAxis { id: string; label: string; a: string; b: string; n: number; by: Record<string, number | null> }

/** cofre.json: optional; the party page shows no dossier when it is absent. */
export interface CofreFile {
  generatedAt: string;
  units: string[];
  /** Party code → candidacy (PSD and CDS-PP → AD). */
  unitOf: Record<string, string>;
  sources: Source[];
  axes: CofreAxis[];
  lines: CofreLine[];
}
