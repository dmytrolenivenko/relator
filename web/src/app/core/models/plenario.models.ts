import { Source, SourceRef } from './party.models';

/** A motion, the Government programme or an interpelação (tools/lib/plenario.mjs), as the Atividades file writes it. */
export interface PlenaryMotion {
  id: string;
  /** MOC, PRG or ITG. */
  type: string;
  /** The file's own word for it (DescTipo): "Moção", "Programa do Governo", "Interpelação ao Governo". */
  kind: string | null;
  number: string | null;
  date: string | null;
  authors: string[];
  /** TipoAutor, only when there is no group in AutoresGP. */
  authorType: string | null;
  subject: string | null;
  /** Each vote: date, result, and the vote line only when the file has it (as text). */
  votes: { date: string | null; result: string | null; line: string | null }[];
  url: string | null;
}

/** An election or designation to a body (Tipo OEX). */
export interface PlenaryElection {
  id: string;
  date: string | null;
  body: string | null;
  subject: string | null;
  /** Names as the file writes them (the party only when it is in the name); never linked to anything. */
  elected: { name: string; role: string | null }[];
  note: string | null;
  url: string | null;
}

/** plenario.json (tools/influence.mjs): optional, the screens show nothing of it when it is absent. */
export interface PlenarioFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  src: { motions: SourceRef; elections: SourceRef };
  motions: PlenaryMotion[];
  elections: PlenaryElection[];
}
