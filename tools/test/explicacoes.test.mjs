import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptTitles, afterCheck, answerText, budgetIssues, buildPackages, capFor, checkDraft, checkReport, checkWarnings, cutWithoutSource, needsPdf, numbersLost, parseJson, request, systemPrompt, tierFor, userParts } from '../lib/explicacoes.mjs';

const good = id => ({
  id, hoje: 'O texto não indica como é hoje.', oQueMudaria: ['Os senhorios teriam de avisar com 60 dias.'], quemSeriaAfetado: 'Os inquilinos.',
  porque: 'Quem propõe diz que há abusos.', quando: 'O texto não indica quando começaria.', naPratica: 'Um inquilino com a renda a 600 €.\nHoje: o senhorio pode avisar sem prazo.\nCom esta lei: tem de avisar 60 dias antes.\nDiferença: o inquilino ganha tempo para decidir.',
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
  assert.deepEqual(checkDraft('1', long(370), { tier: 300, stage: 'draft' }), []); // ~440 words: under 450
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

/* The sixth section: "naPratica" (a string, or null). «O que o texto não diz» ("oQueOTextoNaoDiz") is gone for good since 2026-12-04. */
import { checkDraft as checkDraftSixth, sectionsText as sectionsTextSixth } from '../lib/explicacoes.mjs';
const sixth = { id: '1', tituloSimples: 'Subir o limite das despesas de educação', cardText: 'O limite do abatimento ao IRS das despesas de educação subiria de 800 € para 1000 € por agregado familiar a partir do próximo ano.', hoje: 'Hoje o limite é 800 €.', oQueMudaria: ['O limite sobe para 1000 €.'], quemSeriaAfetado: 'Famílias.', porque: 'Quem propõe diz que as despesas subiram.', quando: 'Do próximo ano.' };
test('sixth section: naPratica (a string or null) stands in for oQueOTextoNaoDiz', () => {
  assert.deepEqual(checkDraftSixth('1', { ...sixth, naPratica: 'Gasta 4 000 €.\nHoje: 800 €.\nCom esta lei: 1 000 €.' }), []);
  assert.deepEqual(checkDraftSixth('1', { ...sixth, naPratica: null }), []);
  assert.match(checkDraftSixth('1', { ...sixth, naPratica: '  ' }).join(), /naPratica/);
  assert.match(checkDraftSixth('1', { ...sixth, naPratica: 7 }).join(), /naPratica/);
});
test('sixth section: a new draft needs naPratica; the old section is refused at every stage; a ready file may lack naPratica', () => {
  assert.match(checkDraftSixth('1', sixth).join(), /naPratica missing/);
  assert.match(checkDraftSixth('1', { ...sixth, oQueOTextoNaoDiz: 'Nada.' }).join(), /naPratica missing.*oQueOTextoNaoDiz no longer exists/);
  assert.deepEqual(checkDraftSixth('1', sixth, { stage: 'ready' }), []);
  assert.match(checkDraftSixth('1', { ...sixth, oQueOTextoNaoDiz: 'Nada.' }, { stage: 'ready' }).join(), /oQueOTextoNaoDiz no longer exists/);
});
test('sixth section: naPratica counts in the sections text, null does not', () => {
  assert.ok(sectionsTextSixth({ ...sixth, naPratica: 'Exemplo único.' }).includes('Exemplo único.'));
  assert.ok(!sectionsTextSixth({ ...sixth, naPratica: null }).includes('null'));
});

/* «Na prática» for the packages made without it (Gemini's and the reviewed ones): written apart (examples.json), then it replaces the old sixth section. */
import { acceptExamples, exampleParts, EXAMPLE_SYSTEM } from '../lib/explicacoes.mjs';
const EX = 'Um inquilino com contrato de 5 anos.\nHoje: o senhorio pode avisar com 30 dias.\nCom esta lei: teria de avisar com 60 dias.\nDiferença: o inquilino ganha mais 30 dias para procurar casa.';
test('acceptExamples keeps a valid example, keeps null, drops the rest', () => {
  const ok = acceptExamples({ items: [
    { id: '1', naPratica: EX }, { id: '2', naPratica: null }, { id: '3', naPratica: 'Uma linha só.' },
    { id: '4', naPratica: EX.replace('Um inquilino', 'Segundo o PS, um inquilino') }, { id: '5', naPratica: EX.replace('60 dias', '60 dias (n.º 3 do artigo 5.º)') },
    { id: '9', naPratica: EX }, { id: '6', naPratica: 7 }, { id: '7' },
    { id: '8', naPratica: EX.replace('o senhorio pode avisar com 30 dias', 'o texto não diz como é hoje') }
  ] }, ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.deepEqual(ok, { 1: EX, 2: null });
});
test('exampleParts gives the model each law\'s own sections; the system prompt keeps the neutrality and no-invention rules', () => {
  const t = exampleParts([{ id: '1', cardText: 'C', hoje: 'H', oQueMudaria: ['a', 'b'], quemSeriaAfetado: 'Q', quando: 'W' }])[0].text;
  assert.match(t, /id 1\nCartão: C\nHoje: H\nO que mudaria: a \| b\nQuem seria afetado: Q\nQuando: W/);
  assert.match(EXAMPLE_SYSTEM, /Nunca estimes/); assert.match(EXAMPLE_SYSTEM, /nunca digas quem propôs/);
});
test('buildPackages: never publishes the old sixth section; an example in examples.json becomes naPratica, null stays null, none leaves it out', () => {
  const laws = { a: { status: 'publish', sha256: 'h1' }, b: { status: 'publish', sha256: 'h2' }, c: { status: 'publish', sha256: 'h3' } };
  const old = id => (({ naPratica, ...r }) => ({ ...r, oQueOTextoNaoDiz: 'Nada de importante a assinalar neste texto.' }))(good(id));
  const draft = { a: old('a'), b: old('b'), c: old('c') };
  const resumos = { a: { sha256: 'h1', plainTitle: 'Título simples de teste aqui' }, b: { sha256: 'h2', plainTitle: 'Título simples de teste aqui' }, c: { sha256: 'h3', plainTitle: 'Título simples de teste aqui' } };
  const out = buildPackages({ laws, ready: () => undefined, draft: id => draft[id], resumos, examples: { a: EX, b: null }, model: 'm' });
  assert.equal(out.a.naPratica, EX); assert.equal(out.a.oQueOTextoNaoDiz, undefined);
  assert.equal(out.b.naPratica, null); assert.equal(out.b.oQueOTextoNaoDiz, undefined);
  assert.equal('naPratica' in out.c, false); assert.equal(out.c.oQueOTextoNaoDiz, undefined);
});

test('needsRecheck: only content problems, a gap or a blind-test tell call for a second checker', async () => {
  const { needsRecheck, afterCheck } = await import('../lib/explicacoes.mjs');
  const rep = issues => ({ issues, coverage: [], blind: { guess: 'x', tells: [] } });
  assert.equal(needsRecheck(rep([{ section: 'plainLanguage', severity: 'medium' }, { section: 'all', severity: 'medium', by: 'script' }])), false);
  assert.equal(needsRecheck(rep([{ section: 'naPratica', severity: 'medium' }])), true);
  assert.equal(needsRecheck(rep([{ section: 'tituloSimples', severity: 'high' }])), true);
  assert.equal(needsRecheck({ ...rep([]), blind: { guess: 'x', tells: ['justiça fiscal'] } }), true);
  assert.equal(needsRecheck({ ...rep([]), coverage: [{ status: 'left out', mustCover: true }] }), true);
  assert.equal(afterCheck(1, rep([{ section: 'naPratica', severity: 'medium' }]), { maxRounds: 1 }).status, 'review');
  assert.equal(afterCheck(0, rep([{ section: 'naPratica', severity: 'medium' }]), { maxRounds: 1 }).stage, 'fix');
});

// ---------------------------------------------------------------- Vota tu laws in the Gemini job (2026-11-23)
import { acceptBlind, blindParts, checkVotaTuDraft, planBatches } from '../lib/explicacoes.mjs';

test('a Vota tu law gets BRIEF-votatu appended, and its checker skips the blind test (a call of its own does it)', () => {
  const b = { write: 'WRITE', check: 'CHECK', fix: 'FIX' };
  assert.doesNotMatch(systemPrompt('check', b), /VOTA TU/);
  const s = systemPrompt('check', b, 'VT RULES');
  assert.match(s, /SKIP RULE R/); assert.match(s, /VOTA TU RULES[\s\S]*VT RULES$/);
  assert.doesNotMatch(systemPrompt('write', b, 'VT'), /SKIP RULE R/);
});

test('the blind call sees only the title and the card', () => {
  const t = blindParts([{ id: '1', tituloSimples: 'Baixar o imposto', cardText: 'A taxa baixaria.', hoje: 'SEGREDO', porque: 'SEGREDO' }])[0].text;
  assert.match(t, /Baixar o imposto[\s\S]*A taxa baixaria/); assert.doesNotMatch(t, /SEGREDO/);
});

test('acceptBlind keeps valid guesses and only tells that are really on the card or title', () => {
  const laws = [{ id: '1', tituloSimples: 'Combater a injustiça fiscal', cardText: 'A taxa baixaria.' }, { id: '2', tituloSimples: 'x', cardText: 'y' }];
  assert.deepEqual(acceptBlind({ items: [{ id: '1', guess: 'esquerda', tells: ['injustiça fiscal', 'inventado'] }, { id: '2', guess: 'talvez', tells: [] }, { id: '9', guess: 'centro', tells: [] }] }, laws),
    { 1: { guess: 'esquerda', tells: ['injustiça fiscal'] } });
});

test('the check message carries no title-and-card block any more', () => {
  const draft = { tituloSimples: 'T', cardText: 'C' };
  assert.doesNotMatch(JSON.stringify(userParts('check', '1', { pages: 2, tier: 300, votaTu: true }, { original: 'TEXTO', draft })), /TITLE AND CARD/);
});

test('Vota tu and plain laws never share a call', () => {
  assert.deepEqual(planBatches([{ id: 'a', stage: 'write', pages: 2, group: 'votatu' }, { id: 'b', stage: 'write', pages: 2 }, { id: 'c', stage: 'write', pages: 2, group: 'votatu' }]), [['a', 'c'], ['b']]);
});

test('a Vota tu draft needs naPratica and not the old sixth section', () => {
  const { oQueOTextoNaoDiz, ...rest } = good('1');
  assert.match(checkVotaTuDraft('1', { ...rest, oQueOTextoNaoDiz: 'Nada.' }).join(), /oQueOTextoNaoDiz is replaced/);
  assert.deepEqual(checkVotaTuDraft('1', { ...rest, naPratica: null }), []);
});

test('simple title: 4 to 22 words (a 17-word title is fine, 23 is refused)', () => {
  const t = n => ({ ...good('1'), tituloSimples: 'Obrigar ' + 'palavra '.repeat(n - 1).trim() });
  assert.deepEqual(checkDraft('1', t(17)), []);
  assert.deepEqual(checkDraft('1', t(22)), []);
  assert.match(checkDraft('1', t(23)).join(), /tituloSimples is 23 words \(4-22\)/);
  assert.match(checkDraft('1', t(3)).join(), /tituloSimples is 3 words/);
});
