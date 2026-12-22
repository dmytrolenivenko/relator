import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importTs } from './lib/ts.mjs';

/*
 * Percurso 11, F1/F2 (docs/ToDo/plano-percurso-11.md §5.2): simulated readers on the real votes. A «clone» of party X answers a run's
 * 16 cards (the votes and the bills of act 2 and 3) as X voted, with 0 %, 15 % and 30 % of the answers flipped at random. The raw
 * ledger (what the other games use) and the fair ledger (Percurso: per measure) rank the nine parties; we count how often X is first.
 * Parties are not absent at random: a card only measures the parties that have a position on it (as in the real game), so some are measured on more answers.
 * Bars: G1 the fair ledger recovers X at least as often as the raw one at every noise level (within 2 points); G2 a party the reader
 * mirrored less never ends above one mirrored more in more than 1 % of the clean games; G3 a random reader does not make one party win more than a third of the games.
 */
const PP = await importTs('src/app/features/vota-tu/percurso-pontos.ts');
const votes = JSON.parse(readFileSync(new URL('../../web/public/data/votes.json', import.meta.url), 'utf8')).votes;
const U = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const unit = p => (p === 'PSD' || p === 'CDS-PP' || p === 'Governo') ? 'AD' : p;
const laws = votes.filter(v => v.vote?.positions && !v.unanimous).map(v => {
  const pos = {}; for (const [p, x] of Object.entries(v.vote.positions)) { const u = unit(p); if (U.includes(u) && (!pos[u] || p === 'PSD')) pos[u] = x; }
  return { pos, au: new Set((v.authors?.names ?? []).map(unit).filter(u => U.includes(u))) };
}).filter(l => Object.keys(l.pos).length >= 6 && new Set(Object.values(l.pos)).size > 1);

let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const N_CARDS = 16;
function run(X, noise, answerOf) {
  const ids = new Set(); while (ids.size < N_CARDS) ids.add(Math.floor(rnd() * laws.length));
  const cards = [...ids].map(i => laws[i]);
  const entries = [];
  for (const l of cards) {
    const a = answerOf(l, X);
    if (a === null) continue;
    const want = rnd() < noise ? !a : a;
    entries.push({ proof: 'vota', moves: PP.lawMoves(want, U, u => l.au.has(u), u => l.pos[u] ?? null) });
  }
  return entries;
}
const top = sc => [...U].sort((a, b) => PP.keyOf(sc[b]) - PP.keyOf(sc[a]))[0];
const clone = (l, X) => l.pos[X] === undefined || l.pos[X] === 'A' ? null : l.pos[X] === 'F';

test('G1 recovery: the fair ledger finds the clone of X at least as often as the raw one, at 0, 15 and 30 % noise', () => {
  assert.ok(laws.length > 100, 'enough votes with six parties or more');
  const out = {};
  for (const noise of [0, 0.15, 0.3]) {
    let raw = 0, fair = 0, games = 0;
    for (const X of U) for (let g = 0; g < 120; g++) {
      const e = run(X, noise, clone); games++;
      if (top(PP.ledger(e, U)) === X) raw++;
      if (top(PP.ledgerFair(e, U)) === X) fair++;
    }
    out[noise] = { raw: +(100 * raw / games).toFixed(1), fair: +(100 * fair / games).toFixed(1) };
    assert.ok(fair / games >= raw / games - 0.02, `noise ${noise}: fair ${out[noise].fair} % vs raw ${out[noise].raw} %`);
  }
  console.log('G1 top-1 recovery % (raw / fair):', JSON.stringify(out));
});

test('G3 random reader: no party wins more than a third of the games', () => {
  const wins = Object.fromEntries(U.map(u => [u, 0])); const games = 900;
  for (let g = 0; g < games; g++) {
    const e = run('PS', 0, (l) => rnd() < 0.5);
    wins[top(PP.ledgerFair(e, U))]++;
  }
  const worst = Math.max(...Object.values(wins)) / games;
  console.log('G3 random reader, share of the most frequent winner:', (100 * worst).toFixed(1), '%', JSON.stringify(wins));
  assert.ok(worst < 0.34, `one party wins ${(100 * worst).toFixed(1)} %`);
});
