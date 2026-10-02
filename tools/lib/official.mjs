/**
 * Shared by every tools/*.mjs script: download an official file, keep an untouched
 * copy, and return the receipt the site shows (URL, SHA-256, bytes, time).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', '..');
// What the site serves. tools/run.mjs points OUT_DIR at a staging folder (VP_OUT_DIR) and
// swaps it in only when every script passed, so the site never shows a half-written run.
export const LIVE_DIR = path.join(ROOT, 'web', 'public', 'data');
export const OUT_DIR = process.env.VP_OUT_DIR ? path.resolve(process.env.VP_OUT_DIR) : LIVE_DIR;
// Raw copies are published with the site (so anyone can re-check them) but not committed.
// Named by fingerprint, so a new copy never replaces one in use: they go straight to the live folder.
export const RAW_DIR = path.join(LIVE_DIR, 'raw');

/** Local file behind a site path from a receipt ("data/raw/…", "data/logos/…"). */
export function localCopy(sitePath) {
  if (sitePath.startsWith('data/raw/')) return path.join(RAW_DIR, sitePath.slice('data/raw/'.length));
  if (sitePath.startsWith('data/')) return path.join(OUT_DIR, sitePath.slice('data/'.length));
  throw new Error(`Unexpected site path "${sitePath}" — expected data/…`);
}

export const AR = 'https://www.parlamento.pt';
// Word for word from the open-data page (AR_LICENCE_URL); shown on /dados with a link to it.
export const AR_LICENCE = '"Os dados podem ser livremente reutilizados por qualquer instituição ou pessoa para a criação de novos conteúdos, devendo apenas ser mencionada a fonte (Assembleia da República)"';
export const AR_LICENCE_URL = `${AR}/Cidadania/Paginas/DadosAbertos.aspx`;

export const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

/** Fetch with a browser-like user agent (some parlamento.pt pages return less without one) and one retry. */
export async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (votapatriota ingest)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt >= 3) throw err;
      await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }
}

/**
 * Saves the raw bytes untouched and returns the receipt shown on the site.
 * The copy's name starts with its fingerprint, so two scripts that download the same
 * dataset at different moments never overwrite each other's copy.
 */
export function keepRaw(fileName, buf, meta) {
  const hash = sha256(buf);
  const copyName = `${hash.slice(0, 12)}-${fileName}`;
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(path.join(RAW_DIR, copyName), buf);
  return {
    ...meta, fileName, copy: `data/raw/${copyName}`,
    bytes: buf.length, sha256: hash, fetchedAt: new Date().toISOString()
  };
}

/**
 * For official HTML pages whose technical parts (ids, tokens, a timestamp) change on every
 * request: "same or new" is decided by the extracted content, not by the bytes.
 * Same content as the live file's receipt → that copy stays the receipt, only fetchedAt
 * moves (copiedAt keeps when the copy was taken). New content → a new copy, as keepRaw.
 * `note` tells the reader why a fresh download never matches our fingerprint.
 */
export function keepRawByContent(fileName, buf, meta, content, { liveFile, note }) {
  const contentSha256 = sha256(Buffer.from(JSON.stringify(content)));
  const liveJson = path.join(LIVE_DIR, liveFile);
  const live = fs.existsSync(liveJson) ? JSON.parse(fs.readFileSync(liveJson, 'utf8')) : null;
  const prev = live?.sources?.find(s => s.id.split(':')[0] === meta.id);
  if (prev?.contentSha256 === contentSha256 && fs.existsSync(localCopy(prev.copy))) {
    return {
      ...meta, fileName: prev.fileName, copy: prev.copy, bytes: prev.bytes, sha256: prev.sha256,
      contentSha256, note, copiedAt: prev.copiedAt ?? prev.fetchedAt, fetchedAt: new Date().toISOString()
    };
  }
  const receipt = keepRaw(fileName, buf, meta);
  return { ...receipt, contentSha256, note, copiedAt: receipt.fetchedAt };
}

// Numeric entities first (&#58; is ":"), then the named ones the official pages use.
// &nbsp; becomes a plain space; &amp; goes last so "&amp;#58;" stays literal text.
export const decode = s => s
  .replace(/&#(\d+);/g, (_, n) => n === '160' ? ' ' : String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => n.toLowerCase() === 'a0' ? ' ' : String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&ordm;/g, 'º').replace(/&ordf;/g, 'ª')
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

export const parseJson = buf => JSON.parse(buf.toString('utf8').replace(/^﻿/, ''));

/**
 * parlamento.pt serves each dataset behind a folder page with signed links.
 * The newest legislature is always the first folder — so the legislature is found,
 * never hard-coded.
 */
export async function arDataset(page) {
  const html = (await download(`${AR}/Cidadania/Paginas/${page}.aspx`)).toString('utf8');
  const folder = html.match(/title="Pasta ([^"]+ Legislatura)"[^>]*href="([^"]+)"/);
  if (!folder) throw new Error(`No legislature folder on ${page}`);
  const legislature = folder[1].replace(' Legislatura', '');
  const listing = (await download(AR + decode(folder[2]))).toString('utf8');
  const json = listing.match(/href="(https:\/\/app\.parlamento\.pt\/webutils\/docs\/doc\.txt\?[^"]+fich=([^"&]+_json\.txt)[^"]*)"/);
  if (!json) throw new Error(`No JSON file in ${page} / ${legislature}`);
  return { legislature, url: decode(json[1]), fileName: json[2], page: `${AR}/Cidadania/Paginas/${page}.aspx` };
}

/** Download an AR dataset of the current legislature, keep it, return { receipt, data }. */
export async function fetchArDataset(page, id, name) {
  const ds = await arDataset(page);
  const buf = await download(ds.url);
  const receipt = keepRaw(ds.fileName, buf, {
    id, name, page: ds.page, url: ds.url, legislature: ds.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  });
  return { receipt, data: parseJson(buf), legislature: ds.legislature };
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

export function writeOut(fileName, raw, { compact = false } = {}) {
  const obj = keyReceipts(raw);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, fileName), compact ? JSON.stringify(obj) : JSON.stringify(obj, null, 2));
}
