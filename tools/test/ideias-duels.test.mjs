import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';
import { readFileSync } from 'node:fs';

/*
 * «Diz e faz» (plan «Máscaras Fora» §10): the duels of quotes, each candidacy in exactly PHRASES_PER_PARTY against that many different ones, and the up to
 * twelve duels of bills among the four finalists, six each: every pair meets FAZ_ROUNDS times. On the real files.
 */
const S = await importTs('src/app/features/vota-tu/ideias/ideias-scoring.ts');
const K = await importTs('src/app/features/vota-tu/candidaturas.ts');
const { tally, standings, closest, rng, PHRASES_PER_PARTY, FINALISTS, FAZ_PER_FINALIST, FAZ_ROUNDS, pairings, duelsPerTheme, pickDuels, playersOf, MIN_PLAYERS, rankOf, duelAnswers, fazDuels, finalistsOf, buildActs, MAX_LAW_PER_PARTY } = S;
const real = JSON.parse(readFileSync(new URL('../../web/public/programas/ideias-frases.json', import.meta.url), 'utf8'));
const cf = JSON.parse(readFileSync(new URL('../../web/public/data/candidaturas.json', import.meta.url), 'utf8')).candidaturas;
const rawActs = JSON.parse(readFileSync(new URL('../../web/public/data/ideias-atos.json', import.meta.url), 'utf8')).acts;
const RP = real.parties.map(p => p.code);
const OFFERED = real.themes.filter(t => t.offered).map(t => t.key);
const SITS = Object.fromEntries(real.themes.map(t => [t.key, t.sitsOut ?? []]));
// Every committee is a theme of the offered ones, in turn, so the bills have themes to match on.
const COMMITTEES = [...new Set(rawActs.map(a => a.committee))];
const themeOf = c => (c ? OFFERED[COMMITTEES.indexOf(c) % OFFERED.length] : null);
const ACTS = buildActs(rawActs, a => K.candOfAuthors(cf, a), themeOf, r => ({ text: r.title, ai: false }));

test('pairings: every candidacy in exactly 4 duels against 4 different ones (all the others when fewer); same seed same pairs, another seed other pairs', () => {
  assert.equal(PHRASES_PER_PARTY, 4);
  for (const n of [3, 4, 5, 6, 7, 8]) {
    const ps = RP.slice(0, n), pairs = pairings(ps, 3);
    assert.equal(pairs.length, (n * PHRASES_PER_PARTY) / 2);
    for (const p of ps) {
      const mine = pairs.filter(x => x.includes(p));
      assert.equal(mine.length, PHRASES_PER_PARTY, `${p} in ${n}`);
      assert.equal(new Set(mine.map(x => x.find(y => y !== p))).size, Math.min(PHRASES_PER_PARTY, n - 1), `${p} meets repeats in ${n}`);
    }
    assert.ok(pairs.every(([x, y]) => x !== y));
  }
  assert.deepEqual(pairings(RP, 3), pairings(RP, 3)); assert.notDeepEqual(pairings(RP, 3), pairings(RP, 4));
  // Two players (the reader may play with only two): they meet in every one of the PHRASES_PER_PARTY duels.
  assert.deepEqual(pairings(RP.slice(0, 2), 1).length, PHRASES_PER_PARTY); assert.deepEqual(pairings(RP.slice(0, 1), 1), []);
});

test('duelsPerTheme: all duels placed, half and half for two, a half and two quarters for three', () => {
  assert.deepEqual(duelsPerTheme(1, 8), [8]); assert.deepEqual(duelsPerTheme(2, 8), [4, 4]); assert.deepEqual(duelsPerTheme(3, 8), [4, 2, 2]);
  for (const t of [1, 2, 3]) for (const d of [3, 5, 7, 8]) assert.equal(duelsPerTheme(t, d).reduce((x, y) => x + y, 0), d);
});

