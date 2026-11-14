// After verify.mjs: build the fix-pass input and the review sample, or merge the fix pass back.
// node tools/programas/followup.mjs prepare <PARTY> <workdir>   → fix-input.json, review-sample.json
// node tools/programas/followup.mjs apply   <PARTY> <workdir>   → out-<n>.json (re-decisions), rewrites.json
// Run verify.mjs again after `apply`.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const [mode, party, work] = process.argv.slice(2);
if (!work || !['prepare', 'apply'].includes(mode)) { console.error('usage: followup.mjs prepare|apply <PARTY> <workdir>'); process.exit(1); }
const J = f => JSON.parse(readFileSync(path.join(work, f), 'utf8'));
const segs = J('segments.json'), byId = new Map(segs.map(s => [s.id, s]));
const outs = readdirSync(work).filter(f => /^out-\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(4)) - parseInt(b.slice(4)));
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

if (mode === 'prepare') {
  const E = J('entries.json');
  const dec = new Map(); for (const f of outs) for (const d of J(f)) dec.set(d.id, d);
  // Part 1: «repetido» with no valid source.
  const redecide = segs.filter(s => { const d = dec.get(s.id); return d?.r === 'repetido' && !(d.of && dec.get(d.of)?.d === 'P'); })
    .map(s => ({ id: s.id, page: s.page, heading: s.heading, ...(s.bullet && s.lead ? { lead: s.lead } : {}), text: s.text,
      nearby: E.filter(e => Math.abs(e.page - s.page) <= 3).map(e => ({ segment: e.segment, measure: e.measure })) }));
  // Part 2: summaries the code flags.
  const QUAL = ['desnecessari', 'excessiv', 'comprovadament', 'gradual', 'progressiv', 'faseada', 'faseado', 'segunda fase', 'primeira fase', 'opcional', 'voluntari', 'apenas', 'exclusivament', 'pelo menos', 'no maximo', 'no minimo', 'sempre que', 'desde que', 'salvo', 'exceto', 'temporari', 'piloto', 'experimental'];
  // Hedge words only: a lead that merely mentions «metas»/«objetivos» gave 66 false alarms on PAN (fix agent rejected them).
  const HEDGE_LEAD = /\b(pode|podera|poderia|poderiam|pondera|estudar|avaliar|admitir|eventualmente)\b/;
  const KNOWN = new Set(['SNS', 'IRS', 'IRC', 'IVA', 'IMI', 'IMT', 'NATO', 'OTAN', 'UE', 'PRR', 'TAP', 'CP', 'RTP', 'PIB', 'PME', 'PMEs', 'CGD', 'IA', 'OCDE', 'CPLP', 'ONU', 'RSI', 'PSP', 'GNR', 'INE', 'EUA', 'CO2', 'IPSS', 'IPSSs', 'TSU', 'IUC', 'IRS-Jovem']);
  const rewrite = [];
  for (const e of E) {
    const q = fold(e.quote), m = fold(e.measure), s = byId.get(e.segment), lead = fold(s?.lead ?? '');
    const flags = {};
    const lost = QUAL.filter(w => q.includes(w) && !m.includes(w.slice(0, Math.max(5, w.length - 2))));
    if (lost.length) flags.droppedQualifiers = lost;
    if (HEDGE_LEAD.test(lead) && !/^(ponderar|estudar|avaliar|admitir|equacionar|considerar|ter como meta)/.test(m)) flags.hedgeInLead = true;
    for (const w of e.warn) { if (w === 'hedge lost?') flags.hedgeLost = true; if (w === 'figure dropped?') flags.figureDropped = true; if (/in measure, not in quote/.test(w)) flags.numberNotInQuote = true; }
    const acr = (e.measure.match(/\b[A-ZÁÉÍÓÚ]{3,7}s?\b/g) ?? []).filter(a => !KNOWN.has(a));
    if (acr.length) flags.acronyms = acr;
    if (Object.keys(flags).length) rewrite.push({ id: e.id, heading: e.heading, lead: s?.lead ?? '', quote: e.quote, measure: e.measure, kind: e.kind, flags });
  }
  writeFileSync(path.join(work, 'fix-input.json'), JSON.stringify({ redecide, rewrite }, null, 1));
  // Review sample: 40 random entries, fixed seed.
  let a = 31337; const r = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  const pick = [...E].map(e => [r(), e]).sort((x, y) => x[0] - y[0]).slice(0, 40).map(x => x[1]);
  writeFileSync(path.join(work, 'review-sample.json'), JSON.stringify(pick.map(e => ({ id: e.id, page: e.page, heading: e.heading, lead: byId.get(e.segment)?.lead, segmentText: byId.get(e.segment)?.text, quote: e.quote, measure: e.measure, kind: e.kind, subs: e.subs })), null, 1));
  console.log(JSON.stringify({ party, redecide: redecide.length, rewrite: rewrite.length, reviewSample: pick.length }));
} else {
  const fx = J('fix-out.json'), E = J('entries.json');
  const n = outs.length ? Math.max(...outs.map(f => parseInt(f.slice(4)))) + 1 : 1;
  writeFileSync(path.join(work, `out-${n}.json`), JSON.stringify(fx.decisions ?? [], null, 1));
  const rw = existsSync(path.join(work, 'rewrites.json')) ? J('rewrites.json') : {};
  let mapped = 0;
  for (const x of fx.rewrites ?? []) { const e = E.find(y => y.id === x.id); if (!e) continue; rw[e.quote] = x.kind ? { measure: x.measure, kind: x.kind, why: 'fix pass: the lead presents the items as targets' } : x.measure; mapped++; }
  writeFileSync(path.join(work, 'rewrites.json'), JSON.stringify(rw, null, 1));
  console.log(JSON.stringify({ party, redecisions: (fx.decisions ?? []).length, file: `out-${n}.json`, rewrites: mapped }));
}
