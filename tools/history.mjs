/**
 * history.mjs — relator.pt
 *
 * The one thing the job keeps in R2: for every day the published data changed, that day's numbers, so the site can draw
 * lines over the years. One small JSON per day, in a bucket with a lock rule (never overwritten or deleted):
 *
 *   history/<date>.json   { date, savedAt, commit, format: 3, missing: [named files not there that day], pulse: the day's numbers (lib/pulse.mjs) }
 *
 * The full data of a day is not stored here: it is in git (web/public/data, committed whenever it changes).
 * Which files the numbers are read from: lib/history-files.mjs.
 * Older days hold more (format 2: a "files" list and history/files/<sha256>.json; format 1: history/<date>/<name>); their "pulse" reads the same.
 *
 * The first run of a day wins (create-only upload); later runs that day upload nothing.
 * Then writes web/public/data/history.json: the saved dates, read from the bucket itself, so it never lists a day that is
 * not there. It runs on every run: run.mjs replaces the data folder, and the list goes with the old one.
 *
 * VP_DATA_CHANGED=false (the daily job passes run.mjs's verdict) → no upload, only the list.
 * GITHUB_SHA (set by GitHub Actions) → the manifest's "commit": the code that built the day's files.
 * Configuration: tools/r2.config.json { "endpoint", "bucket", "publicUrl" } (not secret, committed).
 * Secrets, environment only: VP_R2_ACCESS_KEY_ID, VP_R2_SECRET_ACCESS_KEY (an R2 API token limited to this bucket, Object Read & Write).
 * Usage: node tools/history.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, OUT_DIR } from './lib/official.mjs';
import { deputyIdsOf, historyFiles } from './lib/history-files.mjs';
import { pulse } from './lib/pulse.mjs';
import { signS3 } from './lib/s3.mjs';

const CONFIG_FILE = path.join(ROOT, 'tools', 'r2.config.json');
const PREFIX = 'history/';
const INDEX = 'history.json';
const DERIVED_DIR = path.join(ROOT, 'web', 'public', 'derived');

if (!fs.existsSync(CONFIG_FILE)) throw new Error('No tools/r2.config.json: add { "endpoint", "bucket", "publicUrl" } of the R2 bucket.');
const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
const endpoint = config.endpoint?.replace(/\/+$/, '');
const publicUrl = config.publicUrl?.replace(/\/+$/, '');
if (!endpoint || !config.bucket || !publicUrl) throw new Error('tools/r2.config.json needs "endpoint", "bucket" and "publicUrl".');
const accessKeyId = process.env.VP_R2_ACCESS_KEY_ID, secretAccessKey = process.env.VP_R2_SECRET_ACCESS_KEY;
if (!accessKeyId || !secretAccessKey) throw new Error('Set VP_R2_ACCESS_KEY_ID and VP_R2_SECRET_ACCESS_KEY (R2 API token for this bucket) in the environment.');

const objectUrl = key => `${endpoint}/${config.bucket}/${key}`;

/**
 * One signed call, retried on a dropped connection, a timeout or a 5xx/429 (3 tries, growing wait). Safe for every call here:
 * the listing reads, and the PUT is create-only, so a PUT that landed before the connection dropped answers 412/409 on the retry.
 * Signed again each try (the signature carries the time).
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

/* ------------------------------------------------------------------ *
 * 1. Today's numbers, unless nothing changed
 * ------------------------------------------------------------------ */
if (process.env.VP_DATA_CHANGED === 'false') {
  console.log('Dados iguais aos de antes: nada novo para o histórico.');
} else {
  const { files, missing } = historyFiles(OUT_DIR, DERIVED_DIR);
  const parsed = new Map(files.map(f => [f.rel, JSON.parse(fs.readFileSync(f.abs, 'utf8'))]));
  // The day the data was built (parties.mjs runs first), not the day this script runs.
  const date = parsed.get('parties.json').generatedAt.slice(0, 10);
  const day = {
    date, savedAt: new Date().toISOString(), commit: process.env.GITHUB_SHA ?? null, format: 3, missing,
    pulse: pulse(rel => parsed.get(rel) ?? null, { date, deputyIds: deputyIdsOf([...parsed.keys()]) })
  };
  const body = Buffer.from(JSON.stringify(day, null, 2));
  const key = `${PREFIX}${date}.json`;
  const put = await s3('PUT', objectUrl(key), body, {
    'if-none-match': '*', // create-only: the first run of the day wins
    'content-md5': crypto.createHash('md5').update(body).digest('base64'),
    'content-type': 'application/json; charset=utf-8'
  });
  // Already saved today. R2 answers 412 for if-none-match, but on a locked key the bucket lock answers first: 409 ObjectLockedByBucketPolicy.
  const putBody = put.ok ? '' : await put.text();
  if (put.status === 412 || (put.status === 409 && putBody.includes('ObjectLockedByBucketPolicy'))) console.log(`${key} já existe: fica o primeiro do dia.`);
  else if (!put.ok) throw new Error(`Upload of ${key} failed: HTTP ${put.status} ${putBody}`);
  else console.log(`${key}: números do dia guardados (${body.length} bytes).` + (missing.length ? ` Em falta: ${missing.join(', ')}.` : ''));
}

/* ------------------------------------------------------------------ *
 * 2. The list of saved days, from the bucket: one manifest per day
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
    const d = key.match(/^history\/(\d{4}-\d{2}-\d{2})\.json$/);
    if (d) dates.push(d[1]);
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  token = truncated ? xml.match(/<NextContinuationToken>([^<]+)</)?.[1] : null;
  if (truncated && !token) throw new Error(`Listing ${PREFIX} was cut short without a continuation token.`);
} while (token);
dates.sort();

fs.writeFileSync(path.join(OUT_DIR, INDEX), JSON.stringify({
  generatedAt: new Date().toISOString(),
  publicUrl,
  rule: 'Cada data é um dia em que os dados publicados mudaram. Em <publicUrl>/history/<data>.json estão os números desse dia ("pulse"). ' +
    'Os dados completos de cada dia estão no histórico do repositório (git). Guardados num arquivo com uma regra que impede alterar ou apagar ficheiros.',
  dates
}, null, 2));

console.log(`${dates.length} ${dates.length === 1 ? 'dia' : 'dias'} no histórico${dates.length ? ` (${dates[0]} a ${dates.at(-1)})` : ''}.`);
