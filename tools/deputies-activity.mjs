/**
 * deputies-activity.mjs — relator.pt
 *
 * Writes web/public/data/deputados/<id>.json, one small file per current deputy, plus
 * deputados/shared.json with every initiative and question once (a group's deputies co-sign
 * the same ones, so per-deputy copies would repeat them hundreds of times):
 *   - initiatives signed, plenary speeches, questions to the Government (with answers),
 *     rapporteur roles, hearings, votos, official trips
 *   - votes where the deputy voted differently from their group (from votes.json)
 *   - flags: a count in any activity list that fell below half of the previous published one is
 *     published as the file gives it, with the previous count next to it (see flagsFor)
 *
 * Nothing is typed by hand. Values are copied; dates are only reformatted to ISO (rule in
 * the receipts). Codes without an official legend (e.g. ReqTipo EI/AL/AC) are not published.
 *
 * Sources
 *   ar-atividade      Assembleia da República · Dados Abertos · Atividade dos Deputados
 *   ar-requerimentos  Assembleia da República · Dados Abertos · Perguntas e Requerimentos
 *   ar-iniciativas    the Iniciativas file behind votes.json (dissenting votes)
 *
 * Run after parties.mjs (deputies.json = who has a page) and votes.mjs (votes.json).
 * Usage: node --max-old-space-size=4096 tools/deputies-activity.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { logFlags } from './lib/flags.mjs';
import { AR, LIVE_DIR, OUT_DIR, ACCEPT_DATA_DROP, warnAccepted, fetchArDataset, versionDay, writeOut } from './lib/official.mjs';

const INITIATIVE_URL = `${AR}/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=`;
const DAR_URL = 'https://debates.parlamento.pt/catalogo/r3/dar/01';
const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };

const romanToInt = s => [...s].reduce((n, c, i, a) => (ROMAN[c] < (ROMAN[a[i + 1]] ?? 0) ? n - ROMAN[c] : n + ROMAN[c]), 0);

/** "03-11-2025" or "2025-10-01 00:00:00.0" → "2025-10-01". Anything else stops the script. */
function iso(value, where) {
  if (!value) return null;
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  throw new Error(`Unexpected date "${s}" in ${where} — the format may have changed.`);
}

const byDateDesc = (a, b) => (b.date ?? '').localeCompare(a.date ?? '');
const text = s => (s == null ? null : String(s).replace(/\s+/g, ' ').trim() || null);

/* ------------------------------------------------------------------ *
 * 1. Load
 * ------------------------------------------------------------------ */
