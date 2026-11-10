import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY_6, BODY_98, COMPANY_A, COMPANY_B, COMPANY_C, PERSON_2, contract } from './fixtures.mjs';
import { compactRow } from '../lib/base.mjs';
import { CategoryCollector, distributionOf } from '../lib/categorias.mjs';

const names = { divisions: { 79: 'Serviços comerciais', 45: 'Obras' } };
const feed = (cs, opts = { years: [2024, 2025], year: 2025 }) => {
  const col = new CategoryCollector(opts);
  for (const c of cs) col.add(c, compactRow(c, Number(c.Ano)));
  return col.finish({ nameFor: nif => (nif === COMPANY_A ? 'Alfa (nome comum)' : null), hasPage: nif => nif === COMPANY_A, cpvNames: names });
};

// 30 contracts in division 79 in 2025 (enough for the rates), 2 in 2024; one in 45.
const market = () => [
  ...Array.from({ length: 30 }, (_, i) => contract({
    idcontrato: `a${i}`, precoContratual: 1000,
    adjudicatarios: i < 20 ? `${COMPANY_A} - Alfa, Lda` : i < 25 ? `${COMPANY_B} - Beta, SA,${PERSON_2} - Pessoa Exemplo` : `${COMPANY_C} - Gama, Lda`,
    adjudicante: i < 3 ? `${BODY_98} - Associação Exemplo` : `${BODY_6} - Município de Exemplo`,
    tipoprocedimento: i < 12 ? 'Ajuste Direto Regime Geral' : 'Concurso público'
  })),
  contract({ idcontrato: 'w1', precoContratual: 19500, tipoprocedimento: 'Ajuste Direto Regime Geral', adjudicatarios: `${PERSON_2} - Pessoa Exemplo` }),
  contract({ idcontrato: 'w2', precoContratual: 20000, tipoprocedimento: 'Ajuste Direto Regime Geral', adjudicatarios: `${COMPANY_C} - Gama, Lda` }),
  contract({ idcontrato: 'old1', Ano: 2024, precoContratual: 500 }),
  contract({ idcontrato: 'old2', Ano: 2024, precoContratual: 500 }),
  contract({ idcontrato: 'obra', precoContratual: 90000, cpv: '45000000-7 - Obras' })
];

test('categorias: totals per year and per division, the "*" row holds every contract', () => {
  const out = feed(market());
  const d79 = out.divisions.find(d => d.division === '79');
  assert.deepEqual(d79.years.map(y => [y.year, y.contracts, y.euros]), [[2024, 2, 1000], [2025, 32, 69500]]);
  assert.equal(d79.years[1].direct, 14); // 12 + the two at the wall
  assert.equal(out.total.find(t => t.year === 2025).contracts, 33);
  assert.deepEqual(out.divisions.map(d => d.division), ['45', '79']); // by code, never by a figure
  assert.equal(d79.name, 'Serviços comerciais');
});

test('categorias: a person is never named, their euros stay in the totals; holders split the price equally (R5)', () => {
  const d79 = feed(market()).divisions.find(d => d.division === '79');
  assert.ok(!d79.topSuppliers.some(s => s.nif === PERSON_2));
  assert.equal(d79.suppliers, 4); // A, B, C and the person: all counted
  const b = d79.topSuppliers.find(s => s.nif === COMPANY_B);
  assert.equal(b.euros, 2500); // 5 contracts × 1 000 € ÷ 2 holders
  assert.deepEqual(d79.topSuppliers.map(s => s.nif), [COMPANY_C, COMPANY_A, COMPANY_B]); // by amount: 25 000, 20 000, 2 500
  const a = d79.topSuppliers[1];
  assert.equal(a.name, 'Alfa (nome comum)'); // the entity pages' spelling (R3)
  assert.equal(a.linked, true);
  assert.equal(d79.topBuyers[0].nif, BODY_6);
});

