/**
 * deputies-activity.mjs — relator.pt
 *
 * Writes web/public/data/deputados/<id>.json, one small file per current deputy, plus
 * deputados/shared.json with every initiative and question once (a group's deputies co-sign
 * the same ones, so per-deputy copies would repeat them hundreds of times):
 *   - initiatives signed, plenary speeches, questions to the Government (with answers),
 *     rapporteur roles, hearings, votos, official trips
 *   - votes where the deputy voted differently from their group (from votes.json)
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
import { AR, OUT_DIR, fetchArDataset, writeOut } from './lib/official.mjs';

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

/* ------------------------------------------------------------------ *
 * 2. Rules, published in every receipt
 * ------------------------------------------------------------------ */
const SRC = {
  initiatives: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Ini[]', rule: 'Iniciativas em que o deputado consta como autor. Título oficial, sem alterações.' },
  speeches: {
    source: 'ar-atividade', field: 'AtividadeDeputadoList[].Intev[]',
    rule: 'Intervenções em plenário, com o tipo (TinDs) e o assunto (IntSu) do ficheiro. ' +
      'Ligação ao Diário da Assembleia da República construída a partir da legislatura, sessão, número, data e primeira página da publicação (PubLg, PubSl, PubNr, PubDtreu, PubDar); sem publicação indicada, sem ligação.'
  },
  questions: {
    source: 'ar-requerimentos', field: 'Id, Tipo, Nr, Assunto, DataEnvio, Destinatarios[].respostas[], Ficheiro',
    rule: 'Perguntas e requerimentos de que o deputado é autor (AtividadeDeputadoList[].Req[], ligados pelo Id ao ficheiro de Perguntas e Requerimentos). ' +
      '"Com resposta" = pelo menos um destinatário com resposta registada. O código ReqTipo não é mostrado: o ficheiro não tem legenda. ' +
      'Perguntas que ainda não constam do ficheiro de Perguntas e Requerimentos (os dois ficheiros são publicados em momentos diferentes) mostram o assunto e a data do ficheiro Atividade dos Deputados e o tipo pelo código ReqPerTp ' +
      '(PER = Pergunta, REQ = Requerimento: correspondência sem exceções em todas as perguntas presentes nos dois ficheiros).'
  },
  rapporteur: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Rel', rule: 'Iniciativas, petições e iniciativas europeias em que o deputado foi relator.' },
  hearings: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Audicoes[] / Audiencias[]', rule: 'Audições e audiências em que o deputado participou, com a comissão e a entidade do ficheiro.' },
  votos: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].ActP[]', rule: 'Votos (de pesar, saudação, etc.) e outras atividades parlamentares de que o deputado é autor.' },
  trips: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Deslocacoes[] / DlE[]', rule: 'Deslocações em representação da Assembleia, com local e datas do ficheiro.' },
  dissent: {
    source: 'ar-iniciativas', field: 'IniEventos[].Votacao[].detalhe',
    rule: 'Votações na generalidade em que o deputado aparece nomeado na linha oficial a votar de forma diferente do seu grupo. ' +
      'Ligação ao deputado: nome parlamentar e grupo iguais aos do ficheiro Atividade dos Deputados; nomes que coincidam com mais do que um deputado não são atribuídos.'
  },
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

const OUT = path.join(OUT_DIR, 'deputados');
fs.rmSync(OUT, { recursive: true, force: true }); // stale files of former deputies must not linger
fs.mkdirSync(OUT, { recursive: true });

const totals = { initiatives: 0, speeches: 0, questions: 0, dissent: 0 };
const KIND = { PER: 'Pergunta', REQ: 'Requerimento' };
const sharedInitiatives = {};
const sharedQuestions = {};
const notYetInRequerimentos = new Set();
const allQuestionIds = new Set();

for (const id of pageIds) {
  const rec = recordById.get(id);
  const lists = rec.AtividadeDeputadoList || [];
  const all = key => lists.flatMap(l => l[key] || []);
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

  writeOut(path.join('deputados', `${id}.json`), {
    generatedAt: new Date().toISOString(),
    legislature: atividade.legislature,
    id,
    name: rec.Deputado.DepNomeParlamentar,
    src: SRC,
    sources: [atividade.receipt, requerimentos.receipt, iniSource],
    initiatives, speeches, questions, rapporteur, hearings, votos, trips, dissent
  }, { compact: true });
}

if (notYetInRequerimentos.size > allQuestionIds.size * 0.02) {
  throw new Error(`${notYetInRequerimentos.size} of ${allQuestionIds.size} questions are missing from Perguntas e Requerimentos — more than two files published a day apart would explain.`);
}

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
