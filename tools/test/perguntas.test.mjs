import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { importTs } from './lib/ts.mjs';

/*
 * tools/perguntas/queue.cjs: the queue for the mini-percurso questions (docs/ToDo/plano-mini-percurso-perguntas.md). Fixtures only for the
 * rules; the real data is read in one smoke test (the items the game can ask must exist and match the cards).
 */
const Q = createRequire(import.meta.url)('../perguntas/queue.cjs');
const V = await importTs('src/app/features/vota-tu/vida.ts');
const HERE = path.resolve(import.meta.dirname, '../perguntas');
const banned = JSON.parse(fs.readFileSync(path.join(HERE, 'palavras-proibidas.json'), 'utf8'));
const abbr = JSON.parse(fs.readFileSync(path.join(HERE, 'abreviaturas.json'), 'utf8'));
const findParty = Q.partyMatchers([{ code: 'PSD', name: { value: 'Partido Social Democrata' } }, { code: 'CDS-PP', name: { value: 'Centro Democrático Social - Partido Popular' } }]);

// ---- fixtures
const SHA = 'a'.repeat(64);
const vote = (o = {}) => ({
  id: 'v' + (o.iniId ?? '1'), iniId: '1', kind: 'lei', title: { value: 'Limita o aumento das rendas da habitação' }, duplicateOf: null,
  result: { value: 'Aprovado' }, theme: { id: '8460', name: 'Comissão de Infraestruturas, Mobilidade e Habitação' }, dates: { generalidade: '2026-10-01' },
  authors: { kind: 'grupo', names: ['PS'] }, vote: { positions: { PSD: 'C', CH: 'C', PS: 'F', IL: 'C', L: 'F', PCP: 'F', 'CDS-PP': 'C', BE: 'F', PAN: 'A', JPP: 'F' } }, ...o
});
const resumo = { cardText: 'A renda de uma casa não poderia subir mais de 2 % por ano e o limite valeria 5 anos.', sha256: SHA, sentences: [{ text: 'A renda poderia subir no máximo 2 % por ano.' }] };
const item = { iniId: '1', wave: 1, kind: 'lei', cards: ['casa'], fallback: null, hasPackage: false, textoSha: SHA, title: 'Limita o aumento das rendas da habitação' };
const src = { fonte: 'cardText', cardText: resumo.cardText, text: 'Texto do cartão: ' + resumo.cardText + '\n- A renda poderia subir no máximo 2 % por ano.' };
const good = (o = {}) => ({
  iniId: '1', tipo: 'lei', q: 'A renda da tua casa deve poder subir no máximo 2 % por ano?', situacao: null, palavras: [], alcance: 3, grupo: 'teto-rendas', tema: 'renda',
  leituras: { sim: 'quer um limite à subida das rendas', nao: 'quer que a renda suba livremente' }, fonte: 'cardText', textoSha: SHA,
  made: { by: 'claude-sonnet-5-5', brief: 'v1', at: '2026-11-23' }, check: { script: null, self: null, blind: null, owner: null }, ...o
});
const ctx = (o = {}) => ({ item, source: src, banned, abbr, findParty, otherQ: new Map(), ...o });
const problems = (q, c) => Q.checkQuestion(q, ctx(c));
const has = (list, re) => list.some(x => re.test(x));

// ---- the pool rule
test('isPoolRecord: the rule of the games, per kind; a resolution needs no committee theme', () => {
  assert.ok(Q.isPoolRecord(vote(), 'lei'));
  assert.ok(!Q.isPoolRecord(vote(), 'recomendacao'), 'the kind decides');
  assert.ok(!Q.isPoolRecord(vote({ duplicateOf: 'x' }), 'lei'));
  assert.ok(!Q.isPoolRecord(vote({ vote: { positions: null } }), 'lei'));
  assert.ok(!Q.isPoolRecord(vote({ theme: { id: null } }), 'lei'), 'a law needs a theme');
  assert.ok(Q.isPoolRecord(vote({ kind: 'recomendacao', theme: { id: null } }), 'recomendacao'), 'a resolution does not');
  assert.ok(!Q.isPoolRecord(vote({ dates: { generalidade: null } }), 'lei'));
  assert.ok(!Q.isPoolRecord(vote({ result: { value: 'Retirado' } }), 'lei'));
  assert.ok(!Q.isPoolRecord(vote({ title: { value: 'Regime nas Regiões Autónomas dos Açores' } }), 'lei'));
  assert.ok(!Q.isPoolRecord(vote({ authors: { kind: 'deputados', names: ['X'] } }), 'lei'));
});

