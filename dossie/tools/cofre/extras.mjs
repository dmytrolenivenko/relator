/*
 * Extras: (a) who supports whose bills (voter × author yes-rate, XVII); (b) bills passed against AD, and the coalitions that passed
 * them; (c) budget amendments 2026 + 2027: whose pass, and whose votes they needed.
 */
import path from 'node:path';
import { readJson, data, write, pct, WORK, UNITS, GROUP_SEATS } from './lib.mjs';

const P = readJson(path.join(WORK, 'pivo.json'));
const AUTH = ['GOV', ...UNITS];
// (a)
const M = {};
for (const r of P.rows) for (const a of r.authors) for (const u of UNITS) { if (r.authors.includes(u) || !r.pos[u]) continue;
  const c = ((M[u] ??= {})[a] ??= { n: 0, F: 0, A: 0, C: 0 }); c.n++; c[r.pos[u]]++; }
for (const u in M) for (const a in M[u]) M[u][a].yes = pct(M[u][a].F, M[u][a].n);
// (b)
const ag = P.passedAgainstGov, coal = {}, byAuthor = {};
for (const r of ag) { const k = UNITS.filter(u => r.pos[u] === 'F').join('+'); coal[k] = (coal[k] || 0) + 1; for (const a of r.authors) byAuthor[a] = (byAuthor[a] || 0) + 1; }
const chPs = ag.filter(r => r.pos.CH === 'F' && r.pos.PS === 'F');
// (c) budget
const unitOf = g => (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const S = GROUP_SEATS.XVII, posU = (pos, u) => u === 'AD' ? pos.PSD : pos[u];
const B = {};
for (const y of [2026, 2027]) {
  const b = data('orcamento-alteracoes.json').budgets.find(x => x.year === y);
  for (const a of [...b.approved.value, ...data(`orcamento-alteracoes/${y}.json`).others.value]) {
    const prop = unitOf((a.proposer || '').replace('deputados:', '').split(',')[0].trim());
    const v = (a.votes || []).at(-1); if (!v?.positions?.length) continue;
    const pos = Object.fromEntries(v.positions.map(p => [p.code, p.vote]));
    const t = { F: 0, C: 0, A: 0 }; for (const [g, n] of Object.entries(S)) if (pos[g] && t[pos[g]] !== undefined) t[pos[g]] += n;
    const passed = /Aprovad/.test(v.result || a.state || '');
    const x = (B[prop] ??= { n: 0, passed: 0, adYes: 0, chYes: 0, psYes: 0, neededAD: 0, neededCH: 0, neededPS: 0, examples: [] });
    x.n++; if (passed) x.passed++;
    if (posU(pos, 'AD') === 'F') x.adYes++; if (pos.CH === 'F') x.chYes++; if (pos.PS === 'F') x.psYes++;
    if (passed) for (const [u, gs] of [['AD', ['PSD', 'CDS-PP']], ['CH', ['CH']], ['PS', ['PS']]]) { if (u === prop) continue;
      const seats = gs.reduce((s, g) => s + (pos[g] === 'F' ? S[g] : 0), 0); if (seats && t.F - seats <= t.C + seats) { x['needed' + u]++; if (x.examples.length < 8 && u !== 'AD') x.examples.push({ y, id: a.id, about: a.about, needed: u, pos }); } }
  }
}
for (const u in B) { const x = B[u]; x.passRate = pct(x.passed, x.n); x.adYesRate = pct(x.adYes, x.n); x.chYesRate = pct(x.chYes, x.n); x.psYesRate = pct(x.psYes, x.n); }
write('extras.json', { support: M, againstGov: { n: ag.length, coalitions: Object.entries(coal).sort((a, b) => b[1] - a[1]), byAuthor, chAndPs: chPs.length, chPsExamples: chPs.slice(0, 25) }, budget: B });

console.log('voter \\ author yes%:      ' + AUTH.map(a => a.padStart(5)).join(''));
for (const u of UNITS) console.log(u.padEnd(25) + AUTH.map(a => String(M[u]?.[a]?.yes ?? '–').padStart(5)).join(''));
console.log('passed against AD', ag.length, 'by author', JSON.stringify(byAuthor), '· with CH and PS both for', chPs.length);
console.log('coalitions', Object.entries(coal).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e.join(':')).join(' | '));
console.log('budget:', Object.entries(B).map(([u, x]) => `${u} ${x.passed}/${x.n} (${x.passRate}%) AD-yes ${x.adYesRate}% CH-yes ${x.chYesRate}% PS-yes ${x.psYesRate}% needed AD ${x.neededAD} CH ${x.neededCH} PS ${x.neededPS}`).join('\n'));
