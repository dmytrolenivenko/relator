import test from 'node:test';
import assert from 'node:assert/strict';
import { claroIssues } from '../lib/explicacoes.mjs';

// The Opus pass (tools/explicacoes/motor/briefs/BRIEF-claro.md, tools/explicacoes-claro.mjs): what a rewrite still has to fix before it is saved.
const base = () => ({
  tituloSimples: 'Baixar por três meses o IVA dos combustíveis', cardText: 'A gasolina e o gasóleo passariam a pagar IVA à taxa intermédia de 13 %, durante três meses renováveis por despacho do Governo.',
  hoje: 'O texto não diz que taxa se paga hoje.', oQueMudaria: ['Enquanto a lei vigorasse, a gasolina pagaria IVA de 13 %.'], quemSeriaAfetado: 'Quem compra combustíveis.',
  porque: 'Quem propõe diz que os preços subiram.', quando: 'Entraria em vigor no dia seguinte.', naPratica: 'Um depósito de 100 € sem IVA (suposição).\nCom esta lei: 113 €.',
  made: { by: 'gemini-3.5-flash-lite', reviewedBy: null, on: '2026-11-20' }, sha256: 'abc'
});
const rewrite = (o = {}) => ({
  id: '1', sha256: 'abc', doneOn: '2026-12-04', tituloSimples: 'Baixar por três meses o IVA da gasolina e do gasóleo',
  cardText: 'O IVA da gasolina e do gasóleo baixaria para 13 % durante três meses. O Governo poderia renovar a descida.',
  hoje: 'A proposta não diz qual é a taxa de hoje.', oQueMudaria: ['A gasolina e o gasóleo pagariam IVA de 13 %.'], quemSeriaAfetado: 'Quem compra combustíveis.',
  porque: 'Quem propõe diz que os preços subiram.', quando: 'Começaria a valer no dia seguinte.', naPratica: 'Um depósito de 100 € sem IVA (suposição).\nCom esta lei: 113 €.',
  notas: 'nunca publicado', ...o
});

test('claro: the rewrite must carry the base package sha256; a refused shape is not saved', () => {
  assert.match(claroIssues('1', rewrite({ sha256: 'other' }), base()).refuse.join(), /sha256/);
  assert.ok(claroIssues('1', rewrite({ cardText: 'curto demais' }), base()).refuse.length);
  assert.deepEqual(claroIssues('1', rewrite(), base()).refuse, []);
});

test('claro: a number of a rule section that disappears is refused unless notas names it; legal references may go', () => {
  const b = { ...base(), oQueMudaria: ['A gasolina pagaria IVA de 13 % (artigo 18.º, n.º 1).', 'A medida valeria 90 dias.'] };
  const lost = claroIssues('1', rewrite(), b);
  assert.ok(lost.refuse.some(x => /90/.test(x)), 'the 90 days were dropped silently');
  assert.ok(!lost.refuse.some(x => /\b18\b/.test(x)), 'an article number is a reference, not a rule');
  assert.deepEqual(claroIssues('1', rewrite({ notas: 'Cortado: prazo de 90 dias, pormenor.' }), b).refuse, []);
});

test('claro: jargon, long sentences and unknown abbreviations are warnings', () => {
  const { refuse, warn } = claroIssues('1', rewrite({ quando: 'Entraria em vigor nos termos do despacho da DGAV, sem prejuízo de outras regras que o Governo venha a aprovar mais tarde por decreto próprio, depois de ouvir as câmaras municipais.' }), base());
  assert.deepEqual(refuse, []);
  assert.ok(warn.some(x => /jargon/.test(x)) && warn.some(x => /DGAV/.test(x)) && warn.some(x => /sentence of/.test(x)));
});
