/**
 * deputies-activity.mjs — relator.pt
 *
 * Writes web/public/data/deputados/<id>.json, one small file per current deputy, plus
 * deputados/respostas.json (how each recipient answered the questions: lib/respostas.mjs), and
 * deputados/shared.json with every initiative and question once (a group's deputies co-sign
 * the same ones, so per-deputy copies would repeat them hundreds of times):
 *   - initiatives signed, plenary speeches, questions to the Government (with answers),
 *     rapporteur roles, hearings, votos, official trips
 *   - votes where the deputy voted differently from their group (from votes.json)
 *   - flags: a count in any activity list below half or above double the previous published one is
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
import { logFlags, failIfTooMany } from './lib/flags.mjs';
import { AR, LIVE_DIR, OUT_DIR, ACCEPT_DATA_DROP, warnAccepted, fetchArDataset, versionDay, writeOut } from './lib/official.mjs';
import { committeesOf, questionFiles, voteBriefsByInitiative } from './lib/deputies-shared.mjs';
import { ANSWERS_RULE, ANSWER_DOCS_RULE, answerFiles, answersByRecipient } from './lib/respostas.mjs';

const INITIATIVE_URL = `${AR}/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=`;
const DAR_URL = 'https://debates.parlamento.pt/catalogo/r3/dar/01';
const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };

const romanToInt = s => [...s].reduce((n, c, i, a) => (ROMAN[c] < (ROMAN[a[i + 1]] ?? 0) ? n - ROMAN[c] : n + ROMAN[c]), 0);

// Records the rules cannot read (flag "unreadable"): left out, or published without the odd value; too many fails the run.
const unreadable = [];
const markUnreadable = (id, what, reason) => {
  if (!unreadable.some(f => f.id === id)) unreadable.push({ kind: 'unreadable', id, what, reason });
};

/** "03-11-2025" or "2025-10-01 00:00:00.0" → "2025-10-01". Anything else: null, with an "unreadable" flag. */

function iso(value, where) {
  if (!value) return null;
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  markUnreadable(`date:${where}:${s}`, `Data no campo ${where}`, `«${s}» num formato que não conhecemos; publicado sem data`);
  return null;
}

const byDateDesc = (a, b) => (b.date ?? '').localeCompare(a.date ?? '');
const text = s => (s == null ? null : String(s).replace(/\s+/g, ' ').trim() || null);

/* ------------------------------------------------------------------ *
 * 1. Load
 * ------------------------------------------------------------------ */
