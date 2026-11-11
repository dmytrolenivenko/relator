import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const S = await importTs('src/app/features/vota-tu/scoring.ts');
const { pts, scoreOf, rankOf, shortlist, isTie, crossedOn, survivors, finalWins, finalState, disagreements, provaCounts } = S;

const P = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const law = (id, pos, date = '2026-01-01') => ({ id, date, pos, title: id, num: '', res: 'Aprovado', auth: '', solo: null, theme: 't', note: null, phase: null, link: '', iniId: '' });
/** A card on which party i voted votes[i] (null = no position). */
const all = (id, votes, date) => law(id, Object.fromEntries(P.map((p, i) => [p, votes[i] ?? null])), date);

test('pts: same = 2, abstain on one side = 1, opposite = 0', () => {
  assert.equal(pts('F', 'F'), 2); assert.equal(pts('A', 'A'), 2);
  assert.equal(pts('F', 'A'), 1); assert.equal(pts('A', 'C'), 1);
  assert.equal(pts('F', 'C'), 0); assert.equal(pts('C', 'F'), 0);
});

test('pts: skip and no position count nothing', () => {
  assert.equal(pts('skip', 'F'), null); assert.equal(pts('F', null), null);
  assert.equal(pts('F', 'X'), null); assert.equal(pts('F', 'M'), null); assert.equal(pts('F', undefined), null);
});

test('scoreOf: pct = round(100·s/m), null without a maximum', () => {
  const l1 = law('1', { A: 'F' }), l2 = law('2', { A: 'F' });
  const sc = scoreOf(['A', 'B'], [{ law: l1, a: 'F' }, { law: l2, a: 'C' }]);
  assert.deepEqual(sc.A, { s: 2, m: 4, pct: 50 });
  assert.equal(sc.B.pct, null);
});

test('scoreOf: double doubles points and maximum', () => {
  assert.deepEqual(scoreOf(['A'], [{ law: law('1', { A: 'F' }), a: 'F', double: true }]).A, { s: 4, m: 4, pct: 100 });
  assert.deepEqual(scoreOf(['A'], [{ law: law('2', { A: 'F' }), a: 'C', double: true }]).A, { s: 0, m: 4, pct: 0 });
});

/** Ten cards answered F; party i agrees on the first pcts[i]/10 of them and opposes the rest (null = no positions at all). */
function withPcts(parties, pcts) {
  return Array.from({ length: 10 }, (_, k) => ({
    law: law('c' + k, Object.fromEntries(parties.map((p, i) => [p, pcts[i] === null ? null : (k < pcts[i] / 10 ? 'F' : 'C')]))),
    a: 'F'
  }));
}

test('rankOf: pct desc, nulls last, ties keep file order', () => {
  const ps = ['A', 'B', 'C', 'D'];
  assert.deepEqual(rankOf(ps, withPcts(ps, [50, 100, null, 50])).map(x => x.p), ['B', 'A', 'D', 'C']);
});

test('shortlist: top five plus everyone tied with the fifth', () => {
  const ps = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const s = shortlist(ps, withPcts(ps, [100, 90, 80, 70, 60, 60, 10]));
  assert.deepEqual(s.top, ['A', 'B', 'C', 'D']); assert.deepEqual(s.tied, ['E', 'F']); assert.equal(s.pct, 60);
  assert.equal(isTie(s), true);
});

test('shortlist: five or fewer scored parties means everybody, no tie', () => {
  const ps = ['A', 'B', 'C', 'D', 'E'];
  const s = shortlist(ps, withPcts(ps, [100, 90, 80, 70, null]));
  assert.deepEqual(s.top, ['A', 'B', 'C', 'D']); assert.deepEqual(s.tied, []); assert.equal(s.pct, null);
  assert.equal(isTie(s), false);
});

