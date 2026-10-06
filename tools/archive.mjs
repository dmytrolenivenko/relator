/**
 * archive.mjs — relator.pt
 *
 * Keeps every official file the site has ever used, forever, in a Cloudflare R2 bucket with a
 * lock rule (objects cannot be overwritten or deleted), so anyone can always check what the
 * official source said on a given day — who voted what, before any later correction.
 *
 * Runs last, after the data scripts (`npm run data` runs everything in order).
 *
 * For every official file and party logo referenced by web/public/data/**.json:
 *   1. already in the archive (HEAD) → nothing to do: it was checked when uploaded and the lock
 *      keeps it as it was. No local copy needed, so a fresh machine (CI) only needs the copies
 *      it downloaded this run;
 *   2. not there → checks the local copy has the SHA-256 written in its receipt (stops if it is
 *      missing or differs) and uploads it as "original/<day downloaded>/<first 12 of sha256>-<file name>"
 *      (same name as the local copy in raw/), create-only (an existing name is never touched);
 *      the request is signed over the SHA-256 of the bytes, so R2 rejects a corrupted upload;
 *   3. reads each new upload back from the public address and checks the SHA-256 again.
 * tools/run.mjs keeps a new copy only when the published data changed, so most runs upload nothing.
 * Only then writes web/public/data/archive.json, which the site uses to link every receipt to
 * its permanent copy. Any failure stops here, so the site never links to a missing file.
 *
 * The log of what was downloaded when is the receipts themselves (sources[] in each JSON),
 * committed to git whenever the data changes: git history dates every version.
 *
 * Configuration — tools/archive.config.json (not secret, committed):
 *   { "endpoint": "https://<account-id>.r2.cloudflarestorage.com", "bucket": "…", "publicUrl": "https://arquivo.<domain>" }
 * Secrets — environment variables only, never in a file of the repo:
 *   VP_R2_ACCESS_KEY_ID, VP_R2_SECRET_ACCESS_KEY  (an R2 API token limited to this bucket, Object Read & Write)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, OUT_DIR, localCopy } from './lib/official.mjs';
import { signS3 } from './lib/s3.mjs';

const CONFIG_FILE = path.join(ROOT, 'tools', 'archive.config.json');

if (!fs.existsSync(CONFIG_FILE)) throw new Error('No tools/archive.config.json: add { "endpoint", "bucket", "publicUrl" } of the R2 bucket.');
const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
const endpoint = config.endpoint?.replace(/\/+$/, '');
const publicUrl = config.publicUrl?.replace(/\/+$/, '');
if (!endpoint || !config.bucket || !publicUrl) throw new Error('tools/archive.config.json needs "endpoint", "bucket" and "publicUrl".');
const accessKeyId = process.env.VP_R2_ACCESS_KEY_ID, secretAccessKey = process.env.VP_R2_SECRET_ACCESS_KEY;
if (!accessKeyId || !secretAccessKey) throw new Error('Set VP_R2_ACCESS_KEY_ID and VP_R2_SECRET_ACCESS_KEY (R2 API token for this bucket) in the environment.');

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
// history.mjs writes history/<date>/ next to this: original/ = the source's files, history/ = what the site showed.
const keyOf = f => `original/${f.date}/${f.sha256.slice(0, 12)}-${f.fileName}`;
const apiUrl = key => `${endpoint}/${config.bucket}/${key}`;
const readUrl = key => `${publicUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;

async function s3(method, key, body, extraHeaders = {}) {
  const url = apiUrl(key);
  const headers = signS3({ method, url, headers: extraHeaders, body: body ?? '', accessKeyId, secretAccessKey });
  return fetch(url, { method, headers, body });
}

/* ------------------------------------------------------------------ *
 * 1. Every file the published data points to
 * ------------------------------------------------------------------ */
const CONTENT_TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const files = new Map(); // sha256 → { fileName, date, local, label }

// The day our copy was downloaded. Not fetchedAt alone: an unchanged file keeps its first copy
// (copiedAt, see run.mjs) while fetchedAt moves on every check, which would re-upload it daily.
function dayOf(receipt, label) {
  const time = receipt.copiedAt ?? receipt.fetchedAt;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(time ?? '')) throw new Error(`${label}: no download time in its receipt.`);
  return time.slice(0, 10);
}

