import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «A dois · A mesa» rules (Máscaras Fora plan §12): the verdict of a card, the deck (most evenly divided laws first, no small matters),
 * the cards they split on, the joint answer and the sentences of «O acordo». Candidacies by plan §6 (AD once, its groups counted inside).
 */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const W = await importTs('src/app/features/vota-tu/dois.ts');
const S = await importTs('src/app/features/vota-tu/scoring.ts');
const T = await importTs('src/app/features/vota-tu/plain-title.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json'), cf = read('candidaturas.json');
const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
const data = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, l => T.isPlayable(l, resumos.items[l.iniId], PL), cf.candidaturas);
const groups = data.parties, units = data.units, laws = data.all;

test('kindOf: Iguais, Quase, Separaram-se, Sem par', () => {
  assert.equal(W.kindOf('F', 'F'), 'same');
  assert.equal(W.kindOf('A', 'A'), 'same');
  assert.equal(W.kindOf('F', 'A'), 'half');
  assert.equal(W.kindOf('A', 'C'), 'half');
  assert.equal(W.kindOf('F', 'C'), 'opp');
  assert.equal(W.kindOf('skip', 'F'), 'skip');
  assert.equal(W.kindOf('skip', 'skip'), 'skip');
  assert.deepEqual([W.VERDICT.same, W.VERDICT.half, W.VERDICT.opp], ['Iguais', 'Quase', 'Separaram-se']);
});

test('unevenness: a law that splits the groups evenly comes first; a law with too few positions is the most uneven', () => {
  const l = (o) => ({ pos: o });
  assert.equal(W.unevenness(l({ A: 'F', B: 'F', C: 'C', D: 'C', E: 'A' }), ['A', 'B', 'C', 'D', 'E']), 0);
  assert.equal(W.unevenness(l({ A: 'F', B: 'F', C: 'F', D: 'C' }), ['A', 'B', 'C', 'D']), 2);
  assert.equal(W.unevenness(l({ A: 'F', B: 'C' }), ['A', 'B']), 99);
});

test('splitPool (real pool): no small matter at all, the most divided first, every theme heard, a short pool still gives what exists', () => {
  const pool = W.splitPool(laws, groups, S.isSmallMatter, new Set(), 24);
  assert.equal(pool.length, 24);
  for (const l of pool) assert.ok(!S.isSmallMatter(l.title), l.title);
  const u = pool.map(l => W.unevenness(l, groups));
  assert.ok(Math.max(...u.slice(0, 8)) <= 2, 'the first cards divide the groups evenly: ' + u.slice(0, 8));
  const themes = [...new Set(laws.map(l => l.theme))].slice(0, 3), three = laws.filter(l => themes.includes(l.theme)), p3 = W.splitPool(three, groups, S.isSmallMatter, new Set(), 8);
  assert.equal(new Set(p3.map(l => l.theme)).size, 3, 'three themes, three heard');
  assert.ok(W.splitPool(laws.slice(0, 3), groups, S.isSmallMatter, new Set(), 8).length <= 3);
});

test('splitPool: laws not seen in this sitting come before laws seen, at the same unevenness', () => {
  const mk = (id, date) => ({ id, date, theme: 't', title: id, pos: { A: 'F', B: 'F', C: 'C', D: 'C' } });
  const L = [mk('a', '2026-05-01'), mk('b', '2026-04-01'), mk('c', '2026-03-01')];
  assert.deepEqual(W.splitPool(L, ['A', 'B', 'C', 'D'], () => false, new Set(['a']), 2).map(l => l.id), ['b', 'c']);
});

test('splitCards: both answered a position and differ; opposites before abstentions; at most three; «não sei» never', () => {
  const a = ['F', 'F', 'A', 'C', 'F', 'skip', 'C'], b = ['F', 'C', 'F', 'F', 'A', 'F', 'C'];
  // card 1 F/C opp, 2 A/F half, 3 C/F opp, 4 F/A half, 5 skip, 6 same
  assert.deepEqual(W.splitCards(a, b), [1, 3, 2]);
  assert.deepEqual(W.splitCards(a, b, 5), [1, 3, 2, 4]);
  assert.deepEqual(W.splitCards(['F'], ['F']), []);
  assert.deepEqual(W.splitCards(['F', undefined], ['C', 'C']), [0], 'a card one of them has not answered is not a split');
});

test('commonOf / commonCount: same answer or what they settled; «não sei» and «sem acordo» are no position', () => {
  const a = ['F', 'F', 'A', 'skip', 'C', 'F'], b = ['F', 'C', 'F', 'skip', 'C', 'A'];
  const joint = { 1: 'F', 2: 'none' };
  assert.equal(W.commonOf(0, a, b, joint), 'F');
  assert.equal(W.commonOf(1, a, b, joint), 'F');
  assert.equal(W.commonOf(2, a, b, joint), null);
  assert.equal(W.commonOf(3, a, b, joint), null);
  assert.equal(W.commonOf(5, a, b, joint), null);
  assert.deepEqual(W.commonCount(a, b, joint), { common: 3, total: 6, same: 2 });
});

