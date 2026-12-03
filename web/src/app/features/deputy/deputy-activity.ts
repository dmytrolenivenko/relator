import { AnswerDoc, AnswerDocsFile, DeputyActivity, QuestionDocsFile, SharedActivity, SharedVote } from '../../core/models/deputy-activity.models';
import { SourceRef } from '../../core/models/party.models';
import { VoteSummaryData } from '../../core/models/vote.models';
import { POSITION_LABEL, ptDate } from '../votes/vote-receipts';
import { ActivityRow } from './activity-list.component';

export type ActivityKey = 'initiatives' | 'speeches' | 'questions' | 'dissent' | 'rapporteur' | 'hearings' | 'votos' | 'trips' | 'youth' | 'friendship' | 'delegations';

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
  initiatives: [{ key: 'type', label: 'Tipo' }, { key: 'result', label: 'Votação na generalidade' }, { key: 'final', label: 'Votação final global' }],
  speeches: [{ key: 'type', label: 'Tipo' }],
  questions: [{ key: 'kind', label: 'Tipo' }, { key: 'status', label: 'Resposta' }, { key: 'to', label: 'Destinatário' }],
  dissent: [{ key: 'type', label: 'Tipo' }, { key: 'result', label: 'Resultado' }],
  rapporteur: [{ key: 'type', label: 'Tipo' }],
  hearings: [{ key: 'kind', label: 'Tipo' }, { key: 'committee', label: 'Comissão' }],
  votos: [{ key: 'type', label: 'Tipo' }],
  trips: [{ key: 'kind', label: 'Tipo' }, { key: 'committee', label: 'Comissão' }],
  youth: [{ key: 'kind', label: 'Reunião' }, { key: 'session', label: 'Sessão' }, { key: 'district', label: 'Círculo' }],
  friendship: [{ key: 'role', label: 'Cargo' }],
  delegations: [{ key: 'role', label: 'Cargo' }]
};

const range = (from: string | null, to: string | null) => from === to || !to ? ptDate(from) : `${ptDate(from)} a ${ptDate(to)}`;

export function tiles(a: DeputyActivity, s: SharedActivity): Tile[] {
  const questions = a.questions.map(id => s.questions[id]);
  const answered = questions.filter(q => q.answered === true).length;
  const pending = questions.filter(q => q.answered === null).length;
  const intl = a.trips.filter(t => t.kind === 'Internacional').length;
  const rap = a.rapporteur.initiatives.length + a.rapporteur.petitions.length + a.rapporteur.european.length;
  return [
    { key: 'initiatives', label: 'Iniciativas', count: a.initiatives.length, detail: null, src: a.src.initiatives, one: 'iniciativa', many: 'iniciativas', order: 'pelo identificador (IniId), do maior para o menor' },
    { key: 'speeches', label: 'Intervenções em plenário', count: a.speeches.length, detail: null, src: a.src.speeches, one: 'intervenção', many: 'intervenções' },
    {
      key: 'questions', label: 'Perguntas e requerimentos', count: questions.length, src: a.src.questions, one: 'pergunta ou requerimento', many: 'perguntas e requerimentos',
      detail: questions.length ? `${answered} com resposta` + (pending ? ` · ${pending} ainda fora do ficheiro` : '') : null
    },
    { key: 'dissent', label: 'Votos diferentes do partido', count: a.dissent.length, detail: null, src: a.src.dissent, one: 'votação', many: 'votações' },
    { key: 'rapporteur', label: 'Relatórios', count: rap, detail: null, src: a.src.rapporteur, one: 'relatório', many: 'relatórios' },
    { key: 'hearings', label: 'Audições e audiências', count: a.hearings.length, detail: null, src: a.src.hearings, one: 'audição ou audiência', many: 'audições e audiências' },
    { key: 'votos', label: 'Votos e outras atividades', count: a.votos.length, detail: null, src: a.src.votos, one: 'registo', many: 'registos' },
    { key: 'trips', label: 'Deslocações', count: a.trips.length, detail: intl ? (intl === 1 ? '1 internacional' : `${intl} internacionais`) : null, src: a.src.trips, one: 'deslocação', many: 'deslocações' },
    // Lists added later: only when the file has them (their rule is in src).
    ...(a.src.youth ? [{ key: 'youth' as const, label: 'Parlamento dos Jovens', count: a.youth?.length ?? 0, detail: null, src: a.src.youth, one: 'sessão', many: 'sessões' }] : []),
    ...(a.src.friendship ? [{ key: 'friendship' as const, label: 'Grupos de amizade', count: a.friendship?.length ?? 0, detail: null, src: a.src.friendship, one: 'grupo', many: 'grupos', order: 'por nome' }] : []),
    ...(a.src.delegations ? [{ key: 'delegations' as const, label: 'Representação internacional', count: a.delegations?.length ?? 0, detail: null, src: a.src.delegations, one: 'delegação', many: 'delegações', order: 'como no ficheiro' }] : [])
  ];
}

