/**
 * resumos.mjs — relator.pt
 *
 * Builds web/public/data/resumos.json: the register of every initiative's official text (law, resolution, deliberation, inquiry, review),
 * plus the plain-language summaries written before 2026-11-18. **No AI call any more** (owner, 2026-11-18: Haiku off, no paid summaries).
 * A new text is downloaded once and recorded (link, SHA-256, page count, receipt) with no summary: that entry is what the Gemini
 * explanation job (tools/explicacoes.mjs) picks up, and its explanation package is what the site shows. Old summaries stay as the
 * fallback for laws that have no package yet.
 *
 *   ar-iniciativas   Iniciativas (IniId, IniDescTipo, IniNr, IniLinkTexto, IniEventos[].DataFase)
 *   ar-texto-<id>    the initiative's official text, as Parliament serves it (always a PDF, even for a ".docx" link)
 *
 * Incremental: the published resumos.json is the starting point. An entry whose link is unchanged is kept with no download; only
 * new or replaced texts are downloaded. An entry whose initiative now has another link, or none, is removed (its summary too).
 *
 * Optional (run.mjs keeps the published file if this fails): a download that fails is tried again tomorrow.
 *
 * Usage: node tools/resumos.mjs
 *   VP_RESUMOS_MAX=300          at most this many new texts downloaded per run
 *   VP_RESUMOS_MINUTES=25       daily runs: start no download after this many minutes (the whole job has 60)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ACCEPT_DATA_DROP, AR_LICENCE, AR_LICENCE_URL, LIVE_DIR, download, fact, fetchArDataset, keepRaw, sha256, writeOut } from './lib/official.mjs';
import { MAX_PAGES, SUMMARY_RULE, isPdf, isSettled, laws, pageCount, plan, sameText } from './lib/resumos.mjs';

const MAX_NEW = Number(process.env.VP_RESUMOS_MAX ?? 300);
const DEADLINE = Date.now() + Number(process.env.VP_RESUMOS_MINUTES ?? 25) * 60_000;

const baseId = key => key.split(':')[0];
const textId = id => `ar-texto-${id}`;

// The published file: what is kept, with its receipts.
const liveFile = path.join(LIVE_DIR, 'resumos.json');
const live = fs.existsSync(liveFile) ? JSON.parse(fs.readFileSync(liveFile, 'utf8')) : { items: {}, sources: [] };
const liveReceipts = new Map((live.sources ?? []).map(s => [baseId(s.id), { ...s, id: baseId(s.id) }]));
const unkey = entry => entry.src ? { ...entry, src: { ...entry.src, source: baseId(entry.src.source) } } : entry;

const ini = await fetchArDataset('DAIniciativas', 'ar-iniciativas', 'Assembleia da República · Iniciativas');
const all = laws(ini.data);
// The file came with IniLinkTexto empty for a law we already registered (18 Nov 2026: 1,011 at once, texts still online).
// A few (≤ BLANKED_MAX): keep the stored link, so the law is neither dropped nor counted as "no text"; a real new text comes with a new link.
// More is Parliament's export being incomplete (owner, 18 Nov 2026: "we have to be alert if something is broken or missing"): the step fails,
// run.mjs keeps the published (complete) file and step 10 turns the job red, green again by itself once the file has its links back.
// votes.mjs keeps the same links on the site meanwhile, so no page loses its link. accept_data_drop = the links really went: drop them.
const BLANKED_MAX = 20;
const blanked = all.filter(l => !l.link && live.items?.[l.id]?.link);
if (blanked.length > BLANKED_MAX && !ACCEPT_DATA_DROP) {
  throw new Error(`Iniciativas: Parliament's file left the text link (IniLinkTexto) empty for ${blanked.length} initiatives that had one ` +
    `(e.g. ${blanked.slice(0, 5).map(l => l.id).join(', ')}). Their texts are still online: the published resumos.json is kept, and the site keeps ` +
    `those links. Green again once the file has its links back. If Parliament really withdrew them, run the job with accept_data_drop.`);
}
if (!ACCEPT_DATA_DROP) for (const l of blanked) l.link = live.items[l.id].link;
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

const counts = { registered: 0, reused: 0, kept: keep.length, dropped: drop.length, tooLong: 0, failed: 0, notPdf: 0, notToday: 0 };

/** One text: download it, check it is a readable PDF, and record it (no summary: the Gemini job explains it). */
async function register(law) {
  const buf = await download(law.link);
  const now = new Date().toISOString();
  if (!isPdf(buf)) {
    counts.notPdf++;
    items[law.id] = { link: law.link, sha256: sha256(buf), failed: ['o endereço não devolveu um PDF'], checkedAt: now };
    return;
  }
  const sha = sha256(buf);
  const pages = pageCount(buf, zlib.inflateSync);
  if (!pages) {
    counts.failed++;
    items[law.id] = { link: law.link, sha256: sha, failed: ['número de páginas ilegível'], checkedAt: now };
    return;
  }
  const previous = live.items?.[law.id];
  const src = { source: textId(law.id), field: 'IniLinkTexto' };
  receipts.set(textId(law.id), keepRaw(`texto-${law.id}.pdf`, buf, {
    shrinkCheck: false, id: textId(law.id), name: `Assembleia da República · Texto ${/^(Proposta|Apreciação)/.test(law.type) ? 'da' : 'do'} ${law.type} ${law.number}`, url: law.link,
    legislature: ini.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  }));
  // Same bytes already summarised (a new link to an identical file): the old summary stays.
  if (sameText(previous, sha)) { counts.reused++; items[law.id] = { ...unkey(previous), link: law.link, src }; return; }
  if (pages > MAX_PAGES) { counts.tooLong++; items[law.id] = { link: law.link, src, sha256: sha, pages, tooLong: true, checkedAt: now }; return; }
  counts.registered++;
  items[law.id] = { link: law.link, src, sha256: sha, pages, checkedAt: now };
}

