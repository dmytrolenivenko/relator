import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «Questionário · 10 perguntas» (mini-rules.ts): which written questions can be asked and which comes next. Fixtures for the rules; the real
 * published questions (web/public/ia/perguntas.json, `node tools/perguntas/queue.cjs publish`) for the guarantee that matters: for the
 * life cards and the party sets of the plan, enough questions split the field.
 */
const R = await importTs('src/app/features/vota-tu/mini-rules.ts');
const PW = await importTs('src/app/features/vota-tu/percurso-pontos.ts').catch(() => null);

const U = ['AD', 'CH', 'PS', 'IL'];
const law = (id) => ({ id, iniId: id, title: 't' + id });
const item = (o = {}) => ({ tipo: 'lei', q: 'Q?', situacao: null, palavras: [], alcance: 2, grupo: 'g' + Math.random(), tema: 'x', cards: ['casa'], wave: 1, ...o });
const mv = (ad, ch, ps, il) => ({ AD: ad, CH: ch, PS: ps, IL: il });
const cand = (id, o, moves) => ({ iniId: id, item: item(o), law: law(id), moves });

test('spread: best minus worst of the measured; fewer than two measured = 0', () => {
  assert.equal(R.spread(mv(3, 1, -1, 0), U), 4);
  assert.equal(R.spread(mv(3, null, null, null), U), 0);
  assert.equal(R.spread(mv(1, 1, 0, 1), U), 1);
});

test('candidates: card, known law and a split of at least 2', () => {
  const items = { a: item({ cards: ['casa'] }), b: item({ cards: ['saude'] }), c: item({ cards: ['casa'] }), d: item({ cards: ['casa'] }) };
  const laws = { a: law('a'), b: law('b'), c: law('c') }; // d has no law
  const moves = { a: mv(3, -1, 1, 0), b: mv(3, -1, 1, 0), c: mv(1, 1, 0, 1), d: mv(3, -1, 1, 0) };
  const out = R.candidates(items, ['casa'], U, id => laws[id], l => moves[l.id]);
  assert.deepEqual(out.map(c => c.iniId), ['a'], 'b is another card, c splits only 1, d has no law');
  assert.equal(R.candidates(items, ['casa', 'saude'], U, id => laws[id], l => moves[l.id]).length, 2);
});

test('countGroups counts questions once per group', () => {
  const pool = [cand('a', { grupo: 'x' }, mv(3, 0, 0, 0)), cand('b', { grupo: 'x' }, mv(3, 0, 0, 0)), cand('c', { grupo: 'y' }, mv(3, 0, 0, 0))];
  assert.equal(R.countGroups(pool), 2);
});

test('runningSum flips the sign on «Não»; leaders need two answers', () => {
  const a = cand('a', {}, mv(3, 1, -1, 0)), b = cand('b', {}, mv(-1, 1, 1, 0));
  assert.deepEqual(R.runningSum([{ cand: a, want: true }], U), { AD: 3, CH: 1, PS: -1, IL: 0 });
  assert.deepEqual(R.runningSum([{ cand: a, want: false }], U), { AD: -3, CH: -1, PS: 1, IL: 0 });
  assert.equal(R.leadersOf([{ cand: a, want: true }], U), null);
  assert.deepEqual(R.leadersOf([{ cand: a, want: true }, { cand: b, want: true }], U), ['AD', 'CH']);
});

test('pickNext: first of alcance 3; one per group; no same tema twice in a row; at most 2 small', () => {
  const rnd = R.seeded(1);
  const big = cand('big', { alcance: 3, grupo: 'big', tema: 'a' }, mv(3, -1, 1, 0));
  const heavy = cand('heavy', { alcance: 2, grupo: 'heavy', tema: 'a' }, mv(3, -3, 3, -3));
  assert.equal(R.pickNext([heavy, big], [], [], U, rnd).iniId, 'big', 'the first question is of alcance 3 although another weighs more');
  const same = cand('same', { alcance: 3, grupo: 'big', tema: 'b' }, mv(3, -3, 3, -3));
  assert.equal(R.pickNext([same, heavy], [big], [], U, rnd).iniId, 'heavy', 'same group as an asked one is out');
  const sameTema = cand('sameTema', { alcance: 3, grupo: 's', tema: 'a' }, mv(3, -3, 3, -3)), other = cand('other', { alcance: 3, grupo: 'o', tema: 'z' }, mv(3, -1, 1, 0));
  assert.equal(R.pickNext([sameTema, other], [big], [], U, rnd).iniId, 'other', 'not two of the same tema in a row');
  assert.equal(R.pickNext([sameTema], [big], [], U, rnd).iniId, 'sameTema', 'unless nothing else is left');
  const smalls = [1, 2, 3].map(i => cand('s' + i, { alcance: 1, grupo: 's' + i, tema: 't' + i }, mv(3, -3, 3, -3)));
  const asked = [smalls[0], smalls[1]];
  assert.equal(R.pickNext([smalls[2]], asked, [], U, rnd), null, 'a third question of alcance 1 is never asked');
});

test('weight: once two answers are in, the split between the two in front counts three times', () => {
  const c = cand('c', {}, mv(3, -1, 0, 0));
  assert.equal(R.weight(c, U, null), 4);
  assert.equal(R.weight(c, U, ['AD', 'CH']), 4 + 4 * 3);
  assert.equal(R.weight(c, U, ['PS', 'IL']), 4);
});

