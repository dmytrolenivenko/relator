import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const Q = await importTs('src/app/features/vota-tu/quem.ts');
const { deal, dealable, suspectsOf, roundPoints, tally, finalFor, rankOf, maxBase, partiesOf, agreeOf, remember, BASE, CLUE, FINAL, BET_LOSS } = Q;

const law = (id, auth, o = {}) => ({ id, auth, pos: {}, date: o.date ?? '2026-05-01', res: o.res ?? 'Aprovado', end: o.end ?? null, stage: '', theme: o.theme ?? 't', title: id, num: '', note: null, phase: null, solo: null, link: '', iniId: id });
const P = ['PS', 'PSD', 'BE', 'L', 'CH'];
const all = () => true, same = xs => xs.slice();

test('partiesOf: only parties, never the Government', () => {
  assert.deepEqual(partiesOf(law('a', 'PS, Governo, BE'), P), ['PS', 'BE']);
  assert.deepEqual(partiesOf(law('b', 'Governo'), P), []);
});

test('deal: the first parties with enough proposals, two each, co-written counts, a law once, outcomes mixed', () => {
  const L = [
    law('ps1', 'PS', { end: 'publicada', date: '2026-01-01' }), law('ps2', 'PS', { res: 'Rejeitado', date: '2026-03-01' }), law('ps3', 'PS', { res: 'Rejeitado', date: '2026-04-01' }),
    law('be1', 'BE, L', { res: 'Rejeitado' }), law('be2', 'BE', { end: 'publicada' }),
    law('ch1', 'CH'), law('g1', 'Governo')
  ];
  const r = deal(L, P, ['CH', 'PS', 'BE', 'L'], all, 2, 2);
  // CH has one proposal: skipped. PS: newest first (ps3, rejected), then a published one before another rejection.
  assert.deepEqual(r.map(x => `${x.who}:${x.law.id}`), ['PS:ps3', 'PS:ps1', 'BE:be2', 'BE:be1']);
  assert.equal(dealable(L, P, all), 2);
  assert.ok(!r.some(x => x.law.id === 'g1'));
});

test('suspectsOf: the author, the two closest, one other; co-authors never', () => {
  const r = { law: law('x', 'PS, L'), who: 'PS' };
  const close = { PSD: 70, BE: 60, L: 99, CH: 10 };
  const s = suspectsOf(r, P, close, same);
  assert.equal(s.length, 4);
  assert.deepEqual(s.slice(0, 3), ['PS', 'PSD', 'BE']);
  assert.ok(!s.includes('L'));
  assert.equal(new Set(s).size, 4);
});

test('roundPoints / tally: clue halves, bets double or cost, a streak of 3 adds 1, never below zero', () => {
  assert.equal(roundPoints({ right: true, clue: false, bet: false, streak: 1 }), BASE);
  assert.equal(roundPoints({ right: true, clue: true, bet: false, streak: 1 }), CLUE);
  assert.equal(roundPoints({ right: true, clue: false, bet: true, streak: 1 }), BASE * 2);
  assert.equal(roundPoints({ right: false, clue: false, bet: true, streak: 0 }), -BET_LOSS);
  assert.equal(roundPoints({ right: true, clue: false, bet: false, streak: 3 }), BASE + 1);
  const t = tally([{ right: false, clue: false, bet: true }, { right: true, clue: false, bet: false }, { right: true, clue: false, bet: false }, { right: true, clue: false, bet: false }]);
  assert.deepEqual(t.each.map(x => x.pts), [-BET_LOSS, 2, 2, 3]);
  // the lost bet cannot take the total below zero
  assert.equal(t.total, 7);
});

test('finalFor: one proposal the target wrote alone, two by others (the closest first), none used before', () => {
  const L = [law('t1', 'PS', { date: '2026-01-01' }), law('t2', 'PS', { date: '2026-02-01' }), law('t3', 'PS, BE'), law('o1', 'BE'), law('o2', 'PSD'), law('o3', 'CH')];
  const f = finalFor(L, P, 'PS', new Set(['t2']), all, { BE: 80, PSD: 50, CH: 5, L: null }, same);
  assert.equal(f.options[0].id, 't1');
  assert.deepEqual(f.options.slice(1).map(l => l.id), ['o1', 'o2']);
  assert.equal(finalFor(L, P, 'L', new Set(), all, {}, same), null);
});

test('rankOf: by the share of the base maximum', () => {
  const m = maxBase(10, 2);
  assert.equal(m, 10 * BASE + 2 * FINAL);
  assert.equal(rankOf(m, m).title, 'Chefe de investigação');
  assert.equal(rankOf(Math.ceil(m * .6), m).title, 'Detetive');
  assert.equal(rankOf(0, m).title, 'Principiante');
});

test('deal / finalFor: a proposal this browser has not seen comes first, so a new case is a new case', () => {
  const L = [law('a1', 'PS', { date: '2026-04-01' }), law('a2', 'PS', { date: '2026-03-01' }), law('a3', 'PS', { date: '2026-02-01' }), law('a4', 'PS', { date: '2026-01-01' })];
  const first = deal(L, P, ['PS'], all, 1, 2).map(r => r.law.id);
  assert.deepEqual(first, ['a1', 'a2']);
  assert.deepEqual(deal(L, P, ['PS'], all, 1, 2, new Set(first)).map(r => r.law.id), ['a3', 'a4']);
  // everything seen: back to the newest
  assert.deepEqual(deal(L, P, ['PS'], all, 1, 2, new Set(['a1', 'a2', 'a3', 'a4'])).map(r => r.law.id), ['a1', 'a2']);
  const F = [...L, law('o1', 'BE', { date: '2026-04-01' }), law('o2', 'BE', { date: '2026-01-01' }), law('o3', 'PSD')];
  const f = finalFor(F, P, 'PS', new Set(), all, { BE: 90, PSD: 50 }, same, new Set(['a1', 'o1']));
  assert.equal(f.options[0].id, 'a2');
  assert.deepEqual(f.options.slice(1).map(l => l.id), ['o2', 'o3']);
});

test('agreeOf: only proposals both answered count', () => {
  const a = { x: 'y', y: 'n', z: 'y' }, b = { x: 'y', y: 'y', w: 'n' };
  assert.deepEqual(agreeOf(['x', 'y', 'z', 'w'], a, b), { both: 2, same: 1 });
  assert.deepEqual(agreeOf([], a, b), { both: 0, same: 0 });
});

test('remember: new ids go last, no repeats, capped', () => {
  assert.deepEqual(remember(['a', 'b', 'c'], ['b', 'd']), ['a', 'c', 'b', 'd']);
  assert.deepEqual(remember(['a', 'b', 'c'], ['d', 'e'], 3), ['c', 'd', 'e']);
});

test('rankOf: a level 0..3 for the colour, rising with the title', () => {
  const m = maxBase(10, 2);
  assert.deepEqual([0, .35, .6, .85].map(r => rankOf(Math.ceil(m * r), m).level), [0, 1, 2, 3]);
});
