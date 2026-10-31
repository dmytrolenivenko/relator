/**
 * archive.mjs — relator.pt
 *
 * Keeps every official file the site has ever used, forever, in a Cloudflare R2 bucket with a
 * lock rule (objects cannot be overwritten or deleted), so anyone can always check what the
 * official source said on a given day — who voted what, before any later correction.
 *
 * Runs last, after the data scripts (`npm run data` runs everything in order).
 *
 * For every official file and party logo referenced by web/public/data/**.json (except the initiative texts, see NOT_ARCHIVED):
 *   1. already in the archive, under any day (found by listing original/) → nothing to do: it was
 *      checked when uploaded and the lock keeps it as it was. No local copy needed, so a fresh
 *      machine (CI) only needs the copies it downloaded this run. Looked up by name, not by day:
 *      an unchanged file gets a new download time on every run, and must not be stored again;
 *   2. not there → checks the local copy has the SHA-256 written in its receipt (stops if it is
 *      missing or differs) and uploads it as "original/<today, UTC>/<source id, or logos>/<first 12 of sha256>-<file name>"
 *      (same name as the local copy in raw/), create-only (an existing name is never touched);
 *      the request is signed over the SHA-256 of the bytes, so R2 rejects a corrupted upload.
 *      Every run first checks the public address serves the bucket (a file uploaded while it does
 *      not would stay forever, never read back; and the site's links would be dead);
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
import zlib from 'node:zlib';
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
const PREFIX = 'original/';
const nameOf = f => `${f.sha256.slice(0, 12)}-${f.fileName}`;
// The day the file enters the archive (UTC). A file already there keeps its first day (see archivedNames).
const TODAY = new Date().toISOString().slice(0, 10);
// One folder per day, then one per source (receipt id without its hash, e.g. "ar-iniciativas"; party logos in "logos").
const keyOf = f => `${PREFIX}${TODAY}/${f.folder}/${nameOf(f)}`;
// S3 lists keys XML-escaped.
const unescapeXml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const apiUrl = key => `${endpoint}/${config.bucket}/${key}`;
const readUrl = key => `${publicUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;

/**
 * A network hiccup (a reset connection, a timeout) in the middle of hundreds of uploads must not end the run: retried a few times.
 * Safe for every call here: uploads are create-only (a repeat answers 412, "já existia") and the rest are reads.
 * An HTTP answer, even an error one, is returned as it is: only a failed connection is retried.
 */
async function retrying(call, what) {
  for (let attempt = 1; ; attempt++) {
    try { return await call(); } catch (err) {
      if (attempt >= 4) throw err;
      console.log(`↻ ${what}: ${err.cause?.code ?? err.message} (tentativa ${attempt} de 4)`);
      await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }
}

async function s3(method, key, body, extraHeaders = {}) {
  const url = apiUrl(key);
  const headers = signS3({ method, url, headers: extraHeaders, body: body ?? '', accessKeyId, secretAccessKey });
  return retrying(() => fetch(url, { method, headers, body }), `${method} ${key.split('/').pop()}`);
}

/** Every file in original/, key → bytes: the site's Histórico lists them all (filled by archivedNames, then by uploads). */
const everything = new Map();

/** Every key already in original/, by file name ("<sha12>-<file>") → its key, earliest day first. */
async function archivedNames() {
  const byName = new Map();
  let token = null;
  do {
    const query = new URLSearchParams({ 'list-type': '2', prefix: PREFIX });
    if (token) query.set('continuation-token', token);
    const url = `${endpoint}/${config.bucket}?${query}`;
    const res = await fetch(url, { headers: signS3({ method: 'GET', url, accessKeyId, secretAccessKey }) });
    if (!res.ok) throw new Error(`Listing ${PREFIX} failed: HTTP ${res.status} ${await res.text()}`);
    const xml = await res.text();
    for (const [, entry] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = unescapeXml(entry.match(/<Key>([^<]+)<\/Key>/)?.[1] ?? '');
      const name = key.split('/').pop();
      if (!name) continue; // "folder" keys
      if (!byName.has(name)) byName.set(name, key); // keys come sorted, so the earliest day wins
      everything.set(key, Number(entry.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0));
    }
    // A partial list would upload known files again, forever: stop instead.
    const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
    token = truncated ? unescapeXml(xml.match(/<NextContinuationToken>([^<]+)</)?.[1] ?? '') : null;
    if (truncated && !token) throw new Error(`Listing ${PREFIX} was cut short without a continuation token. Nothing uploaded.`);
  } while (token);
  return byName;
}

/* ------------------------------------------------------------------ *
 * 1. Every file the published data points to
 * ------------------------------------------------------------------ */
// HTML pages are kept as text: served as pages, the source's scripts would run on our domain.
// The bytes, and so the SHA-256, are the same either way.
const CONTENT_TYPES = { '.html': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
// Text compresses 5-30x; zip/xlsx are already compressed (gain 0-4%), so they are stored as they are.
const GZIP_TYPES = new Set(['.txt', '.json', '.xml', '.html', '.xhtml', '.csv']);
const GZIP_MIN_BYTES = 1_000_000;
const files = new Map(); // sha256 → { fileName, local, label }
// Not archived: the initiative texts the AI summaries read (resumos.mjs, ~3,000 PDFs). Parliament keeps them online, the
// summary stops showing when the link changes, and a locked copy of each would be kept forever for nothing.
const NOT_ARCHIVED = /^ar-texto-/;

// deputados/*.json carry receipts no top-level file has (Atividade, Requerimentos).
const dataFiles = fs.readdirSync(OUT_DIR, { recursive: true })
  .filter(f => f.endsWith('.json') && f !== 'archive.json' && !f.startsWith(`raw${path.sep}`) && !f.startsWith(`logos${path.sep}`));
for (const name of dataFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, name), 'utf8'));
  for (const s of data.sources ?? []) if (!NOT_ARCHIVED.test(s.id)) files.set(s.sha256, { sha256: s.sha256, fileName: s.fileName, local: localCopy(s.copy), label: s.id, folder: s.id.split(':')[0] });
  for (const p of data.parties ?? []) {
    if (p.logo) files.set(p.logo.sha256, { sha256: p.logo.sha256, fileName: path.basename(p.logo.path), local: localCopy(p.logo.path), label: `logo ${p.code}`, folder: 'logos' });
  }
}
if (!files.size) throw new Error('No receipts found in web/public/data — run the data scripts first.');

