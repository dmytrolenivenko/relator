/*
 * #1 «Mesma ideia, outro autor» (XVII). Candidate pairs of initiatives by different authors that look like the same idea (title +
 * plain title + summary, TF-IDF cosine), each with its own vote. Two signals:
 *  - own vs rival: a party votes for its own version and against/abstains on the rival's;
 *  - author bias: a third party votes differently on two versions of the same idea depending on who wrote them.
 * These are CANDIDATES. «Same idea» is confirmed by an AI check (verifica-pares) that reads both summaries; only confirmed pairs count.
 */
import { loadLegislature, SUBSTANTIVE, tokens, tfidf, cos, data, write } from './lib.mjs';

const RES = data('resumos.json').items;
const unitOf = g => g === 'Governo' ? 'GOV' : (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const posU = (v, u) => u === 'AD' ? v.pos.PSD : v.pos[u];
const UN = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const I = loadLegislature('XVII').map(i => ({ ...i, v: i.votes.find(v => /generalidade|Deliberação|^Votação global|^Votação final$/.test(v.phase) && Object.keys(v.pos).length >= 8) }))
  .filter(i => i.v && /Projeto de (Lei|Resolução)|Proposta de Lei/.test(i.type));
const text = i => [i.title, RES[i.id]?.plainTitle, ...(RES[i.id]?.sentences || []).map(s => s.text)].filter(Boolean).join(' ');
const vec = tfidf(I.map(i => tokens(text(i))));
const pairs = [];
for (let a = 0; a < I.length; a++) for (let b = a + 1; b < I.length; b++) {
  const A = I[a], B = I[b]; const ua = new Set(A.authors.map(unitOf)), ub = new Set(B.authors.map(unitOf));
  if ([...ua].some(x => ub.has(x))) continue; // shares an author
  const s = cos(vec[a], vec[b]); if (s < 0.5) continue;
  const sameDay = A.v.date === B.v.date;
  const side = x => ({ id: x.id, vote: x.v.id, type: x.type, title: x.title, plain: RES[x.id]?.plainTitle || null, gist: (RES[x.id]?.sentences || []).map(s => s.text).join(' ').slice(0, 600), authors: [...new Set(x.authors.map(unitOf))], date: x.v.date, result: x.v.result,
    pos: Object.fromEntries(UN.map(u => [u, posU(x.v, u)]).filter(e => e[1])) });
  const p = { sim: Math.round(s * 100), sameDay, a: side(A), b: side(B) };
  p.ownVsRival = UN.filter(u => (p.a.authors.includes(u) && p.a.pos[u] === 'F' && p.b.pos[u] && p.b.pos[u] !== 'F') || (p.b.authors.includes(u) && p.b.pos[u] === 'F' && p.a.pos[u] && p.a.pos[u] !== 'F'));
  p.authorBias = UN.filter(u => !p.a.authors.includes(u) && !p.b.authors.includes(u) && p.a.pos[u] && p.b.pos[u] && ((p.a.pos[u] === 'F') !== (p.b.pos[u] === 'F')));
  if (p.ownVsRival.length || p.authorBias.length) pairs.push(p);
}
pairs.sort((x, y) => y.sim - x.sim);
write('autor-candidatos.json', pairs);
console.log('candidate pairs', pairs.length, '· same day', pairs.filter(p => p.sameDay).length, '· own-vs-rival', pairs.filter(p => p.ownVsRival.length).length);
const c = {}; for (const p of pairs) for (const u of p.ownVsRival) c[u] = (c[u] || 0) + 1; console.log('own vs rival by unit', JSON.stringify(c));
const d = {}; for (const p of pairs) for (const u of p.authorBias) d[u] = (d[u] || 0) + 1; console.log('author bias by unit', JSON.stringify(d));
for (const p of pairs.slice(0, 10)) console.log(p.sim, p.sameDay ? 'D' : ' ', `[${p.a.authors}] «${(p.a.plain || p.a.title).slice(0, 60)}» vs [${p.b.authors}] «${(p.b.plain || p.b.title).slice(0, 60)}» own:${p.ownVsRival} bias:${p.authorBias}`);
