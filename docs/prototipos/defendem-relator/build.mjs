// Data for the three «O que defendem» redesign prototypes (docs/prototipos/defendem-relator/).
// Real quotes, word for word, from web/public/programas/defendem.json; heat and bills from ../defendem-quentes/data.js.
// node docs/prototipos/defendem-relator/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const d = JSON.parse(readFileSync(new URL('web/public/programas/defendem.json', root), 'utf8'));
const old = (() => { const w = {}; new Function('window', readFileSync(new URL('docs/prototipos/defendem-quentes/data.js', root), 'utf8'))(w); return w.DATA; })();

const heat = Object.fromEntries(old.subjects.map(s => [s.key, s]));
const subjects = [...d.hot.map(h => ({ ...h, hot: true })), ...d.themes.map(t => ({ ...t, hot: false }))].map(s => ({
  key: s.key, label: s.label, hot: s.hot, recent: heat[s.key]?.recent ?? 0,
  topics: [...s.topics.map(t => ({ id: t.id, label: t.label })), ...(s.hot ? [] : [{ id: s.key + '.outros', label: 'Outras propostas' }])],
}));

// One quote → every topic id it belongs to (theme topics, the theme's «outros», hot topics).
const entries = d.entries.map(e => {
  const ids = [...(e.a ?? []), ...(e.h ?? [])];
  for (const t of e.t ?? []) if (!(e.a ?? []).some(a => a.startsWith(t + '.'))) ids.push(t + '.outros');
  return { i: e.i, p: e.p, q: e.q, g: e.g, k: ids };
});

const parties = d.parties.map(p => ({ code: p.code, name: p.name, short: p.short, url: p.url, n: p.n, color: old.parties.find(o => o.code === p.code)?.color ?? '#8B958E' }));
const out = { since: old.since, parties, subjects, entries, bills: old.bills };
writeFileSync(new URL('docs/prototipos/defendem-relator/data.js', root), 'window.DATA = ' + JSON.stringify(out) + ';\n');
console.log(`subjects ${subjects.length}, entries ${entries.length}, bills ${old.bills.length}`);
