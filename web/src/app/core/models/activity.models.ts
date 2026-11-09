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

/**
 * Where an initiative is on its route (tools/lib/stages.mjs), short form: what every list shows.
 * The whole route, phase by phase, is in percurso.json (PercursoFile).
 */
export interface Stage {
  /** The words shown, e.g. "Em especialidade", "Rejeitada na generalidade". */
  label: string;
  /** How it ended; null = still on its way. */
  end: 'publicada' | 'rejeitada' | 'retirada' | 'nao-admitida' | 'caducada' | null;
  /** The stage reached (0-based) of the route's n stages. */
  i: number;
  n: number;
  /** Ended: the day it ended. On its way: the day of its last phase. */
  date: string | null;
  /** The rule, attached when the file loads (votes.service / activity.service): not in the JSON. */
  src?: SourceRef;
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
  /** Where it is on its route (absent in files built before the Percurso). */
  stage?: Stage | null;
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
    /** The stage rule (Initiative.stage). */
    stage?: SourceRef;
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

/**
 * Shape of public/data/percurso.json (tools/votes.mjs, section 4b): every phase of every initiative.
 * e = [date, official phase name, stage index into its route (-1: a name the rule does not know), votes];
 * a vote = [vote id, result, positions (one letter per party in `parties` order: F C A X M, "-" = not in the line), unanime 0/1].
 */
export type PercursoVote = [id: string, result: string | null, positions: string | null, unanime: 0 | 1];
/** A committee vote (IniEventos[].Comissao[].Votacao[]): never on /votacoes, in Vota tu or in any party count. */
export type PercursoCommitteeVote = [id: string, result: string | null, positions: string | null, unanime: 0 | 1,
  committee: string | null, description: string | null, date: string | null];
/** e[4]: the phase's committee votes (absent when it has none, and in files built before them). */
export type PercursoEvent = [date: string | null, fase: string, stage: number, votes: PercursoVote[], committee?: PercursoCommitteeVote[]];
/** A rapporteur: [official deputy id (null: none in the file), name, group, committee], as the file writes them. */
export type PercursoRapporteur = [id: string | null, name: string, party: string | null, committee: string | null];
/**
 * An initiative debated together with this one: [id, author] when it is published here (type, number, title and stage
 * come from activity.json), else [id, author, type, number, title], as the file writes them.
 */
export type PercursoJoint = [id: string, author: string | null, type?: string | null, number?: string | null, title?: string | null];

export interface PercursoFile {
  generatedAt: string;
  legislature: string;
  parties: string[];
  /** Stage key → its name. */
  stages: Record<string, string>;
  /** Route → its stage keys, in order. */
  routes: Record<string, string[]>;
  src: SourceRef;
  voteSrc: SourceRef;
  /** Absent in files built before committee votes, rapporteurs and joint initiatives were read. */
  committeeVoteSrc?: SourceRef;
  rapporteurSrc?: SourceRef;
  jointSrc?: SourceRef;
  sources: Source[];
  initiatives: Record<string, { r: string; e: PercursoEvent[]; rel?: PercursoRapporteur[]; j?: PercursoJoint[] }>;
}
