/*
 * #4 «O que procuram e quem trazem»: written questions to the government and public bodies (Requerimentos XVII): how many per
 * deputy, to whom, which words each party uses far more than the others (weighted log-odds), whether and how fast they are answered.
 * And the organisations that send written contributions, and the people heard, on each party's bills (influencia.json).
 */
import fs from 'node:fs';
import { RAW, UNITS, SEATS, readJson, data, write, pct, days, tokens, norm } from './lib.mjs';

const unitOf = g => (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const R = (j => Array.isArray(j) ? j : Object.values(j)[0])(readJson(RAW.REQ));
const asOf = R.map(r => r.DataEnvio).filter(Boolean).sort().at(-1);

// ---------- questions ----------
const Q = R.map(r => {
  const units = [...new Set((r.Autores || []).map(a => unitOf(a.GP)).filter(Boolean))];
  const to = (r.Destinatarios || []).map(d => ({ who: (d.nomeEntidade || '').trim(), sent: d.dataEnvio, answers: (d.respostas || []).map(x => x.dataResposta).filter(Boolean).sort() }));
  return { id: String(r.Id), type: r.ReqTipo || r.Tipo, date: r.DataEnvio, subject: (r.Assunto || '').trim(), units, authors: (r.Autores || []).map(a => a.nome), to };
}).filter(q => q.units.length);

const isGov = w => /Minist|Primeiro-Ministro|Secret[áa]rio de Estado|Governo/i.test(w);
const out = { asOf, questions: { n: Q.length, units: {} } };
for (const u of UNITS) {
  const mine = Q.filter(q => q.units.includes(u));
  const legs = mine.flatMap(q => q.to.map(t => ({ ...t, q })));
  const gov = legs.filter(l => isGov(l.who));
  const old = gov.filter(l => days(l.sent || l.q.date, asOf) > 60); // older than 60 days: should have an answer (the legal deadline is 30)
  const answered = old.filter(l => l.answers.length);
  const delay = answered.map(l => days(l.sent || l.q.date, l.answers[0])).sort((a, b) => a - b);
  const toCount = {}; for (const l of legs) toCount[l.who] = (toCount[l.who] || 0) + 1;
  out.questions.units[u] = { n: mine.length, perSeat: Math.round(10 * mine.length / SEATS[u]) / 10, toGov: gov.length,
    govAnsweredShare: pct(answered.length, old.length), govOld: old.length, medianDays: delay.length ? delay[delay.length >> 1] : null,
    topTo: Object.entries(toCount).sort((a, b) => b[1] - a[1]).slice(0, 8),
    unanswered: old.filter(l => !l.answers.length).slice(0, 15).map(l => ({ id: l.q.id, date: l.q.date, to: l.who, subject: l.q.subject.slice(0, 160) })) };
}

// distinctive words (weighted log-odds with an informative prior, Monroe et al. 2008)
function distinctive(docsByUnit, k = 25) {
  const cnt = {}, tot = {}, all = {}; let N = 0;
  for (const [u, docs] of Object.entries(docsByUnit)) { cnt[u] = {}; tot[u] = 0; for (const d of docs) for (const w of tokens(d)) { cnt[u][w] = (cnt[u][w] || 0) + 1; tot[u]++; all[w] = (all[w] || 0) + 1; N++; } }
  const a0 = 500, res = {};
  for (const u in cnt) {
    const rest = N - tot[u], sc = [];
    for (const [w, y] of Object.entries(cnt[u])) { if (y < 4) continue; const aw = a0 * all[w] / N, yo = all[w] - y;
      const d = Math.log((y + aw) / (tot[u] + a0 - y - aw)) - Math.log((yo + aw) / (rest + a0 - yo - aw));
      const sd = Math.sqrt(1 / (y + aw) + 1 / (yo + aw)); sc.push([w, Math.round(100 * d / sd) / 100, y]); }
    res[u] = sc.sort((a, b) => b[1] - a[1]).slice(0, k);
  }
  return res;
}
out.questions.words = distinctive(Object.fromEntries(UNITS.map(u => [u, Q.filter(q => q.units.includes(u)).map(q => q.subject)])));

// ---------- who comes in: contributions and hearings on each party's bills ----------
const INF = data('influencia.json');
const act = data('activity.json').initiatives;
const iniUnits = id => { const i = act[id]; if (!i) return []; const g = i.authors?.groups?.length ? i.authors.groups : (i.authors?.other === 'Governo' ? ['GOV'] : []); return [...new Set(g.map(unitOf))]; };
const orgName = t => t.replace(/^Contributo( escrito)?( espontâneo)?\s*[-–:]?\s*(d[aeo]s?\s+)?/i, '').replace(/\s*[-–]\s*$/, '').replace(/ remetido pelo CES$/i, '').trim();
const contrib = {}, heard = {};
for (const [id, o] of Object.entries(INF.outcome)) for (const u of iniUnits(id)) for (const c of o.contributions || []) (contrib[u] ??= []).push(orgName(c.title));
const aud = new Map(INF.audicoes.concat(INF.audiencias).map(a => [a.id, a]));
for (const [id, l] of Object.entries(INF.unmatched || {})) for (const u of iniUnits(id)) for (const x of l) { const a = aud.get(x.id); if (a) for (const w of a.who) (heard[u] ??= []).push(w); }
const top = (l, k = 12) => { const m = {}; for (const x of l || []) m[x] = (m[x] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, k); };
// distinctive orgs: share of an org's contributions that land on this unit's bills, vs the unit's share of all contributions
const allC = Object.values(contrib).flat(), orgTotal = {}; for (const x of allC) orgTotal[x] = (orgTotal[x] || 0) + 1;
out.room = Object.fromEntries([...UNITS, 'GOV'].map(u => {
  const l = contrib[u] || [], share = l.length / (allC.length || 1), m = {}; for (const x of l) m[x] = (m[x] || 0) + 1;
  const special = Object.entries(m).filter(([o, n]) => n >= 2 && orgTotal[o] >= 2).map(([o, n]) => [o, n, orgTotal[o], Math.round(100 * (n / orgTotal[o]) / share) / 100]).sort((a, b) => b[3] - a[3] || b[1] - a[1]).slice(0, 10);
  return [u, { contributions: l.length, topOrgs: top(l), specialOrgs: special, heard: top(heard[u], 10) }];
}));
write('sala.json', out);

console.log('as of', asOf, '· questions', Q.length);
for (const u of UNITS) { const x = out.questions.units[u]; console.log(u.padEnd(4), `${x.n} (${x.perSeat}/seat) · gov answered ${x.govAnsweredShare}% of ${x.govOld} (median ${x.medianDays} d) · to: ${x.topTo.slice(0, 3).map(e => e[0].slice(0, 40) + ' ' + e[1]).join('; ')}`); }
for (const u of UNITS) console.log(u.padEnd(4), out.questions.words[u].slice(0, 14).map(w => w[0]).join(' '));
for (const u of [...UNITS, 'GOV']) console.log('room', u, out.room[u].contributions, '·', out.room[u].specialOrgs.slice(0, 5).map(o => `${o[0].slice(0, 45)} ${o[1]}/${o[2]}`).join(' | '));
