/**
 * change-report.mjs — relator.pt
 *
 * Called by tools/run.mjs when a step failed or its numbers fell (lib/health.mjs): gives the step's own error (VP_STEP_ERROR, the
 * cleaned last lines of its stderr) and says what changed in the official files that
 * step reads, so the cause is in the job report instead of found by hand. For each receipt in the step's published outputs (the
 * files it read last time), compares that copy with the one downloaded in this run (VP_CACHE_DIR, keyed by URL) and appends the
 * differences in shape (lib/shape.mjs: field paths, kinds, masked values, never the values) to .data-changes.md. Shown in the
 * job's log and summary by .github/workflows/deploy-prod.yml.
 *
 * The last copy comes from raw/ when it is there, else from the archive (archive.json → R2), like fetchOrKept's last copy.
 * Never fails the run: anything that goes wrong here is a line of the report, and the script exits 0.
 *
 * Usage: node tools/change-report.mjs <script> "<why>" <output>...   (tools/run.mjs passes the step's outputs)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, LIVE_DIR, download, localCopy, sha256 } from './lib/official.mjs';
import { shapeOf, diffShapes, safePath, MAX_LINES } from './lib/shape.mjs';

export const CHANGES_REPORT = '.data-changes.md';
const MAX_SOURCES = 20;    // resumos.json cites a thousand PDFs: they are not what breaks a parser
const MAX_BYTES = 300e6;   // a copy bigger than this is not fetched back from the archive
const SKIP = /\.pdf$/i;

const [script, why, ...outputs] = process.argv.slice(2);
const CACHE_DIR = process.env.VP_CACHE_DIR ? path.resolve(process.env.VP_CACHE_DIR) : null;
const mb = n => `${(n / 1e6).toFixed(1)} MB`;

/** Every receipt in the published outputs (files, or folders of files), once per URL. */
function receipts() {
  const files = outputs.flatMap(rel => {
    const p = path.join(LIVE_DIR, rel);
    if (!fs.existsSync(p)) return [];
    if (fs.statSync(p).isDirectory()) return fs.readdirSync(p).filter(f => f.endsWith('.json')).map(f => path.join(p, f));
    return p.endsWith('.json') ? [p] : [];
  });
  const byUrl = new Map();
  for (const f of files) {
    let data;
    try { data = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    for (const s of data.sources ?? []) if (s.url && s.copy && !byUrl.has(s.url)) byUrl.set(s.url, s);
  }
  return [...byUrl.values()];
}

async function lastCopy(s) {
  const local = localCopy(s.copy);
  if (fs.existsSync(local)) { const buf = fs.readFileSync(local); if (sha256(buf) === s.sha256) return buf; }
  if (s.bytes > MAX_BYTES) return null;
  const archiveFile = path.join(LIVE_DIR, 'archive.json');
  const archived = fs.existsSync(archiveFile) ? JSON.parse(fs.readFileSync(archiveFile, 'utf8')).files?.[s.sha256] : null;
  if (!archived) return null;
  const buf = await download(archived);
  return sha256(buf) === s.sha256 ? buf : null;
}

/** This run's download of a receipt's file: by its URL, else by the URL's file name (dados.gov.pt puts the upload time in the address). */
function freshCopy(s) {
  if (!CACHE_DIR || !fs.existsSync(CACHE_DIR)) return null;
  const byUrl = path.join(CACHE_DIR, sha256(s.url));
  if (fs.existsSync(byUrl)) return byUrl;
  const name = s.url.split(/[?#]/)[0].split('/').pop();
  const same = fs.readdirSync(CACHE_DIR).filter(f => f.endsWith('.url'))
    .filter(f => fs.readFileSync(path.join(CACHE_DIR, f), 'utf8').split(/[?#]/)[0].split('/').pop() === name);
  return same.length === 1 ? path.join(CACHE_DIR, same[0].slice(0, -'.url'.length)) : null;
}

async function section(s) {
  const head = `**${safePath(String(s.id).split(':')[0])}** · ${safePath(s.fileName ?? '')}`;
  if (SKIP.test(s.fileName ?? '')) return null;
  const fresh = freshCopy(s);
  if (!fresh) return `${head}: not downloaded again in this run (the step stopped before it, or its address changed).`;
  const now = fs.readFileSync(fresh);
  if (sha256(now) === s.sha256) return `${head}: same file as last time.`;
  const was = await lastCopy(s).catch(() => null);
  if (!was) return `${head}: changed (${mb(s.bytes)} → ${mb(now.length)}); last copy not found, so not compared.`;
  const lines = diffShapes(shapeOf(was, s.fileName), shapeOf(now, s.fileName));
  const shown = lines.slice(0, MAX_LINES).map(l => `- ${l}`);
  if (lines.length > MAX_LINES) shown.push(`- … ${lines.length - MAX_LINES} more`);
  return `${head}: changed (${mb(was.length)} → ${mb(now.length)})${lines.length ? '\n' + shown.join('\n') : ', same shape.'}`;
}

let body;
try {
  const all = receipts();
  const parts = [];
  for (const s of all.slice(0, MAX_SOURCES)) {
    try { const p = await section(s); if (p) parts.push(p); } catch (err) { parts.push(`**${safePath(String(s.id))}**: not compared (${String(err.message).slice(0, 120)})`); }
  }
  if (all.length > MAX_SOURCES) parts.push(`… ${all.length - MAX_SOURCES} more files not compared.`);
  body = parts.length ? parts.join('\n\n') : 'No published receipt to compare with.';
} catch (err) {
  body = `Report not made: ${String(err.message).slice(0, 200)}`;
}
// The step's own message (tools/run.mjs passes its stderr's cleaned last lines): where it stopped. The shapes above say why.
const error = process.env.VP_STEP_ERROR?.trim();
const errorBlock = error ? `The script's error (last lines):\n\n\`\`\`text\n${error}\n\`\`\`\n\n` : '';
const text = `### ${script} — ${why}\n\n${errorBlock}${body}\n\n`;
fs.appendFileSync(path.join(ROOT, CHANGES_REPORT), text);
console.log(`\nWhat changed in the files ${script} reads (also in ${CHANGES_REPORT}):\n${text}`);
process.exit(0);
