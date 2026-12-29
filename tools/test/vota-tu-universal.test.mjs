/*
 * The universal score (scoring.ts fitOf, docs/ToDo/plano-vota-tu-menos-e-melhor.md): one rule in every game, «como tu − ao contrário»
 * (+1 voted like the reader, 0 abstained or a candidacy split, −1 the other way; the author like any vote). The Sim-habit bias of the real
 * votes is handled in the DECK (scoring.balancedDeck, mini-rules balancedHalf), not by weighting answers: tested here on the real votes.
 * Seeded, so the same numbers every run.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

const S = await importTs('src/app/features/vota-tu/scoring.ts');
const MR = await importTs('src/app/features/vota-tu/mini-rules.ts');
const law = (id, pos) => ({ id, date: '2026-01-01', pos, title: id, num: '', res: 'Rejeitado', auth: '', solo: null, theme: 't', note: null, phase: null, link: '', iniId: '' });

test('fitOf: como tu − ao contrário; abstention 0; «Não sei» and «Abstenho-me» do not count', () => {
  const ans = [
    { law: law('1', { A: 'F', B: 'C', C: 'A' }), a: 'F' },
    { law: law('2', { A: 'F', B: 'F', C: 'A' }), a: 'F' },
    { law: law('3', { A: 'F', B: 'C', C: 'C' }), a: 'C' },
    { law: law('4', { A: 'F', B: 'C', C: 'C' }), a: 'skip' },
    { law: law('5', { A: 'F', B: 'C', C: 'C' }), a: 'A' }
  ];
  const f = S.fitOf(['A', 'B', 'C'], ans);
  assert.equal(f.A.fit, 1); assert.equal(f.B.fit, 1); assert.equal(f.C.fit, 1);
});

test('fitOf: the score is exactly the counts on screen, so more «como tu» and fewer «ao contrário» always ranks higher', () => {
  // Mika's case under the old weighting: 2 como tu / 4 ao contrário ranked above 6 / 2. Never again.
  const pos = [['F', 'F'], ['F', 'F'], ['C', 'F'], ['C', 'F'], ['C', 'F'], ['C', 'F'], ['C', 'C'], ['C', 'C']];
  const ans = pos.map(([x, y], i) => ({ law: law(String(i), { X: x, Y: y }), a: 'F' }));
  const f = S.fitOf(['X', 'Y'], ans);
  assert.equal(f.X.fit, 2 - 6); assert.equal(f.Y.fit, 6 - 2);
  assert.equal(S.rankOf(['X', 'Y'], ans)[0].p, 'Y');
});

test('fitOf: a double card counts twice; never measured is null', () => {
  const f = S.fitOf(['A', 'Z'], [{ law: law('1', { A: 'C' }), a: 'F', double: true }]);
  assert.equal(f.A.fit, -2); assert.equal(f.Z.fit, null);
});

test('fitOf: a candidacy of two groups that split counts as an abstention', () => {
  const ans = [{ law: law('1', { AD: 'F|C' }), a: 'F' }, { law: law('2', { AD: 'F|C' }), a: 'C' }];
  assert.equal(S.fitOf(['AD'], ans).AD.fit, 0);
});

test('leadersOf: only an equal score shares first place', () => {
  const sc = { A: { s: 0, m: 2, pct: 50, fit: 3 }, B: { s: 0, m: 2, pct: 50, fit: 3 }, C: { s: 0, m: 2, pct: 50, fit: 2 } };
  assert.deepEqual(S.leadersOf(sc, ['A', 'B', 'C']), ['A', 'B']);
});

test('balancedHalf: keeps the questions that bring every party closest to even', () => {
  const c = (id, moves) => ({ iniId: id, moves, item: {}, law: { id } });
  const asked = [c('a', { P: 1, Q: 1 }), c('b', { P: 1, Q: -1 })];
  const ok = [c('1', { P: 1, Q: 1 }), c('2', { P: -1, Q: -1 }), c('3', { P: -1, Q: 1 }), c('4', { P: 1, Q: -1 })];
  assert.deepEqual(MR.balancedHalf(ok, asked, ['P', 'Q']).map(x => x.iniId).sort(), ['2', '3']);
});

/* ---------- On the real votes ---------- */

