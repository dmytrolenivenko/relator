import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/* «Esquerda ou direita?» (lado-rules.ts): the 18 questions, the mixed answer order, your place and the survey's party places. */
const R = await importTs('src/app/features/vota-tu/lado-rules.ts');

test('lado: 18 questions, 9 per axis, 5 answers each, never naming a party', () => {
  assert.equal(R.QUESTIONS.length, 18);
  assert.equal(R.QUESTIONS.filter(q => q.ax === 'eco').length, 9);
  for (const q of R.QUESTIONS) {
    assert.equal(q.o.length, 5);
    assert.doesNotMatch(q.q + q.o.join(' '), /\b(PSD|PS|CH|Chega|IL|Livre|PCP|BE|PAN|JPP|CDS)\b/);
  }
});

test('lado: each question shows its 5 answers once, in a mixed order (not always left to right)', () => {
  for (const o of R.ORDER) assert.deepEqual([...o].sort(), [0, 1, 2, 3, 4]);
  assert.ok(R.ORDER.filter(o => o.join() === '0,1,2,3,4').length <= 1);
});

test('lado: your place is the mean per axis; Tanto faz does not count; the words follow the bands', () => {
  const all = (k, ax) => Object.fromEntries(R.QUESTIONS.map((q, i) => [i, q.ax === ax ? k : 'x']));
  assert.equal(R.axisOf(all(0, 'eco'), 'eco'), -1);
  assert.equal(R.axisOf(all(4, 'soc'), 'soc'), 1);
  assert.equal(R.axisOf(all(0, 'eco'), 'soc'), null); // only Tanto faz there
  assert.equal(R.sideLabel(-1), 'esquerda');
  assert.equal(R.sideLabel(0), 'centro');
  assert.equal(R.sideLabel(0.4), 'centro-direita');
  assert.equal(R.sideLabel(1), 'direita');
  assert.ok(!R.QUESTIONS.some(() => false) && ![-1, -0.7, 0, 0.7, 1].some(v => /radical/.test(R.sideLabel(v))));
});

test('lado: parties come only from the survey (−1…+1), JPP is not placed, and the survey order holds', () => {
  for (const u of Object.keys(R.CHES)) {
    const p = R.partyPlace(u);
    assert.ok(p.eco >= -1 && p.eco <= 1 && p.soc >= -1 && p.soc <= 1, u);
  }
  assert.equal(R.partyPlace('JPP'), null);
  const eco = u => R.partyPlace(u).eco;
  assert.ok(eco('PCP') < eco('PS') && eco('PS') < eco('AD') && eco('AD') < eco('CH'));
  assert.match(R.RULE_LADO, /Chapel Hill/);
});

test('lado: a broken stored record keeps only valid answers; too few answers on an axis is counted', () => {
  assert.deepEqual(R.cleanAnswers({ 0: 99, 1: 'x', 2: 3, 40: 1, a: 2, 3: 1.5 }), { 1: 'x', 2: 3 });
  assert.deepEqual(R.cleanAnswers(null), {});
  assert.equal(R.answeredOn({ 0: 1, 2: 'x', 4: 0 }, 'eco'), 2);
  assert.equal(R.MIN_ANSWERS, 3);
});
