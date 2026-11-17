// Cut a programme PDF into segments (paragraphs, list items) with page and heading, from the PDF's own layout.
// node tools/programas/segment.mjs <PARTY> <pdf> <workdir>  →  <workdir>/segments.json
// Generic, no party-specific rules: body size, columns, running headers and paragraph gaps are measured per document.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const [party, pdf, work] = process.argv.slice(2);
if (!work) { console.error("usage: segment.mjs <PARTY> <pdf> <workdir>"); process.exit(1); }
const doc = await getDocument({ url: pdf, verbosity: 0 }).promise;
const N = doc.numPages;
const repairStats = {}, interleavedPages = [];
// xpdf's pdftotext (ships with Git for Windows): a second, independent reading of the same PDF, used to choose the reading
// order of two-column pages and to repair words pdf.js splits (below). Both its modes, per page.
const xpdf = mode => execFileSync('pdftotext', ['-enc', 'UTF-8', ...mode, pdf, '-'], { maxBuffer: 1 << 28 }).toString('utf8').normalize('NFC');
const refPages = [xpdf([]).split('\f'), xpdf(['-raw']).split('\f')];
const lw = s => s.toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter(Boolean);
// The pair «last word of a line + first word of the next»: what a wrong order breaks.
const junction = (a, b) => `${lw(a).at(-1) ?? ''} ${lw(b)[0] ?? ''}`;
const refPairs = n => {
  const set = new Set();
  for (const pagesOf of refPages) { const w = lw(pagesOf[n - 1] ?? ''); for (let i = 1; i < w.length; i++) set.add(w[i - 1] + ' ' + w[i]); }
  return set;
};

// 1. Lines per page: items on one baseline in one column, in x order, spaces where the gap is a space.
const pages = [];
for (let n = 1; n <= N; n++) {
  const pg = await doc.getPage(n); const W = pg.view[2], H = pg.view[3];
  const tc = await pg.getTextContent();
  const items = tc.items.filter(it => it.str && it.str.trim()).map(it => ({
    s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, size: Math.round(Math.hypot(it.transform[2], it.transform[3]) * 10) / 10
  }));
  // Lines keep the order the PDF was written in (its content stream), which follows reading order even on pages cut
  // into bands of two columns; sorting by position gets those wrong.
  // Columns: where text starts on this page. An x position (rounded to 10 pt) where many items start, at least a fifth of
  // the page width from the previous one, opens a column; an item belongs to the last column starting at or before it.
  // One, two or three columns come out of the same rule.
  const startCount = {};
  for (const it of items) { const k = Math.round(it.x / 10) * 10; startCount[k] = (startCount[k] ?? 0) + 1; }
  const minCount = Math.max(5, items.length * 0.06);
  const colStarts = [];
  for (const k of Object.keys(startCount).map(Number).sort((a, b) => a - b)) {
    if (startCount[k] < minCount) continue;
    if (!colStarts.length || k - colStarts.at(-1) >= W * 0.2) colStarts.push(k);
  }
  if (!colStarts.length) colStarts.push(0);
  const colOf = x => { let c = 0; colStarts.forEach((s, i) => { if (x >= s - 12) c = i; }); return c; };
  const lines = [];
  items.forEach((it, i) => {
    const col = colOf(it.x);
    let L = lines.find(l => l.col === col && Math.abs(l.y - it.y) < it.size * 0.4);
    if (!L) lines.push(L = { col, y: it.y, items: [], first: i });
    L.items.push(it);
  });
  lines.sort((a, b) => a.first - b.first);
  for (const L of lines) {
    L.items.sort((a, b) => a.x - b.x);
    let t = '', end = null;
    for (const it of L.items) { if (end !== null && it.x - end > it.size * 0.18 && !t.endsWith(' ')) t += ' '; t += it.s; end = it.x + it.w; }
    L.text = t.replace(/\s+/g, ' ').trim(); L.x = L.items[0].x;
    L.size = Math.max(...L.items.map(i => i.size)); L.minSize = Math.min(...L.items.map(i => i.size));
  }
  // A column with fewer than 4 lines is not a column (a pull quote, a number in the margin): it joins the one to its left.
  for (let c = colStarts.length - 1; c > 0; c--) if (lines.filter(l => l.col === c).length < 4) for (const l of lines) if (l.col >= c) l.col--;
  // Reading order. The PDF's own order is right when it writes a column (or a band of columns) at a time; some PDFs write
  // two columns line by line in turn instead. Neither rule fits every PDF, so the page is built both ways and the order
  // kept is the one whose line-to-line word pairs occur more often in xpdf's independent reading of the same page
  // (pdftotext default and -raw). A tie keeps the PDF's own order.
  if (lines.some(l => l.col > 0)) {
    const geo = [...lines].sort((a, b) => a.col - b.col || b.y - a.y);
    const ref = refPairs(n);
    const score = ord => { let hit = 0; for (let i = 1; i < ord.length; i++) if (ref.has(junction(ord[i - 1].text, ord[i].text))) hit++; return hit; };
    if (score(geo) > score(lines)) { lines.splice(0, lines.length, ...geo); interleavedPages.push(n); }
  }
  pages.push({ n, W, H, lines });
}

