import { PlenaryElection, PlenaryMotion } from '../../core/models/plenario.models';
import { ListRow } from '../../shared/list-row/list-row';
import { ptDate } from './vote-receipts';

/** A vote line as text: the file's line breaks (<BR>) become lines, any other markup goes; the words stay as written. */
export const lineText = (s: string) => s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
export const isOk = (r: string): boolean => /^aprovad/i.test(r);
export const isNo = (r: string): boolean => /^rejeitad/i.test(r);
const tone = (r: string | null): '' | 'ok' | 'no' => r && isOk(r) ? 'ok' : r && isNo(r) ? 'no' : '';

/** A motion, the Government programme or an interpelação as a row of Plenário (vp-list-row, no page of its own). Key `m:<id>`. */
export function motionRow(m: PlenaryMotion): ListRow {
  const last = m.votes.length ? m.votes[m.votes.length - 1] : null;
  return {
    key: 'm:' + m.id, link: null,
    official: m.url ? [{ href: m.url, label: 'Diário da Assembleia da República' }] : [],
    date: m.date,
    kicker: { id: (m.kind ?? m.type) + (m.number ? ' n.º ' + m.number : ''), idTitle: null, parts: [m.authors.join(', ') || m.authorType || ''].filter(Boolean), flag: null },
    title: m.subject ?? 'A fonte não indica o assunto',
    more: 0, sub: null, label: null,
    num: last?.result
      ? { kind: 'result', text: last.result, tone: tone(last.result) }
      : m.votes.length ? { kind: 'count', n: m.votes.length, one: 'votação', many: 'votações' } : { kind: 'result', text: 'Sem votação', tone: '' },
    open: {
      kind: 'plenary',
      votes: m.votes.map(v => ({
        head: v.date ? 'votação a ' + ptDate(v.date) : 'votação sem data no ficheiro',
        result: v.result, tone: tone(v.result), line: v.line ? lineText(v.line) : null
      })),
      who: [], note: null, authors: m.authors,
      facts: [
        { label: 'Tipo', value: m.kind ?? m.type },
        { label: 'Votações', value: m.votes.length ? String(m.votes.length) : 'O ficheiro não traz votação' }
      ]
    }
  };
}

/** An election or designation to a body as a row of Plenário. Key `e:<id>`. */
export function electionRow(e: PlenaryElection): ListRow {
  return {
    key: 'e:' + e.id, link: null,
    official: e.url ? [{ href: e.url, label: 'Publicação oficial' }] : [],
    date: e.date,
    kicker: { id: e.body ?? 'Eleição', idTitle: null, parts: [], flag: null },
    title: e.subject ?? e.body ?? '—',
    more: 0, sub: null, label: null,
    num: { kind: 'count', n: e.elected.length, one: 'nome', many: 'nomes' },
    open: {
      kind: 'plenary', votes: [],
      who: e.elected.length ? e.elected.map(p => p.role ? `${p.name} — ${p.role}` : p.name) : ['O ficheiro não traz os nomes.'],
      note: e.note,
      facts: [{ label: 'Órgão', value: e.body ?? '—' }, { label: 'Eleitos', value: String(e.elected.length) }]
    }
  };
}