const readOut = name => {
  const file = path.join(OUT_DIR, name);
  if (!fs.existsSync(file)) throw new Error(`${name} not found — run ${name === 'votes.json' || name === 'activity.json' ? 'votes.mjs' : 'parties.mjs'} first.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};
const deputiesFile = readOut('deputies.json');
const votesFile = readOut('votes.json');
// Entry dates of initiatives, for the weekly counts (activity.json is built by votes.mjs earlier in the same run).
const activityFile = readOut('activity.json');

const atividade = await fetchArDataset('DAAtividadeDeputado', 'ar-atividade', 'Assembleia da República · Atividade dos Deputados');
const requerimentos = await fetchArDataset('DAPerguntasRequerimentos', 'ar-requerimentos', 'Assembleia da República · Perguntas e Requerimentos');

const iniReceipt = votesFile.sources.find(s => s.id.startsWith('ar-iniciativas'));
if (!iniReceipt) throw new Error('votes.json has no Iniciativas receipt.');
// Back to the plain id: writeOut keys it again, to the same "ar-iniciativas:<hash>".
const iniSource = { ...iniReceipt, id: 'ar-iniciativas' };

const reqById = new Map(requerimentos.data.map(r => [String(r.Id), r]));
// The newest question in Perguntas e Requerimentos: a question dated after it is one that file has not caught up with yet (Parliament
// updates the two files on different days, sometimes weeks apart), not one it lost.
const reqNewest = requerimentos.data.map(r => /^\d{4}-\d{2}-\d{2}/.exec(String(r.DtEntrada ?? ''))?.[0]).filter(Boolean).sort().at(-1) ?? null;
if (!reqNewest) throw new Error('Perguntas e Requerimentos has no entry date (DtEntrada) — the format may have changed.');
const records = atividade.data;
if (!Array.isArray(records) || !records.length) throw new Error('Atividade dos Deputados is empty — the format may have changed.');

// The questions rule says this correspondence holds for every question in both files: checked on every run, not assumed.
const KIND = { PER: 'Pergunta', REQ: 'Requerimento' };
// A question where the two files disagree is left out (flag unreadable); many of them = the rule is wrong, and the run fails.
const kindMismatch = new Set(); // question ids, however many co-authors list it
for (const r of records) for (const l of r.AtividadeDeputadoList || []) for (const q of l.Req || []) {
  const req = reqById.get(String(q.ReqId));
  if (req && KIND[q.ReqPerTp] !== text(req.Tipo)) {
    kindMismatch.add(String(q.ReqId));
    markUnreadable(`question:${q.ReqId}`, `Pergunta/requerimento ${q.ReqId}`,
      `tipo diferente nos dois ficheiros oficiais (ReqPerTp "${q.ReqPerTp}", Tipo "${req.Tipo}"); fica de fora`);
  }
}

/* ------------------------------------------------------------------ *
 * 2. Rules, published in every receipt
 * ------------------------------------------------------------------ */
/** Rules of the comparison values on the deputy page (counts.json "extra"): each one value per deputy, from the lists below. */
const EXTRA_SRC = {
  approved: {
    source: 'ar-iniciativas', field: 'IniEventos[] (Fase "Votação final global", Votacao[].resultado)',
    rule: 'Iniciativas em que o deputado consta como autor (incluindo as que assinou com o grupo parlamentar) aprovadas na votação final global.'
  },
  speakingDays: {
    source: 'ar-atividade', field: 'AtividadeDeputadoList[].Intev[].PubDtreu',
    rule: 'Dias diferentes de reunião plenária com pelo menos uma intervenção do deputado (data da reunião). Registos com todos os campos vazios não contam.'
  },
  answerDays: {
    source: 'ar-requerimentos', field: 'Destinatarios[].dataEnvio, Destinatarios[].respostas[].dataResposta',
    rule: 'Mediana, em dias, entre o envio de cada pergunta ou requerimento do deputado a um destinatário e a primeira resposta desse destinatário. ' +
      'Só destinatários com resposta registada; retirados não contam. Mede quanto tempo o destinatário (quase sempre o Governo) demora a responder.'
  },
  tripDays: {
    source: 'ar-atividade', field: 'AtividadeDeputadoList[].Deslocacoes[] (ActDtdes1, ActDtdes2) / DlE[] (DevDtini, DevDtfim)',
    rule: 'Soma dos dias de cada deslocação (do primeiro ao último dia, ambos incluídos; sem data de fim, um dia). Deslocações sem data de início não contam.'
  },
  youth: {
    source: 'ar-atividade', field: 'AtividadeDeputadoList[].ParlamentoJovens[]',
    rule: 'Sessões do programa Parlamento dos Jovens (debates nas escolas e outras reuniões) registadas na atividade do deputado, com data.'
  }
};
const extraById = {};

const SRC = {
  initiatives: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Ini[]', rule: 'Iniciativas em que o deputado consta como autor, da de identificador (IniId) mais alto para a de mais baixo. Título oficial; espaços seguidos juntos num só.' },
  speeches: {
    source: 'ar-atividade', field: 'AtividadeDeputadoList[].Intev[]',
    rule: 'Intervenções em plenário, com o tipo (TinDs), o assunto (IntSu) e o texto (IntTe) do ficheiro, com espaços seguidos juntos num só. ' +
      'Ligação ao Diário da Assembleia da República construída a partir da legislatura, sessão, número, data e primeira página da publicação (PubLg, PubSl, PubNr, PubDtreu, PubDar); sem publicação indicada, sem ligação. ' +
      'Registos do ficheiro com todos os campos vazios não são contados.'
  },
  questions: {
    source: 'ar-requerimentos', field: 'Id, Tipo, Nr, Assunto, DataEnvio (sem ela, DtEntrada), Destinatarios[].respostas[] (dataResposta, ficheiroComTipo[]), Ficheiro',
    rule: 'Perguntas e requerimentos de que o deputado é autor (AtividadeDeputadoList[].Req[], ligados pelo Id ao ficheiro de Perguntas e Requerimentos). ' +
      'Data = DataEnvio; sem ela, DtEntrada. Assunto com espaços seguidos juntos num só. "Com resposta" = pelo menos um destinatário com resposta registada. O código ReqTipo não é mostrado: o ficheiro não tem legenda. ' +
      ANSWER_DOCS_RULE + ' ' +
      'Perguntas que ainda não constam do ficheiro de Perguntas e Requerimentos (os dois ficheiros são publicados em momentos diferentes) mostram o assunto e a data do ficheiro Atividade dos Deputados e o tipo pelo código ReqPerTp ' +
      '(PER = Pergunta, REQ = Requerimento: correspondência sem exceções em todas as perguntas presentes nos dois ficheiros).'
  },
  rapporteur: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Rel', rule: 'Iniciativas, petições e iniciativas europeias com o nome do deputado como relator (campo Rel).' },
  hearings: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Audicoes[] / Audiencias[]', rule: 'Audições e audiências registadas na atividade do deputado (Audicoes, Audiencias), com a comissão e a entidade do ficheiro. Registos do ficheiro com todos os campos vazios não são contados.' },
  votos: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].ActP[]', rule: 'Votos (de pesar, saudação, etc.) e outras atividades parlamentares de que o deputado é autor.' },
  trips: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Deslocacoes[] / DlE[]', rule: 'Deslocações registadas no ficheiro (Deslocacoes, DlE), com local e datas do ficheiro. Tipo: "Deslocação de comissão" para Deslocacoes; para DlE, o tipo do ficheiro (DevTp).' },
  youth: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].ParlamentoJovens[]', rule: 'Sessões do programa Parlamento dos Jovens registadas na atividade do deputado, com data, escola, círculo, tipo de reunião e sessão (Básico/Secundário) do ficheiro. Sem data, não contam.' },
  friendship: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].Gpa[]', rule: 'Grupos parlamentares de amizade de que o deputado faz parte, com o cargo e as datas do ficheiro. Cada grupo conta uma vez.' },
  delegations: { source: 'ar-atividade', field: 'AtividadeDeputadoList[].DlP[] (DepReunioes[])', rule: 'Delegações permanentes da Assembleia a organizações internacionais de que o deputado faz parte, com o cargo, e as reuniões registadas (título, local, datas). Cada delegação conta uma vez.' },
  dissent: {
    source: 'ar-iniciativas', field: 'IniEventos[].Votacao[].detalhe',
    rule: 'Votações na generalidade em que o nome do deputado aparece na linha oficial ("Nome (PARTIDO)"), com a coluna onde o nome aparece e a coluna onde a sigla do partido aparece sem número. ' +
      'Ligação ao deputado: nome parlamentar e sigla (GpSigla) iguais aos do ficheiro Atividade dos Deputados; nomes que coincidam com mais do que um deputado, ou com nenhum, não são atribuídos. Votações registadas mais do que uma vez contam uma vez.'
  },
  flags: 'Quando o número de entradas de uma lista da atividade de um deputado (iniciativas, intervenções, perguntas e requerimentos, relatórios, audições e audiências, votos, deslocações) ' +
    'desce para menos de metade (pelo menos 20 antes) ou passa a mais do dobro (pelo menos 20 agora), face à versão anterior do ficheiro oficial que publicámos, ' +
    'mostramos o número do ficheiro novo e, ao lado, o número e a data da versão anterior. A comparação é feita só com a versão anterior. Os dados não são alterados.',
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
  const day = iso(i.PubDtreu, 'Intev');
  if (!day) return null; // an unreadable date: no link rather than a broken one
  return `${DAR_URL}/${romanToInt(i.PubLg)}/${String(i.PubSl).padStart(2, '0')}/${String(i.PubNr).padStart(3, '0')}/${day}/${first}`;
};

// Built in memory and written only after every check below passed. Run on its own (OUT_DIR = LIVE_DIR),
// writing early would delete the published files the drop check compares with, and a stop would leave them half-written.
const pages = [];

const totals = { initiatives: 0, speeches: 0, questions: 0, dissent: 0 };

// Same legislature, and a count below half or above double the previous published one (CHANGE_MIN on the
// larger side): published as the file gives it, with a flag the deputy page shows next to the count (the
// previous count and the date of that file). The official file has done this both ways without the change
// being real (2026-10-07/08: hearings linked to other deputies, leaders' speeches missing). Compared with the
// previous version only, so a passing high never stays the reference; the same official files again keep the
// flags they had. VP_ACCEPT_DATA_DROP=1 = the change is real, no flag.
const CHANGE_MIN = 20;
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
  // A rerun on the same official files compares nothing new: the flags of that run stay as they were.
  const shaOf = (page, base) => (page.sources ?? []).find(s => s.id.split(':')[0] === base)?.sha256;
  const sameFiles = shaOf(before, 'ar-atividade') === atividade.receipt.sha256 && shaOf(before, 'ar-requerimentos') === requerimentos.receipt.sha256;
  const beforeDate = versionDay(before, 'ar-atividade'); // the official file version the previous counts came from
  const flags = sameFiles ? (before.flags ?? []) : [];
  if (!sameFiles) for (const [list, n] of Object.entries(now)) {
    const was = countOf(before, list);
    const down = was >= CHANGE_MIN && n < was / 2;
    const up = n >= CHANGE_MIN && n > was * 2;
    // Back near the count before the previous run's flagged change (e.g. 163 → 1 flagged, then 1 → 163): the file recovered, no new flag.
    const prev = (before.flags ?? []).find(f => f.list === list);
    const recovered = prev && n >= prev.was / 2 && n <= prev.was * 2;
    if ((down || up) && !recovered) flags.push({ list, was, now: n, wasDate: beforeDate });
  }
  for (const flag of flags) flagged.push({ kind: 'deputy', id, name, ...flag });
  return flags;
}
// One vote and one committee per initiative, copied from votes.json / activity.json of this run: the deputy page reads them here, not from those files.
const voteByInitiative = voteBriefsByInitiative(votesFile.votes);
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
    sharedInitiatives[i.IniId] ??= {
      iniId: String(i.IniId), type: i.IniTpdesc, number: `${i.IniNr}/${i.IniSelLg}`, title: text(i.IniTi), url: INITIATIVE_URL + i.IniId,
      // Date of the approval in the final global vote (activity.json), null when not approved there.
      finalApproved: activityFile.initiatives?.[String(i.IniId)]?.finalApproved ?? null,
      // The initiative's vote (votes.json): src.vote.
      vote: voteByInitiative.get(String(i.IniId)) ?? null
    };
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
    if (kindMismatch.has(qid)) return null;
    const r = reqById.get(qid);
    if (!r) {
      if (!KIND[q.ReqPerTp]) {
        markUnreadable(`question:${qid}`, `Pergunta/requerimento ${qid}`, `tipo "${q.ReqPerTp}" que não conhecemos; fica de fora`);
        return null;
      }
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
  }))].filter(Boolean).sort((a, b) => (sharedQuestions[b].date ?? '').localeCompare(sharedQuestions[a].date ?? '') || Number(b) - Number(a));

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
    ...all('Deslocacoes').map(t => ({ name: text(t.ActAs), place: text(t.ActLoc), from: iso(t.ActDtdes1, 'Deslocacoes'), to: iso(t.ActDtdes2, 'Deslocacoes'), committee: text(t.CmsNo), kind: 'Deslocação de comissão' })),
    ...all('DlE').map(t => ({ name: text(t.DevNo), place: text(t.DevLoc), from: iso(t.DevDtini, 'DlE'), to: iso(t.DevDtfim, 'DlE'), committee: null, kind: text(t.DevTp) }))
  ].sort((a, b) => (b.from ?? '').localeCompare(a.from ?? ''));

  // Parlamento dos Jovens, friendship groups and permanent delegations (rules in SRC). Repeated blocks of the file count once.
  const youth = all('ParlamentoJovens').filter(x => x.Data).map(x => ({
    date: iso(x.Data, 'ParlamentoJovens'), school: text(x.Estabelecimento), district: text(x.CirculoEleitoral), kind: text(x.TipoReuniao), session: text(x.Sessao)
  })).sort(byDateDesc);
  const friendship = [...new Map(all('Gpa').map(g => [String(g.GplId), {
    id: String(g.GplId), name: text(g.GplNo), role: text(g.CgaCrg), from: iso(g.CgaDtini, 'Gpa'), to: iso(g.CgaDtfim, 'Gpa')
  }])).values()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'pt'));
  const delegations = [...new Map(all('DlP').map(x => [String(x.DepId) + text(x.DepNo), {
    name: text(x.DepNo), role: text(x.CdeCrg),
    meetings: (x.DepReunioes || []).map(m => ({ title: text(m.RenTi), place: text(m.RenLoc), from: iso(m.RenDtIni, 'DepReunioes'), to: iso(m.RenDtFim, 'DepReunioes') }))
      .sort((a, b) => (b.from ?? '').localeCompare(a.from ?? ''))
  }])).values()];

  const dissent = (dissentByDeputy.get(id) ?? []).sort(byDateDesc);

  // The deputy page's comparison values (rules: EXTRA_SRC).
  const dayCount = (from, to) => Math.round((Date.parse(to ?? from) - Date.parse(from)) / 864e5) + 1;
  const waits = questions.flatMap(q => sharedQuestions[q].recipients)
    .filter(r => !r.withdrawn && r.sent && r.answers[0]).map(r => (Date.parse(r.answers[0]) - Date.parse(r.sent)) / 864e5).sort((a, b) => a - b);
  extraById[id] = {
    approved: initiatives.filter(i => activityFile.initiatives?.[i]?.finalApproved).length,
    speakingDays: new Set(speeches.map(s => s.date).filter(Boolean)).size,
    answerDays: waits.length ? Math.round(waits.length % 2 ? waits[waits.length >> 1] : (waits[waits.length / 2 - 1] + waits[waits.length / 2]) / 2) : null,
    tripDays: trips.filter(t => t.from).reduce((n, t) => n + dayCount(t.from, t.to), 0),
    youth: youth.length
  };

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
    initiatives, speeches, questions, rapporteur, hearings, votos, trips, dissent, youth, friendship, delegations,
    ...(flags.length ? { flags } : {})
  });
}

// Flagged counts are published as the file gives them (see flagsFor); run.mjs gathers every flag of the run.
if (flagged.length && ACCEPT_DATA_DROP) warnAccepted(flagged);
else logFlags(`Atividade dos Deputados: ${flagged.length} count(s) published with a flag`, flagged);

// Missing questions dated after that file's newest entry: it is behind, and they are published without their answers ("ainda fora do
// ficheiro"), with a warning. Missing questions it should already have: lost, and more than 2% stops the run.
const lagging = [...notYetInRequerimentos].filter(qid => (sharedQuestions[qid]?.date ?? '') > reqNewest);
const lost = notYetInRequerimentos.size - lagging.length;
if (lost > allQuestionIds.size * 0.02) {
  throw new Error(`${lost} of ${allQuestionIds.size} questions dated up to ${reqNewest} are missing from Perguntas e Requerimentos, which already goes up to that day — the files no longer match.`);
}
if (lagging.length) {
  console.log(`::warning::Perguntas e Requerimentos stops at ${reqNewest}: ${lagging.length} newer question(s) published without their answers until Parliament updates that file.`);
}
failIfTooMany(unreadable, 20, 'Atividade dos Deputados / Perguntas e Requerimentos');
logFlags(`${unreadable.length} record(s) the rules cannot read, left out or without the value, with a flag`, unreadable);

const OUT = path.join(OUT_DIR, 'deputados');
fs.rmSync(OUT, { recursive: true, force: true }); // stale files of former deputies must not linger
fs.mkdirSync(OUT, { recursive: true });
for (const page of pages) writeOut(path.join('deputados', `${page.id}.json`), page, { compact: true });

// A question's official document link is a file of its own (~1.6 MB of long links), loaded only when a question list opens, like the answers' documents.
const questionsOut = Object.fromEntries(Object.entries(sharedQuestions).map(([id, { file, ...q }]) => [id, q]));
// The receipts of the two values copied here from votes.json / activity.json: the same rules, the same Iniciativas file (plain id: writeOut keys it).
const plainSrc = r => ({ ...r, source: String(r.source).replace(/:.*$/, '') });
const sampleVote = votesFile.votes.find(v => v.theme?.src && v.result?.src) ?? votesFile.votes[0];
writeOut(path.join('deputados', 'shared.json'), {
  generatedAt: new Date().toISOString(),
  legislature: atividade.legislature,
  src: {
    ...SRC,
    committee: plainSrc(sampleVote.theme.src),
    vote: { ...plainSrc(sampleVote.result.src), field: 'vote: ' + sampleVote.result.src.field + ' · ' + sampleVote.dates.src.field + ' · ' + sampleVote.vote.src.field, rule: 'Cada iniciativa mostra a sua votação na generalidade como em votes.json: a de data mais recente (a primeira do ficheiro em caso de empate). Resultado, datas, resultado da votação final global, unanimidade, contradição e posição de cada partido copiados da votação. ' + (sampleVote.vote.src.rule ?? '') }
  },
  sources: [atividade.receipt, requerimentos.receipt, iniSource], // SRC.dissent cites it
  voteParties: votesFile.parties,
  // The competent committee (activity.json themeId) of every initiative a deputy page lists: authored, as rapporteur, or voted against the group. src.committee.
  committees: committeesOf(activityFile, pages.flatMap(p => [...p.initiatives, ...p.rapporteur.initiatives.map(r => r.iniId), ...p.dissent.map(d => d.iniId)])),
  initiatives: sharedInitiatives,
  questions: questionsOut,
  ...(unreadable.length ? { flags: unreadable } : {}) // gathered by run.mjs
}, { compact: true });
writeOut(path.join('deputados', 'perguntas-documentos.json'), {
  generatedAt: new Date().toISOString(),
  legislature: atividade.legislature,
  sources: [requerimentos.receipt],
  src: { source: 'ar-requerimentos', field: 'Ficheiro', rule: 'Ligação ao documento oficial da pergunta ou do requerimento (campo Ficheiro do ficheiro de Perguntas e Requerimentos), copiada tal como vem.' },
  files: questionFiles(sharedQuestions)
}, { compact: true });

// How each recipient answered (lib/respostas.mjs): every question of the file, not only current deputies', by recipient.
// About the recipients, never the deputies: no name or count of a deputy goes in. On /deputados, folded.
const recipients = answersByRecipient(requerimentos.data, reqNewest);
writeOut(path.join('deputados', 'respostas.json'), {
  generatedAt: new Date().toISOString(),
  legislature: atividade.legislature,
  sources: [requerimentos.receipt],
  src: {
    source: 'ar-requerimentos',
    field: 'Destinatarios[] (nomeEntidade, dataEnvio, prorrogado, prazoProrrogacao, retirado, devolvido, respostas[].dataResposta), DtEntrada',
    rule: ANSWERS_RULE
  },
  asOf: reqNewest,
  rows: recipients
}, { compact: true });

// The answers' documents (PDF) of the questions on the deputy pages, by question id: a file of its own (~1 MB of long official
// links), loaded only when a deputy's question list is opened, so shared.json stays as small as it was.
const answerDocs = {};
for (const qid of Object.keys(sharedQuestions)) {
  const docs = (reqById.get(qid)?.Destinatarios ?? []).flatMap(d => answerFiles(d).map(f => ({ to: text(d.nomeEntidade), date: f.date, type: f.type, url: f.url })));
  if (docs.length) answerDocs[qid] = docs;
}
writeOut(path.join('deputados', 'respostas-documentos.json'), {
  generatedAt: new Date().toISOString(),
  legislature: atividade.legislature,
  sources: [requerimentos.receipt],
  src: { source: 'ar-requerimentos', field: 'Destinatarios[] (nomeEntidade) · respostas[] (dataResposta, ficheiroComTipo[].tipo, ficheiroComTipo[].url)', rule: ANSWER_DOCS_RULE },
  docs: answerDocs
}, { compact: true });

// The /deputados list ranks everyone by one count: the counts alone, so it never loads 230 pages.
const COUNTED = ['speeches', 'questions', 'initiatives', 'rapporteur', 'dissent', 'hearings', 'trips', 'votos'];
writeOut(path.join('deputados', 'counts.json'), {
  generatedAt: new Date().toISOString(),
  legislature: atividade.legislature,
  src: Object.fromEntries(COUNTED.map(k => [k, {
    ...SRC[k],
    rule: SRC[k].rule + ' Contagem = número de entradas desta lista na página do deputado' + (k === 'rapporteur' ? ' (iniciativas, petições e iniciativas europeias juntas).' : '.')
  }])),
  sources: [atividade.receipt, requerimentos.receipt, iniSource],
  counts: Object.fromEntries(pages.map(p => [p.id, Object.fromEntries(COUNTED.map(k => [k, k === 'dissent' ? p.dissent.length : countOf(p, k)]))])),
  ...lastDates(),
  ...initiativeThemes(),
  extra: extraById,
  extraSrc: EXTRA_SRC
}, { compact: true });

/**
 * Each deputy's 3 most frequent initiative themes: the competent committee the file gives each initiative
 * (activity.json themeId), counted over the initiatives on the deputy's page. Initiatives with no committee are left out.
 */
function initiativeThemes() {
  const names = Object.fromEntries((activityFile.themes ?? []).map(t => [t.id, t.name.trim()]));
  const themes = {};
  for (const p of pages) {
    const by = {};
    for (const id of p.initiatives) {
      const t = activityFile.initiatives?.[id]?.themeId;
      if (t && names[t]) by[t] = (by[t] ?? 0) + 1;
    }
    themes[p.id] = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ name: names[id], n }));
  }
  return {
    themes,
    themesRule: 'Temas: a comissão competente de cada iniciativa (ficheiro de Iniciativas), contada nas iniciativas da página do deputado, ' +
      'incluindo as que assinou com o grupo parlamentar; as 3 mais frequentes. Iniciativas sem comissão ficam de fora.'
  };
}

/**
 * Each deputy's newest date in each list (never after today): shown next to the legislature count, so recent
 * activity is visible without a weekly filter that is empty in weeks without plenary sittings.
 */
function lastDates() {
  const DATED = {
    speeches: p => p.speeches.map(s => s.date),
    questions: p => p.questions.map(id => sharedQuestions[id]?.date),
    initiatives: p => p.initiatives.map(id => activityFile.initiatives?.[id]?.entrada),
    rapporteur: p => ['initiatives', 'petitions', 'european'].flatMap(k => (p.rapporteur?.[k] ?? []).map(x => x.date))
  };
  const today = new Date().toISOString().slice(0, 10);
  const last = {};
  for (const p of pages) {
    const row = {};
    for (const [k, datesOf] of Object.entries(DATED)) {
      const d = datesOf(p).filter(x => x && x <= today).sort().at(-1);
      if (d) row[k] = d;
    }
    last[p.id] = row;
  }
  return {
    last,
    lastSrc: 'Última: a data mais recente dessa lista na página do deputado (nunca depois da data de geração). Datas: intervenções, a da reunião; ' +
      'perguntas e requerimentos, a de envio; iniciativas, a de entrada (ficheiro de Iniciativas); relatórios, a do relatório.'
  };
}

console.log(`legislatura ${atividade.legislature} · ${pageIds.size} deputados`);
console.log(`iniciativas ${totals.initiatives} · intervenções ${totals.speeches} · perguntas/requerimentos ${totals.questions} · votos contra o grupo ${totals.dissent}`);
console.log(`perguntas ainda fora do ficheiro de Perguntas e Requerimentos: ${notYetInRequerimentos.size} de ${allQuestionIds.size}`);
console.log(`votos contra o grupo por atribuir: ${unmatched.length} de ${dissentTotal}${unmatched.length ? ' — ' + [...new Set(unmatched)].join(', ') : ''}`);
