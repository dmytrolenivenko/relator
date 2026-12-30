/*
 * Cofre: who writes to Parliament about a bill, and does the vote go their way? Input: the AI reading of every contribution and
 * official opinion on an XVII initiative (.work/cofre/ai-out/lobby-<k>.json, brief tools/cofre/prompt-lobby.md) joined with the
 * initiative's decisive vote (final global vote, else the vote in general). Only clear stances count (a_favor, contra); unanimous
 * votes are left out of the party agreement shares (everyone agreed). Private persons are never named. Senders are matched to the
 * EU Transparency Register (../web/public/data/registo-ue.json) by exact normalised name or acronym only.
 * Output: .work/cofre/lobby.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, DATA, UNITS, data, loadLegislature, readJson, norm, pct, write } from './lib.mjs';

const TYPES = ['empresa', 'sindicato', 'ordem', 'ong', 'autarquia', 'publico', 'academico', 'pessoa', 'outro'];
const STANCES = ['a_favor', 'alteracoes', 'contra', 'neutro'];
const INI = new Map(loadLegislature('XVII').map(i => [i.id, i]));
const decisive = i => [...i.votes].reverse().find(v => /final global/i.test(v.phase)) || [...i.votes].reverse().find(v => /generalidade/i.test(v.phase)) || null;
const posOf = (v, u) => v.unanimous ? 'F' : u === 'AD' ? v.pos.PSD : v.pos[u];

const docs = []; let packs = 0;
for (let k = 1; k <= 6; k++) {
  const fo = path.join(WORK, 'ai-out', `lobby-${k}.json`); if (!fs.existsSync(fo)) continue; packs++;
  const I = readJson(path.join(WORK, 'ai-in', `lobby-${k}.json`)), O = new Map(readJson(fo).map(o => [o.n, o]));
  for (const x of I) { const o = O.get(x.n); if (!o) continue; const i = INI.get(String(x.ini.id)); const v = i && decisive(i);
    docs.push({ n: x.n, kind: x.kind, spont: x.spontaneous, who: o.type === 'pessoa' || x.who === 'pessoa singular?' ? null : x.who,
      type: o.type, stance: o.stance, ask: o.ask, ini: x.ini.id, title: x.ini.plain || x.ini.title, by: x.ini.authors,
      vote: v ? { id: v.id, date: v.date, phase: v.phase, result: v.result, u: v.unanimous, pos: Object.fromEntries(UNITS.map(u => [u, posOf(v, u) || null])) } : null }); }
}
const passed = r => /^aprovad/i.test(r || '');
// counts
const byType = Object.fromEntries(TYPES.map(t => [t, Object.fromEntries(STANCES.map(s => [s, docs.filter(d => d.type === t && d.stance === s).length]))]));
// one stance per sender type and bill (majority of its clear documents; ties dropped), so a letter campaign counts once
const clear = docs.filter(d => d.vote && (d.stance === 'a_favor' || d.stance === 'contra'));
const tb = new Map(); for (const d of clear) { const k = d.type + '|' + d.ini; const x = tb.get(k) || { type: d.type, ini: d.ini, title: d.title, vote: d.vote, f: 0, c: 0 }; x[d.stance === 'a_favor' ? 'f' : 'c']++; tb.set(k, x); }
const TB = [...tb.values()].filter(x => x.f !== x.c).map(x => ({ ...x, stance: x.f > x.c ? 'a_favor' : 'contra' }));
// per type × party: on non-unanimous decisive votes, how often the party voted the type's way (unit = bill)
const agree = {};
for (const t of TYPES) { agree[t] = {}; const D = TB.filter(d => d.type === t && !d.vote.u);
  for (const u of UNITS) { let w = 0, a = 0, n = 0; for (const d of D) { const p = d.vote.pos[u]; if (!p) continue; n++;
      if ((d.stance === 'a_favor' && p === 'F') || (d.stance === 'contra' && p === 'C')) w++; else if ((d.stance === 'a_favor' && p === 'C') || (d.stance === 'contra' && p === 'F')) a++; }
    agree[t][u] = { n, with: w, against: a, abst: n - w - a, share: pct(w, n) }; } }
// outcome per bill: passed when the type was for it vs against it (bills with opinions mostly pass anyway: that is the baseline)
const outcome = Object.fromEntries(TYPES.map(t => { const D = TB.filter(d => d.type === t);
  const f = D.filter(d => d.stance === 'a_favor'), c = D.filter(d => d.stance === 'contra');
  return [t, { favor: { n: f.length, passed: f.filter(d => passed(d.vote.result)).length }, contra: { n: c.length, passed: c.filter(d => passed(d.vote.result)).length } }]; }));
const voted = new Map(); for (const d of docs) if (d.vote) voted.set(d.ini, d.vote); const base = { n: voted.size, passed: [...voted.values()].filter(v => passed(v.result)).length };
const topBills = [...new Map(clear.map(d => [d.ini, d.title]))].map(([ini, title]) => ({ ini, title, docs: clear.filter(d => d.ini === ini).length })).sort((a, b) => b.docs - a.docs).slice(0, 5);
// EU Transparency Register: exact match on normalised full name or acronym
const EU = data('registo-ue.json').rows; // this run's copy in a data run (lib.mjs dataPath)
const key = s => norm(s).replace(/\s+/g, ' ').trim();
const euBy = new Map(); for (const r of EU) for (const s of [r.name?.replace(/^\*/, ''), r.acronym]) if (s && key(s).length >= 3) euBy.set(key(s), r);
const acr = w => (w.match(/\(([^)]+)\)/) || w.match(/\b([A-Z]{3,})\b/) || [])[1];
const euMatch = new Map();
for (const d of docs) if (d.who) { const r = euBy.get(key(d.who)) || (acr(d.who) && euBy.get(key(acr(d.who)))); if (!r) continue;
  const m = euMatch.get(r.id) || { id: r.id, name: r.name.replace(/^\*/, ''), category: r.category, represents: r.represents, people: r.people, fte: r.fte, costs: r.costs, budget: r.budget, docs: [] };
  m.docs.push({ n: d.n, stance: d.stance, ini: d.ini, title: d.title, result: d.vote?.result || null }); euMatch.set(r.id, m); }
const out = { base, topBills, typeBills: TB.length, packs, docs: docs.length, withVote: docs.filter(d => d.vote).length, inis: new Set(docs.map(d => d.ini)).size, clear: clear.length,
  byType, agree, outcome, eu: [...euMatch.values()].sort((a, b) => b.docs.length - a.docs.length), list: docs };
write('lobby.json', out);
console.log('lobby: packs', packs, '· docs', out.docs, '· with vote', out.withVote, '· initiatives', out.inis, '· clear docs', out.clear, '· type×bill', TB.length, '· base passed', base.passed + '/' + base.n, '· EU matches', out.eu.length);
for (const t of TYPES) { const b = byType[t], s = STANCES.reduce((a, k) => a + b[k], 0); if (s) console.log(' ', t.padEnd(10), s, JSON.stringify(b), 'contra→aprovado', outcome[t].contra.passed + '/' + outcome[t].contra.n); }
