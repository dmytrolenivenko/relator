import { Source, SourceRef } from './party.models';

export interface AllyCell {
  same: number;
  compared: number;
  percentage: number | null;
}

export interface Ally {
  party: string;
  all: AllyCell;
  /** Votes on initiatives authored by the Government. */
  gov: AllyCell;
  other: AllyCell;
}

export interface InitiativeAuthors {
  /** IniAutorGruposParlamentares[].GP */
  groups: string[];
  /** IniAutorOutros.nome, e.g. "Governo", "Cidadãos". */
  other: string | null;
  /** IniAutorOutros.iniAutorComissao */
  committee: string | null;
  /** IniAutorDeputados[].nome, only when no group is named. */
  deputies: string[];
}

export interface InitiativeAuthors {
  /** IniAutorGruposParlamentares[].GP */
  groups: string[];
  /** IniAutorOutros.nome, e.g. "Governo", "Cidadãos". */
  other: string | null;
  /** IniAutorOutros.iniAutorComissao */
  committee: string | null;
  /** IniAutorDeputados[].nome, only when no group is named. */
  deputies: string[];
  /** IniAutorDeputados[].idCadastro: every deputy who signed it, group initiatives too (absent in older files). */
  signers?: string[];
}

export interface Initiative {
  iniId: string;
  type: string;
  number: string;
  title: string;
  entrada: string;
  status: string | null;
  url: string;
  /** As the file states it: groups; else the other author (+ committee) and, without a group, the deputies. */
  authors: InitiativeAuthors;
  themeId: string | null;
  /** Result of the first-reading vote ("Votação na generalidade"), as in the file; null = no such vote. */
  genResult: string | null;
  /** Date of the final overall vote when approved there. */
  finalApproved: string | null;
}

export interface ProfileCounts {
  F: number; C: number; A: number; other: number; total: number;
  pct: { F: number | null; C: number | null; A: number | null; other: number | null };
}

export interface PartyActivity {
  proposals: { type: string; count: number }[];
  laws: {
    total: number;
    genVoted: number; genApproved: number; genRejected: number; genNotVoted: number;
    genPercentage: number | null;
    finalVoted: number; finalApproved: number; finalRejected: number;
    /** Published as law (DR) with no final overall vote in the file. */
    publishedNoFinal: number;
  };
  /** id null = no competent committee named. */
  themes: { id: string | null; name: string | null; count: number }[];
  allies: Ally[];
  /** Ids into ActivityFile.initiatives, most recent entry first. */
  initiatives: string[];
  latestCount: number;
  /** Projetos de lei approved at the final overall vote, most recent first. */
  approved: string[];
  /** Projetos de lei with "Lei (Publicação DR)" but no "Votação final global" vote in the file. */
  publishedNoFinal: string[];
  profile: { all: ProfileCounts; gov: ProfileCounts };
}

/** Shape of public/data/activity.json, as produced by tools/votes.mjs + lib/activity.mjs. */
export interface ActivityFile {
  generatedAt: string;
  legislature: string;
  parties: string[];
  partiesSrc: SourceRef;
  src: {
    proposals: SourceRef; laws: SourceRef; themes: SourceRef; allies: SourceRef;
    latest: SourceRef; approved: SourceRef; profile: SourceRef;
    /** Every initiative of the file (the /iniciativas page). */
    all: SourceRef;
  };
  contested: number;
  governmentVotes: number;
  sources: Source[];
  byParty: Record<string, PartyActivity>;
  /** Competent committees named on at least one initiative. */
  themes: { id: string; name: string }[];
  initiatives: Record<string, Initiative>;
  /** idCadastro → name of every signing deputy (IniAutorDeputados), for the "Deputado" filter (absent in older files). */
  deputyNames?: Record<string, string>;
}
