/**
 * Where an initiative is on its route ("Percurso"), from the Iniciativas file alone (IniEventos[]: Fase, DataFase, Votacao[]).
 *
 * The file has ~70 official phase names; each one belongs to one stage of a fixed list, by its exact name (PHASES below,
 * published word for word in STAGE_RULE). Each initiative type has its own route: the stages it passes, in order. The
 * stage reached = the furthest stage of any of its phases. How it ended (published, rejected, withdrawn, not admitted)
 * comes from the phases and the vote results, never from a guess about what comes next.
 *
 * A phase name the list does not have keeps its official name in the timeline with no stage, and is returned in
 * `unknown`: the build raises one "unreadable" flag per name, and the stage is read from the other phases.
 *
 * Committee votes (IniEventos[].Comissao[].Votacao[]) sit on the phase that records them, apart from the plenary votes
 * (`committee`, never `votes`): they never decide how the route ended, and nothing that counts plenary votes reads them.
 */

/** The stages, in route order. */
export const STAGES = ['entrada', 'comissao', 'generalidade', 'especialidade', 'final', 'votacao', 'presidente', 'publicada'];

export const STAGE_LABEL = {
  entrada: 'Entrada', comissao: 'Em comissão', generalidade: 'Votação na generalidade', especialidade: 'Especialidade',
  final: 'Votação final global', votacao: 'Votação', presidente: 'Presidente da República', publicada: 'Publicação'
};

/** The route of each initiative type: the stages it passes, in order. */
export const ROUTES = {
  lei: ['entrada', 'comissao', 'generalidade', 'especialidade', 'final', 'presidente', 'publicada'],
  resolucao: ['entrada', 'comissao', 'votacao', 'publicada'],
  tratado: ['entrada', 'comissao', 'votacao', 'presidente', 'publicada'],
  deliberacao: ['entrada', 'votacao', 'publicada'],
  apreciacao: ['entrada', 'comissao', 'votacao', 'publicada']
};

export const ROUTE_OF_TYPE = {
  'Projeto de Lei': 'lei', 'Proposta de Lei': 'lei', 'Projeto de Revisão Constitucional': 'lei',
  'Projeto de Resolução': 'resolucao', 'Proposta de Resolução': 'tratado',
  'Projeto de Deliberação': 'deliberacao', 'Inquérito Parlamentar': 'deliberacao', 'Apreciação Parlamentar': 'apreciacao'
};
const ROUTE_NAME = {
  lei: 'projetos e propostas de lei e projetos de revisão constitucional',
  resolucao: 'projetos de resolução',
  tratado: 'propostas de resolução (tratados e acordos)',
  deliberacao: 'projetos de deliberação e inquéritos parlamentares',
  apreciacao: 'apreciações parlamentares'
};

/** Each official phase name (Fase, exact, case and spaces aside) → its stage on the law route. */
export const PHASES = {
  entrada: [
    'Entrada', 'Admissão', 'Anúncio', 'Publicação', 'Despacho admissibilidade PAR', 'Não admissão', 'Processo de urgência',
    'Recurso da decisão do PAR', 'Votação do recurso da decisão do PAR', 'Retirada da iniciativa'
  ],
  comissao: [
    'Baixa comissão distribuição inicial generalidade', 'Baixa comissão para discussão', 'Nova Baixa Comissão para Discussão',
    'Nova apreciação comissão generalidade', 'Requerimento Baixa Comissão sem Votação (Generalidade)',
    'Audição promovida pelo PAR para o Governo da RAM', 'Audição promovida pelo PAR para o Governo da RAA',
    'Audição promovida pelo PAR para a ALRAA', 'Audição promovida pelo PAR para a ALRAM',
    'Nova audição promovida pelo PAR para o Governo da RAA', 'Nova audição promovida pelo PAR para o Governo da RAM',
    'Parecer da ALRAA', 'Parecer da ALRAM', 'Parecer do Governo da RAA', 'Parecer do Governo da RAM',
    'Publicação em Separata', 'Requerimento', 'Requerimento dispensa do prazo previsto Artº 157 RAR'
  ],
  generalidade: [
    'Discussão generalidade', 'Votação na generalidade', 'Requerimento de adiamento de Votação (Generalidade)',
    'Apreciação', 'Apreciação de Decreto-Lei', 'Votação Deliberação', 'Votação global', 'Votação final'
  ],
  especialidade: [
    'Baixa comissão especialidade', 'Discussão especialidade', 'Votação na especialidade',
    'Admissão Proposta de Alteração', 'Admissão Proposta de Alteração decreto', 'Requerimento avocação plenário'
  ],
  final: [
    'Votação final global', 'Envio à Comissão para fixação da Redação final', 'Envio à comissão para fixação de redação final (2.ª versão)',
    'Requerimento dispensa redação final', 'Decreto (Publicação)'
  ],
  presidente: [
    'Envio para promulgação', 'Envio para promulgação (2ª versão)', 'Promulgação', 'Promulgação (2ª versão)',
    'Referenda', 'Referenda (2ª versão)', 'Veto (Receção)', 'Veto (Leitura)', 'Veto (Publicação)',
    'Reapreciação do decreto', 'Votação novo decreto', 'Confirmação do decreto', 'Decreto (2ª versão) (Publicação)',
    'Envio para Ratificação / Assinatura'
  ],
  publicada: [
    'Envio INCM', 'Envio INCM (2ª versão)', 'Envio INCM para preparação do autógrafo', 'Lei (Publicação DR)',
    'Resolução (Publicação DAR)', 'Resolução da AR (Publicação DR)', 'Deliberação (Publicação DAR)',
    'Anúncio de conclusão', 'Constituição de uma Comissão de Inquérito'
  ]
};