/** A vote brief of shared.json in the shape vp-vote-summary reads (the same values votes.json has). */
export function voteSummary(v: SharedVote | null | undefined): VoteSummaryData | null {
  return v ? {
    id: v.id, result: { value: v.result }, finalResult: v.finalResult === null ? null : { value: v.finalResult },
    dates: { generalidade: v.general, finalGlobal: v.finalGlobal }, unanimous: v.unanimous, conflict: v.conflict, vote: { positions: v.positions }
  } : null;
}

/**
 * The links under a question: each answer document as the file names it ("Resposta", "Anexo"), with the recipient when the
 * question went to more than one, numbered when one recipient sent several of the same type. Official links only.
 */
export function answerLinks(docs: AnswerDoc[] | undefined, recipients: number): { text: string; url: string }[] {
  if (!docs?.length) return [];
  const total = new Map<string, number>(), seen = new Map<string, number>();
  const kindOf = (d: AnswerDoc) => `${recipients > 1 ? d.to : ''}|${d.type ?? 'Documento'}`;
  for (const d of docs) total.set(kindOf(d), (total.get(kindOf(d)) ?? 0) + 1);
  return docs.map(d => {
    const k = kindOf(d), n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    const name = (d.type ?? 'Documento') + ((total.get(k) ?? 0) > 1 ? ` ${n}` : '');
    return { text: `${name}${recipients > 1 ? ` (${d.to})` : ''}${d.date ? ', ' + ptDate(d.date) : ''}`, url: d.url };
  });
}

