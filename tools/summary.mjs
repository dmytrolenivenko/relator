/**
 * summary.mjs — relator.pt
 *
 * Builds web/public/data/summary.json: the few values the home page shows, so it does not load
 * votes.json (several MB). No download and no network: it only reads votes.json, parties.json and
 * activity.json from the same run (VP_OUT_DIR when tools/run.mjs runs it), and cites their receipts.
 *
 *   numbers           counts for "A legislatura em números", each with its rule
 *   latestVotes       the 24 newest first-reading votes, the same rows as votes.json (the home list «O Parlamento agora»: 6 shown, «Mostrar mais» opens the rest)
 *   deckVotes         the 10 newest contested first-reading votes of laws in the Vota tu pool, for the home page question
 *   recentlyApproved  the 5 projetos/propostas de lei most recently approved in the final overall vote
 *   themes            votes per theme (permanent committee, plus "no committee"), as the /votacoes theme filter counts them
 *
 * Every definition is the one the site already uses elsewhere (/votacoes, party pages), and the
 * rule says so. The script stops if a count disagrees with the file it repeats.
 *
 * Usage: node tools/summary.mjs   (after parties.mjs and votes.mjs; run.mjs runs it)
 */
import fs from 'node:fs';
import path from 'node:path';
import { OUT_DIR, citedSources, writeOut } from './lib/official.mjs';
import { SCOPE } from './lib/activity.mjs';

const LATEST = 24;
const DECK = 10;