// 2. Running headers / footers: lines in the top or bottom 8% whose text (digits removed) repeats on ≥30% of pages.
const key = t => t.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
const freq = {};
for (const p of pages) for (const k of new Set(p.lines.filter(l => l.y < p.H * 0.08 || l.y > p.H * 0.92).map(l => key(l.text)))) freq[k] = (freq[k] ?? 0) + 1;
const running = new Set(Object.entries(freq).filter(([, c]) => c >= N * 0.3).map(([k]) => k));
for (const p of pages) p.lines = p.lines.filter(l => !((l.y < p.H * 0.08 || l.y > p.H * 0.92) && (running.has(key(l.text)) || /^\|?\s*\d{1,3}\s*$/.test(l.text))));

// 3. Body size = the size carrying most characters; a heading line is clearly bigger than the body.
const chars = {};
for (const p of pages) for (const l of p.lines) chars[l.minSize] = (chars[l.minSize] ?? 0) + l.text.length;
const body = +Object.entries(chars).sort((a, b) => b[1] - a[1])[0][0];
const isHeading = l => l.minSize >= body * 1.12 && l.text.length < 160;

// 4. Segments, in reading order (column 0 top→bottom, then column 1). A new segment starts at a heading, a bullet,
//    a numbered item, or a gap wider than a normal line step. Segments never cross a page: a quote's page is exact.
// A dash is a bullet only when a space follows it: «-ção dos salários» is the end of a word hyphenated at line start.
const BULLET = /^([•▪●■◦‣∙·]|[–\-]\s|\d{1,2}[.)]\s|[a-z]\)\s)/;
const segs = []; let heads = []; // heads: stack of { size, text }
for (const p of pages) {
  const order = p.lines;
  const steps = []; for (let i = 1; i < order.length; i++) if (order[i].col === order[i - 1].col) steps.push(order[i - 1].y - order[i].y);
  const step = steps.length ? steps.sort((a, b) => a - b)[Math.floor(steps.length / 2)] : body * 1.4;
  let cur = null, prev = null, hbuf = null;
  const flush = () => { if (cur && cur.text.trim()) segs.push(cur); cur = null; };
  const flushHead = () => {
    if (!hbuf) return;
    heads = heads.filter(h => h.size > hbuf.size); heads.push(hbuf); hbuf = null;
  };
  for (const l of order) {
    const gap = prev && prev.col === l.col ? prev.y - l.y : 0;
    if (isHeading(l)) {
      flush();
      if (hbuf && prev && isHeading(prev) && gap < step * 2.2 && Math.abs(prev.size - l.size) < 0.6) hbuf.text += ' ' + l.text;
      else { flushHead(); hbuf = { size: l.size, text: l.text, col: l.col, y: l.y }; (p.heads ??= []).push(hbuf); }
      prev = l; continue;
    }
    flushHead();
    const newPara = !cur || BULLET.test(l.text) || (prev && prev.col === l.col && gap > step * 1.55)
      || (prev && prev.col !== l.col && /[.!?:;]$/.test(prev.text));
    if (newPara) {
      flush();
      cur = { party, page: p.n, heading: heads.at(-1)?.text ?? '', bullet: BULLET.test(l.text), text: l.text, col: l.col, y: l.y };
    } else {
      // A word hyphenated across lines (hyphen at the end of one line, or at the start of the next) is put back
      // together with its hyphen; the word repair below removes the hyphen only if the PDF's other reading has no such compound.
      const hyphenEnd = cur.text.endsWith('-') && /^[a-zà-ÿ]/.test(l.text), hyphenStart = /^-[a-zà-ÿ]/.test(l.text) && /[A-Za-zÀ-ÿ]$/.test(cur.text);
      cur.text += (hyphenEnd || hyphenStart ? '' : ' ') + l.text;
    }
    prev = l;
  }
  flushHead(); flush();
}
// Headings by position: the nearest heading above the segment in its column on its page; with none, the heading
// still open at the end of the previous page (the segment of that page lowest in its last column).
let carry = '';
for (const p of pages) {
  const mine = segs.filter(x => x.page === p.n), hs = p.heads ?? [];
  for (const x of mine) {
    const above = hs.filter(h => h.col === x.col && h.y > x.y).sort((a, b) => a.y - b.y)[0]
      ?? hs.filter(h => h.y > x.y).sort((a, b) => a.y - b.y)[0];
    x.heading = above ? above.text : carry;
  }
  const last = [...mine].sort((a, b) => b.col - a.col || a.y - b.y)[0];
  const lastHead = [...hs].sort((a, b) => b.col - a.col || a.y - b.y)[0];
  carry = lastHead && (!last || lastHead.col > last.col || (lastHead.col === last.col && lastHead.y < last.y)) ? lastHead.text : (last?.heading ?? carry);
}
// Safety net: a segment that starts in lower case continues an unfinished paragraph (no closing punctuation) on the
// same page; it is joined to the nearest such one before it.
for (let i = segs.length - 1; i > 0; i--) {
  const s = segs[i];
  if (!/^[a-zà-ú]/.test(s.text) || s.bullet) continue;
  for (let j = i - 1; j >= 0 && segs[j].page === s.page; j--) {
    if (!/[.!?:;»"]$/.test(segs[j].text.trim())) { segs[j].text += ' ' + s.text; segs.splice(i, 1); break; }
  }
}
// Word repair. pdf.js can split a word in two: a ligature drawn as its own glyph («profi ssionais»), tight letter
// spacing, or a line-end hyphen («traba-» + «lho»). The fix is checked against a second, independent reading of the same
// PDF (xpdf's pdftotext, which ships with Git for Windows): two pieces are joined only when the joined word occurs in that
// reading AND the pair never occurs there as two separate words (or, for a hyphen, as the hyphenated form). So nothing is
// joined that the document itself does not contain, and real two-word pairs («o que») or compounds («incentiva-se») stay.
{
  const ref = execFileSync('pdftotext', ['-enc', 'UTF-8', pdf, '-'], { maxBuffer: 1 << 28 }).toString('utf8').normalize('NFC');
  const low = s => s.toLowerCase();
  const toks = low(ref).split(/[^a-zà-ÿ0-9-]+/).filter(Boolean);
  // vocab: every word and every piece of a hyphenated word; standalone: words that occur on their own (no hyphen);
  // pairs: neighbouring words, at the level of whole tokens and of hyphen pieces («realizar-se de» gives «se de» too).
  // Counted, because xpdf splits a few words of its own («tra tado»): a pair seen once in its reading must not veto a
  // word seen many times. wordCount: whole tokens and hyphen pieces; aloneCount: tokens with no hyphen.
  const vocab = new Set(), standalone = new Set(), pairCount = new Map(), wordCount = new Map(), aloneCount = new Map();
  const inc = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (let i = 0; i < toks.length; i++) {
    const pcs = toks[i].split('-').filter(Boolean);
    for (const t of pcs) { vocab.add(t); inc(wordCount, t); }
    vocab.add(toks[i]); if (pcs.length > 1) inc(wordCount, toks[i]);
    if (pcs.length === 1) { standalone.add(pcs[0]); inc(aloneCount, pcs[0]); }
    for (let k = 1; k < pcs.length; k++) inc(pairCount, pcs[k - 1] + ' ' + pcs[k]);
    if (i) { const prev = toks[i - 1].split('-').filter(Boolean); inc(pairCount, toks[i - 1] + ' ' + toks[i]); if (prev.length && pcs.length) inc(pairCount, prev.at(-1) + ' ' + pcs[0]); }
  }
  const pairs = { has: k => pairCount.has(k) };
  // A space-separated pair is a split word when the joined word is common in the reading and the pair is not: the pair
  // occurs at most twice, the joined word at least five times as often, and one piece is rare on its own (≤3 times),
  // so two real words («de ver» beside «dever») are left alone.
  const splitBySpace = (a, b) => {
    const p = pairCount.get(a + ' ' + b) ?? 0;
    if (!p) return true;
    return p <= 2 && (wordCount.get(a + b) ?? 0) >= 5 * p && Math.min(aloneCount.get(a) ?? 0, aloneCount.get(b) ?? 0) <= 3;
  };
  // xpdf removes every hyphen at a line end, real ones too, so «manterse» can be in vocab. A hyphen is therefore only
  // removed when one side is not a word on its own («prioritá-ria», «des-centralização»), and never before a pronoun.
  const CLITIC = new Set(['se', 'me', 'te', 'lhe', 'lhes', 'nos', 'vos', 'o', 'a', 'os', 'as', 'lo', 'la', 'los', 'las', 'no', 'na', 'nas']);
  let joins = 0;
  // Word by word, so overlapping candidates are all tried («infan-fi nanciada»), and up to three pieces
  // («pro fi ssionais»). A separator between pieces may be a space, a hyphen, or a hyphen next to a space.
  const SEP = /^( |-|- | -)$/;
  const splitOk = (a, sep, b) => {
    if (!SEP.test(sep) || !/^[a-zà-ÿ]/.test(b)) return false;
    if (sep === ' ') return splitBySpace(low(a), low(b));
    if (CLITIC.has(low(b)) || vocab.has(low(a) + '-' + low(b))) return false;
    return !(standalone.has(low(a)) && standalone.has(low(b)));
  };
  const repair = text => {
    const parts = text.match(/[A-Za-zÀ-ÿ]+|[^A-Za-zÀ-ÿ]+/g) ?? [];
    const isW = s => /^[A-Za-zÀ-ÿ]/.test(s);
    for (let i = 0; i < parts.length; i++) {
      if (!isW(parts[i])) continue;
      for (;;) {
        const a = parts[i], s1 = parts[i + 1], b = parts[i + 2], s2 = parts[i + 3], c = parts[i + 4];
        if (s1 === undefined || !b || !isW(b) || !splitOk(a, s1, b)) break;
        if (vocab.has(low(a + b))) { parts.splice(i, 3, a + b); joins++; continue; }
        if (c && isW(c) && splitOk(b, s2, c) && vocab.has(low(a + b + c)) && !vocab.has(low(b))) { parts.splice(i, 5, a + b + c); joins++; continue; }
        break;
      }
    }
    return parts.join('');
  };
  for (const s of segs) s.text = repair(s.text);
  for (const s of segs) if (s.heading) s.heading = repair(s.heading);
  repairStats.joins = joins;
}
// A bullet item gets the sentence that introduces its list (the last non-bullet segment before it) as context,
// but only when that segment really introduces a list, i.e. ends with a colon. Without this check a programme made
// of bullets under section headings (ADN, 2026-11-17: 377 of 382 bullets) gave every item a slogan, a page footer
// or an unrelated paragraph as its "lead", and the deciding agent read it as the list's introduction.
let lead = '';
for (const s of segs) {
  if (!s.bullet) lead = s.text;
  else if (/:\s*$/.test(lead)) s.lead = lead.length > 300 ? '…' + lead.slice(-300) : lead;
}
segs.forEach(s => { delete s.col; delete s.y; });
segs.forEach((s, i) => { s.id = `${party}-s${String(i + 1).padStart(4, '0')}`; s.words = s.text.split(/\s+/).length; });
mkdirSync(work, { recursive: true });
writeFileSync(path.join(work, 'segments.json'), JSON.stringify(segs, null, 1));
const w = segs.reduce((a, s) => a + s.words, 0);
console.log(JSON.stringify({ party, pages: N, bodySize: body, runningHeaders: [...running], segments: segs.length, bullets: segs.filter(s => s.bullet).length, words: w, longest: Math.max(...segs.map(s => s.words)), wordJoins: repairStats.joins, interleavedPages: interleavedPages.length }));