// The same file cited with two days (two data files) is archived once, under the earlier day.
function add(f) {
  const known = files.get(f.sha256);
  if (!known || f.date < known.date) files.set(f.sha256, f);
}

// deputados/*.json carry receipts no top-level file has (Atividade, Requerimentos).
const dataFiles = fs.readdirSync(OUT_DIR, { recursive: true })
  .filter(f => f.endsWith('.json') && f !== 'archive.json' && !f.startsWith(`raw${path.sep}`) && !f.startsWith(`logos${path.sep}`));
for (const name of dataFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, name), 'utf8'));
  const receiptById = new Map((data.sources ?? []).map(s => [s.id, s]));
  for (const s of data.sources ?? []) {
    add({ sha256: s.sha256, fileName: s.fileName, date: dayOf(s, s.id), local: localCopy(s.copy), label: s.id });
  }
  for (const p of data.parties ?? []) {
    if (!p.logo) continue;
    // A logo has no download time of its own: it takes the day of the register page it came from.
    const page = receiptById.get(p.logo.src?.source);
    if (!page) throw new Error(`Logo of ${p.code} in ${name}: its source "${p.logo.src?.source}" is not among the file's receipts.`);
    add({ sha256: p.logo.sha256, fileName: path.basename(p.logo.path), date: dayOf(page, `logo ${p.code}`), local: localCopy(p.logo.path), label: `logo ${p.code}` });
  }
}
if (!files.size) throw new Error('No receipts found in web/public/data — run the data scripts first.');

/* ------------------------------------------------------------------ *
 * 2–3. Check, upload create-only, read back
 * ------------------------------------------------------------------ */
const archived = {};
let uploaded = 0;
for (const f of files.values()) {
  const key = keyOf(f);
  const head = await s3('HEAD', key);
  // Already archived: it was checked when uploaded, and the bucket lock keeps it as it was.
  if (head.ok) { archived[f.sha256] = readUrl(key); continue; }
  if (head.status !== 404) throw new Error(`Checking ${key} failed: HTTP ${head.status}`);

  if (!fs.existsSync(f.local)) throw new Error(`Local copy missing for ${f.label}: ${f.local}`);
  const buf = fs.readFileSync(f.local);
  if (sha256(buf) !== f.sha256) throw new Error(`Local copy of ${f.label} does not match its receipt. Nothing published.`);
  const put = await s3('PUT', key, buf, {
    'if-none-match': '*', // create-only
    'content-md5': crypto.createHash('md5').update(buf).digest('base64'),
    'content-type': CONTENT_TYPES[path.extname(f.fileName).toLowerCase()] ?? 'application/octet-stream'
  });
  if (put.status === 412) console.log('já existia', key); // created meanwhile: fine, verified below
  else if (!put.ok) throw new Error(`Upload of ${key} failed: HTTP ${put.status} ${await put.text()}`);
  else console.log('arquivado ', key, buf.length, 'bytes');

  // What a reader downloads must be exactly what we checked.
  const back = await fetch(readUrl(key));
  if (!back.ok) throw new Error(`Archived ${key} is not readable at ${readUrl(key)}: HTTP ${back.status}`);
  if (sha256(Buffer.from(await back.arrayBuffer())) !== f.sha256) throw new Error(`Archived ${key} does not match its fingerprint when read back. Investigate.`);
  archived[f.sha256] = readUrl(key);
  uploaded++;
}

/* ------------------------------------------------------------------ *
 * 4. What the site links to — written only when everything above passed
 * ------------------------------------------------------------------ */
fs.writeFileSync(path.join(OUT_DIR, 'archive.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  publicUrl,
  rule: 'Cópia permanente de cada ficheiro oficial usado, guardada com o nome "original/<dia da descarga>/<início do SHA-256>-<nome do ficheiro oficial>" num arquivo que não permite alterar nem apagar ficheiros. ' +
    'As datas de cada descarga estão nos recibos (fontes) de cada ficheiro de dados, guardados no histórico do repositório.',
  files: archived
}, null, 2));

console.log(`${Object.keys(archived).length} ficheiros no arquivo (${uploaded} novos, verificados pela impressão digital).`);
