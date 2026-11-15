import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  MODEL, PROMPT_VERSION, SYSTEM_PROMPT, check, costOf, instruction, isPdf, isSettled, lastMove, laws, limitsFor, pageCount, plan, request, sameText, toSentences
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


test('the rule: no summary → made again, whatever failed before; a summary stays, whatever model or prompt made it', () => {
  const all = laws([ini('1', 'Projeto de Lei', 'a', '2026-10-01'), ini('2', 'Projeto de Lei', 'b', '2025-01-01'), ini('3', 'Proposta de Lei', 'c', '2026-10-27')]);
  const cur = { model: MODEL, promptVersion: PROMPT_VERSION };
  const p = plan(all, {
    1: { link: 'a', ...cur, failed: ['x'], attempts: 10 }, // a failure stored by an older run: tried again, no attempt limit
    2: { link: 'b', model: 'claude-sonnet-5-5', promptVersion: 'r5', sentences: [{ text: 'x.', pages: [1] }] },
    3: { link: 'c', tooLong: true, pages: 282 }
  });
  assert.deepEqual(p.make.map(l => l.id), ['1']);
  assert.deepEqual(p.keep.sort(), ['2', '3']);
  assert.equal(isSettled({ link: 'a', failed: ['o endereço não devolveu um PDF'] }), true, 'not a PDF: never sent, stands until the link changes');
});

test('the same PDF bytes under a new link reuse their summary, with no call', () => {
  const prev = { sha256: 'abc', model: 'claude-sonnet-5-5', promptVersion: 'r5', sentences: [{ text: 'x.', pages: [1] }] };
  assert.equal(sameText(prev, 'abc'), true);
  assert.equal(sameText(prev, 'def'), false);
  assert.equal(sameText({ sha256: 'abc', failed: ['x'] }, 'abc'), false);
  assert.equal(sameText(undefined, 'abc'), false);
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

test('a real answer: three sentences, each with its page, published', () => {
  const s = toSentences(IMI);
  assert.deepEqual(s.map(x => x.pages), [[2], [2], [3]]);
  assert.match(s[0].text, /^Os imóveis/);
  assert.deepEqual(check(s, 'end_turn'), []);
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

test('no content checks: a sentence without a citation, a long answer or a stray number is published; only a cut-off or empty answer is not', () => {
  const uncited = toSentences([...IMI.slice(0, 2), { type: 'text', text: 'Prevê ainda um plano para 2026.' }]);
  assert.deepEqual(check(uncited, 'end_turn'), []);
  assert.deepEqual(uncited.at(-1).pages, []);
  const long = toSentences([{ type: 'text', text: `${'palavra '.repeat(1000)}fim.` }]);
  assert.deepEqual(check(long, 'end_turn'), []);
  assert.match(check(toSentences(IMI), 'max_tokens').join(), /stop_reason max_tokens/);
  assert.match(check([], 'end_turn').join(), /resposta vazia/);
});

test('the length asked for grows with the text, in a straight line', () => {
  assert.deepEqual([3, 20, 60, 100].map(n => limitsFor(n).askWords), [75, 102, 166, 230]);
  assert.deepEqual([3, 20, 21, 60, 100].map(n => [limitsFor(n).minSentences, limitsFor(n).maxSentences]), [[2, 5], [2, 7], [3, 7], [3, 12], [3, 12]]);
});

test('the request: the PDF first with citations on, then the instruction; no short text, no title asked of anyone', () => {
  const r = request('QUJD', 'Projeto de Lei 1/XVII', 37, 'Projeto de Lei');
  assert.equal(r.model, MODEL);
  assert.equal(r.messages[0].content[0].type, 'document');
  assert.deepEqual(r.messages[0].content[0].citations, { enabled: true });
  assert.equal(r.messages[0].content[1].text, 'Tipo de iniciativa: Projeto de Lei. Este texto tem 37 páginas (texto longo). Escreve 3 a 9 frases, no máximo 129 palavras no total. Resume-o segundo as regras e cita o texto em todas as frases.');
  assert.match(request('QUJD', 'x', 7).messages[0].content[1].text, /7 páginas \(texto curto\)\. Escreve 2 a 6 frases, no máximo 81 palavras/);
  assert.match(instruction(3, 'Projeto de Lei', 'Altera a Lei da Nacionalidade'), /Título oficial: "Altera a Lei da Nacionalidade"\. Este texto tem 3 páginas/);
  assert.doesNotMatch(SYSTEM_PROMPT, /"Texto curto: |Título: /);
});

test('cost: Haiku; a call over 100,000 input tokens is priced at the higher rate', () => {
  assert.equal(costOf({ input_tokens: 50_000, output_tokens: 10_000 }), 0.01);
  assert.equal(costOf({ input_tokens: 1_000_000, output_tokens: 100_000 }), 0.75);
});
