import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «O que prometem» (act 2 of «O teu percurso»): the programme quotes of each topic, the rounds, and the share of quotes the reader
 * would sign. Real data: web/public/programas/defendem.json and data/candidaturas.json.
 */
const M = await importTs('src/app/features/vota-tu/percurso-prometem.ts');
const D = await importTs('src/app/features/vota-tu/dossier.ts');
const PUB = path.resolve(import.meta.dirname, '../../web/public');
const read = f => JSON.parse(fs.readFileSync(path.join(PUB, f), 'utf8'));
const def = read('programas/defendem.json');
const cands = read('data/candidaturas.json').candidaturas;
const units = cands.map(c => c.code);
const progOf = u => cands.find(c => c.code === u)?.programme ?? null;

test('quotable: whole sentences of 9 to 24 words that stand alone', () => {
  assert.equal(M.quotable('Reduzir o IRS em 2.000 milhões de euros, em especial para a classe média e os jovens.'), true);
  assert.equal(M.quotable('Reduzir o IRS.'), false, 'too short');
  assert.equal(M.quotable('reduzir o IRS em 2.000 milhões de euros, em especial para a classe média.'), false, 'not a sentence start');
  assert.equal(M.quotable('Estas medidas permitem reduzir o IRS em 2.000 milhões de euros, em especial para a classe média.'), false, 'leans on the paragraph');
  assert.equal(M.quotable('O PS irá estabelecer um Pacto para o Interior, aplicável a todos os territórios de baixa densidade.'), false, 'names its party');
  assert.equal(M.quotable('A Iniciativa Liberal propõe acabar com as portagens nas antigas SCUT do interior do país.'), false, 'names its party');
  assert.equal(M.quotable('Garantir a livre escolha da escola pelas famílias, com financiamento que acompanha cada aluno.'), true, '«livre» as a word stays');
  assert.equal(M.quotable('Reforçar o aprovisiona- mento de medicamentos nos hospitais e centros de saúde de todo o país.'), false, 'PDF hyphen');
  assert.equal(M.quotable(Array(30).fill('palavra').join(' ').replace(/^p/, 'P')), false, 'too long');
});

test('rounds: the first pick gets the first screen, topics belong to the picked themes, every round has speakers', () => {
  for (const seed of [1, 7, 99]) {
    const rs = M.roundsOf(def, ['habitacao', 'saude', 'financas'], units, progOf, seed);
    assert.equal(rs.length, M.N_ROUNDS);
    assert.equal(rs[0].theme, 'habitacao');
    assert.deepEqual(rs.slice(0, 3).map(r => r.theme), ['habitacao', 'saude', 'financas']);
    for (const r of rs) {
      assert.ok(Object.values(r.quotes).filter(Boolean).length >= M.MIN_SPEAKERS, r.topic.id);
      assert.ok(r.topic.id.startsWith(r.theme + '.'), r.topic.id);
    }
    assert.equal(new Set(rs.map(r => r.topic.id)).size, rs.length, 'no topic twice');
  }
});

test('rounds: quotes are the party\'s own words from the right topic, repeatable per seed, and a candidacy without a programme is silent', () => {
  const a = M.roundsOf(def, ['saude'], units, progOf, 5), b = M.roundsOf(def, ['saude'], units, progOf, 5);
  assert.deepEqual(a, b);
  for (const r of a) {
    assert.equal(r.quotes.JPP, null, 'JPP published no programme');
    for (const u of units) {
      const q = r.quotes[u];
      if (!q) continue;
      const e = def.entries.find(x => x.i === q.id);
      assert.equal(e.p, progOf(u));
      assert.ok(e.a.includes(r.topic.id));
      assert.equal(q.page, e.g);
      assert.equal(M.quotable(q.q), true);
    }
  }
});

test('curation: a round deals curated sentences only, the grid sentence (the party\'s best on the topic) first when it is quotable', () => {
  const rs = M.roundsOf(def, ['saude', 'trabalho', 'habitacao'], units, progOf, 7, 99);
  assert.ok(rs.length > 3);
  for (const r of rs) for (const u of units) {
    const q = r.quotes[u]; if (!q) continue;
    const e = def.entries.find(x => x.i === q.id);
    assert.ok(e.c === 2 || e.c === 3, `${r.topic.id}/${u}: ${q.id} is not curated`);
    const grid = def.entries.find(x => x.p === progOf(u) && x.k?.includes(r.topic.id) && M.quotable(x.q));
    if (grid) assert.equal(q.id, grid.i, `${r.topic.id}/${u}: the grid sentence comes first`);
  }
  // A file with no layers deals as before: any quotable sentence.
  const bare = { ...def, entries: def.entries.map(({ c, k, ...e }) => e) };
  assert.ok(M.roundsOf(bare, ['saude'], units, progOf, 7).length > 0);
});

