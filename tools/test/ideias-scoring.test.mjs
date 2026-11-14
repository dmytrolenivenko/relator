import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';
import { readFileSync } from 'node:fs';

const S = await importTs('src/app/features/vota-tu/ideias/ideias-scoring.ts');
const { pickActs, tally, keepTop, leaders, wordsAndActs, verdict, rng, MIN_MEASURED, joinNames, PHRASES_PER_PARTY, pairings, duelsPerTheme, pickDuels, duelAnswers, pickActsFor, readable, unusableTitle, gameParty, buildActs, COALITION } = S;
const fx = JSON.parse(readFileSync(new URL('../../web/public/demo/ideias-demo.json', import.meta.url), 'utf8'));
const P = fx.parties.map(p => p.code);

test('pickActs: newest first, only the chosen themes, at most n, any outcome', () => {
  const acts = [
    { id: 'a', party: 'X', theme: 't1', date: '2026-01-01', outcome: 'lei' }, { id: 'b', party: 'X', theme: 't1', date: '2026-03-01', outcome: 'rejeitada' },
    { id: 'c', party: 'X', theme: 't2', date: '2026-02-01', outcome: 'curso' }, { id: 'd', party: 'X', theme: 't3', date: '2026-09-01', outcome: 'lei' }, { id: 'e', party: 'Y', theme: 't1', date: '2026-10-01', outcome: 'lei' }];
  assert.deepEqual(pickActs(acts, 'X', ['t1', 't2'], 2).map(a => a.id), ['b', 'c']);
  assert.deepEqual(pickActs(acts, 'X', ['t1'], 5).map(a => a.id), ['b', 'a']);
});

const sc = (s, m) => ({ s, m, pct: m ? Math.round((100 * s) / m) : null });

test('tally: yes = 1, doubled = 2 in points and in answered, «não sei» counts nothing, pct null without answers', () => {
  const sc = tally(['A', 'B', 'C'], [
    { party: 'A', yes: true }, { party: 'A', yes: false }, { party: 'A', yes: true, double: true }, { party: 'A', yes: null },
    { party: 'B', yes: null }]);
  assert.deepEqual(sc.A, { s: 3, m: 4, pct: 75 });
  assert.equal(sc.B.pct, null); assert.equal(sc.C.pct, null);
});

test('keepTop: the best n and their ties; nobody leaves when fewer than MIN_MEASURED are measured', () => {
  const ps = ['A', 'B', 'C', 'D', 'E', 'F'];
  const scs = { A: sc(9, 10), B: sc(7, 10), C: sc(7, 10), D: sc(7, 10), E: sc(1, 10), F: sc(0, 10) };
  assert.deepEqual(keepTop(ps, scs, 3).sort(), ['A', 'B', 'C', 'D']);
  assert.deepEqual(keepTop(ps, scs, 1), ['A']);
  const few = { A: sc(9, 10), B: sc(1, 10), C: sc(0, 0), D: sc(0, 0), E: sc(0, 0), F: sc(0, 0) };
  assert.equal(MIN_MEASURED, 3); assert.deepEqual(keepTop(ps, few, 1), ps);
});

test('leaders, wordsAndActs, verdict', () => {
  const w = { A: sc(8, 10), B: sc(8, 10), C: sc(2, 10) }, a = { A: sc(4, 10), B: sc(0, 0), C: sc(9, 10) };
  assert.deepEqual(leaders(['A', 'B', 'C'], w), ['A', 'B']); assert.deepEqual(leaders(['A', 'B', 'C'], { A: sc(0, 0), B: sc(0, 0), C: sc(0, 0) }), []);
  assert.deepEqual(wordsAndActs('A', w, a), { words: 80, acts: 40, gap: -40 }); assert.equal(wordsAndActs('B', w, a).gap, null);
  const nm = c => `P${c}`;
  assert.match(verdict(['A'], ['A'], nm), /frases e pelas propostas, ficaste mais perto de PA/);
  assert.match(verdict(['A'], ['C'], nm), /frases, ficaste mais perto de PA; pelas propostas, de PC/);
  assert.match(verdict([], ['C'], nm), /poucas frases/);
  assert.match(verdict(['A', 'B', 'C', 'D'], ['A'], nm), /há um empate entre 4 partidos; pelas propostas, de PA/);
  assert.doesNotMatch(verdict(['A', 'B', 'C', 'D', 'E'], ['A', 'B', 'C'], nm), /perto de \d/);
  assert.match(verdict(['A', 'B'], ['A', 'B'], nm), /perto de PA e PB\./);
});

