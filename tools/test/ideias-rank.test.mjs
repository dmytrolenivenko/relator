import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';
import { readFileSync } from 'node:fs';
import { HOUSING as HOUSING_CARDS, refineTheme as refineCards, brokenWord, balanced, corpusOf } from '../programas/game-cards.mjs';

const S = await importTs('src/app/features/vota-tu/ideias/ideias-scoring.ts');
const { rankOf, leaders, keepTop, revealOrder, wordsAndActs, HOUSING, refineTheme, pickDuels, rng, shuffled, buildActs } = S;
const real = JSON.parse(readFileSync(new URL('../../web/public/programas/ideias-frases.json', import.meta.url), 'utf8'));
const RP = real.parties.map(p => p.code);
const sc = (s, m) => ({ s, m, pct: m ? Math.round((100 * s) / m) : null });

test('rankOf: 1 of 1 does not beat 5 of 6, nothing in play is null, many answers are the plain share', () => {
  assert.ok(rankOf(sc(1, 1)) < rankOf(sc(5, 6)));
  assert.equal(rankOf(sc(0, 0)), null);
  assert.ok(Math.abs(rankOf(sc(80, 100)) - 0.8) < 0.01);
  assert.ok(rankOf(sc(4, 4)) > rankOf(sc(5, 6)) && rankOf(sc(3, 3)) > rankOf(sc(2, 2)));
});

test('a party skipped by «nenhuma» does not win on a small denominator (the CHEGA 1-of-1 case of Mika\'s round 3)', () => {
  const w = { CH: sc(1, 1), BE: sc(5, 6), AD: sc(3, 6), L: sc(2, 5) };
  assert.deepEqual(leaders(Object.keys(w), w), ['BE']);
  assert.deepEqual(revealOrder(Object.keys(w), w).slice(-1), ['BE']);
  assert.ok(!keepTop(['CH', 'BE', 'AD', 'L', 'IL'], { ...w, IL: sc(0, 4) }, 1).includes('CH'));
});

test('the same record ties; a different record in the same % is told apart', () => {
  assert.deepEqual(leaders(['A', 'B'], { A: sc(2, 4), B: sc(1, 2) }).sort(), ['A', 'B']);      // 3/6 and 2/4 are both 0.5
  assert.deepEqual(leaders(['A', 'B'], { A: sc(3, 4), B: sc(2, 2) }), ['B']);                  // a clean 2 of 2 (0.75) edges 3 of 4 (0.67); 1 of 1 (0.67) does not
});

test('wordsAndActs: no gap line when the party had fewer than 3 points in play on acts', () => {
  const w = { A: sc(3, 4) };
  assert.equal(wordsAndActs('A', w, { A: sc(1, 2) }).gap, null);
  assert.equal(wordsAndActs('A', w, { A: sc(3, 3) }).gap, 25);
});

test('HOUSING is the same pattern in the game and in the card builder, and splits habitacao in two', () => {
  assert.equal(HOUSING.source, HOUSING_CARDS.source); assert.equal(HOUSING.flags, HOUSING_CARDS.flags);
  assert.equal(refineTheme('habitacao', 'Congelar as rendas durante três anos'), 'habitacao');
  assert.equal(refineTheme('habitacao', 'Concluir a ligação ferroviária de alta velocidade'), 'infraestruturas');
  assert.equal(refineTheme('saude', 'Concluir a ligação ferroviária'), 'saude');
  assert.equal(refineCards('habitacao', 'Eliminar as portagens na ponte'), 'infraestruturas');
  assert.equal(refineTheme('habitacao', 'Programa de arrendamento acessível'), refineCards('habitacao', 'Programa de arrendamento acessível'));
});

test('the cards file has 14 themes; habitacao cards all have housing words and infraestruturas cards none', () => {
  assert.equal(real.themes.length, 14); assert.ok(real.themes.some(t => t.key === 'infraestruturas' && /Transportes/.test(t.label)));
  for (const c of real.pledges.filter(x => x.theme === 'habitacao')) assert.ok(HOUSING.test(c.text), c.id);
  for (const c of real.pledges.filter(x => x.theme === 'infraestruturas')) assert.ok(!HOUSING.test(c.text), c.id);
});

test('buildActs applies the same split to bills by their title', () => {
  const raw = (id, title) => ({ id, type: 'Projeto de Lei', num: id + '/XVII', date: '2026-01-01', outcome: 'curso', authors: ['PAN'], committee: 'cimh', title, url: null });
  const acts = buildActs([raw('1', 'Cria o apoio ao arrendamento jovem'), raw('2', 'Cria o certificado de amador para embarcações de recreio')], ['PAN'], () => 'habitacao', () => false);
  assert.deepEqual(acts.map(a => [a.id, a.theme]), [['1', 'habitacao'], ['2', 'infraestruturas']]);
});

test('brokenWord and balanced: a split word is found, a real compound and a balanced phrase are not', () => {
  const corpus = corpusOf([{ entries: [
    ...Array(5).fill({ quote: 'o arrendamento acessível e o mercado de arrendamento' }), { quote: 'o arrenda-mento falhou' },
    ...Array(4).fill({ quote: 'o bem-estar animal e o bem-estar das pessoas' })
  ] }]);
  assert.ok(brokenWord('o arrenda-mento falhou', corpus)); assert.ok(!brokenWord('o bem-estar animal', corpus));
  assert.ok(!brokenWord('sem hífens nenhuns', corpus));
  assert.ok(balanced('uma frase (com parênteses) e «aspas»')); assert.ok(!balanced('uma frase (cortada')); assert.ok(!balanced('aspas «abertas'));
});

test('pickDuels sets phrases of about the same length against each other (abstract against abstract)', () => {
  const len = x => x.text.trim().split(/\s+/).length;
  const r = rng(7); let matched = 0, baseline = 0, n = 0;
  for (let g = 0; g < 120; g++) {
    const themes = ['saude', 'justica'];
    const { duels } = pickDuels(real.pledges, RP, themes, g + 50);
    for (const d of duels) {
      matched += Math.abs(len(d.a) - len(d.b));
      const pa = shuffled(real.pledges.filter(x => x.party === d.a.party && x.theme === d.theme), r)[0];
      const pb = shuffled(real.pledges.filter(x => x.party === d.b.party && x.theme === d.theme), r)[0];
      baseline += Math.abs(len(pa) - len(pb)); n++;
    }
  }
  assert.ok(matched / n < 0.8 * (baseline / n), `matched ${(matched / n).toFixed(1)} words apart against ${(baseline / n).toFixed(1)} at random`);
});
