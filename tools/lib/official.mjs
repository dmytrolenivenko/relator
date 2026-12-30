/**
 * Shared by every tools/*.mjs script: download an official file (once per run, with a
 * timeout), keep an untouched copy, and return the receipt the site shows (URL, SHA-256,
 * bytes, time).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { flagLine } from './flags.mjs';
import { weeklyDue, weeklyMark } from './weekly.mjs';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', '..');
// What the site serves. tools/run.mjs points OUT_DIR at a staging folder (VP_OUT_DIR) and
// swaps it in only when every script passed, so the site never shows a half-written run.
export const LIVE_DIR = path.join(ROOT, 'web', 'public', 'data');
export const OUT_DIR = process.env.VP_OUT_DIR ? path.resolve(process.env.VP_OUT_DIR) : LIVE_DIR;
// Raw copies: not committed, not published, left out of the site build; kept only on this machine (the fallback below reads them).
// Named by fingerprint, so a new copy never replaces one in use: they go straight to the live folder.
export const RAW_DIR = path.join(LIVE_DIR, 'raw');

/** Local file behind a site path from a receipt ("data/raw/…", "data/logos/…"). */
export function localCopy(sitePath) {
  if (sitePath.startsWith('data/raw/')) return path.join(RAW_DIR, sitePath.slice('data/raw/'.length));
  if (sitePath.startsWith('data/')) return path.join(OUT_DIR, sitePath.slice('data/'.length));
  throw new Error(`Unexpected site path "${sitePath}" — expected data/…`);
}

export const AR = 'https://www.parlamento.pt';
// Word for word from the open-data page (AR_LICENCE_URL); shown on /sobre#fontes with a link to it.
export const AR_LICENCE = '"Os dados podem ser livremente reutilizados por qualquer instituição ou pessoa para a criação de novos conteúdos, devendo apenas ser mencionada a fonte (Assembleia da República)"';
export const AR_LICENCE_URL = `${AR}/Cidadania/Paginas/DadosAbertos.aspx`;

export const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

// A script that dies because an official site could not be reached (not because a file changed) exits with this code.
// tools/run.mjs then keeps that step's published outputs and goes on, instead of stopping the whole run: parlamento.pt
// refuses GitHub's runners for minutes at a time (30 Oct 2026: 150 s of retries, all refused). A file that downloaded
// but did not read right still exits 1 and stops the run: that is a change to look at, not an outage.
export const UNREACHABLE = 4;
const SITE_DOWN_STATUS = new Set([403, 408, 429, 500, 502, 503, 504]);
/** Marks an error as "the site was not there"; the exit code below reads the mark, also through a wrapping error's `cause`. */
const unreachable = err => Object.assign(err, { unreachable: true });
export const isUnreachable = err => !!err && (err.unreachable || isUnreachable(err.cause));
process.on('uncaughtException', err => {
  console.error(err);
  if (isUnreachable(err)) console.error(`\nUnreachable site, not a parse error: exit ${UNREACHABLE} (tools/run.mjs keeps this step's published data).`);
  process.exit(isUnreachable(err) ? UNREACHABLE : 1);
});

const fmtAgo = since => `${Math.round((Date.now() - since) / 1000)} s`;
const DOWNLOAD_TIMEOUT_MS = 5 * 60 * 1000; // a stalled connection fails (and is retried) instead of hanging the run
// Set by tools/run.mjs: within one run, a URL is downloaded once and every later script reads the
// same bytes, so parties.mjs and votes.mjs cite the same version of the files they share.
const CACHE_DIR = process.env.VP_CACHE_DIR ? path.resolve(process.env.VP_CACHE_DIR) : null;

// Official sites rate-limit bursts (the Tribunal Constitucional answers 429): space requests to the same site.
const GAP_MS = 1000;
// A site that states its own pace in robots.txt gets it: the CNE asks for `Crawl-delay: 10` (checked 11 Nov 2026).
const GAP_MS_BY_HOST = { 'www.cne.pt': 10 * 1000 };
const RATE_LIMITED_WAIT_MS = 60 * 1000;
const NETWORK_TRIES = 5;
const NETWORK_WAIT_MS = 15 * 1000;
const lastHit = new Map();
async function pace(url) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) || 0) + (GAP_MS_BY_HOST[host] ?? GAP_MS) - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastHit.set(host, Date.now());
}

