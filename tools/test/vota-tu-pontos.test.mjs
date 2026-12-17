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

test('a law you wanted: the author +1.25 (instead of its vote), for +1, against −1, abstention 0, no position not measured', () => {
  assert.deepEqual(law(true), { A: 1.25, B: 1, C: -1, D: 0, E: null });
});
test('a law you did not want: everything the other way round, the author loses 1.25', () => {
  assert.deepEqual(law(false), { A: -1.25, B: -1, C: 1, D: 0, E: null });
});
test('«importa-me muito» doubles everything on the card, the author included; two authors both take ±1.25', () => {
  assert.deepEqual(law(true, ['A'], 2), { A: 2.5, B: 2, C: -2, D: 0, E: null });
  assert.deepEqual(law(false, ['A', 'C']), { A: -1.25, B: -1, C: -1.25, D: 0, E: null });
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
  assert.deepEqual(L.A, { diz: 3, faz: 1.25, vota: -1, linha: 0, pts: 3.25, n: 3 });
  assert.deepEqual(L.C, { diz: 0, faz: -1, vota: -1.25, linha: 0, pts: -2.25, n: 2 });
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

test('the proposer weighs 1.25 votes (2026-12-11, was 2), a quote 1 and a red line two (2026-12-11, was 3: a line is a law, no more than two votes)', () => {
  assert.deepEqual([PP.W_AUTHOR, PP.W_VOTE, PP.W_QUOTE, PP.W_LINE], [1.25, 1, 1, 2]);
});

test('ranking key: points, then measured on more; not measured is last, below any negative score', () => {
  assert.ok(PP.keyOf({ pts: 4, n: 2 }) > PP.keyOf({ pts: 3, n: 50 }));
  assert.ok(PP.keyOf({ pts: 3, n: 9 }) > PP.keyOf({ pts: 3, n: 2 }));
  assert.ok(PP.keyOf({ pts: -40, n: 9 }) > PP.keyOf({ pts: null, n: 0 }));
});
test('printing: a real minus sign; moves grouped by value, biggest first, in the order given', () => {
  assert.deepEqual([3, -1, 0].map(n => PP.signed(n)), ['+3', '−1', '0']);
  assert.deepEqual(PP.groupMoves({ A: 3, B: 1, C: -1, D: 0, E: null }, ['E', 'D', 'C', 'B', 'A']), [{ d: 3, us: ['A'] }, { d: 1, us: ['B'] }, { d: 0, us: ['D'] }, { d: -1, us: ['C'] }]);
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

/* Percurso 11: the fair ledger (per measure, not per volume) and the price of silence. */
test('ledgerFair: a party measured on few answers is not behind for that; the same mood on 2 answers and on 12 gives about the same', () => {
  const few = [{ proof: 'vota', moves: { A: 1, B: 1 } }, { proof: 'vota', moves: { A: 1, B: 1 } }];
  const many = Array.from({ length: 10 }, () => ({ proof: 'vota', moves: { A: 1 } }));
  const raw = PP.ledger([...few, ...many], ['A', 'B']), fair = PP.ledgerFair([...few, ...many], ['A', 'B']);
  assert.ok(raw.A.pts - raw.B.pts >= 10, 'raw: volume wins');
  assert.ok(fair.A.pts - fair.B.pts < raw.A.pts - raw.B.pts, 'fair: the gap shrinks');
  assert.ok(fair.B.pts > raw.B.pts, 'B is scaled up, not down');
  assert.equal(PP.ledgerFair([], ['A']).A.pts, null, 'not measured stays null');
});
test('ledgerFair: silence costs 4 on the 1st theme and 2 on the others, and counts in the total', () => {
  assert.equal(PP.silencePenalty([true, false, true]), PP.W_SILENCE_FIRST + PP.W_SILENCE_OTHER);
  assert.equal(PP.silencePenalty([false, true]), PP.W_SILENCE_OTHER);
  const e = [{ proof: 'vota', moves: { A: 1, B: 1 } }];
  const a = PP.ledgerFair(e, ['A', 'B'], { B: 4 });
  assert.equal(a.A.pts - a.B.pts, 4);
});
