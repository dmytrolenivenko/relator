/*
 * Reading packs for the AI checks (layer 2). Deterministic retrieval; the AI only judges what it is given.
 *  - ai-in/promessas-<U>.json: programme sentences of U paired with the XVII votes closest in text (TF-IDF), with U's vote.
 *  - ai-in/viragens.json: cross-legislature U-turn candidates (for ↔ against), minus budget/government-plan pairs.
 *  - ai-in/autor.json: same-idea, different-author candidates (from autor.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadLegislature, tokens, tfidf, cos, data, readJson, WORK, SITE } from './lib.mjs';

const IN = path.join(WORK, 'ai-in'); fs.mkdirSync(IN, { recursive: true });
const RES = data('resumos.json').items;
const unitOf = g => g === 'Governo' ? 'GOV' : (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const posU = (v, u) => u === 'AD' ? v.pos.PSD : v.pos[u];
const DEF = readJson(path.join(SITE, 'web/public/programas/defendem.json')).entries;

// votes with a gist
const V = loadLegislature('XVII').map(i => ({ i, v: i.votes.find(v => /generalidade|Deliberação|^Votação global|^Votação final$/.test(v.phase) && Object.keys(v.pos).length >= 8) }))
  .filter(x => x.v && /Projeto de (Lei|Resolução)|Proposta de Lei/.test(x.i.type));
const vtext = x => [x.i.title, RES[x.i.id]?.plainTitle, ...(RES[x.i.id]?.sentences || []).map(s => s.text)].filter(Boolean).join(' ');
for (const U of ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN']) {
  const prog = DEF.filter(e => e.p === U && e.q && e.q.length > 40);
  const docs = [...prog.map(e => tokens(e.q)), ...V.map(x => tokens(vtext(x)))];
  const W = tfidf(docs), P = W.slice(0, prog.length), Q = W.slice(prog.length);
  const cand = [];
  prog.forEach((e, a) => { const top = Q.map((q, b) => [b, cos(P[a], q)]).filter(x => x[1] >= 0.22).sort((x, y) => y[1] - x[1]).slice(0, 2); for (const [b, s] of top) cand.push({ a, b, s }); });
  cand.sort((x, y) => y.s - x.s);
  const perVote = {}, perProg = {}, pick = [];
  for (const c of cand) { if ((perVote[c.b] || 0) >= 2 || (perProg[c.a] || 0) >= 1) continue; const x = V[c.b], me = posU(x.v, U); if (!me) continue;
    perVote[c.b] = (perVote[c.b] || 0) + 1; perProg[c.a] = 1;
    pick.push({ score: Math.round(c.s * 100), promise: { id: prog[c.a].i, page: prog[c.a].g, text: prog[c.a].q },
      vote: { id: x.v.id, ini: x.i.id, title: x.i.title, plain: RES[x.i.id]?.plainTitle || null, gist: (RES[x.i.id]?.sentences || []).map(s => s.text).join(' ').slice(0, 500), authors: [...new Set(x.i.authors.map(unitOf))], date: x.v.date, result: x.v.result, me } });
    if (pick.length >= 160) break; }
  fs.writeFileSync(path.join(IN, `promessas-${U}.json`), JSON.stringify(pick, null, 1));
  console.log('promessas', U, prog.length, 'sentences →', pick.length, 'pairs');
}

const T = readJson(path.join(WORK, 'tempo.json'));
const vir = T.uturns.filter(u => u.hard && !(u.now.authors.includes('Governo') && u.before.authors.includes('Governo')))
  .map(u => ({ group: u.group, from: u.from, to: u.to, roleChanged: u.roleChanged, sim: u.sim, before: { leg: u.before.leg, id: u.before.id, title: u.before.title, authors: u.before.authors, date: u.before.date, result: u.before.result }, now: { leg: 'XVII', id: u.now.id, title: u.now.official, plain: u.now.title, gist: (RES[u.now.id]?.sentences || []).map(s => s.text).join(' ').slice(0, 400), authors: u.now.authors, date: u.now.date, result: u.now.result } }));
fs.writeFileSync(path.join(IN, 'viragens.json'), JSON.stringify(vir, null, 1));
console.log('viragens', vir.length);
const A = readJson(path.join(WORK, 'autor-candidatos.json'));
fs.writeFileSync(path.join(IN, 'autor.json'), JSON.stringify(A.map((p, k) => ({ k, ...p })), null, 1));
console.log('autor', A.length);
