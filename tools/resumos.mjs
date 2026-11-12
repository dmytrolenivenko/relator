/**
 * resumos.mjs — relator.pt
 *
 * Builds web/public/data/resumos.json: a plain-language summary of the official text of each initiative (law, resolution, deliberation, inquiry, review) (E3), made by AI before publication and checked in code. The rules (which texts, the
 * checks, the prompt) live in lib/resumos.mjs (tested); docs/notas/ai-bakeoff.md has the test that chose the model and prompt.
 *
 *   ar-iniciativas   Iniciativas (IniId, IniDescTipo, IniNr, IniLinkTexto, IniEventos[].DataFase)
 *   ar-texto-<id>    the initiative's official text, as Parliament serves it (always a PDF, even for a ".docx" link)
 *
 * Incremental: the published resumos.json is the starting point. A summary whose link is unchanged is kept with no
 * download; only new or replaced texts are downloaded, and the API is called only for bytes, model or prompt not yet
 * summarised. A summary whose law now has another link, or none, is removed.
 *
 * Optional (run.mjs keeps the published file if this fails), and it never fails for the API's sake: no key, no credit, a
 * rate limit or an outage is a warning, and the texts not done today are tried again tomorrow. A summary that fails the
 * checks is recorded as failed, without its text, so the same bytes are not paid for again.
 *
 * Usage: node tools/resumos.mjs
 *   ANTHROPIC_RELATOR_API_KEY   the key (a GitHub secret given only to this step; an environment variable locally)
 *   VP_RESUMOS_MAX=300          at most this many new summaries per run
 *   VP_RESUMOS_MAX_USD=3        stop calling once a run has spent this much (estimated before each call, read after)
 *   VP_RESUMOS_MINUTES=25       daily runs: start no download or call after this many minutes (the whole job has 60)
 *   VP_RESUMOS_BATCH=1          first fill: one Message Batch at half price; waits for it (usually under an hour)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import Anthropic from '@anthropic-ai/sdk';
import { AR_LICENCE, AR_LICENCE_URL, LIVE_DIR, ROOT, download, fact, fetchArDataset, keepRaw, sha256, writeOut } from './lib/official.mjs';
import {
  MAX_ATTEMPTS, MAX_PAGES, MODEL, MODEL_LABEL, PROMPT_VERSION, SUMMARY_RULE, SYSTEM_PROMPT,
  cacheName, canReuseAnswer, check, checkTitle, costOf, instruction, isPdf, isSettled, laws, needsCall, pageCount, plan, request, splitTitle, toSentences
} from './lib/resumos.mjs';

const KEY = process.env.ANTHROPIC_RELATOR_API_KEY;
const MAX_NEW = Number(process.env.VP_RESUMOS_MAX ?? 300);
const MAX_USD = Number(process.env.VP_RESUMOS_MAX_USD ?? 3);
const BATCH = process.env.VP_RESUMOS_BATCH === '1';
// Daily runs only (a batch has its own wait): 300 texts, one call each, would not fit the job's 60 minutes beside the other steps.
const DEADLINE = BATCH ? Infinity : Date.now() + Number(process.env.VP_RESUMOS_MINUTES ?? 25) * 60_000;
const CONCURRENCY = 2;
// The account allows 500,000 input tokens a minute (28 Oct 2026: four calls at once hit it, and the run gave up for the day). A
// per-minute 429 is waited out (the SDK has already retried it twice within seconds); a spend or credit 429 is not retried.
const RATE_WAIT_MS = 65_000;
const RATE_TRIES = 4;
const callApi = async job => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await client.messages.create(request(job.buf.toString('base64'), `${job.law.type} ${job.law.number}`, job.pages, job.law.type, job.law.title));
    } catch (e) {
      const perMinute = e instanceof Anthropic.RateLimitError && !/spend limit|usage limit|credit/i.test(e.message ?? '');
      if (!perMinute || attempt >= RATE_TRIES) throw e;
      console.log(`↻ limite por minuto na Anthropic (tentativa ${attempt} de ${RATE_TRIES}): espera ${RATE_WAIT_MS / 1000} s`);
      await new Promise(r => setTimeout(r, RATE_WAIT_MS));
    }
  }
};
// Every paid answer is saved here the moment it arrives. The daily job keeps this folder in the GitHub Actions cache even when it
// fails later (a cross-file check runs after this one): a failed run used to throw its summaries away, and the next run paid again.
const ANSWERS = path.join(ROOT, '.resumos-cache');
const savedAnswer = job => {
  try { return JSON.parse(fs.readFileSync(path.join(ANSWERS, cacheName(job.sha)), 'utf8')); } catch { return null; }
};
const saveAnswer = (job, message) => {
  fs.mkdirSync(ANSWERS, { recursive: true });
  fs.writeFileSync(path.join(ANSWERS, cacheName(job.sha)), JSON.stringify({ content: message.content, usage: message.usage, stop_reason: message.stop_reason }));
};
const BATCH_WAIT_MS = 3 * 60 * 60 * 1000;
const BATCH_MAX_BYTES = 150 * 1024 * 1024; // the API takes 256 MB per batch; PDFs travel as base64
// Before a call, its price is estimated from the pages (B0: about 2,300 input tokens a page, 700 for the prompt).
const estimate = pages => costOf({ input_tokens: 2300 * pages + 700, output_tokens: 2000 }, BATCH);

const baseId = key => key.split(':')[0];
const textId = id => `ar-texto-${id}`;

// The published file: what is kept, with its receipts.
const liveFile = path.join(LIVE_DIR, 'resumos.json');
const live = fs.existsSync(liveFile) ? JSON.parse(fs.readFileSync(liveFile, 'utf8')) : { items: {}, sources: [] };
const liveReceipts = new Map((live.sources ?? []).map(s => [baseId(s.id), { ...s, id: baseId(s.id) }]));
const unkey = entry => entry.src ? { ...entry, src: { ...entry.src, source: baseId(entry.src.source) } } : entry;

const ini = await fetchArDataset('DAIniciativas', 'ar-iniciativas', 'Assembleia da República · Iniciativas');
const all = laws(ini.data);
if (!all.length) throw new Error('Iniciativas: no initiative found — the format may have changed. Nothing published.');
const lawById = new Map(all.map(l => [l.id, l]));

const { keep, make, drop, noText } = plan(all, live.items ?? {});
const items = {};
const receipts = new Map();
for (const id of keep) {
  items[id] = unkey(live.items[id]);
  if (items[id].src) receipts.set(textId(id), liveReceipts.get(textId(id)));
}
if (keep.some(id => items[id].src && !receipts.get(textId(id)))) throw new Error('resumos.json: a kept summary has no receipt in the published file. Nothing published.');

const counts = { made: 0, reused: 0, fromCache: 0, kept: keep.length, dropped: drop.length, tooLong: 0, failed: 0, notPdf: 0, notToday: 0 };
let spent = 0, tokensIn = 0, tokensOut = 0;
let stopCalls = KEY ? null : 'no ANTHROPIC_RELATOR_API_KEY';
const client = KEY ? new Anthropic({ apiKey: KEY, timeout: 5 * 60 * 1000 }) : null;

/** One text: download, check it is a readable PDF of at most MAX_PAGES pages; returns what still needs the API. */
async function prepare(law) {
  const buf = await download(law.link);
  const now = new Date().toISOString();
  if (!isPdf(buf)) {
    counts.notPdf++;
    items[law.id] = { link: law.link, sha256: sha256(buf), failed: ['o endereço não devolveu um PDF'], checkedAt: now };
    return null;
  }
  const sha = sha256(buf);
  const pages = pageCount(buf, zlib.inflateSync);
  const previous = live.items?.[law.id];
  const receipt = () => keepRaw(`texto-${law.id}.pdf`, buf, {
    id: textId(law.id), name: `Assembleia da República · Texto ${/^(Proposta|Apreciação)/.test(law.type) ? 'da' : 'do'} ${law.type} ${law.number}`, url: law.link,
    legislature: ini.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  });
  if (!pages) {
    counts.failed++;
    items[law.id] = { link: law.link, sha256: sha, failed: ['número de páginas ilegível'], checkedAt: now };
    return null;
  }
  if (pages > MAX_PAGES) {
    counts.tooLong++;
    receipts.set(textId(law.id), receipt());
    items[law.id] = { link: law.link, src: { source: textId(law.id), field: 'IniLinkTexto' }, sha256: sha, pages, tooLong: true, checkedAt: now };
    return null;
  }
  // Same bytes already summarised with this model and prompt (a new link to an identical file): no call.
  if (previous && !needsCall(previous, sha) && previous.sentences) {
    counts.reused++;
    receipts.set(textId(law.id), receipt());
    items[law.id] = { ...unkey(previous), link: law.link, src: { source: textId(law.id), field: 'IniLinkTexto' } };
    return null;
  }
  return { law, buf, sha, pages, receipt };
}

