import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/* F5 · relevance: «small matters» (titles only) and «no law twice in one sitting». The files under web/public/data are the real ones. */
const S = await importTs('src/app/features/vota-tu/scoring.ts');
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const pool = D.buildVotaTuData(read('votes.json'), read('parties.json'), () => null).all;

test('isSmallMatter: a village raised to town, a new parish, an order\'s statute; not a law that merely mentions a place', () => {
  assert.equal(S.isSmallMatter('Eleva a povoação de Fulano à categoria de vila'), true);
  assert.equal(S.isSmallMatter('Elevação da vila de Beltrano à categoria de cidade'), true);
  assert.equal(S.isSmallMatter('Criação da freguesia de Sicrano, no concelho de Tal'), true);
  assert.equal(S.isSmallMatter('Altera o Estatuto da Ordem dos Engenheiros'), true);
  assert.equal(S.isSmallMatter('Aumenta o salário mínimo nacional'), false);
  assert.equal(S.isSmallMatter('Garante a gratuitidade das creches em Lisboa'), false);
});

test('small matters on the real pool: a handful, none of them a national law (the list is printed for gate G0)', () => {
  const small = pool.filter(l => S.isSmallMatter(l.title));
  console.log(`# small matters: ${small.length} of ${pool.length}\n` + small.map(l => `#   ${l.num}  ${l.title.slice(0, 110)}`).join('\n'));
  assert.ok(small.length < pool.length * 0.1, `${small.length} laws match: the patterns are too wide`);
});

test('unseenFirst: laws already answered come last; a short pool repeats instead of shrinking', () => {
  const laws = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  assert.deepEqual(S.unseenFirst(laws, new Set(['a', 'b']), 2).map(l => l.id), ['c', 'd']);
  assert.deepEqual(S.unseenFirst(laws, new Set(['a', 'b']), 3).map(l => l.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(S.unseenFirst(laws, new Set(), 4).map(l => l.id), ['a', 'b', 'c', 'd']);
});

test('the first 6 cards of a deck are never small matters while the pool has others', () => {
  const laws = pool.slice(0, 80), small = pool.filter(l => S.isSmallMatter(l.title));
  const mixed = [...small, ...laws.filter(l => !S.isSmallMatter(l.title))];
  const deck = S.balancedDeck({ byDate: (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id), cands: [] }, mixed, 10, () => true);
  assert.equal(deck.slice(0, S.SMALL_FIRST).filter(l => S.isSmallMatter(l.title)).length, 0);
  assert.equal(S.notSmallEarly(small, 0).length, small.length, 'nothing else to deal: keep them');
  assert.equal(S.notSmallEarly(mixed, S.SMALL_FIRST).length, mixed.length, 'from the 7th card on they are allowed');
});
