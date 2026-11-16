import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * The balanced deck (Máscaras Fora F3), on the real pool. A player who says «concordo» to everything (or «discordo» to everything) must not be
 * carried to one party by the deck; a random player must not land on one party most of the time; and balance must not blur a real match.
 * The deck rule runs as the app runs it (scoring.balancedDeck); the variation between deals stands for what varies in the app (the themes
 * picked, the laws already seen in the sitting): each deal sees a seeded random 60% of the pool.
 */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const S = await importTs('src/app/features/vota-tu/scoring.ts');
const K = await importTs('src/app/features/vota-tu/candidaturas.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json'), cf = read('candidaturas.json');
const T = await importTs('src/app/features/vota-tu/plain-title.ts');
const PL = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
const data = D.buildVotaTuData(votes, parties, () => null, undefined, undefined, undefined, l => T.isPlayable(l, resumos.items[l.iniId], PL), cf.candidaturas);
const cands = cf.candidaturas, groups = data.parties;
const byDate = (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
const env = { byDate, cands };

// A seeded generator (mulberry32): the same deals every run.
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const DEALS = 400, CARDS = 10;
const deal = (themeLaws, r) => S.balancedDeck(env, themeLaws.filter(() => r() < 0.6), CARDS, () => true);
const answer = (law, who, r) => who === 'yes' ? 'F' : who === 'no' ? 'C' : who === 'random' ? ['F', 'A', 'C'][Math.floor(r() * 3)] : law.pos[who];
const results = (deck, who, r) => {
  const ans = deck.map(law => ({ law, a: answer(law, who, r) ?? 'skip' }));
  return K.pooledByCand(cands, S.scoreOf(groups, ans));
};
const ranking = sc => Object.entries(sc).filter(([, v]) => v.pct !== null).sort((a, b) => b[1].pct - a[1].pct);

function run(who, laws, seed) {
  const r = rng(seed), firsts = {}, lo = [], hi = [], spread = [];
  for (let i = 0; i < DEALS; i++) {
    const deck = deal(laws, r);
    if (deck.length < CARDS) continue;
    const rk = ranking(results(deck, who, r));
    const top = rk[0][1].pct;
    for (const [c, v] of rk) if (v.pct === top) firsts[c] = (firsts[c] ?? 0) + 1;
    lo.push(rk.at(-1)[1].pct); hi.push(top); spread.push(top - rk.at(-1)[1].pct);
  }
  const n = lo.length;
  return { n, firsts, share: c => (firsts[c] ?? 0) / n, mean: a => a.reduce((x, y) => x + y, 0) / a.length, lo, hi, spread };
}

const ALL = data.all;
const pct = x => `${Math.round(100 * x)}%`;

for (const who of ['yes', 'no']) {
  test(`«${who === 'yes' ? 'concordo' : 'discordo'}» to everything: every candidacy lands between 35% and 65%, first to last within 30 points`, () => {
    const r = run(who, ALL, who === 'yes' ? 1 : 2);
    assert.ok(r.n >= DEALS * 0.95, `only ${r.n} full decks`);
    const meanLo = r.mean(r.lo), meanHi = r.mean(r.hi), meanSpread = r.mean(r.spread);
    assert.ok(meanLo >= 35 && meanHi <= 65, `on average the lowest is ${meanLo.toFixed(0)}% and the highest ${meanHi.toFixed(0)}%`);
    assert.ok(meanSpread <= 30, `first to last ${meanSpread.toFixed(0)} points`);
  });
}

test('a random player: no candidacy is first in more than 20% of deals', () => {
  const r = run('random', ALL, 3);
  for (const c of cands) assert.ok(r.share(c.code) <= 0.2, `${c.code} is first in ${pct(r.share(c.code))} of deals`);
});

test('a player who answers as a candidacy voted: that candidacy is first (or tied first) in ≥ 95% of deals (≥ 90% for a two-group one)', () => {
  for (const c of cands) {
    const who = c.groups[0];
    const r = run(who, ALL, 10 + cands.indexOf(c));
    const need = c.groups.length > 1 ? 0.9 : 0.95;
    assert.ok(r.share(c.code) >= need, `answering as ${who}: ${c.code} first in ${pct(r.share(c.code))} (needs ${pct(need)})`);
  }
});

test('the deck is fresh: 400 deals draw on well over a hundred different laws', () => {
  const r = rng(99), seen = new Set();
  for (let i = 0; i < DEALS; i++) for (const l of deal(ALL, r)) seen.add(l.id);
  assert.ok(seen.size >= 120, `only ${seen.size} different laws`);
});

test('mostBalancing: with nothing dealt it takes a law that divides; given a one-sided deck it takes the opposite side', () => {
  const first = S.mostBalancing(ALL, [], cands);
  assert.ok(S.dividesTwoTwo(first));
  const sided = ALL.filter(l => l.pos.PS === 'F' && l.pos.PSD === 'C' && S.dividesTwoTwo(l)).slice(0, 3);
  const next = S.mostBalancing(ALL.filter(l => !sided.includes(l)), sided, cands);
  assert.ok(next.pos.PS !== 'F' || next.pos.PSD !== 'C', 'it kept piling onto the same side');
  assert.equal(S.mostBalancing([], [], cands), null);
});