/** The model's answer for one text → a published summary, or a failure recorded without its text. */
function record(job, message, batch, paidNow = true) {
  const usage = message.usage;
  if (paidNow) { tokensIn += usage.input_tokens; tokensOut += usage.output_tokens; spent += costOf(usage, batch); saveAnswer(job, message); }
  else counts.fromCache++;
  const { title, content } = splitTitle(message.content);
  const sentences = toSentences(content);
  const fails = [...check(sentences, message.stop_reason, job.pages), ...checkTitle(title, job.law.title, sentences)];
  const base = { link: job.law.link, sha256: job.sha, pages: job.pages, model: MODEL, promptVersion: PROMPT_VERSION, instruction: instruction(job.pages, job.law.type, job.law.title), checkedAt: new Date().toISOString() };
  if (fails.length) {
    counts.failed++;
    const before = live.items?.[job.law.id];
    const attempts = before?.failed && before.sha256 === job.sha && before.model === MODEL && before.promptVersion === PROMPT_VERSION ? (before.attempts ?? 1) + 1 : 1;
    items[job.law.id] = { ...base, failed: fails, attempts };
    console.log(`✗ ${job.law.type} ${job.law.number} (tentativa ${attempts} de ${MAX_ATTEMPTS}): ${fails.join('; ')}`);
    return;
  }
  counts.made++;
  receipts.set(textId(job.law.id), job.receipt());
  items[job.law.id] = {
    ...base, src: { source: textId(job.law.id), field: 'IniLinkTexto' }, modelLabel: MODEL_LABEL,
    plainTitle: title,
    sentences: sentences.map(s => ({ text: s.text, pages: s.pages }))
  };
}

