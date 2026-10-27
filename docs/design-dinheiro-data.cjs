// Builds docs/design-dinheiro-data.js (window.D) from the site's real derived files, for the three Dinheiro design options.
// Run: node docs/design-dinheiro-data.cjs
const fs = require('fs');
const dir = __dirname + '/../web/public/derived/';
const t = JSON.parse(fs.readFileSync(dir + 'tutelas.json', 'utf8'));
const c = JSON.parse(fs.readFileSync(dir + 'categorias.json', 'utf8'));
const pct = (a, b) => (b > 0 ? +(100 * a / b).toFixed(1) : null);
const r1 = x => Math.round(x);

const gov = t.governments.find(g => g.region === 'republica');
const gy = gov.years.find(y => y.year === t.year);
const ministries = t.ministries.filter(m => m.region === 'republica').map(m => {
  const y = m.years.find(v => v.year === t.year);
  return y && y.contracts > 0 ? {
    name: m.name.replace(/^Ministério d[aeo]s? /, ''), full: m.name, euros: r1(y.euros), contracts: y.contracts,
    direct: pct(y.direct, y.contracts), single: m.single.procedures >= 10 ? pct(m.single.single, m.single.procedures) : null,
    rises: r1(m.rises.exceedsEuros), risesN: m.rises.exceeds,
    bodies: m.bodies.slice(0, 4).map(b => ({ n: b.name, e: r1(b.euros || 0), nif: b.nif })),
    divs: m.divisions.slice(0, 4).map(d => ({ n: d.name, e: r1(d.euros), cpv: d.division })),
    sup: m.suppliers.slice(0, 4).map(s => ({ n: s.name, e: r1(s.euros || 0), nif: s.nif }))
  } : null;
}).filter(Boolean).filter(m => !m.full.includes(' / ')).sort((a, b) => b.euros - a.euros);

const nat = c.total.find(y => y.year === c.year);
const markets = c.divisions.map(d => {
  const y = d.years.find(v => v.year === c.year);
  const p = d.years.find(v => v.year === c.year - 1);
  if (!y || !y.contracts) return null;
  return {
    cpv: d.division, name: d.name, euros: r1(y.euros), contracts: y.contracts, direct: y.contracts >= 30 ? pct(y.direct, y.contracts) : null,
    growth: p && p.euros > 0 && y.contracts >= 30 && p.contracts >= 30 ? +(100 * (y.euros / p.euros - 1)).toFixed(0) : null,
    top3: d.topShare === null ? null : +d.topShare.toFixed(0),
    rises: d.rises && y.euros > 0 ? +(100 * d.rises.exceedsEuros / y.euros).toFixed(1) : null, risesE: d.rises ? r1(d.rises.exceedsEuros) : 0,
    sup: d.topSuppliers.slice(0, 4).map(s => ({ n: s.name, e: r1(s.euros || 0), k: s.contracts })),
    buy: d.topBuyers.slice(0, 4).map(s => ({ n: s.name, e: r1(s.euros || 0), k: s.contracts })),
    big: d.biggest.slice(0, 3).map(b => ({ e: r1(b.euros), o: (b.object || '').slice(0, 110), b: b.buyer.name, h: (b.holders[0] || {}).name || '', p: b.procedure }))
  };
}).filter(Boolean).sort((a, b) => b.euros - a.euros);

const D = {
  year: c.year,
  nation: { euros: r1(nat.euros), contracts: nat.contracts, direct: pct(nat.direct, nat.contracts), directEuros: pct(nat.directEuros, nat.euros), rises: r1(c.totalRises ? c.totalRises.exceedsEuros : 0) },
  gov: { euros: r1(gov.euros), direct: pct(gov.direct, gov.contracts), single: pct(gov.single.single, gov.single.procedures), rises: r1(gov.rises.exceedsEuros), risesPct: pct(gov.rises.exceedsEuros, gov.euros) },
  ministries, markets
};
fs.writeFileSync(__dirname + '/design-dinheiro-data.js', 'window.D = ' + JSON.stringify(D) + ';\n');
console.log(ministries.length, 'ministries', markets.length, 'markets', fs.statSync(__dirname + '/design-dinheiro-data.js').size, 'bytes');
