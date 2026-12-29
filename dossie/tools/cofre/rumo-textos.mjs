/*
 * «Para que lado», step 1: the official text of every initiative on a dividing line that has no Relator summary. Parliament serves
 * it as a PDF (also for «.docx» links). First 4 pages only (title, reasons, first articles): .work/raw/ini/<id>.txt.
 * Polite: 4 at a time, retries, skips what is already there.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { HOME, WORK, RAW, data, readJson } from './lib.mjs';
import { linesOf } from './rumo-regras.mjs';

const DIR = path.join(HOME, '.work/raw/ini'); fs.mkdirSync(DIR, { recursive: true });
const RES = data('resumos.json').items;
const link = {};
for (const leg of ['XV', 'XVI', 'XVII']) { const j = readJson(RAW[leg]); for (const x of (Array.isArray(j) ? j : Object.values(j)[0])) if (x.IniLinkTexto) link[x.IniId] = x.IniLinkTexto; }
const items = readJson(path.join(WORK, 'temas.json')).items.filter(x => linesOf(x.topics).length && !RES[x.id]?.sentences?.length);
const todo = items.filter(x => link[x.id] && !fs.existsSync(path.join(DIR, `${x.id}.txt`)));
console.log('on a line, no summary', items.length, '· no link', items.filter(x => !link[x.id]).length, '· to fetch', todo.length);
let done = 0, failed = 0;
async function one(x) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(link[x.id], { redirect: 'follow', signal: AbortSignal.timeout(60_000) });
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.subarray(0, 4).toString() !== '%PDF') throw new Error('not a pdf');
      const pdf = path.join(DIR, `${x.id}.pdf`); fs.writeFileSync(pdf, buf);
      const txt = execFileSync('pdftotext', ['-enc', 'UTF-8', '-l', '4', pdf, '-'], { maxBuffer: 64 << 20 }).toString();
      fs.writeFileSync(path.join(DIR, `${x.id}.txt`), txt); fs.unlinkSync(pdf);
      return;
    } catch (e) { if (t === 2) { failed++; fs.appendFileSync(path.join(DIR, 'failed.log'), `${x.id} ${e.message}\n`); } else await new Promise(r => setTimeout(r, 2000 * (t + 1))); }
  }
}
const queue = [...todo];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { await one(queue.shift()); if (++done % 100 === 0) console.log(done, '/', todo.length, 'failed', failed); } }));
console.log('done', done, 'failed', failed);
