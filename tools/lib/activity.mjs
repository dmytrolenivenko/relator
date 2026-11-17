/**
 * Party activity (F5.1, F5.2) from the same Iniciativas download as votes.json,
 * so the party page and the vote pages always describe the same file.
 *
 * Only counting and copying. Every rule below is published in the receipts, word for word.
 */

import { AR } from './official.mjs';

const INITIATIVE_URL = `${AR}/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=`;
const LATEST = 10; // the PC list size; a phone shows the first 5 (web core/site/list-page.ts)

// Which votes the profile and agreement figures use. Written once so both rules say the same.
export const SCOPE =
  'Votações da fase "Votação na generalidade" em plenário desta legislatura, sobre projetos de lei, propostas de lei e projetos de resolução ' +
  '(não entram: votações de outras fases, como a votação final global, a votação na especialidade ou a fase "Votação Deliberação", nem outros tipos de iniciativa). ' +
  'Excluídas: as marcadas como unânimes no campo oficial unanime. A mesma votação registada em mais de uma iniciativa conta uma vez.';
const GOV = 'Iniciativas do Governo = votações de iniciativas com autor "Governo" (IniAutorOutros).';
/** "Última fase": written once, used here and in votes.json. */
export const LAST_PHASE_RULE = 'última fase = a fase (Fase) com a data (DataFase) mais recente; na mesma data, a que vem por último no ficheiro';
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
    '"Publicados sem votação final global no ficheiro" = projetos de lei com a fase "Lei (Publicação DR)" mas sem votação na fase "Votação final global" no ficheiro oficial. ' +
    'Um projeto de lei cujas votações da fase "Votação final global" têm resultados diferentes no ficheiro não entra nas contagens dessa fase (há uma nota sobre os dados).',
  themes:
    'Tema = a comissão que o Parlamento marcou como competente (Comissao[] com Competente = "S") mais recentemente. ' +
    'Nome = nome oficial da comissão (Composição de Órgãos); uma comissão que não está entre as permanentes (por exemplo, eventual) tem o nome do campo Nome do ficheiro Iniciativas. ' +
    'Sem essa indicação: "Nenhuma comissão marcada como competente".',
  latest:
    `As ${LATEST} iniciativas do partido com a data de entrada (fase "Entrada") mais recente; na mesma data, a de identificador (IniId) mais alto primeiro. ` +
    'Título oficial, sem alterações; ' + LAST_PHASE_RULE + '.',
  all:
    'Todas as iniciativas do ficheiro Iniciativas da legislatura, de qualquer autor. Título, tipo, número e fases sem alterações. ' +
    'Autor = os partidos em IniAutorGruposParlamentares; sem partido, o campo IniAutorOutros.nome (e iniAutorComissao, quando indicado) e os deputados em IniAutorDeputados. ' +
    'Filtro Deputado = os deputados em IniAutorDeputados (idCadastro, nome), também nas iniciativas de partido: os que a assinaram. ' +
    'IniAutorOutros.nome é mostrado tal como o ficheiro o escreve: "PAR" não tem legenda no ficheiro, e a página oficial da iniciativa mostra o mesmo ("Autor: PAR"). ' +
    'Entrada = data da fase "Entrada"; ' + LAST_PHASE_RULE + '. ' +
    'Votação na generalidade = resultado da votação da fase "Votação na generalidade" (se houver mais do que uma, a mais recente), sem alterações; "sem esta votação" = nenhuma votação nessa fase no ficheiro. ' +
    '"Aprovado na votação final global" = resultado "Aprovado" na votação da fase "Votação final global"; não é indicado quando as votações dessa fase têm resultados diferentes.',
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
 * `oneResult`: several votes in the phase (e.g. one final vote per text) must agree. When they don't, there is
 * no single result: null, without picking one, and `onConflict` gets the votes (flag final-results-differ).
 */
function phaseVote(events, re, { oneResult = false, onConflict } = {}) {
  const votes = events
    .filter(e => re.test(e.Fase || ''))
    .flatMap(e => (e.Votacao || []).map(v => ({ ...v, date: v.data ?? e.DataFase ?? '' })));
  votes.sort((a, b) => a.date.localeCompare(b.date) || Number(a.id) - Number(b.id));
  const v = votes.at(-1);
  if (v && !RESULTS.has(v.resultado)) throw new Error(`Unexpected vote result "${v.resultado}" (vote ${v.id}) — the format may have changed.`);
  if (oneResult && new Set(votes.map(x => x.resultado)).size > 1) {
    onConflict(votes);
    return null;
  }
  return v ?? null;
}

