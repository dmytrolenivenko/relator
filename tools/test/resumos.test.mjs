import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  LIMITS, MODEL, PROMPT_VERSION, cacheName, canReuseAnswer, check, costOf, inWindow, isPdf, lastMove, laws, needsCall, numbersIn, pageCount, plan,
  request, toSentences, wordCount
} from '../lib/resumos.mjs';

const ini = (IniId, IniDescTipo, link, ...dates) => ({
  IniId, IniDescTipo, IniNr: '1', IniLeg: 'XVII', IniLinkTexto: link, IniEventos: dates.map(DataFase => ({ Fase: 'x', DataFase }))
});
const cit = (page, cited_text) => ({ type: 'page_location', start_page_number: page, end_page_number: page + 1, cited_text });

// The shape of a real answer (B0, Projeto de Lei 341/XVII): cited blocks, with small uncited ones between them.
const IMI = [
  { type: 'text', text: 'Os imóveis de habitação própria e permanente, com valor patrimonial tributário até 350 000 €, ficariam isentos de IMI durante seis anos.',
    citations: [cit(2, 'o período de isenção a conceder é de seis\r\nanos, aplicável a prédios urbanos cujo valor patrimonial tributário não exceda 350 \r\n000 €')] },
  { type: 'text', text: ' ' },
  { type: 'text', text: 'Este prazo poderia ser prolongado por mais dois anos, se a assembleia municipal aprovar.',
    citations: [cit(2, 'prorrogáveis por mais dois, mediante deliberação da assembleia municipal')] },
  { type: 'text', text: ' ' },
  { type: 'text', text: 'A medida entraria em vigor com o Orçamento do Estado seguinte à sua publicação.',
    citations: [cit(3, 'A presente Lei entra em vigor com o Orçamento do Estado subsequente à sua \r\npublicação.')] }
];

test('the latest phase date, whatever the order of the events', () => {
  assert.equal(lastMove(ini('1', 'Projeto de Lei', 'u', '2026-03-01', '2026-09-30T00:00:00', '2026-05-01')), '2026-09-30');
  assert.equal(lastMove(ini('1', 'Projeto de Lei', 'u')), null);
});

test('only Projetos and Propostas de Lei; an empty link is no link', () => {
  const list = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-01'), ini('2', 'Projeto de Resolução', 'b'), ini('3', 'Proposta de Lei', ' ')]);
  assert.deepEqual(list.map(l => [l.id, l.link, l.number]), [['1', 'a', '1/XVII'], ['3', null, '1/XVII']]);
});

test('the window counts days back from today, inclusive', () => {
  assert.equal(inWindow('2026-07-30', '2026-10-28'), true);
  assert.equal(inWindow('2026-07-29', '2026-10-28'), false);
  assert.equal(inWindow(null, '2026-10-28'), false);
});

test('keep the summary of an unchanged link, even out of the window; make one for a new or replaced text', () => {
  const all = laws([
    ini('1', 'Projeto de Lei', 'link-1', '2025-01-01'), // summarised long ago, still the same text
    ini('2', 'Projeto de Lei', 'link-2-new', '2026-10-20'), // the author replaced the text
    ini('3', 'Proposta de Lei', 'link-3', '2026-10-27'), // new
    ini('4', 'Projeto de Lei', 'link-4', '2026-01-01'), // never summarised, quiet: nothing
    ini('5', 'Projeto de Lei', '', '2026-10-27') // replaced, no link yet
  ]);
  const cur = { model: MODEL, promptVersion: PROMPT_VERSION };
  const stored = { 1: { link: 'link-1', ...cur }, 2: { link: 'link-2-old', ...cur }, 5: { link: 'link-5-old', ...cur }, 9: { link: 'gone', ...cur } };
  const p = plan(all, stored, '2026-10-28');
  assert.deepEqual(p.keep, ['1']);
  assert.deepEqual(p.make.map(l => l.id), ['3', '2']); // most recent movement first
  assert.deepEqual(p.drop.sort(), ['2', '5', '9']);
  assert.deepEqual(p.noText, ['5']); // in the window, no text published: the page says so
});

test('a law with no text and no recent movement is not listed as waiting for one', () => {
  const p = plan(laws([ini('1', 'Proposta de Lei', '', '2025-01-01'), ini('2', 'Proposta de Lei', '', '2026-10-09')]), {}, '2026-10-28');
  assert.deepEqual(p.noText, ['2']);
});

