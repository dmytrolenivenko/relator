// Split <workdir>/segments.json into agent batches and draw the blind-agreement sample.
// node tools/programas/batches.mjs <PARTY> <workdir> [wordsPerBatch=9000] [seed=4242]
// Batches keep segments in order and never split a page; ~9,000 words keeps every agent's load alike, whether a
// programme is long paragraphs (CH) or thousands of short list items (AD).
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const [party, work, wpb = '9000', seedArg = '4242'] = process.argv.slice(2);
if (!work) { console.error('usage: batches.mjs <PARTY> <workdir> [wordsPerBatch] [seed]'); process.exit(1); }
const segs = JSON.parse(readFileSync(path.join(work, 'segments.json'), 'utf8'));
const view = s => ({ id: s.id, page: s.page, heading: s.heading, ...(s.bullet && s.lead ? { lead: s.lead } : {}), text: s.text });
const batches = []; let cur = [], words = 0;
for (let i = 0; i < segs.length; i++) {
  const s = segs[i];
  const pageEnds = i + 1 >= segs.length || segs[i + 1].page !== s.page;
  cur.push(view(s)); words += s.words;
  if (words >= +wpb && pageEnds) { batches.push(cur); cur = []; words = 0; }
}
if (cur.length) { if (cur.length < 40 && batches.length) batches.at(-1).push(...cur); else batches.push(cur); } // a tiny tail joins the last batch
batches.forEach((b, k) => writeFileSync(path.join(work, `batch-${k + 1}.json`), JSON.stringify(b, null, 1)));
// Blind agreement: every segment of 10 random pages that hold text (fixed seed, so the sample can be drawn again).
let a = +seedArg; const r = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
const textPages = [...new Set(segs.filter(s => s.words >= 8).map(s => s.page))];
const pick = []; while (pick.length < Math.min(10, textPages.length)) { const p = textPages[Math.floor(r() * textPages.length)]; if (!pick.includes(p)) pick.push(p); }
pick.sort((x, y) => x - y);
const agree = segs.filter(s => pick.includes(s.page)).map(view);
writeFileSync(path.join(work, 'agree-input.json'), JSON.stringify(agree, null, 1));
console.log(JSON.stringify({ party, batches: batches.length, sizes: batches.map(b => b.length), agreementPages: pick, agreementSegments: agree.length }));