test('buildItems: card laws, then the committee fallback, then resolutions; one entry per iniId', () => {
  const votes = [
    vote({ iniId: '1', id: 'a' }),
    vote({ iniId: '1', id: 'a2' }), // the same initiative voted twice: one item
    vote({ iniId: '2', id: 'b', title: { value: 'Altera as regras dos autocarros urbanos' }, theme: { id: '8460' } }), // no card, Habitação committee: fallback
    vote({ iniId: '3', id: 'c', title: { value: 'Cria o dia nacional do fado' }, theme: { id: '8458' } }), // no card, other committee: out
    vote({ iniId: '4', id: 'd', kind: 'recomendacao', title: { value: 'Recomenda ao Governo o apoio às rendas' }, theme: { id: null } }),
    vote({ iniId: '5', id: 'e', title: { value: 'Limita o IMI' }, theme: { id: '8451' } }),
    vote({ iniId: '6', id: 'f', title: { value: 'Limita as rendas' } }) // no text at all: not playable
  ];
  const resumos = { 1: resumo, 2: { cardText: 'x' }, 3: { cardText: 'x' }, 4: { sentences: [{ text: 'Recomenda apoio.' }], sha256: SHA }, 5: { cardText: 'x' } };
  const items = Q.buildItems({ votes, resumos, packages: {}, vida: V.VIDA, isAbout: V.isAbout });
  assert.deepEqual(items.map(i => i.iniId + ':' + i.wave), ['5:1', '1:1', '2:1', '4:2']);
  assert.equal(items.find(i => i.iniId === '2').fallback, 'casa');
  assert.equal(items.find(i => i.iniId === '1').cards[0], 'casa');
  assert.ok(items.find(i => i.iniId === '5').cards.includes('impostos'));
  assert.ok(!items.some(i => i.iniId === '3' || i.iniId === '6'));
});

// ---- the checks: one passing and one failing example per rule
test('check: a good question passes', () => assert.deepEqual(problems(good()), []));

test('check: length (20 words, situacao 12), one «?», no negative opening', () => {
  assert.ok(has(problems(good({ q: 'A renda da tua casa deve poder subir no máximo 2 % por ano e também deve haver um limite para as novas rendas de toda a gente?' })), /words \(max 20\)/));
  assert.ok(has(problems(good({ situacao: 'A Joana paga muito de renda todos os meses e ganha pouco, mas a renda sobe sempre mais.' })), /situacao has/));
  assert.ok(has(problems(good({ q: 'A renda deve subir no máximo 2 %' })), /end with/));
  assert.ok(has(problems(good({ q: 'Queres um limite de 2 %? E mais um limite de 5 anos?' })), /exactly one/));
  assert.ok(has(problems(good({ q: 'Não deve a renda subir mais de 2 %?' })), /negative opening/));
});

test('check: banned words (legal, loaded) with the replacement', () => {
  assert.ok(has(problems(good({ q: 'O arrendatário deve poder ficar 5 anos na casa?' })), /arrendatário.*inquilino/));
  assert.ok(has(problems(good({ q: 'Os privilégios dos senhorios devem acabar?' })), /privilégios/));
  assert.deepEqual(problems(good({ q: 'O senhorio deve poder subir a renda 2 % por ano?' })), []);
});

test('check: abbreviations need a gloss of at most 12 words', () => {
  const q = 'O IMI da tua casa deve baixar 2 %?';
  assert.ok(has(problems(good({ q })), /abbreviation «IMI» without/));
  assert.deepEqual(problems(good({ q, palavras: [{ palavra: 'IMI', texto: 'imposto que se paga todos os anos por ter uma casa' }] })), []);
  assert.ok(has(problems(good({ q, palavras: [{ palavra: 'IMI', texto: 'um imposto que se paga todos os anos por se ter uma casa ou um terreno em Portugal' }] })), /max 12/));
});

test('check: party and government names', () => {
  assert.ok(has(problems(good({ q: 'O Governo deve limitar a renda a 2 % por ano?' })), /names/));
  assert.ok(has(problems(good({ q: 'O PSD quer limitar a renda a 2 % por ano?' })), /PSD/));
  assert.ok(has(problems(good({ q: 'O Chega quer limitar a renda a 2 % por ano?' })), /Chega/));
  assert.deepEqual(problems(good({ q: 'A renda deve subir no máximo 2 % por ano, como a livre escolha do senhorio?' })), []);
});

