import { ListRow, ListRowFact } from '../../shared/list-row/list-row';
import { MoneyWord } from '../../shared/list-row/row-num';

/** What one row of a money list says, in the page's own words; erRow turns it into a row of the shared list (vp-list-row). */
export interface ErRowIn {
  key: string;
  /** What it is (a contract's object, a project's name, a name in a ranking). */
  title: string;
  /** Our page of it; null: the row has none (its official page is `official`). */
  link?: string[] | null;
  linkQuery?: Record<string, string>;
  official?: { href: string; label: string }[];
  /** The day that places the row (ISO): the contract's date, or the day it ends. */
  date?: string | null;
  /** The bold start of the kicker line (the way it was awarded, the kind) and what follows it. */
  id: string;
  parts?: string[];
  /** The muted line under the title: with whom (the other side's name). */
  sub?: string | null;
  /** The one number and what it is the amount of. */
  euros: number | null;
  word: MoneyWord;
  /** The opened part: a sentence, and the facts (names that have a page of ours link to it). */
  text?: string | null;
  facts?: ListRowFact[];
}

/** One contract, project or ranked name as a row of the shared list: the number is the amount, the rest opens in place. */
export function erRow(i: ErRowIn): ListRow {
  return {
    key: i.key, link: i.link ?? null, ...(i.linkQuery ? { linkQuery: i.linkQuery } : {}),
    official: i.official ?? [], date: i.date ?? null,
    kicker: { id: i.id, idTitle: null, parts: i.parts ?? [], flag: null },
    title: i.title, more: 0, sub: i.sub ?? null, label: null,
    num: { kind: 'money', amount: i.euros == null ? null : { abs: i.euros }, word: i.word },
    open: { kind: 'org', text: i.text ?? null, tags: [], facts: i.facts ?? [] }
  };
}

/** A name as a fact of the opened part: a link to its page of ours when it has one (a NIF), else plain. */
export const nameFact = (label: string, name: string, nif: string | null | undefined): ListRowFact =>
  nif ? { label, value: name, link: ['/entidade', nif] } : { label, value: name };
