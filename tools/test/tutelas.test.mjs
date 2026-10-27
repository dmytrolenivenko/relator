import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY_6, BODY_98, COMPANY_A, COMPANY_B, PERSON_2, contract } from './fixtures.mjs';
import { compactRow, isPageableNif } from '../lib/base.mjs';
import { buildTutelas, ministryByNif, priceRises, regionOf } from '../lib/tutelas.mjs';

const MS = 'Ministério da Saúde', RAA = 'Secretaria Regional da Saúde e Segurança Social (RAA)';
const ministryOf = ministryByNif([
  { nipc: BODY_6, ministry: MS }, { nipc: BODY_98, ministry: RAA }, { nipc: BODY_6, ministry: 'Outro' }, { nipc: 'x', ministry: MS }, { nipc: COMPANY_B, ministry: '' }
]);
const rows = [
  ...Array.from({ length: 30 }, (_, i) => contract({ idcontrato: `s${i}`, precoContratual: 1000, adjudicante: `${BODY_6} - Hospital Exemplo`,
    tipoprocedimento: i < 10 ? 'Ajuste Direto Regime Geral' : 'Concurso público', idprocedimento: `P${i}`,
    concorrentes: i < 10 ? null : i < 20 ? `${COMPANY_A} - Alfa` : `${COMPANY_A} - Alfa,${COMPANY_B} - Beta`,
    adjudicatarios: i % 2 ? `${COMPANY_A} - Alfa, Lda` : `${PERSON_2} - Pessoa Exemplo` })),
  contract({ idcontrato: 'r1', precoContratual: 500, adjudicante: `${BODY_98} - Instituto Regional` }),
  contract({ idcontrato: 'old', Ano: 2024, precoContratual: 700, adjudicante: `${BODY_6} - Hospital Exemplo` })
].map(c => compactRow(c, Number(c.Ano)));
const byYear = new Map([[2024, rows.filter(r => r.year === 2024)], [2025, rows.filter(r => r.year === 2025)]]);
const mods = new Map([[2025, [
  { id: 's0', price: 1500, date: 10, published: 11 }, { id: 's0', price: 1200, date: 5, published: 6 }, // last = 1500: +500
  { id: 's1', price: 900, date: 3, published: 4 },                                                      // cheaper: modified, not dearer
  { id: 'r1', price: 600, date: 3, published: 4 }                                                       // regional: +100
]]]);
const out = () => buildTutelas({ ministryOf, rowsByYear: byYear, mods, years: [2024, 2025], year: 2025, named: isPageableNif });

test('tutelas: the join keeps the first spelling of a NIPC and drops empty ministries and bad NIPCs', () => {
  assert.deepEqual([...ministryOf], [[BODY_6, MS], [BODY_98, RAA]]);
  assert.equal(regionOf(RAA), 'acores');
  assert.equal(regionOf(MS), 'republica');
});

test('tutelas: totals per year, direct awards and single bidders per ministry', () => {
  const ms = out().ministries.find(m => m.name === MS);
  assert.deepEqual(ms.years.map(y => [y.year, y.contracts, y.euros, y.direct]), [[2024, 1, 700, 0], [2025, 30, 30000, 10]]);
  assert.deepEqual(ms.single, { procedures: 20, single: 10 });
  assert.equal(ms.enough, true);
});

test('tutelas: price rises use the last modification and count only strictly dearer contracts (B10)', () => {
  const t = out();
  assert.deepEqual(t.ministries.find(m => m.name === MS).rises, { withMod: 2, exceeds: 1, exceedsEuros: 500 });
  assert.deepEqual(t.governments.find(g => g.region === 'acores').rises, { withMod: 1, exceeds: 1, exceedsEuros: 100 });
  assert.deepEqual([...priceRises(byYear.get(2025), mods.get(2025), () => 'all')], [['all', { withMod: 3, exceeds: 2, exceedsEuros: 600 }]]);
});

test('tutelas: a person is never named among the suppliers; buyers map to their ministry', () => {
  const t = out(), ms = t.ministries.find(m => m.name === MS);
  assert.deepEqual(ms.suppliers.map(s => s.nif), [COMPANY_A]);
  assert.equal(t.ministries[t.buyers[BODY_6]].name, MS);
  assert.equal(t.governments.find(g => g.region === 'republica').euros, 30000);
});
