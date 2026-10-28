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
  /** Orçamento aprovado. */
  plan: BudgetMoney;
  /** Conta Geral do Estado; or, for the current year, spending to the end of `untilMonth`. Null before any is published. */
  spent: (BudgetMoney & { untilMonth: number | null }) | null;
  /** D6: spending accumulated from January to the end of each month published (only the two budgets the screen shows; absent in older files). */
  months?: (BudgetMoney & { month: number })[];
  vote: BudgetVote | null;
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
  groupMoney: { year: number; byArea: Record<string, (number | null)[]>; src: SourceRef };
  years: BudgetYear[];
  sources: Source[];
}
