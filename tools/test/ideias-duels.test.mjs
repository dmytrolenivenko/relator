import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';
import { readFileSync } from 'node:fs';

const S = await importTs('src/app/features/vota-tu/ideias/ideias-scoring.ts');
const { tally, leaders, rng, PHRASES_PER_PARTY, pairings, duelsPerTheme, pickDuels, duelAnswers, pickActsFor, readable, unusableTitle, buildActs } = S;
const real = JSON.parse(readFileSync(new URL('../../web/public/programas/ideias-frases.json', import.meta.url), 'utf8'));
const RP = real.parties.map(p => p.code);

test('pairings: every party in exactly 4 duels against 4 different parties; same seed same pairs, another seed other pairs', () => {
  for (const n of [5, 6, 7, 8]) {
    const ps = RP.slice(0, n), pairs = pairings(ps, 3);
    assert.equal(pairs.length, 2 * n);
    for (const p of ps) {
      const mine = pairs.filter(x => x.includes(p));
      assert.equal(mine.length, PHRASES_PER_PARTY, `${p} in ${n}`);
      assert.equal(new Set(mine.map(x => x.find(y => y !== p))).size, PHRASES_PER_PARTY, `${p} meets repeats in ${n}`);
    }
    assert.ok(pairs.every(([x, y]) => x !== y));
  }
  assert.deepEqual(pairings(RP, 3), pairings(RP, 3)); assert.notDeepEqual(pairings(RP, 3), pairings(RP, 4));
  assert.throws(() => pairings(RP.slice(0, 4), 1), /at least 5/);
});

test('duelsPerTheme: all duels placed, half and half for two, a half and two quarters for three', () => {
  assert.deepEqual(duelsPerTheme(1, 16), [16]); assert.deepEqual(duelsPerTheme(2, 16), [8, 8]); assert.deepEqual(duelsPerTheme(3, 16), [8, 4, 4]);
  for (const t of [1, 2, 3]) for (const d of [10, 14, 15, 16]) assert.equal(duelsPerTheme(t, d).reduce((x, y) => x + y, 0), d);
});

test('pickDuels (real cards): 16 duels, every party in 4, two parties and one theme per duel, no phrase twice, deterministic', () => {
  for (const themes of [['habitacao'], ['saude', 'justica'], ['trabalho', 'economia', 'ambiente'], ['defesa', 'externos']]) {
    const { duels, missing } = pickDuels(real.pledges, RP, themes, 11);
    assert.equal(duels.length, 16); assert.equal(missing.length, 0);
    for (const p of RP) assert.equal(duels.filter(d => d.a.party === p || d.b.party === p).length, 4, p);
    for (const d of duels) { assert.notEqual(d.a.party, d.b.party); assert.equal(d.a.theme, d.theme); assert.equal(d.b.theme, d.theme); }
    const ids = duels.flatMap(d => [d.a.id, d.b.id]); assert.equal(new Set(ids).size, ids.length);
    const per = duelsPerTheme(themes.length, 16); themes.forEach((t, i) => assert.equal(duels.filter(d => d.theme === t).length, per[i]));
    assert.deepEqual(pickDuels(real.pledges, RP, themes, 11).duels.map(d => d.id), duels.map(d => d.id));
  }
  assert.notDeepEqual(pickDuels(real.pledges, RP, ['saude'], 1).duels.map(d => d.id), pickDuels(real.pledges, RP, ['saude'], 2).duels.map(d => d.id));
});

test('pickDuels: whole sentences before those that start mid-list; a party with no phrase left in a theme is listed as missing', () => {
  const mk = (party, i, cont) => ({ id: `${party}${i}`, party, theme: 't', text: 'x', page: 1, ...(cont ? { cont: 1 } : {}) });
  const ps = ['A', 'B', 'C', 'D', 'E'];
  const all = ps.flatMap(p => [mk(p, 1, true), mk(p, 2, false), mk(p, 3, true), mk(p, 4, false), mk(p, 5, true), mk(p, 6, true), mk(p, 7, true)]);
  const { duels } = pickDuels(all, ps, ['t'], 5);
  const used = ps.map(p => duels.flatMap(d => [d.a, d.b]).filter(x => x.party === p));
  assert.ok(used.every(xs => xs.filter(x => !x.cont).length === 2), 'both whole sentences of each party are used');
  const thin = all.filter(x => !(x.party === 'E' && x.id !== 'E1'));
  const r = pickDuels(thin, ps, ['t'], 5);
  assert.deepEqual(r.missing, [{ party: 'E', theme: 't' }]); assert.ok(r.duels.length < 10);
});

