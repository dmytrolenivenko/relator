/**
 * Party activity (F5.1, F5.2) from the same Iniciativas download as votes.json,
 * so the party page and the vote pages always describe the same file.
 *
 * Only counting and copying. Every rule below is published in the receipts, word for word.
 */

import { AR } from './official.mjs';

const INITIATIVE_URL = `${AR}/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=`;
const LATEST = 5;

// Which votes the profile and agreement figures use. Written once so both rules say the same.
export const SCOPE =
  'Votações da fase "Votação na generalidade" em plenário desta legislatura, sobre projetos de lei, propostas de lei e projetos de resolução ' +
  '(não entram: votações de outras fases, como a votação final global, a votação na especialidade ou a fase "Votação Deliberação", nem outros tipos de iniciativa). ' +
  'Excluídas: as marcadas como unânimes no campo oficial unanime. A mesma votação registada em mais de uma iniciativa conta uma vez.';
const GOV = 'Iniciativas do Governo = votações de iniciativas com autor "Governo" (IniAutorOutros).';
const ROUNDING = 'Cada percentagem é arredondada à unidade, por isso a soma pode não dar exatamente 100%.';

export const RULES = {
  proposals:
    'Iniciativas em que o partido consta como autor (IniAutorGruposParlamentares), contadas por tipo (IniDescTipo). ' +
    'Uma iniciativa de vários partidos conta para cada um deles. Iniciativas só de deputados, sem partido em IniAutorGruposParlamentares, não contam para nenhum partido.',
  laws:
    'Projetos de lei do partido. Votação na generalidade: a votação da fase "Votação na generalidade" (se houver mais do que uma, a mais recente). ' +
    'Votação final global: a votação da fase "Votação final global". Resultado = campo resultado da votação, sem alterações. ' +
    'Quando a votação é de um texto que junta várias iniciativas (ex.: texto de substituição), o Parlamento regista-a em cada uma delas, por isso conta para cada partido autor. ' +
    'Percentagem = aprovados ÷ votados nessa fase, arredondada à unidade. ' +
    '"Publicados sem votação final global no ficheiro" = projetos de lei com a fase "Lei (Publicação DR)" mas sem votação na fase "Votação final global" no ficheiro oficial.',
  themes:
    'Tema = a comissão que o Parlamento marcou como competente (Comissao[] com Competente = "S") mais recentemente. ' +
    'Nome = nome oficial da comissão (Composição de Órgãos); uma comissão que não está entre as permanentes (por exemplo, eventual) tem o nome do campo Nome do ficheiro Iniciativas. ' +
    'Sem essa indicação: "Nenhuma comissão marcada como competente".',
  latest:
    `As ${LATEST} iniciativas do partido com a data de entrada (fase "Entrada") mais recente; na mesma data, a de identificador (IniId) mais alto primeiro. ` +
    'Título oficial, sem alterações; última fase = a fase registada mais recente.',
  approved:
    'Projetos de lei do partido aprovados na fase "Votação final global", do mais recente para o mais antigo. Título oficial, sem alterações.',
  profile:
    'Posição do partido em cada votação, lida da linha oficial. ' + SCOPE + ' ' +
    '"Sem posição única" = ausente, em mais de uma coluna da linha ou não consta da linha. Percentagem = votações nessa posição ÷ total de votações. ' +
    ROUNDING + ' ' + GOV,
  allies:
    SCOPE + ' ' +
    'Conta só quando os dois partidos têm uma posição única na linha oficial (a favor, contra ou abstenção); ausente, em mais de uma coluna ou não consta = não conta. ' +
    'Mesmo sentido = a mesma posição. Percentagem = votações no mesmo sentido ÷ votações que contam, arredondada à unidade. ' +
    'Ordem: percentagem arredondada, da maior para a menor; em caso de igualdade, a ordem do ficheiro oficial (GruposParlamentares). ' + GOV
};

