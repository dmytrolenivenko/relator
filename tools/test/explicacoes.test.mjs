import test from 'node:test';
import assert from 'node:assert/strict';
import { afterCheck, answerText, capFor, checkDraft, checkReport, checkWarnings, cutWithoutSource, needsPdf, numbersLost, parseJson, request, systemPrompt, tierFor, userParts } from '../lib/explicacoes.mjs';

const good = id => ({
  id, hoje: 'O texto não indica como é hoje.', oQueMudaria: ['Os senhorios teriam de avisar com 60 dias.'], quemSeriaAfetado: 'Os inquilinos.',
  porque: 'Quem propõe diz que há abusos.', quando: 'O texto não indica quando começaria.', oQueOTextoNaoDiz: 'Nada de importante a assinalar neste texto.',
  cardText: 'Os senhorios teriam de avisar os inquilinos com 60 dias de antecedência antes de qualquer aumento da renda.'
});

test('a complete draft passes', () => assert.deepEqual(checkDraft('1', good('1')), []));
test('a draft with the wrong id, a short card, a party or tooling is refused', () => {
  assert.match(checkDraft('2', good('1')).join(), /id is/);
  assert.match(checkDraft('1', { ...good('1'), cardText: 'Curto demais.' }).join(), /cardText is 2 words/);
  assert.match(checkDraft('1', { ...good('1'), porque: 'Quem propõe, o PS, diz que há abusos.' }).join(), /names a party/);
  assert.match(checkDraft('1', { ...good('1'), hoje: 'Segundo o PDF, nada.' }).join(), /tooling/);
  assert.match(checkDraft('1', { ...good('1'), oQueMudaria: Array(7).fill('x') }).join(), /max 6/);
});
test('a report needs a list of issues with known severities, and an article coverage table', () => {
  assert.deepEqual(checkReport('1', { id: '1', issues: [], coverage: [] }), []);
  assert.match(checkReport('1', { id: '1', issues: [{ severity: 'huge' }], coverage: [] }).join(), /bad severity/);
  assert.match(checkReport('1', { id: '1', coverage: [] }).join(), /issues missing/);
  assert.match(checkReport('1', { id: '1', issues: [] }).join(), /coverage missing/);
  assert.match(checkReport('1', { id: '1', issues: [], coverage: [{ status: 'maybe' }] }).join(), /bad coverage status/);
});
test('a must-cover article left out is a medium issue by itself, so the law goes to the fixer', () => {
  const left = { article: '2.º/2', status: 'left out', mustCover: true };
  assert.equal(afterCheck(0, { issues: [], coverage: [left] }).stage, 'fix');
  assert.equal(afterCheck(0, { issues: [], coverage: [{ ...left, mustCover: false }] }).status, 'publish');
  assert.equal(afterCheck(2, { issues: [], coverage: [left] }).status, 'review');
});
test('the six sections are held to the cap of the law tier: Gemini\'s draft cap and the published cap differ', () => {
  const long = n => ({ ...good('1'), porque: 'Quem propõe diz que ' + 'palavra '.repeat(n) });
  assert.deepEqual(checkDraft('1', long(400), { tier: 300, stage: 'draft' }), []); // ~420 words: under 450
  assert.match(checkDraft('1', long(400), { tier: 300, stage: 'ready' }).join(), /max 300 for tier 300, ready/);
  assert.match(checkDraft('1', long(500), { tier: 300, stage: 'draft' }).join(), /max 450 for tier 300, draft/);
  assert.deepEqual(checkDraft('1', long(500), { tier: 400, stage: 'draft' }), []); // tier 400 allows 600
  assert.equal(capFor(500, 'draft'), 800);
  assert.equal(capFor(500, 'ready'), 600);
  assert.deepEqual(checkDraft('1', long(5000)), []); // no tier given: no cap (old callers)
});
test('warnings: a sentence over 25 words and a "hoje" that gives up', () => {
  const w = checkWarnings({ ...good('1'), porque: 'palavra '.repeat(29) + 'fim.' });
  assert.ok(w.some(x => /porque: a sentence of 30 words/.test(x)));
  assert.ok(w.some(x => /hoje says the text does not say/.test(x)));
  assert.deepEqual(checkWarnings({ ...good('1'), hoje: 'Hoje o limite é 20 garrafas.' }), []);
});
test('a review that loses a number: rule sections are flagged, background statistics only noted', () => {
  const draft = { ...good('1'), hoje: 'Havia 1,33 milhões de contratos.', oQueMudaria: ['Teria 20 dias úteis e 6 a 12 meses de carência.'], cardText: 'x' };
  const ready = { ...good('1'), oQueMudaria: ['Teria 20 dias úteis.'], cardText: 'y' };
  const lost = numbersLost(draft, ready);
  assert.deepEqual(lost.rules, ['6', '12']);
  assert.deepEqual(lost.background, ['1,33']);
});
test('cutting oQueMudaria by more than 15% without opening the source is reported', () => {
  const draft = { oQueMudaria: ['a b c d e f g h i j'] };
  assert.match(cutWithoutSource(draft, { oQueMudaria: ['a b c d e f g'], revisao: { fonte: 'nao' } }), /cut from 10 to 7/);
  assert.equal(cutWithoutSource(draft, { oQueMudaria: ['a b c d e f g'], revisao: { fonte: 'parcial' } }), null);
  assert.equal(cutWithoutSource(draft, { oQueMudaria: ['a b c d e f g h i'], revisao: { fonte: 'nao' } }), null);
});
test('publish = no high and no medium; two fix rounds at most; the checker verdict is ignored', () => {
  assert.equal(afterCheck(0, { verdict: 'rewrite', issues: [{ severity: 'low' }] }).status, 'publish');
  assert.equal(afterCheck(0, { issues: [{ severity: 'medium' }] }).stage, 'fix');
  assert.equal(afterCheck(2, { issues: [{ severity: 'high' }] }).status, 'review');
});
test('parseJson tolerates a code fence and refuses prose', () => {
  assert.deepEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => parseJson('sem json'));
});
test('answerText refuses a cut-off or empty answer and drops thought parts', () => {
  assert.throws(() => answerText({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{' }] } }] }), /MAX_TOKENS/);
  assert.throws(() => answerText({ candidates: [] }), /no candidate/);
  assert.equal(answerText({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'x', thought: true }, { text: '{}' }] } }] }), '{}');
});
test('glued numbers or a missing text layer send the PDF; tiers follow pages and authorisation laws', () => {
  assert.equal(needsPdf('Valor 600800 euros ' + 'palavra '.repeat(60)), true);
  assert.equal(needsPdf('Valor 1.000 euros em 12/05/2024 ' + 'palavra '.repeat(60)), false);
  assert.equal(needsPdf('=== pág. 1 ===\n'), true);
  assert.equal(tierFor(10, 'texto'), 300);
  assert.equal(tierFor(30, 'texto'), 400);
  assert.equal(tierFor(10, 'autorização legislativa ... decreto-lei ... anexo'), 500);
});
test('requests carry the brief, the text and JSON mode; the fix prompt includes the writing rules', () => {
  const briefs = { write: 'WRITE-RULES', check: 'CHECK-RULES', fix: 'FIX-RULES' };
  assert.match(systemPrompt('fix', briefs), /FIX-RULES[\s\S]*WRITE-RULES/);
  const parts = userParts('write', '1', { pages: 3, tier: 300 }, { original: 'TEXTO' });
  const body = request('write', 'sys', parts);
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.ok(body.contents[0].parts.some(p => p.text?.includes('TEXTO')));
});
