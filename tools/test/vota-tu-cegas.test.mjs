import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/*
 * «Às cegas» result (web/src/app/features/vota-tu/cegas-rules.ts, docs/ToDo/plano-vota-tu-seis-jogos.md step 2): how the picks are counted per
 * candidacy (AD once, the Government as the candidacy that forms it) and the two sentences that say it, counts only.
 */
const R = await importTs('src/app/features/vota-tu/cegas-rules.ts');
// The gender comes from the data (candidaturas.json «fem»), as in the game.
const CANDS = JSON.parse(fs.readFileSync(new URL('../../web/public/data/candidaturas.json', import.meta.url), 'utf8')).candidaturas;
const FEM = p => !!CANDS.find(c => c.code === p)?.fem;
// PSD and CDS-PP read AD; the Government reads PS (the candidacy that forms it in these fixtures).
const partyOf = a => ({ PSD: 'AD', 'CDS-PP': 'AD', Governo: 'PS' })[a] ?? a;
const ORDER = ['AD', 'PS', 'CH', 'L'];

test('picks are added per candidacy, biggest first', () => {
  const c = R.pickedByParty([{ author: 'CH', n: 5 }, { author: 'PS', n: 4 }, { author: 'L', n: 3 }], partyOf, ORDER);
  assert.deepEqual(c, [{ party: 'CH', n: 5 }, { party: 'PS', n: 4 }, { party: 'L', n: 3 }]);
});

test('the AD counts once, whichever of its parties wrote the proposal', () => {
  const c = R.pickedByParty([{ author: 'PSD', n: 2 }, { author: 'CDS-PP', n: 1 }, { author: 'AD', n: 1 }], partyOf, ORDER);
  assert.deepEqual(c, [{ party: 'AD', n: 4 }]);
});

test('the Government counts as the candidacy that forms it', () => {
  const c = R.pickedByParty([{ author: 'Governo', n: 3 }, { author: 'PS', n: 2 }, { author: 'CH', n: 4 }], partyOf, ORDER);
  assert.deepEqual(c, [{ party: 'PS', n: 5 }, { party: 'CH', n: 4 }]);
});

test('a Government with no candidacy stays under its own name', () => {
  const c = R.pickedByParty([{ author: 'Governo', n: 2 }, { author: 'CH', n: 1 }], a => a === 'Governo' ? null : a, ORDER);
  assert.deepEqual(c, [{ party: 'Governo', n: 2 }, { party: 'CH', n: 1 }]);
});

test('ties keep the given order, then the name; zero picks are left out', () => {
  const c = R.pickedByParty([{ author: 'L', n: 2 }, { author: 'PS', n: 2 }, { author: 'CH', n: 2 }, { author: 'IL', n: 0 }], partyOf, ORDER);
  assert.deepEqual(c.map(x => x.party), ['PS', 'CH', 'L']);
  const d = R.pickedByParty([{ author: 'Z', n: 1 }, { author: 'B', n: 1 }], partyOf, []);
  assert.deepEqual(d.map(x => x.party), ['B', 'Z']);
});

test('the closing sentence: counts, biggest first, no percentages', () => {
  const s = R.pickSentence([{ party: 'CH', n: 5 }, { party: 'PS', n: 4 }, { party: 'L', n: 3 }]);
  assert.equal(s, 'Escolheste 12 propostas. Eram: 5 do CH, 4 do PS, 3 do L.');
  assert.ok(!s.includes('%'));
});

test('the closing sentence: one candidacy, one proposal, nothing', () => {
  assert.equal(R.pickSentence([{ party: 'PS', n: 3 }]), 'Escolheste 3 propostas. Eram todas do PS.');
  assert.equal(R.pickSentence([{ party: 'PS', n: 1 }]), 'Escolheste 1 proposta. Era do PS.');
  assert.equal(R.pickSentence([]), '');
});

test('the favourite against the picks', () => {
  const c = [{ party: 'CH', n: 5 }, { party: 'PS', n: 4 }, { party: 'L', n: 3 }];
  assert.equal(R.favSentence('PS', c), 'Antes disseste PS: 4 das 12 eram dele.');
  assert.equal(R.favSentence('IL', c, FEM), 'Antes disseste IL: nenhuma das 12 era dela.');
  assert.equal(R.favSentence('PS', [{ party: 'PS', n: 1 }, { party: 'CH', n: 3 }]), 'Antes disseste PS: 1 das 4 era dele.');
  assert.equal(R.favSentence('PS', [{ party: 'PS', n: 5 }]), 'Antes disseste PS: todas as 5 eram dele.');
  assert.equal(R.favSentence('PS', [{ party: 'PS', n: 1 }]), 'Antes disseste PS: a única proposta era dele.');
  assert.equal(R.favSentence('CH', [{ party: 'PS', n: 1 }]), 'Antes disseste CH: a única proposta não era dele.');
});

test('no favourite, or no picks: no sentence', () => {
  assert.equal(R.favSentence(null, [{ party: 'PS', n: 2 }]), '');
  assert.equal(R.favSentence('PS', []), '');
});

test('feminine candidacies read «da» and «dela», from candidaturas.json (AD, IL)', () => {
  assert.equal(R.pickSentence([{ party: 'AD', n: 3 }, { party: 'PS', n: 2 }, { party: 'IL', n: 1 }], FEM), 'Escolheste 6 propostas. Eram: 3 da AD, 2 do PS, 1 da IL.');
  assert.equal(R.pickSentence([{ party: 'AD', n: 2 }], FEM), 'Escolheste 2 propostas. Eram todas da AD.');
  assert.equal(R.favSentence('AD', [{ party: 'AD', n: 2 }, { party: 'PS', n: 3 }], FEM), 'Antes disseste AD: 2 das 5 eram dela.');
  assert.equal(R.favSentence('PCP', [{ party: 'PS', n: 1 }], FEM), 'Antes disseste PCP: a única proposta não era dele.');
});

// Panel 2026-12-04: the champion was JPP (1 pick) while 4 of the 8 picks were IL's. The result says so instead of hiding it.
test('champVsPicks: says where most picks went when it is not the champion; silent when the champion leads or ties', () => {
  const counts = [{ party: 'IL', n: 4 }, { party: 'BE', n: 2 }, { party: 'AD', n: 1 }, { party: 'JPP', n: 1 }];
  assert.equal(R.champVsPicks('JPP', counts), 'Ganhou o quadro, mas escolheste mais propostas do IL: 4 de 8.');
  assert.equal(R.champVsPicks('AD', counts, p => p === 'AD'), 'Ganhou o quadro, mas escolheste mais propostas do IL: 4 de 8.');
  assert.equal(R.champVsPicks('IL', counts), '');
  assert.equal(R.champVsPicks('BE', [{ party: 'IL', n: 2 }, { party: 'BE', n: 2 }]), '');
  assert.equal(R.champVsPicks('L', [{ party: 'IL', n: 2 }, { party: 'BE', n: 2 }, { party: 'L', n: 1 }], p => false), 'Ganhou o quadro, mas escolheste mais propostas do IL e do BE: 2 de 5 cada.');
  assert.equal(R.champVsPicks('L', []), '');
});
