import { Source, SourceRef } from './party.models';

/**
 * Shapes of web/public/derived/*.json, built by tools/derived.mjs (docs/build-spec-dinheiro.md §6).
 * Euros are unrounded in the files and rounded to the cent when shown. Dates are ISO yyyy-mm-dd.
 */
export type Eur = number;

/** A rule: a SourceRef with the rule always set, and the year of the file it was read from when there is one. */
export interface Rule extends SourceRef {
  rule: string;
  year?: number;
}

export interface DerivedIndex {
  generatedAt: string;
  /** Day of the newest BASE file the data was built from. */
  asOf: string;
  builtAt: string;
  years: number[];
  /** Number of entity pages. */
  pages: number;
  /** Publication day (dados.gov.pt) of every source, by receipt id without the hash ("base-2025"). */
  sourceDates: Record<string, string>;
  counts: Record<string, { contracts: number; repeated: number }>;
  constants: Record<string, unknown>;
  sources: Source[];
  /** Field order of an Agenda row (agenda/index.json carries its own copy). */
  rowFields?: string[];
}

/* ---------------- Entity pages (M2) ---------------- */

export interface Counterpart {
  nif: string | null;
  /** Null for the removed-on-request line; a counterpart in a non-page range is never in a list. */
  name: string | null;
  /** True when the counterpart has its own page. */
  linked: boolean;
  contracts: number;
  euros: Eur;
  removed?: boolean;
}

export interface ClosingLines {
  /** Pageable counterparts beyond the listed ones that have no page of their own (under the page minimum). */
  belowMinimum: { entities: number; contracts: number; euros: Eur };
  /** Pageable counterparts beyond the listed ones that do have a page. */
  more: { entities: number; contracts: number; euros: Eur };
  /** Counterparts in a person/other range: never named. */
  nonPageRange: { contracts: number; euros: Eur };
  /** Suppliers with no NIF in the file (buyer view only). */
  noNifSupplier: { contracts: number; euros: Eur };
  /** Counterparts removed on request (R19). */
  removed: { contracts: number; euros: Eur };
}

export interface ContractRow {
  id: string;
  /** The full precoContratual of the contract. */
  euros: Eur;
  date: string | null;
  procedure: string;
  framework: string | null;
  cpv8: string | null;
  cpvName: string | null;
  object: string | null;
  objectOmitted: boolean;
  counterpart: Counterpart;
  /** Other suppliers of the same contract (consortium), when the counterpart is only the first of several. */
  coSuppliers?: number;
  url: string;
  /** v1.2: present only when the modifications file has this contract (tools/lib/entities.mjs, the B10 "last modification" rule). */
  modifications?: { count: number; initial: Eur; price: Eur; date: string | null; ground: string | null; year: number; src: Rule };
  /** The framework agreement's name as the file writes it (DescrAcordoQuadro), beside its number. Absent in files built before 1 Nov 2026. */
  frameworkName?: string;
  /** The tender documents (linkPecasProc), only a plain http(s) address. */
  documents?: string;
  /** How it ended, when resolved, revoked, annulled or refused a visa: the official term (tipoFimContrato). */
  ended?: string;
}

/** Contracts resolved, revoked, annulled or refused a visa (tipoFimContrato), counted by the official term; the biggest listed. */
export interface TerminatedView {
  contracts: number;
  terms: { term: string; contracts: number; euros: Eur }[];
  rows: ContractRow[];
  src: Rule;
}

/** v1.1: a buyer's direct awards (no framework) by the exact text of the legal ground (fundamentacao). */
export interface GroundsView {
  rows: { text: string; contracts: number; euros: Eur }[];
  others: { kinds: number; contracts: number; euros: Eur };
  src: Rule;
}

