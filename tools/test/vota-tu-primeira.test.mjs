import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

const P = await importTs('src/app/features/vota-tu/primeira.ts');
const { readPrimeira, drawRound, scoreRound, ROUND } = P;

const SRC = 'cne-faq-108:abc123';
const card = (id, verdict, extra = {}) => ({ id, q: `Posso ${id}?`, a: `${verdict === 'sim' ? 'Sim' : 'Não'}. Resposta ${id}.`, verdict, url: 'https://www.cne.pt/faq2/108/3', src: { source: SRC, field: 'x' }, ...extra });
const file = (cards, sources = [{ id: SRC, fetchedAt: '2026-11-11T12:42:00.000Z' }]) => ({ sources, cards });
const pool = (sim, nao) => [...Array.from({ length: sim }, (_, i) => card(`s${i}`, 'sim')), ...Array.from({ length: nao }, (_, i) => card(`n${i}`, 'nao'))];
// Deterministic "shuffle" that still moves things: reverse.
const rev = a => [...a].reverse();

test('readPrimeira: cards read as the file gives them, with the day the page was read', () => {
  const cards = readPrimeira(file(pool(4, 4)));
  assert.equal(cards.length, 8);
  assert.deepEqual(cards[0], { id: 's0', q: 'Posso s0?', a: 'Sim. Resposta s0.', verdict: 'sim', url: 'https://www.cne.pt/faq2/108/3', verified: '2026-11-11' });
});

test('readPrimeira: a card that is not whole is left out (no text, bad verdict, link that is not the CNE, unknown receipt)', () => {
  const bad = [card('x1', 'sim', { q: '' }), card('x2', 'sim', { verdict: 'talvez' }), card('x3', 'sim', { url: 'https://example.com/faq' }),
    card('x4', 'sim', { url: 'http://www.cne.pt/faq2/108/3' }), card('x5', 'sim', { src: { source: 'other:1' } }), card('x6', 'sim', { a: undefined }), null, 'x'];
  const cards = readPrimeira(file([...pool(3, 3), ...bad]));
  assert.equal(cards.length, 6);
  assert.ok(cards.every(c => c.url.startsWith('https://www.cne.pt/')));
});

test('readPrimeira: null when the shape is wrong or a round could not be drawn', () => {
  for (const raw of [null, undefined, 'x', 5, {}, { cards: [] }, { sources: [], cards: 'x' }]) assert.equal(readPrimeira(raw), null);
  assert.equal(readPrimeira(file(pool(8, 2))), null);
  assert.equal(readPrimeira(file(pool(2, 8))), null);
  assert.equal(readPrimeira(file(pool(3, 3), [])), null, 'no receipts: no card can say when it was checked');
  assert.ok(readPrimeira(file(pool(3, 3))));
});

test('readPrimeira: the real published file reads, and gives a round', () => {
  const f = path.resolve(import.meta.dirname, '../../web/public/data/primeira-vez.json');
  const cards = readPrimeira(JSON.parse(fs.readFileSync(f, 'utf8')));
  assert.ok(cards && cards.length >= 8);
  const r = drawRound(cards, rev);
  assert.equal(r.length, ROUND);
});

test('drawRound: always 3 Sim + 3 Não, six distinct cards, whatever the shuffle', () => {
  const real = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  for (const shuffle of [rev, real, real, real, a => a]) {
    for (const [sim, nao] of [[3, 3], [7, 6], [13, 3], [3, 13]]) {
      const r = drawRound(readPrimeira(file(pool(sim, nao))), shuffle);
      assert.equal(r.length, 6);
      assert.equal(r.filter(c => c.verdict === 'sim').length, 3);
      assert.equal(r.filter(c => c.verdict === 'nao').length, 3);
      assert.equal(new Set(r.map(c => c.id)).size, 6);
    }
  }
});

test('drawRound: the cards come from the pool and the pool is not changed', () => {
  const p = readPrimeira(file(pool(7, 6))), before = JSON.stringify(p);
  const r = drawRound(p, rev);
  assert.ok(r.every(c => p.includes(c)));
  assert.equal(JSON.stringify(p), before);
});

test('scoreRound: the verdict is read from the card, never worked out from its text', () => {
  const r = readPrimeira(file(pool(3, 3)));
  // A card whose text says «Não» but whose verdict field says sim: the field wins.
  const odd = [{ ...r[0], a: 'Não. Mas o veredicto do ficheiro é outro.', verdict: 'sim' }];
  assert.equal(scoreRound(odd, ['sim']), 1);
  assert.equal(scoreRound(odd, ['nao']), 0);
  assert.equal(scoreRound(odd, [undefined]), 0);
  const round = drawRound(r, a => a);
  assert.equal(scoreRound(round, round.map(c => c.verdict)), 6);
  assert.equal(scoreRound(round, round.map(c => c.verdict === 'sim' ? 'nao' : 'sim')), 0);
});
