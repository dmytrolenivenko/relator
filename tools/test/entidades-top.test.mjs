import test from 'node:test';
import assert from 'node:assert/strict';
import { HEAD_ROWS, entidadesTop } from '../lib/entidades-top.mjs';

// Row: [nif, name, bc, be, sc, se, bd, sd, type, ministry, unit, fundsPaid, fundsCommitted]
const row = (nif, bc, be, sc, se, ministry = -1, unit = -1, type = 0, fp = 0) => [nif, 'N' + nif, bc, be, sc, se, -1, -1, type, ministry, unit, fp, fp];
const lista = (rows) => ({ generatedAt: 'g', asOf: 'a', years: [2025, 2026], min: 30, types: [{ key: 'x', label: 'X' }, { key: 'out', label: 'Fora' }], ministries: ['M0', 'M1'], units: ['U0'],
  withTypes: true, withFunds: true, rows, sources: [] });

test('T1: the head keeps the biggest by value and by contracts for every role, ties to the NIF', () => {
  const rows = [];
  for (let i = 0; i < HEAD_ROWS + 50; i++) rows.push(row(String(500000000 + i), 1 + i, 1000 + i, 0, 0));      // buyers, value and contracts rise with i
  rows.push(row('600000000', 99999, 5, 0, 0));                                                                   // few euros, most contracts
  rows.push(row('600000001', 0, 0, 2, 10 ** 9));                                                                // one big seller
  rows.push(row('600000002', 0, 0, 0, 0, -1, -1, 0, 7));                                                        // funds only
  const head = entidadesTop(lista(rows));
  const nifs = new Set(head.rows.map(r => r[0]));
  assert.ok(nifs.has('600000000'), 'most contracts');
  assert.ok(nifs.has('600000001'), 'biggest seller');
  assert.ok(nifs.has('600000002'), 'the only fund recipient');
  assert.ok(nifs.has(String(500000000 + HEAD_ROWS + 49)), 'biggest buyer');
  assert.ok(!nifs.has('500000000'), 'a small buyer is left to the full list');
  assert.equal(head.total, rows.length);
});

test('T2: the counts and the share of the 10 biggest come from all rows', () => {
  const rows = [];
  for (let i = 0; i < 30; i++) rows.push(row(String(500000100 + i), 1, i === 0 ? 1000 : 10, 0, 0, i % 2, i < 5 ? 0 : -1, i < 3 ? 1 : 0));
  rows.push(row('600000009', 0, 0, 1, 50));
  const head = entidadesTop(lista(rows));
  assert.equal(head.by[''].n, 31);
  assert.equal(head.by.compra.n, 30);
  assert.equal(head.by.vende.n, 1);
  assert.deepEqual(head.by.compra.min, [15, 15]);
  assert.deepEqual(head.by.compra.unit, [5]);
  assert.equal(head.by.compra.fora, 3);
  assert.equal(head.conc.compra, Math.round(100 * (1000 + 9 * 10) / (1000 + 29 * 10)));
  assert.equal(head.conc[''], null, '«Todos» has no share');
  assert.equal(head.conc.vende, null, 'a role of 20 names or fewer has none');
});