test('crossedOn: only the opposite vote crosses', () => {
  assert.equal(crossedOn('F', law('1', { A: 'C' }), 'A'), true);
  assert.equal(crossedOn('C', law('1', { A: 'F' }), 'A'), true);
  assert.equal(crossedOn('F', law('1', { A: 'A' }), 'A'), false);
  assert.equal(crossedOn('F', law('1', { A: 'X' }), 'A'), false);
  assert.equal(crossedOn(undefined, law('1', { A: 'C' }), 'A'), false);
});

test('survivors: no lines means everybody', () => {
  assert.deepEqual(survivors(P, []), P);
});

test('survivors: the fewest crossers go on', () => {
  const l = all('1', ['C', 'F', 'F', 'F', 'F', 'F', 'F']);
  assert.deepEqual(survivors(P, [{ law: l, mark: 'F' }]), P.slice(1));
});

test('survivors: everybody crossed one means everybody', () => {
  const l = all('1', P.map(() => 'C'));
  assert.deepEqual(survivors(P, [{ law: l, mark: 'F' }]), P);
});

test('survivors: skipping a decisive line changes the set', () => {
  const l1 = all('1', ['C', 'F', 'F', 'F', 'F', 'F', 'F']), l2 = all('2', ['F', 'C', 'F', 'F', 'F', 'F', 'F']);
  const lines = [{ law: l1, mark: 'F' }, { law: l2, mark: 'F' }];
  assert.deepEqual(survivors(P, lines), P.slice(2));
  assert.deepEqual(survivors(P, lines, '1'), P.filter(p => p !== 'B'));
});

test('finalWins: 2/1/0 per card, skip and pairs score nothing', () => {
  const l1 = law('1', { A: 'F', B: 'C' }), l2 = law('2', { A: 'F', B: 'F' });
  assert.deepEqual(finalWins(['A', 'B'], [l1, l2, { pair: [l1, l2] }], ['F', 'skip', 'F']), { A: 2, B: 0 });
});

test('finalState: a tie has no winner', () => {
  const fs = finalState(['A', 'B'], [law('1', { A: 'F', B: 'F' })], ['F']);
  assert.equal(fs.winner, null); assert.deepEqual(fs.leaders, ['A', 'B']);
});

test('disagreements: only pts 0, newest first', () => {
  const feb = law('feb', { A: 'C' }, '2026-02-01'), mar = law('mar', { A: 'C' }, '2026-03-01'), same = law('same', { A: 'F' }, '2026-04-01');
  const r = disagreements('A', [{ law: feb, a: 'F' }, { law: same, a: 'F' }, { law: mar, a: 'F' }]);
  assert.deepEqual(r.map(x => x.law.id), ['mar', 'feb']);
});

test('provaCounts: n counts positions, m counts full agreement', () => {
  const ans = [
    { law: law('1', { A: 'F' }), a: 'F' }, { law: law('2', { A: 'A' }), a: 'F' }, { law: law('3', { A: 'C' }), a: 'F' },
    { law: law('4', { A: null }), a: 'F' }, { law: law('5', { A: 'F' }), a: 'skip' }
  ];
  assert.deepEqual(provaCounts('A', ans), { n: 3, m: 1 });
});

test('spread: distinct positions among the parties given', () => {
  const { spread } = S;
  assert.equal(spread(law('1', { A: 'F', B: 'F', C: 'A', D: 'C' }), ['A', 'B', 'C', 'D']), 3);
  assert.equal(spread(law('1', { A: 'F', B: 'F' }), ['A', 'B']), 1);
  assert.equal(spread(law('1', { A: 'F', B: null }), ['A', 'B']), 0);
});

test('fieldLocked: the five cannot change once the gap beats what the remaining cards could swing', () => {
  const { fieldLocked } = S;
  const ps = ['A', 'B', 'C', 'D', 'E', 'F'];
  const ans = withPcts(ps, [100, 100, 100, 100, 100, 0]);
  assert.equal(fieldLocked(ps, ans, 5), true);
  assert.equal(fieldLocked(ps, ans, 15), false);
  assert.equal(fieldLocked(['A', 'B', 'C', 'D', 'E'], withPcts(['A', 'B', 'C', 'D', 'E'], [100, 100, 100, 100, 100]), 0), false); // everybody is in: nothing to lock
});