// A site that refused every try is not tried again for DOWN_FOR_MS, by this script or a later one of the run (a mark in
// VP_CACHE_DIR): each download would otherwise wait out the same 150 s, and a few of those reach the job's timeout.
export const DOWN_FOR_MS = 3 * 60 * 1000;
const downHere = new Map();
const downMark = host => CACHE_DIR && path.join(CACHE_DIR, `down-${host}`);
function downSince(host) {
  const mark = downMark(host);
  return downHere.get(host) ?? (mark && fs.existsSync(mark) ? Number(fs.readFileSync(mark, 'utf8')) : 0);
}
function markDown(host) {
  downHere.set(host, Date.now());
  if (!CACHE_DIR) return;
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(downMark(host), String(Date.now()));
}

/** Fetch with a browser-like user agent (some parlamento.pt pages return less without one), a timeout, two retries on an HTTP error and four on a failed connection. */
export async function download(url, { tries = NETWORK_TRIES } = {}) {
  const cached = CACHE_DIR && path.join(CACHE_DIR, sha256(url));
  if (cached && fs.existsSync(cached)) return fs.readFileSync(cached);
  const host = new URL(url).host;
  const since = downSince(host);
  if (Date.now() - since < DOWN_FOR_MS) {
    throw unreachable(new Error(`${host} refused every try ${fmtAgo(since)} ago: ${url} not tried again yet`));
  }
  for (let attempt = 1; ; attempt++) {
    try {
      await pace(url);
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (relator.pt ingest)' }, signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} for ${url}`), { status: res.status });
      const buf = Buffer.from(await res.arrayBuffer());
      if (cached) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
        fs.writeFileSync(cached, buf);
        // Which URL it was: tools/change-report.mjs finds this run's copy of a file whose address changed (dados.gov.pt puts the
        // upload time in it, so a refreshed file has a new URL with the same file name).
        fs.writeFileSync(`${cached}.url`, url);
      }
      // The server's content type, for callers that check it; unknown (undefined) when read from the cache.
      buf.contentType = res.headers.get('content-type');
      return buf;
    } catch (err) {
      // No HTTP status = the connection itself failed (refused, reset, timed out). parlamento.pt does that to GitHub's runners for
      // a minute or more (28 Oct 2026: ECONNREFUSED on the fourth download of a run that had three behind it), so it gets
      // longer waits and more tries than an answer the server did give.
      // fetch() reports a dead connection as "fetch failed" with the socket error as `cause`, a timeout as TimeoutError.
      // Anything else without a status (a malformed URL) is our bug: not a network failure, and not "unreachable".
      const network = err.status === undefined && (err.name === 'TimeoutError' || err.cause !== undefined);
      if (attempt >= (network ? tries : 3)) {
        if (!network && !SITE_DOWN_STATUS.has(err.status)) throw err;
        // Only a host that took no connection at all: an HTTP error is about one file, the next may be served.
        if (network) markDown(host);
        throw unreachable(err);
      }
      // Rate-limited: retrying in seconds only hits it again.
      const wait = err.status === 429 ? RATE_LIMITED_WAIT_MS : network ? NETWORK_WAIT_MS * attempt : 2000 * attempt;
      console.log(`↻ ${url}: ${err.cause?.code ?? err.message} (tentativa ${attempt}); nova tentativa em ${wait / 1000} s`);
      await new Promise(r => setTimeout(r, wait));
    }
  }
}

/**
 * Saves the raw bytes untouched and returns the receipt shown on the site (`meta` may carry a
 * `note` for the reader). The copy's name starts with its fingerprint, so a new copy never
 * replaces one in use. Whether it is kept is decided after the run by tools/run.mjs: only
 * when the data we publish changed.
 */
export function keepRaw(fileName, buf, { shrinkCheck = true, ...meta }) {
  if (shrinkCheck && meta.id) refuseShrunkDownload(meta.id, buf.length);
  const hash = sha256(buf);
  const copyName = `${hash.slice(0, 12)}-${fileName}`;
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(path.join(RAW_DIR, copyName), buf);
  return {
    ...meta, fileName, copy: `data/raw/${copyName}`,
    bytes: buf.length, sha256: hash, fetchedAt: fetchedAtOf(hash)
  };
}

