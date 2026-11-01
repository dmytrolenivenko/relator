/**
 * influence.mjs — relator.pt
 *
 * Builds web/public/data/influencia.json: who Parliament's committees heard (Audições), who asked to be received by them
 * (Audiências), whose opinion they asked for and received (pareceres), and which initiatives were open to public
 * consultation (apreciação pública), in the current legislature. The Influência section of the site, until the lobbying
 * law's own lists exist (Lei 5-A/2026: the RTRI from 1 Jan 2027).
 * Also web/public/data/plenario.json, from the same Atividades download: motions, the Government programme, interpelações
 * and the elections to outside bodies (AtividadesGerais.Atividades[], lib/plenario.mjs), shown on /votacoes.
 *
 *   ar-atividades    Assembleia da República · Dados Abertos · Atividades (Audicoes, Audiencias, AtividadesGerais)
 *   ar-atividade     Atividade dos Deputados (only the committee names: CmsAb → CmsNo)
 *   ar-iniciativas   Iniciativas (PedidosParecer, PareceresRecebidos, apreciação pública, the hearings each one cites)
 *
 * Organisations are shown as the file writes them, never matched to anything by name. The rules live in lib/influence.mjs
 * (tested). A record the rules cannot read in part is published without that part, with an `unreadable` entry; more than
 * 20 stops the run, and run.mjs keeps the published copy.
 *
 * Usage: node tools/influence.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { AR, OUT_DIR, download, fetchArDataset, fact, writeOut } from './lib/official.mjs';
import { parseLine } from './lib/vote-line.mjs';
import {
  CATALOGUE_RULE, CHANGE_RULE, CONTRIBUTION_RULE, DIPLOMA_RULE, LAW_VOTE_RULE,
  catalogueCheck, diplomasByInitiative, lawDocuments, lawVotes, standingCounts
} from './lib/law-outcome.mjs';
import { STAGE_RULE, stageOf } from './lib/stages.mjs';
import {
  COMMITTEE_RULE, CONSULTATION_RULE, GROUP_RULE, HEARING_RULE, OPINION_RULE,
  committeeNames, fromInitiatives, hearings, initiativeIndex
} from './lib/influence.mjs';
import { ELECTIONS_RULE, MOTIONS_RULE, plenaryEvents } from './lib/plenario.mjs';

const MAX_UNREADABLE = 20;

const atividades = await fetchArDataset('DAatividades', 'ar-atividades', 'Assembleia da República · Atividades');
const atividade = await fetchArDataset('DAAtividadeDeputado', 'ar-atividade', 'Assembleia da República · Atividade dos Deputados');
const ini = await fetchArDataset('DAIniciativas', 'ar-iniciativas', 'Assembleia da República · Iniciativas');
const dip = await fetchArDataset('DADiplomasAprovados', 'ar-diplomas', 'Assembleia da República · Diplomas Aprovados');

// Every party code the register knows (parties.mjs runs first): a vote line or an amendment title is read against this list only.
const partiesFile = path.join(OUT_DIR, 'parties.json');
if (!fs.existsSync(partiesFile)) throw new Error(`parties.json not found in ${OUT_DIR} — run parties.mjs first.`);
const partiesData = JSON.parse(fs.readFileSync(partiesFile, 'utf8'));
const codes = partiesData.parties.map(p => p.code);
/** The groups with seats today, in the register's order: the columns of every vote bar. */
const inParliament = partiesData.parties.filter(p => p.inParliament).map(p => p.code);
if (!codes.length) throw new Error('parties.json has no party codes — the format may have changed.');

const names = committeeNames(atividade.data);
if (!names.size) throw new Error('Atividade dos Deputados: no committee code (CmsAb) found — the format may have changed.');
const fromIni = fromInitiatives(ini.data);
const audicoes = hearings(atividades.data.Audicoes, 'audicao', names, fromIni.refs);
const audiencias = hearings(atividades.data.Audiencias, 'audiencia', names, fromIni.refs);
if (!audicoes.rows.length || !audiencias.rows.length) throw new Error('Atividades: no Audicoes or no Audiencias — the format may have changed.');

