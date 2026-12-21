import test from 'node:test';
import assert from 'node:assert/strict';
import { nightlyRunDue, judge, lisbonHour, numberDiff, parseAnswer, pickQueue, polishSystem, scriptNotes, OPUS_MAX_TRIES } from '../lib/explicacoes-opus.mjs';

const card = 'A taxa geral do imposto sobre as empresas baixaria de 20 % para 17 % a partir de 2027, o que tocaria todas as empresas com lucros.';
const base = () => ({
  tituloSimples: 'Baixar a taxa geral do imposto das empresas para 17 %',
  cardText: card,
  hoje: 'A taxa geral é de 20 %.',
  oQueMudaria: ['A taxa passa de 20 % para 17 %.', 'Aplica-se a partir de 2027.'],
  quemSeriaAfetado: 'Todas as empresas com lucros.',
  porque: 'Quem propõe diz que a taxa baixa aproxima Portugal dos vizinhos.',
  quando: 'Em 2027.',
  naPratica: 'Uma empresa com 100 000 € de lucro paga hoje 20 000 €.\nSe passar: paga 17 000 €.\nDiferença: 3 000 €.'
});

test('the queue: newest first, only finished Gemini laws whose text did not change, nothing already judged, nothing of the Vota tu Opus pool', () => {
  const laws = { 1: { sha256: 'a' }, 2: { sha256: 'b' }, 3: { sha256: 'c' }, 4: { sha256: 'd' }, 5: { sha256: 'e' }, 6: { sha256: 'f' } };
  const resumos = { 1: { sha256: 'a' }, 2: { sha256: 'b' }, 3: { sha256: 'c' }, 4: { sha256: 'CHANGED' }, 5: { sha256: 'e' } };
  const q = pickQueue({
    geminiIds: ['1', '2', '3', '4', '5', '6'], opusIds: ['5'], laws, resumos,
    done: { 2: { sha256: 'b' } }, todo: {}, tries: {}
  });
  assert.deepEqual(q, ['3', '1']); // 2 done, 4 text changed, 5 is Opus's already, 6 not in resumos
});

test('the queue: a law whose text changed since it was judged comes round again; the limit applies', () => {
  const laws = { 1: { sha256: 'new' }, 2: { sha256: 'b' }, 3: { sha256: 'c' } }, resumos = { 1: { sha256: 'new' }, 2: { sha256: 'b' }, 3: { sha256: 'c' } };
  assert.deepEqual(pickQueue({ geminiIds: ['1', '2', '3'], laws, resumos, done: { 1: { sha256: 'old' } }, todo: { 2: { sha256: 'b' } }, tries: {} }), ['3', '1']);
  assert.deepEqual(pickQueue({ geminiIds: ['1', '2', '3'], laws, resumos, done: {}, todo: {}, tries: {} }, 2), ['3', '2']);
});

test('the queue: a law that spent its tries waits for the same text, not for a new one', () => {
  const laws = { 1: { sha256: 'a' } }, resumos = { 1: { sha256: 'a' } };
  assert.deepEqual(pickQueue({ geminiIds: ['1'], laws, resumos, done: {}, todo: {}, tries: { 1: { n: OPUS_MAX_TRIES, sha256: 'a' } } }), []);
  assert.deepEqual(pickQueue({ geminiIds: ['1'], laws, resumos, done: {}, todo: {}, tries: { 1: { n: OPUS_MAX_TRIES, sha256: 'old' } } }), ['1']);
});

test('parseAnswer takes plain JSON, a fenced block, and JSON with words around it', () => {
  assert.deepEqual(parseAnswer('{"items":[]}'), { items: [] });
  assert.deepEqual(parseAnswer('```json\n{"items":[1]}\n```'), { items: [1] });
  assert.deepEqual(parseAnswer('Aqui está:\n{"items":[2]}\nFim.'), { items: [2] });
  assert.equal(parseAnswer('not json'), undefined);
});

