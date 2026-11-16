import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const D = await importTs('src/app/features/vota-tu/dossier.ts');
const S = await importTs('src/app/features/vota-tu/scoring.ts');
const { activityOf, afterInitiative, wantOf, combine, pickWants } = D;
const { outcomeOf, proposedBy, votedAgainst, spreadPick, tally, againstIt, proposalsFor, sameVote, companyOf, governoSupport, reactionsFor, afterDossier, reactionsNeeded } = D;

/** A law: authors, position per party, result, how it ended, theme, day. */
const law = (id, auth, pos = {}, o = {}) => ({ id, auth, pos, date: o.date ?? '2026-05-01', res: o.res ?? 'Aprovado', end: o.end ?? null, stage: '', theme: o.theme ?? 't', title: id, num: '', note: null, phase: null, solo: null, link: '', iniId: id });
const all = () => true;

test('outcomeOf: published = lei, rejected on the first vote or later = caiu, the rest on its way', () => {
  assert.equal(outcomeOf(law('1', 'PS', {}, { end: 'publicada' })), 'lei');
  assert.equal(outcomeOf(law('2', 'PS', {}, { res: 'Rejeitado', end: 'rejeitada' })), 'caiu');
  assert.equal(outcomeOf(law('3', 'PS', {}, { res: 'Rejeitado' })), 'caiu');
  assert.equal(outcomeOf(law('4', 'PS', {}, { end: 'rejeitada' })), 'caiu');
  assert.equal(outcomeOf(law('5', 'PS', {})), 'curso');
});

test('proposedBy / votedAgainst: authors split on «, », newest first, only the reader\'s themes', () => {
  const L = [law('a', 'PS, BE', {}, { date: '2026-01-01' }), law('b', 'PS', {}, { date: '2026-03-01' }), law('c', 'PSD', { PS: 'C' }, { date: '2026-02-01' }), law('d', 'PSD', { PS: 'F' }), law('e', 'PS', { PS: 'C' }), law('f', 'BE', { PS: 'C' }, { theme: 'x' })];
  assert.deepEqual(proposedBy(L, 'PS', all).map(l => l.id), ['e', 'b', 'a']);
  assert.deepEqual(proposedBy(L, 'BE', l => l.theme === 't').map(l => l.id), ['a']);
  // its own law is never «voted against», and a law outside the themes is left out
  assert.deepEqual(votedAgainst(L, 'PS', l => l.theme === 't').map(l => l.id), ['c']);
  assert.deepEqual(votedAgainst(L, 'PS', all).map(l => l.id), ['f', 'c']);
});

test('spreadPick: one of each outcome first, then the newest left, newest first in the end', () => {
  const L = [law('1', 'A', {}, { end: 'publicada', date: '2026-01-01' }), law('2', 'A', {}, { res: 'Rejeitado', date: '2026-02-01' }), law('3', 'A', {}, { date: '2026-03-01' }), law('4', 'A', {}, { date: '2026-04-01' }), law('5', 'A', {}, { end: 'publicada', date: '2026-05-01' })];
  assert.deepEqual(spreadPick(L, 3).map(l => l.id), ['5', '4', '2']);
  assert.deepEqual(spreadPick(L, 2).map(l => l.id), ['5', '2']);
  assert.deepEqual(spreadPick(L.slice(0, 1), 3).map(l => l.id), ['1']);
  assert.deepEqual(tally(L), { lei: 2, caiu: 1, curso: 2 });
});

test('againstIt: the parties that voted against, never the ones that wrote it', () => {
  const l = law('1', 'PS', { PS: 'C', PSD: 'C', CH: 'F', BE: 'C' });
  assert.deepEqual(againstIt(l, ['PSD', 'CH', 'PS', 'BE']), ['PSD', 'BE']);
});