const read = name => {
  const file = path.join(OUT_DIR, name);
  if (!fs.existsSync(file)) throw new Error(`${name} not found in ${OUT_DIR} — run parties.mjs and votes.mjs first.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};
const votesFile = read('votes.json');
const partiesFile = read('parties.json');
const activityFile = fs.existsSync(path.join(OUT_DIR, 'activity.json')) ? read('activity.json') : null;

if (votesFile.legislature !== partiesFile.legislature) {
  throw new Error(`votes.json (${votesFile.legislature}) and parties.json (${partiesFile.legislature}) are from different legislatures. Nothing written.`);
}

/** The receipt key a file carries for a dataset ("ar-iniciativas" → "ar-iniciativas:4f1b38754948"). */
const keyIn = (file, base) => {
  const s = file.sources.find(x => x.id.split(':')[0] === base);
  if (!s) throw new Error(`No ${base} receipt in the input files.`);
  return s.id;
};
const INI = keyIn(votesFile, 'ar-iniciativas');
const BASE = keyIn(partiesFile, 'ar-base');

/* ------------------------------------------------------------------ *
 * 1. Numbers
 * ------------------------------------------------------------------ */
const votes = votesFile.votes;
const fact = (value, source, field, rule) => ({ value, src: { source, field, rule } });

// Same filter as lib/activity.mjs (the party pages' "Como vota" / "Com quem vota").
const contested = votes.filter(r => !r.unanimous && r.vote.positions && !r.duplicateOf).length;
if (activityFile && activityFile.contested !== contested) {
  throw new Error(`Contested votes: ${contested} here, ${activityFile.contested} in activity.json. The two rules no longer match. Nothing written.`);
}

// Approved in the final overall vote: the final vote votes.json links to each first-reading vote (finalResult), the one /votacoes shows.
// Also the rule of /iniciativas and the party pages (lib/activity.mjs): final overall votes that disagree give no result.
const finalAgrees = iniId => !activityFile || !!activityFile.initiatives?.[iniId]?.finalApproved;
const approvedByIni = new Map();
for (const r of votes) {
  if (r.kind !== 'lei' || r.finalResult?.value !== 'Aprovado' || !r.dates.finalGlobal || !finalAgrees(r.iniId)) continue;
  const known = approvedByIni.get(r.iniId);
  if (!known || r.dates.finalGlobal > known.dates.finalGlobal || (r.dates.finalGlobal === known.dates.finalGlobal && Number(r.id) < Number(known.id))) {
    approvedByIni.set(r.iniId, r);
  }
}

const inParliament = partiesFile.parties.filter(p => p.inParliament);
const seatSum = inParliament.reduce((n, p) => n + p.seats.value, 0);
if (seatSum !== partiesFile.totalSeats) throw new Error(`Seats: parties add up to ${seatSum}, totalSeats is ${partiesFile.totalSeats}. Nothing written.`);
if (inParliament.length !== votesFile.parties.length) {
  throw new Error(`Parties in Parliament: ${inParliament.length} in parties.json, ${votesFile.parties.length} in votes.json. Nothing written.`);
}

const APPROVED_RULE =
  'Projetos e propostas de lei (IniDescTipo) com votação na generalidade nesta legislatura cuja votação final global tem o resultado "Aprovado" (campo resultado, sem alterações). ' +
  'Votação final global = a mesma que a página Votações mostra: a única da fase "Votação final global" ou, havendo várias (uma por texto), ' +
  'a única com a mesma descrição oficial (Votacao[].descricao) que a votação na generalidade; sem essa correspondência, a iniciativa não conta. ' +
  'Uma iniciativa cujas votações finais globais têm resultados diferentes não conta (a mesma regra da página Iniciativas). ' +
  'Cada iniciativa conta uma vez. Projetos de resolução não entram.';

const numbers = {
  votes: fact(votes.length, INI, 'IniEventos[] (Fase "Votação na generalidade").Votacao[]',
    'A mesma contagem da página Votações: votações registadas na fase "Votação na generalidade" de projetos de lei, propostas de lei e projetos de resolução, na legislatura atual. ' +
    'Projetos de resolução votados só na fase "Votação Deliberação" não estão incluídos. Uma votação registada em mais de uma iniciativa conta em cada uma delas.'),
  approved: fact(approvedByIni.size, INI, 'IniDescTipo · Votação final global · Votacao[].resultado', APPROVED_RULE),
  contested: fact(contested, INI, 'IniEventos[].Votacao[].unanime, IniEventos[].Votacao[].detalhe',
    'A mesma contagem das páginas dos partidos («Como vota» e «Com quem vota»). ' + SCOPE),
  seats: fact(partiesFile.totalSeats, BASE, 'Deputados[]',
    'Soma dos deputados com situação atual "Efetivo…" (DepSituacao em vigor na data de geração) de todos os partidos.'),
  parties: fact(inParliament.length, BASE, 'GruposParlamentares[]',
    'Número de siglas na lista GruposParlamentares[] do ficheiro Informação Base da legislatura atual.')
};

/* ------------------------------------------------------------------ *
 * 2. Lists
 * ------------------------------------------------------------------ */
// The rows exactly as votes.json has them (same receipts as on /votacoes). Newest first, one record per vote.
const latestVotes = votes.filter(r => !r.duplicateOf).slice(0, LATEST);

// The home page's question deck: contested votes only (a unanimous vote has nothing to answer), same rows again.
// Only what the Vota tu pool holds (laws, approved or rejected, with a theme and an identified author), so what the reader answers here is counted the same everywhere.
const deckVotes = votes.filter(r => !r.duplicateOf && !r.unanimous && r.vote.positions && r.kind === 'lei' && (r.theme?.id || r.jointTheme?.id) && r.dates.generalidade
  && (r.result.value === 'Aprovado' || r.result.value === 'Rejeitado') && (r.authors.kind === 'grupo' || r.authors.kind === 'outro') && r.authors.names.length).slice(0, DECK);

const recentlyApproved = [...approvedByIni.values()]
  .sort((a, b) => b.dates.finalGlobal.localeCompare(a.dates.finalGlobal) || Number(b.iniId) - Number(a.iniId))
  .slice(0, LATEST)
  .map(r => ({
    iniId: r.iniId,
    type: r.type,
    number: r.number,
    numberSrc: r.numberSrc,
    title: r.title,
    authors: r.authors,
    // The competent committee, as the vote row has it (with its receipt): the theme of the law on the Parlamento card.
    theme: r.theme,
    finalDate: fact(r.dates.finalGlobal, INI, 'Votação final global · Votacao[].data (sem data: IniEventos[].DataFase)'),
    finalResult: r.finalResult,
    link: r.links.official
  }));

/* ------------------------------------------------------------------ *
 * 3. Themes: the options of the /votacoes theme filter, with the count it shows for "Todas"
 * ------------------------------------------------------------------ */
// The /votacoes filter: v.theme.id === id, or no id for "none". Every type, duplicates included (as numbers.votes).
const ORG = keyIn(votesFile, 'ar-orgaos');
const byTheme = new Map();
for (const r of votes) byTheme.set(r.theme.id ?? null, (byTheme.get(r.theme.id ?? null) ?? 0) + 1);
const themeIds = new Set(votesFile.themes.map(t => t.id));
// The rules the vote rows already carry (votes.mjs THEME_RULE / NO_THEME_RULE), not retyped here.
const rowRule = test => {
  const r = votes.find(test);
  if (!r) throw new Error('No vote row to read the theme rule from. Nothing written.');
  return r.theme.src.rule;
};
const THEME_RULE = rowRule(r => themeIds.has(r.theme.id));
const COUNT_FIELD = 'IniEventos[].Comissao[] (Competente = "S"): IdComissao';
const countRule = which =>
  `Votações na generalidade da página Votações (projetos de lei, propostas de lei e projetos de resolução) ${which}: ` +
  'o mesmo número que o filtro Tema dessa página mostra com o tipo «Todas». Uma votação registada em mais de uma iniciativa conta em cada uma delas. ';

const themes = votesFile.themes.map(t => ({
  id: t.id,
  name: t.name,
  src: { source: ORG, field: votesFile.themesSrc.field, rule: votesFile.themesSrc.rule },
  count: fact(byTheme.get(t.id) ?? 0, INI, COUNT_FIELD, countRule('com este tema') + THEME_RULE)
}));
const noTheme = byTheme.get(null) ?? 0;
if (noTheme) {
  // Offered by /votacoes only when some vote has it; the label is the site's ("Nenhuma comissão marcada como competente").
  const NO_THEME_RULE = rowRule(r => !r.theme.id);
  themes.push({
    id: null,
    name: null,
    src: { source: INI, field: 'IniEventos[].Comissao[]', rule: NO_THEME_RULE },
    count: fact(noTheme, INI, 'IniEventos[].Comissao[]', countRule('sem comissão competente') + NO_THEME_RULE)
  });
}
// A competent committee that is not permanent (e.g. eventual) has no option in the /votacoes filter.
const otherCommittees = votes.filter(r => r.theme.id && !themeIds.has(r.theme.id)).length;
const themeSum = themes.reduce((n, t) => n + t.count.value, 0);
if (themeSum + otherCommittees !== votes.length) {
  throw new Error(`Themes: ${themeSum} + ${otherCommittees} (other committees) ≠ ${votes.length} votes. Nothing written.`);
}
const themesSrc = {
  source: INI, field: COUNT_FIELD,
  rule: `As ${votesFile.themes.length} comissões permanentes, pela ordem oficial (numeroOrgao da Composição de Órgãos)` +
    (noTheme ? ', e "Nenhuma comissão marcada como competente"' : '') +
    ': as opções do filtro Tema da página Votações. Cada votação tem um só tema. ' +
    (otherCommittees
      ? `Soma = ${themeSum}; o total de votações é ${votes.length}: ${otherCommittees} têm como comissão competente uma comissão que não é permanente (por exemplo, eventual), sem opção própria nesse filtro.`
      : `Soma = ${themeSum}, igual ao total de votações (${votes.length}).`)
};

const out = {
  generatedAt: votesFile.generatedAt,
  legislature: votesFile.legislature,
  numbers,
  parties: votesFile.parties,
  partiesSrc: votesFile.partiesSrc,
  latestVotes,
  deckVotes,
  deckVotesSrc: {
    source: INI, field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[]',
    rule: `As ${DECK} votações na generalidade mais recentes em que os partidos votaram de forma diferente (não unânimes, com posições conhecidas), pela ordem da página Votações. Servem de perguntas na página inicial; o leitor responde, o ficheiro oficial não muda.`
  },
  latestVotesSrc: {
    source: INI, field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[]',
    rule: `As ${LATEST} votações na generalidade mais recentes (data da votação), pela ordem da página Votações. ` +
      'A mesma votação registada em mais de uma iniciativa aparece uma vez (o registo com o número de votação mais baixo).'
  },
  recentlyApproved,
  recentlyApprovedSrc: {
    source: INI, field: 'IniDescTipo · Votação final global · Votacao[].resultado, Votacao[].data',
    rule: `Os ${LATEST} projetos e propostas de lei aprovados na votação final global com a data dessa votação mais recente; ` +
      'na mesma data, a de identificador (IniId) mais alto primeiro. ' + APPROVED_RULE + ' Título oficial, sem alterações.'
  },
  themes,
  themesSrc
};

/* ------------------------------------------------------------------ *
 * 4. Receipts: the ones cited, as the input files carry them
 *    writeOut keys receipts by their bytes again, so references go back to the dataset id first;
 *    the keys come out the same as in votes.json and parties.json.
 * ------------------------------------------------------------------ */
const all = [...votesFile.sources, ...partiesFile.sources];
const cited = [...citedSources(out)];
const sources = [];
for (const key of cited) {
  const versions = all.filter(s => s.id === key);
  if (!versions.length) throw new Error(`summary.json cites ${key}, which neither votes.json nor parties.json carries. Nothing written.`);
  const base = key.split(':')[0];
  if (sources.some(s => s.id === base)) throw new Error(`Two versions of ${base} cited (${cited.filter(k => k.startsWith(base + ':')).join(', ')}). Nothing written.`);
  // Same bytes in both files: the earliest check time, as the site shows it.
  const earliest = versions.reduce((a, b) => (b.fetchedAt < a.fetchedAt ? b : a));
  sources.push({ ...earliest, id: base });
}
const toBase = v => {
  if (Array.isArray(v)) return v.map(toBase);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'source' && typeof x === 'string' ? x.split(':')[0] : toBase(x)]));
  return v;
};
writeOut('summary.json', { ...toBase(out), sources }, { compact: true });

const written = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'summary.json'), 'utf8'));
const lost = written.sources.map(s => s.id).filter(id => !cited.includes(id));
if (lost.length) throw new Error(`summary.json receipt keys differ from the input files: ${lost.join(', ')}.`);

console.log(`summary.json · ${Object.entries(numbers).map(([k, f]) => `${k} ${f.value}`).join(' · ')}`);
console.log(`temas: ${themes.map(t => `${t.id ?? 'nenhuma'} ${t.count.value}`).join(' · ')} · soma ${themeSum}${otherCommittees ? ` + ${otherCommittees} outras comissões` : ''} = ${votes.length}`);
console.log(`últimas votações: ${latestVotes.map(r => r.id).join(', ')} · aprovadas: ${recentlyApproved.map(r => `${r.type.value} ${r.number} (${r.finalDate.value})`).join(', ')}`);
