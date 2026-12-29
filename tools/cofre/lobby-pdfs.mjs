/*
 * Lobbies, step 1: download the written contributions (organisations) and the official opinions on each XVII bill
 * (influencia.json) and keep their text: .work/raw/lobby/<n>.txt + index.json {n, kind, ini, who, date}.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { HOME, data } from './lib.mjs';

const DIR = path.join(HOME, '.work/raw/lobby'); fs.mkdirSync(DIR, { recursive: true });
const I = data('influencia.json'); const list = [];
for (const [ini, o] of Object.entries(I.outcome)) for (const c of o.contributions || []) if (c.url) list.push({ kind: 'contributo', ini, who: c.title, date: c.date, spontaneous: !!c.spontaneous, url: c.url });
for (const o of I.opinions) for (const g of o.got || []) if (g.url) list.push({ kind: 'parecer', ini: o.ini, who: g.who, date: g.date, url: g.url });
list.forEach((x, n) => x.n = n);
fs.writeFileSync(path.join(DIR, 'index.json'), JSON.stringify(list.map(({ url, ...x }) => x), null, 1));
let done = 0, failed = 0; const q = list.filter(x => !fs.existsSync(path.join(DIR, x.n + '.txt')));
console.log('documents', list.length, 'to fetch', q.length);
async function one(x) {
  for (let t = 0; t < 3; t++) try {
    const r = await fetch(x.url, { redirect: 'follow', signal: AbortSignal.timeout(90_000) }); const b = Buffer.from(await r.arrayBuffer());
    if (b.subarray(0, 4).toString() !== '%PDF') throw new Error('not a pdf');
    const p = path.join(DIR, x.n + '.pdf'); fs.writeFileSync(p, b);
    fs.writeFileSync(path.join(DIR, x.n + '.txt'), execFileSync('pdftotext', ['-enc', 'UTF-8', '-layout', p, '-'], { maxBuffer: 64 << 20 }).toString()); fs.unlinkSync(p); return;
  } catch (e) { if (t === 2) { failed++; fs.appendFileSync(path.join(DIR, 'failed.log'), `${x.n} ${e.message}\n`); } else await new Promise(r => setTimeout(r, 2000)); }
}
await Promise.all(Array.from({ length: 3 }, async () => { while (q.length) { await one(q.shift()); if (++done % 100 === 0) console.log(done, 'failed', failed); } }));
console.log('done', done, 'failed', failed);
