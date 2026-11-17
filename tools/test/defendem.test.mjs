import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const { drawOrder, measuresOf, actsOf, actsLine, weightsOf, waffle, search, expand, topicsIn, topicRows, groupRows, stanceOf, sharedTopics, interestOverlap, parseChosen, toggleChosen, OTHER } =
  await importTs('src/app/features/defendem/defendem.ts');

const e = (i, p, t, q, g, a = [], s) => ({ i, p, t: [t], q, g, a, ...(s ? { s } : {}) });
const all = [
  e('A1', 'A', 'hab', 'Congelar as rendas durante três anos', 3, ['hab.rendas']),
  e('A2', 'A', 'hab', 'Criar habitação pública acessível', 9, ['hab.publica']),
  e('A3', 'A', 'hab', 'Manter o apoio ao arrendamento jovem', 12, ['hab.rendas'], 'mantem'),
  e('B1', 'B', 'hab', 'Teto às rendas nas zonas de pressão', 5, ['hab.rendas']),
  e('B2', 'B', 'hab', 'Reduzir o IMT', 7, ['hab.compra']),
  e('B3', 'B', 'hab', 'Rever o regime geral', 8, []),
  e('C1', 'C', 'hab', 'Habitação pública a custos controlados', 4, ['hab.publica']),
  e('C2', 'C', 'saude', 'Mais médicos de família', 2, ['saude.medicos'])
];
const topics = [{ id: 'hab.rendas', label: 'Rendas' }, { id: 'hab.publica', label: 'Pública' }, { id: 'hab.compra', label: 'Comprar' }, { id: 'hab.al', label: 'AL' }];

test('drawOrder: a permutation, repeatable by seed, different across seeds', () => {
  const xs = ['A', 'B', 'C', 'D', 'E', 'F'];
  assert.deepEqual([...drawOrder(xs, 3)].sort(), xs); assert.deepEqual(drawOrder(xs, 3), drawOrder(xs, 3));
  assert.notDeepEqual(drawOrder(xs, 3), drawOrder(xs, 4)); assert.deepEqual(xs, ['A', 'B', 'C', 'D', 'E', 'F']);
});

test('measuresOf: only that party and theme, by page', () => {
  const ms = measuresOf(all, 'A', 'hab');
  assert.deepEqual(ms.map(m => m.i), ['A1', 'A2', 'A3']);
  assert.deepEqual(measuresOf(all, 'C', 'hab').map(m => m.i), ['C1']);
});

test('topicRows: counts by party in the topics\' own order, then the proposals that fit no topic', () => {
  const rows = topicRows(all, 'hab', topics, ['A', 'B', 'C']);
  assert.deepEqual(rows.map(r => r.id), ['hab.rendas', 'hab.publica', 'hab.compra', 'hab.al', `hab.${OTHER}`]);
  assert.deepEqual(rows[0].counts, { A: 2, B: 1, C: 0 }); assert.deepEqual(rows[0].holders, ['A', 'B']);
  assert.deepEqual(rows[0].quotes.A.map(m => m.i), ['A1', 'A3']);
  assert.deepEqual(rows[3].holders, []);
  assert.deepEqual(rows[4].quotes.B.map(m => m.i), ['B3']);
  assert.deepEqual(topicsIn(all[0], 'hab'), ['hab.rendas']); assert.deepEqual(topicsIn(all[0], 'saude'), []);
});

test('topicRows leaves out the parties that were not chosen', () => {
  const rows = topicRows(all, 'hab', topics, ['A', 'C']);
  assert.ok(rows.every(r => !('B' in r.counts)));
  assert.deepEqual(rows[4].holders, []);
});

