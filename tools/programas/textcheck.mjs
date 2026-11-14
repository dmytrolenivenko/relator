// Text quality of a party's segments against xpdf's independent reading of the same PDF.
// node tools/programas/textcheck.mjs <PARTY> <workdir> <pdf>
// words off  = words in our segments that never occur in xpdf's reading (split words, broken ligatures);
// pairs off  = neighbouring word pairs that never occur there (wrong reading order, merged columns).
// Bar: words off < 0.3%, pairs off < 1.5%. Above that, look at the examples before running any agent.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
const [party, work, pdf] = process.argv.slice(2);
if (!pdf) { console.error('usage: textcheck.mjs <PARTY> <workdir> <pdf>'); process.exit(1); }
const x = mode => execFileSync('pdftotext', ['-enc', 'UTF-8', ...mode, pdf, '-'], { maxBuffer: 1 << 28 }).toString('utf8');
const tok = s => s.toLowerCase().normalize('NFC').split(/[^a-zà-úç0-9]+/).filter(Boolean);
const R = tok(x([]) + ' ' + x(['-raw'])), V = new Set(R), B = new Set();
for (let i = 1; i < R.length; i++) B.add(R[i - 1] + ' ' + R[i]);
const segs = JSON.parse(readFileSync(path.join(work, 'segments.json'), 'utf8'));
let n = 0, b = 0, pn = 0, pb = 0; const badW = {}, badP = [];
for (const s of segs) {
  const t = tok(s.text);
  for (let i = 0; i < t.length; i++) {
    n++; if (!V.has(t[i])) { b++; badW[t[i]] = (badW[t[i]] ?? 0) + 1; }
    if (i) { pn++; if (!B.has(t[i - 1] + ' ' + t[i])) { pb++; if (badP.length < 8) badP.push(`p${s.page}: «${t[i - 1]} ${t[i]}»`); } }
  }
}
const wOff = 100 * b / n, pOff = 100 * pb / pn;
console.log(JSON.stringify({ party, segments: segs.length, words: n, wordsOffPct: +wOff.toFixed(2), pairsOffPct: +pOff.toFixed(2),
  verdict: wOff < 0.3 && pOff < 1.5 ? 'ok' : 'LOOK BEFORE RUNNING AGENTS',
  topWordsOff: Object.entries(badW).sort((a, c) => c[1] - a[1]).slice(0, 10).map(([w, c]) => `${w}:${c}`).join(' '), samplePairsOff: badP }, null, 1));