/* ------------------------------------------------------------------ *
 * 2–3. Check, upload create-only, read back
 * ------------------------------------------------------------------ */
const archived = {};
const already = await archivedNames();
let uploaded = 0;

// Every run, before anything else: the public address must be serving this bucket, or every
// "A nossa cópia" link is dead. A file already archived must answer 200; an empty bucket answers 404
// for anything. Otherwise (DNS, 52x, 1014) the address is not ready.
const [known] = already.values();
const expected = known ? 200 : 404;
const probe = await fetch(known ? readUrl(known) : `${publicUrl}/`, { method: 'HEAD' })
  .catch(err => ({ status: `unreachable (${err.cause?.code ?? err.message})` }));
if (probe.status !== expected) throw new Error(`${publicUrl} is not serving the bucket (got ${probe.status}, expected ${expected}). Nothing uploaded.`);

for (const f of files.values()) {
  // Already archived: it was checked when uploaded, and the bucket lock keeps it as it was.
  const existing = already.get(nameOf(f));
  if (existing) { archived[f.sha256] = readUrl(existing); continue; }
  const key = keyOf(f);

  if (!fs.existsSync(f.local)) throw new Error(`Local copy missing for ${f.label}: ${f.local}. If the archive bucket was emptied, archive.json still says this file is stored and run.mjs kept its old receipt: run deploy-prod.yml by hand with "rebuild_archive" ticked.`);
  const buf = fs.readFileSync(f.local);
  if (sha256(buf) !== f.sha256) throw new Error(`Local copy of ${f.label} does not match its receipt. Nothing published.`);
  // Big text files change daily and each change is a whole new locked copy: store them gzipped
  // (Content-Encoding), 6-18x smaller. Readers' browsers/fetch decompress transparently, so they
  // download the original bytes and the receipt's SHA-256 still matches; the read-back below checks it.
  const ext = path.extname(f.fileName).toLowerCase();
  const gzip = buf.length > GZIP_MIN_BYTES && GZIP_TYPES.has(ext);
  const body = gzip ? zlib.gzipSync(buf, { level: 9 }) : buf;
  const put = await s3('PUT', key, body, {
    'if-none-match': '*', // create-only
    'content-md5': crypto.createHash('md5').update(body).digest('base64'),
    'content-type': CONTENT_TYPES[ext] ?? 'application/octet-stream',
    ...(gzip && { 'content-encoding': 'gzip' })
  });
  if (put.status === 412) console.log('já existia', key); // created meanwhile: fine, verified below
  else if (!put.ok) throw new Error(`Upload of ${key} failed: HTTP ${put.status} ${await put.text()}`);
  else console.log('arquivado ', key, buf.length, 'bytes', gzip ? `(gzip: ${body.length})` : '');

  // What a reader downloads must be exactly what we checked.
  // (The read-back, body included, is one retried unit: a connection reset while the file is being read is as transient as one at the start.)
  const back = await retrying(async () => {
    const res = await fetch(readUrl(key));
    return { ok: res.ok, status: res.status, bytes: res.ok ? Buffer.from(await res.arrayBuffer()) : null };
  }, `ler ${nameOf(f)}`);
  if (!back.ok) throw new Error(`Archived ${key} is not readable at ${readUrl(key)}: HTTP ${back.status}`);
  if (sha256(back.bytes) !== f.sha256) throw new Error(`Archived ${key} does not match its fingerprint when read back. Investigate.`);
  archived[f.sha256] = readUrl(key);
  everything.set(key, body.length); // stored size, same as the bucket listing reports on later runs
  uploaded++;
}

/* ------------------------------------------------------------------ *
 * 4. What the site links to — written only when everything above passed
 * ------------------------------------------------------------------ */
fs.writeFileSync(path.join(OUT_DIR, 'archive.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  publicUrl,
  rule: 'Cópia permanente de cada ficheiro oficial de onde vêm os dados e de cada símbolo usado (os textos das iniciativas ficam só no site do Parlamento), guardada em "original/<dia em que entrou no arquivo, UTC>/<fonte (ou logos, para os símbolos dos partidos)>/<12 primeiros caracteres do SHA-256>-<nome do ficheiro>" ' +
    'num arquivo com uma regra que impede alterar ou apagar ficheiros. As páginas HTML são guardadas como texto, sem alterar um byte.',
  files: archived,
  // Every file the archive holds, also those the current data no longer uses: read from the bucket, never typed.
  all: [...everything].sort(([a], [b]) => a.localeCompare(b)).map(([key, bytes]) => ({ key: key.slice(PREFIX.length), url: readUrl(key), bytes }))
}, null, 2));

console.log(`${Object.keys(archived).length} ficheiros no arquivo (${uploaded} novos, verificados pela impressão digital).`);