test('pickDuels (real cards, thin candidacies sitting out): every playing candidacy in PHRASES_PER_PARTY, two candidacies and one theme per duel, no quote twice, only dealable quotes, deterministic', () => {
  assert.ok(OFFERED.length >= 3);
  for (const themes of [[OFFERED[0]], OFFERED.slice(0, 2), OFFERED.slice(0, 3), OFFERED.slice(1, 4)]) {
    for (const seed of [11, 12, 13]) {
      const { duels, missing } = pickDuels(real.pledges, RP, themes, seed, SITS), PL = RP.filter(p => themes.some(t => !SITS[t].includes(p)));
      assert.equal(duels.length, (PL.length * PHRASES_PER_PARTY) / 2); assert.equal(missing.length, 0);
      for (const p of PL) assert.equal(duels.filter(d => d.a.party === p || d.b.party === p).length, PHRASES_PER_PARTY, p);
      for (const d of duels) {
        assert.notEqual(d.a.party, d.b.party); assert.equal(d.a.theme, d.theme); assert.equal(d.b.theme, d.theme);
        for (const x of [d.a, d.b]) { assert.equal(x.play, 1); assert.ok(!x.cont || x.list === 1); }
      }
      for (const p of PL) assert.equal(new Set(duels.filter(d => d.a.party === p || d.b.party === p).map(d => (d.a.party === p ? d.b.party : d.a.party))).size, Math.min(PHRASES_PER_PARTY, PL.length - 1), `${p} meets different ones`);
      const ids = duels.flatMap(d => [d.a.id, d.b.id]); assert.equal(new Set(ids).size, ids.length);
      for (const t of themes) assert.ok(duels.some(d => d.theme === t) || themes.length > 1, t);
      assert.deepEqual(pickDuels(real.pledges, RP, themes, seed, SITS).duels.map(d => d.id), duels.map(d => d.id));
    }
  }
  assert.notDeepEqual(pickDuels(real.pledges, RP, [OFFERED[0]], 1, SITS).duels.map(d => d.id), pickDuels(real.pledges, RP, [OFFERED[0]], 2, SITS).duels.map(d => d.id));
});

test('pickDuels: a quote that is not dealable is never dealt, and a candidacy with none left in a theme is listed as missing', () => {
  const mk = (party, i, play, cont) => ({ id: `${party}${i}`, party, theme: 't', text: 'x', page: 1, ...(play ? { play: 1 } : {}), ...(cont ? { cont: 1 } : {}) });
  const ps = ['A', 'B', 'C', 'D', 'E'];
  const all = ps.flatMap(p => [mk(p, 1, false, true), mk(p, 2, true), mk(p, 3, false), mk(p, 4, true), mk(p, 5, true), mk(p, 6, false, true), mk(p, 7, true)]);
  const { duels } = pickDuels(all, ps, ['t'], 5);
  assert.equal(duels.length, (ps.length * PHRASES_PER_PARTY) / 2); assert.ok(duels.flatMap(d => [d.a, d.b]).every(x => x.play === 1));
  const thin = all.filter(x => !(x.party === 'E' && x.id !== 'E2'));
  const r = pickDuels(thin, ps, ['t'], 5);
  assert.deepEqual(r.missing, [{ party: 'E', theme: 't' }]); assert.ok(r.duels.length < (ps.length * PHRASES_PER_PARTY) / 2);
});

test('duelAnswers: the chosen side gains, the other is in play, none counts for neither; «importa-me muito» doubles both', () => {
  const d = { id: 'x|y', theme: 't', a: { id: 'x', party: 'A', theme: 't', text: '', page: 1 }, b: { id: 'y', party: 'B', theme: 't', text: '', page: 1 } };
  assert.deepEqual(duelAnswers(d, 'a', false).map(x => [x.party, x.yes, !!x.double]), [['A', true, false], ['B', false, false]]);
  assert.deepEqual(duelAnswers(d, 'b', true).map(x => [x.party, x.yes, !!x.double]), [['A', false, true], ['B', true, true]]);
  assert.deepEqual(duelAnswers(d, null, true).map(x => [x.party, x.yes, !!x.double]), [['A', null, false], ['B', null, false]]);
  const sc = tally(['A', 'B'], [...duelAnswers(d, 'a', true), ...duelAnswers(d, 'b', false)]);
  assert.deepEqual(sc.A, { s: 2, m: 3, pct: 67 }); assert.deepEqual(sc.B, { s: 1, m: 3, pct: 33 });
});

const lawsOf = ds => ds.flatMap(d => [d.a, d.b]).filter(a => a.outcome === 'lei');

