import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const C = await importTs('src/app/features/vota-tu/candidatos.ts');

test('lawDots: grouped law / on its way / fell, capped, with how many more', () => {
  const r = C.lawDots(['caiu', 'lei', 'curso', 'lei', 'caiu']);
  assert.deepEqual(r.dots, ['lei', 'lei', 'curso', 'caiu', 'caiu']); assert.equal(r.more, 0); assert.equal(r.total, 5);
  const big = C.lawDots(Array.from({ length: 50 }, () => 'lei'), 36);
  assert.equal(big.dots.length, 36); assert.equal(big.more, 14); assert.equal(big.total, 50);
  assert.deepEqual(C.lawDots([]), { dots: [], more: 0, total: 0 });
});

const g = (key, kind, proposed, approved, partial = 0, parties) => ({ key, kind, parties, counts: { proposed, approved, partial } });
test('budgetOf: alone and with others, approved + partial = got; individual deputies left out', () => {
  const groups = [g('PSD, CDS-PP', 'joint', 41, 37, 1, ['PSD', 'CDS-PP']), g('deputados:PSD', 'deputies', 16, 5), g('CH', 'group', 616, 16, 2), g('PS', 'group', 123, 34)];
  assert.deepEqual(C.budgetOf(groups, 'CH'), { own: { asked: 616, got: 18 }, joint: [] });
  assert.deepEqual(C.budgetOf(groups, 'PSD'), { own: null, joint: [{ key: 'PSD, CDS-PP', asked: 41, got: 38 }] });
  assert.deepEqual(C.budgetOf(groups, 'JPP'), { own: null, joint: [] });
});

test('budgetWins: only approved requests the party made, different texts, newest first', () => {
  const items = [
    { about: 'A', state: 'Aprovado(a) em Comissão', proposer: 'PS', date: '2025-11-01' },
    { about: 'B', state: 'Rejeitado(a) em Plenário', proposer: 'PS', date: '2025-11-09' },
    { about: 'C', state: 'Aprovado(a) em Plenário', proposer: 'PSD, PS', date: '2025-11-05' },
    { about: 'C', state: 'Aprovado(a) em Plenário', proposer: 'PS', date: '2025-11-04' },
    { about: 'D', state: 'Aprovado(a) em Comissão', proposer: 'PSD', date: '2025-11-06' }
  ];
  assert.deepEqual(C.budgetWins(items, 'PS'), ['C', 'A']);
  assert.deepEqual(C.budgetWins(items, 'PS', 1), ['C']);
  assert.deepEqual(C.budgetWins(items, 'IL'), []);
});

test('seatRow: a district\'s seats by party, biggest first', () => {
  const deps = [{ party: 'PS', district: 'Faro' }, { party: 'PSD', district: 'Faro' }, { party: 'PSD', district: 'Faro' }, { party: 'CH', district: 'Beja' }];
  assert.deepEqual(C.seatRow(deps, 'Faro', ['PSD', 'PS']), [{ party: 'PSD', n: 2 }, { party: 'PS', n: 1 }]);
  assert.deepEqual(C.seatRow(deps, 'Nowhere'), []);
});

test('candidatesOf: the party\'s deputies in the district, theme first, then most initiatives', () => {
  const dep = (id, name, party = 'PS', district = 'Faro') => ({ id, name, party, district });
  const deps = [dep('1', 'Ana'), dep('2', 'Bruno'), dep('3', 'Carla'), dep('4', 'Diogo'), dep('5', 'Eva', 'PSD')];
  const file = {
    counts: { 1: { initiatives: 5, speeches: 10, dissent: 0 }, 2: { initiatives: 9, speeches: 3, dissent: 2 }, 3: { initiatives: 1, speeches: 0, dissent: 0 }, 4: { initiatives: 7, speeches: 1, dissent: 0 } },
    themes: { 3: [{ name: 'Comissão de Saúde ', n: 1 }], 2: [{ name: 'Comissão de Economia e Coesão Territorial', n: 4 }] },
    extra: { 2: { approved: 3 } }
  };
  const r = C.candidatesOf(deps, file, 'PS', 'Faro', new Set(['Comissão de Saúde']), 3);
  assert.equal(r.total, 4);
  assert.deepEqual(r.list.map(x => x.name), ['Carla', 'Bruno', 'Diogo']);
  assert.equal(r.list[0].onTheme, true); assert.equal(r.list[0].top, 'Saúde');
  assert.equal(r.list[1].approved, 3); assert.equal(r.list[1].dissent, 2); assert.equal(r.list[1].top, 'Economia e Coesão Territorial');
  // no counts file yet: still lists them, by name
  assert.deepEqual(C.candidatesOf(deps, null, 'PS', 'Faro', new Set(), 2).list.map(x => x.name), ['Ana', 'Bruno']);
  assert.deepEqual(C.candidatesOf(deps, file, 'PS', 'Beja', new Set()), { total: 0, list: [] });
});
