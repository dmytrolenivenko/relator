import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  MODEL, PROMPT_VERSION, cacheName, canReuseAnswer, check, costOf, isPdf, isSettled, lastMove, laws, limitsFor, needsCall, numbersIn, pageCount, plan,
  request, toSentences, wordCount, splitTitle, checkTitle, instruction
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

test('every kind of initiative, with its type; an empty link is no link', () => {
  const list = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-01'), ini('2', 'Projeto de Resolução', 'b'), ini('3', 'Proposta de Lei', ' ')]);
  assert.deepEqual(list.map(l => [l.id, l.type, l.link, l.number]), [['1', 'Projeto de Lei', 'a', '1/XVII'], ['2', 'Projeto de Resolução', 'b', '1/XVII'], ['3', 'Proposta de Lei', null, '1/XVII']]);
});

test('keep what is settled for an unchanged link, whatever its age; make one for a new or replaced text, newest movement first', () => {
  const all = laws([
    ini('1', 'Projeto de Lei', 'link-1', '2025-01-01'), // summarised long ago, still the same text
    ini('2', 'Projeto de Lei', 'link-2-new', '2026-10-20'), // the author replaced the text
    ini('3', 'Proposta de Lei', 'link-3', '2026-10-27'), // new
    ini('4', 'Projeto de Lei', 'link-4', '2026-01-01'), // never summarised, quiet: still made (there is no window any more)
    ini('5', 'Projeto de Lei', '', '2026-10-27'), // replaced, no link yet
    ini('6', 'Projeto de Lei', 'link-6', '2024-05-01') // summarised with an earlier model and prompt: stays
  ]);
  const cur = { model: MODEL, promptVersion: PROMPT_VERSION };
  const made = { sentences: [{ text: 'x.', pages: [1] }] };
  const stored = {
    1: { link: 'link-1', ...cur, ...made }, 2: { link: 'link-2-old', ...cur }, 5: { link: 'link-5-old', ...cur },
    6: { link: 'link-6', model: 'claude-sonnet-5-5', promptVersion: 'r5', ...made }, 9: { link: 'gone', ...cur }
  };
  const p = plan(all, stored);
  assert.deepEqual(p.keep.sort(), ['1', '6']);
  assert.deepEqual(p.make.map(l => l.id), ['3', '2', '4']); // most recent movement first
  assert.deepEqual(p.drop.sort(), ['2', '5', '9']);
  assert.deepEqual(p.noText, ['5']); // no text published: the page says so
});

test('a law with no text is listed as waiting for one, whatever its age', () => {
  const p = plan(laws([ini('1', 'Proposta de Lei', '', '2025-01-01'), ini('2', 'Proposta de Lei', '', '2026-10-20')]), {});
  assert.deepEqual(p.noText, ['1', '2']);
});

test('a new prompt or model remakes a failure, never a published summary', () => {
  const all = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-01'), ini('2', 'Projeto de Lei', 'b', '2025-01-01')]);
  const old = { model: MODEL, promptVersion: 'r0' };
  const p = plan(all, { 1: { link: 'a', ...old, failed: ['x'], attempts: 3 }, 2: { link: 'b', ...old, sentences: [{ text: 'x.', pages: [1] }] } });
  assert.deepEqual(p.make.map(l => l.id), ['1']);
  assert.deepEqual(p.keep, ['2']);
  assert.equal(isSettled({ link: 'a', ...old, failed: ['x'], attempts: 3 }), false);
});

test('a failed summary is tried again on later runs, up to three times; a too-long text is not downloaded again', () => {
  const all = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-27'), ini('2', 'Projeto de Lei', 'b', '2026-10-27'), ini('3', 'Proposta de Lei', 'c', '2026-10-27')]);
  const cur = { model: MODEL, promptVersion: PROMPT_VERSION };
  const p = plan(all, {
    1: { link: 'a', ...cur, failed: ['x'], attempts: 2 },
    2: { link: 'b', ...cur, failed: ['x'], attempts: 3 },
    3: { link: 'c', tooLong: true, pages: 282 }
  });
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

  const long = toSentences([{ type: 'text', text: `${'palavra '.repeat(limitsFor(3).maxWords)}fim. Outra frase.`, citations: [cit(1, 'x')] }]);
  assert.match(check(long, 'end_turn', 3).join(), /palavras/);

  assert.match(check(toSentences(IMI), 'max_tokens', 3).join(), /stop_reason max_tokens/);
  assert.match(check(toSentences(IMI.slice(0, 1)), 'end_turn', 3).join(), /1 frases/);
});

