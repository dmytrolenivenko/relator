import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nameTest, cardsOf, namesOfAll, CONTINUES, MIN_WORDS, MAX_WORDS } from '../programas/game-cards.mjs';

const at = p => new URL(p, import.meta.url);
const out = JSON.parse(readFileSync(at('../../web/public/programas/ideias-frases.json'), 'utf8'));
const frozen = Object.fromEntries(readdirSync(at('../frozen/programas/')).filter(f => f.endsWith('.json')).map(f => { const j = JSON.parse(readFileSync(at(`../frozen/programas/${f}`), 'utf8')); return [j.party, j]; }));
const words = s => s.trim().split(/\s+/).length;

test('nameTest: a party is named by its capitalised name or code, never by an everyday word', () => {
  const l = nameTest({ code: 'L', name: 'LIVRE', alsoNamed: ['LIVRE', 'Livre'] });
  assert.ok(l.test('O Livre propõe') && l.test('o LIVRE quer'));
  assert.ok(!l.test('a livre circulação de pessoas'));
  const ch = nameTest({ code: 'CH', name: 'CHEGA', alsoNamed: ['CHEGA', 'Chega'] });
  assert.ok(ch.test('Para o CHEGA') && !ch.test('já chega de impostos'));
  const ad = nameTest({ code: 'AD', name: 'Aliança Democrática (PSD/CDS-PP)', parties: ['PSD', 'CDS-PP'] });
  assert.ok(ad.test('o PSD defende') && ad.test('com o CDS-PP') && !ad.test('os Estados-Membros'));
});

test('every card is the entry\'s quote word for word, in range, and never names its own party', () => {
  for (const c of out.pledges) {
    const e = frozen[c.party].entries.find(x => x.id === c.id);
    assert.ok(e, `${c.id} is not in ${c.party}.json`);
    assert.equal(c.text, e.quote); assert.equal(c.page, e.page);
    assert.ok(words(c.text) >= MIN_WORDS && words(c.text) <= MAX_WORDS, c.id);
    assert.ok(e.subs.includes(c.theme) || (c.theme === 'infraestruturas' && e.subs.includes('habitacao')), `${c.id}: theme ${c.theme} is not one of its sub-themes`);
    assert.ok(!nameTest({ code: c.party, name: frozen[c.party].name, parties: frozen[c.party].parties, alsoNamed: namesOfAll(Object.values(frozen)) }).test(c.text), `${c.id} names a party`);
    assert.equal(!!c.cont, CONTINUES.test(c.text), `${c.id}: the «…» flag must follow the first letter`);
  }
});

test('ids are unique, and a phrase is in exactly one theme', () => {
  assert.equal(new Set(out.pledges.map(c => c.id)).size, out.pledges.length);
  assert.equal(new Set(out.pledges.map(c => c.party + c.text.toLowerCase())).size, out.pledges.length);
});

test('every party has at least 5 cards in every one of the 14 themes (the game never runs short)', () => {
  assert.equal(out.themes.length, 14); assert.equal(out.parties.length, 8);
  for (const p of out.parties) for (const t of out.themes) assert.ok(out.pledges.filter(c => c.party === p.code && c.theme === t.key).length >= 5, `${p.code} ${t.key}`);
});

test('a two-theme phrase goes to the theme with fewer phrases; the same input gives the same cards', () => {
  const f = { party: 'X', name: 'Partido X', parties: ['X'], entries: [
    { id: 'a', page: 1, quote: 'Reforçar os meios de socorro nas aldeias do interior do país', subs: ['saude'] },
    { id: 'b', page: 1, quote: 'Criar uma rede nacional de apoio aos cuidadores de pessoas dependentes', subs: ['saude', 'trabalho'] },
    { id: 'c', page: 2, quote: 'Duplicar o investimento público na rede de transportes coletivos', subs: ['economia'] }
  ] };
  const r = cardsOf(f, ['saude', 'trabalho', 'economia']);
  assert.equal(r.cards.find(c => c.id === 'b').theme, 'trabalho');
  assert.deepEqual(cardsOf(f, ['saude', 'trabalho', 'economia']).cards, r.cards);
  assert.equal(r.dropped.length, 0);
});
