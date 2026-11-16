import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «O teu percurso» rules (Máscaras Fora plan §9), on the real pool: the nine duels of act 2, the result with its two truths,
 * «Frente a frente», and the save. Pure functions only.
 */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const R = await importTs('src/app/features/vota-tu/percurso-rules.ts');
const K = await importTs('src/app/features/vota-tu/candidaturas.ts');
const T = await importTs('src/app/features/vota-tu/plain-title.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json'), cf = read('candidaturas.json');
const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
const data = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, l => T.isPlayable(l, resumos.items[l.iniId], PL), cf.candidaturas);
const cands = cf.candidaturas, codes = cands.map(c => c.code), laws = data.all;
const owner = l => K.candOfAuthors(cands, l.auth.split(', '));
const all = () => true;

test('act 2: nine duels, every candidacy in exactly two, against two different ones', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const ds = R.billDuels(codes, laws, owner, all, all, seed);
    const per = new Map(), vs = new Map();
    for (const d of ds) for (const [c, o] of [[d.ca, d.cb], [d.cb, d.ca]]) { per.set(c, (per.get(c) ?? 0) + 1); vs.set(c, new Set([...(vs.get(c) ?? []), o])); }
    assert.equal(ds.length, R.N_BILL_DUELS, `seed ${seed}`);
    for (const c of codes) { assert.equal(per.get(c), 2, `${c} seed ${seed}`); assert.equal(vs.get(c).size, 2, `${c} opponents seed ${seed}`); }
  }
});

test('act 2: a bill is never dealt twice, the sides are of different candidacies, authors match, at most one law per candidacy', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const ds = R.billDuels(codes, laws, owner, all, all, seed), ids = ds.flatMap(d => [d.a.id, d.b.id]);
    assert.equal(new Set(ids).size, ids.length);
    const made = new Map();
    for (const d of ds) {
      assert.notEqual(d.ca, d.cb);
      assert.equal(owner(d.a), d.ca); assert.equal(owner(d.b), d.cb);
      for (const [l, c] of [[d.a, d.ca], [d.b, d.cb]]) if (l.end === 'publicada') made.set(c, (made.get(c) ?? 0) + 1);
    }
    for (const [c, n] of made) assert.ok(n <= 1, `${c} has ${n} bills that became law (seed ${seed})`);
  }
});

test('act 2: the reader\'s theme comes first; a duel from outside it is marked «other»', () => {
  const t = laws.find(l => l.theme)?.theme, inT = l => l.theme === t;
  const ds = R.billDuels(codes, laws, owner, inT, inT, 7);
  for (const d of ds) assert.equal(d.other, !(inT(d.a) && inT(d.b)));
  assert.ok(ds.some(d => !d.other), 'at least one duel stays in the theme');
});

test('act 2: a candidacy with no bill sits out, nobody else loses their duels beyond those against it', () => {
  const without = laws.filter(l => owner(l) !== codes[0]);
  const ds = R.billDuels(codes, without, owner, all, all, 3);
  assert.ok(ds.length > 0 && ds.length <= R.N_BILL_DUELS);
  assert.ok(ds.every(d => d.ca !== codes[0] && d.cb !== codes[0]));
});

test('act 2: the same seed gives the same duels', () => {
  const k = ds => ds.map(d => `${d.a.id}|${d.b.id}`).join(',');
  assert.equal(k(R.billDuels(codes, laws, owner, all, all, 5)), k(R.billDuels(codes, laws, owner, all, all, 5)));
});

test('verdictsOf: the chosen bill is «queria», the other «não queria», «nenhuma» says nothing', () => {
  const d = { a: { id: 'x' }, b: { id: 'y' } };
  assert.deepEqual(R.verdictsOf(d, 'a'), { x: 'y', y: 'n' });
  assert.deepEqual(R.verdictsOf(d, 'b'), { y: 'y', x: 'n' });
  assert.deepEqual(R.verdictsOf(d, 'none'), {});
});