const RESULTS = new Set(['Aprovado', 'Rejeitado']);
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
const single = p => p === 'F' || p === 'C' || p === 'A';

/**
 * The vote of a phase; the most recent when a phase was voted more than once.
 * `oneResult`: several votes in the phase (e.g. one final vote per text) must agree, or the
 * initiative has no single result to count and the script stops rather than pick one.
 */
function phaseVote(events, re, { oneResult = false, iniId } = {}) {
  const votes = events
    .filter(e => re.test(e.Fase || ''))
    .flatMap(e => (e.Votacao || []).map(v => ({ ...v, date: v.data ?? e.DataFase ?? '' })));
  votes.sort((a, b) => a.date.localeCompare(b.date) || Number(a.id) - Number(b.id));
  const v = votes.at(-1);
  if (v && !RESULTS.has(v.resultado)) throw new Error(`Unexpected vote result "${v.resultado}" (vote ${v.id}) — the format may have changed.`);
  if (oneResult && new Set(votes.map(x => x.resultado)).size > 1) {
    throw new Error(`Initiative ${iniId}: its final overall votes have different results (${votes.map(x => `${x.id} ${x.resultado}`).join(', ')}). ` +
      'The law counts need a rule for this case before publishing.');
  }
  return v ?? null;
}

/** What the reader sees for one initiative: official values only, plus the official page. */
function initiativeRef(i, events, theme, fin) {
  const last = events.at(-1);
  const ref = {
    iniId: String(i.IniId),
    type: i.IniDescTipo,
    number: `${i.IniNr}/${i.IniLeg}`,
    title: i.IniTitulo,
    entrada: events.find(e => /^entrada/i.test(e.Fase || ''))?.DataFase ?? null,
    status: last ? `${last.Fase} (${last.DataFase})` : null,
    url: INITIATIVE_URL + i.IniId,
    themeId: theme?.id ?? null,
    /** Date of the "Votação final global" when it was approved there, else null. */
    finalApproved: fin?.resultado === 'Aprovado' ? fin.date : null
  };
  if (!ref.entrada) throw new Error(`Initiative ${i.IniId} has no "Entrada" phase — the format may have changed.`);
  return ref;
}

/**
 * @param initiatives raw Iniciativas array
 * @param parties     group codes, official order
 * @param themeOf     initiative → { id, name } | null (competent committee)
 * @param rows        the first-reading vote rows written to votes.json
 */