test('judge: ok keeps the original; needs_source needs a reason', () => {
  const r = judge('1', { id: '1', verdict: 'ok', reason: 'clear' }, base());
  assert.equal(r.kind, 'done'); assert.equal(r.verdict, 'ok'); assert.deepEqual(r.pkg, base());
  assert.deepEqual(judge('1', { id: '1', verdict: 'needs_source', reason: 'Cannot tell who pays.' }, base()), { kind: 'todo', reason: 'Cannot tell who pays.' });
  assert.equal(judge('1', { id: '1', verdict: 'needs_source' }, base()).kind, 'retry');
  assert.equal(judge('1', undefined, base()).kind, 'retry');
  assert.equal(judge('1', { id: '1', verdict: 'maybe' }, base()).kind, 'retry');
});

test('judge: a fixed package passes the Vota tu checks, and may not add or drop a number', () => {
  const better = { ...base(), cardText: 'A taxa geral do imposto das empresas baixaria de 20 % para 17 % a partir de 2027, para todas as empresas com lucros.' };
  assert.equal(judge('1', { id: '1', verdict: 'fixed', package: better }, base()).kind, 'done');
  const added = judge('1', { id: '1', verdict: 'fixed', package: { ...better, quando: 'Em 2027, e 2028.' } }, base());
  assert.equal(added.kind, 'retry'); assert.match(added.why.join(), /new number.*2028/);
  const lost = judge('1', { id: '1', verdict: 'fixed', package: { ...better, naPratica: 'Uma empresa paga menos imposto.' } }, base());
  assert.equal(lost.kind, 'retry'); assert.match(lost.why.join(), /dropped.*100/);
  assert.equal(judge('1', { id: '1', verdict: 'fixed', package: { ...better, cardText: 'Curto.' } }, base()).kind, 'retry');
  assert.match(judge('1', { id: '1', verdict: 'fixed', package: { ...better, porque: 'Quem propõe, o PSD, diz isto.' } }, base()).why.join(), /party/);
  const extra = judge('1', { id: '1', verdict: 'fixed', package: { ...better, oQueOTextoNaoDiz: 'x' } }, base()); // a field outside the package is dropped, never published
  assert.equal(extra.kind, 'done'); assert.ok(!('oQueOTextoNaoDiz' in extra.pkg));
});

test('numberDiff sees decimals and thousands as one number', () => {
  assert.deepEqual(numberDiff({ cardText: '1,5 % e 100.000 €' }, { cardText: '1,5 % e 100.000 €' }), { added: [], lost: [] });
  assert.deepEqual(numberDiff({ cardText: '1,5 %' }, { cardText: '1,6 %' }), { added: ['1,6'], lost: ['1,5'] });
});

test('scriptNotes: a card outside 15-35 words and a section total over the cap are told to Opus up front', () => {
  assert.deepEqual(scriptNotes(base(), 300), []);
  assert.match(scriptNotes({ ...base(), cardText: 'Curto demais.' }, 300).join(), /card is 2 words/);
  assert.match(scriptNotes({ ...base(), hoje: 'palavra '.repeat(400) }, 300).join(), /six sections are/);
});

test('the system prompt carries the preamble, the writing brief and the Vota tu brief last', () => {
  const s = polishSystem({ write: 'WRITE-BRIEF', votatu: 'VOTATU-BRIEF' });
  assert.ok(s.startsWith('You are the OPUS REVIEWER'));
  assert.ok(s.indexOf('WRITE-BRIEF') < s.indexOf('VOTATU-BRIEF'));
  assert.match(s, /needs_source/);
});