// Same bytes, same time: within one run every script that keeps a file gives it the time of the
// first one, so two data files never show two download times for one file.
function fetchedAtOf(hash) {
  if (!CACHE_DIR) return new Date().toISOString();
  const stamp = path.join(CACHE_DIR, `fetched-${hash}.txt`);
  if (fs.existsSync(stamp)) return fs.readFileSync(stamp, 'utf8');
  const now = new Date().toISOString();
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(stamp, now);
  return now;
}

// Numeric entities first (&#58; is ":"), then the named ones the official pages use.
// &nbsp; becomes a plain space; &amp; goes last so "&amp;#58;" stays literal text.
export const decode = s => s
  .replace(/&#(\d+);/g, (_, n) => n === '160' ? ' ' : String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => n.toLowerCase() === 'a0' ? ' ' : String.fromCodePoint(parseInt(n, 16)))
  .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&ordm;/g, 'º').replace(/&ordf;/g, 'ª')
  .replace(/&sect;/g, '§').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&hellip;/g, '…').replace(/&euro;/g, '€').replace(/&deg;/g, '°')
  .replace(/&lsquo;|&rsquo;/g, '’').replace(/&ldquo;|&rdquo;/g, '"').replace(/&middot;/g, '·')
  .replace(/&([a-z])(acute|grave|circ|tilde|cedil|uml);/gi, (_, c, m) =>
    c.normalize('NFD') + ({ acute: '́', grave: '̀', circ: '̂', tilde: '̃', cedil: '̧', uml: '̈' })[m.toLowerCase()])
  .replace(/&amp;/g, '&')
  .normalize('NFC');

