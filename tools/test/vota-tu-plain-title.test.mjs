import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const T = await importTs('src/app/features/vota-tu/plain-title.ts');
const parties = [{ code: 'PS', name: 'Partido Socialista' }, { code: 'L', name: 'Livre' }, { code: 'CH', name: 'CHEGA' }];

test('namesAuthorIn: a sigla or a party name gives the author away; a plain word does not', () => {
  assert.equal(T.namesAuthorIn('Proposta do PS para baixar o IVA', parties, ['PS']), true);
  assert.equal(T.namesAuthorIn('Lei do Partido Socialista', parties, ['PS']), true);
  assert.equal(T.namesAuthorIn('Baixa o IVA da eletricidade', parties, ['PS']), false);
  assert.equal(T.namesAuthorIn('Grupo Parlamentar propõe', parties, ['PS']), true);
});

test('namesAuthorIn: «Governo» gives away only a Government law (the 24 «Autorizar o Governo» titles)', () => {
  assert.equal(T.namesAuthorIn('Autorizar o Governo a mudar o IRS', parties, ['Governo']), true);
  assert.equal(T.namesAuthorIn('Autorizar o Governo a mudar o IRS', parties, ['PS']), false);
  assert.equal(T.namesAuthorIn('Muda o IRS', parties, ['Governo']), false);
});

test('titleToShow: nothing when missing, hidden while closed if it names the author, shown once open', () => {
  assert.equal(T.titleToShow(undefined, false, false), null);
  assert.equal(T.titleToShow('  ', false, false), null);
  assert.equal(T.titleToShow('Baixa o IVA', false, false), 'Baixa o IVA');
  assert.equal(T.titleToShow('Autorizar o Governo a…', true, false), null);
  assert.equal(T.titleToShow('Autorizar o Governo a…', true, true), 'Autorizar o Governo a…');
});
