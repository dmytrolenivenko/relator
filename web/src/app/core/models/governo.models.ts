import { Source, SourceRef } from './party.models';

/** The deputies' questions a post got (deputados/respostas.json, the two spellings Ministro/Ministra added). */
export interface GovAnswers { due: number; answered: number; open: number; median: number | null; names: string[] }

/** One ministry of the Government in office (tools/governo.mjs, governo.json). */
export interface Ministry {
  slug: string;
  /** «Saúde» */
  area: string;
  /** «Ministra da Saúde», as the Government's site writes it. */
  post: string;
  name: string;
  /** ISO day the holder took office. */
  since: string | null;
  /** The biography from the Government's site, paragraph by paragraph. */
  bio: string[];
  /** Earlier holders in this Government, oldest first. */
  before: { name: string; since: string | null; until: string | null }[];
  /** The ministry's page on portugal.gov.pt. */
  page: string;
  src: SourceRef;
  answers: GovAnswers | null;
  /** Committee hearings of the minister: how many, and the newest (ids of influencia.json `audicoes`). */
  hearings: { n: number; last: { id: string; date: string; committee: string; subject: string }[] };
}

export interface GovernoFile {
  generatedAt: string;
  sources: Source[];
  government: { name: string; code: string; since: string | null; page: string };
  primeMinister: { name: string; page: string; answers: GovAnswers | null; src: SourceRef };
  bills: { voted: number; approvedFinal: number; rejected: number };
  src: { ministries: SourceRef; answers: SourceRef; hearings: SourceRef; bills: SourceRef };
  ministries: Ministry[];
}