/** Fail loudly on an entity decode() does not know, instead of publishing "&xyz;" as text. */
export function assertDecoded(text, where) {
  const left = text.match(/&(#x?[0-9a-f]+|[a-z]+);/i);
  if (left) throw new Error(`Undecoded HTML entity "${left[0]}" in ${where} — extend decode() in lib/official.mjs.`);
  return text;
}

/**
 * Flags for a file that reads fine but changed much more than usual against the published data (votes.mjs,
 * parties.mjs, deputies-activity.mjs): the data is published as the file gives it, with a flag the site shows.
 * VP_ACCEPT_DATA_DROP=1 (workflow input accept_data_drop, set only after checking the official site that the
 * change is real) publishes without flags, so the next run compares against the new values.
 */
export const ACCEPT_DATA_DROP = process.env.VP_ACCEPT_DATA_DROP === '1';
/** With VP_ACCEPT_DATA_DROP=1 the changes are still found: each flag is printed as a GitHub warning, so the overridden run leaves a trace. */
export function warnAccepted(flags) {
  const esc = s => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  for (const f of flags) console.log(`::warning::VP_ACCEPT_DATA_DROP=1 accepted: ${esc(flagLine(f))}`);
}
/**
 * The day (AAAA-MM-DD) of the official file version a published JSON was built from: its receipt for
 * `base` ("ar-base"), copiedAt when kept from an earlier download, else fetchedAt; else the file's generatedAt.
 * Flags say "eram N na versão de <this day>".
 */
export function versionDay(published, base) {
  const s = (published?.sources ?? []).find(x => x.id.split(':')[0] === base);
  return String(s?.copiedAt ?? s?.fetchedAt ?? published?.generatedAt ?? '').slice(0, 10) || null;
}

export const parseJson = buf => JSON.parse(buf.toString('utf8').replace(/^﻿/, ''));

/**
 * parlamento.pt serves each dataset behind a folder page with signed links.
 * The newest legislature is always the first folder — so the legislature is found,
 * never hard-coded.
 */
export async function arDataset(page) {
  const { legislature, files, page: pageUrl } = await arFolder(page);
  if (!files.length) throw new Error(`No JSON file in ${page} / ${legislature}`);
  return { legislature, url: files[0].url, fileName: files[0].fileName, page: pageUrl };
}

/** Every JSON file in the newest legislature's folder of a dataset page, in the folder's order. */
export async function arFolder(page, leg = null) {
  const pageUrl = `${AR}/Cidadania/Paginas/${page}.aspx`;
  const html = (await download(pageUrl)).toString('utf8');
  // The newest legislature is the first folder; a named one (the cofre's closed XV and XVI) is looked up by its title.
  const folder = leg ? [...html.matchAll(/title="Pasta ([^"]+ Legislatura)"[^>]*href="([^"]+)"/g)].find(m => m[1] === `${leg} Legislatura`)
    : html.match(/title="Pasta ([^"]+ Legislatura)"[^>]*href="([^"]+)"/);
  if (leg && !folder) throw new Error(`No folder «${leg} Legislatura» on ${page} (${pageUrl}).`);
  if (!folder) {
    // The page answered (HTTP 200) but lists no folders. On 28 Oct 2026 this was parlamento.pt's file area being down:
    // the page said "Caminho não encontrado". Say which of the two it is, so the log tells a site outage from a layout change.
    const down = /Caminho não encontrado/i.test(html);
    const err = new Error(down
      ? `parlamento.pt is not serving its dataset files right now: ${pageUrl} answers "Caminho não encontrado" instead of the legislature folders. Their outage, not our parser: re-run later.`
      : `No legislature folder on ${page} (${pageUrl}): the page loaded but has no 'Pasta … Legislatura' link. The page layout may have changed: check arFolder() in tools/lib/official.mjs against the live page.`);
    throw down ? unreachable(err) : err;
  }
  const legislature = folder[1].replace(' Legislatura', '');
  const listing = (await download(AR + decode(folder[2]))).toString('utf8');
  const files = [...listing.matchAll(/href="(https:\/\/app\.parlamento\.pt\/webutils\/docs\/doc\.txt\?[^"]+fich=([^"&]+_json\.txt)[^"]*)"/g)]
    .map(m => ({ url: decode(m[1]), fileName: m[2] }));
  return { legislature, files, page: `${AR}/Cidadania/Paginas/${page}.aspx` };
}

/** Download an AR dataset of the current legislature, keep it, return { receipt, data } (`kept`: from its last copy, see fetchOrKept). */
export async function fetchArDataset(page, id, name) {
  const { buf, receipt, kept } = await fetchOrKept(id, async () => {
    const ds = await arDataset(page);
    const buf = await download(ds.url);
    return { buf, receipt: keepRaw(ds.fileName, buf, {
      id, name, page: ds.page, url: ds.url, legislature: ds.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
    }) };
  });
  return { receipt, data: parseJson(buf), legislature: receipt.legislature, kept };
}

/* ------------------------------------------------------------------ *
 * The last copy, when a site cannot be reached
 * ------------------------------------------------------------------ */
// Official sites refuse GitHub's runners for minutes at a time (parlamento.pt 28 Oct 2026, the Tribunal Constitucional
// 29–30 Oct: every connection refused for 150 s). When the site cannot be reached and the copy the published data cites is still in
// raw/ (a local run), it is read again, checked against its fingerprint and cited as it was, with its own download time.
// A fresh machine (the daily job) has no raw/: the step then fails and run.mjs keeps its published data, as for any failed step.
// One version per run: once a script falls back for a source, a mark in VP_CACHE_DIR makes every later script asking for
// it use the same copy without trying the site (votes.json and parties.json must cite the same Informação Base, or
// summary.mjs stops). tools/run.mjs reads the marks to report them; the next day's run asks the site again.
let publishedReceipts = null; // source id → every receipt the published data carries for it
function publishedReceipt(id) {
  if (!publishedReceipts) {
    publishedReceipts = new Map();
    const walk = sub => fs.existsSync(path.join(LIVE_DIR, sub)) ? fs.readdirSync(path.join(LIVE_DIR, sub), { withFileTypes: true }).flatMap(e => {
      const rel = path.join(sub, e.name);
      if (e.isDirectory()) return e.name === 'raw' || e.name === 'logos' ? [] : walk(rel);
      return e.name.endsWith('.json') && rel !== 'history.json' ? [rel] : [];
    }) : [];
    for (const rel of walk('')) {
      let data;
      try { data = JSON.parse(fs.readFileSync(path.join(LIVE_DIR, rel), 'utf8')); } catch { continue; }
      for (const s of data.sources ?? []) {
        const base = s.id.split(':')[0];
        if (!publishedReceipts.has(base)) publishedReceipts.set(base, []);
        publishedReceipts.get(base).push(s);
      }
    }
  }
  // The version most published files cite; between equals, the newest download.
  const count = new Map();
  for (const s of publishedReceipts.get(id) ?? []) count.set(s.sha256, (count.get(s.sha256) ?? 0) + 1);
  return (publishedReceipts.get(id) ?? []).sort((a, b) => count.get(b.sha256) - count.get(a.sha256) || b.fetchedAt.localeCompare(a.fetchedAt))[0] ?? null;
}

/** The bytes behind the published receipt of `id` (raw/), checked by fingerprint; null when there are none. */
async function lastCopy(id) {
  const old = publishedReceipt(id);
  if (!old?.copy) return null;
  const local = localCopy(old.copy);
  if (!fs.existsSync(local)) return null;
  const buf = fs.readFileSync(local);
  if (sha256(buf) !== old.sha256) return null;
  return { buf, receipt: { ...old, id } };
}

const keptMark = id => CACHE_DIR && path.join(CACHE_DIR, `kept-${id}.json`);
function markKept(id, receipt, weekly = false) {
  const mark = keptMark(id);
  if (!mark) return;
  const script = path.basename(process.argv[1] ?? '');
  const was = fs.existsSync(mark) ? JSON.parse(fs.readFileSync(mark, 'utf8')) : { id, copyOf: receipt.fetchedAt, at: Date.now(), weekly, scripts: [] };
  if (!was.scripts.includes(script)) was.scripts.push(script);
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(mark, JSON.stringify(was));
}

/** Weekly sources (a register that changes a few times a year): a copy younger than this, with the site refusing, is not a failure (tools/run.mjs). */
export const WEEKLY_GRACE_MS = 28 * 24 * 60 * 60 * 1000;
/** Connection tries for a weekly source: a refusal from these hosts lasts minutes to days, so a long retry ladder only burns the job's time. */
export const WEEKLY_NETWORK_TRIES = 2;

/** A new download this much smaller than the copy the published data cites is refused (see refuseShrunkDownload). */
export const MAX_SHRINK = 0.3;
/** True when `now` bytes is more than MAX_SHRINK below `was` bytes. Unknown sizes are never suspicious. */
export const shrankTooMuch = (was, now) => Number.isFinite(was) && was > 0 && Number.isFinite(now) && now < was * (1 - MAX_SHRINK);
/**
 * 17 Nov 2026: Parliament served IniciativasXVII_json.txt at 3.9 MB instead of 105 MB. It was valid JSON, so it was read, and
 * resumos.mjs (which treats a law missing from the file as gone) dropped 2,163 summaries. A file that fell this much against the
 * copy the published data cites is a broken upload, not news: the step fails (its published output is kept, the job turns red)
 * and every script that asks for this source fails the same way. It runs inside keepRaw, so every kept
 * download is covered; a source whose size legitimately moves either way (a replaced law text) passes { shrinkCheck: false }. VP_ACCEPT_DATA_DROP=1 takes it, after checking the site.
 */
function refuseShrunkDownload(id, bytes) {
  const old = publishedReceipt(id);
  if (!shrankTooMuch(old?.bytes, bytes)) return;
  const msg = `${id}: the new download is ${(bytes / 1e6).toFixed(1)} MB, the copy of ${String(old.fetchedAt ?? '').slice(0, 10)} was ${(old.bytes / 1e6).toFixed(1)} MB (${Math.round((1 - bytes / old.bytes) * 100)}% smaller). `;
  if (ACCEPT_DATA_DROP) { console.log(`::warning::VP_ACCEPT_DATA_DROP=1 accepted: ${msg}`); return; }
  throw new Error(msg + 'Refused as a broken upload: the published data is kept. If the site really cut the file, run the job with accept_data_drop.');
}

/**
 * Source `id` from `get()` (downloads and keeps it: → { buf, receipt }), or, when its site cannot be reached, from the
 * copy the published data cites. Returns { buf, receipt, kept }. Anything but an unreachable site still throws; so does
 * an unreachable site with no copy to fall back on (exit UNREACHABLE: tools/run.mjs keeps the step's published outputs).
 */
export async function fetchOrKept(id, get, { weekly = false, wholeScriptWeekly = false } = {}) {
  // A weekly source already fetched this week is not asked again: its last copy, and not a failure (lib/weekly.mjs).
  if (weekly && !weeklyDue(id)) {
    const copy = await lastCopy(id);
    if (copy) {
      console.log(`${id}: a weekly source, already fetched this week; read from its copy downloaded ${copy.receipt.fetchedAt} (VP_WEEKLY_REFRESH=1 asks the site now).`);
      return { ...copy, kept: false, weeklySkipped: true };
    }
  }
  const mark = keptMark(id);
  let err;
  if (!mark || !fs.existsSync(mark)) {
    try {
      const got = await get();
      if (weekly) weeklyMark(id);
      return { ...got, kept: false };
    } catch (e) { if (!isUnreachable(e)) throw e; err = e; }
  }
  const copy = await lastCopy(id);
  if (!copy) throw err ?? unreachable(new Error(`${id}: an earlier script of this run read its last copy, which is no longer readable`));
  readFromCopy = true;
  markKept(id, copy.receipt, weekly || wholeScriptWeekly);
  console.log(`::warning title=Last copy: ${id}::${err ? `${err.cause?.code ?? err.message}. ` : 'Same copy as an earlier script of this run. '}${id} is read from its copy downloaded ${copy.receipt.fetchedAt}; the next day's run asks the site again.`);
  return { ...copy, kept: true };
}

let readFromCopy = false; // some source of this script came from its last copy: its weekly mark must not be written
/** A whole-script weekly source finished: records the week, unless any of its pages was read from a last copy instead of the site. */
export function weeklyDone(id) {
  if (readFromCopy) console.log(`${id}: read from a last copy, so it is not marked as fetched this week: the next run asks the site again.`);
  else weeklyMark(id);
}

/** A value plus where it came from. This is what the site's source chips render. */
export const fact = (value, source, field, rule) => ({ value, src: { source, field, ...(rule ? { rule } : {}) } });

/**
 * Every receipt gets a key unique to its exact bytes ("ar-base:da13f3f1e596"), and every
 * `source` reference in the output is rewritten to that key. Files built at different
 * moments can then sit on the same page without one receipt standing in for another.
 */
function keyReceipts(obj) {
  if (!Array.isArray(obj.sources)) return obj;
  const keyOf = new Map(obj.sources.map(s => [s.id, `${s.id}:${s.sha256.slice(0, 12)}`]));
  const walk = v => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = k === 'source' && keyOf.has(x) ? keyOf.get(x) : walk(x);
      return out;
    }
    return v;
  };
  return { ...walk(obj), sources: obj.sources.map(s => ({ ...s, id: keyOf.get(s.id) })) };
}

/** Every `source` reference in an output object. */
export function citedSources(v, into = new Set()) {
  if (Array.isArray(v)) v.forEach(x => citedSources(x, into));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) k === 'source' && typeof x === 'string' ? into.add(x) : citedSources(x, into);
  }
  return into;
}

