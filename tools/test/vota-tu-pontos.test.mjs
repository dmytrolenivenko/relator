import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/*
 * «O teu percurso» on points (percurso-pontos.ts, docs/ToDo/plano-percurso-pontos.md §2): every answer gives or takes points from
 * every candidacy in play. One table: proposed it ±2, voted ±1, abstained 0, no clear position = not measured; ★ +1, ✕ −1.
 */
const PP = await importTs('src/app/features/vota-tu/percurso-pontos.ts');
const U = ['A', 'B', 'C', 'D', 'E'];
const pos = { A: 'F', B: 'F', C: 'C', D: 'A', E: null };
const law = (w, au = ['A'], m = 1) => PP.lawMoves(w, U, u => au.includes(u), u => pos[u], m);

test('a law you wanted: the author +1 (as a vote for it), for +1, against −1, abstention 0, no position not measured', () => {
  assert.deepEqual(law(true), { A: 1, B: 1, C: -1, D: 0, E: null });
});
test('a law you did not want: everything the other way round, the author loses 1', () => {
  assert.deepEqual(law(false), { A: -1, B: -1, C: 1, D: 0, E: null });
});
test('«importa-me muito» doubles everything on the card, the author included; two authors both take ±1', () => {
  assert.deepEqual(law(true, ['A'], 2), { A: 2, B: 2, C: -2, D: 0, E: null });
  assert.deepEqual(law(false, ['A', 'C']), { A: -1, B: -1, C: -1, D: 0, E: null });
});
test('quotes: ★ +1, ✕ −1, the others 0, no quote = not measured; nothing at all when nothing is marked', () => {
  const q = { A: 'qa', B: 'qb', C: 'qc', D: null, E: 'qe' };
  assert.deepEqual(PP.quoteMoves(u => q[u], { star: 'qb', veto: 'qe' }, U), { A: 0, B: 1, C: 0, D: null, E: -1 });
  assert.deepEqual(PP.quoteMoves(u => q[u], {}, U), {});
  assert.deepEqual(PP.quoteMoves(u => q[u], { star: ['qa', 'qb', 'qc', 'qe'] }, U), { A: 1, B: 1, C: 1, D: null, E: 1 }, 'all starred: all +1');
  assert.deepEqual(PP.quoteMoves(u => q[u], { veto: ['qa', 'qe'] }, U), { A: -1, B: 0, C: 0, D: null, E: -1 }, 'only ✕: counts without a ★');
  assert.deepEqual(PP.quoteMoves(u => q[u], undefined, U), {});
});
test('ledger: the running sum by proof; a candidacy no answer measured has no score (null), not 0', () => {
  const L = PP.ledger([{ proof: 'faz', moves: law(true) }, { proof: 'vota', moves: law(false, ['C']) }, { proof: 'diz', moves: { A: 3, E: -3 } }], U);
  assert.deepEqual(L.A, { diz: 3, faz: 1, vota: -1, linha: 0, pts: 3, n: 3 });
  assert.deepEqual(L.C, { diz: 0, faz: -1, vota: -1, linha: 0, pts: -2, n: 2 });
  assert.deepEqual(L.D, { diz: 0, faz: 0, vota: 0, linha: 0, pts: 0, n: 2 }, 'abstained twice: measured, 0 points');
  assert.deepEqual(L.E, { diz: -3, faz: 0, vota: 0, linha: 0, pts: -3, n: 1 });
  assert.equal(PP.ledger([], U).B.pts, null);
});
test('a red line is a ledger entry: −2 × the share that crossed, nobody measured by it otherwise, never a cut', () => {
  const m = PP.lineMoves(u => ({ A: 1, B: 0.5, C: 0 })[u], ['A', 'B', 'C']);
  assert.deepEqual(m, { A: -2, B: -1, C: null });
  const L = PP.ledger([{ proof: 'vota', moves: { A: 1, B: 1, C: 1 } }, { proof: 'linha', moves: m }], ['A', 'B', 'C']);
  assert.deepEqual([L.A.linha, L.A.pts, L.A.n], [-2, -1, 2]);
  assert.deepEqual([L.C.linha, L.C.pts, L.C.n], [0, 1, 1], 'not crossed: the line does not count it as measured');
});

test('the proposer weighs one vote (percurso 12, 18-12-2026; was 1.25, before that 2), a quote 1 and a red line two', () => {
  assert.deepEqual([PP.W_AUTHOR, PP.W_VOTE, PP.W_QUOTE, PP.W_LINE], [1, 1, 1, 2]);
});