test('miniMoves: proposing is worth 1.25, a vote 1', () => {
  assert.deepEqual(R.miniMoves({ AD: 3, CH: -3, PS: 1, IL: -1, L: 0, BE: null }), { AD: 1.25, CH: -1.25, PS: 1, IL: -1, L: 0, BE: null });
});

test('pickNext: no proposer twice more than twice, no tema asked twice while another is left; both give way when nothing else is left', () => {
  const rnd = R.seeded(3), mk = (id, au, tema) => cand(id, { alcance: 2, grupo: id, tema }, { AD: au === 'AD' ? 2 : 0, CH: au === 'CH' ? 2 : 0, PS: -1, IL: 1 });
  const asked = [mk('a', 'CH', 't1'), mk('b', 'CH', 't2')];
  assert.equal(R.pickNext([mk('c', 'CH', 't3'), mk('d', 'AD', 't4')], asked, [], U, rnd).iniId, 'd', 'a third from CH waits');
  assert.equal(R.pickNext([mk('c', 'CH', 't3')], asked, [], U, rnd).iniId, 'c', 'unless it is all that is left');
  const asked2 = [mk('a', 'AD', 't1'), mk('b', 'CH', 't2')];
  assert.equal(R.pickNext([mk('c', 'CH', 't1'), mk('d', 'AD', 't3')], asked2, [], U, rnd).iniId, 'd', 'a tema already asked waits');
});

test('pickNext: at most 3 recommendations, and no two questions about the same subject word', () => {
  const rnd = R.seeded(5), mk = (id, tipo, q, tema) => cand(id, { alcance: 2, grupo: id, tema, tipo, q }, mv(3, -1, 1, 0));
  const recs = [1, 2, 3].map(i => mk('r' + i, 'recomendacao', 'Pergunta r' + i + '?', 't' + i));
  assert.equal(R.pickNext([mk('r4', 'recomendacao', 'Pergunta r4?', 't4'), mk('l1', 'lei', 'Pergunta l1?', 't5')], recs, [], U, rnd).iniId, 'l1', 'a fourth recommendation waits for a law');
  assert.equal(R.pickNext([mk('r4', 'recomendacao', 'Pergunta r4?', 't4')], recs, [], U, rnd).iniId, 'r4', 'unless nothing else is left');
  const fuel = mk('f1', 'lei', 'O imposto sobre a gasolina deve baixar?', 'a');
  assert.equal(R.pickNext([mk('f2', 'lei', 'Deve haver preço máximo para a gasolina?', 'b'), mk('o', 'lei', 'Deve haver mais creches?', 'c')], [fuel], [], U, rnd).iniId, 'o', 'gasolina twice waits');
  assert.ok(R.keywords('Deve haver preço máximo para a gasolina?').has('gasolina') && !R.keywords('Os estrangeiros devem poder?').has('estrangeiros'));
});

test('seeded draws are repeatable and in [0,1)', () => {
  const a = R.seeded(7), b = R.seeded(7);
  for (let i = 0; i < 5; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

// ---- the real published questions
const FILE = path.resolve(import.meta.dirname, '../../web/public/ia/perguntas.json');
test('published questions: every item has what the game reads', { skip: !fs.existsSync(FILE) && 'ia/perguntas.json not built (node tools/perguntas/queue.cjs publish)' }, () => {
  const f = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const ids = Object.keys(f.items);
  assert.ok(ids.length > 400, 'questions: ' + ids.length);
  const cards = new Set(['casa', 'saude', 'salario', 'impostos', 'pensoes', 'filhos', 'seguranca', 'imigracao']);
  for (const id of ids) {
    const x = f.items[id];
    assert.ok(typeof x.q === 'string' && x.q.endsWith('?') && x.q.split(/\s+/).length <= 20, id);
    assert.ok([1, 2, 3].includes(x.alcance) && x.grupo && x.tema, id);
    assert.ok(x.cards.length && x.cards.every(c => cards.has(c)), id);
    assert.ok(x.tipo === 'lei' || x.tipo === 'recomendacao', id);
    assert.ok(!x.leituras, 'the readings are not shipped: ' + id);
    if (x.tipo === 'recomendacao') assert.ok(x.cartao || x.wave === 2, id);
  }
});

test('published questions: the real pool splits the field for every card', { skip: (!fs.existsSync(FILE) || !PW) && 'needs ia/perguntas.json' }, async () => {
  const f = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const votes = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/data/votes.json'), 'utf8')).votes;
  const byIni = new Map(votes.map(v => [String(v.iniId), v]));
  const units = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
  const one = p => (p === 'F' || p === 'A' || p === 'C' ? p : null);
  const lawOf = id => { const v = byIni.get(id); return v ? { id: v.id, iniId: id, auth: v.authors.names.join(', '), pos: v.vote.positions, names: v.authors.names } : undefined; };
  const posU = (l, u) => { const g = u === 'AD' ? ['PSD', 'CDS-PP'] : [u], ps = g.map(x => one(l.pos[x])).filter(Boolean); return ps.length && new Set(ps).size === 1 ? ps[0] : null; };
  const movesOf = l => R.miniMoves(PW.lawMoves(true, units, u => (u === 'AD' ? ['PSD', 'CDS-PP'] : [u]).some(g => l.names.includes(g)), u => posU(l, u)));
  for (const card of ['casa', 'saude', 'salario', 'impostos', 'pensoes', 'filhos', 'seguranca']) {
    const pool = R.candidates(f.items, [card], units, lawOf, movesOf);
    assert.ok(R.countGroups(pool) >= R.THIN, `${card}: ${R.countGroups(pool)} questions for all nine`);
  }
});
