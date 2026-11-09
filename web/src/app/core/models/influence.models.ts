import { Source, SourceRef } from './party.models';

/** Who spoke, by a fixed rule on titles and words (tools/lib/influence.mjs GROUP_RULE): a filter, never a judgement. */
export type HearingGroup = 'governo' | 'peticao' | 'externo' | 'outros';

/** One hearing (Audição: a committee calls someone) or audience (Audiência: someone asks to be received). tools/lib/influence.mjs `hearings`. */
export interface Hearing {
  /** IDAudicao / IDAudiencia: also the official page's BID. */
  id: string;
  /** NumeroAudicao / NumeroAudiencia, e.g. "12-COFAP-XVII". */
  n: string;
  date: string | null;
  /** Committee code from the number; null when the file gives it no name. */
  c: string | null;
  /** Entidades, split on ";", word for word. */
  who: string[];
  subject: string;
  /** The group (GROUP_RULE). */
  g: HearingGroup;
  /** Audiências only: Concedida, as in the file ("Concedida", "Em apreciação"). */
  status?: string | null;
  /** Initiatives (IniId) whose committee record cites this hearing's id. */
  ini: string[];
}

export interface OpinionEntry { who: string; date: string; url?: string }

/** Opinions one committee asked for and received on one initiative. */
export interface Opinions {
  ini: string;
  committee: string | null;
  asked: OpinionEntry[];
  got: OpinionEntry[];
}

/** An initiative in apreciação pública. */
export interface Consultation {
  ini: string;
  committee: string | null;
  from: string | null;
  to: string | null;
}

/** Where an initiative is (tools/lib/stages.mjs STAGE_RULE): its words, how it ended (null = still on its way) and the date. */
export interface InitiativeStage { label: string; end: 'publicada' | 'rejeitada' | 'retirada' | 'nao-admitida' | 'caducada' | null; date: string | null; /** The step reached (0-based) of the route's n steps; absent in files made before it was kept. */ i?: number; n?: number }

export interface InfluenceInitiative { type: string; number: string; title: string; url: string; stage?: InitiativeStage; /** Who proposed it (groups, else the other author); absent in older files. */ authors?: string[] }

/** A committee document that shows how a law's text changed (tools/lib/law-outcome.mjs CHANGE_RULE). */
export interface LawChange { kind: 'alteracao' | 'substituicao' | 'comparativo' | 'final' | 'redacao'; title: string; date: string | null; url: string; parties?: string[] }
/** A written contribution to a committee (CONTRIBUTION_RULE): the title as the file writes it. */
export interface LawContribution { title: string; date: string | null; url: string; spontaneous?: boolean }
/** A plenary vote in a deciding phase (LAW_VOTE_RULE): each group's position, F / A / C / X / M. */
export interface LawVote { id: string; phase: string; date: string | null; result: string | null; unanimous?: boolean; positions?: Record<string, 'F' | 'A' | 'C' | 'X' | 'M'> }
/** The diploma a law became (DIPLOMA_RULE): "Lei" "64/2026", published in the Diário da República. */
export interface LawDiploma { type: string; number: string; date?: string | null; url?: string | null }
export interface LawOutcome { diploma?: LawDiploma; changes?: LawChange[]; contributions?: LawContribution[]; votes?: LawVote[] }

/** Parliament's open-data catalogue, checked on every run (CATALOGUE_RULE): new datasets are the lobbying law's lists arriving. */
export interface CatalogueWatch { checkedAt: string; pages?: string[]; unknown?: string[]; error?: string }

/** Shape of public/data/influencia.json (tools/influence.mjs). */
export interface InfluenceFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  src: Record<'audicoes' | 'audiencias' | 'groups' | 'committees' | 'opinions' | 'consultations' | 'initiatives' | 'stages' | 'changes' | 'contributions' | 'votes' | 'diplomas' | 'catalogue', SourceRef>;
  /** The groups with seats today, in the register's order: the columns of a vote bar. */
  parties: string[];
  /** Per law (IniId): the law it became, how its text changed, who wrote in, how each group voted. */
  outcome: Record<string, LawOutcome>;
  catalogue: CatalogueWatch;
  /** Every initiative of the legislature, hearing record or not (standingCounts): what Leis and Em discussão are "of". Absent in a file written before it existed. */
  counts?: { initiatives: number; laws: number; resolutions: number; onItsWay: number };
  /** Committee code → official name. */
  committees: Record<string, string>;
  initiatives: Record<string, InfluenceInitiative>;
  audicoes: Hearing[];
  audiencias: Hearing[];
  opinions: Opinions[];
  consultations: Consultation[];
  /** Hearings an initiative cites that the Atividades file does not carry (date only). */
  unmatched: Record<string, { kind: 'audicao' | 'audiencia'; id: string; date: string | null }[]>;
  unreadable?: { kind: string; id: string | null; why: string }[];
}

/** A declared amount, in euros: one value, or a range (either end may be open). */
export interface Money { abs?: number; min?: number; max?: number }

/** One organisation of the EU Transparency Register with its head office in Portugal (tools/lib/influence.mjs `parseEuRegister`). */
export interface EuRegistrant {
  id: string;
  name: string;
  acronym: string | null;
  form: string | null;
  web: string | null;
  category: string;
  registered: string | null;
  updated: string | null;
  represents: string | null;
  interests: string[];
  levels: string[];
  people: number | null;
  fte: number | null;
  /** People with European Parliament access passes. */
  ep: number | null;
  year: { from: string | null; to: string | null } | null;
  costs: Money | null;
  budget: Money | null;
  revenue: Money | null;
  intermediaries: { name: string; cost: Money | null }[];
  clients: { name: string; revenue: Money | null; about: string | null }[];
  funding: string[];
  grants: { from: string; amount: Money | null }[];
}

/** Shape of public/data/registo-ue.json (tools/eu-register.mjs). */
export interface EuRegisterFile {
  generatedAt: string;
  sources: Source[];
  src: SourceRef;
  /** Organisations in the whole register. */
  total: number;
  /** Portuguese entries in the "Self-employed individuals" category, left out. */
  individuals: number;
  rows: EuRegistrant[];
}