test('ranking key: points, then measured on more; not measured is last, below any negative score', () => {
  assert.ok(PP.keyOf({ pts: 4, n: 2 }) > PP.keyOf({ pts: 3, n: 50 }));
  assert.ok(PP.keyOf({ pts: 3, n: 9 }) > PP.keyOf({ pts: 3, n: 2 }));
  assert.ok(PP.keyOf({ pts: -40, n: 9 }) > PP.keyOf({ pts: null, n: 0 }));
});
test('printing: a real minus sign; moves grouped by direction (the mean, rounded), gains first, in the order given', () => {
  assert.deepEqual([3, -1, 0].map(n => PP.signed(n)), ['+3', '−1', '0']);
  assert.deepEqual(PP.groupMoves({ A: 3, B: 1, C: -1, D: 0, E: null }, ['E', 'D', 'C', 'B', 'A']), [{ d: 2, us: ['B', 'A'] }, { d: 0, us: ['D'] }, { d: -1, us: ['C'] }]);
  assert.deepEqual(PP.groupMoves({ A: 0.59, B: 1.25, C: -1.41 }, ['A', 'B', 'C']), [{ d: 1, us: ['A', 'B'] }, { d: -1, us: ['C'] }], 'uneven points (HABIT) still print as ±1');
});
test('habit: a vote is read against half the party\'s own lean; abstention 0, the author a full point', () => {
  const lean = u => ({ Y: 0.8, N: -0.5 })[u] ?? 0, pos = { Y: 'F', N: 'F', Z: 'A', W: 'C' };
  const m = PP.lawMoves(true, ['Y', 'N', 'Z', 'W', 'AU'], u => u === 'AU', u => pos[u] ?? null, 1, lean);
  assert.ok(Math.abs(m.Y - (1 - PP.HABIT * 0.8)) < 1e-9, 'a for from a party that votes for nearly everything gives less');
  assert.ok(Math.abs(m.N - (1 + PP.HABIT * 0.5)) < 1e-9, 'a for from a party that mostly votes no gives more');
  assert.equal(m.Z, 0); assert.equal(m.W, -1); assert.equal(m.AU, PP.W_AUTHOR);
  const no = PP.lawMoves(false, ['Y'], () => false, () => 'F', 1, lean);
  assert.ok(Math.abs(no.Y + (1 - PP.HABIT * 0.8)) < 1e-9);
  assert.deepEqual(PP.lawMoves(true, ['Y'], () => false, () => 'F'), { Y: 1 }, 'no lean given: the plain ±1');
});
test('authors: every author\'s candidacy once (PSD and CDS-PP are AD), the Government\'s bills for the candidacy that forms it', () => {
  const unitOf = g => (g === 'PSD' || g === 'CDS-PP' ? 'AD' : g);
  assert.deepEqual(PP.authorUnits({ auth: 'PSD, CDS-PP' }, unitOf, 'AD'), ['AD']);
  assert.deepEqual(PP.authorUnits({ auth: 'Governo' }, unitOf, 'AD'), ['AD']);
  assert.deepEqual(PP.authorUnits({ auth: 'Governo' }, unitOf, null), []);
  assert.deepEqual(PP.authorUnits({ auth: 'L, PAN' }, unitOf, 'AD'), ['L', 'PAN']);
});

test('govAgainst: only the laws the reader wanted, not written by the government, that it voted against; doubled cards count double', () => {
  const r = PP.govAgainst([
    { want: true, w: 1, author: false, pos: 'C' },
    { want: true, w: 2, author: false, pos: 'C' },
    { want: true, w: 1, author: true, pos: 'C' },
    { want: false, w: 1, author: false, pos: 'C' },
    { want: true, w: 1, author: false, pos: 'A' },
    { want: true, w: 1, author: false, pos: null }
  ]);
  assert.deepEqual(r, { n: 2, pts: 3 });
});

/* Percurso 11: the ledger with the price of silence. */
test('ledgerFair: plain sums (every number adds up), minus the silence penalty; not measured stays null', () => {
  const e = [{ proof: 'vota', moves: { A: 1, B: 1 } }, { proof: 'vota', moves: { A: 1, B: null } }];
  const raw = PP.ledger(e, ['A', 'B', 'C']), fair = PP.ledgerFair(e, ['A', 'B', 'C']);
  assert.equal(fair.A.pts, raw.A.pts); assert.equal(fair.B.pts, raw.B.pts); assert.equal(fair.C.pts, null);
});
test('silence costs 4 on the 1st theme and 2 on the others, and counts in the total', () => {
  assert.equal(PP.silencePenalty([true, false, true]), PP.W_SILENCE_FIRST + PP.W_SILENCE_OTHER);
  assert.equal(PP.silencePenalty([false, true]), PP.W_SILENCE_OTHER);
  const a = PP.ledgerFair([{ proof: 'vota', moves: { A: 1, B: 1 } }], ['A', 'B'], { B: 4 });
  assert.equal(a.A.pts - a.B.pts, 4);
});