const votes = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/data/votes.json'), 'utf8'));
const P = ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const posOf = (x, p) => { const s = x.vote?.positions ?? {}; if (p === 'AD') { const a = s.PSD, b = s['CDS-PP']; return a && b && a !== b ? `${a}|${b}` : a ?? b ?? null; } return s[p] ?? null; };
const LAWS = votes.votes.filter(x => x.kind === 'lei' && !x.unanimous && x.vote?.positions && P.every(p => posOf(x, p)))
  .map(x => law(x.id, Object.fromEntries(P.map(p => [p, posOf(x, p)]))));
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RUNS = 2000, CARDS = 10, OFFER = 16;
const mv = p => p === 'F' ? 1 : p === 'C' ? -1 : 0;
const candOf = l => ({ iniId: l.id, law: l, item: {}, moves: Object.fromEntries(P.map(p => [p, p === 'AD' && l.pos.AD.includes('|') ? 0 : mv(l.pos[p])])) });

/** A deck: `balance` picks each card from the better-balanced half of OFFER random candidates (mini-rules balancedHalf), else at random. */
function deck(r, balance) {
  const out = [];
  while (out.length < CARDS) {
    const offer = Array.from({ length: OFFER }, () => candOf(LAWS[Math.floor(r() * LAWS.length)])).filter(c => !out.some(o => o.iniId === c.iniId));
    const ok = balance ? MR.balancedHalf(offer, out, P) : offer;
    if (ok.length) out.push(ok[Math.floor(r() * ok.length)]);
  }
  return out.map(c => c.law);
}
/** Who comes first, in % of runs (a shared first place splits its run). */
function firsts(answer, seed, balance) {
  const r = rng(seed), w = Object.fromEntries(P.map(p => [p, 0]));
  for (let t = 0; t < RUNS; t++) {
    const ans = deck(r, balance).map(l => ({ law: l, a: answer(l, r) }));
    const sc = S.scoreOf(P, ans), best = Math.max(...P.map(p => S.fitKey(sc[p]))), top = P.filter(p => S.fitKey(sc[p]) === best);
    for (const p of top) w[p] += 1 / top.length;
  }
  return Object.fromEntries(P.map(p => [p, 100 * w[p] / RUNS]));
}
const habit = y => (_l, r) => r() < y ? 'F' : 'C';
const thinksLike = (party, q = 1) => (l, r) => { const p = l.pos[party]; return (p === 'F' || p === 'C') && r() < q ? p : r() < 0.5 ? 'F' : 'C'; };
const SKIP = { skip: LAWS.length < 100 && 'votes.json too small' };

test('real votes: a random deck hands a «Não» reader to AD; the balanced deck cuts it', SKIP, () => {
  const rand = firsts(habit(0.3), 1, false).AD, bal = firsts(habit(0.3), 1, true).AD;
  assert.ok(rand > 35, `random deck: AD first ${rand.toFixed(0)}%`);
  assert.ok(bal < rand - 10, `balanced deck: AD first ${bal.toFixed(0)}% (random ${rand.toFixed(0)}%)`);
});

test('real votes: on a balanced deck a reader who thinks like a party finds it', SKIP, () => {
  for (const [party, min] of [['PS', 45], ['IL', 75], ['CH', 40]]) {
    const u = firsts(thinksLike(party), 7, true)[party];
    assert.ok(u >= min, `thinks like ${party}: found ${u.toFixed(0)}%`);
  }
});

test('A dois keeps its own copy of the rule (dois.ts imports types only): it must give exactly scoring.fitOf', SKIP, async () => {
  const W = await importTs('src/app/features/vota-tu/dois.ts');
  const r = rng(11);
  for (let t = 0; t < 200; t++) {
    const items = Array.from({ length: 8 }, () => ({ law: LAWS[Math.floor(r() * LAWS.length)], a: ['F', 'C', 'F', 'C', 'skip', 'A'][Math.floor(r() * 6)] }));
    const a = W.fitsOf(P, items), b = S.fitOf(P, items);
    for (const p of P) assert.equal(a[p], b[p].fit, `${p} run ${t}`);
  }
  assert.equal(W.TIE_FIT, S.TIE_FIT);
});