/**
 * Stops on a file the site could not back up: a value citing a receipt the file does not carry
 * (its "fonte" would lead to no official file), or receipts from different legislatures
 * (e.g. right after an election, one official page already on the new one and another not yet).
 */
export function assertReceipts(where, obj) {
  const ids = new Set((obj.sources ?? []).map(s => s.id));
  const missing = [...citedSources(obj)].filter(k => !ids.has(k));
  if (missing.length) throw new Error(`${where}: values cite receipts the file does not carry: ${missing.join(', ')}. Nothing published.`);
  const legislatures = new Set([obj.legislature, ...(obj.sources ?? []).map(s => s.legislature)].filter(Boolean));
  if (legislatures.size > 1) throw new Error(`${where}: official files from different legislatures (${[...legislatures].join(', ')}). The official pages may still be updating after an election. Nothing published.`);
}

/** `dir` (default the data folder) lets tools/derived.mjs write its own folder with the same receipt keying. */
export function writeOut(fileName, raw, { compact = false, dir = OUT_DIR } = {}) {
  const obj = keyReceipts(raw);
  assertReceipts(fileName, obj);
  fs.mkdirSync(path.dirname(path.join(dir, fileName)), { recursive: true });
  fs.writeFileSync(path.join(dir, fileName), compact ? JSON.stringify(obj) : JSON.stringify(obj, null, 2));
}