test('proposalsFor: tops up from other themes only when fewer than two in the reader\'s themes', () => {
  const L = [law('1', 'PS', {}, { theme: 'a' }), law('2', 'PS', {}, { theme: 'b', date: '2026-02-01' }), law('3', 'PS', {}, { theme: 'b', date: '2026-03-01' })];
  const r = proposalsFor(L, 'PS', l => l.theme === 'a');
  assert.deepEqual(r.items.map(i => [i.law.id, i.other]), [['1', false], ['3', true]]);
  assert.equal(r.inThemes.length, 1);
  const two = proposalsFor([law('1', 'PS', {}, { theme: 'a' }), law('2', 'PS', {}, { theme: 'a' }), law('3', 'PS', {}, { theme: 'b' })], 'PS', l => l.theme === 'a');
  assert.deepEqual(two.items.map(i => i.other), [false, false]);
  assert.equal(proposalsFor([], 'PS', all).items.length, 0);
});

test('sameVote / companyOf: the share of laws with the same position, only with enough laws in common', () => {
  const L = Array.from({ length: 10 }, (_, i) => law('l' + i, 'X', { A: 'F', B: i < 8 ? 'F' : 'C', C: i < 2 ? 'F' : 'C', D: i < 3 ? 'F' : null }));
  assert.deepEqual(sameVote(L, 'A', 'B', all), { pct: 80, n: 10 });
  assert.deepEqual(sameVote(L, 'A', 'D', all), { pct: null, n: 3 }); // 3 in common: not enough to say
  const c = companyOf(L, 'A', ['A', 'B', 'C', 'D'], all);
  assert.deepEqual(c.close.map(x => [x.p, x.pct]), [['B', 80], ['C', 20]]);
  assert.equal(c.far, null); // fewer than three parties could be measured
  const c4 = companyOf(L, 'A', ['A', 'B', 'C', 'E'], all);
  assert.deepEqual(c4.close.map(x => x.p), ['B', 'C']);
});

test('governoSupport: the Government\'s proposals with a position, and how many it voted for', () => {
  const L = [law('1', 'Governo', { PS: 'F' }), law('2', 'Governo', { PS: 'C' }), law('3', 'Governo', { PS: null }), law('4', 'PSD', { PS: 'F' }), law('5', 'Governo', { PS: 'A' }, { theme: 'x' })];
  assert.deepEqual(governoSupport(L, 'PS', l => l.theme === 't'), { n: 2, yes: 1 });
  assert.deepEqual(governoSupport(L, 'PS', all), { n: 3, yes: 1 });
});

test('afterDossier: two finalists both stay; of three, only a strictly lowest leaves', () => {
  assert.deepEqual(afterDossier(['A', 'B'], { A: 0, B: 1 }), { keep: ['A', 'B'], out: [] });
  assert.deepEqual(afterDossier(['A', 'B', 'C'], { A: 1, B: 0.5, C: 0 }), { keep: ['A', 'B'], out: ['C'] });
  assert.deepEqual(afterDossier(['A', 'B', 'C'], { A: 1, B: 0.5, C: 0.5 }), { keep: ['A', 'B', 'C'], out: [] });
  assert.deepEqual(afterDossier(['A', 'B', 'C'], { A: 0.5, B: 0.5, C: 0.5 }), { keep: ['A', 'B', 'C'], out: [] });
  assert.deepEqual(afterDossier(['A', 'B', 'C'], { A: 1, B: 1, C: null }), { keep: ['A', 'B'], out: ['C'] }); // nothing counted = 0
});

test('reactionsFor / reactionsNeeded', () => {
  const items = [1, 2, 3].map(i => ({ law: law('x' + i, 'A'), other: false }));
  assert.deepEqual(reactionsFor(items, { x1: 'y', x2: 'n', x3: 'y', zz: 'y' }), { y: 2, n: 1, share: 2 / 3 });
  assert.deepEqual(reactionsFor(items, {}), { y: 0, n: 0, share: null });
  assert.equal(reactionsNeeded(items), 2); assert.equal(reactionsNeeded(items.slice(0, 1)), 1); assert.equal(reactionsNeeded([]), 0);
});

