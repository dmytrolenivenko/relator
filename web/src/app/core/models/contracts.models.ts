import { Source, SourceRef } from './party.models';

/** One line of a ranking: a public body, a kind of purchase, a place, a supplier, a procedure or a month. */
export interface ContractRow {
  key: string;
  name: string;
  /** Euros (contract price). */
  amount: number;
  count: number;
  /** Small text after the name: the district of a concelho, or "34% de 384,4 M€" for direct awards. */
  note?: string;
}

export interface ContractList {
  rows: ContractRow[];
  /** Everything after the top rows, added up (for months: contracts dated in another year, in count). */
  others: { amount: number; count: number; groups: number };
  src: SourceRef;
}

/** One of the year's biggest contracts. Only contracts whose suppliers all have a NIF (no names of people). */
export interface BigContract {
  id: string;
  price: number;
  what: string;
  body: string | null;
  suppliers: string[];
  procedure: string;
  date: string | null;
  cpv: string | null;
  /** The contract on base.gov.pt. */
  url: string;
}

/** web/public/data/contratos/<ano>.json, built by tools/contracts.mjs: Portal BASE contracts of one year, added up. */
export interface ContractsYear {
  generatedAt: string;
  year: number;
  count: number;
  total: number;
  totalSrc: SourceRef;
  /** Awarded without a tender (ajuste direto). */
  noTender: { amount: number; count: number; src: SourceRef };
  procedures: ContractList;
  bodies: ContractList;
  what: ContractList & { namesSrc: SourceRef };
  places: ContractList;
  /** Suppliers without a NIF in the file (as a rule, individuals) are added up here, never named. */
  suppliers: ContractList & { individuals: { amount: number; count: number } };
  noTenderBodies: ContractList;
  /** Buyers by the money of their tenders that had a single bidder; note = "N de M concursos". */
  singleBidderBodies: ContractList;
  /** Suppliers flagged as SMEs in the contract, by their part of the price. */
  smeSuppliers: ContractList;
  months: ContractList;
  biggest: { rows: BigContract[]; src: SourceRef };
  /** Paid to suppliers flagged as SMEs in the contract. */
  sme: { amount: number; src: SourceRef };
  /** Contracts open to competition with the bidders list filled in: how many had a single bidder. */
  singleBidder: { count: number; of: number; amount: number; src: SourceRef };
  sources: Source[];
}

export interface ContractsIndex {
  years: number[];
}
