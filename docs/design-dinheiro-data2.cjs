// Builds docs/design-dinheiro-data2.js (window.A): contracts ending in the next 12 months, from the Agenda shards (real data).
const fs = require('fs');
const dir = __dirname + '/../web/public/derived/agenda/';
const idx = JSON.parse(fs.readFileSync(dir + 'index.json', 'utf8'));
const NOT = ['sem-local', 'portugal', 'distrito-nao-determinado', 'regiao-autonoma-dos-acores', 'regiao-autonoma-da-madeira'];
const names = {}; const pairs = new Map(); const months = {}; const dist = {}; const cat = {}; const cell = {}; const big = [];
const monthOf = d => d.slice(0, 7);
for (const d of idx.districts) {
  if (!fs.existsSync(dir + d.slug + '.json')) continue;
  const s = JSON.parse(fs.readFileSync(dir + d.slug + '.json', 'utf8'));
  for (const [k, v] of Object.entries(s.names)) names[k] = v[0];
  const dd = dist[d.slug] = dist[d.slug] || { label: d.label, n: 0, e: 0, kinds: [0, 0, 0, 0], direct: 0 };
  for (const r of s.rows) {
    if (r[10] !== null) continue;                       // renewed already: not an opening
    const [id, buyer, holders, euros, end, kind, , cpv8, , , , obj] = r;
    const share = euros / Math.max(1, holders.length);
    dd.n++; dd.e += euros; dd.kinds[kind]++;
    (months[monthOf(end)] = months[monthOf(end)] || { n: 0, e: 0, kinds: [0, 0, 0, 0], ek: [0, 0, 0, 0] }); const m = months[monthOf(end)]; m.n++; m.e += euros; m.kinds[kind]++; m.ek[kind] += euros;
    const c = cpv8.slice(0, 2); cat[c] = cat[c] || { e: 0, n: 0 }; cat[c].e += euros; cat[c].n++;
    const key = d.slug + '|' + c; cell[key] = cell[key] || { d: d.slug, c, e: 0, n: 0 }; cell[key].e += euros; cell[key].n++;
    for (const h of holders) { const pk = buyer + '>' + h; const p = pairs.get(pk) || { b: buyer, h, e: 0, n: 0, d: {}, k: [0, 0, 0, 0] }; p.e += share; p.n++; p.d[d.slug] = (p.d[d.slug] || 0) + share; p.k[kind]++; pairs.set(pk, p); }
    big.push({ e: euros, b: buyer, h: holders[0], end, kind, c, o: (obj || '').slice(0, 100), d: d.slug });
  }
}
const topPairs = [...pairs.values()].sort((a, b) => b.e - a.e).slice(0, 400).map(p => ({ b: p.b, h: p.h, e: Math.round(p.e), n: p.n, k: p.k, d: Object.entries(p.d).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) }));
const used = new Set(); topPairs.forEach(p => { used.add(p.b); used.add(p.h); });
const bigTop = big.sort((a, b) => b.e - a.e).slice(0, 60); bigTop.forEach(b => { used.add(b.b); used.add(b.h); });
const nm = {}; used.forEach(k => { if (names[k]) nm[k] = names[k]; });
const out = {
  from: idx.outlook.from, to: idx.outlook.to, kinds: idx.procedureKinds, cpv: idx.cpv.divisions, names: nm, pairs: topPairs,
  months: Object.fromEntries(Object.entries(months).sort()),
  dist: Object.entries(dist).filter(([k]) => !NOT.includes(k)).map(([k, v]) => ({ slug: k, ...v, e: Math.round(v.e) })).sort((a, b) => b.e - a.e),
  cat: Object.entries(cat).map(([k, v]) => ({ c: k, ...v, e: Math.round(v.e) })).sort((a, b) => b.e - a.e),
  cell: Object.values(cell).filter(x => !NOT.includes(x.d)).map(x => ({ ...x, e: Math.round(x.e) })),
  big: bigTop
};
fs.writeFileSync(__dirname + '/design-dinheiro-data2.js', 'window.A = ' + JSON.stringify(out) + ';\n');
console.log(topPairs.length, 'pairs', Object.keys(months).length, 'months', out.dist.length, 'districts', fs.statSync(__dirname + '/design-dinheiro-data2.js').size, 'bytes');
