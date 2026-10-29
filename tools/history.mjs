/**
 * history.mjs — relator.pt
 *
 * Keeps, for every day the data changed, what the site showed and the day's numbers, so any day can be looked at
 * again and compared with any other, years later. In the same R2 bucket as archive.mjs, under the same lock
 * (never overwritten or deleted):
 *
 *   history/files/<sha256>.json   each file the history keeps, stored once by its fingerprint (SHA-256): a file that did
 *                                 not change since an earlier day is not stored again, only named in the new day's manifest
 *   history/<date>.json           the day's manifest: { date, savedAt, commit, format: 2, files: { name: { sha256, bytes } },
 *                                 missing: [names not there that day], pulse: the day's numbers (lib/pulse.mjs) }
 *
 * Which files: lib/history-files.mjs (the facts the site states; not summary, glossary, the indexes, raw/ or logos/).
 * To read a day: open its manifest, then history/files/<sha256>.json for each name.
 * Days saved before 2026-10-28 (format 1, no "format" field) kept their files under history/<date>/<name> instead.
 *
 * The manifest is written last, after every file is in place and read back: a date with a manifest is complete.
 * The first complete run of a day wins; later runs that day upload nothing. A run that stops halfway leaves only
 * fingerprinted files, which the next run finds and reuses, so a day is never left half-written.
 *
 * Then writes web/public/data/history.json: the complete dates, read from the bucket itself, so it
 * never lists a day that is not there. It runs on every run: run.mjs replaces the data folder, and the
 * list goes with the old one.
 *
 * VP_DATA_CHANGED=false (the daily job passes run.mjs's verdict) → no upload, only the list.
 * GITHUB_SHA (set by GitHub Actions) → the manifest's "commit": the code that built the day's files.
 * Runs after archive.mjs, with the same configuration and secrets.
 * Usage: node tools/history.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, OUT_DIR } from './lib/official.mjs';
import { deputyIdsOf, historyFiles } from './lib/history-files.mjs';
import { pulse } from './lib/pulse.mjs';
import { signS3 } from './lib/s3.mjs';

const CONFIG_FILE = path.join(ROOT, 'tools', 'archive.config.json');
const PREFIX = 'history/';
const FILES = `${PREFIX}files/`;
const INDEX = 'history.json';
const DERIVED_DIR = path.join(ROOT, 'web', 'public', 'derived');

if (!fs.existsSync(CONFIG_FILE)) throw new Error('No tools/archive.config.json: add { "endpoint", "bucket", "publicUrl" } of the R2 bucket.');
const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
const endpoint = config.endpoint?.replace(/\/+$/, '');
const publicUrl = config.publicUrl?.replace(/\/+$/, '');
if (!endpoint || !config.bucket || !publicUrl) throw new Error('tools/archive.config.json needs "endpoint", "bucket" and "publicUrl".');
const accessKeyId = process.env.VP_R2_ACCESS_KEY_ID, secretAccessKey = process.env.VP_R2_SECRET_ACCESS_KEY;
if (!accessKeyId || !secretAccessKey) throw new Error('Set VP_R2_ACCESS_KEY_ID and VP_R2_SECRET_ACCESS_KEY (R2 API token for this bucket) in the environment.');

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const objectUrl = key => `${endpoint}/${config.bucket}/${key}`;

/**
 * One signed call, retried on a dropped connection, a timeout or a 5xx/429 (3 tries, growing wait). Safe for every call here:
 * GET/HEAD read, and the PUT is create-only and read back, so a PUT that did land before the connection dropped answers 412/409
 * on the retry, which putChecked already treats as "exists, verify the bytes". Signed again each try (the signature carries the time).
 */
