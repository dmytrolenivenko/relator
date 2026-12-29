import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const S = await importTs('src/app/features/vota-tu/scoring.ts');
const { pts, scoreOf, rankOf, shortlist, isTie, crossedOn, linePenalty, netOf, topByTotal, finalNet, finalTotals, finalWins, finalState, disagreements, provaCounts } = S;

const P = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
/** The shown fact of a Score (s of m, pct); the universal fit / exp are pinned in vota-tu-universal.test.mjs. */
const base = x => ({ s: x.s, m: x.m, pct: x.pct });
const law = (id, pos, date = '2026-01-01') => ({ id, date, pos, title: id, num: '', res: 'Aprovado', auth: '', solo: null, theme: 't', note: null, phase: null, link: '', iniId: '' });
/** A card on which party i voted votes[i] (null = no position). */
const all = (id, votes, date) => law(id, Object.fromEntries(P.map((p, i) => [p, votes[i] ?? null])), date);

test('pts: same = 2, the party abstained = 1, opposite = 0; the reader\'s «Abstenho-me» counts nothing (one point system with the Percurso)', () => {
  assert.equal(pts('F', 'F'), 2); assert.equal(pts('A', 'A'), null);
  assert.equal(pts('F', 'A'), 1); assert.equal(pts('A', 'C'), null);
  assert.equal(pts('F', 'C'), 0); assert.equal(pts('C', 'F'), 0);
});

test('pts: skip and no position count nothing', () => {
  assert.equal(pts('skip', 'F'), null); assert.equal(pts('F', null), null);
  assert.equal(pts('F', 'X'), null); assert.equal(pts('F', 'M'), null); assert.equal(pts('F', undefined), null);
});

test('scoreOf: pct = round(100·s/m), null without a maximum', () => {
  const l1 = law('1', { A: 'F' }), l2 = law('2', { A: 'F' });
  const sc = scoreOf(['A', 'B'], [{ law: l1, a: 'F' }, { law: l2, a: 'C' }]);
  assert.deepEqual(base(sc.A), { s: 2, m: 4, pct: 50 });
  assert.equal(sc.B.pct, null);
});

test('scoreOf: double doubles points and maximum', () => {
  assert.deepEqual(base(scoreOf(['A'], [{ law: law('1', { A: 'F' }), a: 'F', double: true }]).A), { s: 4, m: 4, pct: 100 });
  assert.deepEqual(base(scoreOf(['A'], [{ law: law('2', { A: 'F' }), a: 'C', double: true }]).A), { s: 0, m: 4, pct: 0 });
});

