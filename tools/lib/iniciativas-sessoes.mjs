/**
 * iniciativas-sessoes.mjs — relator.pt
 *
 * Parliament's Iniciativas file (IniciativasXVII_json.txt) sometimes comes out cut to the current legislative session: 17 Nov 2026
 * (3.9 MB, session 2 only, for under an hour) and from 24–28 Dec 2026 (6.8 MB, 344 of ~2,500 initiatives). The rest of the legislature
 * is simply missing from it. Read as it is, the site would lose every older initiative; refused (the size guard), the whole day stops.
 *
 * So the file is completed instead:
 *   - a FULL file (every session the last copy had) is kept, gzipped, in R2: fontes/ar-iniciativas/<leg>/<day>-<sha12>.json.gz, once a
 *     day, create-only (the bucket's lock rule: no overwrite, no delete). Its key goes in the receipt (`archive`), so the next run
 *     knows where the last full copy is without listing the bucket;
 *   - a CUT file gets the sessions it lacks from that copy, read back through the bucket's public address (no secret needed). Each
 *     IniId comes from the newest file that has it. The receipt says so (`mergedFrom`, and a `note` the site shows).
 * An older session's initiatives are then as they were on the copy's day, until Parliament serves the full file again.
 *
 * Writing needs VP_R2_ACCESS_KEY_ID / VP_R2_SECRET_ACCESS_KEY (the data step); without them a full file is used as it is and the
 * receipt carries the last known copy forward.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { signS3 } from './s3.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const R2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'r2.config.json'), 'utf8'));
const ENDPOINT = R2.endpoint.replace(/\/+$/, ''), PUBLIC = R2.publicUrl.replace(/\/+$/, '');
export const PREFIX = 'fontes/ar-iniciativas/';

/**
 * The first full copy kept, per legislature: the file of 23 Dec 2026 (2,507 initiatives, sessions 1 and 2, events to 22 Dec), uploaded
 * once by tools/iniciativas-arquivo.mjs seed. Used only while no receipt names a copy yet.
 */
export const SEED = { XVII: `${PREFIX}XVII/2026-12-23-8f4c15956340.json.gz` };

export const archiveKey = (legislature, day, sha) => `${PREFIX}${legislature}/${day}-${sha.slice(0, 12)}.json.gz`;
export const archiveUrl = key => `${PUBLIC}/${key}`;
/** The day in a key (fontes/ar-iniciativas/XVII/2026-12-23-….json.gz → 2026-12-23), or null. */
export const archiveDay = key => key?.match(/\/(\d{4}-\d{2}-\d{2})-[0-9a-f]{12}\.json\.gz$/)?.[1] ?? null;

/** The legislative sessions (IniSel) in a list of initiatives, as sorted strings. */
export const sessionsIn = list => [...new Set(list.map(x => String(x.IniSel ?? '')).filter(Boolean))].sort((a, b) => Number(a) - Number(b));

/**
 * The fresh file, plus every initiative of the sessions it lacks, from the kept copy. Pure.
 * → { list, filled: sessions taken from the copy, added: how many initiatives came from it }. Nothing lacking: { list: fresh, filled: [], added: 0 }.
 */
export function completeSessions(fresh, archived) {
  const have = new Set(sessionsIn(fresh));
  const filled = sessionsIn(archived ?? []).filter(s => !have.has(s));
  if (!filled.length) return { list: fresh, filled: [], added: 0 };
  const ids = new Set(fresh.map(x => String(x.IniId)));
  const extra = archived.filter(x => filled.includes(String(x.IniSel)) && !ids.has(String(x.IniId)));
  return { list: [...extra, ...fresh], filled, added: extra.length };
}

const parse = buf => JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));
const ordinal = s => `${s}.ª`;
const ptDay = d => d ? d.split("-").reverse().join("-") : "data desconhecida";

async function readArchive(key, download) {
  const gz = await download(archiveUrl(key));
  return parse(zlib.gunzipSync(gz));
}

