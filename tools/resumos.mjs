/**
 * resumos.mjs — relator.pt
 *
 * Builds web/public/data/resumos.json: a plain-language summary of the official text of each initiative (law, resolution, deliberation,
 * inquiry, review) (E3), made by AI. The rule (lib/resumos.mjs): an initiative with a text and no summary → one call → its summary. No
 * review, no content checks; an answer that was cut off or empty is not stored, and the next run calls again.
 *
 *   ar-iniciativas   Iniciativas (IniId, IniDescTipo, IniNr, IniLinkTexto, IniEventos[].DataFase)
 *   ar-texto-<id>    the initiative's official text, as Parliament serves it (always a PDF, even for a ".docx" link)
 *
 * Incremental: the published resumos.json is the starting point. A summary whose link is unchanged is kept with no download; only
 * initiatives with no summary are downloaded and sent. A summary whose initiative now has another link, or none, is removed.
 *
 * Optional (run.mjs keeps the published file if this fails), and it never fails for the API's sake: no key, no credit, a rate limit or an
 * outage is a warning, and the texts not done today are tried again tomorrow.
 *
 * Usage: node tools/resumos.mjs
 *   ANTHROPIC_RELATOR_API_KEY   the key (a GitHub secret given only to this step; an environment variable locally)
 *   VP_RESUMOS_MAX=300          at most this many new summaries per run
 *   VP_RESUMOS_MAX_USD=3        stop calling once a run has spent this much (estimated before each call, read after)
 *   VP_RESUMOS_MINUTES=25       daily runs: start no download or call after this many minutes (the whole job has 60)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import Anthropic from '@anthropic-ai/sdk';
import { AR_LICENCE, AR_LICENCE_URL, LIVE_DIR, download, fact, fetchArDataset, keepRaw, sha256, writeOut } from './lib/official.mjs';
import {
  MAX_PAGES, MODEL, MODEL_LABEL, PROMPT_VERSION, SUMMARY_RULE, SYSTEM_PROMPT,
  check, costOf, instruction, isPdf, isSettled, laws, pageCount, plan, request, sameText, toSentences
} from './lib/resumos.mjs';

const KEY = process.env.ANTHROPIC_RELATOR_API_KEY;
const MAX_NEW = Number(process.env.VP_RESUMOS_MAX ?? 300);
const MAX_USD = Number(process.env.VP_RESUMOS_MAX_USD ?? 3);
// 300 texts, one call each, would not fit the job's 60 minutes beside the other steps.
const DEADLINE = Date.now() + Number(process.env.VP_RESUMOS_MINUTES ?? 25) * 60_000;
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
// Before a call, its price is estimated from the pages (B0: about 2,300 input tokens a page, 700 for the prompt).
const estimate = pages => costOf({ input_tokens: 2300 * pages + 700, output_tokens: 2000 });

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

const counts = { made: 0, reused: 0, kept: keep.length, dropped: drop.length, tooLong: 0, failed: 0, notPdf: 0, notToday: 0 };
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
    shrinkCheck: false, id: textId(law.id), name: `Assembleia da República · Texto ${/^(Proposta|Apreciação)/.test(law.type) ? 'da' : 'do'} ${law.type} ${law.number}`, url: law.link,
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
  // Same bytes already summarised (a new link to an identical file): no call.
  if (sameText(previous, sha)) {
    counts.reused++;
    receipts.set(textId(law.id), receipt());
    items[law.id] = { ...unkey(previous), link: law.link, src: { source: textId(law.id), field: 'IniLinkTexto' } };
    return null;
  }
  return { law, buf, sha, pages, receipt };
}

/** The model's answer for one text → its summary; an answer cut off or empty is not stored (the next run calls again). */
function record(job, message) {
  const usage = message.usage;
  tokensIn += usage.input_tokens; tokensOut += usage.output_tokens; spent += costOf(usage);
  const sentences = toSentences(message.content);
  const fails = check(sentences, message.stop_reason);
  if (fails.length) {
    counts.failed++;
    console.log(`✗ ${job.law.type} ${job.law.number}: ${fails.join('; ')} (tentado de novo na próxima corrida)`);
    return;
  }
  counts.made++;
  receipts.set(textId(job.law.id), job.receipt());
  items[job.law.id] = {
    link: job.law.link, sha256: job.sha, pages: job.pages, model: MODEL, promptVersion: PROMPT_VERSION,
    instruction: instruction(job.pages, job.law.type, job.law.title), checkedAt: new Date().toISOString(),
    src: { source: textId(job.law.id), field: 'IniLinkTexto' }, modelLabel: MODEL_LABEL,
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

if (jobs.length) {
  // A few texts, one call each, CONCURRENCY at a time.
  let next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      if (stopCalls || Date.now() > DEADLINE || spent + estimate(job.pages) > MAX_USD) { counts.notToday++; continue; }
      try {
        record(job, await callApi(job));
      } catch (e) { apiError(job, e); }
    }
  }));
}
if (stopCalls) console.log(`::warning title=Resumos: sem chamadas à IA::${stopCalls}. Os resumos publicados ficam; os textos em falta são tentados amanhã.`);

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
  // Texts the next run will try (today's cap, a limit, an outage, an answer cut off): the page says so for these.
  waiting: make.filter(l => !sorted[l.id] || !isSettled(sorted[l.id])).map(l => l.id).sort((a, b) => Number(a) - Number(b)),
  items: sorted
});

const shown = Object.values(sorted).filter(x => x.sentences).length;
console.log(`resumos: ${shown} publicados (${counts.made} novos, ${counts.reused} reaproveitados, ${counts.kept} mantidos sem descarregar), ` +
  `${counts.dropped} retirados (texto substituído ou sem ligação), ${counts.tooLong} demasiado longos, ${counts.failed} respostas cortadas ou vazias, ` +
  `${counts.notPdf} sem PDF, ${counts.notToday} ficam para amanhã; ${make.length} textos a precisar de resumo. ` +
  `Tokens: ${tokensIn} entrada / ${tokensOut} saída; custo estimado US$ ${spent.toFixed(2)}.`);