export interface SideView {
  perYear: { year: number; contracts: number; euros: Eur; counterparts: number; src: Rule }[];
  counterpartsCount: number;
  counterparts: Counterpart[];
  closing: ClosingLines;
  biggest: ContractRow[];
  recent: { id: string; euros: Eur; published: string; counterpartNif: string }[];
  /** Direct awards without frameworks: buyer view since v1, supplier view since v1.1. */
  directAward?: { contracts: number; ofContracts: number; euros: Eur; ofEuros: Eur; share: number; src: Rule };
  /** Buyer view only: contracts under the small-contract value, beside the direct-award share. */
  small?: { contracts: number; ofContracts: number; limit: number; src: Rule };
  /** Buyer view only (v1.1): «Porque sem concurso». */
  noTenderGrounds?: GroundsView;
  /** Buyer view only (1 Nov 2026): of the competitive contracts (no direct award, no framework) that give a criterion, those awarded on price alone. */
  priceOnly?: { contracts: number; ofContracts: number; euros: Eur; ofEuros: Eur; src: Rule };
  /** Both views (1 Nov 2026): contracts resolved, revoked, annulled or refused a visa. */
  terminated?: TerminatedView;
  /** The markets (CPV divisions) with most euros on this side: up to 5, and how many there are in all. */
  topCategories?: { count: number; rows: { division: string; name: string; contracts: number; euros: Eur }[] };
  /** Contracts of this side that end in the Agenda's window and are not renewed: all of them counted, the next few listed. */
  ending?: EntityEnding;
}

export interface EntityEnding {
  contracts: number;
  euros: Eur;
  rows: { id: string; euros: Eur; end: string; kind: number; holders: number; other: [nif: string, name: string, page: 0 | 1]; object: string | 0 | null }[];
}

export interface Entity {
  nif: string;
  name: string;
  /** The buyer's type as SIOE classifies it (absent when SIOE was off in the build, or the page has no buyer side). */
  buyerType?: { key: string; label: string };
  supplier?: SideView;
  buyer?: SideView;
  /** D4: the EU funds received by this NIF (absent when it has none, or when the build's funds stage did not run). */
  funds?: EntityFunds;
  /** D4: a page for a funds recipient with no page from the contracts (no supplier or buyer side): it shows the funds only. */
  fundsOnly?: boolean;
  /** Receipt ids (as keyed in the file's sources) of the zips behind the page. */
  sources: string[];
}

/** D4 (tools/lib/fundos.mjs, rules F1–F4): PRR as final or direct beneficiary, PT2030 as beneficiary; euros, the biggest items first. */
export interface EntityFunds {
  prr?: {
    contracted: number; paid: number; projects: number;
    /** F5 over all its projects, on the day the project list refers to (absent in builds before 1 Nov 2026). */
    timing?: FundsTiming & { asOf: string | null };
    top: { code: string; name: string | null; investment: string | null; contracted: number; paid: number; project?: PrrProject }[];
    src: SourceRef; names: SourceRef; project?: SourceRef; dates?: SourceRef;
  };
  pt2030?: {
    approved: number; paid: number; operations: number;
    /** F7: eligible cost approved and executed, execution in % (absent in builds before 1 Nov 2026; null when nothing approved). */
    costApproved?: number; costExecuted?: number; execution?: number | null;
    top: { code: string; name: string; programme: string; funds: string[]; state: string; approved: number; paid: number; costApproved?: number; costExecuted?: number; execution?: number | null }[];
    src: SourceRef; exec?: SourceRef;
  };
}

/** F5: projects finished (of them after the planned end) and not finished (of them past it). */
export interface FundsTiming { finished: number; late: number; open: number; overdue: number }

/** F6 + F5: the whole PRR project (its approved and paid, a loan or a grant) and its dates; `late` only when it is so, with the days. */
export interface PrrProject { approved: number; paid: number; loan: boolean; plan: string | null; end: string | null; late?: 'late' | 'overdue'; days?: number }

