/*
 * The report for tools/sim/percurso-sim.mjs: node tools/sim/percurso-report.mjs <runs.json>
 * Per variant and reader type: for clones of a party, how often the result names that party (alone, or in an honest tie) and
 * who gets the result when it does not; for readers with no party in mind, who gets the results; how many of each party's own
 * laws the journey deals; and, against `base`, the paired change (the same reader on the same seed).
 */
import fs from 'node:fs';

const UNITS = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const runs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const pct = x => `${Math.round(100 * x)}%`;
const ci = (p, n) => `±${Math.round(196 * Math.sqrt(p * (1 - p) / n))}`;
const errors = runs.filter(r => r.error), bad = runs.filter(r => r.mismatch?.length);
// Off-tag laws per act (owner 21-12-2026: every law dealt carries one of the reader's tags: official theme or «A tua vida»).
{ const by = { bills: 0, cards: 0, lines: 0, final: 0 }; for (const r of runs) for (const k in by) by[k] += r.offBy?.[k] ?? 0; console.log('off-tag laws: ' + Object.entries(by).map(([k, v]) => `${k} ${v}`).join(' · ')); }
console.log(`runs ${runs.length} · errors ${errors.length} · ledger mismatches ${bad.length}`);
for (const e of errors.slice(0, 3)) console.log(`${e.v} ${e.reader} ${e.seed}\n${e.error}`);
const ok = runs.filter(r => !r.error);
const variants = [...new Set(ok.map(r => r.v))];
const X = r => r.reader.split(':')[1];
const type = r => r.reader.startsWith('clone') ? r.reader.replace(/:[^:]+:/, ':X:') : r.reader;
const alone = r => (r.verdict.kind === 'agree' || r.verdict.kind === 'differ') && r.verdict.code === X(r);
const inRes = r => r.who.who.includes(X(r));
const share = xs => { const s = Object.fromEntries(UNITS.map(u => [u, 0])); for (const r of xs) for (const w of r.who.who) s[w] += 1 / r.who.who.length / xs.length; return s; };
const row = s => Object.entries(s).filter(([, v]) => v >= 0.005).sort((a, b) => b[1] - a[1]).map(([u, v]) => `${u} ${pct(v)}`).join(' ');

for (const v of variants) {
  const R = ok.filter(r => r.v === v);
  console.log(`\n=== ${v} ===`);
  const types = [...new Set(R.map(type))].sort();
  for (const t of types.filter(t => t.startsWith('clone'))) {
    const xs = R.filter(r => type(r) === t), a = xs.filter(alone).length / xs.length, b = xs.filter(inRes).length / xs.length;
    const miss = xs.filter(r => !inRes(r));
    console.log(`  ${t.padEnd(16)} in result ${pct(b).padStart(4)} ${ci(b, xs.length)}  alone ${pct(a).padStart(4)}  | missed → ${row(Object.fromEntries(Object.entries(miss.length ? share(miss) : {}).map(([u, f]) => [u, f * miss.length / xs.length])))}`);
    console.log(`  ${''.padEnd(16)} by party: ${UNITS.map(u => { const ys = xs.filter(r => X(r) === u); return ys.length ? `${u} ${pct(ys.filter(inRes).length / ys.length)}` : ''; }).join(' ')}`);
  }
  for (const t of types.filter(t => t.startsWith('mood'))) {
    const xs = R.filter(r => type(r) === t), s = share(xs.filter(r => r.who.who.length)), top = Math.max(...Object.values(s));
    console.log(`  ${t.padEnd(16)} ${UNITS.map(u => `${u} ${pct(s[u])}`).join(' ')} | top ${pct(top)} ties ${pct(xs.filter(r => r.who.tie).length / xs.length)} (n ${xs.length})`);
  }
  const acts = ['bills', 'cards', 'lines', 'final'], all9 = R.filter(r => (r.parties?.length ?? 9) === 9);
  if (all9.length) {
    console.log('  own laws dealt per run, all 9 playing (bills·cards·lines·debate): ' + UNITS.map(u => `${u} ${acts.map(a => (all9.reduce((t, r) => t + r.dealt[a].filter(au => au.includes(u)).length, 0) / all9.length).toFixed(1)).join('·')}`).join('  '));
    const yes = Object.fromEntries(UNITS.map(u => [u, [0, 0]]));
    for (const r of all9) for (const a of ['bills', 'cards']) r.yes[a].forEach((pos, k) => { for (const u of UNITS) { const own = r.dealt[a][k].includes(u); if (own || pos[u]) { yes[u][1]++; if (own || pos[u] === 'F') yes[u][0]++; } } });
    console.log('  voted for or wrote it, of the bills and cards dealt: ' + UNITS.map(u => `${u} ${pct(yes[u][0] / yes[u][1])}`).join(' '));
  }
}

if (variants.includes('base') && variants.length > 1) {
  console.log('\n=== Paired against base: clones that now find their party / now lose it (same reader, same seed) ===');
  const key = r => `${r.reader}#${r.seed}`, base = new Map(ok.filter(r => r.v === 'base').map(r => [key(r), r]));
  for (const v of variants.filter(x => x !== 'base')) {
    let gain = 0, loss = 0, n = 0;
    for (const r of ok.filter(x => x.v === v && x.reader.startsWith('clone'))) { const b = base.get(key(r)); if (!b) continue; n++; if (!inRes(b) && inRes(r)) gain++; if (inRes(b) && !inRes(r)) loss++; }
    // Sign test on the discordant pairs: how likely is a split at least this uneven if the change did nothing.
    const m = gain + loss, k = Math.min(gain, loss); let p = 0; for (let i = 0; i <= k; i++) { let c = 1; for (let j = 0; j < i; j++) c = c * (m - j) / (j + 1); p += c / 2 ** m; }
    console.log(`  ${v.padEnd(14)} +${gain} / −${loss} of ${n}  net ${pct((gain - loss) / n)}  (p ${Math.min(1, 2 * p).toFixed(3)})`);
  }
}