test('scoreOf: one point system with the Percurso: writing a law no longer counts more (universal score, 29-12-2026), the vote decides; the reader\'s «Abstenho-me» counts for nobody', () => {
  const l1 = law('1', { A: 'F', B: 'C' }), l2 = law('2', { A: 'C', B: 'F' }), by = l => l === l1 ? ['A'] : ['B'];
  const sc = scoreOf(['A', 'B'], [{ law: l1, a: 'F' }, { law: l2, a: 'F' }], by);
  assert.deepEqual(base(sc.A), { s: 2, m: 4, pct: 50 }, 'A wrote l1: it counts once, like any vote');
  assert.deepEqual(base(sc.B), { s: 2, m: 4, pct: 50 });
  assert.deepEqual(base(scoreOf(['A'], [{ law: law('3', { A: 'A' }), a: 'A' }]).A), { s: 0, m: 0, pct: null });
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

test('linePenalty: −2 per crossed line, −1 for abstaining, nothing without lines, nothing for those who voted the reader’s way', () => {
  assert.equal(linePenalty([], 'A'), 0);
  const l1 = all('1', ['C', 'F', 'A', 'F', 'F', 'F', 'F']), l2 = all('2', ['C', 'F', 'F', 'F', 'F', 'F', 'F']);
  const lines = [{ law: l1, mark: 'F' }, { law: l2, mark: 'F' }];
  assert.equal(linePenalty(lines, 'A'), -3, 'two crossed lines: −2 then −1, the cap');
  assert.equal(linePenalty(lines, 'B'), 0, 'voted the reader’s way: no cost, and no bonus');
  assert.equal(linePenalty(lines, 'C'), -1, 'abstention costs half a line (round 14)');
  assert.equal(linePenalty(lines, 'A', '1'), -2, 'one line left out');
});

test('linePenalty: never more than LINE_CAP (−3), the first lines paid in full', () => {
  const ls = ['1', '2', '3'].map(id => ({ law: all(id, ['C', 'F', 'A', 'F', 'F', 'F', 'F']), mark: 'F' }));
  assert.equal(S.LINE_CAP, 3);
  assert.equal(linePenalty(ls, 'A'), -3, 'three lines crossed: capped at −3');
  assert.deepEqual(S.lineCosts(ls, 'A'), [2, 1, 0]);
  assert.equal(linePenalty(ls, 'C'), -3, 'three abstentions: −1 each, under the cap');
});

test('linePenalty: a candidacy pays its share (AD: half when one of its groups crossed)', () => {
  const l = law('1', { AD: 'C|F' });
  assert.equal(linePenalty([{ law: l, mark: 'F' }], 'AD'), -1);
});

test('topByTotal: the 3 with most points, ties with the 3rd all go, never by a line; at least 2', () => {
  const t = { A: 5, B: 4, C: 3, D: 3, E: -2 };
  assert.deepEqual(topByTotal(['A', 'B', 'C', 'D', 'E'], t), ['A', 'B', 'C', 'D']);
  assert.deepEqual(topByTotal(['A', 'B', 'C', 'D', 'E'], { ...t, D: 1 }), ['A', 'B', 'C']);
  assert.deepEqual(topByTotal(['A', 'B'], { A: 1, B: -9 }), ['A', 'B']);
  assert.deepEqual(topByTotal(['A', 'B', 'C'], { A: 1, B: 1, C: 1 }), ['A', 'B', 'C']);
});

test('a big party with 2 crossed lines stays in if its total stays on top (a line costs, never cuts)', () => {
  const l1 = all('1', ['C', 'F', 'F', 'F', 'F', 'F', 'F']), l2 = all('2', ['C', 'F', 'F', 'F', 'F', 'F', 'F']);
  const lines = [{ law: l1, mark: 'F' }, { law: l2, mark: 'F' }];
  const cards = { A: 12, B: 4, C: 3, D: 2, E: 1 };
  const total = Object.fromEntries(Object.keys(cards).map(p => [p, cards[p] + linePenalty(lines, p)]));
  assert.deepEqual(total.A, 9);
  assert.deepEqual(topByTotal(['A', 'B', 'C', 'D', 'E'], total), ['A', 'B', 'C']);
});

test('netOf: s − m/2 on the signed scale', () => {
  assert.equal(netOf({ s: 7, m: 8, pct: 88 }), 3); assert.equal(netOf({ s: 0, m: 4, pct: 0 }), -2); assert.equal(netOf(undefined), 0);
});

test('finalNet / finalTotals: the universal score per card (no author bonus), added to what the finalist brought', () => {
  const l1 = law('1', { A: 'F', B: 'C' }), l2 = law('2', { A: 'C', B: 'F' }), l3 = law('3', { A: 'F', B: 'C' });
  const au = l => l.id === '2' ? ['B'] : [];
  // A voted like the reader on l1 and l2 (+2), B the other way on both (−2); B wrote l2: no bonus.
  assert.deepEqual(finalNet(['A', 'B'], [l1, l2], ['F', 'C'], au), { A: 2, B: -2 });
  // Sim to everything counts like any answers: A voted for both (+2), B against both (−2).
  assert.deepEqual(finalNet(['A', 'B'], [l1, l3], ['F', 'F'], au), { A: 2, B: -2 });
  const t = finalTotals(['A', 'B'], [l1, l2], ['F', 'C'], au, { A: 5, B: 1 });
  assert.deepEqual(t.w, { A: 7, B: -1 }); assert.equal(t.winner, 'A');
  assert.equal(finalTotals(['A', 'B'], [l1], ['skip'], au, { A: 2, B: 2 }).winner, null, 'a tie has no winner');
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
  // Ten cards, Sim and Não alternately: A–E voted like the reader on all (+10 each), F the other way (−10). The gap is 20; each card
  // left can swing it by 2 (1 up for one, 1 down for the other), and a lock needs a margin of TIE_FIT.
  const ans = Array.from({ length: 10 }, (_, k) => { const a = k % 2 ? 'C' : 'F', o = a === 'F' ? 'C' : 'F'; return { law: law('c' + k, Object.fromEntries(ps.map(p => [p, p === 'F' ? o : a]))), a }; });
  assert.equal(fieldLocked(ps, ans, 9), true);
  assert.equal(fieldLocked(ps, ans, 10), false);
  assert.equal(fieldLocked(ps, ans, 15), false);
  assert.equal(fieldLocked(ps, withPcts(ps, [100, 100, 100, 100, 100, 0]), 0), true, 'no card left and F 20 behind: locked (Sim to everything counts like any answers)');
  assert.equal(fieldLocked(['A', 'B', 'C', 'D', 'E'], withPcts(['A', 'B', 'C', 'D', 'E'], [100, 100, 100, 100, 100]), 0), false); // everybody is in: nothing to lock
});

/** n cards answered F; party i agrees (votes F) on the first agree[i] of them and opposes (votes C) the rest. */
function cardsAgreeing(parties, agree, n) {
  // The reader answers Sim and Não alternately.
  return Array.from({ length: n }, (_, k) => {
    const a = k % 2 ? 'C' : 'F', o = a === 'F' ? 'C' : 'F';
    return { law: law('c' + k, Object.fromEntries(parties.map((p, i) => [p, k < agree[i] ? a : o]))), a };
  });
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

/* ---------- O teu percurso ---------- */
const { duelPts, duelScoreOf, pooledOf, shortlistOf, nearTop, certaintyOf, authorsOf } = S;
const duel = (a, b, pick) => ({ a, b, pick });

test('duelPts: preferred the same law = 2, same on both = 1, preferred the other = 0', () => {
  const x = law('x', { A: 'F', B: 'A', C: 'C', D: 'F', E: 'C' }), y = law('y', { A: 'C', B: 'C', C: 'F', D: 'F', E: 'A' });
  const d = duel(x, y, 'a');
  assert.equal(duelPts(d, 'A'), 2); // F over C
  assert.equal(duelPts(d, 'B'), 2); // abstenção over contra
  assert.equal(duelPts(d, 'C'), 0); // preferred the other
  assert.equal(duelPts(d, 'D'), 1); // the same on both
  assert.equal(duelPts(d, 'E'), 0); // contra here, abstenção there
  assert.equal(duelPts(duel(x, y, 'b'), 'C'), 2); // the pick decides which side is "yours"
});

test('duelPts: no pick, or no clear position on either law, counts nothing', () => {
  const x = law('x', { A: 'F', B: 'X' }), y = law('y', { A: 'C', B: 'C' });
  assert.equal(duelPts(duel(x, y, null), 'A'), null);
  assert.equal(duelPts(duel(x, y, 'a'), 'B'), null);
  assert.equal(duelPts(duel(x, y, 'a'), 'Z'), null);
});

test('pooledOf: cards and duels add up on the same 2-point scale, no other weight', () => {
  const c = { law: law('c', { A: 'F', B: 'C' }), a: 'F' };
  const d = duel(law('x', { A: 'C', B: 'F' }), law('y', { A: 'F', B: 'C' }), 'a');
  assert.deepEqual(duelScoreOf(['A', 'B'], [d]).B, { s: 2, m: 2, pct: 100 });
  const p = pooledOf(['A', 'B'], [c], [d]);
  assert.deepEqual(p.A, { s: 2, m: 4, pct: 50 });
  assert.deepEqual(p.B, { s: 2, m: 4, pct: 50 });
});

test('shortlistOf: top n plus everyone tied with the last, unmeasured parties out', () => {
  const sc = (pcts) => Object.fromEntries(pcts.map((v, i) => [P[i], { s: 0, m: v === null ? 0 : 1, pct: v }]));
  assert.deepEqual(shortlistOf(P, sc([90, 80, 70, 60, 50, 40, 30]), 5), ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(shortlistOf(P, sc([90, 80, 70, 60, 50, 50, 30]), 5), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(shortlistOf(P, sc([90, null, 70, null, null, null, null]), 5), ['A', 'C']);
});

test('nearTop: within 5 points of the best counts as agreeing; null when not measured', () => {
  const sc = { A: { s: 0, m: 1, pct: 70 }, B: { s: 0, m: 1, pct: 65 }, C: { s: 0, m: 1, pct: 64 }, D: { s: 0, m: 0, pct: null } };
  assert.equal(nearTop(sc, 'A'), true); assert.equal(nearTop(sc, 'B'), true);
  assert.equal(nearTop(sc, 'C'), false); assert.equal(nearTop(sc, 'D'), null);
});

test('certaintyOf: firme / boa / dividida / pouca, and a tied final is always dividida', () => {
  const c = (cartas, duelos, linhas, final) => ({ cartas, duelos, linhas, final });
  assert.equal(certaintyOf(c(true, true, true, true), false).level, 'firme');
  assert.equal(certaintyOf(c(true, false, true, true), false).level, 'boa');
  assert.equal(certaintyOf(c(false, false, true, true), false).level, 'dividida');
  assert.equal(certaintyOf(c(true, null, null, true), false).level, 'pouca');
  assert.equal(certaintyOf(c(true, null, true, true), false).level, 'firme');
  assert.equal(certaintyOf(c(true, true, true, true), true).level, 'dividida');
});

test('authorsOf: who wrote what you agreed with (cards «concordo» and duels won), co-authors counted each', () => {
  const ans = [{ law: { ...law('1', {}), auth: 'PS' }, a: 'F' }, { law: { ...law('2', {}), auth: 'CH' }, a: 'C' }, { law: { ...law('3', {}), auth: 'PS, L' }, a: 'F' }];
  const d = [duel({ ...law('4', {}), auth: 'IL' }, { ...law('5', {}), auth: 'CH' }, 'a')];
  assert.deepEqual(authorsOf(ans, d, 'yes'), [{ auth: 'PS', n: 2 }, { auth: 'IL', n: 1 }, { auth: 'L', n: 1 }]);
  assert.deepEqual(authorsOf(ans, d, 'no'), [{ auth: 'CH', n: 2 }]);
});

test('cardQuotas: 12 cards shared by theme rank — 12 / 7 5 / 6 3 3, always the whole total', () => {
  assert.deepEqual(S.cardQuotas(1, 12), [12]);
  assert.deepEqual(S.cardQuotas(2, 12), [7, 5]);
  assert.deepEqual(S.cardQuotas(3, 12), [6, 3, 3]);
  for (const n of [1, 2, 3]) for (const t of [7, 9, 10, 12, 13]) assert.equal(S.cardQuotas(n, t).reduce((a, b) => a + b, 0), t);
});

test('themeBehind: the theme furthest below its quota; the higher ranked on a tie; -1 when all met', () => {
  assert.equal(S.themeBehind([6, 3, 3], [0, 0, 0]), 0);
  assert.equal(S.themeBehind([6, 3, 3], [4, 0, 0]), 1);
  assert.equal(S.themeBehind([6, 3, 3], [6, 3, 2]), 2);
  assert.equal(S.themeBehind([6, 3, 3], [6, 3, 3]), -1);
});

test('themeBreakdown: each theme scored on its own cards; no leader under MIN_THEME answers', () => {
  const t1 = (id, v) => ({ ...all(id, v), theme: 'x' }), t2 = (id, v) => ({ ...all(id, v), theme: 'y' });
  const ans = [
    ...[1, 2, 3].map(k => ({ law: t1('a' + k, ['F', 'C']), a: 'F' })),   // theme x: A agrees, B opposes
    ...[1, 2].map(k => ({ law: t2('b' + k, ['C', 'F']), a: 'F' }))       // theme y: only 2 answers
  ];
  const [x, y] = S.themeBreakdown(['A', 'B'], ans, [{ key: 'x', has: l => l.theme === 'x' }, { key: 'y', has: l => l.theme === 'y' }]);
  assert.equal(x.n, 3); assert.equal(x.measured, true); assert.deepEqual(x.leaders, ['A']); assert.equal(x.sc.A.pct, 100); assert.equal(x.sc.B.pct, 0);
  assert.equal(y.n, 2); assert.equal(y.measured, false); assert.deepEqual(y.leaders, []);
});

test('agreements: only 2-point cards, important ones first, then the newest', () => {
  const l = (id, v, d) => all(id, v, d);
  const ans = [
    { law: l('old', ['F'], '2026-01-01'), a: 'F' }, { law: l('new', ['F'], '2026-03-01'), a: 'F' },
    { law: l('imp', ['F'], '2026-02-01'), a: 'F', double: true }, { law: l('opp', ['C'], '2026-04-01'), a: 'F' }, { law: l('sk', ['F'], '2026-05-01'), a: 'skip' }
  ];
  assert.deepEqual(S.agreements('A', ans).map(x => x.law.id), ['imp', 'new', 'old']);
});

test('a card marked important counts double in the score', () => {
  const sc = scoreOf(['A'], [{ law: all('1', ['F']), a: 'F', double: true }, { law: all('2', ['C']), a: 'F' }]);
  assert.deepEqual(base(sc.A), { s: 4, m: 6, pct: 67 });
});

// F4 · small samples: «1 de 1» is a count, not a percentage; it never outranks «5 de 6».
test('shown(): under 3 counted cards it is the count only; from 3 it carries the percentage', async () => {
  const S = await importTs('src/app/features/vota-tu/scoring.ts');
  assert.deepEqual(S.shown({ s: 2, m: 2, pct: 100 }), { text: '2 de 2', pct: null, few: true });
  assert.deepEqual(S.shown({ s: 11, m: 14, pct: 79 }), { text: '11 de 14', pct: 79, few: false });
  assert.deepEqual(S.shown({ s: 0, m: 0, pct: null }), { text: '—', pct: null, few: true });
  assert.equal(S.shownLine({ s: 2, m: 2, pct: 100 }), 'poucas respostas (2 de 2)');
  assert.equal(S.shownLine({ s: 11, m: 14, pct: 79 }), '79%');
  assert.equal(S.shownLine({ s: 0, m: 0, pct: null }), '—');
  assert.ok(S.rankKey({ s: 10, m: 12, pct: 83 }) > S.rankKey({ s: 2, m: 2, pct: 100 }), '«5 de 6» must beat «1 de 1»');
});

// F9 · «onde votou contra ti» never lists a law the party itself signed.
test('disagreements: a law the party signed is left out', () => {
  const own = { ...law('own', { A: 'C' }, '2026-05-01'), auth: 'A, B' }, other = law('other', { A: 'C' }, '2026-04-01');
  assert.deepEqual(disagreements('A', [{ law: own, a: 'F' }, { law: other, a: 'F' }]).map(x => x.law.id), ['other']);
});

// Units: a candidacy of several groups (AD) is one place whose points are its groups' added up.
test('a candidacy: joined position, pooled points, one share of a crossed line', () => {
  const ad = (psd, cds) => ({ ...law('x', { PSD: psd, 'CDS-PP': cds, AD: `${psd}|${cds}` }) });
  const { scoreOf, pts, crosses, crossShare } = S;
  // a candidacy counts ONCE per law, like a party (panel 2026-12-04: summing its groups made the AD swing ±2):
  // both voted like the reader: 2 of 2; they split (F and C against an F answer): 1 of 2, the same as an abstention
  assert.deepEqual(base(scoreOf(['AD'], [{ law: ad('F', 'F'), a: 'F' }]).AD), { s: 2, m: 2, pct: 100 });
  assert.deepEqual(base(scoreOf(['AD'], [{ law: ad('F', 'C'), a: 'F' }]).AD), { s: 1, m: 2, pct: 50 });
  assert.deepEqual(base(scoreOf(['AD'], [{ law: ad('F', 'C'), a: 'F' }, { law: ad('F', 'F'), a: 'F' }]).AD), { s: 3, m: 4, pct: 75 });
  // on the signed scale the AD moves exactly as far as a one-group party
  //
  const two = (adPos, chPos) => [{ law: { ...ad('F', 'F'), pos: { AD: adPos, CH: chPos } }, a: 'F' }, { law: { ...ad('C', 'C'), id: 'y', pos: { AD: 'C|C', CH: 'C' } }, a: 'C' }];
  assert.equal(S.netOf(scoreOf(['AD', 'CH'], two('F|F', 'F')).AD), S.netOf(scoreOf(['AD', 'CH'], two('F|F', 'F')).CH));
  assert.equal(S.netOf(scoreOf(['AD', 'CH'], two('F|F', 'F')).AD), 2);
  assert.equal(S.netOf(scoreOf(['AD', 'CH'], two('C|C', 'C')).AD), 0);
  assert.equal(pts('F', 'F|C'), 1);
  assert.equal(pts('F', 'F|F'), 2);
  assert.equal(pts('C', 'F|F'), 0);
  // a line the reader marked «F»: the groups that voted C crossed it, half of AD if one did
  assert.equal(crossShare('F', ad('C', 'F'), 'AD'), 0.5);
  assert.equal(crossShare('F', ad('C', 'C'), 'AD'), 1);
  assert.equal(crosses([{ law: ad('C', 'F'), mark: 'F' }, { law: ad('C', 'C'), mark: 'F' }], 'AD'), 1.5);
  // a one-group unit is exactly as before
  assert.deepEqual(base(scoreOf(['PS'], [{ law: law('y', { PS: 'F' }), a: 'F' }]).PS), { s: 2, m: 2, pct: 100 });
});

// F11 · the Funil's counters move during the card round: a party certain to miss the funnel greys out.
test('outOfReach: only a party that cannot reach the funnel with the cards left, never one that still can', () => {
  const mk = (s, m) => ({ s, m, pct: Math.round(100 * s / m) });
  const answers = [{ law: law('1', { A: 'F', B: 'F', C: 'F', D: 'C', E: 'C', F: 'C', G: 'C' }), a: 'F' }];
  const ps = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  // 1 card answered, 9 left: nobody can be sure yet (2 points of 20 at most can still be made up)
  assert.deepEqual(S.outOfReach(ps, answers, 9, 5), []);
  // no card left: the two with 0 are out of a funnel of 5 with 3 others at 100%... A,B,C = 100%, D..G = 0%: 5th best is 0%, nobody is below it
  assert.deepEqual(S.outOfReach(ps, answers, 0, 3), ['D', 'E', 'F', 'G']);
  assert.deepEqual(S.outOfReach(['A', 'B'], answers, 0, 5), [], 'a field no bigger than the funnel keeps everyone');
  void mk;
});

test('surpriseOf: a line only for odd votes, never a «todos» over a party with no position, counts in play when not all play', () => {
  const S2 = S;
  assert.equal(S2.surpriseOf('F', ['F', 'F', 'F', 'F'], true), 'Todos os partidos votaram como tu.');
  assert.equal(S2.surpriseOf('F', ['F', 'F', 'F'], false), 'Os 3 em jogo votaram como tu.');
  assert.equal(S2.surpriseOf('F', ['C', 'C', 'C', 'C'], true), 'Todos os partidos votaram ao contrário de ti.');
  assert.equal(S2.surpriseOf('F', ['C', 'A', 'C', 'C'], true), 'Ficaste sozinho: nenhum partido votou como tu.');
  assert.equal(S2.surpriseOf('F', ['F', 'C', 'A', 'C'], true), 'Só um partido votou como tu.');
  assert.equal(S2.surpriseOf('F', ['F', 'F', 'F', 'C'], true), 'Todos menos um votaram como tu.');
  assert.equal(S2.surpriseOf('F', ['F', 'F', 'C', 'C'], true), null, 'ordinary');
  // An absent or split party has no position: no «todos» claim, but «só um» still holds.
  assert.equal(S2.surpriseOf('F', ['F', 'F', 'F', 'X'], true), null);
  assert.equal(S2.surpriseOf('F', ['F', 'F', 'F', 'M'], true), null);
  assert.equal(S2.surpriseOf('F', ['F', 'C', 'C', null], true), 'Só um partido votou como tu.');
  // A candidacy of two groups counts as «como tu» only when both are; half and half is neither.
  assert.equal(S2.surpriseOf('F', ['F|F', 'F', 'F'], true), 'Todos os partidos votaram como tu.');
  assert.equal(S2.surpriseOf('F', ['F|C', 'C', 'C'], true), 'Ficaste sozinho: nenhum partido votou como tu.');
  // Abstaining is never «ao contrário»; skip and fewer than 3 positions say nothing.
  assert.equal(S2.surpriseOf('A', ['F', 'F', 'C'], true), 'Ficaste sozinho: nenhum partido votou como tu.');
  assert.equal(S2.surpriseOf('skip', ['F', 'F', 'F'], true), null);
  assert.equal(S2.surpriseOf('F', ['F', 'F', null], true), null);
});

// Panel 2026-12-04 (Faz maioria): four bills on the apátrida statute, voted the same day in the same theme, filled one agenda.
// Two laws of one debate (same theme, same day) never share a deck, even when that leaves the deck short.
test('balancedDeck: never two laws of one debate, even when the deck comes out shorter', () => {
  const env = { byDate: (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id), cands: [] };
  const debate = ['a1', 'a2', 'a3', 'a4'].map(id => ({ ...law(id, { PS: 'F' }, '2026-01-09'), auth: id }));
  const other = [{ ...law('b', { PS: 'C' }, '2026-02-01'), auth: 'b', res: 'Rejeitado' }];
  const deck = S.balancedDeck(env, [...debate, ...other], 6, () => true);
  assert.equal(deck.length, 2);
  assert.equal(deck.filter(l => l.date === '2026-01-09').length, 1);
});

// «O mais importante» (owner 11-12-2026): the first theme takes the biggest share in every game (the Percurso's cardQuotas).
test('quotaDeal: the first theme gets the biggest share, interleaved, never short', () => {
  const items = [...Array.from({ length: 20 }, (_, i) => ({ id: 'a' + i, r: 0 })), ...Array.from({ length: 20 }, (_, i) => ({ id: 'b' + i, r: 1 })), ...Array.from({ length: 20 }, (_, i) => ({ id: 'c' + i, r: 2 }))];
  const deal = (ok, m) => items.filter(ok).slice(0, m);
  const d3 = S.quotaDeal(10, 3, x => x.r, deal), by = r => d3.filter(x => x.r === r).length;
  assert.deepEqual([by(0), by(1), by(2)], [5, 3, 2]);
  assert.equal(d3[0].r, 0, 'the first card is from the first theme');
  assert.ok(!d3.slice(0, 3).every(x => x.r === 0), 'interleaved, not one block');
  const d2 = S.quotaDeal(10, 2, x => x.r, deal);
  assert.deepEqual([d2.filter(x => x.r === 0).length, d2.filter(x => x.r === 1).length], [6, 4]);
  // A theme with only 1 law gives its place back: still 10 cards.
  const thin = items.filter(x => x.r !== 1 || x.id === 'b0'), dt = S.quotaDeal(10, 3, x => x.r, (ok, m) => thin.filter(ok).slice(0, m));
  assert.equal(dt.length, 10); assert.equal(new Set(dt.map(x => x.id)).size, 10);
  assert.equal(S.quotaDeal(8, 1, x => x.r, deal).length, 8);
});
test('openRanks: the themes still under their share', () => {
  assert.deepEqual(S.openRanks(10, 3, [0, 0, 0, 0, 0]), [1, 2]);
  assert.deepEqual(S.openRanks(10, 2, [0, 1, 1, 1, 1]), [0]);
  assert.deepEqual(S.openRanks(10, 2, [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]), []);
});

test('sharpSide / isSharp: a red line needs at least 2 parties on each side, read from the votes; abstention is on neither side; a split candidacy counts its share', () => {
  const { sharpSide, isSharp, isSharper, SHARP_MIN } = S;
  assert.equal(SHARP_MIN, 2);
  const lone = all('lone', ['F', 'F', 'F', 'F', 'F', 'F', 'C']);
  assert.equal(sharpSide(lone, P), 1); assert.equal(isSharp(lone, P), false);
  const two = all('two', ['F', 'F', 'F', 'A', 'A', 'C', 'C']);
  assert.equal(sharpSide(two, P), 2); assert.equal(isSharp(two, P), true); assert.equal(isSharper(two, P), false);
  const even = all('even', ['F', 'F', 'F', 'C', 'C', 'C', null]);
  assert.equal(isSharper(even, P), true);
  const abst = all('abst', ['F', 'F', 'A', 'A', 'A', 'A', 'C']);
  assert.equal(isSharp(abst, P), false, 'abstentions do not make a side');
  const split = law('split', { AD: 'F|C', B: 'C', C: 'F' });
  assert.equal(sharpSide(split, ['AD', 'B', 'C']), 1.5);
  assert.equal(isSharp(law('small', { A: 'F', B: 'C', C: 'C' }), ['A', 'B', 'C']), true, 'a field of 3 asks one on each side');
});
