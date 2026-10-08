import { DeputyActivity, SharedActivity } from '../../core/models/deputy-activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { POSITION_LABEL, ptDate } from '../votes/vote-receipts';
import { ActivityRow } from './activity-list.component';

export type ActivityKey = 'initiatives' | 'speeches' | 'questions' | 'dissent' | 'rapporteur' | 'hearings' | 'votos' | 'trips';

export interface Tile {
  key: ActivityKey;
  label: string;
  count: number;
  /** Extra official count shown under the number, e.g. answered questions. */
  detail: string | null;
  src: SourceRef;
  one: string;
  many: string;
  /** How the list is sorted, when it is not by date. */
  order?: string;
}

/**
 * The filters of each list, above the open list (activity-list.component.ts). Each one reads a field of the
 * official file (row.facets[key]), so its options are the file's own words; a filter with fewer than two
 * values is not shown.
 */
export const FACETS: Record<ActivityKey, { key: string; label: string }[]> = {
  initiatives: [{ key: 'type', label: 'Tipo' }, { key: 'result', label: 'Votação na generalidade' }],
  speeches: [{ key: 'type', label: 'Tipo' }],
  questions: [{ key: 'kind', label: 'Tipo' }, { key: 'status', label: 'Resposta' }, { key: 'to', label: 'Destinatário' }],
  dissent: [{ key: 'type', label: 'Tipo' }, { key: 'result', label: 'Resultado' }],
  rapporteur: [{ key: 'type', label: 'Tipo' }],
  hearings: [{ key: 'kind', label: 'Tipo' }, { key: 'committee', label: 'Comissão' }],
  votos: [{ key: 'type', label: 'Tipo' }],
  trips: [{ key: 'committee', label: 'Comissão' }]
};

const range = (from: string | null, to: string | null) => from === to || !to ? ptDate(from) : `${ptDate(from)} a ${ptDate(to)}`;

export function tiles(a: DeputyActivity, s: SharedActivity): Tile[] {
  const questions = a.questions.map(id => s.questions[id]);
  const answered = questions.filter(q => q.answered === true).length;
  const pending = questions.filter(q => q.answered === null).length;
  const rap = a.rapporteur.initiatives.length + a.rapporteur.petitions.length + a.rapporteur.european.length;
  return [
    { key: 'initiatives', label: 'Autoria de iniciativas', count: a.initiatives.length, detail: null, src: a.src.initiatives, one: 'iniciativa', many: 'iniciativas', order: 'pelo identificador (IniId), do maior para o menor' },
    { key: 'speeches', label: 'Intervenções em plenário', count: a.speeches.length, detail: null, src: a.src.speeches, one: 'intervenção', many: 'intervenções' },
    {
      key: 'questions', label: 'Perguntas e requerimentos', count: questions.length, src: a.src.questions, one: 'pergunta ou requerimento', many: 'perguntas e requerimentos',
      detail: questions.length ? `${answered} com resposta` + (pending ? ` · ${pending} ainda fora do ficheiro` : '') : null
    },
    { key: 'dissent', label: 'Nome na linha de votação', count: a.dissent.length, detail: null, src: a.src.dissent, one: 'votação', many: 'votações' },
    { key: 'rapporteur', label: 'Relatórios', count: rap, detail: null, src: a.src.rapporteur, one: 'relatório', many: 'relatórios' },
    { key: 'hearings', label: 'Audições e audiências', count: a.hearings.length, detail: null, src: a.src.hearings, one: 'audição ou audiência', many: 'audições e audiências' },
    { key: 'votos', label: 'Votos e outras atividades', count: a.votos.length, detail: null, src: a.src.votos, one: 'registo', many: 'registos' },
    { key: 'trips', label: 'Deslocações', count: a.trips.length, detail: null, src: a.src.trips, one: 'deslocação', many: 'deslocações' }
  ];
}

