import test from 'node:test';
import assert from 'node:assert/strict';
import { BATCH_MAX_LAWS, BATCH_MAX_PAGES, SOLO_ABOVE_PAGES, batchSystemPrompt, planBatches, splitBatch, userPartsBatch } from '../lib/explicacoes.mjs';

const law = (id, pages, extra = {}) => ({ id, stage: 'write', pages, ...extra });

test('short laws of one stage share a call, up to the law limit', () => {
  const plan = planBatches(Array.from({ length: 7 }, (_, k) => law('a' + k, 2)));
  assert.deepEqual(plan.map(c => c.length), [BATCH_MAX_LAWS, BATCH_MAX_LAWS, 1]);
  assert.deepEqual(plan[0], ['a0', 'a1', 'a2']); // queue order is kept
});

test('a law over the page limit, a PDF-fed law and a law that failed in a batch each go alone', () => {
  const plan = planBatches([law('s1', 2), law('long', SOLO_ABOVE_PAGES + 1), law('pdf', 3, { solo: true }), law('s2', 2), law('failed', 1, { solo: true })]);
  assert.deepEqual(plan, [['s1', 's2'], ['long'], ['pdf'], ['failed']]);
});

test('a law of exactly the page limit may still be batched', () => {
  assert.deepEqual(planBatches([law('x', SOLO_ABOVE_PAGES), law('y', 1)]), [['x', 'y']]);
});

test('the pages of a call are capped together', () => {
  const plan = planBatches([law('a', 10), law('b', 10), law('c', 10)]);
  assert.ok(10 + 10 <= BATCH_MAX_PAGES && 30 > BATCH_MAX_PAGES);
  assert.deepEqual(plan, [['a', 'b'], ['c']]);
});

test('laws at different stages never share a call', () => {
  const plan = planBatches([law('w1', 1), law('c1', 1, { stage: 'check' }), law('w2', 1), law('c2', 1, { stage: 'check' })]);
  assert.deepEqual(plan, [['w1', 'w2'], ['c1', 'c2']]);
});

test('maxLaws 1 turns batching off', () => {
  assert.deepEqual(planBatches([law('a', 1), law('b', 1)], { maxLaws: 1 }), [['a'], ['b']]);
});

test('splitBatch matches answers to laws by id, even a numeric one, and leaves a missing law undefined', () => {
  const out = splitBatch(['1', '2', '3'], { items: [{ id: 2, x: 'b' }, { id: '1', x: 'a' }, { id: '9', x: 'stranger' }] });
  assert.equal(out['1'].x, 'a');
  assert.equal(out['2'].x, 'b');
  assert.equal(out['3'], undefined);
  assert.ok(!('9' in out));
});

test('splitBatch: a single law may answer with the bare object; a batch without items gives nothing', () => {
  assert.equal(splitBatch(['1'], { id: '1', x: 'a' })['1'].x, 'a');
  assert.equal(splitBatch(['1', '2'], { id: '1' })['1'], undefined);
});

test('the first answer for an id wins (a model that repeats a law does not overwrite it)', () => {
  assert.equal(splitBatch(['1'], { items: [{ id: '1', x: 'first' }, { id: '1', x: 'second' }] })['1'].x, 'first');
});

test('a batch prompt tells the model to keep laws apart; a single law gets the plain prompt', () => {
  const briefs = { write: 'W', check: 'C', fix: 'F' };
  assert.match(batchSystemPrompt('write', briefs, 3), /3 DIFFERENT laws/);
  assert.doesNotMatch(batchSystemPrompt('write', briefs, 1), /DIFFERENT laws/);
});

test('the batch message wraps each law in its own markers', () => {
  const mk = id => ({ id, L: { pages: 2, tier: 300 }, ctx: { original: 'TEXT-' + id } });
  const text = userPartsBatch('write', [mk('1'), mk('2')]).map(p => p.text).join('\n');
  assert.match(text, /<<<LAW 1>>>[\s\S]*TEXT-1[\s\S]*<<<END 1>>>[\s\S]*<<<LAW 2>>>[\s\S]*TEXT-2[\s\S]*<<<END 2>>>/);
  assert.match(text, /items/);
});