async function s3(method, url, body, extraHeaders = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const headers = signS3({ method, url, headers: extraHeaders, body: body ?? '', accessKeyId, secretAccessKey });
      const res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(60_000) });
      if ((res.status >= 500 || res.status === 429) && attempt < 3) { await res.arrayBuffer().catch(() => {}); throw new Error(`HTTP ${res.status}`); }
      return res;
    } catch (err) {
      if (attempt >= 3) throw err;
      console.warn(`R2 ${method} ${url.split('/').slice(-1)[0].slice(0, 20)}: ${err.cause?.code ?? err.message}; trying again (${attempt}/3).`);
      await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }
}

/**
 * Create-only upload, then read back: the object must hold exactly these bytes.
 * Returns false when a run that stopped halfway earlier today left other bytes under this name.
 */
async function putChecked(key, buf) {
  const put = await s3('PUT', objectUrl(key), buf, {
    'if-none-match': '*',
    'content-md5': crypto.createHash('md5').update(buf).digest('base64'),
    'content-type': 'application/json; charset=utf-8'
  });
  // Already there, left by a run that stopped halfway earlier today. R2 answers 412 for if-none-match,
  // but on a locked key the bucket lock answers first: 409 ObjectLockedByBucketPolicy. Same meaning.
  const putBody = put.ok ? '' : await put.text();
  const exists = put.status === 412 || (put.status === 409 && putBody.includes('ObjectLockedByBucketPolicy'));
  if (!put.ok && !exists) throw new Error(`Upload of ${key} failed: HTTP ${put.status} ${putBody}`);
  // Fine only if it is the same file.
  const back = await s3('GET', objectUrl(key));
  if (!back.ok) throw new Error(`Reading back ${key} failed: HTTP ${back.status}`);
  if (sha256(Buffer.from(await back.arrayBuffer())) === sha256(buf)) return true;
  if (exists) return false;
  throw new Error(`${key} does not match its fingerprint when read back. Investigate.`);
}

/* ------------------------------------------------------------------ *
 * 1. Today's files (lib/history-files.mjs) and today's numbers (lib/pulse.mjs)
 * ------------------------------------------------------------------ */
const { files, missing } = historyFiles(OUT_DIR, DERIVED_DIR);
const bytes = new Map(files.map(f => [f.rel, fs.readFileSync(f.abs)]));
// The day the data was built (parties.mjs runs first), not the day this script runs.
const date = JSON.parse(bytes.get('parties.json').toString('utf8')).generatedAt.slice(0, 10);

/* ------------------------------------------------------------------ *
 * 2. Upload, unless nothing changed or the day is already complete
 * ------------------------------------------------------------------ */
const manifestKey = `${PREFIX}${date}.json`;

/**
 * One file into history/files/<sha256>.json. Already there → nothing to send: the name is the fingerprint of the bytes,
 * so only a size that differs can mean a broken object (investigate, never replace: the lock forbids it anyway).
 */
async function keep(buf, hash) {
  const key = `${FILES}${hash}.json`;
  // identity: fetch asks for gzip/br by default, and Cloudflare then compresses JSON and drops Content-Length,
  // which read as "0 bytes" for a file that was fine.
  const head = await s3('HEAD', objectUrl(key), undefined, { 'accept-encoding': 'identity' });
  if (head.ok) {
    // A HEAD size is a hint, not proof: through Cloudflare it has come back missing, and as 0 for a file that was fine (CI, 2026-10-29).
    // Only the same size is taken as is; anything else is settled by the bytes themselves, and only a real mismatch stops the run.
    if (Number(head.headers.get('content-length')) === buf.length) return false;
    const back = await s3('GET', objectUrl(key), undefined, { 'accept-encoding': 'identity' });
    if (!back.ok) throw new Error(`Reading back ${key} failed: HTTP ${back.status}`);
    const got = Buffer.from(await back.arrayBuffer());
    if (sha256(got) !== hash) throw new Error(`${key} holds ${got.length} bytes (fingerprint differs), expected ${buf.length}. Investigate.`);
    return false;
  }
  if (head.status !== 404) throw new Error(`Checking ${key} failed: HTTP ${head.status}`);
  if (!await putChecked(key, buf)) throw new Error(`${key} appeared with other bytes while uploading. Investigate.`);
  return true;
}