// The outcome: what changed in each law, who wrote in, how each group voted, and the law it became (lib/law-outcome.mjs).
const docs = lawDocuments(ini.data, codes);
const lawVote = lawVotes(ini.data, codes, parseLine);
const diplomas = diplomasByInitiative(Array.isArray(dip.data) ? dip.data : Object.values(dip.data)[0]);

// Motions, the Government programme, interpelações and elections to outside bodies (lib/plenario.mjs): plenario.json, for /votacoes.
const plenary = plenaryEvents(atividades.data);

const unreadable = [...audicoes.unreadable, ...audiencias.unreadable, ...fromIni.unreadable, ...lawVote.unreadable, ...plenary.unreadable];
if (unreadable.length > MAX_UNREADABLE) {
  throw new Error(`Influência: ${unreadable.length} records cannot be read (limit ${MAX_UNREADABLE}): ${unreadable.slice(0, 5).map(u => `${u.kind} ${u.id}: ${u.why}`).join('; ')} — the format may have changed. Nothing published.`);
}

// Hearings an initiative cites that the Atividades file does not carry: shown on the initiative's page with the date only.
const known = new Set([...audicoes.rows.map(r => `audicao:${r.id}`), ...audiencias.rows.map(r => `audiencia:${r.id}`)]);
const unmatched = {};
for (const [id, list] of fromIni.cited) {
  const missing = list.filter(x => !known.has(`${x.kind}:${x.id}`));
  if (missing.length) unmatched[id] = missing;
}

const used = new Set([
  ...audicoes.rows.flatMap(r => r.ini), ...audiencias.rows.flatMap(r => r.ini),
  ...fromIni.opinions.map(o => o.ini), ...fromIni.consultations.map(c => c.ini), ...Object.keys(unmatched),
  ...docs.contributions.keys()
]);
// One entry per law on the Influência screens: only what the file has for it.
const outcome = {};
for (const id of used) {
  const o = {
    ...(diplomas.has(id) ? { diploma: diplomas.get(id) } : {}),
    ...(docs.changes.has(id) ? { changes: docs.changes.get(id) } : {}),
    ...(docs.contributions.has(id) ? { contributions: docs.contributions.get(id) } : {}),
    ...(lawVote.votes.has(id) ? { votes: lawVote.votes.get(id) } : {})
  };
  if (Object.keys(o).length) outcome[id] = o;
}

// The watch for the lobbying law's lists: Parliament's open-data catalogue, read on every run. A page that is not the
// catalogue any more is reported in the file and on the screen, never guessed; the rest of the file is still published.
let catalogue;
try {
  const html = (await download(`${AR}/Cidadania/Paginas/DadosAbertos.aspx`)).toString('utf8');
  catalogue = { checkedAt: new Date().toISOString(), ...catalogueCheck(html) };
  if (catalogue.unknown.length) console.warn(`::warning::Dados Abertos: new dataset(s) ${catalogue.unknown.join(', ')} — not read yet (RTRI? meetings?). Add a rule.`);
} catch (e) {
  catalogue = { checkedAt: new Date().toISOString(), error: String(e.message ?? e) };
  console.warn(`::warning::Dados Abertos catalogue not checked: ${catalogue.error}`);
}
const committees = Object.fromEntries([...names].filter(([, n]) => n).sort(([a], [b]) => a.localeCompare(b)));

