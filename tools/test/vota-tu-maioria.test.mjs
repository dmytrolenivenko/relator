import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «Maioria» (web/src/app/features/vota-tu/maioria.ts): one rule, a law passes when the members of your majority that voted for it hold an
 * absolute majority of the seats. A small invented chamber pins the rule; the real files check the game has laws to deal and that every
 * answer it gives is a real majority.
 */
const MJ = await importTs('src/app/features/vota-tu/maioria.ts');
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const T = await importTs('src/app/features/vota-tu/plain-title.ts');

// An invented chamber of 150: A 60, B 50, C 40 (majority 76). B is a coalition of two groups, B1 45 and B2 5.
const U = [
  { code: 'A', seats: 60, groups: [{ code: 'A', seats: 60 }] },
  { code: 'B', seats: 50, groups: [{ code: 'B1', seats: 45 }, { code: 'B2', seats: 5 }] },
  { code: 'C', seats: 40, groups: [{ code: 'C', seats: 40 }] }
];
const set = (...c) => new Set(c);

test('majority: half the seats plus one (116 of 230, 76 of 150)', () => {
  assert.equal(MJ.majorityOf(U), 76);
  assert.equal(MJ.majorityOf([{ code: 'X', seats: 230, groups: [] }]), 116);
});

test('the deputies in favour are counted group by group, only inside your majority', () => {
  const pos = { A: 'F', B1: 'F', B2: 'C', C: 'F' };
  assert.equal(MJ.forSeats(U, set('A', 'B'), pos), 105);
  assert.equal(MJ.forSeats(U, set('B'), pos), 45);
  assert.equal(MJ.forSeats(U, set('C'), pos), 40);
  assert.equal(MJ.forSeats(U, set(), pos), 0);
});

test('a law passes at the majority line, not one seat under it; «Travar» goes your way when it does not pass', () => {
  const pos = { A: 'F', B1: 'A', B2: 'F', C: 'C' };
  assert.equal(MJ.passes(U, set('A', 'B'), pos, 76), false); // 65
  assert.equal(MJ.passes(U, set('A', 'B'), { ...pos, C: 'F' }, 76), false); // C is not in the majority
  assert.equal(MJ.passes(U, set('A', 'B', 'C'), { ...pos, C: 'F' }, 76), true); // 105
  assert.equal(MJ.passes(U, set('A', 'C'), { A: 'F', C: 'A' }, 60), true); // exactly on the line
  assert.equal(MJ.goesYourWay(U, set('A', 'B'), { pos, want: 'C' }, 76), true);
  assert.equal(MJ.goesYourWay(U, set('A', 'B'), { pos, want: 'F' }, 76), false);
});

test('majorities: only the sets that reach the line can govern', () => {
  const m = MJ.majorities(U, 76).map(s => s.join('+')).sort();
  assert.deepEqual(m, ['A+B', 'A+B+C', 'A+C', 'B+C']);
});

test('decisive: a law is dealt only when the majority chosen changes its fate', () => {
  assert.equal(MJ.decisive(U, { A: 'F', B1: 'F', B2: 'F', C: 'F' }), false); // every majority passes it
  assert.equal(MJ.decisive(U, { A: 'C', B1: 'C', B2: 'C', C: 'C' }), false); // none does
  assert.equal(MJ.decisive(U, { A: 'F', B1: 'F', B2: 'F', C: 'C' }), true); // A+B passes it, A+C does not
});

test('bestOf: the most laws your way, the smallest majorities that do it, and who none of them can do without', () => {
  const picks = [
    { pos: { A: 'F', B1: 'F', B2: 'F', C: 'C' }, want: 'F' }, // A+B (110) passes it
    { pos: { A: 'F', B1: 'C', B2: 'C', C: 'F' }, want: 'F' }, // A+C (100) passes it
    { pos: { A: 'C', B1: 'F', B2: 'F', C: 'F' }, want: 'C' } // B and C together (90) pass it; the reader wants it stopped
  ];
  const b = MJ.bestOf(U, picks, 76);
  // A+B: 1 passes, 2 does not (60), 3 stopped (50) = 2. A+C: 1 does not (60), 2 passes, 3 stopped (40) = 2. B+C: 0. A+B+C: 1 and 2 pass, 3 passes too = 2.
  assert.equal(b.met, 2);
  assert.deepEqual(b.smallest, [['A', 'C']]); // two parties each, A+C has fewer seats (100 < 110)
  assert.deepEqual(b.needed, ['A']);
});

test('inTheWay and withYou: who stood in the way, and how often each voted the way you wanted', () => {
  const p = { pos: { A: 'F', B1: 'F', B2: 'C', C: 'A' }, want: 'F' };
  assert.deepEqual(MJ.inTheWay(U, set('A', 'B', 'C'), p), ['B', 'C']); // B2 voted against; C abstained
  assert.deepEqual(MJ.inTheWay(U, set('A', 'B', 'C'), { ...p, want: 'C' }), ['A', 'B']); // they voted for it
  assert.deepEqual(MJ.withYou(U[0], [p, { ...p, want: 'C' }]), { yes: 1, of: 2 });
  assert.deepEqual(MJ.withYou(U[1], [p]), { yes: 0, of: 1 }); // a coalition counts only when every group did
  assert.deepEqual(MJ.withYou(U[0], [{ pos: { A: null }, want: 'F' }]), { yes: 0, of: 0 }); // no position, not counted
});

test('the real chamber: 116 of 230, enough decisive laws to deal, and every smallest majority is a real majority', () => {
  const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
  const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
  const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json'), cf = read('candidaturas.json');
  const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
  const data = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, l => T.isPlayable(l, resumos.items[l.iniId], PL), cf.candidaturas);
  const units = data.units.map(u => ({ code: u, seats: data.seats[u] ?? 0, groups: data.unitGroups[u].map(g => ({ code: g, seats: data.seats[g] ?? 0 })) })).filter(u => u.seats > 0);
  const maj = MJ.majorityOf(units), sets = MJ.majorities(units, maj);
  assert.equal(maj, 116);
  const pool = data.all.filter(l => MJ.decisive(units, l.pos, maj, sets));
  assert.ok(pool.length >= 60, `only ${pool.length} decisive laws`);
  // Six of them, marked one «Aprovar», the next «Travar»: the answer is a real majority, and doing as well as it is possible.
  const picks = pool.slice(0, 6).map((l, i) => ({ pos: l.pos, want: i % 2 ? 'C' : 'F' }));
  const b = MJ.bestOf(units, picks, maj);
  assert.ok(b.met >= 1 && b.met <= 6);
  assert.ok(b.smallest.length >= 1);
  for (const s of b.smallest) {
    assert.ok(MJ.seatsOf(units, new Set(s)) >= maj);
    assert.equal(MJ.metOf(units, new Set(s), picks, maj), b.met);
  }
});