/** derived/fundos.json: the country's EU funds; `top`: [nif, name, committed, paid, has a page (1/0)], most paid first. */
export interface FundosFile {
  generatedAt: string;
  rules: Record<string, string>;
  prr: {
    contracted: number; paid: number; projects: number; recipients: number; asOf: string | null; others: { count: number; contracted: number; paid: number }; top: [string, string, number, number, number][]; src: SourceRef;
    /** F5/F6 over the whole project list (absent in builds before 1 Nov 2026). */
    timing?: FundsTiming & { asOf: string | null; projects: number; approved: number; paid: number; loans: number; loanEuros: number; src: SourceRef };
    /** F8: by head office (absent without SIOE). */
    sede?: { municipios: number; national: PrrSede | null; unattributed: (PrrSede & { why: string })[] };
  };
  pt2030: {
    approved: number; paid: number; operations: number; recipients: number; asOf: string | null; others: { count: number; approved: number; paid: number }; top: [string, string, number, number, number][]; src: SourceRef;
    /** F7 (absent in builds before 1 Nov 2026). */
    costApproved?: number; costExecuted?: number; execution?: number | null; exec?: SourceRef;
  };
  named: string;
  sources: Source[];
}

export interface EntityShard {
  shard: string;
  generatedAt: string;
  asOf: string;
  sources: Source[];
  entities: Record<string, Entity>;
}

/** entidades-lista.json: the directory (/empresas). A row: [nif, name, buyer contracts, buyer euros, supplier contracts, supplier euros,
 *  buyer direct-award % (-1 under the minimum), supplier direct-award %, buyer type index (-1 none), ministry index (-1), kind of unit index (-1)]. */
export type EntidadeRow = [nif: string, name: string, bc: number, be: number, sc: number, se: number, bd: number, sd: number, type: number, ministry: number, unit: number,
  /** D4: EU funds paid and committed (0 without funds; absent in files built before them). */
  fundsPaid?: number, fundsCommitted?: number];
export interface EntidadesLista {
  generatedAt: string;
  asOf: string;
  years: number[];
  min: number;
  types: { key: string; label: string }[];
  ministries: string[];
  units: string[];
  withTypes: boolean;
  /** D4: the two fund columns are filled (the build's funds stage ran). */
  withFunds?: boolean;
  rows: EntidadeRow[];
  sources: Source[];
}

/** One role's counts over ALL rows (entidades-top.json): rows, per ministry, per kind of unit, outside SIOE. */
export interface EntidadesTopCounts { n: number; min: number[]; unit: number[]; fora: number; }

/** entidades-top.json: the head of the list (the biggest rows of every role) and the counts of all of it, so /entidades paints before the full list arrives. */
export interface EntidadesTop extends EntidadesLista {
  /** Rows in the full list. */
  total: number;
  /** Per role ('', compra, vende, fundos). */
  by: Record<string, EntidadesTopCounts>;
  /** Share of the value held by the 10 biggest, per role (null when not shown). */
  conc: Record<string, number | null>;
}

/** [nif, name] of every page. */
export type EntityIndex = [string, string][];

export interface EntityIndexFile {
  generatedAt: string;
  entities: EntityIndex;
}

/* ---------------- Barómetro (M1) ---------------- */

export interface BarometroSrc extends Rule {
  year: number;
}

interface ItemBase {
  id: string;
  rule: string;
  years: number[];
  src: BarometroSrc[];
}

export interface B1Item extends ItemBase {
  id: 'B1';
  levels: number[];
  families: { key: 'direct' | 'consulta' | 'concurso'; label: string }[];
  values: { year: number; family: string; level: number; below: number; above: number }[];
  headline: { level: number; family: string; ratioMin: number; ratioMax: number; stable: boolean };
}

export interface B2Item extends ItemBase {
  id: 'B2';
  values: { year: number; category: 'goods' | 'services' | 'works'; label: string; n: number; direct: number; euros: Eur; directEuros: Eur }[];
}

export interface B3Item extends ItemBase {
  id: 'B3';
  small: number;
  giant: number;
  values: { year: number; contracts: number; euros: Eur; small: number; smallEuros: Eur; giant: number; giantEuros: Eur }[];
}

