import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/* withPackage: one AI text per law in the games (docs/ToDo/plano-textos-ia.md). The package's card text and simple title replace the summary's. */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const r = { link: 'https://x/1.pdf', sha256: 'h', checkedAt: '2026-11-01', sentences: [{ text: 'Resumo.', pages: [1] }], cardText: 'Cartão antigo.', plainTitle: 'Título antigo' };
const p = { tituloSimples: 'Baixar o IRC de 20 % para 17 %', cardText: 'A taxa geral do IRC baixaria de 20 % para 17 % a partir de 2027.', hoje: 'h', oQueMudaria: ['m'], quemSeriaAfetado: 'q', porque: 'p', quando: 'w', oQueOTextoNaoDiz: 'n', made: { by: 'Claude (Sonnet)', reviewedBy: null, on: null }, sha256: 'h' };

test('withPackage: the package leads, the summary stays for the fallbacks', () => {
  const t = D.withPackage(r, p);
  assert.equal(t.cardText, p.cardText);
  assert.equal(t.plainTitle, p.tituloSimples);
  assert.equal(t.explicacao, p);
  assert.deepEqual(t.sentences, r.sentences);
});
test('withPackage: no package keeps the summary entry; no summary entry is no text', () => {
  assert.equal(D.withPackage(r, null), r);
  assert.equal(D.withPackage(null, p), null);
  const { tituloSimples, ...noTitle } = p;
  assert.equal(D.withPackage(r, noTitle).plainTitle, 'Título antigo');
});
