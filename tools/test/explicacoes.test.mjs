import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptTitles, afterCheck, answerText, budgetIssues, buildPackages, capFor, checkDraft, checkReport, checkWarnings, cutWithoutSource, needsPdf, numbersLost, parseJson, request, systemPrompt, tierFor, userParts } from '../lib/explicacoes.mjs';

const good = id => ({
  id, hoje: 'O texto não indica como é hoje.', oQueMudaria: ['Os senhorios teriam de avisar com 60 dias.'], quemSeriaAfetado: 'Os inquilinos.',
  porque: 'Quem propõe diz que há abusos.', quando: 'O texto não indica quando começaria.', oQueOTextoNaoDiz: 'Nada de importante a assinalar neste texto.',
  cardText: 'Os senhorios teriam de avisar os inquilinos com 60 dias de antecedência antes de qualquer aumento da renda.',
  tituloSimples: 'Obrigar a avisar 60 dias antes de aumentar a renda'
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

test('checkDraft: tituloSimples is required from new drafts, optional on older reviewed files', () => {
  const { tituloSimples, ...noTitle } = good('1');
  assert.match(checkDraft('1', noTitle).join(), /tituloSimples missing/);
  assert.deepEqual(checkDraft('1', noTitle, { stage: 'ready' }), []);
  assert.match(checkDraft('1', { ...good('1'), tituloSimples: 'Curto' }).join(), /tituloSimples is 1 words/);
  assert.match(checkDraft('1', { ...good('1'), tituloSimples: 'Proposta do Chega sobre rendas e avisos' }).join(), /names a party/);
});

test('budgetIssues: over the published cap or no simple title → a medium issue, only while a fix round is left', () => {
  const long = { ...good('1'), oQueMudaria: [Array(320).fill('palavra').join(' ')] };
  assert.equal(budgetIssues(good('1'), { tier: 300, round: 0 }).length, 0);
  assert.match(budgetIssues(long, { tier: 300, round: 0 })[0].problem, /published cap for this law is 300/);
  const { tituloSimples, ...noTitle } = good('1');
  assert.equal(budgetIssues(noTitle, { tier: 300, round: 1 })[0].section, 'tituloSimples');
  assert.deepEqual(budgetIssues(long, { tier: 300, round: 2 }), []);
});

test('buildPackages: ready wins, publish drafts only, stale text left out, title fallbacks, no builder notes', () => {
  const { tituloSimples, ...noTitle } = good('x');
  const laws = { a: { status: 'publish', sha256: 'h1' }, b: { status: 'review', sha256: 'h2' }, c: { status: 'publish', sha256: 'old' }, d: { status: 'vota-tu' }, e: { status: 'publish', sha256: 'h5' } };
  const files = {
    ready: { b: { ...good('b'), revisao: { por: 'Claude (Sonnet)', em: '2026-11-17' }, duvidas: ['x'] } },
    draft: { a: { ...noTitle, id: 'a', notas: ['y'] }, b: { ...good('b'), cardText: 'draft' }, c: good('c'), e: { ...noTitle, id: 'e' } }
  };
  const resumos = { a: { sha256: 'h1' }, b: { sha256: 'h2' }, c: { sha256: 'new' }, d: {}, e: { sha256: 'h5', plainTitle: 'Título simples vindo do resumo antigo' } };
  const out = buildPackages({ laws, ready: id => files.ready[id], draft: id => files.draft[id], resumos, titles: { a: 'Título simples escrito à parte pelo job' }, model: 'm' });
  assert.deepEqual(Object.keys(out).sort(), ['a', 'b', 'e']);
  assert.equal(out.b.made.reviewedBy, 'Claude (Sonnet)');
  assert.equal(out.b.cardText, good('b').cardText);
  assert.equal(out.a.tituloSimples, 'Título simples escrito à parte pelo job');
  assert.equal(out.e.tituloSimples, 'Título simples vindo do resumo antigo');
  assert.equal(out.a.notas, undefined); assert.equal(out.b.duvidas, undefined);
});

test('acceptTitles keeps only valid titles for the asked ids', () => {
  const ok = acceptTitles({ items: [{ id: '1', tituloSimples: 'Dar direito a renegociar o crédito à habitação.' }, { id: '2', tituloSimples: 'Curto' }, { id: '9', tituloSimples: 'Dar algo a quem não foi pedido aqui' }, { id: '3', tituloSimples: 'Aprovar a proposta do Chega sobre rendas' }] }, ['1', '2', '3']);
  assert.deepEqual(ok, { 1: 'Dar direito a renegociar o crédito à habitação' });
});

// ---------------------------------------------------------------- Vota tu (queue.cjs): the card is the question a player votes on
test('votaTuIssues: card length, legal words, a decider opening, and the blind test tells', async () => {
  const { votaTuIssues } = await import('../lib/explicacoes.mjs');
  const card = 'Os senhorios teriam de avisar os inquilinos com 60 dias de antecedência antes de qualquer aumento da renda.';
  assert.deepEqual(votaTuIssues({ ...good('1'), cardText: card }, { blind: { guess: 'não dá para saber', tells: [] } }, { round: 0 }), []);
  const long = { ...good('1'), cardText: Array(40).fill('palavra').join(' ') };
  assert.match(votaTuIssues(long, {}, { round: 0 })[0].problem, /40 words/);
  assert.match(votaTuIssues({ ...good('1'), cardText: card + ' Seria em sede de IRS.' }, {}, { round: 1 }).map(x => x.problem).join(), /em sede de/);
  assert.match(votaTuIssues({ ...good('1'), cardText: 'A Assembleia da República recomendaria ao Governo que os senhorios avisassem os inquilinos com 60 dias.' }, {}, { round: 0 }).map(x => x.problem).join(), /opens with who decides/);
  // At the last round the card's form is let go (a long but correct card beats none); a tell never is.
  assert.deepEqual(votaTuIssues(long, {}, { round: 2 }), []);
  const tell = votaTuIssues({ ...good('1'), cardText: card }, { blind: { guess: 'esquerda', tells: ['justiça fiscal', ' '] } }, { round: 2 });
  assert.equal(tell.length, 1); assert.equal(tell[0].quote, 'justiça fiscal'); assert.equal(tell[0].severity, 'medium');
});
test('checkVotaTuReport: the blind test is required on top of the shared report rules', async () => {
  const { checkVotaTuReport } = await import('../lib/explicacoes.mjs');
  const rep = { id: '1', issues: [], coverage: [{ article: '1.º', status: 'covered', mustCover: false }] };
  assert.match(checkVotaTuReport('1', rep).join(), /blind missing/);
  assert.deepEqual(checkVotaTuReport('1', { ...rep, blind: { guess: 'não dá para saber', tells: [] } }), []);
});
test('buildPackages: a Vota tu package wins over ready/ and Gemini, unless its text changed', () => {
  const laws = { a: { status: 'publish', sha256: 'h1' }, b: { status: 'vota-tu' } };
  const vt = { ...good('a'), cardText: 'Os senhorios teriam de avisar os inquilinos com 60 dias antes de aumentar a renda, em vez de 30.', sha256: 'h1', doneOn: '2026-11-20', duvidas: ['x'] };
  const resumos = { a: { sha256: 'h1' }, b: { sha256: 'new', plainTitle: 'Título' }, c: { sha256: 'h3', plainTitle: 'Obrigar a avisar antes de aumentar a renda' } };
  const { tituloSimples, ...noTitle } = good('c');
  const out = buildPackages({ laws, ready: id => (id === 'a' ? good('a') : undefined), draft: () => undefined, resumos, model: 'm',
    votatu: { a: vt, b: { ...good('b'), sha256: 'old' }, c: { ...noTitle, sha256: 'h3' } } });
  assert.deepEqual(Object.keys(out).sort(), ['a', 'c']);
  assert.equal(out.a.cardText, vt.cardText); assert.equal(out.a.made.by, 'Claude (Sonnet)'); assert.equal(out.a.made.on, '2026-11-20'); assert.equal(out.a.duvidas, undefined);
  assert.equal(out.c.tituloSimples, 'Obrigar a avisar antes de aumentar a renda');
});