export interface B4Item extends ItemBase {
  id: 'B4';
  rows: { division: string; name: string; month: number; years: { year: number; n: number; monthN: number; counted: boolean }[] }[];
}

export interface B6Cell { key: string; name: string; leads: number; withSuccessor: number; sameSupplier: number; firstOpenless: number }
export interface B6Item extends ItemBase {
  id: 'B6';
  asOf: string;
  total: { leads: number; withSuccessor: number; sameSupplier: number; firstOpenless: number };
  divisions: B6Cell[];
  codes: B6Cell[];
}

export interface B7Item extends ItemBase {
  id: 'B7';
  minProcedures: number;
  values: { year: number; division: string; name: string; procedures: number; single: number }[];
}

export interface Spread { n: number; median: number | null; p90: number | null }
export interface B8Item extends ItemBase {
  id: 'B8';
  minN: number;
  values: { division: string; name: string; decide: Spread; publish: Spread }[];
}

export interface B9Item extends ItemBase {
  id: 'B9';
  minN: number;
  values: { division: string; name: string; n: number; framework: number; centralised: number; eco: number }[];
}

export interface B10Item extends ItemBase {
  id: 'B10';
  values: { year: number; rows: number; withMod: number; exceeds: Eur | number; exceedsEuros: Eur; above50: number; atLeast50: number; exactly50: number }[];
  grounds: { year: number; rows: number; grounds: { text: string; rows: number }[] }[];
}

/** B11–B15: docs/build-spec-dinheiro-addendum-b11-b14.md. Older files, built before them, simply do not carry these items. */
export interface B11Item extends ItemBase {
  id: 'B11';
  lagDays: number;
  minN: number;
  values: {
    year: number; partYear: boolean; contracts: number; euros: Eur; noPublished: number; negative: number;
    afterYear: { n: number; euros: Eur }; afterEnd: { n: number; euros: Eur; of: number };
    lag: { n: number; median: number | null; p75: number | null; p90: number | null; over: number };
    divisions: { division: string; name: string; contracts: number; late: number; lateEuros: Eur }[];
  }[];
}

export interface B12Cell { key: string; label: string; contracts: number; timed: number; within: number; median: number | null; p75: number | null; termWith: number; termLonger: number; termDouble: number }
export interface B12Item extends ItemBase {
  id: 'B12';
  within: number;
  minN: number;
  values: { year: number; withMod: number; unmatched: number; negative: number; noDate: number; cells: B12Cell[] }[];
}

export interface B13Cell { year: number; division: string; bucket: string; n: number; atBase: number; above: number; median: number | null; p25: number | null; p75: number | null }
export interface B13Item extends ItemBase {
  id: 'B13';
  minN: number;
  buckets: { key: string; label: string }[];
  population: { year: number; singleProcedures: number; withBase: number; used: number }[];
  divisions: Record<string, string>;
  values: B13Cell[];
}

export interface B14Line { n: number; euros: Eur }
export interface B14Cell {
  key: string; label: string; contracts: number; euros: Eur;
  ended: B14Line; noTerm: B14Line; implausible: B14Line; future: B14Line; later: B14Line;
  byYear: { year: number; n: number; euros: Eur }[];
}
/** B14: the close a contract reports (dataFechoContrato) against its planned end, per file year; every reported close in one line. */
export interface B14Closes {
  rule: string;
  lateDays: number;
  values: { year: number; withEnd: number; reported: number; apart: number; before: number; within: number; after: number; median: number | null }[];
  src: BarometroSrc[];
}
export interface B14Item extends ItemBase {
  id: 'B14';
  asOfYear: number;
  termMaxDays: number;
  minN: number;
  cells: B14Cell[];
  /** Absent in files built before 1 Nov 2026. */
  closes?: B14Closes;
}

/** B16: contracts with competition (no direct award, no framework) by award criterion: price alone or several factors. */
export interface B16Line { n: number; euros: Eur }
export interface B16Item extends ItemBase {
  id: 'B16';
  minN: number;
  criteria: { key: 'price' | 'multi'; label: string }[];
  values: { year: number; division: string; name: string; contracts: number; euros: Eur; price: B16Line; multi: B16Line; none: B16Line; mixed?: B16Line }[];
}