test('rounds: a theme the file does not know gives nothing, and no picks give no rounds', () => {
  assert.deepEqual(M.roundsOf(def, ['nada'], units, progOf, 1), []);
  assert.deepEqual(M.roundsOf(def, [], units, progOf, 1), []);
});

test('choiceOf: ★ gives 2, ✕ gives 0, the rest 1 of 2; silence is not measured; a topic counts once anything is marked', () => {
  const rs = M.roundsOf(def, ['habitacao', 'saude'], units, progOf, 3, 2);
  const picks = { [rs[0].topic.id]: { star: rs[0].quotes.PS.id, veto: rs[0].quotes.AD.id }, [rs[1].topic.id]: { star: rs[1].quotes.PS.id } };
  const r = M.choiceOf(rs, picks, units);
  assert.deepEqual([r.PS.s, r.PS.m, r.PS.pct], [4, 4, 100]);
  assert.deepEqual([r.AD.s, r.AD.m], [1, 4], 'AD: crossed once (0), left alone once (1)');
  assert.equal(r.JPP.pct, null, 'JPP has no quotes, so it is not measured');
  assert.equal(r.JPP.m, 0);
  const none = M.choiceOf(rs, {}, units);
  assert.equal(none.PS.pct, null, 'nothing marked yet: nothing measured');
  const half = M.choiceOf(rs, { [rs[1].topic.id]: { veto: rs[1].quotes.PS.id } }, units);
  assert.deepEqual([half.PS.s, half.PS.m], [0, 2], 'a ✕ alone counts (2026-12-04: no ★ needed first)');
});

test('marks (2026-12-07): any number of ★ and ✕ per topic, all or none; each quote has its own ★ and ✕ button, the same one again clears it', () => {
  const rs = M.roundsOf(def, ['habitacao'], units, progOf, 3, 2), r0 = rs[0], ids = Object.values(r0.quotes).filter(Boolean).map(q => q.id);
  assert.ok(ids.length >= 2);
  const all = M.choiceOf([r0], { [r0.topic.id]: { star: ids } }, units);
  assert.ok(units.filter(u => r0.quotes[u]).every(u => all[u].pct === 100), 'every quote starred: every party with a quote at 100 %');
  let p = M.setMark(undefined, ids[0], 1);
  assert.deepEqual(p, { star: [ids[0]] });
  p = M.setMark(p, ids[1], 1);
  assert.deepEqual(p, { star: [ids[0], ids[1]] });
  p = M.setMark(p, ids[0], -1);
  assert.deepEqual(p, { star: [ids[1]], veto: [ids[0]] }, '✕ on a starred quote moves it');
  p = M.setMark(p, ids[0], -1);
  assert.deepEqual(p, { star: [ids[1]] }, 'the same button again clears');
  assert.equal(M.setMark({ veto: [ids[1]] }, ids[1], -1), undefined, 'nothing left');
  assert.deepEqual([M.markOf({ star: 'a' }, 'a'), M.markOf({ veto: ['a'] }, 'a'), M.markOf(undefined, 'a')], [1, -1, 0], 'old single ids still read');
  assert.equal(M.hasMark({}), false); assert.equal(M.hasMark({ veto: 'x' }), true);
});

test('combineAll: three parts weigh the same, a part not measured is left out, nothing measured is no score', () => {
  const sh = (s, m) => ({ s, m, pct: m ? Math.round(100 * s / m) : null });
  const say = { A: sh(1, 1), B: sh(0, 0) }, want = { A: sh(0, 1), B: sh(1, 1) }, vote = { A: sh(1, 2), B: sh(0, 0) };
  const c = D.combineAll([say, want, vote], ['A', 'B', 'C']);
  assert.equal(c.A.pct, Math.round((100 + 0 + 50) / 3));
  assert.equal(c.B.pct, 100, 'B stands on the one part it was measured on');
  assert.equal(c.C.pct, null);
  assert.equal(c.A.m, 4);
  // With one part absent everywhere it is the old two-part average.
  const none = { A: sh(0, 0), B: sh(0, 0) };
  assert.deepEqual(D.combineAll([none, want, vote], ['A']).A.pct, D.combine(vote, want, ['A']).A.pct);
});