if (process.env.VP_DATA_CHANGED === 'false') {
  console.log('Dados iguais aos de antes: nada novo para o histórico.');
} else {
  const head = await s3('HEAD', objectUrl(manifestKey));
  if (!head.ok && head.status !== 404) throw new Error(`Checking ${manifestKey} failed: HTTP ${head.status}`);
  if (head.ok) {
    console.log(`${PREFIX}${date} já existe: fica a primeira versão do dia.`);
  } else {
    const manifest = {};
    let sent = 0, sentBytes = 0;
    for (const { rel } of files) {
      const buf = bytes.get(rel), hash = sha256(buf);
      if (await keep(buf, hash)) { sent++; sentBytes += buf.length; }
      manifest[rel] = { sha256: hash, bytes: buf.length };
    }
    const read = rel => (bytes.has(rel) ? JSON.parse(bytes.get(rel).toString('utf8')) : null);
    const day = {
      date, savedAt: new Date().toISOString(), commit: process.env.GITHUB_SHA ?? null, format: 2,
      files: manifest, missing,
      pulse: pulse(read, { date, deputyIds: deputyIdsOf([...bytes.keys()]) })
    };
    if (!await putChecked(manifestKey, Buffer.from(JSON.stringify(day, null, 2)))) {
      console.warn(`::warning::AVISO: ${manifestKey} já existe com outro conteúdo. Fica o primeiro.`);
    } else {
      console.log(`${PREFIX}${date}: ${files.length} ficheiros no dia, ${sent} novos (${(sentBytes / 1e6).toFixed(1)} MB), o resto já guardado.` +
        (missing.length ? ` Em falta: ${missing.join(', ')}.` : ''));
    }
  }
}

/* ------------------------------------------------------------------ *
 * 3. The list of complete days, from the bucket: one manifest per day
 * ------------------------------------------------------------------ */
const dates = [];
let token = null;
do {
  const query = new URLSearchParams({ 'list-type': '2', prefix: PREFIX, delimiter: '/' });
  if (token) query.set('continuation-token', token);
  const res = await s3('GET', `${endpoint}/${config.bucket}?${query}`);
  if (!res.ok) throw new Error(`Listing ${PREFIX} failed: HTTP ${res.status} ${await res.text()}`);
  const xml = await res.text();
  for (const [, key] of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) {
    const day = key.match(/^history\/(\d{4}-\d{2}-\d{2})\.json$/);
    if (day) dates.push(day[1]);
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  token = truncated ? xml.match(/<NextContinuationToken>([^<]+)</)?.[1] : null;
  if (truncated && !token) throw new Error(`Listing ${PREFIX} was cut short without a continuation token.`);
} while (token);
dates.sort();

fs.writeFileSync(path.join(OUT_DIR, INDEX), JSON.stringify({
  generatedAt: new Date().toISOString(),
  publicUrl,
  rule: 'Cada data é um dia em que os dados publicados mudaram. Em <publicUrl>/history/<data>.json está a lista dos ficheiros desse dia, com a impressão ' +
    'digital (SHA-256) de cada um, e os números do dia ("pulse"); cada ficheiro está em <publicUrl>/history/files/<sha256>.json (guardado uma só vez, ' +
    'mesmo que se repita em vários dias). Dias guardados antes de 2026-10-28 têm os ficheiros em <publicUrl>/history/<data>/<ficheiro>. ' +
    'Guardados num arquivo com uma regra que impede alterar ou apagar ficheiros.',
  dates
}, null, 2));

console.log(`${dates.length} ${dates.length === 1 ? 'dia' : 'dias'} no histórico${dates.length ? ` (${dates[0]} a ${dates.at(-1)})` : ''}.`);