export interface B15Window { back: number; election: boolean; from: string; to: string; contracts: number; euros: Eur; nonFramework: number; direct: number; small: number }
export interface B15Item extends ItemBase {
  id: 'B15';
  windowDays: number;
  municipalities: number;
  elections: { date: string; year: number; url: string; windows: B15Window[]; context: { date: string; title: string }[] }[];
}

export interface BarometroFile {
  generatedAt: string;
  asOf: string;
  sourceDates: Record<string, string>;
  /** `modifications`: the contract years B10/B12 read (2022–26 since 1 Nov 2026; absent before, when they were the display years). */
  years: { display: number[]; read: number[]; modifications?: number[] };
  items: { B1: B1Item; B2: B2Item; B3: B3Item; B4: B4Item; B6: B6Item; B7: B7Item; B8: B8Item; B9: B9Item; B10: B10Item; B11?: B11Item; B12?: B12Item; B13?: B13Item; B14?: B14Item; B15?: B15Item; B16?: B16Item };
  sources: Source[];
}

/* ---------------- Agenda (M3) ---------------- */

/** Positions in an Agenda row, in order (also written in agenda/index.json as `rowFields`). */
export const AGENDA_ROW_FIELDS = ['id', 'buyer', 'holders', 'euros', 'end', 'kind', 'procedure', 'cpv8', 'bare', 'places', 'renewedBy', 'object'] as const;

/**
 * kind: 0 concurso, 1 consulta prévia, 2 ajuste direto, 3 outro. `procedure` is a position in AgendaIndex.procedures (the label as BASE writes it),
 * `places` are positions in AgendaIndex.places. object: text, null (none), or 0 (omitted, R15).
 */
export type AgendaRow = [
  id: string, buyer: string, holders: string[], euros: Eur, end: string, kind: number, procedure: number,
  cpv8: string, bare: 0 | 1, places: number[], renewedBy: string | null, object: string | 0 | null
];

export interface AgendaIndex {
  generatedAt: string;
  asOf: string;
  rowFields: string[];
  /** Shard files: { slug, label (the district as BASE writes it), rows }. */
  districts: { slug: string; label: string; rows: number }[];
  /** CPV divisions and 4-digit groups with official names. */
  cpv: { divisions: Record<string, string>; groups: Record<string, string> };
  /** Concelho strings that occur ("Distrito|Concelho"). */
  places: string[];
  /** Procedure labels as BASE writes them. */
  procedures: string[];
  procedureKinds: string[];
  /** The national picture before a choice (absent in an index built before rules version 4). */
  outlook?: AgendaOutlook;
  sources: Source[];
}

/** agenda/perfis.json: what a bidder weighs up beside a contract. Absent for a NIF that has no contract in the years. */
export interface AgendaProfiles {
  generatedAt: string;
  asOf: string;
  years: number[];
  /** A percentage is shown only from this many contracts; below it the counts are. */
  min: number;
  types: { key: string; label: string }[];
  /** False when the SIOE export was off in this build: no buyer has a type. */
  withTypes: boolean;
  rules: { type: string; history: string; volume: string };
  /** nif → [type index (-1 none), contracts, tender, invitation, direct, other] */
  buyers: Record<string, [number, number, number, number, number, number]>;
  /** nif → [contracts, euros]: public contracts held in the years, a joint price split equally. */
  holders: Record<string, [number, Eur]>;
  sources: Source[];
}

/** [code or slug, contracts, euros] */
export type OutlookCell = [key: string, contracts: number, euros: Eur];
export type OutlookParty = [nif: string, name: string, page: 0 | 1];
export type OutlookRanked = [nif: string, name: string, page: 0 | 1, contracts: number, euros: Eur];

/**
 * Contracts ending between `from` and `to` (build date + 30 … + 365 days) not renewed yet. `total` and `kinds` (by AgendaRow.kind)
 * count each contract once; a district's figures count every contract that names it, so they add up to more than the total.
 */