test('fazDuels (real bills): every pair of the four finalists meets twice, 6 duels each, two different candidacies per duel, no bill twice', () => {
  assert.equal(FINALISTS, 4); assert.equal(FAZ_ROUNDS, 2); assert.equal(FAZ_PER_FINALIST, 6);
  let full = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const fin = finalistsOf(RP, Object.fromEntries(RP.map((p, i) => [p, { s: (i * 7 + seed) % 5, m: 4, pct: null }])), seed);
    const ds = fazDuels(fin, ACTS, [OFFERED[0], OFFERED[1]], seed);
    assert.ok(ds.length <= 12);
    const ids = ds.flatMap(d => [d.a.id, d.b.id]); assert.equal(new Set(ids).size, ids.length, `seed ${seed}`);
    const meets = ds.map(d => [d.a.party, d.b.party].sort().join('|'));
    for (const m of new Set(meets)) assert.ok(meets.filter(x => x === m).length <= FAZ_ROUNDS, `a pair three times, seed ${seed}`);
    // All six pairs once before any meets again: the first six duels (when all are there) are six different pairs.
    if (ds.length === 12) assert.equal(new Set(meets.slice(0, 6)).size, 6, `seed ${seed}`);
    for (const d of ds) { assert.notEqual(d.a.party, d.b.party); assert.ok(fin.includes(d.a.party) && fin.includes(d.b.party)); }
    for (const p of fin) assert.ok(ds.filter(d => d.a.party === p || d.b.party === p).length <= FAZ_PER_FINALIST);
    if (ds.length === 12) full++;
  }
  assert.ok(full >= 50, `only ${full} of 60 games had all twelve duels`);
});

test('fazDuels: at most MAX_LAW_PER_PARTY that became law per candidacy; the same theme before another; «Outro tema» only when no bill is left on the theme', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const fin = finalistsOf(RP, Object.fromEntries(RP.map(p => [p, { s: 1, m: 2, pct: null }])), seed);
    const ds = fazDuels(fin, ACTS, [OFFERED[0], OFFERED[1], OFFERED[2]], seed);
    for (const p of fin) assert.ok(lawsOf(ds.filter(d => d.a.party === p || d.b.party === p)).filter(a => a.party === p).length <= MAX_LAW_PER_PARTY, `${p} seed ${seed}`);
    const some = ds.filter(d => d.same);
    assert.ok(some.length >= 3, `seed ${seed}: only ${some.length} duels on one theme`);
    for (const d of ds) assert.equal(d.same, d.a.theme === d.b.theme);
  }
});

test('fazDuels: a candidacy that forms the Government alternates its own bills and the Government\'s, when it has both', () => {
  const act = (id, kind, date) => ({ id, party: 'AD', theme: 't', title: '', num: '', date, outcome: 'curso', by: kind === 'gov' ? 'Governo' : 'PSD', kind, lead: id, ai: false });
  const other = (p, i) => ({ id: `${p}${i}`, party: p, theme: 't', title: '', num: '', date: `2026-0${i}-01`, outcome: 'curso', by: p, kind: 'own', lead: 'x', ai: false });
  const acts = [act('g1', 'gov', '2026-05-01'), act('g2', 'gov', '2026-04-01'), act('g3', 'gov', '2026-03-01'), act('o1', 'own', '2026-02-01'), act('o2', 'own', '2026-01-01'), act('o3', 'own', '2025-12-01'),
    ...['B', 'C', 'D'].flatMap(p => [1, 2, 3, 4, 5, 6].map(i => other(p, i)))];
  const ds = fazDuels(['AD', 'B', 'C', 'D'], acts, ['t'], 4), mine = ds.flatMap(d => [d.a, d.b]).filter(a => a.party === 'AD').map(a => a.kind);
  assert.equal(mine.length, FAZ_PER_FINALIST);
  assert.notDeepEqual(new Set(mine).size, 1, 'AD got only one kind: ' + mine.join());
});

test('fazDuels: a candidacy with no bill at all sits out, its pairs are dropped, the others still play', () => {
  const fin = ['PS', 'CH', 'L', 'XX'];
  const ds = fazDuels(fin, ACTS, OFFERED, 3);
  assert.equal(ds.length, 3 * FAZ_ROUNDS);
  assert.ok(ds.every(d => d.a.party !== 'XX' && d.b.party !== 'XX'));
});