for (const law of make.slice(0, MAX_NEW)) {
  if (Date.now() > DEADLINE) { counts.notToday++; continue; }
  try { await register(law); } catch (e) {
    counts.notToday++;
    console.log(`::warning title=Texto não descarregado::${law.type} ${law.number}: ${e.message ?? e}`);
  }
}
counts.notToday += Math.max(0, make.length - MAX_NEW);

// Sorted by id, so the same summaries give the same file.
const sorted = Object.fromEntries(Object.keys(items).sort((a, b) => Number(a) - Number(b)).map(id => [id, items[id]]));
// Every prompt a published summary was made with, word for word (an older summary keeps its own).
const inUse = new Set(Object.values(sorted).filter(x => x.sentences).map(x => x.promptVersion));
const prompts = Object.fromEntries([...inUse].sort().map(v => [v,
  live.prompts?.[v] ?? (() => { throw new Error(`resumos.json: prompt ${v} is in use but its text is not in the published file. Nothing published.`); })()]));
writeOut('resumos.json', {
  generatedAt: new Date().toISOString(),
  legislature: ini.legislature,
  sources: [ini.receipt, ...[...receipts.values()].sort((a, b) => a.id.localeCompare(b.id))],
  // No file-wide model since 2026-11-18: every summary names its own (model, modelLabel, promptVersion); new texts have none.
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
console.log(`resumos: sem IA. ${counts.registered} textos novos registados, ${shown} resumos antigos mantidos (${counts.reused} reaproveitados), ` +
  `${counts.kept} entradas mantidas sem descarregar, ${counts.dropped} retiradas (texto substituído ou sem ligação), ${counts.tooLong} demasiado longos, ` +
  `${counts.failed} páginas ilegíveis, ${counts.notPdf} sem PDF, ${counts.notToday} ficam para amanhã.`);