test('Lisbon hour: 02:xx in winter is 02:xx UTC, in summer 01:xx UTC', () => {
  assert.equal(lisbonHour(new Date('2026-12-17T02:30:00Z')), 2);
  assert.equal(lisbonHour(new Date('2026-07-17T01:30:00Z')), 2);
  assert.ok(nightlyRunDue(new Date('2026-12-17T02:10:00Z')));
  assert.ok(!nightlyRunDue(new Date('2026-12-17T01:10:00Z')));             // 01:10 in Lisbon: too early
  assert.ok(nightlyRunDue(new Date('2026-12-18T08:00:00Z')));              // GitHub started it 6 hours late: still tonight's run
  assert.ok(!nightlyRunDue(new Date('2026-12-18T10:05:00Z')));             // past the window
  const ran = [{ on: '2026-12-18T02:20:00Z', event: 'schedule' }];
  assert.ok(!nightlyRunDue(new Date('2026-12-18T05:10:00Z'), ran));        // tonight's run is done: the backup cron stops
  assert.ok(nightlyRunDue(new Date('2026-12-18T05:10:00Z'), [{ on: '2026-12-18T00:30:00Z', event: 'schedule' }, { on: '2026-12-18T03:00:00Z', event: 'workflow_dispatch' }])); // before 02:00, or by hand: does not count
  assert.ok(nightlyRunDue(new Date('2026-12-19T02:10:00Z'), ran));         // the next night
  assert.ok(nightlyRunDue(new Date('2026-07-17T02:10:00Z')));              // summer, 03:10 in Lisbon
});

// ---------------------------------------------------------------- the source lane
import { judgeSource, pickSourceQueue, sourceBlock, textNumbers, unsourcedNumbers, writeSystem, AUTH_RE, LIMIT_RE } from '../lib/explicacoes-opus.mjs';

const SOURCE = 'Artigo 1.º A taxa geral é de 20 % e passa a 17 % a partir de 2027. Uma empresa com 100 000 € de lucro paga hoje 20 000 € e pagaria 17 000 €, menos 3 000 €.';

test('source lane: numbers are matched by value, so «35 milhões» and «35 000 000» are the same, and natural rounding is allowed', () => {
  const has = textNumbers('Um apoio de 35 000 000 euros, 1,5 vezes o valor, e 497 000 pessoas.');
  assert.ok(has.has(35e6)); assert.ok(has.has(1.5)); assert.ok(has.has(497000));
  const p = cardText => ({ tituloSimples: 'Apoio', cardText });
  assert.deepEqual(unsourcedNumbers(p('Um apoio de 35 milhões de euros para quase 500 mil pessoas.'), 'apoio de 35 000 000 euros; 497 000 pessoas'), []);
  assert.deepEqual(unsourcedNumbers(p('O valor sobe para 600 mil pessoas.'), 'apoio de 35 000 000 euros; 497 000 pessoas'), ['600 mil']); // no «cerca de», and 20 % away
  assert.deepEqual(unsourcedNumbers(p('Cerca de 300 mil pessoas.'), '497 000 pessoas'), ['300 mil']); // «cerca de» does not excuse a number far from the text's
  assert.deepEqual(unsourcedNumbers({ ...base(), quando: 'Em 2028.' }, SOURCE), ['2028']);
  assert.deepEqual(unsourcedNumbers({ tituloSimples: 'um dois 3', cardText: 'x' }, 'nada'), []); // single digits are left alone
});

test('source lane: the «Na prática» example may use made-up figures, the other sections may not', () => {
  const ex = { ...base(), naPratica: 'Por exemplo, uma empresa com 250 000 € de lucro pagaria 42 500 €.\nHoje paga 50 000 €.\nDiferença: 7 500 €.' };
  assert.deepEqual(unsourcedNumbers(ex, SOURCE), []);
  assert.deepEqual(unsourcedNumbers({ ...ex, hoje: 'A taxa geral é de 21 %.' }, SOURCE), ['21']);
});

test('source lane: a package whose numbers are all in the text is written; one with a number the text lacks is refused', () => {
  const ok = judgeSource('1', { verdict: 'written', reason: 'clear', package: base() }, { tier: 300, source: SOURCE });
  assert.equal(ok.kind, 'done'); assert.equal(ok.verdict, 'written');
  const bad = judgeSource('1', { verdict: 'written', reason: 'x', package: { ...base(), quando: 'Em 2031.' } }, { tier: 300, source: SOURCE });
  assert.equal(bad.kind, 'retry'); assert.match(bad.why.join(' '), /does not support: 2031/);
});

