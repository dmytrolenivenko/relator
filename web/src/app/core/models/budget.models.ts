import { Fact, Source, SourceRef } from './party.models';

/** Millions of euros per area code ("01" … "10"), plus their sum, from one official table. */
export interface BudgetMoney {
  byArea: Record<string, number>;
  total: number;
  src: SourceRef;
}

/** How each group voted a budget law in the final overall vote (votação final global). */
export interface BudgetVote {
  law: Fact<string>;
  date: Fact<string>;
  result: Fact<string>;
  /** The official vote line, one column per line. */
  line: Fact<string>;
  /** F / A / C, or M (no single position in the line). Groups not in the line are absent. */
  positions: Record<string, 'F' | 'A' | 'C' | 'M'>;
  dissent: { name: string; party: string; position: string }[];
  /** Deputies of each group on the day of the vote (Parliament's composition file). */
  seats: Fact<Record<string, number>>;
  /** Deputies in each column; who decided = groups that abstained and, voting against, would have sunk it. */
  tally: { for: number; abstain: number; against: number; total: number; majorityAlone: boolean; decisive: string[] };
  /** The initiative's official page. */
  url: string;
}

export interface BudgetYear {
  year: number;
  /** Orçamento aprovado. Null for a budget already voted whose money the Entidade Orçamental has not published yet (vote and amendments only). */
  plan: BudgetMoney | null;
  /** Conta Geral do Estado; or, for the current year, spending to the end of `untilMonth`. Null before any is published. */
  spent: (BudgetMoney & { untilMonth: number | null }) | null;
  /** D6: spending accumulated from January to the end of each month published (only the two budgets the screen shows; absent in older files). */
  months?: (BudgetMoney & { month: number })[];
  vote: BudgetVote | null;
  /** The year's State account (Conta Geral do Estado) as Parliament voted it (tools/lib/accounts.mjs). Absent until the file has it. */
  account?: Fact<BudgetAccount> | null;
}

/** A budget with its approved money published. */
export type MoneyYear = BudgetYear & { plan: BudgetMoney };
/** The budgets with their money, oldest first: what every money reading uses (the newest voted budget may have none yet). */
export const moneyYears = (ys: readonly BudgetYear[] | null | undefined): MoneyYear[] => (ys ?? []).filter((y): y is MoneyYear => !!y.plan);

/** One vote on a State account, as published: each group's position read from the official line, in seat order. */
export interface BudgetAccountVote {
  id: string | null;
  date: string | null;
  result: string | null;
  /** The official line, one column per line; null for a vote the file gives without one. */
  line: string | null;
  positions: { code: string; vote: 'F' | 'A' | 'C' | 'X' | 'M' }[];
  dissent?: { name: string; party: string; position: string }[];
  absent?: string[];
  /** The vote's official description (descricao), word for word. */
  note?: string;
  unanimous: boolean;
}

/** Parliament's Atividades file, AtividadesGerais.Relatorios[] with Tipo "CGE". */
export interface BudgetAccount {
  year: number;
  /** Official title ("Conta Geral do Estado de 2025"). */
  title: string;
  entered: string | null;
  committee: string | null;
  rapporteurs: { name: string; party: string | null }[];
  plenary: BudgetAccountVote[];
  /** The vote on the committee's report (VotacaoRelatorio). */
  report: { date: string | null; result: string | null; note?: string } | null;
  docs: { title: string | null; type: string | null; date: string | null; url: string }[];
}

/** web/public/data/budget.json, built by tools/budget.mjs. */
export interface BudgetFile {
  generatedAt: string;
  firstYear: number;
  /** Groups in Parliament today, in the order of parties.json. */
  parties: string[];
  /** includes: the COFOG groups of the area, word for word from the EU regulation (SEC 2010). */
  areas: { code: string; name: Fact<string>; includes: Fact<string[]> }[];
  /** What each group of `includes` cost (Eurostat, central government, national accounts), same order; null = no value. */
  groupMoney: {
    year: number; byArea: Record<string, (number | null)[]>; src: SourceRef;
    /** Every Eurostat year from firstYear: history[area][group][i] is the group's euros in years[i] (null = no value). Absent in older files. */
    years?: number[]; history?: Record<string, (number | null)[][]>; historySrc?: SourceRef;
  };
  years: BudgetYear[];
  sources: Source[];
}