/** An API error: transient ones leave the text for tomorrow; a key, credit or limit problem stops calling for this run. */
function apiError(job, e) {
  const msg = `${e.status ?? ''} ${e.message ?? e}`.trim();
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.RateLimitError ||
      /credit balance|spend limit|usage limit/i.test(msg)) stopCalls = msg;
  counts.notToday++;
  console.log(`::warning title=Resumo não feito::${job.law.type} ${job.law.number}: ${msg}`);
}

// No key: nothing is downloaded (there is nothing to send it to); the published summaries are kept or removed as above.
const todo = stopCalls ? [] : make.slice(0, MAX_NEW);
counts.notToday += make.length - todo.length;
const jobs = [];
for (const law of todo) {
  if (Date.now() > DEADLINE) { counts.notToday++; continue; }
  try {
    const job = await prepare(law);
    if (job) jobs.push(job);
  } catch (e) {
    counts.notToday++;
    console.log(`::warning title=Texto não descarregado::${law.type} ${law.number}: ${e.message ?? e}`);
  }
}

if (jobs.length && !stopCalls && BATCH) {
  // First fill: every request in one batch (or a few, by size), half price; results are matched by custom_id, never by order.
  const toSend = [];
  for (const j of jobs) {
    const saved = canReuseAnswer(live.items?.[j.law.id], j.sha) ? savedAnswer(j) : null;
    if (saved) record(j, saved, true, false); else toSend.push(j);
  }
  let planned = 0;
  const chosen = toSend.filter(j => (planned += estimate(j.pages)) <= MAX_USD);
  counts.notToday += toSend.length - chosen.length;
  const groups = [[]];
  let size = 0;
  for (const j of chosen) {
    if (size + j.buf.length * 1.4 > BATCH_MAX_BYTES && groups.at(-1).length) { groups.push([]); size = 0; }
    groups.at(-1).push(j); size += j.buf.length * 1.4;
  }
  for (const group of groups) {
    const byId = new Map(group.map(j => [j.law.id, j]));
    try {
      const created = await client.messages.batches.create({
        requests: group.map(j => ({ custom_id: j.law.id, params: request(j.buf.toString('base64'), `${j.law.type} ${j.law.number}`, j.pages, j.law.type, j.law.title) }))
      });
      console.log(`Batch ${created.id}: ${group.length} textos enviados; à espera do resultado (normalmente menos de 1 hora)…`);
      const t0 = Date.now();
      let batch = created;
      while (batch.processing_status !== 'ended') {
        if (Date.now() - t0 > BATCH_WAIT_MS) throw new Error(`batch ${created.id} still running after ${BATCH_WAIT_MS / 3_600_000} h`);
        await new Promise(r => setTimeout(r, 60_000));
        batch = await client.messages.batches.retrieve(created.id);
        console.log(`  ${batch.processing_status}: ${batch.request_counts.succeeded} feitos, ${batch.request_counts.processing} em curso`);
      }
      for await (const r of await client.messages.batches.results(created.id)) {
        const job = byId.get(r.custom_id);
        if (r.result.type === 'succeeded') record(job, r.result.message, true);
        else apiError(job, new Error(`batch result ${r.result.type}${r.result.error ? `: ${JSON.stringify(r.result.error)}` : ''}`));
        byId.delete(r.custom_id);
      }
    } catch (e) {
      for (const job of byId.values()) apiError(job, e);
    }
  }
} else if (jobs.length) {
  // Daily: a few texts, one call each, CONCURRENCY at a time.
  let next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const saved = canReuseAnswer(live.items?.[job.law.id], job.sha) ? savedAnswer(job) : null;
      if (saved) { record(job, saved, false, false); continue; }
      if (stopCalls || Date.now() > DEADLINE || spent + estimate(job.pages) > MAX_USD) { counts.notToday++; continue; }
      try {
        record(job, await callApi(job), false);
      } catch (e) { apiError(job, e); }
    }
  }));
}
if (stopCalls) console.log(`::warning title=Resumos: sem chamadas à IA::${stopCalls}. Os resumos publicados ficam; os textos em falta são tentados amanhã.`);