test('groupRows: all / some / only / none; «outras» is never a group; two parties have no «some»', () => {
  const three = groupRows(topicRows(all, 'hab', topics, ['A', 'B', 'C']), ['A', 'B', 'C']);
  assert.deepEqual(three.all.map(r => r.id), []);
  assert.deepEqual(three.some.map(r => r.id), ['hab.rendas', 'hab.publica']);
  assert.deepEqual(three.only.find(o => o.party === 'B').rows.map(r => r.id), ['hab.compra']);
  assert.deepEqual(three.none.map(r => r.id), ['hab.al']);
  const two = groupRows(topicRows(all, 'hab', topics, ['A', 'B']), ['A', 'B']);
  assert.deepEqual(two.all.map(r => r.id), ['hab.rendas']); assert.deepEqual(two.some, []);
  assert.deepEqual(two.only.find(o => o.party === 'A').rows.map(r => r.id), ['hab.publica']);
  const every = [...two.all, ...two.some, ...two.only.flatMap(o => o.rows), ...two.none].map(r => r.id);
  assert.ok(!every.some(id => id.endsWith('.' + OTHER)));
});

test('groupRows: swapping the chosen order moves nothing between groups', () => {
  const ab = groupRows(topicRows(all, 'hab', topics, ['A', 'B']), ['A', 'B']), ba = groupRows(topicRows(all, 'hab', topics, ['B', 'A']), ['B', 'A']);
  assert.deepEqual(ab.all.map(r => r.id), ba.all.map(r => r.id));
  assert.deepEqual(ab.only.find(o => o.party === 'A').rows.map(r => r.id), ba.only.find(o => o.party === 'A').rows.map(r => r.id));
});

test('stanceOf: only the proposals that open with that stance, per party, in the order given', () => {
  assert.deepEqual(stanceOf(all, 'hab', ['B', 'A'], 'mantem').map(g => [g.party, g.items.map(m => m.i)]), [['A', ['A3']]]);
  assert.deepEqual(stanceOf(all, 'hab', ['A', 'B'], 'recusa'), []);
});

test('sharedTopics and interestOverlap count presence, not agreement', () => {
  assert.deepEqual(sharedTopics(all, 'A', ['A', 'B', 'C']).map(x => [x.code, x.n, x.of]), [['B', 1, 2], ['C', 1, 2]]);
  const o = interestOverlap(all, new Set(['hab.rendas', 'hab.compra', 'saude.medicos']), ['C', 'B', 'A']);
  assert.deepEqual(o.map(x => [x.code, x.n, x.of]), [['C', 1, 3], ['B', 2, 3], ['A', 1, 3]]);
});

test('parseChosen: keeps valid codes once, in written order; fewer than two = the fallback; toggleChosen never goes below two', () => {
  const valid = ['AD', 'PS', 'CH', 'L'];
  assert.deepEqual(parseChosen('PS,AD,PS,XX', valid, valid), ['PS', 'AD']);
  assert.deepEqual(parseChosen('PS', valid, valid), valid); assert.deepEqual(parseChosen(null, valid, valid), valid); assert.deepEqual(parseChosen('XX,YY', valid, ['AD', 'PS']), ['AD', 'PS']);
  assert.deepEqual(toggleChosen(['AD', 'PS', 'CH'], 'PS'), ['AD', 'CH']);
  assert.deepEqual(toggleChosen(['AD', 'PS'], 'PS'), ['AD', 'PS']);
  assert.deepEqual(toggleChosen(['AD', 'PS'], 'CH'), ['AD', 'PS', 'CH']);
});

test('weightsOf adds up to exactly 100, largest first; the waffle has 100 squares', () => {
  const themes = [{ key: 'hab', label: 'Hab' }, { key: 'saude', label: 'Saúde' }, { key: 'x', label: 'X' }];
  const ws = weightsOf(all, 'B', themes);
  assert.equal(ws.reduce((s, w) => s + w.pct, 0), 100); assert.equal(ws[0].key, 'hab');
  const many = Array.from({ length: 7 }, (_, i) => e('Z' + i, 'Z', ['hab', 'saude', 'x'][i % 3], 'q', i));
  assert.equal(weightsOf(many, 'Z', themes).reduce((s, w) => s + w.pct, 0), 100);
  assert.equal(waffle(weightsOf(many, 'Z', themes)).length, 100);
  assert.equal(weightsOf(all, 'nobody', themes).reduce((s, w) => s + w.pct, 0), 0);
});