test('source lane: needs_human needs a reason, an unknown verdict or a missing item is a retry', () => {
  assert.deepEqual(judgeSource('1', { verdict: 'needs_human', reason: 'text cut off after article 3' }, { source: SOURCE }), { kind: 'human', reason: 'text cut off after article 3' });
  assert.equal(judgeSource('1', { verdict: 'needs_human' }, { source: SOURCE }).kind, 'retry');
  assert.equal(judgeSource('1', { verdict: 'fixed', package: base() }, { source: SOURCE }).kind, 'retry');
  assert.equal(judgeSource('1', undefined, { source: SOURCE }).kind, 'retry');
});

test('source lane: the block carries the text, and the draft with its doubt only for a parked law', () => {
  const plain = sourceBlock({ id: '7', officialTitle: 'Lei X', tier: 300, text: 'TEXTO' });
  assert.match(plain, /### LEI 7/); assert.match(plain, /TEXTO OFICIAL:\nTEXTO/); assert.doesNotMatch(plain, /Rascunho/);
  const parked = sourceBlock({ id: '7', officialTitle: 'Lei X', tier: 400, text: 'TEXTO', draft: base(), doubt: 'which amount?' });
  assert.match(parked, /Limite das seis secções juntas: 450/); assert.match(parked, /which amount\?/); assert.match(parked, /Rascunho anterior/);
  assert.match(writeSystem({ write: 'W', votatu: 'V' }), /OPUS WRITER[\s\S]*W[\s\S]*V/);
});

test('source lane queue: new and changed laws first (newest first), then the parked ones; nothing without a link, too long, in NeedsHuman, or out of tries', () => {
  const r = (sha, extra = {}) => ({ link: 'https://x/y.pdf', pages: 4, sha256: sha, ...extra });
  const resumos = { 1: r('a'), 2: r('b'), 3: r('c'), 4: r('CHANGED'), 5: r('e', { link: undefined }), 6: r('f', { pages: 90 }), 7: r('g'), 8: r('h'), 9: r('i'), 10: r('j') };
  const laws = { 1: { sha256: 'a' }, 4: { sha256: 'old' }, 8: { sha256: 'h' }, 9: { sha256: 'i' } };
  const q = pickSourceQueue({
    resumos, geminiIds: ['1', '4', '8', '9'], laws, done: {}, todo: { 8: { sha256: 'h', reason: 'doubt' } }, human: { 7: { sha256: 'g' } },
    tries: { 10: { n: OPUS_MAX_TRIES, sha256: 'j' } }
  });
  assert.deepEqual(q.fresh, ['4', '3', '2']);   // 1 and 9 are made, 4 changed, 5 no link, 6 too long, 7 NeedsHuman, 10 out of tries
  assert.deepEqual(q.parked, ['8']);
  assert.deepEqual(q.tooLong, ['6']);           // over SOURCE_MAX_PAGES: the runner sends it to NeedsHuman
  const small = pickSourceQueue({ resumos, geminiIds: ['1', '4', '8', '9'], laws, done: {}, todo: { 8: { sha256: 'h' } }, human: { 6: { sha256: 'f' } }, opus: { 2: { sha256: 'b' } }, tries: {} }, { newLimit: 1, todoLimit: 0 });
  assert.deepEqual(small, { fresh: ['10'], parked: [], tooLong: [] });
});

test('source lane queue: a Vota tu package whose text changed is written again, and a pool law with only a relaxed Opus package is redone strictly, first', () => {
  const r = sha => ({ link: 'https://x/y.pdf', pages: 4, sha256: sha });
  const resumos = { 1: r('a'), 2: r('NEW'), 3: r('c'), 4: r('d'), 5: r('e'), 6: r('f') };
  const pool = new Set(['2', '3', '4', '5']);
  const q = pickSourceQueue({
    resumos, laws: {}, todo: {}, human: {},
    opus: { 1: { sha256: 'a' }, 2: { sha256: 'old' } },                           // 1 current, 2 stale
    done: { 3: { sha256: 'c', opus: { strict: false } }, 4: { sha256: 'd', opus: { strict: true } }, 5: { sha256: 'e', opus: {} }, 6: { sha256: 'f', opus: { strict: false } } },
    isStrict: id => pool.has(id)
  });
  assert.deepEqual(q.fresh, ['5', '3', '2']);   // pool laws first: 5 and 3 relaxed (5 from before the field), 2 stale; 1 and 4 done, 6 relaxed but not in the pool
});

test('source lane queue: parked Vota tu laws go before newer parked ones, and a parked law too long for one call is sent to a person', () => {
  const r = (sha, pages = 4) => ({ link: 'https://x/y.pdf', pages, sha256: sha });
  const resumos = { 10: r('a'), 20: r('b'), 30: r('c'), 40: r('d', 200) };
  const todo = { 10: { sha256: 'a' }, 20: { sha256: 'b' }, 30: { sha256: 'c' }, 40: { sha256: 'd' } };
  const laws = { 10: { sha256: 'a' }, 20: { sha256: 'b' }, 30: { sha256: 'c' }, 40: { sha256: 'd' } };
  const q = pickSourceQueue({ resumos, geminiIds: ['10', '20', '30', '40'], laws, todo, isStrict: id => id === '10' || id === '40' }, { todoLimit: 2 });
  assert.deepEqual(q.parked, ['10', '30']);    // 10 is Vota tu: first, though it is the oldest
  assert.deepEqual(q.tooLong, ['40']);
});

test('a bad login is told apart from a usage limit (the first turns the run red)', () => {
  assert.ok(AUTH_RE.test('Failed to authenticate. API Error: 401 Invalid bearer token'));
  assert.ok(!AUTH_RE.test('Claude usage limit reached. Your limit will reset at 5pm'));
  assert.ok(LIMIT_RE.test('Claude usage limit reached. Your limit will reset at 5pm'));
});

// ---------------------------------------------------------------- strict (Vota tu) and relaxed (every other law)
test('two tiers: the relaxed prompt has no Vota tu brief, the looser length, and is shorter; the strict one is unchanged', () => {
  const b = { write: 'WRITER-BRIEF', votatu: 'VOTATU-BRIEF' };
  for (const [fn, name] of [[polishSystem, 'polish'], [writeSystem, 'write']]) {
    const strict = fn(b), relaxed = fn(b, false);
    assert.match(strict, /VOTATU-BRIEF/, name); assert.match(strict, /card 15 to 35 words/, name);
    assert.doesNotMatch(relaxed, /VOTATU-BRIEF|VOTA TU RULES|card 15 to 35/, name);
    assert.match(relaxed, /WRITER-BRIEF/, name); assert.match(relaxed, /card 12 to 45 words/, name);
    assert.doesNotMatch(relaxed, /Vota tu standard/, name);
    assert.ok(relaxed.length < strict.length, name);
  }
});

test('two tiers: a Vota tu law is told its card is outside 15-35 words, any other law only when it is outside 12-45', () => {
  const forty = { ...base(), id: '1', cardText: 'A taxa geral do imposto sobre as empresas baixaria de 20 % para 17 % a partir de 2027, o que tocaria todas as empresas com lucros, grandes e pequenas, em todo o país, sem exceção nenhuma.' };
  assert.ok(scriptNotes(forty, 300).some(x => /aim for 15-35/.test(x)));
  assert.ok(!scriptNotes(forty, 300, false).some(x => /15-35/.test(x)));
  assert.deepEqual(scriptNotes({ ...base(), id: '1' }, 300, false), []);
  const asked = { verdict: 'fixed', reason: 'x', package: forty };
  assert.equal(judge('1', asked, base(), { tier: 300, strict: false }).kind, 'done'); // 40 words: fine for a relaxed law
});