test('the bigger the text, the longer the summary may be: a straight line in the page count', () => {
  const words = n => toSentences([{ type: 'text', text: `${'palavra '.repeat(n - 5)}fim. Segunda frase. Terceira aqui.`, citations: [cit(1, 'x')] }]);
  const six = toSentences([1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ type: 'text', text: `Frase ${'a'.repeat(i)} acaba aqui. `, citations: [cit(i, 'x')] })));
  assert.deepEqual([3, 20, 60, 100].map(n => limitsFor(n).askWords), [75, 102, 166, 230]);
  assert.deepEqual([3, 20, 60, 100].map(n => limitsFor(n).maxWords), [150, 204, 332, 460]); // the check allows twice the ask, never under 120
  assert.deepEqual([3, 20, 21, 60, 100].map(n => [limitsFor(n).minSentences, limitsFor(n).maxSentences]), [[2, 5], [2, 7], [3, 7], [3, 12], [3, 12]]);
  assert.deepEqual(check(words(75), 'end_turn', 20), []); // the first prod run's 71 words must pass
  assert.match(check(words(210), 'end_turn', 20).join(), /210 palavras \(máximo 204\)/);
  assert.deepEqual(check(words(200), 'end_turn', 60), []); // a bigger text may say more
  assert.match(check(words(340), 'end_turn', 60).join(), /340 palavras \(máximo 332\)/);
  assert.match(check(six, 'end_turn', 10).join(), /8 frases \(2 a 6\)/);
  assert.deepEqual(check(six, 'end_turn', 60), []);
});

test('the request: the PDF first with citations on, then the instruction', () => {
  const r = request('QUJD', 'Projeto de Lei 1/XVII', 37, 'Projeto de Lei');
  assert.equal(r.model, MODEL);
  assert.equal(r.messages[0].content[0].type, 'document');
  assert.deepEqual(r.messages[0].content[0].citations, { enabled: true });
  assert.equal(r.messages[0].content[1].text, 'Tipo de iniciativa: Projeto de Lei. Este texto tem 37 páginas (texto longo). Escreve 3 a 9 frases, no máximo 129 palavras no total. Resume-o segundo as regras e cita o texto em todas as frases.');
  assert.match(request('QUJD', 'x', 7).messages[0].content[1].text, /7 páginas \(texto curto\)\. Escreve 2 a 6 frases, no máximo 81 palavras/);
});

test('cost: Haiku standard and batch (half); a call over 100,000 input tokens is priced at the higher rate', () => {
  assert.equal(costOf({ input_tokens: 50_000, output_tokens: 10_000 }), 0.01);
  assert.equal(costOf({ input_tokens: 50_000, output_tokens: 10_000 }, true), 0.005);
  assert.equal(costOf({ input_tokens: 1_000_000, output_tokens: 100_000 }), 0.75);
  assert.equal(costOf({ input_tokens: 1_000_000, output_tokens: 100_000 }, true), 0.375);
});

test('a note the model wrote to itself, or a list of article numbers, never reaches a reader, even with a citation', () => {
  const one = text => check([{ text, pages: [2], cited: '1700 2059 2080 2089' }, { text: 'Outra frase.', pages: [2], cited: '' }], 'end_turn', 10);
  assert.match(one('Assim: No uso da autorização legislativa — não usar; começar pelo conteúdo.').join(), /nota do modelo no resumo/);
  assert.match(one('Frase 1: o prazo passaria a ser de dois anos.').join(), /nota do modelo no resumo/);
  assert.match(one('Os artigos 1700.º, 2059.º, 2080.º e 2089.º passam a ter nova redação.').join(), /lista de artigos numa frase/);
  assert.deepEqual(one('O artigo 1700.º e o artigo 2059.º mudariam as regras da herança.'), []);
  assert.deepEqual(one('O prazo para aceitar a herança passaria a ser de dois anos.'), []);
});