test('closestOf (real pool): a person who answers as AD voted is told AD; one who answers as PS voted, PS; under 3 answers no name', () => {
  for (const u of ['AD', 'PS']) {
    const items = laws.filter(l => { const p = l.pos[u]; return p && !p.includes('|') ? ['F', 'C'].includes(p) : (p && new Set(p.split('|')).size === 1 && ['F', 'C'].includes(p[0])); }).slice(0, 14).map(l => ({ law: l, a: l.pos[u].split('|')[0] }));
    const r = W.closestOf(units, items);
    assert.ok(r && r.codes.includes(u), `${u}: ${r && r.codes}`);
  }
  assert.equal(W.closestOf(units, laws.slice(0, 2).map(l => ({ law: l, a: 'F' }))), null);
});

test('closestOf: a tie names every tied candidacy; «não sei» does not count; AD counts only when both groups match', () => {
  const L = (pos) => ({ pos });
  const items = [{ law: L({ X: 'F', Y: 'F', AD: 'F|C' }), a: 'F' }, { law: L({ X: 'C', Y: 'C', AD: 'C|C' }), a: 'C' }, { law: L({ X: 'F', Y: 'F', AD: 'F|F' }), a: 'F' }, { law: L({ X: 'F', Y: 'F', AD: 'F|F' }), a: 'skip' }];
  const r = W.closestOf(['X', 'Y', 'AD'], items);
  assert.deepEqual(r.codes, ['X', 'Y']);
  assert.deepEqual(r.like, { n: 3, m: 3 });
  assert.deepEqual(W.likeOf('AD', items), { n: 2, m: 3 });
});

test('acordoSentences: the plan\'s sentence, counts only, «de» not «da/do»; everything agreed has its own sentence', () => {
  const s = W.acordoSentences({ names: ['Ana', 'Rui'], total: 8, common: 6, joint: { codes: ['PS'], like: { n: 5, m: 6 } }, a: { codes: ['IL'], like: { n: 5, m: 8 } }, b: { codes: ['BE'], like: { n: 4, m: 8 } } });
  assert.equal(s.head, 'Em comum: 6 de 8 leis.');
  assert.equal(s.joint, 'Mais perto do acordo: PS (5 de 6).');
  assert.equal(s.near, 'Mais perto de Ana: IL. Mais perto de Rui: BE.');
  const all = W.acordoSentences({ names: ['A', 'B'], total: 8, common: 8, joint: { codes: ['PS', 'L'], like: { n: 6, m: 8 } }, a: null, b: null });
  assert.equal(all.head, 'De acordo em tudo: 8 de 8.');
  assert.equal(all.joint, 'Mais perto do acordo: PS e L (6 de 8).');
  for (const t of [s.head, s.joint, s.near, all.head]) assert.ok(!/%/.test(t));
  assert.match(W.acordoSentences({ names: ['A', 'B'], total: 8, common: 2, joint: null, a: null, b: null }).joint, /Poucas posições comuns/);
  // A party that skipped some of the common laws: the line says how many it voted on.
  assert.equal(W.acordoSentences({ names: ['A', 'B'], total: 8, common: 6, joint: { codes: ['JPP'], like: { n: 5, m: 5 } }, a: null, b: null }).joint, 'Mais perto do acordo: JPP (5 de 5; votou em 5 das 6).');
  // Laws they settled together are counted apart in the head (playtest 14-12-2026: «7 de 8» was flattering).
  assert.equal(W.acordoSentences({ names: ['A', 'B'], total: 8, common: 7, same: 5, joint: null, a: null, b: null }).head, 'Em comum: 7 de 8 leis (2 combinadas por vocês).');
});

test('closestOf: a unit that voted on fewer than half of the counted laws is never named (owner Q2, 14-12-2026)', () => {
  const L = (pos) => ({ pos });
  // 8 answers; X voted on all 8 and matched 6; Y voted on only 3 and matched all 3 (a better (n+1)/(m+2) on less evidence).
  const items = Array.from({ length: 8 }, (_, k) => ({ law: L({ X: k < 6 ? 'F' : 'C', ...(k < 3 ? { Y: 'F' } : {}) }), a: 'F' }));
  assert.deepEqual(W.likeOf('Y', items), { n: 3, m: 3 });
  assert.deepEqual(W.closestOf(['X', 'Y'], items).codes, ['X']);
  assert.equal(W.minLaws(8), 4);
  assert.equal(W.minLaws(3), 3);
});