test('actsOf / actsLine count by outcome and say so when there is none', () => {
  const acts = [{ party: 'A', theme: 'hab', outcome: 'lei' }, { party: 'A', theme: 'hab', outcome: 'rejeitada' }, { party: 'A', theme: 'hab', outcome: 'curso' }, { party: 'B', theme: 'hab', outcome: 'lei' }];
  assert.deepEqual(actsOf(acts, 'A', 'hab'), { total: 3, lei: 1, rejeitada: 1, curso: 1 });
  assert.equal(actsLine(actsOf(acts, 'A', 'hab')), '3 propostas de lei: 1 virou lei, 1 rejeitada, 1 em curso.');
  assert.equal(actsLine(actsOf(acts, 'C', 'hab')), 'Não entregou propostas de lei neste tema.');
});

test('search: accents and case ignored, every word, stems and synonyms', () => {
  assert.deepEqual(search(all, 'RENDAS').map(m => m.i).sort(), ['A1', 'A3', 'B1']);
  assert.deepEqual(search(all, 'arrendamento').map(m => m.i).sort(), ['A1', 'A3', 'B1']);
  assert.deepEqual(search(all, 'habitacao publica').map(m => m.i).sort(), ['A2', 'C1']);
  assert.deepEqual(search(all, ''), []);
  assert.ok(expand('rendas').includes('arrend'));
});

const game = await importTs('src/app/features/defendem/defendem.ts');
const g = (i, p, topic, b = 1) => ({ i, p, t: ['hab'], q: 'q ' + i, g: 1, a: [topic], ...(b ? { b: 1 } : {}) });
const deck = [
  ...['A', 'B', 'C', 'D', 'E'].flatMap(p => [g(p + '1', p, 'hab.rendas'), g(p + '2', p, 'hab.rendas'), g(p + '3', p, 'hab.publica')]),
  g('F1', 'F', 'hab.rendas', 0)
];
const P = ['A', 'B', 'C', 'D', 'E', 'F'];

test('blindHolders: only parties with a quote that can be shown blind', () => {
  assert.deepEqual(game.blindHolders(deck, 'hab.rendas', P), ['A', 'B', 'C', 'D', 'E']);
});

test('dealRounds: same seed same deal; one quote per party per round, at most four, only blind ones, never the same quote twice', () => {
  const r1 = game.dealRounds(deck, ['hab.rendas', 'hab.rendas', 'hab.publica'], P, 42);
  assert.deepEqual(r1, game.dealRounds(deck, ['hab.rendas', 'hab.rendas', 'hab.publica'], P, 42));
  for (const r of r1) {
    assert.ok(r.cards.length <= game.CARDS_PER_ROUND);
    assert.equal(new Set(r.cards.map(c => c.p)).size, r.cards.length);
    assert.ok(r.cards.every(c => c.b && c.a.includes(r.topic)));
  }
  const ids = r1.flatMap(r => r.cards.map(c => c.i));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!ids.includes('F1'));
});

test('dealRounds gives the turn to the parties shown least: five parties over two rounds of four are each shown at least once', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const shown = game.dealRounds(deck, ['hab.rendas', 'hab.publica'], P, seed).flatMap(r => r.cards.map(c => c.p));
    for (const p of ['A', 'B', 'C', 'D', 'E']) assert.ok(shown.includes(p), `seed ${seed}: ${p} never shown`);
  }
});

test('tallyAgree: agreed out of shown, most agreed first, then fewer shown; compareAfter keeps at least two', () => {
  const rounds = [{ topic: 'x', cards: [g('A1', 'A', 'x'), g('B1', 'B', 'x'), g('C1', 'C', 'x')] }, { topic: 'y', cards: [g('A2', 'A', 'y'), g('B2', 'B', 'y')] }];
  const t = game.tallyAgree(rounds, new Set(['A1', 'B1', 'B2', 'C1']), ['A', 'B', 'C']);
  assert.deepEqual(t.map(x => [x.code, x.n, x.of]), [['B', 2, 2], ['C', 1, 1], ['A', 1, 2]]);
  assert.deepEqual(game.compareAfter(t), ['B', 'C', 'A']);
  assert.deepEqual(game.compareAfter(game.tallyAgree(rounds, new Set(['B1']), ['A', 'B', 'C'])).length, 2);
  assert.deepEqual(game.compareAfter(game.tallyAgree(rounds, new Set(), ['A', 'B', 'C'])).length, 2);
});