/* ---------- The funnel's filters (scoring.ts) ---------- */
const sc = o => Object.fromEntries(Object.entries(o).map(([p, pct]) => [p, { s: 0, m: 0, pct }]));

test('keepTop: the top n plus everyone tied with the last; nobody filtered when fewer than 3 are measured', () => {
  const P = ['A', 'B', 'C', 'D', 'E', 'F'];
  assert.deepEqual(S.keepTop(P, sc({ A: 90, B: 80, C: 70, D: 60, E: 50, F: 40 }), 4), ['A', 'B', 'C', 'D']);
  assert.deepEqual(S.keepTop(P, sc({ A: 90, B: 80, C: 70, D: 60, E: 60, F: 40 }), 4), ['A', 'B', 'C', 'D', 'E']); // a tie at the limit stays
  assert.deepEqual(S.keepTop(P, sc({ A: null, B: null, C: null, D: null, E: null, F: null }), 4), P);
  assert.deepEqual(S.keepTop(P, sc({ A: 90, B: 80, C: null, D: null, E: null, F: null }), 4), P);
  assert.deepEqual(S.keepTop(['A', 'B', 'C'], sc({ A: 90, B: 80, C: 70, D: 99 }), 2), ['A', 'B']); // only the parties asked about
});

test('finalistsOf: fewest red lines crossed, then most points, then file order; always n', () => {
  const lines = [{ law: law('1', 'X', { A: 'F', B: 'C', C: 'C', D: 'C' }), mark: 'F' }, { law: law('2', 'X', { A: 'F', B: 'F', C: 'F', D: 'F' }), mark: 'F' }];
  // line 1 is crossed by B, C and D (they voted against it); nobody crossed line 2
  assert.deepEqual(S.finalistsOf(['A', 'B', 'C', 'D'], lines, sc({ A: 50, B: 70, C: 90, D: 60 })), ['A', 'C', 'B']);
  assert.deepEqual(S.finalistsOf(['A', 'B', 'C', 'D'], [], sc({ A: 50, B: 70, C: 90, D: 60 })), ['C', 'B', 'D']);
  assert.deepEqual(S.finalistsOf(['A', 'B'], [], sc({ A: 50, B: 70 })), ['B', 'A']);
  assert.deepEqual(S.finalistsOf(['A', 'B', 'C'], [], sc({ A: 50, B: 50, C: 50 })), ['A', 'B', 'C']);
});

test('seatsIn: the district\'s total and each party\'s share of it', () => {
  const deps = [{ party: 'PS', district: 'Faro' }, { party: 'PS', district: 'Faro' }, { party: 'PSD', district: 'Faro' }, { party: 'PS', district: 'Beja' }];
  assert.deepEqual(D.seatsIn(deps, 'Faro'), { total: 3, by: { PS: 2, PSD: 1 } });
  assert.deepEqual(D.seatsIn(deps, 'Nowhere'), { total: 0, by: {} });
});

test('activityOf: laws written in the theme (co-authored too) and what became of them', () => {
  const L = [law('1', 'PS', {}, { end: 'publicada' }), law('2', 'PS, BE', {}, { res: 'Rejeitado' }), law('3', 'PSD', {}), law('4', 'PS', {}, { theme: 'x' })];
  assert.deepEqual(activityOf(L, 'PS', l => l.theme === 't'), { n: 2, lei: 1, caiu: 1, curso: 0 });
  assert.deepEqual(activityOf(L, 'BE', l => l.theme === 't'), { n: 1, lei: 0, caiu: 1, curso: 0 });
  assert.equal(activityOf(L, 'CH', all).n, 0);
});

