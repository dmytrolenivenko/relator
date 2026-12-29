/*
 * Budget in euros, step 3: totals of the AI reading (ai-out/oe-<k>.json, brief prompt-oe.md) per proposer, kind and topic.
 * Only amounts the AI found stated in the amendment's text count (basis declarado or deduzido); per-person values, thresholds
 * and unclear cases count as amendments but add no euros. A joint amendment counts in full for each co-proposer (marked).
 * Output: .work/cofre/oe.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, UNIT, readJson, write } from './lib.mjs';

const R = new Map(readJson(path.join(WORK, 'oe-euros.json')).rows.map(r => [r.key, r]));
const KINDS = ['despesa', 'menos_receita', 'mais_receita', 'poupanca', 'sem_custo', 'incerto'];
const items = []; let packs = 0;
for (const f of fs.readdirSync(path.join(WORK, 'ai-out')).filter(f => /^oe-\d+\.json$/.test(f))) { packs++;
  for (const o of readJson(path.join(WORK, 'ai-out', f))) { const r = R.get(o.key); if (!r) continue;
    const eur = o.basis !== 'nenhum' && typeof o.eur === 'number' && o.eur > 0 ? o.eur : 0;
    items.push({ key: o.key, y: r.y, nr: r.nr, by: [...new Set(r.by.map(g => UNIT[g] || g))], joint: r.by.length > 1, state: r.state, ok: /^Aprovad/i.test(r.state || ''), theme: r.themes[0] || '—', kind: o.kind, eur, what: o.what, pos: r.pos }); } }
// the same money proposed in several amendments (article and map versions, repeats) counts once per budget, party set and kind
const seen = new Map(); for (const i of [...items].sort((a, b) => b.ok - a.ok)) if (i.eur) { const k = i.y + '|' + i.by.join('+') + '|' + i.kind + '|' + Math.round(i.eur); if (seen.has(k)) { i.dupOf = seen.get(k); i.eur = 0; } else seen.set(k, i.key); }
const moved = items.filter(i => i.kind === 'despesa' && i.eur && /provisional|cap[íi]tulo 60|das Finan[çc]as|transf/i.test(i.what));
const units = [...new Set(items.flatMap(i => i.by))].filter(u => !/^deputados:/.test(u));
const zero = () => Object.fromEntries(KINDS.map(k => [k, { n: 0, eur: 0, okN: 0, okEur: 0 }]));
const by = Object.fromEntries(units.map(u => [u, { 2026: zero(), 2027: zero(), all: zero() }]));
for (const i of items) for (const u of i.by.filter(u => by[u])) for (const p of [String(i.y), 'all']) { const c = by[u][p][i.kind]; c.n++; c.eur += i.eur; if (i.ok) { c.okN++; c.okEur += i.eur; } }
const themes = {}; for (const i of items) if (i.eur) { const t = themes[i.theme] ||= {}; for (const u of i.by) { const c = t[u] ||= { despesa: 0, menos_receita: 0, mais_receita: 0, poupanca: 0 }; if (i.kind in c) c[i.kind] += i.eur; } }
const top = items.filter(i => i.eur).sort((a, b) => b.eur - a.eur).slice(0, 40);
const allDesp = items.filter(i => i.kind === 'despesa').reduce((t, i) => t + i.eur, 0);
write('oe.json', { packs, dups: items.filter(i => i.dupOf).length, movedShare: allDesp ? Math.round(1000 * moved.reduce((t, i) => t + i.eur, 0) / allDesp) / 10 : null, n: items.length, withEur: items.filter(i => i.eur).length, by, themes, top });
console.log('oe: dups', items.filter(i => i.dupOf).length, '· moved share of despesa', moved.length, '·', 'packs', packs, '· read', items.length, '· with stated €', items.filter(i => i.eur).length);
const M = v => (v / 1e6).toFixed(0).padStart(7) + ' M€';
for (const u of units.sort()) { const a = by[u].all; console.log(' ', u.padEnd(7), 'despesa', a.despesa.n, M(a.despesa.eur), '(aprov.', M(a.despesa.okEur) + ')', '· menos receita', a.menos_receita.n, M(a.menos_receita.eur), '· mais receita', a.mais_receita.n, M(a.mais_receita.eur)); }
