/*
 * Budget in euros, step 1: download every budget amendment PDF (2026, 2027) once and keep its text (.work/raw/oe/<year>-<id>.txt).
 * Polite: 4 at a time, retries, skips what is already there. Text via pdftotext (Git for Windows ships it).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { HOME, data } from './lib.mjs';

const DIR = path.join(HOME, '.work/raw/oe'); fs.mkdirSync(DIR, { recursive: true });
const items = [];
for (const y of [2026, 2027]) {
  const b = data('orcamento-alteracoes.json').budgets.find(x => x.year === y);
  for (const a of [...b.approved.value, ...data(`orcamento-alteracoes/${y}.json`).others.value]) if (a.pdf) items.push({ y, id: a.id, url: a.pdf });
}
const todo = items.filter(x => !fs.existsSync(path.join(DIR, `${x.y}-${x.id}.txt`)));
console.log('amendments', items.length, 'to fetch', todo.length);
let done = 0, failed = 0;
async function one(x) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(x.url, { redirect: 'follow', signal: AbortSignal.timeout(60_000) });
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.subarray(0, 4).toString() !== '%PDF') throw new Error('not a pdf');
      const pdf = path.join(DIR, `${x.y}-${x.id}.pdf`); fs.writeFileSync(pdf, buf);
      const txt = execFileSync('pdftotext', ['-enc', 'UTF-8', '-layout', pdf, '-'], { maxBuffer: 64 << 20 }).toString();
      fs.writeFileSync(path.join(DIR, `${x.y}-${x.id}.txt`), txt); fs.unlinkSync(pdf);
      return;
    } catch (e) { if (t === 2) { failed++; fs.appendFileSync(path.join(DIR, 'failed.log'), `${x.y}-${x.id} ${e.message}\n`); } else await new Promise(r => setTimeout(r, 2000 * (t + 1))); }
  }
}
const queue = [...todo];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { await one(queue.shift()); if (++done % 250 === 0) console.log(done, '/', todo.length, 'failed', failed); } }));
console.log('done', done, 'failed', failed);