// Act 1 as topics. The game's pick key of a topic's theme: the committee theme with its sub-theme, as vota-tu-shared builds it.
const themeOf = t => ({ saude: 'social:saude', trabalho: 'social:trabalho', habitacao: 'economia:habitacao', economia: 'economia:economia', financas: 'estado:financas', educacao: 'educacao:educacao', cultura: 'educacao:cultura' })[t.split('.')[0]] ?? null;

test('topicSpeakers: how many candidacies have a quotable sentence on each topic; JPP never counts', () => {
  const sp = M.topicSpeakers(def, units, progOf);
  assert.equal(Object.keys(sp).length, def.themes.reduce((n, t) => n + t.topics.length, 0));
  for (const n of Object.values(sp)) assert.ok(n >= 0 && n <= units.length - 1);
  assert.ok(sp['habitacao.rendas'] >= 6);
});

test('canPick: at most 4 topics, in at most 3 themes, no repeats, no unknown topic', () => {
  assert.equal(M.canPick([], 'habitacao.rendas', themeOf), true);
  assert.equal(M.canPick(['habitacao.rendas'], 'habitacao.rendas', themeOf), false, 'already picked');
  assert.equal(M.canPick([], 'nada.nada', themeOf), false, 'unknown topic');
  const four = ['habitacao.rendas', 'habitacao.compra', 'saude.sns', 'saude.mental'];
  assert.equal(M.canPick(four, 'financas.irs', themeOf), false, 'a fifth topic');
  assert.equal(M.canPick(['habitacao.rendas', 'saude.sns', 'financas.irs'], 'cultura.x', themeOf), false, 'a fourth theme');
  assert.equal(M.canPick(['habitacao.rendas', 'saude.sns', 'financas.irs'], 'habitacao.compra', themeOf), true, 'a second topic of a theme already in');
});

test('themePicksOf: the game picks of the topics, distinct, in the order the topics were picked', () => {
  assert.deepEqual(M.themePicksOf(['saude.sns', 'habitacao.rendas', 'saude.mental'], themeOf), ['social:saude', 'economia:habitacao']);
  assert.deepEqual(M.themePicksOf([], themeOf), []);
});

test('roundsOfTopics: exactly the picked topics in the picked order, each with its speakers', () => {
  const picked = ['financas.irs', 'habitacao.rendas', 'saude.sns'];
  const rs = M.roundsOfTopics(def, picked, units, progOf, 11);
  assert.deepEqual(rs.map(r => r.topic.id), picked);
  assert.deepEqual(rs.map(r => r.theme), ['financas', 'habitacao', 'saude']);
  for (const r of rs) assert.ok(Object.values(r.quotes).filter(Boolean).length >= M.MIN_SPEAKERS);
  assert.deepEqual(M.roundsOfTopics(def, ['nada.nada'], units, progOf, 1), []);
  assert.deepEqual(M.roundsOfTopics(def, picked, units, progOf, 11), rs, 'repeatable per seed');
});

