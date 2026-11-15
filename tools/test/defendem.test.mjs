import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importTs } from './lib/ts.mjs';

const { drawOrder, measuresOf, actsOf, actsLine, weightsOf, search, SHOWN, expand, ideaMatrix, sharedIdeas, waffle, duel } = await importTs('src/app/features/defendem/defendem.ts');
const fx = JSON.parse(readFileSync(new URL('../../web/public/demo/ideias-demo.json', import.meta.url), 'utf8'));

test('drawOrder: a permutation, repeatable by seed, different across seeds', () => {
  const xs = ['A', 'B', 'C', 'D', 'E', 'F'];
  assert.deepEqual([...drawOrder(xs, 3)].sort(), xs); assert.deepEqual(drawOrder(xs, 3), drawOrder(xs, 3));
  assert.notDeepEqual(drawOrder(xs, 3), drawOrder(xs, 4)); assert.deepEqual(xs, ['A', 'B', 'C', 'D', 'E', 'F']);
});

test('measuresOf: only that party and theme, by page', () => {
  const ms = measuresOf(fx.pledges, 'MAR', 'habitacao');
  assert.ok(ms.length >= SHOWN); assert.ok(ms.every(m => m.party === 'MAR' && m.theme === 'habitacao'));
  assert.deepEqual(ms.map(m => m.page), [...ms.map(m => m.page)].sort((a, b) => a - b));
});

test('actsOf and actsLine', () => {
  const acts = [{ party: 'X', theme: 't', outcome: 'lei' }, { party: 'X', theme: 't', outcome: 'rejeitada' }, { party: 'X', theme: 't', outcome: 'rejeitada' }, { party: 'X', theme: 'u', outcome: 'lei' }];
  const c = actsOf(acts, 'X', 't');
  assert.deepEqual(c, { total: 3, lei: 1, rejeitada: 2, curso: 0 });
  assert.equal(actsLine(c), '3 propostas de lei: 1 virou lei, 2 rejeitadas.');
  assert.equal(actsLine(actsOf(acts, 'Y', 't')), 'Não entregou propostas de lei neste tema.');
  assert.equal(actsLine({ total: 1, lei: 0, rejeitada: 0, curso: 1 }), '1 proposta de lei: 1 em curso.');
});

test('weightsOf: largest first, Outros last, never negative', () => {
  const th = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }];
  assert.deepEqual(weightsOf({ a: 10, b: 30 }, th).map(w => [w.key, w.pct]), [['b', 30], ['a', 10], ['outros', 60]]);
  assert.equal(weightsOf({ a: 70, b: 40 }, th).at(-1).pct, 0);
});

test('search: every word, accents and case ignored', () => {
  const ms = [{ id: '1', text: 'Reduzir o IRS da classe média' }, { id: '2', text: 'Construir habitação pública' }];
  assert.deepEqual(search(ms, 'irs MEDIA').map(m => m.id), ['1']); assert.deepEqual(search(ms, 'habitacao').map(m => m.id), ['2']);
  assert.deepEqual(search(ms, 'a'), []); assert.deepEqual(search(ms, 'irs construir'), []);
});

test('fixture: every party has a self-description, pages and weights under 100', () => {
  for (const p of fx.parties) {
    assert.ok(p.self.text.length > 20 && p.self.page > 0 && p.pages > 0, p.code);
    assert.ok(Object.values(p.weights).reduce((a, b) => a + b, 0) <= 100, p.code);
  }
});

test('search finds stems and synonyms', () => {
  const ms = [{ id: '1', text: 'Apoiar o arrendamento jovem' }, { id: '2', text: 'Baixar o IVA da construção' }, { id: '3', text: 'Mais médicos no SNS' }];
  assert.deepEqual(search(ms, 'rendas').map(m => m.id), ['1']); assert.deepEqual(search(ms, 'impostos').map(m => m.id), ['2']);
  assert.deepEqual(search(ms, 'saúde').map(m => m.id), ['3']); assert.ok(expand('Habitação').includes('casa'));
});

test('ideaMatrix: one row per idea, holders in the given order, most holders first', () => {
  const t = fx.themes[0], P = fx.parties.map(p => p.code);
  const rows = ideaMatrix(fx.pledges, t.ideas, P);
  assert.equal(rows.length, t.ideas.length);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].holders.length >= rows[i].holders.length);
  for (const r of rows) { assert.deepEqual(r.holders, P.filter(p => r.holders.includes(p))); for (const h of r.holders) assert.ok(r.quotes[h].every(q => q.idea === r.id && q.party === h)); }
  assert.ok(rows.every(r => r.holders.every(h => r.quotes[h].length)));
});

test('sharedIdeas and waffle', () => {
  const ms = [{ party: 'A', idea: 'x' }, { party: 'A', idea: 'y' }, { party: 'B', idea: 'x' }, { party: 'C', idea: 'x' }, { party: 'C', idea: 'y' }];
  assert.deepEqual(sharedIdeas(ms, 'A', ['A', 'B', 'C']), [{ code: 'C', n: 2, of: 2 }, { code: 'B', n: 1, of: 2 }]);
  const w = waffle([{ key: 'a', pct: 30 }, { key: 'b', pct: 20 }, { key: 'outros', pct: 50 }]);
  assert.equal(w.length, 100); assert.equal(w.filter(k => k === 'a').length, 30); assert.equal(w[99], 'outros');
  assert.equal(waffle([{ key: 'a', pct: 120 }]).length, 100);
});

test('duel: only A, both, only B; swapping swaps the sides; neither-held ideas left out', () => {
  const ideas = [{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }, { id: 'z', label: 'Z' }, { id: 'w', label: 'W' }];
  const ms = [{ id: '1', party: 'A', idea: 'x', page: 9 }, { id: '2', party: 'A', idea: 'x', page: 2 }, { id: '3', party: 'B', idea: 'x', page: 5 }, { id: '4', party: 'A', idea: 'y', page: 1 }, { id: '5', party: 'B', idea: 'z', page: 3 }];
  const ids = d => [d.onlyA, d.both, d.onlyB].map(xs => xs.map(i => i.id));
  const d = duel(ms, ideas, 'A', 'B');
  assert.deepEqual(ids(d), [['y'], ['x'], ['z']]);
  assert.deepEqual(d.both[0].a.map(m => m.page), [2, 9]); assert.deepEqual(d.both[0].b.map(m => m.id), ['3']);
  assert.deepEqual(ids(duel(ms, ideas, 'B', 'A')), [['z'], ['x'], ['y']]);
  assert.deepEqual(ids(duel(ms, ideas, 'A', 'A')), [[], ['x', 'y'], []]);
  const t = fx.themes[0], [p, q] = fx.parties.map(x => x.code), f = duel(fx.pledges, t.ideas, p, q);
  assert.ok(f.onlyA.length + f.both.length + f.onlyB.length <= t.ideas.length);
  assert.ok(f.both.every(i => i.a.length && i.b.length) && f.onlyA.every(i => i.a.length && !i.b.length) && f.onlyB.every(i => !i.a.length && i.b.length));
});
