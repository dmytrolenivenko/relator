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

test('act 3: the reader\'s themes share the deal, the first one counting double; a candidacy with no bill has none', () => {
  const ts = [...new Set(laws.map(l => l.theme).filter(Boolean))].slice(0, 3), inT = l => l.theme === ts[0], mineT = l => ts.includes(l.theme);
  const bs = R.billsFor(codes, laws, owner, inT, mineT, 7), got = new Set(bs.map(b => b.law.theme));
  assert.ok(bs.every(b => mineT(b.law) || !laws.some(l => owner(l) === b.c && mineT(l) && !bs.some(x => x.law === l))), 'outside the themes only when a candidacy has none left in them');
  if (bs.length >= 4) assert.ok(ts.filter(t => got.has(t)).length >= 2, 'more than one of the reader\'s themes');
  const without = laws.filter(l => owner(l) !== codes[0]);
  assert.ok(R.billsFor(codes, without, owner, all, all, 3).every(b => b.c !== codes[0]));
});

test('act 3: the same seed gives the same bills', () => {
  const k = bs => bs.map(b => b.law.id).join(',');
  assert.equal(k(R.billsFor(codes, laws, owner, all, all, 5)), k(R.billsFor(codes, laws, owner, all, all, 5)));
});

test('field: more bills each when fewer play; the red lines keep 5, always take someone out, never most of the field', () => {
  assert.deepEqual([3, 4, 5, 9].map(R.billsPerCand), [3, 2, 2, 1]);
  assert.deepEqual([3, 4, 5, 6, 9].map(R.finalistsFor), [2, 3, 3, 3, 3]);
  for (let n = R.MIN_FIELD; n <= 9; n++) assert.ok(R.finalistsFor(n) < n && R.finalistsFor(n) >= Math.min(3, n - 1));
});
test('red lines as points: the most points go on, a party with 2 crossed lines stays if its total stays on top; ties by the order given', () => {
  const k = { A: 99 - 6, B: 5, C: 9, D: 50, E: 9 };
  assert.deepEqual(R.finalistsByPoints(['A', 'B', 'C', 'D', 'E'], u => k[u], 3), ['A', 'D', 'C']);
  assert.deepEqual(R.finalistsByPoints(['A', 'B'], () => -Infinity, 1), ['A'], 'unmeasured: order given, no NaN');
});

/** Points as the rules read them (percurso-pontos.ts Pts): `pts` null = not measured; n = answers that measured it. */
const sc = o => Object.fromEntries(Object.entries(o).map(([k, pts]) => [k, { pts, n: 10 }]));
test('result: always one of those who stayed; both truths when the map says another', () => {
  const s = sc({ A: 20, B: 12, C: 5, D: -4 });
  assert.deepEqual(R.verdictOf(['B', 'C', 'D'], s, ['A', 'B', 'C', 'D']), { kind: 'differ', code: 'B', overall: 'A' });
  assert.deepEqual(R.verdictOf(['A', 'C', 'D'], s, ['A', 'B', 'C', 'D']), { kind: 'agree', code: 'A' });
});
test('result: ranked by the points the map shows (one rule everywhere); equal points go to the one measured on more', () => {
  const s = { A: { pts: 14, n: 4 }, B: { pts: 10, n: 40 } };
  assert.equal(R.verdictOf(['A', 'B'], s, ['A', 'B']).code, 'A');
  const eq = { A: { pts: 10, n: 5 }, B: { pts: 10, n: 40 } };
  assert.equal(R.verdictOf(['A', 'B'], eq, ['A', 'B']).kind, 'tie');
  assert.equal(R.verdictOf(['A', 'B'], eq, ['A', 'B']).code, 'B');
});
test('result: two within 3 points (one proposal) are an honest tie, never a forced winner; 4 apart is a result', () => {
  const v = R.verdictOf(['A', 'B', 'C'], sc({ A: 12, B: 9, C: -5 }), ['A', 'B', 'C']);
  assert.equal(v.kind, 'tie'); assert.equal(v.code, 'A'); assert.equal(v.other, 'B');
  assert.equal(R.verdictOf(['A', 'B'], sc({ A: 13, B: 9 }), ['A', 'B']).kind, 'agree');
});
test('result: a candidacy that is not measured never wins, even against negative points', () => {
  const s = { ...sc({ A: -6 }), B: { pts: null, n: 0 } };
  assert.equal(R.verdictOf(['B', 'A'], s, ['A', 'B']).code, 'A');
  assert.equal(R.verdictOf(['B'], s, ['A', 'B']).kind, 'none');
});
const PP = await importTs('src/app/features/vota-tu/percurso-pontos.ts');
/*
 * Answering every law as X voted puts X in the top two, and first for all but at most one candidacy. Not «always first», on purpose:
 * proposing weighs 3 votes, so a candidacy that wrote much of what X voted for can pass a candidacy that writes little (on the
 * 2026-11 pool, a reader who votes exactly like JPP, 1 deputy, gets PAN 490 · JPP 451). That is the rule the owner chose (plano-percurso-pontos.md §2).
 */
