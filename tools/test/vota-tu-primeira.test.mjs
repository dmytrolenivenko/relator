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

// ---- scoring rule, answer split and the queue (2026-11-11) ----
const { isScored, splitAnswer, stepUp, startLane, unscoredOf, LANE } = P;

test('isScored: a bare or non-conditional verdict scores; a conditional answer or a two-part question does not', () => {
  assert.equal(isScored({ q: 'Posso votar pela internet?', a: 'Não. O voto é presencial.' }), true);
  assert.equal(isScored({ q: 'Posso votar?', a: 'Sim.\nUm documento com fotografia.' }), true);
  assert.equal(isScored({ q: 'Posso votar se fizer 18 anos?', a: 'Sim, uma vez que foi inscrito a título provisório.' }), true);
  assert.equal(isScored({ q: 'Posso revelar o meu voto?', a: 'Não, se estiver no interior da assembleia de voto.' }), false);
  assert.equal(isScored({ q: 'Posso votar com braille?', a: 'Sim, em eleições para o Presidente da República.' }), false);
  assert.equal(isScored({ q: 'Estou internado. Posso votar? O que devo fazer e em que prazo?', a: 'Sim.\nAté ao 20.º dia.' }), false);
  assert.equal(isScored({ q: 'Posso votar?', a: 'Depende do caso.' }), false);
});

test('the real published file: the rule gives a playable, balanced pool and puts the conditional answers in «Para ler»', () => {
  const f = path.resolve(import.meta.dirname, '../../web/public/data/primeira-vez.json');
  const cards = readPrimeira(JSON.parse(fs.readFileSync(f, 'utf8')));
  const scored = cards.filter(isScored);
  assert.ok(scored.filter(c => c.verdict === 'sim').length >= 3 && scored.filter(c => c.verdict === 'nao').length >= 3);
  assert.equal(scored.length + unscoredOf(cards).length, cards.length);
  for (const c of unscoredOf(cards)) assert.ok(!isScored(c));
});

test('drawRound: an unscored card is never drawn, and a file with too few scored cards is not playable', () => {
  const cond = [card('c1', 'sim', { a: 'Sim, em eleições para o PR.' }), card('c2', 'nao', { a: 'Não, se estiver na assembleia.' }), card('c3', 'nao', { q: 'Posso c3? O que devo fazer?' })];
  const p = readPrimeira(file([...pool(3, 3), ...cond]));
  for (let k = 0; k < 20; k++) assert.ok(drawRound(p, a => [...a].sort(() => Math.random() - .5)).every(c => !cond.some(x => x.id === c.id)));
  assert.equal(readPrimeira(file([...pool(2, 3), ...cond])), null, 'only two scored Sim');
  assert.equal(unscoredOf(p).length, 3);
});

test('splitAnswer: the head is the first sentence; «www.» and «13.º» do not end it; no word is lost', () => {
  assert.deepEqual(splitAnswer('Sim.\nPode usar outro documento.'), { head: 'Sim.', rest: 'Pode usar outro documento.' });
  assert.equal(splitAnswer('Sim, em www.eportugal.gov.pt e www.portaldoeleitor.pt (só produz efeitos após confirmar).').rest, '');
  assert.equal(splitAnswer('Sim, se o internamento incluir o período entre o 13.º dia anterior e o 10.º. Depois, o prazo.').head, 'Sim, se o internamento incluir o período entre o 13.º dia anterior e o 10.º.');
  const real = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/data/primeira-vez.json'), 'utf8'));
  const norm = x => x.replace(/\s+/g, ' ').trim();
  for (const c of real.cards) { const { head, rest } = splitAnswer(c.a); assert.equal(norm(`${head} ${rest}`), norm(c.a), c.id); }
});

test('stepUp: each right answer moves you up one place; the sixth takes you into the urn; nothing else changes', () => {
  let l = startLane();
  assert.equal(l.order[0], 'me');
  for (let k = 1; k < LANE; k++) { l = stepUp(l); assert.equal(l.order.indexOf('me'), k); assert.equal(l.urn, false); assert.equal(new Set(l.order).size, LANE); }
  l = stepUp(l); assert.equal(l.urn, true);
  assert.equal(stepUp(l), l, 'in the urn, nothing moves');
  assert.deepEqual(startLane().order, ['me', 'o1', 'o2', 'o3', 'o4', 'o5'], 'a fresh lane is not the one that moved');
});
