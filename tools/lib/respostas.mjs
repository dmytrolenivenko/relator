/**
 * Respostas: how each recipient (a minister, a Câmara, a regulator…) answered the questions and requests deputies sent it,
 * from the Perguntas e Requerimentos file (Destinatarios[]). Read by tools/deputies-activity.mjs into deputados/respostas.json
 * and shown on /deputados. Pure functions, covered by tools/test/respostas.test.mjs.
 *
 * About the recipients, not the deputies: no deputy is named or counted here. Recipients are grouped by their exact
 * name in the file (spaces trimmed only), never merged by guess: a ministry renamed mid-legislature shows as two rows.
 * The file lags Parliament by weeks, so the deadline is judged against the file's own newest entry date, not today.
 */
import { GOVERNMENT_TITLE } from './influence.mjs';

/** The answer period of the Regimento da Assembleia da República, in days. */
export const DEADLINE_DAYS = 30;

export const ANSWERS_RULE =
  'Cada pergunta ou requerimento conta uma vez por destinatário (Destinatarios[]), pelo nome do destinatário como o ficheiro o escreve (nomeEntidade, sem espaços a mais): ' +
  'nomes diferentes são linhas diferentes, também quando um ministério muda de nome. Retirados (retirado = "S") e devolvidos (devolvido = "S") não contam. ' +
  `Prazo = ${DEADLINE_DAYS} dias depois do envio ao destinatário (dataEnvio), o prazo de resposta do Regimento da Assembleia da República; ` +
  'com prorrogação registada (prorrogado = "S"), mais os dias de prazoProrrogacao (uma prorrogação sem número de dias deixa o prazo por saber). ' +
  'O ficheiro chega com semanas de atraso: o prazo é visto na data mais recente de entrada do próprio ficheiro (DtEntrada), não na data de hoje. ' +
  'Enviadas = todas as que contam. Prazo terminado = as que tinham o prazo terminado nessa data. Respondidas = dessas, as que têm pelo menos uma resposta com data (respostas[].dataResposta). ' +
  'Sem resposta = prazo terminado e nenhuma resposta registada. Mediana = dias entre o envio e a primeira resposta, nas respondidas com prazo terminado. ' +
  'Grupo "Governo" = o nome começa por Ministro/Ministra, Secretário/Secretária de Estado, Primeiro-Ministro ou Vice-Primeiro-Ministro. Ordem alfabética, sem classificação.';

export const ANSWER_DOCS_RULE =
  'Documentos de cada resposta como o ficheiro os liga (Destinatarios[].respostas[].ficheiroComTipo[]): o destinatário (nomeEntidade), a data da resposta (dataResposta), ' +
  'o tipo que o ficheiro dá ao documento (Resposta, Anexo) e a ligação oficial, sem alterações. Uma resposta sem documento no ficheiro fica sem ligação.';

const ISO = /^\d{4}-\d{2}-\d{2}/;
const text = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const day = v => { const s = text(v); return ISO.test(s) ? s.slice(0, 10) : null; };
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** The newest entry date of the file (DtEntrada): the day it stands on. */
export function fileDate(questions) {
  return (questions ?? []).map(q => day(q?.DtEntrada)).filter(Boolean).sort().at(-1) ?? null;
}

/** The last day to answer one recipient, or null when it cannot be known (no send date, an extension without days). */
export function deadline(d) {
  const sent = day(d?.dataEnvio);
  if (!sent) return null;
  let n = DEADLINE_DAYS;
  if (text(d.prorrogado) === 'S') {
    const extra = Number(text(d.prazoProrrogacao));
    if (!text(d.prazoProrrogacao) || !Number.isFinite(extra)) return null;
    n += extra;
  }
  return addDays(sent, n);
}

const median = xs => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** Is this name a member of the Government (the start of the name, as in lib/influence.mjs)? */
export const isGovernment = name => GOVERNMENT_TITLE.test(name);

/**
 * Every question of the file → one row per recipient name, alphabetical (Government first), with
 * { name, gov, sent, due, answered, open, median }. `asOf` defaults to the file's newest entry date.
 */
export function answersByRecipient(questions, asOf = fileDate(questions)) {
  if (!Array.isArray(questions) || !questions.length) throw new Error('Perguntas e Requerimentos is empty — the format may have changed.');
  if (!asOf) throw new Error('Perguntas e Requerimentos has no entry date (DtEntrada) — the format may have changed.');
  const rows = new Map();
  for (const q of questions) for (const d of q?.Destinatarios ?? []) {
    const name = text(d?.nomeEntidade);
    if (!name) continue;
    if (text(d.retirado) === 'S' || text(d.devolvido) === 'S') continue;
    if (!rows.has(name)) rows.set(name, { name, gov: isGovernment(name), sent: 0, due: 0, answered: 0, open: 0, waits: [] });
    const r = rows.get(name);
    r.sent++;
    const due = deadline(d);
    if (!due || due >= asOf) continue;
    r.due++;
    const first = (d.respostas ?? []).map(x => day(x?.dataResposta)).filter(Boolean).sort()[0];
    if (first) { r.answered++; r.waits.push(daysBetween(day(d.dataEnvio), first)); } else r.open++;
  }
  return [...rows.values()]
    .map(({ waits, ...r }) => ({ ...r, median: median(waits) }))
    .sort((a, b) => Number(b.gov) - Number(a.gov) || a.name.localeCompare(b.name, 'pt'));
}

/**
 * The answer documents of one recipient (respostas[].ficheiroComTipo[]), as the file lists them: the answer's date, the
 * document's type ("Resposta", "Anexo") and its official link. Only http(s) links.
 */
export function answerFiles(d) {
  const out = [];
  for (const a of d?.respostas ?? []) for (const f of a?.ficheiroComTipo ?? []) {
    const link = text(f?.url);
    if (!/^https?:\/\//.test(link)) continue;
    out.push({ date: day(a.dataResposta), type: text(f.tipo) || null, url: link });
  }
  return out;
}