export interface AgendaOutlook {
  from: string;
  to: string;
  total: { contracts: number; euros: Eur };
  kinds: { contracts: number; euros: Eur }[];
  divisions: { code: string; name: string; contracts: number; euros: Eur; kinds: number[]; districts: OutlookCell[] }[];
  districts: { slug: string; contracts: number; euros: Eur; /** Contracts by how they were awarded (Concurso, Consulta prévia, Ajuste direto, Outro); absent before rules version 8. */ kinds?: number[]; divisions: OutlookCell[] }[];
  /** Top companies and bodies by amount: buyers by the contracts' value, holders by their equal share of it. */
  buyers: OutlookRanked[];
  holders: OutlookRanked[];
  /** The biggest buyer → holder pairs by amount (the holder's equal share): who buys from whom. Absent before rules version 8. */
  pairs?: { buyer: OutlookParty; holder: OutlookParty; contracts: number; euros: Eur; kinds: number[] }[];
  /** When the contracts end, by month, per way of awarding (contracts, euros). Absent before rules version 8. */
  months?: { month: string; contracts: number[]; euros: number[] }[];
  biggest: { id: string; euros: Eur; end: string; kind: number; cpv: string; districts: string[]; object: string | 0 | null; buyer: OutlookParty; holders: OutlookParty[] }[];
}

export interface AgendaShard {
  slug: string;
  /** nif → [name, has a page 1|0] */
  names: Record<string, [string, 0 | 1]>;
  rows: AgendaRow[];
}

/* ---------------- Categorias (plano-dinheiro M1): one market per CPV division ---------------- */

/** `ofContracts`/`ofEuros`: the contracts without a framework agreement, the base of every direct-award share (R9). */
export interface CategoryYear { year: number; contracts: number; euros: number; direct: number; directEuros: number; ofContracts?: number; ofEuros?: number; small: number }
export interface CategoryParty { nif: string; name: string; linked: boolean; contracts?: number; euros?: number }
export interface CategoryContract {
  id: string; euros: number; procedure: string; date: string | null; object: string | null; objectOmitted: boolean;
  buyer: CategoryParty; holders: CategoryParty[];
}
export interface Category {
  division: string;
  name: string;
  /** One row per year read (2024 … 2026), in year order. */
  years: CategoryYear[];
  /** Distinct supplier and buyer NIFs in the headline year (every kind, people included). */
  suppliers: number;
  buyers: number;
  /** % of the headline year's value received by the 3 companies or bodies that received most; null under N_CELL contracts. */
  topShare: number | null;
  /** % of the value in buyer–supplier pairs with at least 3 contracts together that year; null under N_CELL contracts. */
  pairsShare: number | null;
  /** Direct awards just under / just over 20 000 € (B1's band), headline year. */
  wall: { below: number; above: number };
  topSuppliers: CategoryParty[];
  otherSuppliers: { count: number; euros: number };
  topBuyers: CategoryParty[];
  biggest: CategoryContract[];
  /** Contracts of the year that got more expensive after signing (B10's rule). */
  rises?: Rises;
}
export interface CategoryFlowBuyer extends CategoryParty { contracts: number; euros: number; sellers: (CategoryParty & { contracts: number; euros: number })[]; others: { count: number; euros: number } }
export interface CategoryFlow { year: number; contracts: number; euros: number; buyers: CategoryFlowBuyer[]; others: { count: number; euros: number } }

export interface CategoriasFile {
  generatedAt: string;
  asOf: string;
  /** The year the lists, the concentration and the pairs speak of (the last full year). */
  year: number;
  years: number[];
  total: CategoryYear[];
  /** By CPV code; the page sorts. */
  divisions: Category[];
  /** The median of each rate across the divisions with enough contracts. */
  distribution: Record<'directShare' | 'topShare' | 'pairsShare' | 'growth', { n: number; p50: number | null }>;
  totalRises?: Rises;
  /** The hub's "Para onde vai o dinheiro" (year): the biggest buyers, each with its biggest sellers; the rest kept as whole totals. Absent in an older file. */
  flow?: CategoryFlow;
  rules: Record<'totals' | 'direct' | 'small' | 'wall' | 'top' | 'topShare' | 'pairs' | 'biggest', string> & { flow?: string };
  sources: Source[];
}