export function buildActivity({ initiatives, parties, themeOf, rows }) {
  const byParty = Object.fromEntries(parties.map(p => [p, {
    proposals: {},
    laws: { total: 0, genVoted: 0, genApproved: 0, genRejected: 0, finalVoted: 0, finalApproved: 0, finalRejected: 0, publishedNoFinal: 0 },
    publishedNoFinal: [],
    themes: {},
    initiatives: [],
    approved: []
  }]));

  const refs = {};

  // 5.1 · what each group proposes
  for (const i of initiatives) {
    const authors = [...new Set((i.IniAutorGruposParlamentares || []).map(g => g.GP).filter(Boolean))];
    if (!authors.length) continue;
    const unknown = authors.filter(a => !byParty[a]);
    if (unknown.length) throw new Error(`Initiative ${i.IniId} has authors that are not groups of this legislature: ${unknown.join(', ')}`);

    const events = i.IniEventos || [];
    const theme = themeOf(i);
    const isLaw = i.IniDescTipo === 'Projeto de Lei';
    const gen = isLaw ? phaseVote(events, /^votação na generalidade/i) : null;
    const fin = isLaw ? phaseVote(events, /^votação final global/i, { oneResult: true, iniId: i.IniId }) : null;
    const ref = initiativeRef(i, events, theme, fin);
    refs[ref.iniId] = ref;

    for (const a of authors) {
      const row = byParty[a];
      row.initiatives.push(ref);
      row.proposals[i.IniDescTipo] = (row.proposals[i.IniDescTipo] ?? 0) + 1;
      const key = theme?.id ?? 'none';
      row.themes[key] ??= { id: theme?.id ?? null, name: theme?.name ?? null, count: 0 };
      row.themes[key].count++;
      if (!isLaw) continue;
      row.laws.total++;
      if (gen) { row.laws.genVoted++; gen.resultado === 'Aprovado' ? row.laws.genApproved++ : row.laws.genRejected++; }
      if (fin) {
        row.laws.finalVoted++;
        if (fin.resultado === 'Aprovado') { row.laws.finalApproved++; row.approved.push(ref); }
        else row.laws.finalRejected++;
      } else if (events.some(e => /^lei \(publicação dr\)/i.test(e.Fase || ''))) {
        row.laws.publishedNoFinal++;
        row.publishedNoFinal.push(ref);
      }
    }
  }

  // 5.2 · how each group votes, and who votes the same way
  const contested = rows.filter(r => !r.unanimous && r.vote.positions && !r.duplicateOf);
  const isGov = r => r.authors.kind === 'outro' && r.authors.names.includes('Governo');
  const govVotes = contested.filter(isGov);

  const profileOf = (p, votes) => {
    const c = { F: 0, C: 0, A: 0, other: 0, total: votes.length };
    for (const r of votes) { const x = r.vote.positions[p]; single(x) ? c[x]++ : c.other++; }
    return { ...c, pct: { F: pct(c.F, c.total), C: pct(c.C, c.total), A: pct(c.A, c.total), other: pct(c.other, c.total) } };
  };

  const out = {};
  for (const p of parties) {
    const allies = parties.filter(q => q !== p).map(q => {
      const t = { all: [0, 0], gov: [0, 0], other: [0, 0] };
      for (const r of contested) {
        const a = r.vote.positions[p], b = r.vote.positions[q];
        if (!single(a) || !single(b)) continue;
        const same = a === b ? 1 : 0;
        for (const k of ['all', isGov(r) ? 'gov' : 'other']) { t[k][0] += same; t[k][1]++; }
      }
      const cell = ([same, compared]) => ({ same, compared, percentage: pct(same, compared) });
      return { party: q, all: cell(t.all), gov: cell(t.gov), other: cell(t.other) };
    });
    // Stable sort: equal percentages keep the official order.
    allies.sort((x, y) => (y.all.percentage ?? -1) - (x.all.percentage ?? -1));

    const row = byParty[p];
    out[p] = {
      proposals: Object.entries(row.proposals).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
      laws: {
        ...row.laws,
        genNotVoted: row.laws.total - row.laws.genVoted,
        genPercentage: pct(row.laws.genApproved, row.laws.genVoted)
      },
      themes: Object.values(row.themes).sort((a, b) => b.count - a.count),
      /** Every initiative of the group (ids into `initiatives`), most recent entry first. */
      initiatives: [...row.initiatives]
        .sort((a, b) => b.entrada.localeCompare(a.entrada) || Number(b.iniId) - Number(a.iniId))
        .map(x => x.iniId),
      latestCount: LATEST,
      approved: [...row.approved]
        .sort((a, b) => b.finalApproved.localeCompare(a.finalApproved) || Number(b.iniId) - Number(a.iniId))
        .map(x => x.iniId),
      /** Projetos de lei published as law (DR) with no final overall vote in the file. */
      publishedNoFinal: row.publishedNoFinal.map(x => x.iniId),
      profile: { all: profileOf(p, contested), gov: profileOf(p, govVotes) },
      allies
    };
  }

  const sums = parties.reduce((n, p) => n + out[p].proposals.reduce((m, x) => m + x.count, 0), 0);
  if (!sums) throw new Error('No group-authored initiatives found — the author fields may have changed.');
  return { byParty: out, initiatives: refs, contested: contested.length, governmentVotes: govVotes.length };
}