test('result: answering every law as X voted puts X in the top two, and first for all but at most one (the real pool, on points)', () => {
  let notFirst = 0;
  const sample = laws.slice(0, 400), gov = cands.find(c => c.government)?.code ?? null, unitOf = g => cands.find(c => c.groups.includes(g))?.code ?? g;
  const one = (l, u) => { const v = l.pos[u]; if (typeof v === 'string' && v.includes('|')) { const s = new Set(v.split('|')); return s.size === 1 ? [...s][0] : null; } return v === 'F' || v === 'A' || v === 'C' ? v : null; };
  for (const c of cands) {
    const entries = sample.flatMap(l => { const p = one(l, c.code); if (p !== 'F' && p !== 'C') return []; const au = PP.authorUnits(l, unitOf, gov);
      return [{ proof: 'vota', moves: PP.lawMoves(p === 'F', codes, u => au.includes(u), u => one(l, u)) }]; });
    const lg = PP.ledger(entries, codes), r = [...codes].sort((x, y) => (lg[y].pts ?? -1e9) - (lg[x].pts ?? -1e9));
    assert.ok(r.slice(0, 2).includes(c.code), `${c.code}: ${r.slice(0, 3).join(', ')}`);
    if (r[0] !== c.code) notFirst++;
  }
  assert.ok(notFirst <= 1, `${notFirst} candidacies not first on their own votes`);
});

test('The debate: the first three of those who stayed (N_DEBATE), by the map; none with only one', () => {
  assert.deepEqual(R.duoOf(sc({ A: 30, B: 10, C: -3 }), ['C', 'B', 'A']), ['A', 'B', 'C'], 'far apart still plays');
  assert.deepEqual(R.duoOf(sc({ A: 30, B: 10, C: -3, D: -5 }), ['D', 'C', 'B', 'A']), ['A', 'B', 'C'], 'at most three');
  assert.equal(R.N_DEBATE, 3);
  assert.deepEqual(R.duoOf(sc({ A: 12, B: 10 }), ['B', 'A']), ['A', 'B']);
  assert.deepEqual(R.duoOf({ A: { pts: null, n: 0 }, B: { pts: -2, n: 3 } }, ['A', 'B']), ['B', 'A'], 'unmeasured last');
  assert.equal(R.duoOf(sc({ A: 7 }), ['A']), null);
});