test('check: every number is in the source; examples in situacao are allowed with «por exemplo»', () => {
  assert.ok(has(problems(good({ q: 'A renda deve subir no máximo 3 % por ano?' })), /number\(s\) in q not in the source: 3/));
  assert.deepEqual(problems(good({ q: 'O limite de 5 anos para as rendas deve valer?' })), []);
  assert.ok(has(problems(good({ situacao: 'A Joana paga 900 € de renda.' })), /situacao/));
  assert.deepEqual(problems(good({ situacao: 'Por exemplo, a Joana paga 900 € de renda.' })), []);
  assert.deepEqual(Q.numbersMissing('350 mil euros', 'até 350 000 euros'), []);
  assert.deepEqual(Q.numbersMissing('1 200 euros', 'ganha 1200 euros'), []);
  assert.deepEqual(Q.numbersMissing('1,5 vezes', 'subiria 1,5 vezes'), []);
});

test('check: required fields and types', () => {
  assert.ok(has(problems(good({ alcance: 4 })), /alcance/));
  assert.ok(has(problems(good({ grupo: 'Teto Rendas' })), /slug/));
  assert.ok(has(problems(good({ leituras: { sim: 'x' } })), /leituras/));
  assert.ok(has(problems(good({ tipo: 'recomendacao' })), /tipo/));
  assert.ok(has(problems(good({ textoSha: 'b'.repeat(64) })), /textoSha differs/));
  assert.ok(has(problems(good({ made: { by: 'opus', brief: 'v1', at: 'x' } })), /made/));
  assert.ok(has(problems(good({ palavras: ['IMI'] })), /palavras/));
});

test('check: cartao for resolutions without a package, cardFallback for fallback laws', () => {
  const rItem = { ...item, wave: 2, kind: 'recomendacao' };
  const rq = good({ tipo: 'recomendacao' });
  assert.ok(has(Q.checkQuestion(rq, ctx({ item: rItem })), /cartao missing/));
  const cartao = 'O Parlamento pediria ao Governo que limitasse a subida da renda a 2 % por ano durante 5 anos.';
  assert.deepEqual(Q.checkQuestion({ ...rq, cartao }, ctx({ item: rItem })), []);
  assert.ok(has(Q.checkQuestion({ ...rq, cartao: 'O PS pediria que limitasse a renda a 9 %.' }, ctx({ item: rItem })), /cartao/));
  assert.ok(has(Q.checkQuestion({ ...rq, cartao }, ctx({ item: { ...rItem, hasPackage: true } })), /cartao is only written/));
  const fItem = { ...item, cards: [], fallback: 'casa' };
  assert.ok(has(Q.checkQuestion(good(), ctx({ item: fItem })), /cardFallback/));
  assert.deepEqual(Q.checkQuestion(good({ cardFallback: 'casa' }), ctx({ item: fItem })), []);
  assert.ok(has(problems(good({ cardFallback: 'casa' })), /only belongs/));
});

test('check: the same question text in another group is refused', () => {
  const otherQ = new Map([['a renda da tua casa deve poder subir no máximo 2 por ano', { id: '99', grupo: 'outro-grupo' }]]);
  assert.ok(has(problems(good(), { otherQ }), /same question text as 99/));
  assert.deepEqual(problems(good(), { otherQ: new Map([['x', { id: '1', grupo: 'a' }]]) }), []);
});

// ---- points, coverage, group warnings
const it2 = (authors, pos, extra = {}) => ({ iniId: String(Math.random()), authors, pos, ...extra });
test('points: proposed 3, for 1, abstain 0, against -1; AD split between its groups is not measurable', () => {
  const x = it2(['CH'], { PSD: 'F', 'CDS-PP': 'F', CH: 'F', PS: 'A', L: 'C' });
  assert.equal(Q.unitPoints(x, 'CH'), 3);
  assert.equal(Q.unitPoints(x, 'AD'), 1);
  assert.equal(Q.unitPoints(x, 'PS'), 0);
  assert.equal(Q.unitPoints(x, 'L'), -1);
  assert.equal(Q.unitPoints(it2([], { PSD: 'F', 'CDS-PP': 'C' }), 'AD'), null);
  assert.equal(Q.unitPoints(it2(['PSD'], { PSD: 'F', 'CDS-PP': 'C' }), 'AD'), 3);
  assert.equal(Q.unitPoints(it2([], {}), 'PS'), null);
});

