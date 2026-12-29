/*
 * #2 «O voto que conta»: does a party vote differently when its vote decides the result?
 * For every substantive, non-unanimous XVII vote: seat totals per side (deputies voting apart counted), the computed result (checked
 * against the official one), and for each unit whether moving its whole bloc to another position would flip the result (pivotal).
 * Then: yes-rate when pivotal vs when not, by who wrote the bill; abstentions that let a bill pass; bills a unit could have passed or
 * killed; and who the government actually needed to pass its own bills.
 */
import { loadLegislature, UNITS, GROUP_SEATS, SUBSTANTIVE, tally, tagsOf, data, write, pct } from './lib.mjs';

const SEATS = GROUP_SEATS.XVII;
const GROUPS_OF = { AD: ['PSD', 'CDS-PP'] };
const groupsOf = u => GROUPS_OF[u] ?? [u];
const RES = data('resumos.json').items;
const nice = (i) => RES[i.id]?.plainTitle || i.title;
const unitsOfAuthors = a => [...new Set(a.map(g => g === 'Governo' ? 'GOV' : (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g))];

const I = loadLegislature('XVII');
const rows = []; let agree = 0, checked = 0;
for (const i of I) for (const v of i.votes) {
  if (!SUBSTANTIVE.test(v.phase) || v.unanimous || Object.keys(v.pos).length < 8) continue;
  if (!/Aprovad|Rejeitad/.test(v.result || '')) continue;
  const t = tally(v, SEATS), passed = t.F > t.C, official = /Aprovad/.test(v.result);
  checked++; if (passed === official) agree++; else continue; // keep only votes whose arithmetic matches the official result
  const authors = unitsOfAuthors(i.authors);
  const r = { id: v.id, ini: i.id, date: v.date, phase: v.phase, title: nice(i), tags: tagsOf(i.title), authors, passed, t, pos: {}, pivot: {} };
  for (const u of UNITS) {
    const gs = groupsOf(u), p = v.pos[gs[0]]; if (!p) continue;
    r.pos[u] = p;
    // the bloc that follows the main position (its own deputies voting apart stay where they are)
    const bloc = gs.reduce((s, g) => { const x = { ...v, pos: { [g]: v.pos[g] } }; const tt = tally(x, { [g]: SEATS[g] }); return s + tt[v.pos[g]]; }, 0);
    const flipsTo = ['F', 'C', 'A'].filter(q => q !== p).filter(q => { const tt = { ...t }; tt[p] -= bloc; tt[q] += bloc; return (tt.F > tt.C) !== passed; });
    r.pivot[u] = flipsTo; // empty = its vote could not change the result
  }
  rows.push(r);
}

const cls = (r, u) => r.authors.includes(u) ? 'own' : (r.authors.includes('GOV') || r.authors.includes('AD')) ? 'gov' : 'opp';
const S = () => ({ n: 0, F: 0, A: 0, C: 0 });
const out = { checked, agree, used: rows.length, units: {} };
for (const u of UNITS) {
  const U = { gov: { pivotal: S(), free: S() }, opp: { pivotal: S(), free: S() }, byTag: {}, saved: [], couldPass: [], couldKill: [], passedOnlyWith: [] };
  for (const r of rows) {
    const p = r.pos[u]; if (!p) continue;
    const c = cls(r, u); if (c === 'own') continue;
    const piv = r.pivot[u].length > 0, b = U[c][piv ? 'pivotal' : 'free']; b.n++; b[p]++;
    for (const tg of r.tags) { const x = (U.byTag[tg] ??= { pivotal: S(), free: S() })[piv ? 'pivotal' : 'free']; x.n++; x[p]++; }
    const item = { id: r.id, title: r.title, authors: r.authors, tags: r.tags, me: p, date: r.date, t: r.t };
    if (p === 'A' && r.passed && r.pivot[u].includes('C')) U.saved.push(item);                 // its abstention let it pass
    if (p !== 'F' && !r.passed && r.pivot[u].includes('F')) U.couldPass.push(item);           // a yes would have passed it
    if (p !== 'C' && r.passed && r.pivot[u].includes('C')) U.couldKill.push(item);            // a no would have killed it
    if (p === 'F' && r.passed && r.pivot[u].length) U.passedOnlyWith.push(item);              // passed only because it voted yes
  }
  const rate = s => ({ ...s, yes: pct(s.F, s.n), no: pct(s.C, s.n), abst: pct(s.A, s.n) });
  for (const c of ['gov', 'opp']) for (const k of ['pivotal', 'free']) U[c][k] = rate(U[c][k]);
  for (const tg in U.byTag) for (const k of ['pivotal', 'free']) U.byTag[tg][k] = rate(U.byTag[tg][k]);
  out.units[u] = U;
}

// Who did the government need? For approved government/AD bills, the units whose switch to "against" would have killed them.
const govPassed = rows.filter(r => r.passed && (r.authors.includes('GOV') || r.authors.includes('AD')));
out.govNeeded = { n: govPassed.length, by: {}, byTag: {}, alone: 0 };
for (const r of govPassed) {
  const need = UNITS.filter(u => u !== 'AD' && r.pivot[u]?.includes('C'));
  if (!need.length) out.govNeeded.alone++;
  for (const u of need) { out.govNeeded.by[u] = (out.govNeeded.by[u] || 0) + 1; for (const tg of r.tags) ((out.govNeeded.byTag[tg] ??= {})[u] = (out.govNeeded.byTag[tg][u] || 0) + 1); }
}
// The opposite: opposition bills that passed against AD, and who carried them.
const againstGov = rows.filter(r => r.passed && r.pos.AD === 'C' && !r.authors.includes('AD') && !r.authors.includes('GOV'));
out.passedAgainstGov = againstGov.map(r => ({ id: r.id, title: r.title, authors: r.authors, tags: r.tags, date: r.date, pos: r.pos }));
write('pivo.json', { ...out, rows: rows.map(r => ({ id: r.id, ini: r.ini, date: r.date, title: r.title, tags: r.tags, authors: r.authors, passed: r.passed, pos: r.pos, pivot: r.pivot })) });

console.log(`votes checked ${checked}, arithmetic = official in ${agree} (${pct(agree, checked)}%), used ${rows.length}`);
console.log('unit | gov bills: yes% pivotal vs free (n) | opp bills: yes% pivotal vs free (n) | saved by abstention | could pass | could kill');
for (const u of UNITS) { const U = out.units[u];
  console.log(u.padEnd(4), '|', `${U.gov.pivotal.yes}% (${U.gov.pivotal.n}) vs ${U.gov.free.yes}% (${U.gov.free.n})`.padEnd(28), '|', `${U.opp.pivotal.yes}% (${U.opp.pivotal.n}) vs ${U.opp.free.yes}% (${U.opp.free.n})`.padEnd(28), '|', U.saved.length, '|', U.couldPass.length, '|', U.couldKill.length); }
console.log('gov bills passed', out.govNeeded.n, 'needed:', JSON.stringify(out.govNeeded.by), 'alone', out.govNeeded.alone);
console.log('passed against AD:', againstGov.length);