/** The phases that publish the final text: reaching one of them ends the route as "Publicada". */
const PUBLISHED = ['Lei (Publicação DR)', 'Resolução da AR (Publicação DR)', 'Resolução (Publicação DAR)', 'Deliberação (Publicação DAR)'];
/** Votes that decide: a rejection in one of them ends the route. */
const DECISIVE = ['Votação na generalidade', 'Votação final global', 'Votação global', 'Votação Deliberação', 'Votação final', 'Votação novo decreto'];
const WITHDRAWN = 'Retirada da iniciativa';
const NOT_ADMITTED = 'Não admissão';

const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('pt');
const STAGE_OF = new Map(Object.entries(PHASES).flatMap(([stage, names]) => names.map(n => [norm(n), stage])));
const isOneOf = (fase, list) => [].concat(list).some(n => norm(n) === norm(fase));

/** On a shorter route, a stage it does not have counts as the nearest one it has. */
function onRoute(stage, route) {
  const steps = ROUTES[route];
  if (steps.includes(stage)) return stage;
  if (['generalidade', 'especialidade', 'final'].includes(stage) && steps.includes('votacao')) return 'votacao';
  if (stage === 'comissao') return 'entrada';
  if (stage === 'presidente') return steps.includes('votacao') ? 'votacao' : 'publicada';
  return null;
}

/** The stage of one official phase on a route; null when the name is not in PHASES. */
export function phaseStage(fase, route = 'lei') {
  const s = STAGE_OF.get(norm(fase));
  return s ? onRoute(s, route) : null;
}

/** "Rejeitada na generalidade", from the phase of the vote. */
const REJECTED_IN = {
  'votação na generalidade': 'Rejeitada na generalidade',
  'votação final global': 'Rejeitada na votação final global',
  'votação novo decreto': 'Rejeitada na nova votação do decreto'
};
const APPROVED_IN = {
  'votação na generalidade': 'Aprovada na generalidade',
  'votação final global': 'Aprovada em votação final global',
  'votação novo decreto': 'Aprovada na nova votação do decreto'
};

/**
 * One initiative's route.
 * @param ini  raw Iniciativas record
 * @param opts legislatureEnded: the legislature is over (an initiative still on its way has lapsed). The file's
 *             DataFimleg is the end of a legislative SESSION, and initiatives carry over between sessions: not used.
 * @returns { route, steps, index, at, end, label, date, events, unknown }
 *   events: the phases in date order (file order on the same date), repeated records (same phase, date and votes) once.
 */
export function stageOf(ini, { legislatureEnded = false } = {}) {
  const route = ROUTE_OF_TYPE[ini.IniDescTipo] ?? 'apreciacao';
  const steps = ROUTES[route];
  const sorted = (ini.IniEventos || [])
    .map((e, k) => ({ e, k }))
    .sort((a, b) => (a.e.DataFase || '').localeCompare(b.e.DataFase || '') || a.k - b.k)
    .map(({ e }) => e);

  const seen = new Set();
  const events = [];
  const unknown = [];
  for (const e of sorted) {
    const fase = String(e.Fase ?? '').replace(/\s+/g, ' ').trim();
    const votes = (e.Votacao || []).map(v => ({ id: String(v.id), result: v.resultado ?? null, line: v.detalhe ?? null, unanime: v.unanime === 'unanime' }));
    const committee = committeeVotes(e);
    const key = JSON.stringify([norm(fase), e.DataFase ?? null, votes.map(v => [v.result, v.line, v.unanime]), committee.map(v => v.id)]);
    if (seen.has(key)) continue;
    seen.add(key);
    const stage = phaseStage(fase, route);
    if (!stage && fase) unknown.push(fase);
    events.push({ fase, date: e.DataFase ?? null, stage, index: stage ? steps.indexOf(stage) : -1, votes, committee });
  }

  const index = Math.max(0, ...events.map(e => e.index));
  const at = steps[index];
  const last = events.at(-1) ?? null;
  const voted = events.filter(e => isOneOf(e.fase, DECISIVE) && e.votes.some(v => v.result));
  const lastVote = voted.at(-1) ?? null;
  const lastResult = lastVote?.votes.filter(v => v.result).at(-1).result ?? null;
  const published = [...events].reverse().find(e => isOneOf(e.fase, PUBLISHED));

  let end = null, label, date = last?.date ?? null;
  const withdrawn = events.find(e => isOneOf(e.fase, WITHDRAWN));
  const refused = events.find(e => isOneOf(e.fase, NOT_ADMITTED));
  if (withdrawn) { end = 'retirada'; label = 'Retirada'; date = withdrawn.date; }
  else if (refused) { end = 'nao-admitida'; label = 'Não admitida'; date = refused.date; }
  else if (published) {
    end = 'publicada';
    label = /DR\)$/.test(published.fase) ? 'Publicada no Diário da República' : 'Publicada no Diário da Assembleia';
    date = published.date;
  } else if (lastResult === 'Rejeitado' && lastVote.index >= index) {
    end = 'rejeitada'; label = REJECTED_IN[norm(lastVote.fase)] ?? 'Rejeitada'; date = lastVote.date;
  } else if (legislatureEnded) {
    end = 'caducada'; label = 'Caducou com o fim da legislatura';
  } else {
    const lastFase = norm(last?.fase);
    const approvedHere = lastResult === 'Aprovado' && lastVote.index === index;
    label =
      at === 'publicada' ? 'A aguardar publicação'
      : at === 'presidente' ? (/^veto/.test(lastFase) ? 'Vetada pelo Presidente' : /^(promulgação|referenda)/.test(lastFase) ? 'Promulgada' : 'No Presidente da República')
      : approvedHere ? (APPROVED_IN[norm(lastVote.fase)] ?? 'Aprovada')
      : at === 'final' ? 'Na votação final global'
      : at === 'especialidade' ? 'Em especialidade'
      : at === 'generalidade' ? 'Na generalidade'
      : at === 'votacao' ? 'Para votação'
      : at === 'comissao' ? 'Na comissão'
      : 'Deu entrada';
  }
  return { route, steps, index, at, end, label, date, events, unknown };
}