export function rows(key: ActivityKey, a: DeputyActivity, s: SharedActivity, answerDocs: AnswerDocsFile | null = null, questionDocs: QuestionDocsFile | null = null): ActivityRow[] {
  // The competent committee is in shared.json (committees); a file built before it has none: the list waits as "not themed", not as "no committee named".
  const ofIni = (iniId: string) => s.committees ? { committee: s.committees[iniId] ?? null } : {};
  const named = (committee: string | null) => ({ committee });
  switch (key) {
    case 'initiatives':
      return a.initiatives.map(id => s.initiatives[id]).map(i => ({
        key: i.iniId, title: i.title, url: i.url, link: ['/iniciativa', i.iniId], iniId: i.iniId, meta: `${i.type} ${i.number}`, vote: voteSummary(i.vote), ...ofIni(i.iniId),
        facets: {
          type: i.type, result: i.vote?.result ?? null,
          // Files built before finalApproved: no filter (null for every row).
          final: i.finalApproved === undefined ? null : i.finalApproved ? 'Aprovada' : 'Não aprovada (ou ainda não votada)'
        },
        badge: i.finalApproved ? { text: `Aprovada em votação final global (${ptDate(i.finalApproved)})`, tone: 'ok' as const } : null
      }));
    case 'speeches':
      return a.speeches.map(x => ({
        key: x.id, title: x.subject ?? 'A fonte não indica o assunto', url: x.dar?.url ?? null,
        meta: [ptDate(x.date), x.type, x.dar ? `Diário n.º ${x.dar.number}${x.dar.pages ? ', p. ' + x.dar.pages : ''}` : 'sem publicação indicada'].filter(Boolean).join(' · '),
        note: x.summary, date: x.date, facets: { type: x.type }
      }));
    case 'questions':
      return a.questions.map(id => s.questions[id]).map(q => ({
        key: q.id, title: q.subject ?? 'A fonte não indica o assunto', url: questionDocs?.files[q.id] ?? q.file ?? null,
        meta: `${q.kind} ${q.number} · ${ptDate(q.date)}` + (q.recipients.length ? ' · ' + q.recipients.map(r =>
          (r.name ?? '—') + (r.answers.length ? ` (resposta a ${r.answers.map(ptDate).join(', ')})` : '') + (r.withdrawn ? ' (retirado)' : '') + (r.extended ? ' (prazo prorrogado)' : '')
        ).join('; ') : ''),
        badge: q.answered === null ? { text: 'Ainda não consta do ficheiro de Perguntas e Requerimentos', tone: 'muted' as const }
          : q.answered ? { text: 'Com resposta', tone: 'ok' as const } : { text: 'Sem resposta registada', tone: 'no' as const },
        links: answerLinks(answerDocs?.docs[q.id], q.recipients.length),
        date: q.date,
        facets: {
          kind: q.kind,
          status: q.answered === null ? 'Ainda não consta do ficheiro de Perguntas e Requerimentos' : q.answered ? 'Com resposta' : 'Sem resposta registada',
          to: q.recipients.map(r => r.name).filter((n): n is string => !!n)
        }
      }));
    case 'dissent':
      return a.dissent.map(v => ({
        key: v.voteId, title: v.title, url: v.url, iniId: v.iniId,
        meta: `${v.type} ${v.number} · ${ptDate(v.date)} · nome na coluna ${POSITION_LABEL[v.position].toLowerCase()}; ` +
          (v.groupPosition === 'M' ? 'sigla do partido em mais de uma coluna'
            : v.groupPosition === 'X' ? 'sigla do partido na coluna Ausência'
            : v.groupPosition ? `sigla do partido na coluna ${POSITION_LABEL[v.groupPosition].toLowerCase()}` : 'sigla do partido não consta da linha oficial') +
          ` · ${v.result ?? 'resultado não indicado'}`,
        note: v.line, date: v.date, facets: { type: v.type, result: v.result }, ...ofIni(v.iniId)
      }));
    case 'rapporteur':
      // Newest first across the three kinds, no date last. A record the official file repeats is
      // shown (and counted) as many times as the file has it, so keys carry the position.
      return [
        ...a.rapporteur.initiatives.map((i, n) => ({ date: i.date, key: `i${i.iniId}-${n}`, title: i.title ?? '—', url: i.url, iniId: i.iniId, meta: [`Relatório · ${i.type ?? ''} ${i.number}`, ptDate(i.date), i.phase].filter(Boolean).join(' · '), facets: { type: i.type }, ...ofIni(i.iniId) })),
        // Petitions and European initiatives name no committee here: under a theme they are left out, as a vote with none.
        ...a.rapporteur.petitions.map((p, n) => ({ date: p.date, key: `p${p.id}-${n}`, title: p.subject ?? '—', url: null, meta: `Relatório · Petição ${p.number} · ${ptDate(p.date)}`, facets: { type: 'Petição' }, ...(s.committees ? named(null) : {}) })),
        ...a.rapporteur.european.map((e, n) => ({ date: e.date, key: `e${e.id}-${n}`, title: e.title ?? '—', url: null, meta: `Relatório · Iniciativa europeia ${e.reference ?? ''} · ${ptDate(e.date)}`, facets: { type: 'Iniciativa europeia' }, ...(s.committees ? named(null) : {}) }))
      ].sort((x, y) => (y.date ?? '').localeCompare(x.date ?? ''));
    case 'hearings':
      return a.hearings.map(h => ({
        key: h.kind + h.id, title: h.subject ?? '—', url: null,
        meta: [h.kind, ptDate(h.date), h.committee, h.entity].filter(Boolean).join(' · '),
        date: h.date, facets: { kind: h.kind, committee: h.committee }, ...named(h.committee)
      }));
    case 'votos':
      return a.votos.map(v => ({ key: v.id, title: v.subject ?? '—', url: null, meta: [v.type, v.number ? 'n.º ' + v.number : null, ptDate(v.date)].filter(Boolean).join(' · '), date: v.date, facets: { type: v.type } }));
    case 'trips':
      return a.trips.map((t, i) => ({ key: String(i), title: t.name ?? '—', url: null, meta: [t.kind, t.place, range(t.from, t.to), t.committee].filter(Boolean).join(' · '), date: t.from, facets: { kind: t.kind ?? null, committee: t.committee }, ...named(t.committee) }));
    case 'youth':
      return (a.youth ?? []).map((y, i) => ({
        key: String(i), title: y.school ?? 'A fonte não indica a escola', url: null,
        meta: [ptDate(y.date), y.kind, y.session, y.district].filter(Boolean).join(' · '), date: y.date,
        facets: { kind: y.kind, session: y.session, district: y.district }
      }));
    case 'friendship':
      return (a.friendship ?? []).map(g => ({
        key: g.id, title: g.name ?? '—', url: null,
        meta: [g.role, g.from ? 'desde ' + ptDate(g.from) : null, g.to ? 'até ' + ptDate(g.to) : null].filter(Boolean).join(' · '),
        facets: { role: g.role }
      }));
    case 'delegations':
      return (a.delegations ?? []).map((d, i) => ({
        key: String(i), title: d.name ?? '—', url: null,
        meta: [d.role, d.meetings.length ? `${d.meetings.length} ${d.meetings.length === 1 ? 'reunião registada' : 'reuniões registadas'}` : 'sem reuniões registadas'].filter(Boolean).join(' · '),
        note: d.meetings.map(m => [m.title, m.place, range(m.from, m.to)].filter(Boolean).join(' · ')).join('\n') || null,
        facets: { role: d.role }
      }));
  }
}