test('afterInitiative: those with nothing in the main theme leave, but never below 3 and never when nobody is without', () => {
  assert.deepEqual(afterInitiative(['A', 'B', 'C', 'D'], { A: 3, B: 1, C: 2, D: 0 }), { keep: ['A', 'B', 'C'], out: ['D'] });
  assert.deepEqual(afterInitiative(['A', 'B', 'C', 'D'], { A: 3, B: 0, C: 2, D: 0 }), { keep: ['A', 'B', 'C', 'D'], out: [] });
  assert.deepEqual(afterInitiative(['A', 'B', 'C'], { A: 1, B: 1, C: 1 }), { keep: ['A', 'B', 'C'], out: [] });
});
test('wantOf: the share of its own proposals the reader wanted; co-written counts for each author; the Government counts for nobody', () => {
  const L = [law('a', 'PS'), law('b', 'PS, BE'), law('c', 'BE'), law('d', 'Governo'), law('e', 'PS')];
  const w = wantOf(L, { a: 'y', b: 'n', c: 'y', d: 'y' }, ['PS', 'BE', 'PSD']);
  assert.deepEqual(w.PS, { s: 1, m: 2, pct: 50 });
  assert.deepEqual(w.BE, { s: 1, m: 2, pct: 50 });
  // the Government's bill «d» does not count for any party, and an unanswered proposal («e») does not count at all
  assert.deepEqual(w.PSD, { s: 0, m: 0, pct: null });
});
test('wantOf: with the Government\'s groups given, its bills count for them (plan R5)', () => {
  const L = [law('d', 'Governo'), law('e', 'Governo'), law('f', 'PSD')];
  const w = wantOf(L, { d: 'y', e: 'n', f: 'y' }, ['PS', 'PSD', 'CDS-PP'], ['PSD', 'CDS-PP']);
  assert.deepEqual(w.PSD, { s: 2, m: 3, pct: 67 });
  assert.deepEqual(w['CDS-PP'], { s: 1, m: 2, pct: 50 });
  assert.deepEqual(w.PS, { s: 0, m: 0, pct: null });
});

test('combine: the two halves weigh the same; one half alone stands on its own', () => {
  const vote = { A: { s: 6, m: 10, pct: 60 }, B: { s: 8, m: 10, pct: 80 }, C: { s: 0, m: 0, pct: null } };
  const want = { A: { s: 2, m: 2, pct: 100 }, B: { s: 0, m: 0, pct: null }, C: { s: 1, m: 2, pct: 50 } };
  const c = combine(vote, want, ['A', 'B', 'C']);
  assert.equal(c.A.pct, 80);
  // B wrote nothing the reader saw: it is not pulled down for it
  assert.equal(c.B.pct, 80);
  assert.equal(c.C.pct, 50);
});

test('pickWants: one per party per round, main theme first, outcomes mixed, never the Government', () => {
  const L = [
    law('p1', 'PS', {}, { theme: 'big', end: 'publicada', date: '2026-01-01' }), law('p2', 'PS', {}, { theme: 'big', res: 'Rejeitado', date: '2026-02-01' }), law('p3', 'PS', {}, { theme: 'other' }),
    law('b1', 'BE', {}, { theme: 'other', res: 'Rejeitado' }), law('g1', 'Governo', {}, { theme: 'big' }), law('x1', 'CH', {}, { theme: 'none' })
  ];
  const big = l => l.theme === 'big', mine = l => l.theme === 'big' || l.theme === 'other';
  // round 1: PS gets its newest in the main theme (p2, rejected); BE only has the other theme; CH has nothing in the reader's themes
  assert.deepEqual(pickWants(L, ['PS', 'BE', 'CH'], big, mine, 2).map(l => l.id), ['p2', 'b1']);
  // round 2: two rejections already, so PS's published law comes before anything else
  assert.deepEqual(pickWants(L, ['PS', 'BE', 'CH'], big, mine, 3).map(l => l.id), ['p2', 'b1', 'p1']);
  assert.ok(!pickWants(L, ['PS', 'BE', 'CH'], big, mine, 10).some(l => l.auth === 'Governo' || l.id === 'x1'));
});