test('Frente a frente: «muito perto» within 2 points; laws that split exactly those two, unseen', () => {
  assert.deepEqual(R.isCloseTwo(sc({ A: 11, B: 9, C: -3 }), ['A', 'B', 'C']), ['A', 'B']);
  assert.equal(R.isCloseTwo(sc({ A: 12, B: 9, C: -3 }), ['A', 'B', 'C']), null);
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

test('authorTurn: the party with the fewest of its own bills shown goes first; ties go round the field, one place per card', () => {
  const U = ['AD', 'CH', 'PS', 'IL'];
  assert.deepEqual(R.authorTurn(U, [['CH'], ['PS'], ['IL'], ['CH', 'IL']], 0), ['AD', 'PS', 'CH', 'IL']);
  assert.deepEqual(R.authorTurn(U, [], 0), ['AD', 'CH', 'PS', 'IL']);
  assert.deepEqual(R.authorTurn(U, [], 1), ['CH', 'PS', 'IL', 'AD']);
  assert.deepEqual(R.authorTurn(U, [], 5), ['CH', 'PS', 'IL', 'AD']);
  // a government bill counts for the government's candidacy like any other author
  assert.equal(R.authorTurn(U, [['AD'], ['CH'], ['PS']], 0)[0], 'IL');
});

test('capOwn: a finalist\'s own bills at most MAX_OWN_FINAL and never one ahead of the other; soft when nothing else is left', () => {
  const au = x => x.a, a1 = { id: 'a1', a: ['A'] }, a2 = { id: 'a2', a: ['A'] }, b1 = { id: 'b1', a: ['B'] }, o1 = { id: 'o1', a: ['X'] }, ab = { id: 'ab', a: ['A', 'B'] };
  assert.deepEqual(R.capOwn([a1, b1, o1], [], ['A', 'B'], au).map(x => x.id), ['a1', 'b1', 'o1'], 'nothing dealt yet: all allowed');
  assert.deepEqual(R.capOwn([a2, b1, o1], [a1], ['A', 'B'], au).map(x => x.id), ['b1', 'o1'], 'A already one ahead of B');
  assert.deepEqual(R.capOwn([a2, o1], [a1, b1, { id: 'b2', a: ['B'] }, { id: 'a3', a: ['A'] }], ['A', 'B'], au).map(x => x.id), ['o1'], 'both at the cap');
  assert.deepEqual(R.capOwn([a2], [a1], ['A', 'B'], au).map(x => x.id), ['a2'], 'soft: the cap never empties the deal');
  assert.deepEqual(R.capOwn([ab, o1], [a1], ['A', 'B'], au).map(x => x.id), ['o1'], 'a bill both wrote counts for both');
  assert.equal(R.MAX_OWN_FINAL, 2);
});
test('evenLists: every finalist the same number of proposals (the shortest list, at least MIN_DOSSIER), in order', () => {
  assert.deepEqual(R.evenLists({ CH: [1, 2, 3, 4, 5], AD: [1, 2], L: [1, 2, 3, 4] }), { CH: [1, 2], AD: [1, 2], L: [1, 2] });
  assert.deepEqual(R.evenLists({ CH: [1, 2, 3, 4, 5], AD: [], L: [1, 2, 3] }), { CH: [1, 2], AD: [], L: [1, 2] }, 'never under 2 for the others');
  assert.deepEqual(R.evenLists({ CH: [1, 2, 3], L: [1, 2, 3, 4, 5] }), { CH: [1, 2, 3], L: [1, 2, 3] });
  assert.deepEqual(R.evenLists({}), {});
});

test('«dois perto de ti»: a tie is 2 points or less (percurso 12, was 3), or less than a quarter of the first one\'s points (panel 17-12: +17 against +13)', () => {
  const sc = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { pts: v, n: 10 }]));
  assert.equal(R.isClose(17, 13), true, '4 of 17 = 23 %');
  assert.equal(R.isClose(13, 9), false, '4 of 13 = 31 %');
  assert.equal(R.isClose(1, -1), true, '2 points or less');
  assert.equal(R.isClose(3, 0), false, 'panel r5: +3 against 0 is not a tie');
  assert.equal(R.isClose(-2, -8), false, 'no share of a negative first');
  assert.equal(R.verdictOf(['A', 'B'], sc({ A: 17, B: 13 }), ['A', 'B']).kind, 'tie');
  assert.equal(R.verdictOf(['A', 'B'], sc({ A: 28, B: 27 }), ['A', 'B']).kind, 'tie');
  assert.equal(R.verdictOf(['A', 'B'], sc({ A: 13, B: 9 }), ['A', 'B']).kind, 'agree');
});

test('debate sentences: a capitals fragment and two sentences saying the same thing are skipped (§13 item 3, Jimmy and Pedro r19)', () => {
  assert.equal(R.shoutFragment('REDUÇÃO CORRESPONDENTE DA DÍVIDA PÚBLICA que ficará em torno de 75% do PIB em 2029'), true);
  assert.equal(R.shoutFragment('Reduzir o IRS para a classe média'), false);
  assert.equal(R.shoutFragment('IRS Jovem alargado até aos 35 anos'), false);
  assert.equal(R.twinQuotes('Inscrição no Orçamento do Estado a dotação de 1% do PIB para a Cultura', 'Garantir que 1% efetivo do Orçamento do Estado é destinado à Cultura'), true);
  assert.equal(R.twinQuotes('Aumentar o salário mínimo para 1000 euros até 2026', 'Reduzir a taxa de IRC para 17%'), false);
  assert.equal(R.debateRoundOk(['Criar mais lugares de cuidados continuados', 'Reduzir o IVA da eletricidade']), true);
  assert.equal(R.debateRoundOk(['Reforçar a rede nacional de cuidados continuados integrados', 'Alargar a rede nacional de cuidados continuados integrados']), false);
});
