import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «O teu percurso» rules (Máscaras Fora plan §9, plano-percurso-9), on the real pool: the bills of act 3, the field, the result with its two truths,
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

test('act 3: per bills of each candidacy, never twice, authors match, at most one that became law per candidacy', () => {
  for (const n of [3, 4, 5, codes.length]) {
    const field = codes.slice(0, n);
    for (let seed = 1; seed <= 30; seed++) {
      const bs = R.billsFor(field, laws, owner, all, all, seed), ids = bs.map(b => b.law.id);
      assert.equal(new Set(ids).size, ids.length, `no bill twice (n ${n}, seed ${seed})`);
      const per = new Map(), made = new Map();
      for (const b of bs) {
        assert.ok(field.includes(b.c)); assert.equal(owner(b.law), b.c);
        per.set(b.c, (per.get(b.c) ?? 0) + 1);
        if (b.law.end === 'publicada') made.set(b.c, (made.get(b.c) ?? 0) + 1);
      }
      for (const [c, k] of per) assert.ok(k <= R.billsPerCand(n), `${c}: ${k} bills`);
      for (const [c, k] of made) assert.ok(k <= 1, `${c} has ${k} bills that became law`);
    }
  }
});

test('act 3: dealt in rounds, so every candidacy shows its first bill before any shows a second', () => {
  const field = codes.slice(0, 4), bs = R.billsFor(field, laws, owner, all, all, 9), first = bs.slice(0, field.length).map(b => b.c);
  assert.equal(new Set(first).size, first.length);
});

test('act 3: the reader\'s theme comes first; a candidacy with no bill has none, the others keep theirs', () => {
  const t = laws.find(l => l.theme)?.theme, inT = l => l.theme === t;
  const bs = R.billsFor(codes, laws, owner, inT, inT, 7);
  for (const c of codes) {
    const mine = bs.filter(b => b.c === c), has = laws.some(l => owner(l) === c && inT(l));
    if (has && mine.length) assert.ok(inT(mine[0].law), `${c}'s first bill is in the theme`);
  }
  const without = laws.filter(l => owner(l) !== codes[0]);
  assert.ok(R.billsFor(codes, without, owner, all, all, 3).every(b => b.c !== codes[0]));
});

test('act 3: the same seed gives the same bills', () => {
  const k = bs => bs.map(b => b.law.id).join(',');
  assert.equal(k(R.billsFor(codes, laws, owner, all, all, 5)), k(R.billsFor(codes, laws, owner, all, all, 5)));
});

test('field: more bills each when fewer play; the red lines always take someone out', () => {
  assert.deepEqual([3, 4, 5, 9].map(R.billsPerCand), [3, 2, 2, 1]);
  assert.deepEqual([3, 4, 5, 9].map(R.finalistsFor), [2, 3, 3, 3]);
  for (let n = R.MIN_FIELD; n <= 9; n++) assert.ok(R.finalistsFor(n) < n);
});

const sc = o => Object.fromEntries(Object.entries(o).map(([k, pct]) => [k, { s: pct, m: 100, pct }]));
test('result: always one of those who stayed; both truths when the map says another', () => {
  const s = sc({ A: 80, B: 60, C: 50, D: 40 });
  assert.deepEqual(R.verdictOf(['B', 'C', 'D'], s, ['A', 'B', 'C', 'D']), { kind: 'differ', code: 'B', overall: 'A' });
  assert.deepEqual(R.verdictOf(['A', 'C', 'D'], s, ['A', 'B', 'C', 'D']), { kind: 'agree', code: 'A' });
});
test('result: ranked by the percentage the map shows (one rule everywhere); equal percentages go to the one measured on more', () => {
  // The old smoothed key put B (60%, many points) over A (67%, few): the map said A and the result said B. Never again.
  const s = { A: { s: 2, m: 3, pct: 67 }, B: { s: 60, m: 100, pct: 60 } };
  assert.equal(R.verdictOf(['A', 'B'], s, ['A', 'B']).code, 'A');
  const eq = { A: { s: 3, m: 5, pct: 60 }, B: { s: 60, m: 100, pct: 60 } };
  assert.equal(R.verdictOf(['A', 'B'], eq, ['A', 'B']).kind, 'tie');
  assert.equal(R.verdictOf(['A', 'B'], eq, ['A', 'B']).code, 'B');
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

test('Frente a frente: always the first two of those who stayed, by the map; none with only one', () => {
  assert.deepEqual(R.duoOf(sc({ A: 80, B: 60, C: 30 }), ['C', 'B', 'A']), ['A', 'B'], 'far apart still plays');
  assert.deepEqual(R.duoOf(sc({ A: 62, B: 60 }), ['B', 'A']), ['A', 'B']);
  assert.deepEqual(R.duoOf({ A: { s: 0, m: 0, pct: null }, B: { s: 1, m: 2, pct: 50 } }, ['A', 'B']), ['B', 'A'], 'unmeasured last');
  assert.equal(R.duoOf(sc({ A: 70 }), ['A']), null);
});

test('Frente a frente: «muito perto» within 5 points; laws that split exactly those two, unseen', () => {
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
  assert.equal(R.readSave(JSON.stringify({ v: 1, at: now, P }), now, ids, known), null);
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
