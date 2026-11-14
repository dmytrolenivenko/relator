// Code checks for a programme digest (one decision per segment): node tools/programas/verify.mjs <PARTY> <workdir>
// Reads <workdir>/segments.json and <workdir>/out-*.json (+ agree-out.json, rewrites.json). Writes <workdir>/entries.json, rejects.json, report.json.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [party, work] = process.argv.slice(2);
if (!work) { console.error('usage: verify.mjs <PARTY> <workdir>'); process.exit(1); }
const base = pathToFileURL(work.replace(/[\/]?$/, '/')), dir = base;
const SUBS = ['saude', 'trabalho', 'educacao', 'cultura', 'economia', 'habitacao', 'agricultura', 'defesa', 'justica', 'ambiente', 'financas', 'externos', 'reforma', 'sem-tema'];
const REASONS = ['contexto', 'justificacao', 'vago', 'introducao', 'repetido', 'outro'];
const norm = s => String(s ?? '').normalize('NFC').replace(/­/g, '').replace(/[“”«»„"]/g, '"').replace(/[‘’`´]/g, "'")
  .replace(/[–—‑−]/g, '-').replace(/[•▪●■◦]/g, ' ').replace(/\s+/g, ' ').trim();
const words = s => String(s).trim().split(/\s+/).filter(Boolean).length;
const HEDGE_Q = /\b(poderi[aã]m?|poder[aá]|pondera(r|da|do|das|dos)?|estud(ar|ad[ao]s?)|avaliar|avaliad[ao]|equacionar|equacionad[ao]|admitir|eventualmente|possivelmente)\b/i;
const HEDGE_M = /^(Ponderar|Estudar|Avaliar|Admitir|Equacionar|Considerar|Analisar|Ponderar|Possibilitar|Permitir)\b/;
const segs = JSON.parse(readFileSync(new URL('segments.json', base), 'utf8'));
const byId = new Map(segs.map(s => [s.id, s]));

let overridden = 0;
function load(files) {
  const dec = new Map(), errors = [];
  for (const f of files) {
    let arr; try { arr = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); } catch (e) { errors.push(`${f}: ${e.message}`); continue; }
    // A later file (a fix pass) overrides an earlier decision on purpose; a second decision inside one file is an error.
    const inFile = new Set();
    for (const d of arr) { if (inFile.has(d.id)) errors.push(`${d.id} decided twice in ${f}`); inFile.add(d.id); if (dec.has(d.id)) overridden++; dec.set(d.id, d); }
  }
  return { dec, errors };
}

// The same normalisation as norm(), with a map from each normalised character back to the source text, so the quote
// stored is the PDF text's own characters («“Only Once”», «—»), never the agent's retyping of them.
function normMap(s) {
  const src = String(s ?? '').normalize('NFC');
  let out = ''; const map = [];
  for (let i = 0; i < src.length; i++) {
    let c = src[i];
    if (c === '­') continue;
    if (/[“”«»„"]/.test(c)) c = '"'; else if (/[‘’`´]/.test(c)) c = "'"; else if (/[–—‑−]/.test(c)) c = '-'; else if (/[•▪●■◦]/.test(c) || /\s/.test(c)) c = ' ';
    if (c === ' ' && (out === '' || out.endsWith(' '))) continue;
    out += c; map.push(i);
  }
  while (out.endsWith(' ')) { out = out.slice(0, -1); map.pop(); }
  return { src, out, map };
}
const original = (nm, start, len) => nm.src.slice(nm.map[start], nm.map[start + len - 1] + 1);
// Letters and digits only, lower case, with a map back to the source: a quote found this way has exactly the segment's
// letters in order; what is returned is the segment's own text from the first to the last matched letter.
function looseFind(text, quote) {
  const src = String(text).normalize('NFC'); let out = ''; const map = [];
  for (let i = 0; i < src.length; i++) { const c = src[i].toLowerCase(); if (/[a-zà-ÿ0-9]/.test(c)) { out += c; map.push(i); } }
  const q = String(quote).normalize('NFC').toLowerCase().replace(/[^a-zà-ÿ0-9]/g, '');
  if (q.length < 20) return null;
  const i = out.indexOf(q);
  return i < 0 ? null : src.slice(map[i], map[i + q.length - 1] + 1);
}

// Check one proposal against its segment. Returns { entry } or { why }.
function check(e, seg, flags) {
  const why = [], warn = [];
  const nm = normMap(seg.text), st = nm.out;
  let q = norm(e.quote);
  if (!q) why.push('no quote');
  else {
    let i = st.indexOf(q);
    if (i < 0) { i = st.toLowerCase().indexOf(q.toLowerCase()); if (i >= 0) { warn.push('case fixed from the segment'); flags.caseFixed++; } }
    if (i >= 0) { const exact = original(nm, i, q.length); if (exact !== String(e.quote).trim()) flags.sourceChars = (flags.sourceChars ?? 0) + 1; q = exact; }
    else if (looseFind(seg.text, q)) {
      // Same letters and digits in the same order, only spaces or punctuation differ (a split word repaired after the
      // agent read the text, «Tra balho» → «Trabalho»): the segment's own characters are stored.
      q = looseFind(seg.text, q); warn.push('re-anchored by letters'); flags.reAnchored = (flags.reAnchored ?? 0) + 1;
    }
    else why.push(norm(byId.get(seg.id)?.heading).includes(q) || norm(seg.lead).includes(q) ? 'quote from heading/lead' : 'quote not in its segment');
  }
  const qw = words(q);
  if (qw < 4) why.push(`quote ${qw} words`); else if (qw < 6) { warn.push('quote short'); flags.quoteShort++; }
  if (qw > 60) { warn.push(`quote ${qw} words`); flags.quoteLong++; }
  const m = String(e.measure ?? '').trim();
  if (!m) why.push('no measure');
  if (words(m) > 16) { warn.push(`measure ${words(m)} words`); flags.measureLong++; }
  if (m && !/^\S+(ar|er|ir|or|ôr|pôr)(-se)?\b/i.test(m)) { warn.push('measure not an infinitive'); flags.notVerb++; }
  if (new RegExp(`\\b${party}\\b`).test(m)) { warn.push('party in measure'); flags.partyInMeasure++; }
  if (!['medida', 'objetivo'].includes(e.kind)) why.push(`kind ${e.kind}`);
  const subs = Array.isArray(e.subs) ? e.subs : [];
  if (!subs.length || subs.length > 2 || subs.some(s => !SUBS.includes(s)) || (subs.includes('sem-tema') && subs.length > 1)) why.push(`subs ${JSON.stringify(e.subs)}`);
  for (const n of e.numbers ?? []) if (!q.includes(norm(n))) { warn.push(`number «${n}» not in quote`); flags.numberNotInQuote++; }
  for (const d of m.match(/\d+([.,]\d+)?/g) ?? []) if (!q.includes(d)) { warn.push(`«${d}» in measure, not in quote`); flags.measureNumber++; }
  // Rules of v2, enforced by code: a hedge in the quote stays in the summary; a % or € figure is not dropped.
  if (HEDGE_Q.test(q) && !HEDGE_M.test(m)) { warn.push('hedge lost?'); flags.hedgeLost++; }
  if (/\d[\d.,\s]*\s?(%|€|euros|mil milhões|milhões)/.test(q) && !/\d/.test(m)) { warn.push('figure dropped?'); flags.figureDropped++; }
  if (why.length) return { why };
  return { entry: { party, segment: seg.id, page: seg.page, heading: seg.heading, quote: q, measure: m, kind: e.kind, subs, numbers: e.numbers ?? [], warn } };
}

const files = readdirSync(dir).filter(f => /^out-\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(4)) - parseInt(b.slice(4)));
const { dec, errors } = load(files);
const flags = { caseFixed: 0, quoteShort: 0, quoteLong: 0, measureLong: 0, notVerb: 0, partyInMeasure: 0, numberNotInQuote: 0, measureNumber: 0, hedgeLost: 0, figureDropped: 0, duplicateMeasure: 0 };
const entries = [], rejects = [], reasons = {}, missing = [], unbacked = [];
let P = 0, Nn = 0, badDecision = 0;
for (const s of segs) {
  const d = dec.get(s.id);
  if (!d) { missing.push(s.id); continue; }
  if (d.d === 'N') {
    Nn++; reasons[d.r] = (reasons[d.r] ?? 0) + 1; if (!REASONS.includes(d.r)) badDecision++;
    // «repetido» must point at the decision it repeats; with no pointer, or one to a non-proposal, it may be a lost proposal.
    if (d.r === 'repetido') { const t = d.of && (dec.get(d.of)?.d === 'P' || /^[A-Z]+-p\d{3}-\d+$/.test(d.of)); if (!t) unbacked.push(s.id); }
    continue;
  }
  if (d.d !== 'P' || !Array.isArray(d.e) || !d.e.length || d.e.length > 2) { badDecision++; continue; }
  P++;
  for (const e of d.e) { const r = check(e, s, flags); if (r.entry) entries.push(r.entry); else rejects.push({ segment: s.id, page: s.page, why: r.why, ...e }); }
}
// Summary rewrites from the qualifier pass, matched by quote (ids can move); every rewrite is still checked for numbers.
let rewritten = 0;
if (existsSync(new URL('rewrites.json', dir))) {
  const rw = JSON.parse(readFileSync(new URL('rewrites.json', dir), 'utf8'));
  for (const e of entries) { const r = rw[e.quote]; const m = typeof r === 'object' && r ? r.measure : r;
    if (r && typeof r === 'object' && r.kind) { e.kind = r.kind; e.warn.push(`kind set by review: ${r.why}`); }
    if (m && m !== e.measure) {
    e.measure = m; e.warn.push('measure rewritten (qualifier pass)'); rewritten++;
    for (const d of m.match(/\d+([.,]\d+)?/g) ?? []) if (!e.quote.includes(d)) { e.warn.push(`«${d}» in measure, not in quote`); flags.measureNumber++; }
  } }
}
flags.rewritten = rewritten;
// Duplicates across segments: the same quote twice is dropped; the same summary twice is flagged.
const seenQ = new Set(), seenM = new Map(), kept = [];
for (const e of entries) {
  if (seenQ.has(e.quote)) { rejects.push({ segment: e.segment, page: e.page, why: ['duplicate quote'], quote: e.quote }); continue; }
  seenQ.add(e.quote);
  const k = e.measure.toLowerCase(); if (seenM.has(k)) { e.warn.push(`same summary as ${seenM.get(k)}`); flags.duplicateMeasure++; } else seenM.set(k, e.segment);
  kept.push(e);
}
const perPage = {}; kept.forEach(e => { perPage[e.page] = (perPage[e.page] ?? 0) + 1; e.id = `${party}-p${String(e.page).padStart(3, '0')}-${perPage[e.page]}`; });
const pageWords = {}; segs.forEach(s => (pageWords[s.page] = (pageWords[s.page] ?? 0) + s.words));
const quiet = Object.entries(pageWords).filter(([p, w]) => w >= 250 && !perPage[p]).map(([p, w]) => `${p} (${w}w)`);
const bySub = {}; kept.forEach(e => e.subs.forEach(s => (bySub[s] = (bySub[s] ?? 0) + 1)));

// Agreement: the blind second run on 10 pages against the main run, segment by segment.
let agreement = null;
if (existsSync(new URL('agree-out.json', dir))) {
  const B = new Map(JSON.parse(readFileSync(new URL('agree-out.json', dir), 'utf8')).map(d => [d.id, d]));
  let both = 0, onlyA = 0, onlyB = 0, neither = 0, subSame = 0, subOverlap = 0, nBoth = 0;
  const disagree = [];
  for (const [id, b] of B) {
    const a = dec.get(id); if (!a) continue;
    const pa = a.d === 'P', pb = b.d === 'P';
    if (pa && pb) { both++; const sa = new Set(a.e.flatMap(e => e.subs)), sb = new Set(b.e.flatMap(e => e.subs)); nBoth++;
      if ([...sa].sort().join() === [...sb].sort().join()) subSame++; if ([...sa].some(x => sb.has(x))) subOverlap++; }
    else if (pa) { onlyA++; disagree.push({ id, main: 'P', blind: `N/${b.r}`, text: byId.get(id).text.slice(0, 140) }); }
    else if (pb) { onlyB++; disagree.push({ id, main: `N/${a.r}`, blind: 'P', text: byId.get(id).text.slice(0, 140) }); }
    else neither++;
  }
  const n = both + onlyA + onlyB + neither, po = (both + neither) / n;
  const pe = ((both + onlyA) / n) * ((both + onlyB) / n) + ((neither + onlyB) / n) * ((neither + onlyA) / n);
  agreement = { segments: n, bothP: both, onlyMain: onlyA, onlyBlind: onlyB, bothN: neither, agreePct: +(po * 100).toFixed(1), kappa: +((po - pe) / (1 - pe)).toFixed(2),
    subThemesIdentical: `${subSame}/${nBoth}`, subThemesOverlap: `${subOverlap}/${nBoth}`, disagree };
}
const report = {
  party, segments: segs.length, decided: dec.size, missing: missing.length, badDecision, overridden, repetidoWithoutSource: unbacked.length, P, N: Nn, reasons,
  proposals: entries.length + rejects.filter(r => !r.why.includes('duplicate quote')).length, kept: kept.length, rejected: rejects.length,
  rejectReasons: rejects.reduce((a, r) => { r.why.forEach(w => { const k = w.replace(/\d+|\[.*\]|".*"/g, '#'); a[k] = (a[k] ?? 0) + 1; }); return a; }, {}),
  flags, kinds: kept.reduce((a, e) => (a[e.kind] = (a[e.kind] ?? 0) + 1, a), {}), bySub, pagesWithTextButNoProposal: quiet, loadErrors: errors, agreement
};
writeFileSync(new URL('entries.json', dir), JSON.stringify(kept, null, 1));
writeFileSync(new URL('rejects.json', dir), JSON.stringify(rejects, null, 1));
writeFileSync(new URL('report.json', dir), JSON.stringify(report, null, 1));
const { agreement: ag, ...rest } = report;
console.log(JSON.stringify(rest, null, 1));
if (ag) { const { disagree, ...a } = ag; console.log('AGREEMENT', JSON.stringify(a)); disagree.forEach(d => console.log('  ', d.id, 'main', d.main, '| blind', d.blind, '|', d.text)); }