test('coverage: a group counts for a set when one of its items splits a pair; tiny fixture', () => {
  const a = it2([], { PSD: 'F', 'CDS-PP': 'F', CH: 'F', PS: 'C', IL: 'F', L: 'C', PCP: 'C', BE: 'C', PAN: 'C', JPP: 'C' }); // right vs left split
  const b = it2([], { PSD: 'F', 'CDS-PP': 'F', CH: 'F', PS: 'F', IL: 'F', L: 'F', PCP: 'F', BE: 'F', PAN: 'F', JPP: 'F' }); // nobody split
  const cov = Q.coverageOf(new Map([['g1', [a]], ['g2', [b]]]));
  assert.equal(cov.length, 126, 'C(9,4) sets');
  const find = (...u) => cov.find(x => u.every(y => x.set.includes(y)) && x.set.length === 4);
  assert.equal(find('AD', 'CH', 'IL', 'PAN').n, 1);
  assert.equal(cov.find(x => x.set.join() === 'AD,CH,PS,IL').n, 1);
  assert.equal(cov.find(x => x.set.join() === 'PS,L,PCP,BE').n, 0, 'all on the same side: no split');
  // two items in one group: the group still counts once
  assert.equal(Q.coverageOf(new Map([['g', [a, a]]])).find(x => x.set.join() === 'AD,CH,PS,IL').n, 1);
});

test('groups: a party for one law and against another in one group; near-equal slugs', () => {
  const x = it2([], { PSD: 'F', 'CDS-PP': 'F', PS: 'F' }, { iniId: '10' }), y = it2([], { PSD: 'C', 'CDS-PP': 'C', PS: 'F' }, { iniId: '11' });
  const w = Q.groupWarnings(new Map([['teto-rendas', [x, y]], ['teto-renda', []]]));
  assert.ok(w.some(l => /teto-rendas.*AD votou a favor em 10 e contra em 11/.test(l)), w.join('|'));
  assert.ok(w.some(l => /slugs parecidos/.test(l)));
  assert.deepEqual(Q.groupWarnings(new Map([['a-b-c-d', [x]], ['xyz-xyz-xyz', [y]]])), []);
});

// ---- publish
test('publish: a changed official text holds the question back; a new package does not', () => {
  const ok = g => good({ check: { script: 'ok', self: 'ok', blind: 'yes', owner: null }, ...g });
  const items = [item, { ...item, iniId: '2' }, { ...item, iniId: '3' }, { ...item, iniId: '4', cards: [], fallback: 'saude' }];
  const resumos = { 1: { sha256: SHA }, 2: { sha256: 'c'.repeat(64) }, 3: { sha256: SHA }, 4: { sha256: SHA } };
  const qs = [ok({ iniId: '1' }), ok({ iniId: '2' }), good({ iniId: '3' }), ok({ iniId: '4', cardFallback: 'saude' })];
  const r = Q.buildPublish(qs, items, resumos);
  assert.deepEqual(Object.keys(r.out).sort(), ['1', '4']);
  assert.deepEqual(r.held, ['2'], 'the official text changed');
  assert.deepEqual(r.skipped, ['3'], 'self and blind checks missing');
  assert.deepEqual(r.out['4'].cards, ['saude']);
  assert.equal(r.out['1'].leituras, undefined, 'the readings are not shipped');
  const owner = Q.buildPublish([ok({ iniId: '1', check: { script: 'ok', self: 'ok', blind: 'ok', owner: 'x: confusa' } })], items, resumos);
  assert.deepEqual(Object.keys(owner.out), [], 'an owner ✗ is never published');
});

test('grupos.json: slug → first question, cards and items', () => {
  const g = Q.rebuildGrupos([good({ iniId: '1' }), good({ iniId: '2', q: 'Outra?' }), good({ iniId: '4', grupo: 'x', cardFallback: 'saude' })], [item, { ...item, iniId: '2' }, { ...item, iniId: '4', cards: [], fallback: 'saude' }]);
  assert.deepEqual(g['teto-rendas'].items, ['1', '2']);
  assert.deepEqual(g.x.cards, ['saude']);
});

// ---- the real data
test('real data: wave 1 and wave 2 items exist and every item has a text', () => {
  const read = f => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../web/public/data', f), 'utf8'));
  const votes = read('votes.json').votes, resumos = read('resumos.json').items;
  const items = Q.buildItems({ votes, resumos, packages: {}, vida: V.VIDA, isAbout: V.isAbout });
  const w1 = items.filter(i => i.wave === 1), w2 = items.filter(i => i.wave === 2);
  assert.ok(w1.length > 300, 'wave 1: ' + w1.length);
  assert.ok(w2.length > 200, 'wave 2: ' + w2.length);
  assert.equal(new Set(items.map(i => i.iniId)).size, items.length, 'one item per iniId');
  for (const i of items) assert.ok(Q.sourceOf(i, resumos, {}).text.length > 20, i.iniId);
  assert.ok(w1.every(i => i.cards.length || i.fallback));
  assert.ok(w2.every(i => i.cards.length && !i.fallback));
});
