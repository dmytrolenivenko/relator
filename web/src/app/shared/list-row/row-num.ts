import { Stage } from '../../core/models/activity.models';
import { VoteSummaryData } from '../../core/models/vote.models';
import { DeclaredMoney, eurDeclaredShort, nf } from '../../core/format';

/**
 * The words a row's number may carry (docs/design.md §7.3, «The number of a row»): the number and ONE word, no glyph. A producer picks
 * a word from this list, it never types a unit; the same thing is called the same everywhere («ouvidos» for laws and hearings alike).
 */
export type RowWord = 'ouvido' | 'votação' | 'nome' | 'dia' | 'pessoa';
export const ROW_WORDS: Record<RowWord, [one: string, many: string]> = {
  ouvido: ['ouvido', 'ouvidos'],
  votação: ['votação', 'votações'],
  nome: ['nome', 'nomes'],
  dia: ['dia', 'dias'],
  pessoa: ['pessoa', 'pessoas']
};

/** What a money number is the amount of; `sem valores` is the register saying nothing (the amount is then null, drawn «—»). */
export type MoneyWord = 'custos' | 'orçamento' | 'receitas' | 'sem valores' | 'valor' | 'contratado' | 'aprovado';

/**
 * The one number of a row (docs/design.md §7.3): the vote's result, the step reached, a count with its word (heard, votes, names,
 * days left to comment, people), an amount with what it is, or a result word.
 */
export type RowNum =
  | { kind: 'vote'; vote: VoteSummaryData; tone: '' | 'ok' | 'no'; label: string }
  | { kind: 'step'; stage: Stage | null }
  | { kind: 'count'; n: number; word: RowWord }
  | { kind: 'money'; amount: DeclaredMoney | null; word: MoneyWord }
  | { kind: 'result'; text: string; tone: '' | 'ok' | 'no' };

/** The text of a count: «12 ouvidos». */
export const rowCountText = (n: number, word: RowWord): string => `${nf(n)} ${ROW_WORDS[word][n === 1 ? 0 : 1]}`;

/** The amount of a money number as the row draws it, «—» when the register states none. */
export const rowMoneyText = (amount: DeclaredMoney | null): string => eurDeclaredShort(amount) ?? '—';

/** The number of a row as plain text (for a label or a test): «3/6 etapa», «12 ouvidos», «1,2 M€ custos», the verdict. */
export function rowNumText(n: RowNum): string {
  switch (n.kind) {
    case 'vote': return n.label;
    case 'step': return n.stage ? `${n.stage.i + 1}/${n.stage.n}` : '—';
    case 'count': return rowCountText(n.n, n.word);
    case 'money': return `${rowMoneyText(n.amount)} ${n.word}`;
    case 'result': return n.text;
  }
}