const readOut = name => {
  const file = path.join(OUT_DIR, name);
  if (!fs.existsSync(file)) throw new Error(`${name} not found — run ${name === 'votes.json' ? 'votes.mjs' : 'parties.mjs'} first.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};
const deputiesFile = readOut('deputies.json');
const votesFile = readOut('votes.json');

const atividade = await fetchArDataset('DAAtividadeDeputado', 'ar-atividade', 'Assembleia da República · Atividade dos Deputados');
const requerimentos = await fetchArDataset('DAPerguntasRequerimentos', 'ar-requerimentos', 'Assembleia da República · Perguntas e Requerimentos');

const iniReceipt = votesFile.sources.find(s => s.id.startsWith('ar-iniciativas'));
if (!iniReceipt) throw new Error('votes.json has no Iniciativas receipt.');
// Back to the plain id: writeOut keys it again, to the same "ar-iniciativas:<hash>".
const iniSource = { ...iniReceipt, id: 'ar-iniciativas' };

const reqById = new Map(requerimentos.data.map(r => [String(r.Id), r]));
const records = atividade.data;
if (!Array.isArray(records) || !records.length) throw new Error('Atividade dos Deputados is empty — the format may have changed.');

// The questions rule says this correspondence holds for every question in both files: checked on every run, not assumed.
const KIND = { PER: 'Pergunta', REQ: 'Requerimento' };
const kindMismatch = new Set(); // one line per question, however many co-authors list it
for (const r of records) for (const l of r.AtividadeDeputadoList || []) for (const q of l.Req || []) {
  const req = reqById.get(String(q.ReqId));
  if (req && KIND[q.ReqPerTp] !== text(req.Tipo)) kindMismatch.add(`question ${q.ReqId}: ReqPerTp "${q.ReqPerTp}", Tipo "${req.Tipo}"`);
}
if (kindMismatch.size) {
  throw new Error(`${kindMismatch.size} question(s) where ReqPerTp does not match the Tipo of Perguntas e Requerimentos, but the questions rule says PER = Pergunta, REQ = Requerimento without exceptions:\n  ` +
    [...kindMismatch].slice(0, 20).join('\n  ') + '\nNothing published. Fix the rule (or the mapping) first.');
}

/* ------------------------------------------------------------------ *
 * 2. Rules, published in every receipt
 * ------------------------------------------------------------------ */
const SRC = {
  initiatives: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Ini[]', rule: 'Iniciativas em que o deputado consta como autor, da de identificador (IniId) mais alto para a de mais baixo. Título oficial; espaços seguidos juntos num só.' },
  speeches: {
    source: 'ar-atividade', field: 'AtividadeDeputadoList[].Intev[]',
    rule: 'Intervenções em plenário, com o tipo (TinDs), o assunto (IntSu) e o texto (IntTe) do ficheiro, com espaços seguidos juntos num só. ' +
      'Ligação ao Diário da Assembleia da República construída a partir da legislatura, sessão, número, data e primeira página da publicação (PubLg, PubSl, PubNr, PubDtreu, PubDar); sem publicação indicada, sem ligação. ' +
      'Registos do ficheiro com todos os campos vazios não são contados.'
  },
  questions: {
    source: 'ar-requerimentos', field: 'Id, Tipo, Nr, Assunto, DataEnvio (sem ela, DtEntrada), Destinatarios[].respostas[], Ficheiro',
    rule: 'Perguntas e requerimentos de que o deputado é autor (AtividadeDeputadoList[].Req[], ligados pelo Id ao ficheiro de Perguntas e Requerimentos). ' +
      'Data = DataEnvio; sem ela, DtEntrada. Assunto com espaços seguidos juntos num só. "Com resposta" = pelo menos um destinatário com resposta registada. O código ReqTipo não é mostrado: o ficheiro não tem legenda. ' +
      'Perguntas que ainda não constam do ficheiro de Perguntas e Requerimentos (os dois ficheiros são publicados em momentos diferentes) mostram o assunto e a data do ficheiro Atividade dos Deputados e o tipo pelo código ReqPerTp ' +
      '(PER = Pergunta, REQ = Requerimento: correspondência sem exceções em todas as perguntas presentes nos dois ficheiros).'
  },
  rapporteur: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Rel', rule: 'Iniciativas, petições e iniciativas europeias com o nome do deputado como relator (campo Rel).' },
  hearings: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Audicoes[] / Audiencias[]', rule: 'Audições e audiências registadas na atividade do deputado (Audicoes, Audiencias), com a comissão e a entidade do ficheiro. Registos do ficheiro com todos os campos vazios não são contados.' },
  votos: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].ActP[]', rule: 'Votos (de pesar, saudação, etc.) e outras atividades parlamentares de que o deputado é autor.' },
  trips: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Deslocacoes[] / DlE[]', rule: 'Deslocações registadas no ficheiro (Deslocacoes, DlE), com local e datas do ficheiro.' },
  dissent: {
    source: 'ar-iniciativas', field: 'IniEventos[].Votacao[].detalhe',
    rule: 'Votações na generalidade em que o nome do deputado aparece na linha oficial ("Nome (PARTIDO)"), com a coluna onde o nome aparece e a coluna onde a sigla do partido aparece sem número. ' +
      'Ligação ao deputado: nome parlamentar e sigla (GpSigla) iguais aos do ficheiro Atividade dos Deputados; nomes que coincidam com mais do que um deputado, ou com nenhum, não são atribuídos. Votações registadas mais do que uma vez contam uma vez.'
  },
  flags: 'Quando o número de entradas de uma lista da atividade de um deputado (iniciativas, intervenções, perguntas e requerimentos, relatórios, audições e audiências, votos, deslocações; pelo menos 20 antes) desce para menos de metade ' +
    'face à versão anterior do ficheiro oficial que publicámos, mostramos o número do ficheiro novo e, ao lado, o número e a data da versão anterior. ' +
    'A nota mantém-se até o número voltar a pelo menos metade do anterior. Os dados não são alterados.',
  dates: 'Datas convertidas para AAAA-MM-DD, sem outra alteração.'
};

/* ------------------------------------------------------------------ *
 * 3. Votes against the group: name + group → deputy
 * ------------------------------------------------------------------ */
const keyOf = (name, group) => `${String(name).trim()}|${String(group).trim()}`;
const deputyByKey = new Map();
for (const r of records) {
  const d = r.Deputado;
  for (const g of d.DepGP || []) {
    const k = keyOf(d.DepNomeParlamentar, g.GpSigla);
    deputyByKey.set(k, deputyByKey.has(k) && deputyByKey.get(k) !== String(d.DepCadId) ? 'ambiguous' : String(d.DepCadId));
  }
}
const dissentByDeputy = new Map();
const unmatched = [];
let dissentTotal = 0;
for (const v of votesFile.votes) {
  if (v.duplicateOf) continue; // same joint vote recorded twice: count it once
  for (const x of v.vote.dissent) {
    dissentTotal++;
    const id = deputyByKey.get(keyOf(x.name, x.party));
    if (!id || id === 'ambiguous') { unmatched.push(`${x.name} (${x.party})${id ? ' ambíguo' : ''}`); continue; }
    const list = dissentByDeputy.get(id) ?? [];
    list.push({
      voteId: v.id, iniId: v.iniId, type: v.type.value, number: v.number, title: v.title.value,
      date: v.dates.generalidade, position: x.position, groupPosition: v.vote.positions?.[x.party] ?? null,
      result: v.result.value, line: v.vote.line, url: v.links.official
    });
    dissentByDeputy.set(id, list);
  }
}
if (unmatched.length > dissentTotal * 0.2) {
  throw new Error(`${unmatched.length} of ${dissentTotal} dissenting deputies could not be matched — the name format may have changed.`);
}

/* ------------------------------------------------------------------ *
 * 4. One file per current deputy
 * ------------------------------------------------------------------ */
const pageIds = new Set(deputiesFile.deputies.map(d => String(d.id)));
const recordById = new Map(records.map(r => [String(r.Deputado.DepCadId), r]));
const missing = [...pageIds].filter(id => !recordById.has(id));
if (missing.length) throw new Error(`Deputies without an activity record: ${missing.join(', ')} — the file may be incomplete.`);

const darLink = i => {
  if (i.PubTp !== 'D' || !i.PubDar || !i.PubNr || !i.PubSl || !i.PubDtreu || !i.PubLg) return null;
  const first = String(i.PubDar).split('-')[0].trim();
  if (!/^\d+$/.test(first)) return null;
  return `${DAR_URL}/${romanToInt(i.PubLg)}/${String(i.PubSl).padStart(2, '0')}/${String(i.PubNr).padStart(3, '0')}/${iso(i.PubDtreu, 'Intev')}/${first}`;
};

// Built in memory and written only after every check below passed. Run on its own (OUT_DIR = LIVE_DIR),
// writing early would delete the published files the drop check compares with, and a stop would leave them half-written.
const pages = [];

const totals = { initiatives: 0, speeches: 0, questions: 0, dissent: 0 };

// Same legislature, at least DROP_MIN before, and now less than half: published as the file gives it,
// with a flag the deputy page shows next to the count (the previous count and the date of that file).
// The official file has done this without the change being real (2026-10-06 and 2026-10-07: leaders'
// speeches moved or missing while parlamento.pt still listed them). A flag stays, with its first
// baseline, until the count is back to at least half of it; VP_ACCEPT_DATA_DROP=1 = the drop is real, no flag.
const DROP_MIN = 20;
// Every list a deputy page shows from the Atividade and Perguntas e Requerimentos files (dissent comes from votes.mjs).
const FLAGGED_LISTS = ['initiatives', 'speeches', 'questions', 'rapporteur', 'hearings', 'votos', 'trips'];
/** How many entries a page shows in a list (reports: initiatives, petitions and European initiatives together). */
const countOf = (page, list) => list === 'rapporteur'
  ? ['initiatives', 'petitions', 'european'].reduce((n, k) => n + (page.rapporteur?.[k]?.length ?? 0), 0)
  : page[list]?.length ?? 0;
const flagged = []; // for the log: the flags with the deputy, as run.mjs gathers them
function flagsFor(id, name, legislature, now) {
  const file = path.join(LIVE_DIR, 'deputados', `${id}.json`);
  if (!fs.existsSync(file)) return [];
  const before = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (before.legislature !== legislature) return [];
  const beforeDate = versionDay(before, 'ar-atividade'); // the official file version the previous counts came from
  const flags = [];
  for (const [list, n] of Object.entries(now)) {
    const kept = (before.flags ?? []).find(f => f.list === list);
    const was = kept ? kept.was : countOf(before, list);
    if (was < DROP_MIN || n >= was / 2) continue;
    const flag = { list, was, now: n, wasDate: kept ? kept.wasDate : beforeDate };
    flags.push(flag);
    flagged.push({ kind: 'deputy', id, name, ...flag });
  }
  return flags;
}
const sharedInitiatives = {};
const sharedQuestions = {};
const notYetInRequerimentos = new Set();
const allQuestionIds = new Set();

for (const id of pageIds) {
  const rec = recordById.get(id);
  const lists = rec.AtividadeDeputadoList || [];
  // The file has records with every field empty in these lists: not an activity, not shown (said in their rules).
  // Only here: an empty record anywhere else stays visible rather than being dropped without a word.
  const SKIP_EMPTY = new Set(['Intev', 'Audicoes', 'Audiencias']);
  const filled = r => Object.values(r).some(v => v !== null && v !== undefined && v !== '');
  const all = key => lists.flatMap(l => l[key] || []).filter(r => !SKIP_EMPTY.has(key) || filled(r));
  const rel = key => lists.flatMap(l => l.Rel?.[key] || []);

  const initiatives = [...new Set(all('Ini').map(i => {
    sharedInitiatives[i.IniId] ??= { iniId: String(i.IniId), type: i.IniTpdesc, number: `${i.IniNr}/${i.IniSelLg}`, title: text(i.IniTi), url: INITIATIVE_URL + i.IniId };
    return String(i.IniId);
  }))].sort((a, b) => Number(b) - Number(a));

  const speeches = all('Intev').map(i => ({
    id: String(i.IntId), date: iso(i.PubDtreu, 'Intev'), type: text(i.TinDs), subject: text(i.IntSu), summary: text(i.IntTe),
    dar: i.PubNr ? { number: String(i.PubNr), pages: text(i.PubDar), url: darLink(i) } : null
  })).sort(byDateDesc);

  const questions = [...new Set(all('Req').map(q => {
    const qid = String(q.ReqId);
    allQuestionIds.add(qid);
    if (sharedQuestions[qid]) return qid;
    const r = reqById.get(qid);
    if (!r) {
      if (!KIND[q.ReqPerTp]) throw new Error(`Unknown ReqPerTp "${q.ReqPerTp}" (question ${qid}).`);
      notYetInRequerimentos.add(qid);
      sharedQuestions[qid] = {
        id: qid, kind: KIND[q.ReqPerTp], number: `${q.ReqNr}/${q.ReqLg}/${q.ReqSl}.ª`, subject: text(q.ReqAs),
        date: iso(q.ReqDt, 'Req'), file: null, recipients: [], answered: null
      };
      return qid;
    }
    const recipients = (r.Destinatarios || []).map(d => ({
      name: text(d.nomeEntidade), sent: iso(d.dataEnvio, 'Destinatarios'),
      answers: (d.respostas || []).map(a => iso(a.dataResposta, 'respostas')).filter(Boolean),
      extended: d.prorrogado === 'S', withdrawn: d.retirado === 'S'
    }));
    sharedQuestions[qid] = {
      id: qid, kind: text(r.Tipo), number: `${r.Nr}/${r.Legislatura}/${r.Sessao}.ª`, subject: text(r.Assunto),
      date: iso(r.DataEnvio ?? r.DtEntrada, 'Requerimentos'), file: r.Ficheiro || null,
      recipients, answered: recipients.some(d => d.answers.length > 0)
    };
    return qid;
  }))].sort((a, b) => (sharedQuestions[b].date ?? '').localeCompare(sharedQuestions[a].date ?? '') || Number(b) - Number(a));

  const rapporteur = {
    initiatives: rel('RelatoresIniciativas').map(i => ({
      iniId: String(i.IniId), type: text(i.IniTp), number: `${i.IniNr}/${i.IniSelLg}`, title: text(i.IniTi),
      phase: text(i.RelFase), date: iso(i.AccDtrel, 'RelatoresIniciativas'), url: INITIATIVE_URL + i.IniId
    })).sort(byDateDesc),
    petitions: rel('RelatoresPeticoes').map(p => ({
      id: String(p.PetId), number: `${p.PetNr}/${p.PetSelLgPk}`, subject: text(p.PetAspet), date: iso(p.PecDtrelf, 'RelatoresPeticoes')
    })).sort(byDateDesc),
    european: rel('RelatoresIniEuropeias').map(e => ({
      id: String(e.IneId), reference: text(e.IneReferencia), title: text(e.IneTitulo), date: iso(e.IneDataRelatorio, 'RelatoresIniEuropeias')
    })).sort(byDateDesc)
  };

  const hearing = kind => h => ({
    kind, id: String(h.ActId), number: text(h.ActNr), date: iso(h.AccDtaud, kind), subject: text(h.ActAs),
    committee: text(h.CmsNo), entity: text(h.NomeEntidadeExterna)
  });
  const hearings = [...all('Audicoes').map(hearing('Audição')), ...all('Audiencias').map(hearing('Audiência'))].sort(byDateDesc);

  const votos = all('ActP').map(a => ({
    id: String(a.ActId), type: text(a.ActTpdesc), number: a.ActNr ? String(a.ActNr) : null, subject: text(a.ActAs), date: iso(a.ActDtent, 'ActP')
  })).sort(byDateDesc);

  const trips = [
    ...all('Deslocacoes').map(t => ({ name: text(t.ActAs), place: text(t.ActLoc), from: iso(t.ActDtdes1, 'Deslocacoes'), to: iso(t.ActDtdes2, 'Deslocacoes'), committee: text(t.CmsNo) })),
    ...all('DlE').map(t => ({ name: text(t.DevNo), place: text(t.DevLoc), from: iso(t.DevDtini, 'DlE'), to: iso(t.DevDtfim, 'DlE'), committee: null }))
  ].sort((a, b) => (b.from ?? '').localeCompare(a.from ?? ''));

  const dissent = (dissentByDeputy.get(id) ?? []).sort(byDateDesc);

  totals.initiatives += initiatives.length; totals.speeches += speeches.length; totals.questions += questions.length; totals.dissent += dissent.length;
  const found = flagsFor(id, rec.Deputado.DepNomeParlamentar, atividade.legislature, Object.fromEntries(
    FLAGGED_LISTS.map(list => [list, countOf({ initiatives, speeches, questions, rapporteur, hearings, votos, trips }, list)])));
  const flags = ACCEPT_DATA_DROP ? [] : found;

  pages.push({
    generatedAt: new Date().toISOString(),
    legislature: atividade.legislature,
    id,
    name: rec.Deputado.DepNomeParlamentar,
    src: SRC,
    sources: [atividade.receipt, requerimentos.receipt, iniSource],
    initiatives, speeches, questions, rapporteur, hearings, votos, trips, dissent,
    ...(flags.length ? { flags } : {})
  });
}

// Flagged counts are published as the file gives them (see flagsFor); run.mjs gathers every flag of the run.
if (flagged.length && ACCEPT_DATA_DROP) warnAccepted(flagged);
else logFlags(`Atividade dos Deputados: ${flagged.length} count(s) published with a flag`, flagged);

if (notYetInRequerimentos.size > allQuestionIds.size * 0.02) {
  throw new Error(`${notYetInRequerimentos.size} of ${allQuestionIds.size} questions are missing from Perguntas e Requerimentos — more than two files published a day apart would explain.`);
}

const OUT = path.join(OUT_DIR, 'deputados');
fs.rmSync(OUT, { recursive: true, force: true }); // stale files of former deputies must not linger
fs.mkdirSync(OUT, { recursive: true });
for (const page of pages) writeOut(path.join('deputados', `${page.id}.json`), page, { compact: true });

writeOut(path.join('deputados', 'shared.json'), {
  generatedAt: new Date().toISOString(),
  legislature: atividade.legislature,
  src: SRC,
  sources: [atividade.receipt, requerimentos.receipt, iniSource], // SRC.dissent cites it
  initiatives: sharedInitiatives,
  questions: sharedQuestions
}, { compact: true });

console.log(`legislatura ${atividade.legislature} · ${pageIds.size} deputados`);
console.log(`iniciativas ${totals.initiatives} · intervenções ${totals.speeches} · perguntas/requerimentos ${totals.questions} · votos contra o grupo ${totals.dissent}`);
console.log(`perguntas ainda fora do ficheiro de Perguntas e Requerimentos: ${notYetInRequerimentos.size} de ${allQuestionIds.size}`);
console.log(`votos contra o grupo por atribuir: ${unmatched.length} de ${dissentTotal}${unmatched.length ? ' — ' + [...new Set(unmatched)].join(', ') : ''}`);
