import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «Caso aberto · O quadro» rules (Máscaras Fora plan §11): four fixed suspects that are candidacies (AD once), nine pieces of evidence,
 * the guards on Government bills, the clue, the closing sentence about the reader's wishes, the accusation and the quick mode.
 */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const Q = await importTs('src/app/features/vota-tu/quem.ts');
const K = await importTs('src/app/features/vota-tu/candidaturas.ts');
const T = await importTs('src/app/features/vota-tu/plain-title.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json'), cf = read('candidaturas.json');
const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
const data = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, l => T.isPlayable(l, resumos.items[l.iniId], PL), cf.candidaturas);
const cands = cf.candidaturas, codes = cands.map(c => c.code), laws = data.all.filter(l => T.isPlayable(l, resumos.items[l.iniId], PL));
const owner = l => K.candOfAuthors(cands, l.auth.split(', '));
const gov = K.governmentOf(cands);
const all = () => true;
const by = Q.billsByOwner(laws, owner, all);

const law = (id, auth, o = {}) => ({ id, auth, pos: o.pos ?? {}, date: o.date ?? '2026-05-01', res: o.res ?? 'Aprovado', end: o.end ?? null, stage: '', theme: 't', title: o.title ?? id, num: '', note: null, phase: null, solo: null, link: '', iniId: id });

test('isBlocked: a title that names the Government, the State Budget and the Grandes Opções are never evidence', () => {
  assert.equal(Q.isBlocked('Autoriza o Governo a alterar o IRS'), true);
  assert.equal(Q.isBlocked('Orçamento do Estado para 2027'), true);
  assert.equal(Q.isBlocked('Aprova a Lei das Grandes Opções para 2026-2029'), true);
  assert.equal(Q.isBlocked('Altera o Código do IVA'), false);
});

test('billsByOwner (real pool): no blocked bill, one owner each, and AD collects the Government\'s bills', () => {
  for (const [c, ls] of by) for (const l of ls) { assert.equal(owner(l), c); assert.ok(!Q.isBlocked(l.title), l.title); }
  assert.ok(by.get(gov).some(Q.isGovBill), 'AD has Government bills');
  assert.ok(by.get(gov).some(l => !Q.isGovBill(l)), 'AD has its own bills');
  assert.ok(!by.has('PSD') && !by.has('CDS-PP'), 'no group is an owner');
});

test('chooseSuspects: four candidacies with enough bills, the same four for one seed, never a group of AD', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = Q.chooseSuspects(by, codes, seed);
    assert.equal(s.length, Q.N_SUS);
    assert.equal(new Set(s).size, Q.N_SUS);
    for (const c of s) { assert.ok(codes.includes(c)); assert.ok(by.get(c).length >= Q.MIN_BILLS); }
    assert.deepEqual(s, Q.chooseSuspects(by, codes, seed));
  }
  assert.notDeepEqual(Q.chooseSuspects(by, codes, 1), Q.chooseSuspects(by, codes, 2).slice(0, 4).reverse());
  assert.equal(Q.daySeed('2026-11-16') === Q.daySeed('2026-11-17'), false);
});

test('dealCase (real pool): at most 3 a suspect, at most one law each, every bill once, authors right, AD alternates', () => {
  const sus = [gov, ...codes.filter(c => c !== gov && by.get(c)?.length >= 3).slice(0, 3)];
  for (let seed = 1; seed <= 40; seed++) {
    const ev = Q.dealCase(by, sus, seed, new Set(), gov);
    assert.ok(ev.length >= 6 && ev.length <= Q.N_CASE, `seed ${seed}: ${ev.length}`);
    assert.equal(new Set(ev.map(e => e.law.id)).size, ev.length);
    for (const c of sus) {
      const mine = ev.filter(e => e.who === c);
      assert.ok(mine.length <= Q.PER_SUS);
      assert.ok(mine.filter(e => e.law.end === 'publicada').length <= 1, `${c} has two laws (seed ${seed})`);
    }
    for (const e of ev) { assert.equal(owner(e.law), e.who); assert.ok(!Q.isBlocked(e.law.title)); assert.ok(sus.includes(e.who)); }
    const g = ev.filter(e => e.who === gov);
    // AD has both kinds in the pool: with two or more picks, both kinds are in the case (own first, then a Government bill).
    if (g.length >= 2) assert.ok(g.some(e => Q.isGovBill(e.law)) && g.some(e => !Q.isGovBill(e.law)), `AD mixes own and Government bills (seed ${seed})`);
  }
});

test('dealCase: bills this browser has not seen come first; a short pool gives a smaller case, never a crash', () => {
  const mk = c => [1, 2, 3, 4].map(i => law(`${c}${i}`, c, { date: `2026-0${i}-01`, res: 'Rejeitado' }));
  const m = new Map([['A', mk('A')], ['B', mk('B')], ['C', mk('C')], ['D', mk('D')]]);
  const first = Q.dealCase(m, ['A', 'B', 'C', 'D'], 3, new Set(), null).map(e => e.law.id);
  const next = Q.dealCase(m, ['A', 'B', 'C', 'D'], 3, new Set(first), null).map(e => e.law.id);
  assert.equal(first.length, 9);
  assert.ok(next.filter(id => first.includes(id)).length <= 4, 'only what could not be avoided repeats');
  const tiny = new Map([['A', mk('A').slice(0, 3)], ['B', mk('B').slice(0, 3)]]);
  assert.equal(Q.dealCase(tiny, ['A', 'B'], 1, new Set(), null).length, 6);
});

