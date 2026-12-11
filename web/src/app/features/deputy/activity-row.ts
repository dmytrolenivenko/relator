import { ListRow, ListRowFact, ListRowOpen, cutTitle } from '../../shared/list-row/list-row';
import { ptDate } from '../votes/vote-receipts';
import { ActivityRow } from './activity-list.component';

/** A badge this short is the row's own number (the shared row shows one word there); a longer one is said in the line under the title. */
const SHORT_BADGE = 24;

/**
 * One row of a deputy's activity (any of the eleven lists) as a row of the shared list (vp-list-row, docs/design.md §7.3). The lists
 * keep their official words: `meta` becomes the kicker line (split at « · », the date dropped where the date column already has it) and,
 * cut at a word, the muted line under the closed title, so the row still says what it is about; a note is the opened text (a multi-line
 * one its facts); the official documents are the actions. A row of a law (`iniId`) opens as the lists of laws do (the explanation),
 * but says nothing of its route or committee, which these files do not carry per row.
 * `committee`: its competent committee (the file carries the name per row); undefined = this list has no theme chip.
 */
export function activityRow(r: ActivityRow): ListRow {
  const dated = r.date ? ptDate(r.date) : null;
  const parts = r.meta.split(' · ').map(p => p.trim()).filter(p => p && p !== dated && p !== '—');
  const [id = '', ...rest] = parts;
  const result = r.vote?.result.value ?? null;
  const num = r.vote
    ? { kind: 'vote' as const, vote: r.vote, tone: result === 'Aprovado' ? 'ok' as const : result === 'Rejeitado' ? 'no' as const : '' as const, label: result ?? 'Sem resultado' }
    : { kind: 'result' as const, text: r.badge && r.badge.text.length <= SHORT_BADGE ? r.badge.text : '', tone: '' as const };
  // Said once: in the number when it fits there, else in the kicker and the line under the title.
  if (r.badge && !(num.kind === 'result' && num.text)) rest.push(r.badge.text);

  const lines = (r.note ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  const voteFact: ListRowFact[] = r.vote ? [{ label: 'Votação', value: 'Ver a votação', link: ['/votacao', r.vote.id] }] : [];
  const open: ListRowOpen = r.iniId
    ? {
      kind: 'initiative', iniId: r.iniId, stage: null, end: null, fact: null, committee: r.committee ?? null, ended: false, authors: null, lastDate: null,
      vote: r.vote ?? null, unknown: ['route', ...(r.committee ? [] : ['committee' as const])],
      facts: [...(lines.length ? [{ label: 'Nota oficial', value: lines.join(' ') }] : []), ...voteFact]
    }
    : {
      kind: 'org', text: lines.length === 1 ? lines[0] : null, tags: [],
      facts: lines.length > 1 ? lines.map(l => ({ label: 'Reunião', value: l })) : []
    };

  return {
    key: r.key, link: r.link ?? null,
    official: [...(r.url ? [{ href: r.url, label: 'Página oficial' }] : []), ...(r.links ?? []).map(l => ({ href: l.url, label: l.text }))],
    date: r.date ?? null,
    kicker: { id, idTitle: null, parts: rest, flag: null },
    title: r.title, more: 0, sub: rest.length ? cutTitle(rest.join(' · ')) : null,
    label: r.committee === undefined ? null : { kind: 'theme', committee: r.committee, ended: false },
    num, open
  };
}