/**
 * Who presented the initiative, as the file states it: the groups (IniAutorGruposParlamentares), else the
 * other author (IniAutorOutros.nome, plus iniAutorComissao when given), and the deputies' names only when
 * no group is named. signers: every deputy the file lists (IniAutorDeputados, by idCadastro), group initiatives
 * included (there they are the deputies who signed it, often a few, sometimes the whole group): the "Deputado" filter.
 */
function authorsOf(i, groups) {
  const o = i.IniAutorOutros;
  return {
    groups,
    other: o?.nome?.trim() || null,
    committee: o?.iniAutorComissao?.trim() || null,
    deputies: groups.length ? [] : (i.IniAutorDeputados || []).map(d => d.nome?.trim()).filter(Boolean),
    signers: [...new Set((i.IniAutorDeputados || []).map(d => String(d.idCadastro ?? '').trim()).filter(Boolean))]
  };
}

/** The event of LAST_PHASE_RULE: the most recent date; on the same date, the later one in the file. */
export function lastEvent(events) {
  return events.reduce((a, e) => (!a || (e.DataFase || '') >= (a.DataFase || '') ? e : a), null);
}

/** What the reader sees for one initiative: official values only, plus the official page. */
function initiativeRef(i, events, theme, fin, groups, gen) {
  const last = lastEvent(events);
  const ref = {
    iniId: String(i.IniId),
    type: i.IniDescTipo,
    number: `${i.IniNr}/${i.IniLeg}`,
    title: i.IniTitulo,
    entrada: events.find(e => /^entrada/i.test(e.Fase || ''))?.DataFase ?? null,
    status: last ? `${last.Fase} (${last.DataFase})` : null,
    url: INITIATIVE_URL + i.IniId,
    authors: authorsOf(i, groups),
    themeId: theme?.id ?? null,
    /** Result of the "Votação na generalidade" (the most recent one, as in the law counts), null when the file has none. */
    genResult: gen?.resultado ?? null,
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
  const themeNames = {};
  /** Initiatives whose final overall votes disagree: no final result, not in the law counts (flag final-results-differ). */
  const finalConflicts = [];

  // 5.1 · what each group proposes; every initiative of the file gets a ref (the /iniciativas page lists them all)
  for (const i of initiatives) {
    const authors = [...new Set((i.IniAutorGruposParlamentares || []).map(g => g.GP).filter(Boolean))];
    const unknown = authors.filter(a => !byParty[a]);
    if (unknown.length) throw new Error(`Initiative ${i.IniId} has authors that are not groups of this legislature: ${unknown.join(', ')}`);

    const events = i.IniEventos || [];
    const theme = themeOf(i);
    const isLaw = i.IniDescTipo === 'Projeto de Lei';
    const gen = phaseVote(events, /^votação na generalidade/i);
    let conflict = null;
    const fin = phaseVote(events, /^votação final global/i, { oneResult: true, onConflict: votes => { conflict = votes; } });
    if (conflict) {
      finalConflicts.push({
        id: String(i.IniId), initiative: `${i.IniDescTipo} ${i.IniNr}/${i.IniLeg}`, url: INITIATIVE_URL + i.IniId, law: isLaw,
        results: [...new Set(conflict.map(x => x.resultado))].join(', '), votes: conflict.map(x => `${x.id} ${x.resultado}`).join(', ')
      });
    }
    const ref = initiativeRef(i, events, theme, fin, authors, gen);
    if (!ref.authors.groups.length && !ref.authors.other && !ref.authors.deputies.length) {
      throw new Error(`Initiative ${i.IniId} has no author in the file — the format may have changed.`);
    }
    refs[ref.iniId] = ref;
    if (theme?.id) themeNames[theme.id] = theme.name;
    if (!authors.length) continue;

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
      } else if (!conflict && events.some(e => /^lei \(publicação dr\)/i.test(e.Fase || ''))) {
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
  const themes = Object.entries(themeNames).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  // The signers' names, once (idCadastro → nome as the file writes it).
  const deputyNames = {};
  for (const i of initiatives) for (const d of i.IniAutorDeputados || []) {
    const id = String(d.idCadastro ?? '').trim(), name = d.nome?.trim();
    if (id && name && !deputyNames[id]) deputyNames[id] = name;
  }
  return { byParty: out, initiatives: refs, themes, deputyNames, finalConflicts, contested: contested.length, governmentVotes: govVotes.length };
}