/** Create-only PUT of a full file's gzip. → the key, or null (no R2 secrets, or the upload failed: a warning, never a failed step). */
export async function saveArchive(buf, legislature, day = new Date().toISOString().slice(0, 10)) {
  const accessKeyId = process.env.VP_R2_ACCESS_KEY_ID, secretAccessKey = process.env.VP_R2_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) return null;
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  const key = archiveKey(legislature, day, sha);
  const body = zlib.gzipSync(buf, { level: 9 });
  const url = `${ENDPOINT}/${R2.bucket}/${key}`;
  try {
    const headers = signS3({ method: 'PUT', url, body, accessKeyId, secretAccessKey,
      headers: { 'if-none-match': '*', 'content-type': 'application/gzip', 'content-md5': crypto.createHash('md5').update(body).digest('base64') } });
    const res = await fetch(url, { method: 'PUT', headers, body, signal: AbortSignal.timeout(120_000) });
    const text = res.ok ? '' : await res.text();
    // Already there (an earlier script of this run, or a re-run): 412, or 409 from the bucket's lock rule.
    if (res.ok || res.status === 412 || (res.status === 409 && text.includes('ObjectLockedByBucketPolicy'))) {
      if (res.ok) console.log(`ar-iniciativas: full file kept in R2 as ${key} (${(body.length / 1e6).toFixed(1)} MB gzip).`);
      return key;
    }
    console.log(`::warning title=Iniciativas copy not kept::R2 PUT ${key}: HTTP ${res.status} ${text.slice(0, 200)}. The next cut file falls back on the older copy.`);
  } catch (e) { console.log(`::warning title=Iniciativas copy not kept::R2 PUT ${key}: ${e.cause?.code ?? e.message}.`); }
  return null;
}

/**
 * The downloaded Iniciativas file, completed if Parliament cut it. `previous` is the receipt the published data cites.
 * → { buf, meta }: the bytes to keep (unchanged when nothing was missing) and the receipt fields to add.
 */
export async function withAllSessions(buf, { legislature, previous, download, today = new Date().toISOString().slice(0, 10) }) {
  const fresh = parse(buf);
  const known = previous?.mergedFrom?.archive ?? previous?.archive ?? SEED[legislature] ?? null;
  const key = known && known.startsWith(`${PREFIX}${legislature}/`) ? known : SEED[legislature] ?? null;
  let archived = null;
  if (key) {
    try { archived = await readArchive(key, download); }
    catch (e) { console.log(`::warning title=Iniciativas copy unreadable::${archiveUrl(key)}: ${e.cause?.code ?? e.message}. A cut file cannot be completed today.`); }
  }
  const { list, filled, added } = completeSessions(fresh, archived);
  if (filled.length) {
    const day = archiveDay(key);
    const sessions = filled.map(ordinal).join(' e ');
    console.log(`::warning title=Iniciativas: Parliament's file was cut::it has only session(s) ${sessionsIn(fresh).join(', ')} (${fresh.length} initiatives). ${added} initiatives of session(s) ${filled.join(', ')} come from the full copy of ${day} (${archiveUrl(key)}).`);
    return {
      buf: Buffer.from(JSON.stringify(list)),
      meta: {
        mergedFrom: { archive: key, url: archiveUrl(key), day, sessions: filled, initiatives: added, freshInitiatives: fresh.length },
        note: `O ficheiro oficial de hoje só trazia a ${sessionsIn(fresh).map(ordinal).join(' e ')} sessão legislativa. As ${added} iniciativas da ${sessions} sessão vêm da última cópia completa do mesmo ficheiro oficial, de ${ptDay(day)}, guardada em ${archiveUrl(key)}.`
      }
    };
  }
  // A full file: keep it as the new copy, once a day (an older copy than today's, or none).
  const saved = archiveDay(key) === today && key !== SEED[legislature] ? key : await saveArchive(buf, legislature, today);
  return { buf, meta: { archive: saved ?? key } };
}