test('a new prompt or model remakes summaries in the window and leaves older ones labelled as they are', () => {
  const all = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-01'), ini('2', 'Projeto de Lei', 'b', '2025-01-01')]);
  const old = { model: MODEL, promptVersion: 'r0' };
  const p = plan(all, { 1: { link: 'a', ...old }, 2: { link: 'b', ...old } }, '2026-10-28');
  assert.deepEqual(p.make.map(l => l.id), ['1']);
  assert.deepEqual(p.keep, ['2']);
});

test('a failed summary is tried again on later runs, up to three times; a too-long text is not downloaded again', () => {
  const all = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-27'), ini('2', 'Projeto de Lei', 'b', '2026-10-27'), ini('3', 'Proposta de Lei', 'c', '2026-10-27')]);
  const cur = { model: MODEL, promptVersion: PROMPT_VERSION };
  const p = plan(all, {
    1: { link: 'a', ...cur, failed: ['x'], attempts: 2 },
    2: { link: 'b', ...cur, failed: ['x'], attempts: 3 },
    3: { link: 'c', tooLong: true, pages: 282 }
  }, '2026-10-28');
  assert.deepEqual(p.make.map(l => l.id), ['1']);
  assert.deepEqual(p.keep.sort(), ['2', '3']);
});

test('a paid answer is saved by its bytes, model and prompt, and reused unless it is a retry of a published failure', () => {
  assert.equal(cacheName('abc', 'm', 'r5'), 'abc-m-r5.json');
  assert.equal(cacheName('abc'), `abc-${MODEL}-${PROMPT_VERSION}.json`);
  const cur = { model: MODEL, promptVersion: PROMPT_VERSION };
  assert.equal(canReuseAnswer(undefined, 'abc'), true, 'a failed run published nothing: its answers are reused');
  assert.equal(canReuseAnswer({ link: 'a', sha256: 'abc', ...cur, sentences: [] }, 'abc'), true);
  assert.equal(canReuseAnswer({ link: 'a', sha256: 'abc', ...cur, failed: ['x'] }, 'abc'), false, 'a published failure is asked again');
  assert.equal(canReuseAnswer({ link: 'a', sha256: 'old', ...cur, failed: ['x'] }, 'abc'), true, 'other bytes: not a retry');
});

test('the API is called again only for new bytes, a new model or a new prompt', () => {
  const prev = { sha256: 'abc', model: MODEL, promptVersion: PROMPT_VERSION };
  assert.equal(needsCall(prev, 'abc'), false);
  assert.equal(needsCall(prev, 'def'), true);
  assert.equal(needsCall({ ...prev, promptVersion: 'r0' }, 'abc'), true);
  assert.equal(needsCall(undefined, 'abc'), true);
});

test('page count from a plain page tree and from a compressed object stream', () => {
  const plain = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >> endobj\n');
  assert.equal(pageCount(plain, zlib.inflateSync), 2);
  const packed = zlib.deflateSync(Buffer.from('<< /Count 37 /Kids [5 0 R] /Type /Pages >>'));
  const pdf = Buffer.concat([Buffer.from('%PDF-1.5\n7 0 obj << /Type /ObjStm /Filter /FlateDecode >> stream\n'), packed, Buffer.from('\nendstream\n')]);
  assert.equal(pageCount(pdf, zlib.inflateSync), 37);
  assert.equal(pageCount(Buffer.from('%PDF-1.7 nothing'), zlib.inflateSync), 0);
  assert.equal(isPdf(pdf), true);
  assert.equal(isPdf(Buffer.from('<!DOCTYPE html>')), false);
});

test('numbers compare across the ways a text writes them', () => {
  assert.deepEqual(numbersIn('até 350.000 €'), ['350000']);
  assert.deepEqual(numbersIn('até 350 000 €'), ['350000']);
  assert.deepEqual(numbersIn('não exceda 350 \r\n000 €'), ['350000']);
  assert.deepEqual(numbersIn('taxas de 12,2 % e 34,6 %'), ['12,2', '34,6']);
  assert.deepEqual(numbersIn('o artigo 46.º da Lei n.º 23/2007'), ['46', '23', '2007']);
  assert.deepEqual(numbersIn('há pelo menos 2 anos, desde 2025'), ['2', '2025']);
});