export function rows(key: ActivityKey, a: DeputyActivity, s: SharedActivity, votesByIni: Map<string, Vote>): ActivityRow[] {
  switch (key) {
    case 'initiatives':
      return a.initiatives.map(id => s.initiatives[id]).map(i => ({
        key: i.iniId, title: i.title, url: i.url, meta: `${i.type} ${i.number}`, vote: votesByIni.get(i.iniId) ?? null,
        facets: { type: i.type, result: votesByIni.get(i.iniId)?.result.value ?? null }
      }));
    case 'speeches':
      return a.speeches.map(x => ({
        key: x.id, title: x.subject ?? 'A fonte não indica o assunto', url: x.dar?.url ?? null,
        meta: [ptDate(x.date), x.type, x.dar ? `Diário n.º ${x.dar.number}${x.dar.pages ? ', p. ' + x.dar.pages : ''}` : 'sem publicação indicada'].filter(Boolean).join(' · '),
        note: x.summary, date: x.date, facets: { type: x.type }
      }));
    case 'questions':
      return a.questions.map(id => s.questions[id]).map(q => ({
        key: q.id, title: q.subject ?? 'A fonte não indica o assunto', url: q.file,
        meta: `${q.kind} ${q.number} · ${ptDate(q.date)}` + (q.recipients.length ? ' · ' + q.recipients.map(r =>
          (r.name ?? '—') + (r.answers.length ? ` (resposta a ${r.answers.map(ptDate).join(', ')})` : '') + (r.withdrawn ? ' (retirado)' : '') + (r.extended ? ' (prazo prorrogado)' : '')
        ).join('; ') : ''),
        badge: q.answered === null ? { text: 'Ainda não consta do ficheiro de Perguntas e Requerimentos', tone: 'muted' as const }
          : q.answered ? { text: 'Com resposta', tone: 'ok' as const } : { text: 'Sem resposta registada', tone: 'no' as const },
        date: q.date,
        facets: {
          kind: q.kind,
          status: q.answered === null ? 'Ainda não consta do ficheiro de Perguntas e Requerimentos' : q.answered ? 'Com resposta' : 'Sem resposta registada',
          to: q.recipients.map(r => r.name).filter((n): n is string => !!n)
        }
      }));
    case 'dissent':
      return a.dissent.map(v => ({
        key: v.voteId, title: v.title, url: v.url,
        meta: `${v.type} ${v.number} · ${ptDate(v.date)} · nome na coluna ${POSITION_LABEL[v.position].toLowerCase()}; ` +
          (v.groupPosition === 'M' ? 'sigla do partido em mais de uma coluna'
            : v.groupPosition === 'X' ? 'sigla do partido na coluna Ausência'
            : v.groupPosition ? `sigla do partido na coluna ${POSITION_LABEL[v.groupPosition].toLowerCase()}` : 'sigla do partido não consta da linha oficial') +
          ` · ${v.result ?? 'resultado não indicado'}`,
        note: v.line, date: v.date, facets: { type: v.type, result: v.result }
      }));
    case 'rapporteur':
      // Newest first across the three kinds, no date last. A record the official file repeats is
      // shown (and counted) as many times as the file has it, so keys carry the position.
      return [
        ...a.rapporteur.initiatives.map((i, n) => ({ date: i.date, key: `i${i.iniId}-${n}`, title: i.title ?? '—', url: i.url, meta: [`Relatório · ${i.type ?? ''} ${i.number}`, ptDate(i.date), i.phase].filter(Boolean).join(' · '), facets: { type: i.type } })),
        ...a.rapporteur.petitions.map((p, n) => ({ date: p.date, key: `p${p.id}-${n}`, title: p.subject ?? '—', url: null, meta: `Relatório · Petição ${p.number} · ${ptDate(p.date)}`, facets: { type: 'Petição' } })),
        ...a.rapporteur.european.map((e, n) => ({ date: e.date, key: `e${e.id}-${n}`, title: e.title ?? '—', url: null, meta: `Relatório · Iniciativa europeia ${e.reference ?? ''} · ${ptDate(e.date)}`, facets: { type: 'Iniciativa europeia' } }))
      ].sort((x, y) => (y.date ?? '').localeCompare(x.date ?? ''));
    case 'hearings':
      return a.hearings.map(h => ({
        key: h.kind + h.id, title: h.subject ?? '—', url: null,
        meta: [h.kind, ptDate(h.date), h.committee, h.entity].filter(Boolean).join(' · '),
        date: h.date, facets: { kind: h.kind, committee: h.committee }
      }));
    case 'votos':
      return a.votos.map(v => ({ key: v.id, title: v.subject ?? '—', url: null, meta: [v.type, v.number ? 'n.º ' + v.number : null, ptDate(v.date)].filter(Boolean).join(' · '), date: v.date, facets: { type: v.type } }));
    case 'trips':
      return a.trips.map((t, i) => ({ key: String(i), title: t.name ?? '—', url: null, meta: [t.place, range(t.from, t.to), t.committee].filter(Boolean).join(' · '), date: t.from, facets: { committee: t.committee } }));
  }
}