test('rng is seeded', () => { const a = rng(5), b = rng(5); assert.equal(a(), b()); assert.notEqual(rng(5)(), rng(6)()); });

test('the demo fixture says it is invented and every party has pledges in every theme', () => {
  assert.equal(fx.demo, true); assert.match(fx.note, /INVENTADOS/);
  for (const p of P) for (const t of fx.themes) assert.ok(fx.pledges.some(x => x.party === p && x.theme === t.key), `${p} ${t.key}`);
  assert.ok(P.length === 10 && fx.pledges.every(x => x.page > 0 && x.text.length > 20));
});

test('joinNames', () => { assert.equal(joinNames(['A', 'B', 'C']), 'A, B e C'); assert.equal(joinNames(['A']), 'A'); assert.equal(joinNames([]), ''); });

test('guessHit, shareText, revealOrder, gapLabel', async () => {
  const { guessHit, shareText, revealOrder, gapLabel } = S;
  assert.equal(guessHit('A', ['A', 'B']), true); assert.equal(guessHit('C', ['A']), false); assert.equal(guessHit(null, ['A']), null); assert.equal(guessHit('A', []), null);
  assert.match(shareText('X.', true, 'u'), /^Diz e faz: X\. Adivinhei.* E tu\? u$/); assert.doesNotMatch(shareText('X.', null, 'u'), /divinh/);
  assert.deepEqual(revealOrder(['A', 'B', 'C'], { A: sc(9, 10), B: sc(0, 0), C: sc(1, 10) }), ['B', 'C', 'A']);
  assert.equal(gapLabel(null), ''); assert.equal(gapLabel(5), ''); assert.equal(gapLabel(-14), ''); assert.match(gapLabel(40), /propostas no Parlamento do que das frases/); assert.match(gapLabel(-40), /frases do programa do que das propostas/); assert.doesNotMatch(gapLabel(40) + gapLabel(-40), /do que do que/);
});

const REAL = ['IL', 'PCP', 'PAN', 'PS', 'L', 'BE', 'CH', 'AD'];

test('gameParty: the Government and its two parties are one coalition; a single party is itself; anything else counts for nobody', () => {
  assert.equal(COALITION.code, 'AD');
  for (const a of [['PSD'], ['CDS-PP'], ['PSD', 'CDS-PP'], ['Governo']]) assert.equal(gameParty(a, REAL), 'AD', a.join());
  assert.equal(gameParty(['PAN'], REAL), 'PAN');
  assert.equal(gameParty(['PS', 'L'], REAL), null);        // signed by two parties: whose is it?
  assert.equal(gameParty(['PSD', 'PS'], REAL), null);
  assert.equal(gameParty(['JPP'], REAL), null);             // no programme, so not in the game
  assert.equal(gameParty(['Grupo de cidadãos'], REAL), null);
  assert.equal(gameParty([], REAL), null);
  assert.equal(gameParty(['Governo'], REAL.filter(p => p !== 'AD')), null);
});

test('buildActs: party and theme from the rules, and no act whose title names its author or is too long for a card', () => {
  const raw = (id, authors, title, committee = 'Comissão de Saúde') => ({ id, type: 'Projeto de Lei', num: id + '/XVII', date: '2026-01-01', outcome: 'curso', authors, committee, title, url: null });
  const themeOf = c => (c === 'Comissão de Saúde' ? 'saude' : null);
  const hides = (t, a) => /\bPAN\b/.test(t);
  const acts = buildActs([
    raw('1', ['PAN'], 'Cria o registo nacional'), raw('2', ['Governo'], 'Reforça o Serviço Nacional de Saúde'),
    raw('3', ['PS'], 'Cria um plano', 'Comissão de Transparência'), raw('4', ['PS'], 'Proposta do PAN para o mesmo fim'),
    raw('5', ['PS'], Array(50).fill('palavra').join(' ')), raw('6', ['PS', 'L'], 'Cria uma linha de apoio')
  ], REAL, themeOf, hides);
  assert.deepEqual(acts.map(a => [a.id, a.party, a.theme]), [['1', 'PAN', 'saude'], ['2', 'AD', 'saude']]);
});

test('readable: short, and not citing other laws by number', () => {
  assert.ok(readable('Cria o Conselho Nacional para o Bem-estar e Proteção Animal'));
  assert.ok(!readable('Altera o Decreto-Lei n.º 265/2007, de 24 de julho, restringindo a exportação'));
  assert.ok(!readable('Procede à alteração da Lei n.º 112/2009'));
  assert.ok(!readable(Array(26).fill('palavra').join(' '))); assert.ok(readable(Array(25).fill('palavra').join(' ')));
});