const sc = o => Object.fromEntries(Object.entries(o).map(([k, pct]) => [k, { s: pct, m: 100, pct }]));
test('result: always one of those who stayed; both truths when the map says another', () => {
  const s = sc({ A: 80, B: 60, C: 50, D: 40 });
  assert.deepEqual(R.verdictOf(['B', 'C', 'D'], s, ['A', 'B', 'C', 'D']), { kind: 'differ', code: 'B', overall: 'A' });
  assert.deepEqual(R.verdictOf(['A', 'C', 'D'], s, ['A', 'B', 'C', 'D']), { kind: 'agree', code: 'A' });
});
test('result: two within 5 points are an honest tie, never a forced winner', () => {
  const v = R.verdictOf(['A', 'B', 'C'], sc({ A: 62, B: 60, C: 30 }), ['A', 'B', 'C']);
  assert.equal(v.kind, 'tie'); assert.equal(v.code, 'A'); assert.equal(v.other, 'B');
});
test('result: a candidacy that is not measured never wins', () => {
  const s = { ...sc({ A: 50 }), B: { s: 0, m: 0, pct: null } };
  assert.equal(R.verdictOf(['B', 'A'], s, ['A', 'B']).code, 'A');
  assert.equal(R.verdictOf(['B'], s, ['A', 'B']).kind, 'none');
});
test('result: for every candidacy X answering as X voted, X is the result (the real pool)', () => {
  const sample = laws.slice(0, 400);
  for (const c of cands) {
    const ans = sample.map(l => ({ law: l, a: K.positionOfCand(cands, c.code, l) ?? 'skip' }));
    const by = K.pooledByCand(cands, S_score(ans));
    const v = R.verdictOf(codes, by, codes);
    if (v.kind === 'tie') assert.ok([v.code, v.other].includes(c.code), c.code);
    else assert.equal(v.code, c.code, c.code);
  }
});
const S = await importTs('src/app/features/vota-tu/scoring.ts');
const S_score = ans => S.scoreOf(data.parties, ans);

test('Frente a frente: only when the first two are within 5 points; laws that split exactly those two, unseen', () => {
  assert.deepEqual(R.isCloseTwo(sc({ A: 62, B: 60, C: 30 }), ['A', 'B', 'C']), ['A', 'B']);
  assert.equal(R.isCloseTwo(sc({ A: 80, B: 60, C: 30 }), ['A', 'B', 'C']), null);
  const [a, b] = [codes[0], codes[1]], used = new Set();
  const fl = R.frenteLaws(laws, c => K.groupsOf(cands, c), a, b, used);
  assert.ok(fl.length <= R.N_FRENTE);
  for (const l of fl) { const pa = K.positionOfCand(cands, a, l), pb = K.positionOfCand(cands, b, l); assert.ok(pa && pb && pa !== pb); }
  const again = R.frenteLaws(laws, c => K.groupsOf(cands, c), a, b, new Set(fl.map(l => l.id)));
  assert.ok(again.every(l => !fl.some(x => x.id === l.id)));
});

test('save: round trip; another version, too old, unreadable or naming a gone law are dropped', () => {
  const now = Date.UTC(2026, 10, 16), P = { ch: 3, ids: ['a', 'b'] }, ids = x => x.ids, known = id => id !== 'gone';
  assert.deepEqual(R.readSave(R.makeSave(P, now), now + 1000, ids, known), P);
  assert.equal(R.readSave(JSON.stringify({ v: 2, at: now, P }), now, ids, known), null);
  assert.equal(R.readSave(R.makeSave(P, now), now + 31 * 86_400_000, ids, known), null);
  assert.equal(R.readSave(R.makeSave({ ...P, ids: ['a', 'gone'] }, now), now, ids, known), null);
  assert.equal(R.readSave('{not json', now, ids, known), null);
  assert.equal(R.readSave(null, now, ids, known), null);
});

test('promisesOf: whole sentences of 8 to 35 words in the reader\'s themes, one per theme first, none without a programme', () => {
  const P = (id, theme, n, extra = {}) => ({ id, party: 'AD', theme, text: Array.from({ length: n }, (_, i) => 'w' + i).join(' '), page: 1, ...extra });
  const all = [P('a', 'saude', 10), P('b', 'saude', 12), P('c', 'habitacao', 9), P('d', 'infraestruturas', 20), P('e', 'saude', 5), P('f', 'saude', 40), P('g', 'saude', 10, { cont: 1 }), { ...P('h', 'saude', 10), party: 'PS' }];
  const inP = s => s === 'saude' || s === 'habitacao', rank = s => s === 'habitacao' ? 0 : 1;
  const r = R.promisesOf(all, 'AD', inP, rank);
  assert.deepEqual(r.map(x => x.id), ['c', 'a', 'd']);          // habitacao first (rank 0), then saude, then the second habitacao (infraestruturas)
  assert.ok(!r.some(x => ['e', 'f', 'g', 'h'].includes(x.id)));  // too short, too long, mid-list, another party
  assert.deepEqual(R.promisesOf(all, null, inP, rank), []);
  assert.equal(R.subOfPledge('infraestruturas'), 'habitacao');
});

test('share picture: the closer a candidacy, the nearer the reader; always inside the map', async () => {
  const C = await importTs('src/app/features/vota-tu/percurso-card.ts');
  const d = (near) => { const p = C.dotPoint(540, 760, 780, 0, near); return p.x - 540; };
  assert.ok(d(1) < d(0.5) && d(0.5) < d(0));
  assert.ok(d(1) >= 0.19 * 780 - 0.001 && d(0) <= 0.46 * 780 + 0.001);
  assert.equal(Math.round(C.dotPoint(100, 100, 100, 90, 1).x), 100);
});