/**
 * The committee votes recorded on one phase (IniEventos[].Comissao[].Votacao[]), in file order: each with its committee's
 * name as the file writes it (Comissao[].Nome) — the vote sits inside that committee's record, nothing is matched.
 */
export function committeeVotes(e) {
  return (e.Comissao || []).flatMap(c => (c.Votacao || []).map(v => ({
    id: String(v.id), result: v.resultado ?? null, line: v.detalhe ?? null, unanime: v.unanime === 'unanime',
    committee: String(c.Nome ?? '').replace(/\s+/g, ' ').trim() || null,
    description: String(v.descricao ?? '').trim() || null,
    date: v.data ?? e.DataFase ?? null
  })));
}

/** The rule for committee votes, word for word in the receipt of the Percurso. */
export const COMMITTEE_VOTE_RULE =
  'Votações na comissão = as votações registadas dentro do registo de uma comissão (IniEventos[].Comissao[].Votacao[]), ' +
  'mostradas na fase onde o ficheiro as regista, com o nome da comissão (Comissao[].Nome), a data (Votacao[].data; sem ela, a da fase), ' +
  'o resultado (resultado), a descrição oficial (descricao) sem alterações e a posição de cada grupo lida da linha oficial (detalhe), com a mesma regra das votações em plenário. ' +
  'Não se mostram deputados por posição: os lugares de cada grupo numa comissão não são os do plenário. ' +
  'Não contam em nada que conte votações em plenário (Votações, Vota tu, «Como vota», «Com quem vota») nem mudam a etapa ou o fim do percurso. ' +
  'Uma linha com siglas que não conhecemos aparece sem posições, com um aviso.';

/** The rule, word for word in every receipt that shows a stage. */
export const STAGE_RULE =
  'Percurso = as fases oficiais da iniciativa (IniEventos[].Fase), por data (DataFase); na mesma data, pela ordem do ficheiro. ' +
  'Um registo repetido (mesma fase, data e votações, em plenário e na comissão) conta uma vez. ' +
  'Cada fase pertence a uma etapa, pelo nome exato: ' +
  Object.entries(PHASES).map(([s, names]) => `${STAGE_LABEL[s]}: ${names.map(n => `"${n}"`).join(', ')}`).join('; ') + '. ' +
  'Etapas de cada tipo: ' +
  Object.entries(ROUTES).map(([r, st]) => `${ROUTE_NAME[r]}: ${st.map(s => STAGE_LABEL[s]).join(' → ')}`).join('; ') + '. ' +
  'Num tipo sem uma etapa, as fases dela contam na etapa de votação (ou, sem ela, na anterior). ' +
  'Etapa atual = a etapa mais avançada de todas as fases. ' +
  `Terminou: "Retirada" com a fase "${WITHDRAWN}"; "Não admitida" com a fase "${NOT_ADMITTED}"; ` +
  `"Publicada" com uma das fases ${PUBLISHED.map(n => `"${n}"`).join(', ')}; ` +
  `"Rejeitada" quando a votação mais recente das fases ${DECISIVE.map(n => `"${n}"`).join(', ')} tem o resultado "Rejeitado" e é da etapa atual. ` +
  'Sem nada disto, a iniciativa está em curso, na etapa atual. ' +
  'Uma fase com um nome que não está nesta lista aparece com o nome oficial, sem etapa, e não muda a etapa atual.';
