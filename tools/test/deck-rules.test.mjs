import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const { freshDeck, newSince } = await importTs('src/app/core/reader/deck-rules.ts');
const votes = Array.from({ length: 14 }, (_, i) => ({ id: 'v' + i }));

test('freshDeck: not yet answered, newest first as given, ten at most', () => {
  const d = freshDeck(votes, { v0: {}, v3: {} });
  assert.equal(d.length, 10);
  assert.deepEqual(d.slice(0, 4).map(v => v.id), ['v1', 'v2', 'v4', 'v5']);
});

test('freshDeck: everything answered is an empty deck', () => {
  assert.deepEqual(freshDeck(votes.slice(0, 2), { v0: 1, v1: 1 }), []);
});

test('newSince: counts votes after the last visit, none on a first visit', () => {
  assert.equal(newSince(['2026-10-28', '2026-10-21', '2026-10-21'], '2026-10-21'), 1);
  assert.equal(newSince(['2026-10-28'], null), 0);
  assert.equal(newSince(['2026-10-28'], '2026-10-28'), 0);
});
