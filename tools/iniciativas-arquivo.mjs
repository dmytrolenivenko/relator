/**
 * iniciativas-arquivo.mjs — relator.pt
 *
 * Keeps one full Iniciativas file in R2 by hand (lib/iniciativas-sessoes.mjs does it by itself every day a full file is served).
 * Used once, 28 Dec 2026, to store the file of 23 Dec (SEED in that module), the newest full one there was, from the owner's PC.
 *
 *   node tools/iniciativas-arquivo.mjs seed <file> <YYYY-MM-DD> [legislature=XVII]   needs VP_R2_ACCESS_KEY_ID / VP_R2_SECRET_ACCESS_KEY
 *   node tools/iniciativas-arquivo.mjs check [key]                                    reads a kept copy back through the public address
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { SEED, archiveUrl, saveArchive, sessionsIn } from './lib/iniciativas-sessoes.mjs';

const [cmd, a, b, c] = process.argv.slice(2);
if (cmd === 'seed') {
  if (!a || !/^\d{4}-\d{2}-\d{2}$/.test(b ?? '')) throw new Error('Usage: seed <file> <YYYY-MM-DD> [legislature]');
  const buf = fs.readFileSync(a);
  const list = JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));
  console.log(`${a}: ${list.length} initiatives, sessions ${sessionsIn(list).join(', ')}`);
  const key = await saveArchive(buf, c ?? 'XVII', b);
  if (!key) throw new Error('Not kept: set VP_R2_ACCESS_KEY_ID and VP_R2_SECRET_ACCESS_KEY (see the warning above).');
  console.log(`kept: ${archiveUrl(key)}`);
} else if (cmd === 'check') {
  const url = archiveUrl(a ?? SEED.XVII);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const list = JSON.parse(zlib.gunzipSync(Buffer.from(await res.arrayBuffer())).toString('utf8').replace(/^\uFEFF/, ''));
  console.log(`${url}: ${list.length} initiatives, sessions ${sessionsIn(list).join(', ')}`);
} else throw new Error('Usage: node tools/iniciativas-arquivo.mjs seed <file> <YYYY-MM-DD> | check [key]');
