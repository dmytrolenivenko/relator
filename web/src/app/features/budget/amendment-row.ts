import { AmendmentRow, AmendmentVote } from '../../core/models/amendments.models';
import { Position } from '../../core/models/vote.models';
import { ListRow, ListRowFact } from '../../shared/list-row/list-row';
import { ptDate } from '../votes/vote-receipts';

/** The state's tone, as every result on the site: approved (in full or in part), rejected, or neither (not voted, still to vote). */
export const amendmentTone = (state: string | null): '' | 'ok' | 'no' => /^Aprovad/i.test(state ?? '') ? 'ok' : /^Rejeitad/i.test(state ?? '') ? 'no' : '';

const WORD: Record<string, string> = { F: 'A favor', A: 'Abstenção', C: 'Contra', X: 'Ausente', '?': 'Outro' };

/**
 * One vote on an amendment, as the shared row's vote block: each group's position (vp-vote-bar), and in words only what a group's
 * position cannot carry: a deputy listed by name, or a word the rules do not know (with the file's own text). A group listed in two
 * columns of one vote is «M», as on Votações.
 */
function voteBlock(v: AmendmentVote, i: number, n: number) {
  const pos: Record<string, Position | null> = {}, extra: string[] = [];
  for (const p of v.positions) {
    if (p.code && !p.name && p.vote !== '?') {
      const k = p.vote as Position, was = pos[p.code];
      pos[p.code] = was && was !== k ? 'M' : k;
    } else {
      const who = p.name ? (p.code ? `${p.name} (${p.code})` : p.name) : p.code ?? '—';
      extra.push(`${WORD[p.vote] ?? p.vote}: ${who}${p.text ? ` «${p.text}»` : ''}`);
    }
  }
  const head = [n > 1 ? `Votação ${i + 1} de ${n}` : 'Votação', v.what, v.date ? ptDate(v.date) : null].filter(Boolean).join(' · ');
  return {
    head, result: v.result, tone: amendmentTone(v.result),
    positions: Object.keys(pos).length ? pos : null,
    line: extra.length ? extra.join('\n') : null
  };
}

/**
 * One State Budget amendment as a row of the shared list (vp-list-row, docs/design.md §7.3), as Plenário's rows: no page of its own, the
 * official PDF is its official link. Closed: title, who proposed it, date and the official state. Opened: the id line (number · type ·
 * state), each vote as the site draws a vote, the avocation requests, then the facts. `proposer`: the group in words (the «Proposto por» fact says it once: no party tags beside it).
 */
export function amendmentRow(a: AmendmentRow, proposer: string): ListRow {
  const votes = a.votes ?? [], reqs = a.requests ?? [];
  const facts: ListRowFact[] = [{ label: 'Proposto por', value: proposer }];
  if (a.type) facts.push({ label: 'Tipo', value: a.type });
  if (a.themes?.length) facts.push({ label: 'Tema (Parlamento)', value: a.themes.join(' · ') });
  return {
    key: a.id, link: null,
    official: [
      ...(a.pdf ? [{ href: a.pdf, label: 'Texto oficial (PDF)' }] : []),
      ...reqs.filter(r => r.pdf).map((r, i, xs) => ({ href: r.pdf!, label: xs.length > 1 ? `Pedido de avocação ${i + 1} (PDF)` : 'Pedido de avocação (PDF)' }))
    ],
    date: a.date,
    kicker: {
      id: `Proposta ${a.number ?? a.id}`, idTitle: null,
      parts: [a.type, a.state ?? 'Sem estado no ficheiro', reqs.length ? 'Pedido de avocação' : null].filter((x): x is string => !!x),
      flag: null
    },
    title: [a.about, a.title].filter(Boolean).join(': ') || 'O ficheiro não indica o título',
    more: 0, sub: proposer, label: null,
    num: { kind: 'result', text: a.state ?? 'Sem estado', tone: amendmentTone(a.state) },
    open: {
      kind: 'plenary',
      votes: votes.map((v, i) => voteBlock(v, i, votes.length)),
      who: reqs.map(r => [`Pedido de avocação: ${r.title ?? 'sem título no ficheiro'}`, r.date ? ptDate(r.date) : null,
        r.approved !== null ? `campo Aprovado: ${r.approved ? 'sim' : 'não'}` : null, r.note ? `«${r.note}»` : null].filter(Boolean).join(' · ')),
      note: a.votes && !votes.length ? `Sem votação no ficheiro oficial. Estado: ${a.state ?? 'nenhum ainda'}.` : null,
      facts
    }
  };
}