test('eliminated: only a suspect whose every group voted against, never the author; on the real pool never the real author', () => {
  const l = law('x', 'PS', { pos: { PS: 'F', BE: 'C', AD: 'C|C', CH: 'F|C', L: 'A' } });
  assert.deepEqual(Q.eliminated(l, ['PS', 'BE', 'AD', 'CH', 'L'], 'PS'), ['BE', 'AD']);
  assert.deepEqual(Q.eliminated(l, ['PS', 'BE'], 'BE'), [], 'the author is never removed, whatever the file says');
  assert.deepEqual(Q.eliminated(l, ['PS', 'BE', 'AD'], 'PS'), ['BE'], 'a clue never leaves only one suspect');
  let checked = 0, bad = [];
  for (const [c, ls] of by) for (const e of ls) { checked++; if (Q.eliminated(e, codes, c).includes(c)) bad.push(e.id); if (e.pos[c] === 'C') bad.push('author voted against: ' + e.id); }
  assert.ok(checked > 100);
  assert.deepEqual(bad.filter(x => x.startsWith('author')).length, 0, 'an author never voted against its own bill: ' + bad.slice(0, 3));
});

test('points: right 2, sure double, wrong sure −2, never below zero, accusation 3', () => {
  assert.equal(Q.roundPoints(true, false), 2);
  assert.equal(Q.roundPoints(true, true), 4);
  assert.equal(Q.roundPoints(false, true), -2);
  assert.equal(Q.roundPoints(false, false), 0);
  assert.equal(Q.total([{ who: 'A', guess: 'B', sure: true }, { who: 'A', guess: 'A', sure: false }, { who: 'A', guess: 'A', sure: true }]), 6);
  assert.equal(Q.accusePoints(true), Q.ACCUSE);
  assert.equal(Q.maxBase(9), 9 * Q.BASE + Q.ACCUSE);
});

test('the closing sentence, on a scripted game with known answers (the plan\'s example)', () => {
  const sus = ['PS', 'CH', 'L', 'IL'];
  const L = (who, want, guess) => ({ law: law(`${who}${Math.random()}`, who), who, want, guess, sure: false });
  const log = [L('CH', true, 'PS'), L('CH', true, 'PS'), L('CH', true, 'PS'), L('PS', true, 'PS'), L('L', true, 'CH'), L('IL', false, 'IL'), L('L', false, 'L'), L('PS', false, 'CH')];
  const c = Q.closingOf(log, sus);
  assert.equal(c.wanted, 5);
  assert.deepEqual(c.guessed, { code: 'PS', n: 4 });
  assert.deepEqual(c.top, ['CH']);
  const s = Q.sentenceOf(c, 8);
  assert.equal(s.head, 'Querias 5 propostas. Achavas que 4 eram do PS.');
  assert.equal(s.truth, 'Eram: 3 do CH, 1 do PS, 1 do L.');
  const acc = Q.accusationOf(c, 'PS');
  assert.equal(acc.right, false);
  assert.equal(acc.line, 'Acusaste o PS. A maior parte das propostas que querias, contando a parte de cada suspeito: CH.');
  assert.equal(Q.accusationOf(c, 'CH').right, true);
  assert.equal(Q.accusePoints(Q.accusationOf(c, 'CH').right), 3);
});

test('the closing counts the share of the bills of each suspect: 2 of 2 beats 3 of 4 (the panel: everything wanted no longer crowns the one dealt most)', () => {
  const sus = ['PS', 'CH'];
  const x = (who, want) => ({ law: law(who + Math.random(), who), who, want, guess: null, sure: false });
  const c = Q.closingOf([x('PS', true), x('PS', true), x('PS', true), x('PS', false), x('CH', true), x('CH', true)], sus);
  assert.deepEqual(c.top, ['CH']);
  const all = Q.closingOf([x('PS', true), x('PS', true), x('PS', true), x('CH', true), x('CH', true)], sus);
  assert.deepEqual(all.top.sort(), ['CH', 'PS']);
});

test('the closing: nothing wanted says so and has no accusation; a tie names both and either is right', () => {
  const sus = ['PS', 'CH'];
  const none = Q.closingOf([{ law: law('a', 'PS'), who: 'PS', want: false, guess: 'PS', sure: false }], sus);
  assert.equal(Q.sentenceOf(none, 9).head, 'Não querias nenhuma das 9.');
  assert.equal(Q.accusationOf(none, 'PS'), null);
  const tie = Q.closingOf([{ law: law('a', 'PS'), who: 'PS', want: true, guess: 'CH', sure: false }, { law: law('b', 'CH'), who: 'CH', want: true, guess: 'CH', sure: false }], sus);
  assert.deepEqual(tie.top, ['PS', 'CH']);
  assert.equal(Q.accusationOf(tie, 'CH').right, true);
  assert.match(Q.accusationOf(tie, 'PS').line, /PS e CH \(empate\)/);
  assert.equal(Q.sentenceOf(tie, 9).head.includes('%'), false, 'counts only, never a percentage');
});