// A failure with tries left that this run did not reach stays as it was: its reason stays on the page, and its attempts are not
// counted from 1 again.
for (const law of make) {
  const before = live.items?.[law.id];
  if (!items[law.id] && before?.link === law.link && before.failed && before.model) items[law.id] = unkey(before);
}

// Sorted by id, so the same summaries give the same file.
const sorted = Object.fromEntries(Object.keys(items).sort((a, b) => Number(a) - Number(b)).map(id => [id, items[id]]));
// Every prompt a published summary was made with, word for word (an older summary keeps its own).
const inUse = new Set([PROMPT_VERSION, ...Object.values(sorted).filter(x => x.sentences).map(x => x.promptVersion)]);
const prompts = Object.fromEntries([...inUse].sort().map(v => [v, v === PROMPT_VERSION
  ? { system: SYSTEM_PROMPT }
  : live.prompts?.[v] ?? (() => { throw new Error(`resumos.json: prompt ${v} is in use but its text is not in the published file. Nothing published.`); })()]));
writeOut('resumos.json', {
  generatedAt: new Date().toISOString(),
  legislature: ini.legislature,
  sources: [ini.receipt, ...[...receipts.values()].sort((a, b) => a.id.localeCompare(b.id))],
  model: MODEL,
  modelLabel: MODEL_LABEL,
  promptVersion: PROMPT_VERSION,
  prompts,
  src: {
    items: fact(null, 'ar-iniciativas', 'IniId, IniDescTipo, IniNr, IniLinkTexto, IniEventos[].DataFase', SUMMARY_RULE).src
  },
  noText,
  // Texts the next run will try (today's cap, a limit, an outage, a failure with tries left): the page says so for these.
  waiting: make.filter(l => !sorted[l.id] || !isSettled(sorted[l.id])).map(l => l.id).sort((a, b) => Number(a) - Number(b)),
  items: sorted
});

const shown = Object.values(sorted).filter(x => x.sentences).length;
console.log(`resumos: ${shown} publicados (${counts.made} novos, ${counts.reused} reaproveitados, ${counts.fromCache} de respostas já pagas e guardadas, ${counts.kept} mantidos sem descarregar), ` +
  `${counts.dropped} retirados (texto substituído ou sem ligação), ${counts.tooLong} demasiado longos, ${counts.failed} falharam a verificação, ` +
  `${counts.notPdf} sem PDF, ${counts.notToday} ficam para amanhã; ${make.length} textos a precisar de resumo. ` +
  `Tokens: ${tokensIn} entrada / ${tokensOut} saída; custo estimado US$ ${spent.toFixed(2)}${BATCH ? ' (batch, metade do preço)' : ''}.`);