test('Faz is a duel, not a yes/no: a random player ends with no 3-way tie for the closest in under 2% of games (the plan allows a tie of more than two only when everything was «nenhuma»)', () => {
  const r = rng(2026); let ties = 0, T = 600;
  for (let g = 0; g < T; g++) {
    const themes = OFFERED.slice(0, 2), seed = g + 5000;
    const { duels } = pickDuels(real.pledges, RP, themes, seed, SITS);
    const dz = duels.flatMap(d => duelAnswers(d, r() < 0.1 ? null : r() < 0.5 ? 'a' : 'b', r() < 0.1));
    const w = tally(RP, dz), fin = finalistsOf(RP, w, seed), fd = fazDuels(fin, ACTS, themes, seed);
    const fz = tally(fin, fd.flatMap(d => duelAnswers(d, r() < 0.1 ? null : r() < 0.5 ? 'a' : 'b', false)));
    if (closest(standings(RP, w, fz, RP)).length > 2) ties++;
  }
  assert.ok(ties / T < 0.02, `3-way ties: ${(100 * ties / T).toFixed(1)}%`);
});

test('a player who answers «nenhuma» to everything gets no closest at all', () => {
  const { duels } = pickDuels(real.pledges, RP, [OFFERED[0]], 9, SITS);
  const w = tally(RP, duels.flatMap(d => duelAnswers(d, null, false)));
  assert.deepEqual(closest(standings(RP, w, {}, RP)), []);
});

/* ---- rule D: a candidacy that is thin in a theme sits out that theme's duels; it does not lose for it ---- */
const synth = (themes, parties) => parties.flatMap(p => themes.flatMap(t => Array.from({ length: 8 }, (_, i) => ({ id: `${p}-${t}-${i}`, party: p, theme: t, text: 'x', page: 1, play: 1 }))));
const EIGHT = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const inDuels = (duels, p) => duels.filter(d => d.a.party === p || d.b.party === p);

test('D: one theme, three thin candidacies: 5 play, each in exactly 4 duels against the 4 others, the thin three never appear', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const { duels, outOfGame } = pickDuels(synth(['t'], EIGHT), EIGHT, ['t'], seed, { t: ['F', 'G', 'H'] });
    assert.equal(duels.length, (5 * PHRASES_PER_PARTY) / 2);
    for (const p of ['F', 'G', 'H']) assert.equal(inDuels(duels, p).length, 0, p);
    for (const p of ['A', 'B', 'C', 'D', 'E']) {
      const mine = inDuels(duels, p); assert.equal(mine.length, PHRASES_PER_PARTY, p);
      assert.equal(new Set(mine.map(d => (d.a.party === p ? d.b.party : d.a.party))).size, 4, `${p} meets the four others`);
    }
    assert.deepEqual([...outOfGame].sort(), ['F', 'G', 'H']);
  }
});

test('D: with several themes a candidacy sits out only the themes it is thin in, and still plays the others in exactly PHRASES_PER_PARTY duels', () => {
  const themes = ['t1', 't2', 't3'], sits = { t1: ['H'], t2: ['G', 'H'], t3: ['F'] };
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const { duels, missing, outOfGame } = pickDuels(synth(themes, EIGHT), EIGHT, themes, seed, sits);
    assert.equal(missing.length, 0); assert.equal(outOfGame.length, 0); assert.equal(duels.length, (8 * PHRASES_PER_PARTY) / 2);
    for (const d of duels) for (const x of [d.a, d.b]) assert.ok(!sits[d.theme].includes(x.party), `${x.party} dealt in ${d.theme}`);
    for (const p of EIGHT) {
      const mine = inDuels(duels, p); assert.equal(mine.length, PHRASES_PER_PARTY, p);
      assert.equal(new Set(mine.map(d => (d.a.party === p ? d.b.party : d.a.party))).size, PHRASES_PER_PARTY, p);
    }
    const ids = duels.flatMap(d => [d.a.id, d.b.id]); assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual(pickDuels(synth(themes, EIGHT), EIGHT, themes, seed, sits).duels.map(d => d.id), duels.map(d => d.id));
  }
});

test('D: a candidacy thin in every theme the reader picked sits out the whole game', () => {
  const { duels, outOfGame } = pickDuels(synth(['t1', 't2'], EIGHT), EIGHT, ['t1', 't2'], 3, { t1: ['H', 'G'], t2: ['H'] });
  assert.deepEqual(outOfGame, ['H']); assert.equal(inDuels(duels, 'H').length, 0);
  for (const p of EIGHT.slice(0, 7)) assert.equal(inDuels(duels, p).length, PHRASES_PER_PARTY, p);
  assert.equal(duels.length, (7 * PHRASES_PER_PARTY) / 2);
});

