import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importTs } from './lib/ts.mjs';

/*
 * The «clone test» (owner 11-12-2026, when the proposer bonus went from ×2 to ×1.25): a reader who answers every card exactly as party X voted must
 * never see a party that voted LESS like them above a party that voted MORE like them. Real votes (web/public/data/votes.json), the real ledger
 * (percurso-pontos.ts), seeded random games of 10 cards. At ×2 about 31 % of the games of a JPP clone broke this; at ×1.25 it is ~0.1 %.
 */
const PP = await importTs('src/app/features/vota-tu/percurso-pontos.ts');
const votes = JSON.parse(readFileSync(new URL('../../web/public/data/votes.json', import.meta.url), 'utf8')).votes;
const U = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const unit = p => (p === 'PSD' || p === 'CDS-PP' || p === 'Governo') ? 'AD' : p;
const laws = votes.filter(v => v.vote?.positions && !v.unanimous).map(v => {
  const pos = {}; for (const [p, x] of Object.entries(v.vote.positions)) { const u = unit(p); if (!pos[u] || p === 'PSD') pos[u] = x; }
  return { pos, au: new Set((v.authors?.names ?? []).map(unit)) };
}).filter(l => U.every(u => l.pos[u]) && new Set(U.map(u => l.pos[u])).size > 1);

let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

test('clone test: no party that voted less like the reader ends above one that voted more like them', () => {
  assert.ok(laws.length > 300, 'enough split votes');
  let games = 0, unfair = 0;
  for (const X of U) for (let g = 0; g < 300; g++) {
    const ids = new Set(); while (ids.size < 10) ids.add(Math.floor(rnd() * laws.length));
    const cards = [...ids].map(i => laws[i]).filter(l => l.pos[X] !== 'A');
    const moves = cards.map(l => ({ proof: 'vota', moves: PP.lawMoves(l.pos[X] === 'F', U, u => l.au.has(u), u => l.pos[u]) }));
    const sc = PP.ledger(moves, U);
    // plain votes alike: +1 same, 0 abstained, −1 opposite (the author's bonus is what is being tested)
    const alike = Object.fromEntries(U.map(u => [u, cards.reduce((n, l) => n + (l.pos[u] === l.pos[X] ? 1 : l.pos[u] === 'A' ? 0 : -1), 0)]));
    games++;
    if (U.some(b => b !== X && sc[b].pts > sc[X].pts && alike[b] < alike[X])) unfair++; // the party the reader mirrors vs everyone else
  }
  assert.ok(unfair / games < 0.01, `unfair in ${unfair} of ${games} games (${(100 * unfair / games).toFixed(2)} %)`);
});
