/*
 * «Promessa entregue?» reading packs: each party's 2025 programme sentences paired with the published XVII laws (any author) closest in
 * text (title + plain title + summary, TF-IDF). For AD, the promises it voted against when the opposition proposed them are always
 * included. The AI judges whether the law does what the promise says (tools/cofre/prompt-entregue.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadLegislature, tokens, tfidf, cos, data, readJson, WORK, SITE } from './lib.mjs';

const IN = path.join(WORK, 'ai-in'); fs.mkdirSync(IN, { recursive: true });
const RES = data('resumos.json').items;
const unitOf = g => g === 'Governo' ? 'GOV' : (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const DEF = readJson(path.join(SITE, 'web/public/programas/defendem.json')).entries;
const laws = loadLegislature('XVII').filter(i => /Lei/.test(i.type) && i.phases.some(p => /Lei \(Publicação DR\)|Decreto \(Publicação\)/.test(p.f)));
const ltext = i => [i.title, RES[i.id]?.plainTitle, ...(RES[i.id]?.sentences || []).map(s => s.text)].filter(Boolean).join(' ');
const must = new Set();
const pa = path.join(WORK, 'ai-out', 'promessas-AD.json');
if (fs.existsSync(pa)) { const I = readJson(path.join(IN, 'promessas-AD.json')); readJson(pa).forEach((o, k) => { if (o.verdict === 'contradiz') must.add(I[k].promise.id); }); }
console.log('published laws', laws.length);
for (const U of ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN']) {
  const prog = DEF.filter(e => e.p === U && e.q && e.q.length > 40);
  const W = tfidf([...prog.map(e => tokens(e.q)), ...laws.map(i => tokens(ltext(i)))]), P = W.slice(0, prog.length), L = W.slice(prog.length);
  const cand = [];
  prog.forEach((e, a) => { const best = L.map((q, b) => [b, cos(P[a], q)]).sort((x, y) => y[1] - x[1])[0]; if (best && (best[1] >= 0.2 || must.has(e.i))) cand.push({ a, b: best[0], s: best[1], must: must.has(e.i) }); });
  cand.sort((x, y) => (y.must - x.must) || (y.s - x.s));
  const perLaw = {}, pick = [];
  for (const c of cand) { if (!c.must && (perLaw[c.b] || 0) >= 3) continue; perLaw[c.b] = (perLaw[c.b] || 0) + 1; const i = laws[c.b];
    pick.push({ score: Math.round(c.s * 100), votedAgainstOpposition: c.must, promise: { id: prog[c.a].i, page: prog[c.a].g, text: prog[c.a].q },
      law: { id: i.id, title: i.title, plain: RES[i.id]?.plainTitle || null, gist: (RES[i.id]?.sentences || []).map(s => s.text).join(' ').slice(0, 600), authors: [...new Set(i.authors.map(unitOf))] } });
    if (pick.length >= 120) break; }
  fs.writeFileSync(path.join(IN, `entregue-${U}.json`), JSON.stringify(pick, null, 1));
  console.log('entregue', U, pick.length, 'pairs', pick.filter(p => p.votedAgainstOpposition).length ? `(${pick.filter(p => p.votedAgainstOpposition).length} must)` : '');
}