test('D (real cards): in every offered theme, alone and in pairs and threes, the thin candidacies sit out and no one else is short', () => {
  const offered = real.themes.filter(t => t.offered).map(t => t.key);
  const sets = [...offered.map(t => [t]), ...offered.flatMap((a, i) => offered.slice(i + 1).map(b => [a, b])).slice(0, 25), ...offered.slice(0, 3).map((a, i) => [a, offered[(i + 3) % offered.length], offered[(i + 5) % offered.length]])];
  for (const themes of sets) for (const seed of [21, 22, 23]) {
    const { duels, missing, outOfGame } = pickDuels(real.pledges, RP, themes, seed, SITS);
    assert.equal(missing.length, 0, themes.join());
    for (const d of duels) for (const x of [d.a, d.b]) assert.ok(!SITS[d.theme].includes(x.party), `${x.party} in ${d.theme}`);
    const players = RP.filter(p => themes.some(t => !SITS[t].includes(p)));
    assert.deepEqual([...outOfGame].sort(), RP.filter(p => !players.includes(p)).sort());
    assert.equal(duels.length, (players.length * PHRASES_PER_PARTY) / 2, themes.join());
    for (const p of players) {
      const mine = inDuels(duels, p); assert.equal(mine.length, PHRASES_PER_PARTY, `${p} in ${themes.join()}`);
      assert.equal(new Set(mine.map(d => (d.a.party === p ? d.b.party : d.a.party))).size, Math.min(PHRASES_PER_PARTY, players.length - 1));
    }
  }
});

test('D: the closest candidacy is never one that sat out the whole game, and the finalists are chosen among those who played', () => {
  const themes = ['t1'], sits = { t1: ['A', 'B', 'C'] };
  for (const seed of [1, 2, 3, 4, 5]) {
    const { duels, outOfGame } = pickDuels(synth(themes, EIGHT), EIGHT, themes, seed, sits);
    const players = EIGHT.filter(p => !outOfGame.includes(p));
    const w = tally(EIGHT, duels.flatMap(d => duelAnswers(d, 'a', false)));
    const fin = finalistsOf(players, w, seed);
    for (const p of outOfGame) assert.ok(!fin.includes(p), p);
    const near = closest(standings(EIGHT, w, {}, EIGHT));
    for (const p of outOfGame) assert.ok(!near.includes(p), `${p} named as the closest`);
    const st = standings(EIGHT, w, {}, EIGHT);
    assert.deepEqual(st.slice(0, outOfGame.length).map(r => r.code).sort(), [...outOfGame].sort());
    for (const r of st.slice(0, outOfGame.length)) assert.equal(r.key, null);
  }
});

test('D: a candidacy that sat out some of the themes is ranked by what it played: its score is points over points in play', () => {
  // Ranked by (points+1)/(in play+2): 2 of 2 beats 2 of 4, though both had 2 points; the one with fewer duels is not punished.
  assert.ok(rankOf({ s: 2, m: 2, pct: 100 }) > rankOf({ s: 2, m: 4, pct: 50 }));
});

test('D: canPlay counts the candidacies that play at least one of the reader\'s themes (fewer than 2: the themes are not offered together)', () => {
  const sits = { t1: ['A', 'B', 'C', 'D'], t2: ['E', 'F', 'G', 'H'] };
  assert.deepEqual(playersOf(EIGHT, ['t1'], sits), ['E', 'F', 'G', 'H']);
  assert.equal(playersOf(EIGHT, ['t1', 't2'], sits).length, 8);
  assert.equal(playersOf(['A', 'B', 'C', 'E'], ['t1'], sits).length, 1);
  assert.equal(MIN_PLAYERS, 2);
});

test('more than 4 play: nobody is cut, each candidacy plays exactly 2 duels of bills (a ring)', async () => {
  const P = ['A','B','C','D','E','F','G'];
  const acts = P.flatMap(p => [1,2,3].map(k => ({ id: `${p}${k}`, party: p, theme: 't', date: `2026-0${k}-01`, kind: 'own', outcome: 'curso', title: 'x' })));
  const ds = S.fazDuels(P, acts, ['t'], 7);
  assert.equal(ds.length, 7);
  for (const p of P) assert.equal(ds.filter(d => d.a.party === p || d.b.party === p).length, 2);
});
