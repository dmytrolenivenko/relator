import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaLookup, resumosShards, sourcesIndex } from '../lib/slices.mjs';

test('sourcesIndex keeps the earliest fetchedAt for the same id and lists logos', () => {
  const a = { sources: [{ id: 'x', fetchedAt: '2026-02-01T00:00:00Z' }, { id: 'a', fetchedAt: '2026-01-01T00:00:00Z' }] };
  const b = { sources: [{ id: 'x', fetchedAt: '2026-01-05T00:00:00Z' }] };
  const r = sourcesIndex([a, b, {}], { parties: [{ code: 'P', logo: { file: 'p.svg' } }, { code: 'Q' }] });
  assert.deepEqual(r.sources.map(s => [s.id, s.fetchedAt]), [['a', '2026-01-01T00:00:00Z'], ['x', '2026-01-05T00:00:00Z']]);
  assert.deepEqual(r.logos, [{ code: 'P', logo: { file: 'p.svg' } }]);
});

test('resumosShards: each shard holds exactly its ids and the full metadata', () => {
  const file = { generatedAt: 'g', model: 'm', sources: [{ id: 's' }, { id: 't' }, { id: 'u' }], src: { items: { source: 's' } }, items: { 1: { src: { source: 't' } }, 65: 'b', 2: 'c' }, noText: ['3', '66'], waiting: [] };
  const m = resumosShards(file, 64);
  assert.equal(m.size, 64);
  assert.deepEqual(Object.keys(m.get(1).items).sort(), ['1', '65']);
  assert.deepEqual(Object.keys(m.get(2).items), ['2']);
  assert.deepEqual(m.get(3).noText, ['3']);
  assert.deepEqual(m.get(2).noText, ['66']);
  for (const s of m.values()) assert.equal(s.model, 'm');
  // A shard keeps the receipts its own items and the file's `src` cite, no others.
  assert.deepEqual(m.get(1).sources, [{ id: 's' }, { id: 't' }]);
  assert.deepEqual(m.get(2).sources, [{ id: 's' }]);
  assert.equal([...m.values()].reduce((n, s) => n + Object.keys(s.items).length, 0), 3);
});

test('agendaLookup: every id lands in one file with the right slug; an id in two shards keeps the first', () => {
  const m = agendaLookup([{ slug: 'lisboa', rows: [['100'], ['7']] }, { slug: 'faro', rows: [['200']] }]);
  assert.equal(m.size, 100);
  assert.deepEqual(m.get('00'), { 100: 'lisboa', 200: 'faro' });
  assert.deepEqual(m.get('07'), { 7: 'lisboa' });
  assert.deepEqual(agendaLookup([{ slug: 'a', rows: [['5']] }, { slug: 'b', rows: [['5']] }]).get('05'), { 5: 'a' });
});
