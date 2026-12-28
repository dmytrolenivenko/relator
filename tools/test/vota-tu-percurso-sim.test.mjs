import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play, clone } from '../sim/percurso-sim.mjs';

/*
 * «O teu percurso» played end to end by simulated readers (tools/sim/percurso-sim.mjs: the real game, driven through its own act()
 * calls, on the real data files). A small fixed sample of the 47 300-run study of 19-12-2026, so a later change to the scoring or to
 * the law selection cannot quietly make the result less accurate. The floors sit a little under what today's game does on these
 * seeds (party readers 91 %, laws only 81 %, yes-leaning 91 % with PAN/JPP taking 2 %); the full study: node tools/sim/percurso-sim.mjs.
 */
const U = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const g = await makeGame('base');
test.after(() => g.cleanup());

test('act 1 with 5 in play: every life card alone gives a topic (the dead end: card lit, Continuar off)', async () => {
  const G = g.G; let seed = 12345;
  const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const dead = [];
  for (let k = 0; k < 40; k++) {
    const field = [...U].sort(() => r() - 0.5).slice(0, 5);
    for (const v of g.V.VIDA) {
      G.act('restart'); G.enter(); G.act('p-go'); G.after();
      for (let i = 0; i < 20 && !G.probe().defReady; i++) await new Promise(s => setImmediate(s));
      for (const u of field) G.act('field', u);
      G.act('life', v.id);
      if (!G.probe().P.topics.length) dead.push(`${v.id} with ${field.join(',')}`);
    }
  }
  assert.deepEqual(dead, []);
});

/** 6 readers per party, fixed seeds. `steal`: results that went to PAN or JPP although the reader was another party. */
async function sample(e, flags) {
  let hit = 0, steal = 0, n = 0; const bad = [];
  for (const X of U) for (let i = 0; i < 6; i++) {
    const x = await play(g, clone(X, e, flags), 1000 + i * 31 + U.indexOf(X));
    n++; bad.push(...x.mismatch);
    if (x.who.who.includes(X)) hit++; else if (X !== 'PAN' && X !== 'JPP' && x.who.who.some(w => w === 'PAN' || w === 'JPP')) steal++;
  }
  return { hit: hit / n, steal: steal / n, bad };
}

test('a reader who answers like party X (15 % flipped) gets X in the result at least 85 % of the time; every point adds up', async () => {
  const s = await sample(0.15, '');
  assert.deepEqual(s.bad, [], 'the game scored exactly what the readers answered');
  assert.ok(s.hit >= 0.85, `found ${(100 * s.hit).toFixed(0)} %`);
});

test('laws only (no quote signed): X in the result at least 75 % of the time', async () => {
  const s = await sample(0.15, 'Q');
  assert.deepEqual(s.bad, []);
  assert.ok(s.hit >= 0.75, `found ${(100 * s.hit).toFixed(0)} %`);
});

test('a reader who agrees too easily (a quarter of their no turned yes) still gets X; PAN and JPP take at most 6 % of the results', async () => {
  const s = await sample(0.25, 'Y');
  assert.deepEqual(s.bad, []);
  assert.ok(s.hit >= 0.85, `found ${(100 * s.hit).toFixed(0)} %`);
  assert.ok(s.steal <= 0.06, `PAN/JPP took ${(100 * s.steal).toFixed(0)} %`);
});

/** One journey's act 1 by theme, stopped before act 2: the official themes picked, and the laws the game counts as the reader's. */
async function picked(themes) {
  const G = g.G; G.act('restart'); G.enter(); G.act('p-go'); G.after();
  for (let i = 0; i < 50 && !G.probe().defReady; i++) await new Promise(s => setImmediate(s));
  G.act('by-theme'); for (const t of themes) G.act('pick-theme', t);
  return G.probe();
}

test('every law carries an official theme tag (its committee), and exactly the life tags its title rule gives (any committee)', async () => {
  const pr = await picked([]);
  const none = g.S.ALL.filter(l => !pr.tags(l).tema).map(l => l.title.slice(0, 80));
  assert.deepEqual(none, []);
  for (const l of g.S.ALL) assert.deepEqual(pr.tags(l).vida, g.V.tagsOfTitle(l.title), l.title.slice(0, 80));
});

test('by theme (owner 21-12-2026: themes, not topics), a pick deals exactly the laws tagged with that official theme', async () => {
  for (const k of ['social:saude', 'economia:habitacao', 'estado:financas']) {
    const pr = await picked([k]), sub = k.split(':')[1];
    const mine = g.S.ALL.filter(l => pr.mine(l)), tagged = g.S.ALL.filter(l => pr.tags(l).tema === sub);
    assert.ok(mine.length >= 12, `${k}: ${mine.length}`);
    assert.deepEqual(mine.map(l => l.id).sort(), tagged.map(l => l.id).sort(), k);
  }
  const pr = await picked(['social:saude', 'social:trabalho', 'estado:financas', 'economia:habitacao']);
  assert.equal(pr.P.themes.length, 3, 'at most 3 themes');
  assert.deepEqual(pr.P.topics, [], 'no topics by theme');
});

test('every act deals only laws carrying one of the reader\'s tags (official theme or life card), red lines included', async () => {
  const off = [];
  for (const X of U) for (let i = 0; i < 4; i++) { const x = await play(g, clone(X, 0.15), 7000 + i * 17 + U.indexOf(X)); off.push(...x.off.map(t => `${x.door}: ${t.slice(0, 80)}`)); }
  assert.deepEqual(off, []);
});

test('act 2 «Quem foi?» (owner 21-12-2026): after the answer a tap turns the numbers of the vote rows into names, the author marked «propôs»; the answer stays, no undo', async () => {
  const G = g.G; await picked(['social:saude', 'social:trabalho']); G.act('p-done'); G.after();
  for (let k = 0; k < 80 && G.probe().CH !== 'queres'; k++) { const P = G.probe().P; G.act(P.cover ? 'p-go' : G.probe().CH === 'prometem' ? 'pm-next' : 'p-done'); G.after(); }
  assert.equal(G.probe().CH, 'queres');
  if (G.probe().P.cover) { G.act('p-go'); G.after(); }
  const b = G.probe().P.bills[0]; assert.ok(b, 'a bill to answer');
  assert.ok(!G.view().includes('data-act="b-peek"'), 'no tap before the answer');
  G.act('b-ans', 'y'); G.after();
  assert.ok(G.view().includes('data-act="b-peek"') && !G.view().includes('class="vs-n'), 'masked discs and the tap');
  G.act('b-peek'); G.after();
  const v = G.view();
  assert.ok(v.includes('class="vs-n') && v.includes('propôs'), 'the names, the author marked');
  assert.ok(!v.includes('data-act="b-undo"') && !v.includes('data-act="b-peek"'), 'no undo, no second tap');
  G.act('b-undo'); G.after();
  assert.equal(G.probe().P.bv[b.law.id], 'y', 'the masked answer stays');
  G.act('b-next'); G.after();
  assert.ok(!G.view().includes('class="vs-n'), 'the next bill is masked again');
});