test('categorias: concentration, repeat pairs and the wall at 20 000 €', () => {
  const d79 = feed(market()).divisions.find(d => d.division === '79');
  // Top 3 named: C 5 000 + 20 000 = 25 000, A 20 000, B 2 500 → 47 500 of 69 500.
  assert.equal(d79.topShare, Math.round(10000 * 47500 / 69500) / 100);
  // Pairs with ≥ 3 contracts: (BODY_6, A) 17, (BODY_98, A) 3, (BODY_6, B) 5, (BODY_6, person) 5 + 1, (BODY_6, C) 5 + 1 → all but nothing.
  assert.equal(d79.pairsShare, 100);
  assert.deepEqual(d79.wall, { below: 1, above: 1 });
  const d45 = feed(market()).divisions.find(d => d.division === '45');
  assert.equal(d45.topShare, null); // under N_CELL contracts: no rate
});

test('categorias: the biggest contracts name only companies and bodies (R4), by amount then id', () => {
  const d79 = feed(market()).divisions.find(d => d.division === '79');
  assert.ok(!d79.biggest.some(b => b.id === 'w1')); // a person holds it
  assert.ok(!d79.biggest.some(b => b.holders.some(h => h.nif === PERSON_2)));
  assert.equal(d79.biggest[0].id, 'w2');
  assert.deepEqual(d79.biggest.slice(1).map(b => b.id), ['a0', 'a1', 'a10', 'a11']); // ties on amount: id ascending
});

test('categorias: same input, same output whatever the order rows arrive in (R16)', () => {
  const rows = market();
  assert.equal(JSON.stringify(feed(rows)), JSON.stringify(feed([...rows].reverse())));
});

test('categorias: the medians across divisions skip those without enough contracts', () => {
  const out = feed(market());
  assert.deepEqual(out.distribution.topShare.n, 1);
  assert.equal(out.distribution.growth.n, 0); // 2024 has 2 contracts in 79: no growth rate
  assert.equal(distributionOf([], 2025).directShare.p50, null);
});

test('categorias: a NIF removed on request (R19) is never named, in the lists or in a listed contract', () => {
  const col = new CategoryCollector({ years: [2025], year: 2025, takedown: new Set([COMPANY_C]) });
  for (const c of market().filter(c => c.Ano !== 2024)) col.add(c, compactRow(c, 2025));
  const d79 = col.finish({ cpvNames: names }).divisions.find(d => d.division === '79');
  assert.ok(!d79.topSuppliers.some(s => s.nif === COMPANY_C));
  assert.ok(!d79.biggest.some(b => b.holders.some(h => h.nif === COMPANY_C)));
  assert.equal(d79.suppliers, 4); // still counted
});

test('categorias: the hub flow names the biggest buyers and their biggest sellers, and keeps the rest as whole totals', () => {
  const f = feed(market()).flow;
  assert.equal(f.year, 2025);
  assert.equal(f.euros, 159500); // every contract of 2025, the obra (no CPV 79) included
  assert.deepEqual(f.buyers.map(b => b.nif), [BODY_6, BODY_98]); // by amount
  const b = f.buyers[0];
  assert.ok(!b.sellers.some(s => s.nif === PERSON_2)); // a person is never named (R4)
  assert.equal(b.euros, b.sellers.reduce((t, s) => t + s.euros, 0) + b.others.euros); // a node is a whole total
  assert.equal(f.euros, f.buyers.reduce((t, x) => t + x.euros, 0) + f.others.euros);
});

test('totalsDisagree: equal totals pass; a year off by more than 1 euro, or another data day, is a problem', async () => {
  const { totalsDisagree } = await import('../lib/categorias.mjs');
  const cat = [{ year: 2024, euros: 100 }, { year: 2025, euros: 200.5 }];
  assert.deepEqual(totalsDisagree(cat, [{ year: 2025, total: 200 }, { year: 2024, total: 100 }], 'd', 'd'), []);
  assert.match(totalsDisagree(cat, [{ year: 2025, total: 210 }], 'd', 'd')[0], /categorias total ≠ accounting total for 2025/);
  assert.equal(totalsDisagree(cat, [], 'a', 'b').length, 1);
  assert.deepEqual(totalsDisagree(cat, [{ year: 2026, total: 5 }], 'd', 'd'), []);
});
