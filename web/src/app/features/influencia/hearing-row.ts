import { Hearing, InfluenceInitiative } from '../../core/models/influence.models';
import { ListRow, ListRowFact } from '../../shared/list-row/list-row';
import { GROUPS, cutWords, hearingUrl } from './influencia.util';
import { lawPath } from './laws';

export type HearingKind = 'audicao' | 'audiencia';

/** The address of one hearing's own page: the two kinds have two id series, so two paths. */
export const hearingLink = (kind: HearingKind, id: string): string[] => ['/' + kind, id];

/**
 * One hearing (or audience) as a row of Audições / Audiências (vp-list-row). The row is who was heard, in the file's own words: the first
 * name and «e mais N»; the subject is its one muted line, and the whole of it opens with the row. `committees` maps a code to its name,
 * `initiatives` is the file's initiative index (for the law a hearing cites).
 */
export function hearingRow(h: Hearing, kind: HearingKind, committees: Record<string, string>, initiatives: Record<string, InfluenceInitiative>): ListRow {
  const group = GROUPS.find(g => g.key === h.g)?.label ?? '';
  const about = h.ini.map(i => ({ id: i, ini: initiatives[i] })).filter((x): x is { id: string; ini: InfluenceInitiative } => !!x.ini);
  const first = about[0]?.ini;
  const aboutText = first ? `sobre ${first.type === 'Projeto de Lei' ? 'PJL' : first.type === 'Proposta de Lei' ? 'PPL' : first.type} ${first.number}${about.length > 1 ? ` e mais ${about.length - 1}` : ''}` : null;
  const facts: ListRowFact[] = [
    { label: 'Comissão', value: h.c ? committees[h.c] ?? h.c : 'Sem comissão' },
    { label: 'Número', value: h.n },
    ...(kind === 'audiencia' && h.status ? [{ label: 'Estado do pedido', value: h.status }] : []),
    ...about.slice(0, 3).map((x, i): ListRowFact => ({ label: i ? `Sobre (${i + 1})` : 'Sobre', value: `${x.ini.type} ${x.ini.number}`, link: [lawPath(x.ini.stage)], query: { abrir: x.id } }))
  ];
  const government = h.g === 'governo';
  return {
    key: h.id, link: hearingLink(kind, h.id),
    official: [{ href: hearingUrl(kind, h.id), label: 'Página oficial' }],
    date: h.date,
    kicker: { id: group, idTitle: null, parts: [h.status && h.status !== 'Concedida' ? h.status : null, aboutText].filter((x): x is string => !!x), flag: null },
    title: h.who[0] ?? h.subject, more: Math.max(0, h.who.length - 1),
    sub: h.subject ? cutWords(h.subject, 120) : null,
    label: { kind: 'theme', committee: h.c ? committees[h.c] ?? null : null, ended: true },
    num: h.who.length === 0 ? { kind: 'money', text: '—', label: 'sem nomes no ficheiro' } : { kind: 'count', n: h.who.length, one: government ? 'pessoa' : 'entidade', many: government ? 'pessoas' : 'entidades' },
    open: { kind: 'hearing', subject: h.subject, who: h.who, facts }
  };
}
