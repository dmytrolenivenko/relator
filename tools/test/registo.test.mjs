import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const S = await importTs('src/app/core/reader/registo-rules.ts');
const { merge, parseRegisto, toAnswered, emptyRegisto } = S;
const law = (id) => ({ id, date: '2026-01-01', pos: {}, title: id, num: '', res: 'Aprovado', auth: '', solo: null, theme: 't', note: null, phase: null, link: '', iniId: '' });

test('merge: one entry per vote, a later answer replaces the earlier one', () => {
  let r = merge(emptyRegisto(), [{ id: '1', a: 'F' }], 'percurso', '2026-11-10');
  r = merge(r, [{ id: '1', a: 'C' }, { id: '2', a: 'A' }], 'cartas', '2026-11-11');
  assert.deepEqual(Object.keys(r.votes).sort(), ['1', '2']);
  assert.deepEqual(r.votes['1'], { a: 'C', at: '2026-11-11', via: 'cartas' });
});

test('merge: skip and anything that is not F/A/C is never stored', () => {
  const r = merge(emptyRegisto(), [{ id: '1', a: 'skip' }, { id: '2', a: 'none' }, { id: '', a: 'F' }, { id: '3', a: 'F' }], 'funil', '2026-11-10');
  assert.deepEqual(Object.keys(r.votes), ['3']);
});

test('merge: keeps only F/A/C party positions, and an unknown via is stored as funil', () => {
  const r = merge(emptyRegisto(), [{ id: '1', a: 'F', pos: { PS: 'F', PSD: null, CH: 'X', BE: 'C' } }], 'whatever', '2026-11-10');
  assert.deepEqual(r.votes['1'].pos, { PS: 'F', BE: 'C' });
  assert.equal(r.votes['1'].via, 'funil');
});

test('merge: a re-answer without positions keeps the positions already stored', () => {
  let r = merge(emptyRegisto(), [{ id: '1', a: 'F', pos: { PS: 'F' } }], 'funil', '2026-11-10');
  r = merge(r, [{ id: '1', a: 'C' }], 'funil', '2026-11-11');
  assert.deepEqual(r.votes['1'].pos, { PS: 'F' });
});

test('toAnswered: ids no longer in the pool are dropped, never a crash', () => {
  const r = merge(emptyRegisto(), [{ id: '1', a: 'F' }, { id: 'gone', a: 'C' }], 'funil', '2026-11-10');
  const a = toAnswered(r, [law('1'), law('2')]);
  assert.equal(a.length, 1);
  assert.equal(a[0].law.id, '1');
  assert.equal(a[0].a, 'F');
});

test('parseRegisto: another version, broken JSON or nothing is an empty record', () => {
  assert.deepEqual(parseRegisto(null), emptyRegisto());
  assert.deepEqual(parseRegisto('{not json'), emptyRegisto());
  assert.deepEqual(parseRegisto(JSON.stringify({ v: 2, votes: { 1: { a: 'F', at: 'x', via: 'funil' } } })), emptyRegisto());
  assert.deepEqual(parseRegisto('null'), emptyRegisto());
});

test('parseRegisto: a good record round-trips and a corrupt entry is dropped', () => {
  const good = merge(emptyRegisto(), [{ id: '1', a: 'F' }], 'dia', '2026-11-10');
  assert.deepEqual(parseRegisto(JSON.stringify(good)), good);
  const mixed = { v: 1, votes: { 1: { a: 'F', at: '2026-11-10', via: 'dia' }, 2: { a: 'Z', at: '2026-11-10', via: 'dia' }, 3: null } };
  assert.deepEqual(Object.keys(parseRegisto(JSON.stringify(mixed)).votes), ['1']);
});

test('toSeatAnswers: only answers that carry party positions, as answers for the seat rule', () => {
  const { toSeatAnswers } = S;
  let r = merge(emptyRegisto(), [{ id: '1', a: 'F', pos: { PS: 'F', BE: 'C' } }, { id: '2', a: 'C' }], 'funil', '2026-11-10');
  const a = toSeatAnswers(r);
  assert.equal(a.length, 1);
  assert.equal(a[0].a, 'F');
  assert.deepEqual(a[0].law.pos, { PS: 'F', BE: 'C' });
});
