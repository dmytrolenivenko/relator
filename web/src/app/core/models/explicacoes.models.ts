/**
 * One law's explanation package (tools/explicacoes.mjs publish → web/public/ia/explicacoes.json): the simple title, the card text and the
 * six sections, written by AI from the official text. Laws outside the Vota tu pool only, for now; a law with none keeps its summary.
 */
export interface ExplicacaoItem {
  /** What the initiative would do, 4 to 22 words (aim for 8 to 14; longer is accepted when clarity needs it); the official title stays shown under it. Absent until one is written. */
  tituloSimples?: string;
  /** One sentence, the main effect (12 to 45 words). */
  cardText: string;
  hoje: string;
  oQueMudaria: string[];
  quemSeriaAfetado: string;
  porque: string;
  quando: string;
  /** Gemini's and the reviewed packages' sixth section; the Vota tu packages have `naPratica` instead. */
  oQueOTextoNaoDiz?: string;
  /** The Vota tu packages' sixth section («Na prática»): a worked example with the text's own numbers, one line per `\n`; null when no honest example exists. */
  naPratica?: string | null;
  /** The model that wrote it, the reviewer if one read it (the laws reviewed before 2026-11-18), and the day it was finished. */
  made: { by: string; reviewedBy: string | null; on: string | null };
  /** The official PDF it was made from (SHA-256); the same as the summary's, or the package is not published. */
  sha256: string | null;
}

export interface ExplicacoesFile {
  generatedAt: string;
  /** Model id → how the page names it. */
  modelLabels: Record<string, string>;
  items: Record<string, ExplicacaoItem>;
}
