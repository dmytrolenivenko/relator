import { Source, SourceRef } from './party.models';

/** One sentence of a summary and the PDF pages it cites. */
export interface ResumoSentence {
  text: string;
  pages: number[];
}

/**
 * One law's entry (tools/resumos.mjs). Shown only with `sentences` (a summary that passed every check) or `tooLong`;
 * an entry with `failed` is never shown.
 */
export interface ResumoItem {
  /** The official text link the entry was made from (IniLinkTexto). */
  link: string;
  src?: SourceRef;
  sha256: string;
  pages?: number;
  model?: string;
  modelLabel?: string;
  promptVersion?: string;
  /** The exact request sent after the PDF (page count and that text's length target). */
  instruction?: string;
  checkedAt: string;
  sentences?: ResumoSentence[];
  tooLong?: boolean;
  failed?: string[];
  /** Runs that failed the checks for these bytes (a model-made entry is tried again until MAX_ATTEMPTS). */
  attempts?: number;
}

/** web/public/data/resumos.json: AI summaries of law texts (E3), made before publication and checked in code. */
export interface ResumosFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  model: string;
  modelLabel: string;
  /** The version new summaries are made with. */
  promptVersion: string;
  /** Every system prompt a published summary was made with, word for word (each summary carries its own request, `instruction`). */
  prompts: Record<string, { system: string }>;
  src: { items: SourceRef };
  /** Initiatives whose official text Parliament has not published: no summary is possible, and the page says so. */
  noText?: string[];
  /** Initiatives the next run will try: not summarised yet (the run's cap, a limit or an outage) or failed with tries left. */
  waiting?: string[];
  /** Per law (IniId). */
  items: Record<string, ResumoItem>;
}