writeOut('influencia.json', {
  generatedAt: new Date().toISOString(),
  legislature: atividades.legislature,
  sources: [atividades.receipt, atividade.receipt, ini.receipt, dip.receipt],
  src: {
    audicoes: fact(null, 'ar-atividades', 'Audicoes[] (IDAudicao, NumeroAudicao, Data, Entidades, Assunto); IniEventos[].Comissao[].Audicoes[].id (Iniciativas)', HEARING_RULE).src,
    audiencias: fact(null, 'ar-atividades', 'Audiencias[] (IDAudiencia, NumeroAudiencia, Data, Entidades, Assunto, Concedida); IniEventos[].Comissao[].Audiencias[].id (Iniciativas)', HEARING_RULE).src,
    groups: fact(null, 'ar-atividades', 'Audicoes[] / Audiencias[] (Entidades, Assunto)', GROUP_RULE).src,
    committees: fact(null, 'ar-atividade', 'AtividadeDeputadoList[].Audicoes[] / Audiencias[] (CmsAb, CmsNo)', COMMITTEE_RULE).src,
    opinions: fact(null, 'ar-iniciativas', 'IniEventos[].Comissao[] (Nome, PedidosParecer[].nome, PareceresRecebidos[].nome, link)', OPINION_RULE).src,
    consultations: fact(null, 'ar-iniciativas', 'IniEventos[].Comissao[] (Nome, DatainicioApreciacaoPublica, DatafimApreciacaoPublica)', CONSULTATION_RULE).src,
    initiatives: fact(null, 'ar-iniciativas', 'IniId, IniDescTipo, IniNr, IniLeg, IniTitulo', 'Tipo, número e título oficiais, sem alterações.').src,
    stages: fact(null, 'ar-iniciativas', 'IniEventos[] (Fase, DataFase, Votacao)', STAGE_RULE).src,
    changes: fact(null, 'ar-iniciativas', 'IniEventos[].Comissao[].Documentos[] (TipoDocumento, TituloDocumento, DataDocumento, URL)', CHANGE_RULE).src,
    contributions: fact(null, 'ar-iniciativas', 'IniEventos[].Comissao[].Documentos[] (TituloDocumento, DataDocumento, URL)', CONTRIBUTION_RULE).src,
    votes: fact(null, 'ar-iniciativas', 'IniEventos[] (Fase) · Votacao[] (id, data, resultado, detalhe, unanime)', LAW_VOTE_RULE).src,
    diplomas: fact(null, 'ar-diplomas', 'Tipo, Numero, Numero2, AnoCivil, Publicacao[] (pubTipo, pubdt, URLDiario), Iniciativas[].IniId', DIPLOMA_RULE).src,
    catalogue: { source: 'ar-iniciativas', field: `${AR}/Cidadania/Paginas/DadosAbertos.aspx`, rule: CATALOGUE_RULE }
  },
  parties: inParliament,
  committees,
  counts: standingCounts(ini.data, atividades.legislature, stageOf, diplomas),
  initiatives: initiativeIndex(ini.data, used, stageOf),
  audicoes: audicoes.rows,
  audiencias: audiencias.rows,
  opinions: fromIni.opinions,
  consultations: fromIni.consultations,
  unmatched,
  outcome,
  catalogue,
  ...(unreadable.length ? { unreadable } : {})
}, { compact: true });

// A small file of its own: /votacoes reads it without loading the whole of influencia.json.
writeOut('plenario.json', {
  generatedAt: new Date().toISOString(),
  legislature: atividades.legislature,
  sources: [atividades.receipt],
  src: {
    motions: fact(null, 'ar-atividades', 'AtividadesGerais.Atividades[] (Tipo MOC, PRG, ITG: DescTipo, Numero, AutoresGP, TipoAutor, Assunto, DataAgendamentoDebate, DataEntrada, VotacaoDebate[], Publicacao[], PublicacaoDebate[])', MOTIONS_RULE).src,
    elections: fact(null, 'ar-atividades', 'AtividadesGerais.Atividades[] (Tipo OEX: OrgaoExterior, Assunto, Eleitos[].nome, Eleitos[].cargo, Observacoes, DataAgendamentoDebate, DataEntrada, Publicacao[])', ELECTIONS_RULE).src
  },
  motions: plenary.motions,
  elections: plenary.elections,
  ...(plenary.unreadable.length ? { unreadable: plenary.unreadable } : {})
}, { compact: true });

console.log(`plenário ${atividades.legislature}: ${plenary.motions.length} moções, programa e interpelações, ${plenary.elections.length} eleições e composições de órgãos ` +
  `(${plenary.elections.filter(e => e.elected.length).length} com eleitos no ficheiro).`);
console.log(`influência ${atividades.legislature}: ${audicoes.rows.length} audições, ${audiencias.rows.length} audiências, ` +
  `${fromIni.opinions.length} iniciativas × comissão com pareceres, ${fromIni.consultations.length} apreciações públicas, ` +
  `${Object.keys(outcome).length} leis com documentos, votações ou diploma; catálogo: ${catalogue.error ? 'não verificado' : `${catalogue.pages.length} conjuntos, ${catalogue.unknown.length} novo(s)`}` +
  (unreadable.length ? `, ${unreadable.length} registo(s) com partes ilegíveis` : '') + '.');