test('words as a reader counts them', () => {
  assert.equal(wordCount('Até 350 000 € — durante seis anos.'), 5);
});

test('a real answer: three sentences, each with its page; passes the checks', () => {
  const s = toSentences(IMI);
  assert.deepEqual(s.map(x => x.pages), [[2], [2], [3]]);
  assert.match(s[0].text, /^Os imóveis/);
  assert.deepEqual(check(s, 'end_turn', 3), []);
});

test('a sentence across an uncited connector still gets the pages of the blocks it overlaps', () => {
  const s = toSentences([
    { type: 'text', text: 'Proíbe lotarias em hospitais', citations: [cit(9, 'lotaria dentro de estabelecimentos de saúde')] },
    { type: 'text', text: ' e ' },
    { type: 'text', text: 'prevê um plano nacional.', citations: [cit(9, 'plano nacional')] },
    { type: 'text', text: ' A lei entraria em vigor no dia seguinte.', citations: [cit(10, 'entra em vigor no dia seguinte')] }
  ]);
  assert.equal(s.length, 2);
  assert.deepEqual(s.map(x => x.pages), [[9], [10]]);
});

test('no summary when a sentence cites nothing, a number is not in its excerpt, it is too long, or the model stopped early', () => {
  const uncited = toSentences([...IMI.slice(0, 2), { type: 'text', text: 'Prevê ainda um plano para 2026.' }]);
  assert.match(check(uncited, 'end_turn', 3).join(), /frase sem citação/);

  const wrongNumber = toSentences([{ type: 'text', text: 'A isenção duraria 8 anos. Aplica-se a casas.', citations: [cit(2, 'seis anos, prorrogáveis por mais dois')] }]);
  assert.match(check(wrongNumber, 'end_turn', 3).join(), /fora do excerto citado: 8/);

  const long = toSentences([{ type: 'text', text: `${'palavra '.repeat(LIMITS.short.maxWords)}fim. Outra frase.`, citations: [cit(1, 'x')] }]);
  assert.match(check(long, 'end_turn', 3).join(), /palavras/);

  assert.match(check(toSentences(IMI), 'max_tokens', 3).join(), /stop_reason max_tokens/);
  assert.match(check(toSentences(IMI.slice(0, 1)), 'end_turn', 3).join(), /1 frases/);
});

test('the bigger the text, the longer the summary may be', () => {
  const words = n => toSentences([{ type: 'text', text: `${'palavra '.repeat(n - 5)}fim. Segunda frase. Terceira aqui.`, citations: [cit(1, 'x')] }]);
  const five = toSentences([1, 2, 3, 4, 5].map(i => ({ type: 'text', text: `Frase ${'a'.repeat(i)} acaba aqui. `, citations: [cit(i, 'x')] })));
  assert.deepEqual(check(words(75), 'end_turn', 20), []); // the first prod run's 71 words must pass
  assert.match(check(words(100), 'end_turn', 20).join(), /100 palavras \(máximo 90\)/); // 20 pages: short
  assert.deepEqual(check(words(170), 'end_turn', 21), []); // 21 pages: long, up to 180 words
  assert.match(check(words(200), 'end_turn', 60).join(), /200 palavras \(máximo 180\)/);
  assert.match(check(five, 'end_turn', 10).join(), /5 frases \(2 a 4\)/);
  assert.deepEqual(check(five, 'end_turn', 60), []);
});

test('the request: the PDF first with citations on, then the instruction', () => {
  const r = request('QUJD', 'Projeto de Lei 1/XVII', 37);
  assert.equal(r.model, MODEL);
  assert.equal(r.messages[0].content[0].type, 'document');
  assert.deepEqual(r.messages[0].content[0].citations, { enabled: true });
  assert.equal(r.messages[0].content[1].text, 'Este texto tem 37 páginas (texto longo). Escreve 3 a 7 frases, no máximo 120 palavras no total. Resume-o segundo as regras.');
  assert.match(request('QUJD', 'x', 7).messages[0].content[1].text, /7 páginas \(texto curto\)\. Escreve 2 a 4 frases, no máximo 55 palavras/);
});

test('cost: standard and batch (half)', () => {
  assert.equal(costOf({ input_tokens: 1_000_000, output_tokens: 100_000 }), 3);
  assert.equal(costOf({ input_tokens: 1_000_000, output_tokens: 100_000 }, true), 1.5);
});
