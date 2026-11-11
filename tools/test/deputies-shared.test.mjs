import test from 'node:test';
import assert from 'node:assert/strict';
import { committeeOf, committeesOf, questionFiles, voteBrief, voteBriefsByInitiative } from '../lib/deputies-shared.mjs';

const vote = (id, iniId, gen, result = 'Aprovado') => ({
  id, iniId, result: { value: result, src: {} }, finalResult: null, dates: { generalidade: gen, finalGlobal: null }, unanimous: false, conflict: null,
  vote: { positions: { PS: 'F', CH: 'C' }, line: 'x' }, title: { value: 'not copied' }
});

test('voteBrief copies only what the page shows', () => {
  const b = voteBrief(vote('1', '9', '2026-01-01'));
  assert.deepEqual(Object.keys(b), ['id', 'result', 'general', 'finalResult', 'finalGlobal', 'unanimous', 'conflict', 'positions']);
  assert.equal(b.result, 'Aprovado');
  assert.deepEqual(b.positions, { PS: 'F', CH: 'C' });
});

test('one vote per initiative: the latest generalidade date wins, the first on a tie', () => {
  const m = voteBriefsByInitiative([vote('1', '9', '2026-01-01'), vote('2', '9', '2026-03-01', 'Rejeitado'), vote('3', '9', '2026-03-01'), vote('4', '8', null)]);
  assert.equal(m.get('9').id, '2');
  assert.equal(m.get('9').result, 'Rejeitado');
  assert.equal(m.get('8').id, '4');
  assert.equal(m.size, 2);
});

test('committee: the name of the themeId as the file writes it; none without one', () => {
  const act = { themes: [{ id: 't1', name: 'Comissão A ' }], initiatives: { 1: { themeId: 't1' }, 2: { themeId: null }, 3: {} } };
  assert.equal(committeeOf(act, '1'), 'Comissão A ');
  assert.equal(committeeOf(act, '2'), null);
  assert.equal(committeeOf(act, '3'), null);
  assert.equal(committeeOf(act, '4'), null);
});

test('committeesOf: each initiative once, those with no committee left out', () => {
  const act = { themes: [{ id: 't1', name: 'Comissão A ' }], initiatives: { 1: { themeId: 't1' }, 2: { themeId: null } } };
  assert.deepEqual(committeesOf(act, ['1', 1, '2', '3']), { 1: 'Comissão A ' });
});

test('questionFiles keeps only questions that have a link', () => {
  assert.deepEqual(questionFiles({ a: { file: 'http://x/a.pdf' }, b: { file: null }, c: {} }), { a: 'http://x/a.pdf' });
});
