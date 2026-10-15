/**
 * history.mjs — relator.pt
 *
 * Keeps the ready data of every day it changed, so statistics can compare any day with any other,
 * years later. In the same R2 bucket as archive.mjs, under the same lock (never overwritten or deleted):
 *
 *   history/<date>/parties.json, votes.json, deputados/<id>.json, …   the files the site showed that day
 *   history/<date>.json                                               manifest: every file and its SHA-256
 *
 * The manifest is written last: a date with a manifest is complete. The first complete run of a day
 * wins; later runs that day upload nothing. raw/ (archived by archive.mjs) and logos/ are not copied.
 *
 * Then writes web/public/data/history.json: the complete dates, read from the bucket itself, so it
 * never lists a day that is not there. It runs on every run: run.mjs replaces the data folder, and the
 * list goes with the old one.
 *
 * VP_DATA_CHANGED=false (the daily job passes run.mjs's verdict) → no upload, only the list.
 * Runs after archive.mjs, with the same configuration and secrets.
 * Usage: node tools/history.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, OUT_DIR } from './lib/official.mjs';
import { signS3 } from './lib/s3.mjs';

const CONFIG_FILE = path.join(ROOT, 'tools', 'archive.config.json');
const PREFIX = 'history/';
const INDEX = 'history.json';

if (!fs.existsSync(CONFIG_FILE)) throw new Error('No tools/archive.config.json: add { "endpoint", "bucket", "publicUrl" } of the R2 bucket.');
const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
const endpoint = config.endpoint?.replace(/\/+$/, '');
const publicUrl = config.publicUrl?.replace(/\/+$/, '');
if (!endpoint || !config.bucket || !publicUrl) throw new Error('tools/archive.config.json needs "endpoint", "bucket" and "publicUrl".');
const accessKeyId = process.env.VP_R2_ACCESS_KEY_ID, secretAccessKey = process.env.VP_R2_SECRET_ACCESS_KEY;
if (!accessKeyId || !secretAccessKey) throw new Error('Set VP_R2_ACCESS_KEY_ID and VP_R2_SECRET_ACCESS_KEY (R2 API token for this bucket) in the environment.');

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const objectUrl = key => `${endpoint}/${config.bucket}/${key}`;

async function s3(method, url, body, extraHeaders = {}) {
  const headers = signS3({ method, url, headers: extraHeaders, body: body ?? '', accessKeyId, secretAccessKey });
  return fetch(url, { method, headers, body });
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
 * 1. Today's ready data: every JSON the site shows, without raw/ and logos/
 * ------------------------------------------------------------------ */
const files = fs.readdirSync(OUT_DIR, { recursive: true })
  .map(f => f.split(path.sep).join('/'))
  .filter(f => f.endsWith('.json') && f !== INDEX && !f.startsWith('raw/') && !f.startsWith('logos/'))
  .sort();
if (!files.includes('parties.json')) throw new Error('No parties.json in web/public/data — run the data scripts first.');
// The day the data was built (parties.mjs runs first), not the day this script runs.
const date = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'parties.json'), 'utf8')).generatedAt.slice(0, 10);

/* ------------------------------------------------------------------ *
 * 2. Upload, unless nothing changed or the day is already complete
 * ------------------------------------------------------------------ */
const manifestKey = `${PREFIX}${date}.json`;
if (process.env.VP_DATA_CHANGED === 'false') {
  console.log('Dados iguais aos de antes: nada novo para o histórico.');
} else {
  const head = await s3('HEAD', objectUrl(manifestKey));
  if (!head.ok && head.status !== 404) throw new Error(`Checking ${manifestKey} failed: HTTP ${head.status}`);
  if (head.ok) {
    console.log(`${PREFIX}${date} já existe: fica a primeira versão do dia.`);
  } else {
    const manifest = {};
    let complete = true;
    for (const rel of files) {
      const buf = fs.readFileSync(path.join(OUT_DIR, rel));
      if (!await putChecked(`${PREFIX}${date}/${rel}`, buf)) { complete = false; break; }
      manifest[rel] = { sha256: sha256(buf), bytes: buf.length };
    }
    // A half-written day can't be finished (the lock forbids replacing it): it stays out of the
    // history, without a manifest, and the site still deploys. Tomorrow is not affected.
    if (!complete) {
      console.warn(`::warning::AVISO: ${PREFIX}${date} ficou a meio numa execução anterior e não pode ser completado. Este dia fica fora do histórico.`);
    } else if (!await putChecked(manifestKey, Buffer.from(JSON.stringify({ date, savedAt: new Date().toISOString(), files: manifest }, null, 2)))) {
      console.warn(`::warning::AVISO: ${manifestKey} já existe com outro conteúdo. Fica o primeiro.`);
    } else {
      console.log(`${PREFIX}${date}: ${files.length} ficheiros guardados e verificados.`);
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
  rule: 'Cada data é um dia em que os dados publicados mudaram. Os ficheiros da primeira versão completa desse dia estão em <publicUrl>/history/<data>/<ficheiro> ' +
    '(ex.: parties.json, votes.json, deputados/<id>.json) e a lista de ficheiros com a impressão digital (SHA-256) de cada um em <publicUrl>/history/<data>.json. ' +
    'Guardados num arquivo com uma regra que impede alterar ou apagar ficheiros.',
  dates
}, null, 2));

console.log(`${dates.length} ${dates.length === 1 ? 'dia' : 'dias'} no histórico${dates.length ? ` (${dates[0]} a ${dates.at(-1)})` : ''}.`);
