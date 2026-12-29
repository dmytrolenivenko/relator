/*
 * #8 «Mudou com o tempo»
 * (a) Within XVII: how often pairs of parties vote alike, month by month, against the calendar (local elections 2025-10-12,
 *     presidential 2026-01-18 / 2026-02-08, budget votes).
 * (b) Across legislatures: the same idea voted in XV (PS governing with a majority, PSD in opposition), XVI and XVII (AD governing).
 *     Titles matched by text similarity; for every matched pair, each group's vote then and now. A U-turn = for ↔ against.
 * (c) Role effect: how each group votes on bills from others when it governs vs when it is in opposition.
 */
import { loadLegislature, SUBSTANTIVE, tokens, tfidf, cos, data, write, pct } from './lib.mjs';

const RES = data('resumos.json').items;
const L = { XV: loadLegislature('XV'), XVI: loadLegislature('XVI'), XVII: loadLegislature('XVII') };
const GOVERNS = { XV: ['PS'], XVI: ['PSD', 'CDS-PP'], XVII: ['PSD', 'CDS-PP'] };
const mainVote = i => i.votes.find(v => SUBSTANTIVE.test(v.phase) && Object.keys(v.pos).length >= 6 && !v.unanimous);

// (a) monthly agreement, XVII, split votes
const PAIRS = [['PSD', 'CH'], ['PSD', 'PS'], ['CH', 'PS'], ['PSD', 'IL'], ['CH', 'IL'], ['PS', 'L'], ['PS', 'PCP'], ['PS', 'BE'], ['JPP', 'PSD'], ['PAN', 'PS']];
const months = {};
for (const i of L.XVII) for (const v of i.votes) {
  if (!SUBSTANTIVE.test(v.phase) || v.unanimous || new Set(Object.values(v.pos)).size < 2) continue;
  const m = (v.date || '').slice(0, 7); if (!m) continue;
  const b = (months[m] ??= { n: 0 }); b.n++;
  for (const [a, c] of PAIRS) if (v.pos[a] && v.pos[c]) { const k = a + '-' + c; (b[k] ??= [0, 0]); b[k][1]++; if (v.pos[a] === v.pos[c]) b[k][0]++; }
}
const monthly = Object.entries(months).sort().map(([m, b]) => ({ m, n: b.n, ...Object.fromEntries(PAIRS.map(([a, c]) => { const x = b[a + '-' + c]; return [a + '-' + c, x && x[1] >= 8 ? pct(x[0], x[1]) : null]; })) }));

// (b) U-turns across legislatures
const cand = ['XV', 'XVI', 'XVII'].flatMap(leg => L[leg].map(i => ({ i, leg, v: mainVote(i) })).filter(x => x.v && /Projeto de (Lei|Resolução)|Proposta de Lei/.test(x.i.type)));
const vec = tfidf(cand.map(x => tokens(x.i.title)));
const uturns = [], matched = [];
const now = cand.map((x, k) => [x, k]).filter(([x]) => x.leg === 'XVII'), before = cand.map((x, k) => [x, k]).filter(([x]) => x.leg !== 'XVII');
for (const [x, k] of now) {
  let best = null; for (const [y, j] of before) { const s = cos(vec[k], vec[j]); if (s >= 0.7 && (!best || s > best.s)) best = { s, y }; }
  if (!best) continue;
  const y = best.y, pair = { sim: Math.round(best.s * 100), now: { leg: 'XVII', id: x.i.id, title: RES[x.i.id]?.plainTitle || x.i.title, official: x.i.title, authors: x.i.authors, date: x.v.date, result: x.v.result, pos: x.v.pos },
    before: { leg: y.leg, id: y.i.id, title: y.i.title, authors: y.i.authors, date: y.v.date, result: y.v.result, pos: y.v.pos } };
  matched.push(pair);
  for (const g of Object.keys(x.v.pos)) { const a = y.v.pos[g], b = x.v.pos[g]; if (a && b && a !== b) uturns.push({ group: g, from: a, to: b, hard: (a === 'F' && b === 'C') || (a === 'C' && b === 'F'), roleChanged: GOVERNS[y.leg].includes(g) !== GOVERNS.XVII.includes(g), ...pair }); }
}
const byGroup = {}; for (const u of uturns) { const b = (byGroup[u.group] ??= { any: 0, hard: 0, hardRoleChanged: 0, towardsYes: 0, towardsNo: 0 }); b.any++; if (u.hard) { b.hard++; if (u.roleChanged) b.hardRoleChanged++; if (u.to === 'F') b.towardsYes++; else b.towardsNo++; } }
const comparable = {}; for (const p of matched) for (const g of Object.keys(p.now.pos)) if (p.before.pos[g]) comparable[g] = (comparable[g] || 0) + 1;

// (c) role effect: yes-rate on others' bills, governing vs opposition
const role = {};
for (const leg of ['XV', 'XVI', 'XVII']) for (const i of L[leg]) { const v = mainVote(i); if (!v) continue;
  for (const [g, p] of Object.entries(v.pos)) { if (i.authors.includes(g) || (GOVERNS[leg].includes(g) && i.authors.includes('Governo'))) continue;
    const k = GOVERNS[leg].includes(g) ? 'governing' : 'opposition'; const r = ((role[g] ??= {})[leg] ??= { k, n: 0, F: 0, C: 0, A: 0 }); r.n++; r[p]++; } }
for (const g in role) for (const leg in role[g]) { const r = role[g][leg]; r.yes = pct(r.F, r.n); r.no = pct(r.C, r.n); }

write('tempo.json', { monthly, matched: matched.length, uturns, byGroup, comparable, role });
console.log('months:', monthly.map(m => `${m.m} n${m.n} PSD-CH ${m['PSD-CH']} PSD-PS ${m['PSD-PS']} CH-PS ${m['CH-PS']}`).join('\n'));
console.log('matched pairs', matched.length, '· u-turns by group', JSON.stringify(byGroup), '· comparable', JSON.stringify(comparable));
console.log('role (yes% on others\' bills):', Object.entries(role).map(([g, r]) => g + ' ' + Object.entries(r).map(([l, x]) => `${l}:${x.k[0]}${x.yes}%`).join(' ')).join(' | '));
for (const u of uturns.filter(u => u.hard && ['PS', 'PSD', 'CH'].includes(u.group)).slice(0, 16)) console.log(`${u.group} ${u.from}(${u.before.leg})→${u.to}: «${u.now.title.slice(0, 80)}» [${u.before.authors}→${u.now.authors}] sim ${u.sim}`);