/* ---------------- Tutelas: who answers for the money (SIOE ministry of each buyer) ---------------- */

export interface Rises { withMod: number; exceeds: number; exceedsEuros: number }
export interface Ministry {
  name: string;
  region: 'republica' | 'acores' | 'madeira';
  years: { year: number; contracts: number; euros: number; direct: number; directEuros: number; ofContracts?: number; ofEuros?: number; bodies: number }[];
  enough: boolean;
  single: { procedures: number; single: number };
  rises: Rises;
  bodies: CategoryParty[];
  divisions: { division: string; name: string; contracts: number; euros: number }[];
  suppliers: CategoryParty[];
}
export interface Government {
  region: Ministry['region']; ministries: number; contracts: number; euros: number; direct: number; directEuros: number; ofContracts?: number; ofEuros?: number;
  years: { year: number; euros: number }[]; single: { procedures: number; single: number }; rises: Rises;
}
export interface TutelasFile {
  generatedAt: string; asOf: string; year: number; years: number[];
  ministries: Ministry[];
  governments: Government[];
  /** Buyer NIF → position in `ministries`. */
  buyers: Record<string, number>;
  rules: Record<'join' | 'totals' | 'single' | 'rises' | 'lists', string>;
  sources: Source[];
}

/* ---------------- Municípios (M5, behind VP_SIOE) ---------------- */

export interface MunicipioMetric {
  value: number | null;
  p10: number | null;
  p50: number | null;
  p90: number | null;
}

export interface Municipio {
  nif: string;
  name: string;
  contracts: number;
  euros: Eur;
  few: boolean;
  topCategories: { division: string; name: string; euros: Eur }[];
  smallShare: MunicipioMetric;
  directShare: MunicipioMetric & { of: number };
  publishDays: MunicipioMetric;
  src: Rule[];
  /** F8: PRR money of the beneficiaries whose head office is in this concelho (absent without funds or before 1 Nov 2026). */
  prr?: PrrSede & { src: SourceRef };
}

/** F8: one head-office concelho's PRR money (final or direct beneficiaries). */
export interface PrrSede { sede: string; contracted: number; paid: number; recipients: number }

export interface MunicipiosFile {
  generatedAt: string;
  asOf: string;
  municipios: Municipio[];
  distribution: Record<string, { p10: number; p50: number; p90: number }>;
  /** F8: the day of the PRR entity list, the «Nacional» line and the names left unattributed (absent without funds). */
  prrAsOf?: string | null;
  prrNational?: PrrSede | null;
  prrUnattributed?: (PrrSede & { why: string })[];
  sources: Source[];
}

/* ---------------- Painel (agenda/painel.json): the cube /mercado cross-filters in the browser ---------------- */

/**
 * The contracts that end in the Agenda's window, not renewed, as small cells: [district, division, kind, month, contracts, euros]
 * (indices into the lists below; a contract with several districts counts in each), `national` the same without the district (each
 * contract once), and the biggest contracts one row per holder: [id, buyer, holder, euros, district, division, kind, month].
 */
export interface PainelFile {
  asOf: string;
  from: string;
  to: string;
  kinds: string[];
  districts: { slug: string; label: string }[];
  divisions: { code: string; name: string }[];
  months: string[];
  cells: [d: number, div: number, k: number, m: number, contracts: number, euros: number][];
  national: [div: number, k: number, m: number, contracts: number, euros: number][];
  contracts: [id: string, buyer: number, holder: number, euros: number, d: number, div: number, k: number, m: number][];
  parties: [nif: string, name: string, page: 0 | 1][];
  sources?: Source[];
}