const SC = await importTs('src/app/features/vota-tu/hemicycle.ts');
test('hemicycleOf: one seat per deputy, the lit seats are exactly those of the lit candidacies, repeatable', () => {
  const us = [{ code: 'A', seats: 91 }, { code: 'B', seats: 58 }, { code: 'C', seats: 60 }, { code: 'D', seats: 9 }, { code: 'E', seats: 12 }];
  const h = SC.hemicycleOf(us, new Set(['B', 'D']));
  assert.equal(h.total, 230);
  assert.equal(h.lit, 67);
  assert.equal((h.svg.match(/<circle/g) ?? []).length, 230);
  assert.equal((h.svg.match(/#046A38/g) ?? []).length, 67);
  assert.equal(SC.hemicycleOf(us, new Set(['B', 'D'])).svg, h.svg);
  assert.equal(SC.hemicycleOf(us, new Set()).lit, 0);
  assert.equal(SC.hemicycleOf([], new Set()).total, 0);
});
test('hemicycleOf draws the home chart\'s seats: same positions as home/hemicycle-geometry.ts, so the two cannot drift', async () => {
  const HG = await importTs('src/app/features/home/hemicycle-geometry.ts');
  for (const n of [1, 10, 226, 230]) assert.deepEqual(SC.seatSpots(n), HG.spotsFor(n), `${n} seats`);
});

test('duelRound: Frente a frente\'s quote duel is a topic both wrote about, a topic not played first, two different quotes; none without a programme', () => {
  const [a, b] = units.filter(u => progOf(u)).slice(0, 2);
  const played = new Set(M.roundsOf(def, ['saude'], units, progOf, 3).map(r => r.topic.id));
  const r = M.duelRound(def, ['saude'], played, a, b, progOf, 3);
  assert.ok(r, 'a duel on health');
  assert.ok(r.topic.id.startsWith('saude.'));
  assert.ok(r.quotes[a] && r.quotes[b] && r.quotes[a].id !== r.quotes[b].id);
  const fresh = M.roundsOf(def, ['saude'], [a, b], progOf, 3, 999, 2).some(x => !played.has(x.topic.id) && x.quotes[a] && x.quotes[b]);
  if (fresh) assert.ok(!played.has(r.topic.id), 'a topic not played in act 2 comes first');
  // Its pick scores like act 2: the chosen quote 2 of 2, the other 0 of 2, nobody else measured.
  const sc = M.choiceOf([r], { [r.topic.id]: { star: r.quotes[a].id, veto: r.quotes[b].id } }, units);
  assert.deepEqual([sc[a].pct, sc[b].pct], [100, 0]);
  assert.ok(units.filter(u => u !== a && u !== b).every(u => sc[u].m === 0));
  assert.equal(M.duelRound(def, ['saude'], played, a, 'JPP', progOf, 3), null, 'JPP published no programme');
});

test('act 2 with few in play: more rounds per topic (3–4 → 3, 5 → 2, more → 1), each round a new quote, its own pick id', () => {
  assert.deepEqual([3, 4, 5, 6, 9].map(M.roundsPerTopic), [2, 2, 2, 1, 1]);
  const few = ['AD', 'PS', 'CH', 'IL'], picked = ['habitacao.rendas', 'justica.imigracao'];
  const rs = M.roundsOfTopics(def, picked, few, progOf, 5, 2, 3);
  assert.ok(rs.length > picked.length, `only ${rs.length} rounds`);
  assert.equal(new Set(rs.map(r => r.topic.id)).size, rs.length, 'one pick id per round');
  for (const id of picked) {
    const mine = rs.filter(r => r.topic.id.split('#')[0] === id);
    for (const u of few) { const qs = mine.map(r => r.quotes[u]?.id).filter(Boolean); assert.equal(new Set(qs).size, qs.length, `${id} ${u}: a quote twice`); }
  }
  assert.deepEqual(M.roundsOfTopics(def, picked, few, progOf, 5, 2, 1), M.roundsOfTopics(def, picked, few, progOf, 5, 2), 'per = 1 is the old behaviour');
});

test('capRounds: at most 5 sentences a round, the least-read candidacies first, so everyone is read about as often', () => {
  const units = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  const round = k => ({ topic: { id: 't' + k, label: 'T' }, theme: 'x', quotes: Object.fromEntries(units.map(u => [u, { id: u + k, q: 'q', page: 1 }])) });
  const out = M.capRounds([0, 1, 2, 3].map(round), 5, 7);
  for (const r of out) assert.equal(Object.keys(r.quotes).length, 5);
  const n = Object.fromEntries(units.map(u => [u, out.filter(r => u in r.quotes).length]));
  assert.ok(Math.max(...Object.values(n)) - Math.min(...Object.values(n)) <= 1, JSON.stringify(n));
  const small = { topic: { id: 's', label: 'S' }, theme: 'x', quotes: { A: { id: 'a', q: 'q', page: 1 }, B: null, C: { id: 'c', q: 'q', page: 1 } } };
  assert.equal(M.capRounds([small], 5, 7)[0], small, 'a round within the cap is unchanged, silence included');
});

test('joinBreaks: a PDF line-break hyphen is joined only when the joined word is a word of the programmes', () => {
  const words = new Set(['municipais', 'arrendamento', 'nacional', 'congelamento']);
  assert.equal(M.joinBreaks('Plataforma de Registo de Arrendatários Muni-cipais, arrenda-mento nacio-nal e congela-mentos', words), 'Plataforma de Registo de Arrendatários Municipais, arrendamento nacional e congelamentos');
  assert.equal(M.joinBreaks('O bem-estar e o pré-escolar: fá-lo já', words), 'O bem-estar e o pré-escolar: fá-lo já');
});