test('trioFor: one bill of the target and two of two other suspects, none used before', () => {
  const mk = c => [1, 2, 3].map(i => law(`${c}${i}`, c, { date: `2026-0${i}-01` }));
  const m = new Map([['A', mk('A')], ['B', mk('B')], ['C', mk('C')], ['D', mk('D')]]), sus = ['A', 'B', 'C', 'D'];
  const t = Q.trioFor(m, sus, 'A', new Set(['A3']), new Set(), 5);
  assert.equal(t.options.length, 3);
  assert.equal(t.options.filter(l => l.auth === 'A').length, 1);
  assert.equal(new Set(t.options.map(l => l.auth)).size, 3);
  assert.ok(!t.options.some(l => l.id === 'A3'));
  assert.equal(Q.trioFor(m, sus, 'A', new Set(['A1', 'A2', 'A3']), new Set(), 5), null);
  // Two suspects (the reader played with two): two options, one of each.
  const two = Q.trioFor(new Map([['A', mk('A')], ['B', mk('B')]]), ['A', 'B'], 'A', new Set(), new Set(), 5);
  assert.equal(two.options.length, 2); assert.deepEqual(two.options.map(l => l.auth).sort(), ['A', 'B']);
  assert.equal(Q.trioFor(new Map([['A', mk('A')]]), ['A'], 'A', new Set(), new Set(), 5), null);
});

test('dealCase: with fewer suspects each brings more bills, so the case keeps its length', () => {
  const mk = c => [1, 2, 3, 4, 5, 6].map(i => law(`${c}${i}`, c, { date: `2026-0${i}-01` }));
  const ev = Q.dealCase(new Map([['A', mk('A')], ['B', mk('B')]]), ['A', 'B'], 7, new Set(), null);
  assert.equal(ev.length, Q.N_CASE); assert.ok(ev.filter(e => e.who === 'A').length >= 4 && ev.filter(e => e.who === 'B').length >= 4);
  assert.equal(Q.MIN_SUS, 2);
});

test('agreeOf, remember and rankOf', () => {
  assert.deepEqual(Q.agreeOf(['x', 'y', 'z', 'w'], { x: true, y: false, z: true }, { x: true, y: true, w: false }), { both: 2, same: 1 });
  assert.deepEqual(Q.remember(['a', 'b', 'c'], ['b', 'd']), ['a', 'c', 'b', 'd']);
  assert.deepEqual(Q.remember(['a', 'b', 'c'], ['d', 'e'], 3), ['c', 'd', 'e']);
  const m = Q.maxBase(9);
  assert.deepEqual([0, .35, .6, .85].map(r => Q.rankOf(Math.ceil(m * r), m).level), [0, 1, 2, 3]);
  assert.equal(Q.rankOf(0, m).title, 'Principiante');
});

test('ranAs: PCP ran as CDU, nobody else has a second name, AD stays AD', () => {
  const by = Object.fromEntries(cands.map(c => [c.code, K.ranAs(c)]));
  assert.equal(by.PCP, 'CDU');
  for (const c of codes.filter(x => x !== 'PCP')) assert.equal(by[c], null, c);
  assert.equal(K.ranAs(undefined), null);
});

test('dealCase: no two bills of one subject in a case when the pool allows it; a short pool still fills', () => {
  // Suspects A..D each have 3 funeral-style twins first, then 3 distinct bills. The twin test says two bills of one "family" (title prefix) clash.
  const fam = l => l.title.split('-')[0];
  const twin = (a, b) => fam(a) === fam(b);
  const mk = (c, k, f) => law(`${c}${k}`, c, { title: `${f}-${c}${k}`, date: `2026-0${9 - k}-01` });
  const m = new Map(['A', 'B', 'C', 'D'].map(c => [c, [mk(c, 1, 'funeral'), mk(c, 2, 'funeral'), mk(c, 3, 'funeral'), mk(c, 4, `x${c}`), mk(c, 5, `y${c}`), mk(c, 6, `z${c}`)]]));
  for (let seed = 1; seed <= 20; seed++) {
    const ev = Q.dealCase(m, ['A', 'B', 'C', 'D'], seed, new Set(), null, 9, 3, twin);
    const fams = ev.map(e => fam(e.law));
    assert.equal(fams.filter(f => f === 'funeral').length, 1, `one funeral bill at most: ${fams.join()}`);
    assert.equal(ev.length, 9);
  }
  const short = new Map([['A', [mk('A', 1, 'funeral'), mk('A', 2, 'funeral'), mk('A', 3, 'funeral')]], ['B', [mk('B', 1, 'funeral'), mk('B', 2, 'funeral'), mk('B', 3, 'funeral')]]]);
  assert.ok(Q.dealCase(short, ['A', 'B'], 1, new Set(), null, 6, 3, twin).length >= 4, 'a short pool repeats rather than shrinks to nothing');
});