/** n cards answered F; party i agrees (votes F) on the first agree[i] of them and opposes (votes C) the rest. */
function cardsAgreeing(parties, agree, n) {
  return Array.from({ length: n }, (_, k) => ({
    law: law('c' + k, Object.fromEntries(parties.map((p, i) => [p, k < agree[i] ? 'F' : 'C']))),
    a: 'F'
  }));
}

test('seatOf: fewer than 10 counted answers is not measurable (poucos)', () => {
  const { seatOf } = S;
  const ps = ['A', 'B'];
  assert.deepEqual(seatOf(ps, cardsAgreeing(ps, [9, 9], 9)), { code: null, pct: null, n: 9, measurable: false, reason: 'poucos' });
});

test('seatOf: a tie for first is not measurable (empate)', () => {
  const { seatOf } = S;
  const ps = ['A', 'B', 'C'];
  assert.deepEqual(seatOf(ps, cardsAgreeing(ps, [18, 18, 10], 20)), { code: null, pct: null, n: 20, measurable: false, reason: 'empate' });
});

test('seatOf: a lead of 4 points is not measurable (curto)', () => {
  const { seatOf } = S;
  const ps = ['A', 'B'];
  // 24/25 = 96% against 23/25 = 92%
  assert.deepEqual(seatOf(ps, cardsAgreeing(ps, [24, 23], 25)), { code: null, pct: null, n: 25, measurable: false, reason: 'curto' });
});

test('seatOf: a lead of 5 points is measurable with the code', () => {
  const { seatOf } = S;
  const ps = ['A', 'B'];
  // 19/20 = 95% against 18/20 = 90%
  assert.deepEqual(seatOf(ps, cardsAgreeing(ps, [19, 18], 20)), { code: 'A', pct: 95, n: 20, measurable: true, reason: null });
});

test('countsAgainst wanted: answer F, law Rejeitado, party C; sorted by count, ties by file order', () => {
  const rej = (id, pos) => ({ ...law(id, pos), res: 'Rejeitado' });
  const ans = [
    { law: rej('1', { A: 'C', B: 'C', C: 'C' }), a: 'F' },
    { law: rej('2', { A: 'F', B: 'C', C: 'C' }), a: 'F' },
    { law: rej('3', { A: 'C', B: 'C', C: 'C' }), a: 'C' },          // answered C: not counted
    { law: law('4', { A: 'C', B: 'C', C: 'C' }), a: 'F' }           // Aprovado: not counted
  ];
  assert.deepEqual(S.countsAgainst(['A', 'B', 'C'], ans, 'wanted'), [{ p: 'B', n: 2 }, { p: 'C', n: 2 }, { p: 'A', n: 1 }]);
});

test('countsAgainst unwanted: answer C, law Aprovado, party F; zero counts left out, three at most', () => {
  const ans = [{ law: all('1', ['F', 'F', 'F', 'F', 'C']), a: 'C' }, { law: all('2', ['F', 'A', 'F', 'F', 'F']), a: 'C' }];
  assert.deepEqual(S.countsAgainst(P.slice(0, 5), ans, 'unwanted'), [{ p: 'A', n: 2 }, { p: 'C', n: 2 }, { p: 'D', n: 2 }]);
  assert.deepEqual(S.countsAgainst(['B'], [{ law: all('3', ['F', 'A']), a: 'C' }], 'unwanted'), []);
});

test('countsAgainst: the reader abstaining or skipping never counts', () => {
  const ans = [{ law: all('1', ['F', 'F']), a: 'A' }, { law: all('2', ['F', 'F']), a: 'skip' }];
  assert.deepEqual(S.countsAgainst(['A', 'B'], ans, 'unwanted'), []);
  assert.deepEqual(S.countsAgainst(['A', 'B'], ans, 'wanted'), []);
});