test('duelAnswers: the chosen side gains, the other is in play, none counts for neither; «importa-me muito» doubles both', () => {
  const d = { id: 'x|y', theme: 't', a: { id: 'x', party: 'A', theme: 't', text: '', page: 1 }, b: { id: 'y', party: 'B', theme: 't', text: '', page: 1 } };
  assert.deepEqual(duelAnswers(d, 'a', false).map(x => [x.party, x.yes, !!x.double]), [['A', true, false], ['B', false, false]]);
  assert.deepEqual(duelAnswers(d, 'b', true).map(x => [x.party, x.yes, !!x.double]), [['A', false, true], ['B', true, true]]);
  assert.deepEqual(duelAnswers(d, null, true).map(x => [x.party, x.yes, !!x.double]), [['A', null, false], ['B', null, false]]);
  const sc = tally(['A', 'B'], [...duelAnswers(d, 'a', true), ...duelAnswers(d, 'b', false)]);
  assert.deepEqual(sc.A, { s: 2, m: 3, pct: 67 }); assert.deepEqual(sc.B, { s: 1, m: 3, pct: 33 });
});

test('duels spread the result: a voter who picks at random gets a 3-way tie for first in under 15% of games (78% with one card per party)', () => {
  const r = rng(99); let ties = 0; const T = 600;
  for (let g = 0; g < T; g++) {
    const { duels } = pickDuels(real.pledges, RP, ['habitacao', 'saude'], g + 1000);
    const ans = duels.flatMap(d => duelAnswers(d, r() < 0.1 ? null : r() < 0.5 ? 'a' : 'b', false));
    if (leaders(RP, tally(RP, ans)).length >= 3) ties++;
  }
  assert.ok(ties / T < 0.15, `3-way ties: ${(100 * ties / T).toFixed(1)}%`);
});

test('pickActsFor: chosen themes first (readable before jargon), one law at most, one off-theme card at most and only after an on-theme one', () => {
  const act = (id, theme, date, outcome = 'curso', title = 'Cria um apoio') => ({ id, party: 'X', theme, date, outcome, title });
  const all = [
    act('l1', 't1', '2026-09-01', 'lei'), act('l2', 't1', '2026-08-01', 'lei'), act('r1', 't1', '2026-07-01', 'rejeitada'),
    act('j1', 't1', '2026-10-01', 'curso', 'Altera o Decreto-Lei n.º 1/2000'), act('o1', 't2', '2026-10-05'), act('o2', 't2', '2026-10-04'), act('o3', 'Y', '2026-10-03')
  ];
  assert.deepEqual(pickActsFor(all, 'X', ['t1'], 3).map(a => a.id), ['l1', 'r1', 'j1']);
  assert.deepEqual(pickActsFor(all, 'X', ['t1'], 5).map(a => a.id), ['l1', 'r1', 'j1', 'o1']);
  assert.deepEqual(pickActsFor(all, 'X', ['t3'], 3), []);
  assert.deepEqual(pickActsFor(all, 'Q', ['t1'], 3), []);
  const few = [act('a', 't1', '2026-01-01'), act('b', 't2', '2026-02-01'), act('c', 't2', '2026-03-01')];
  assert.deepEqual(pickActsFor(few, 'X', ['t1'], 3).map(a => a.id), ['a', 'c']);
});

test('unusableTitle and readable: a bare «Altera o …», a slogan with a dash, a title citing another law by number', () => {
  assert.ok(unusableTitle('Altera o Código do Trabalho')); assert.ok(unusableTitle('Pela revogação - A Ação Social é do Estado'));
  assert.ok(!unusableTitle('Altera o Código do Trabalho para garantir o direito à desconexão fora do horário'));
  assert.ok(!unusableTitle('Cria o Conselho Nacional para o Bem-estar e Proteção Animal'));
  assert.ok(!readable('Reforça os direitos dos TVDE (Lei nº45/2018)')); assert.ok(!readable('Altera o Decreto-Lei n.º 265/2007'));
  assert.ok(readable('Revogação do congelamento de rendas'));
  const raw = [{ id: '1', type: 'Projeto de Lei', num: '1/XVII', date: '2026-01-01', outcome: 'curso', authors: ['PAN'], committee: 'c', title: 'Altera o Código do Trabalho', url: null }];
  assert.deepEqual(buildActs(raw, ['PAN'], () => 'saude', () => false), []);
});