test('r9: the answer starts with "Título: …"; splitTitle cuts that line off and leaves the summary (and its citations) alone', () => {
  const one = splitTitle([{ type: 'text', text: 'Título: Proibir roupa que esconde o rosto\n\nFicaria proibido usar roupa que esconda o rosto.', citations: [cit(2, 'é proibida a utilização')] }]);
  assert.equal(one.title, 'Proibir roupa que esconde o rosto');
  assert.equal(one.content[0].text, 'Ficaria proibido usar roupa que esconda o rosto.');
  assert.deepEqual(one.content[0].citations, [cit(2, 'é proibida a utilização')]);

  // the title line can end inside a block, or fill whole blocks; the summary's own blocks keep their citations
  const split = splitTitle([
    { type: 'text', text: 'Título: "Baixar o IVA da eletricidade."\n' },
    { type: 'text', text: '\nA eletricidade passaria a ter taxa reduzida', citations: [cit(1, 'taxa reduzida de IVA')] },
    { type: 'text', text: '. A lei entraria em vigor logo.', citations: [cit(2, 'dia seguinte')] }
  ]);
  assert.equal(split.title, 'Baixar o IVA da eletricidade');
  assert.deepEqual(toSentences(split.content).map(s => s.pages), [[1, 2], [2]]); // the full stop that ends sentence 1 sits in the second cited block
  assert.equal(toSentences(split.content)[0].text, 'A eletricidade passaria a ter taxa reduzida.');

  const none = [{ type: 'text', text: 'Sem título aqui.', citations: [cit(1, 'x')] }];
  assert.deepEqual(splitTitle(none), { title: null, content: none });
});

test('r9: a plain title must be short, one expression, not the bill\'s name, and use only numbers from the official title or the summary', () => {
  const summary = toSentences([{ type: 'text', text: 'Quem matasse um animal teria pena de 6 meses a 3 anos.', citations: [cit(1, 'prisão de 6 meses a 3 anos')] }]);
  const official = 'Procede à alteração do Código Penal e reforça a proteção dos animais';
  assert.deepEqual(checkTitle('Punir com prisão quem mate um animal', official, summary), []);
  assert.deepEqual(checkTitle('Prisão de 6 meses a 3 anos para quem mate um animal', official, summary), []); // numbers are in the summary
  assert.match(checkTitle(null, official, summary).join(), /sem título/);
  assert.match(checkTitle('Animais', official, summary).join(), /1 palavras|título com/);
  assert.match(checkTitle('Esta é uma frase muito comprida que nunca caberia num cartão nem num jogo de telemóvel de ninguém', official, summary).join(), /palavras/);
  assert.match(checkTitle('Proteger os animais. Punir quem os maltrate', official, summary).join(), /mais do que uma frase/);
  assert.match(checkTitle('Projeto de Lei sobre animais de companhia', official, summary).join(), /nomeia o diploma/);
  assert.match(checkTitle('Prisão de 5 anos para quem mate um animal', official, summary).join(), /número\(s\) do título fora/);
  assert.match(checkTitle('Hmm, preciso de pensar num título', official, summary).join(), /nota do modelo/);
});

test('r9: the official title goes to the model in the request, and a request without one is unchanged', () => {
  assert.match(instruction(3, 'Projeto de Lei', 'Altera a Lei da Nacionalidade'), /Tipo de iniciativa: Projeto de Lei\. Título oficial: "Altera a Lei da Nacionalidade"\. Este texto tem 3 páginas/);
  assert.equal(instruction(3, 'Projeto de Lei'), instruction(3, 'Projeto de Lei', null));
  const r = request('QUJD', 'Projeto de Lei 1/XVII', 5, 'Projeto de Lei', 'Altera a Lei da Nacionalidade');
  assert.match(r.messages[0].content[1].text, /Título oficial: "Altera a Lei da Nacionalidade"/);
  assert.match(r.system, /Título: /);
});
