import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAD_NIF, BODY_6, BODY_98, COMPANY_A, COMPANY_B, COMPANY_C, PERSON_2, contract, nifFrom
} from './fixtures.mjs';
import { compactRow, isoDay, dayIso, lastModifications, parseDay } from '../lib/base.mjs';
import { b1, b2, b3, b4, b6, b7, b8, b9, b10 } from '../lib/barometro.mjs';
import { EntityCollector, personShaped } from '../lib/entities.mjs';
import { AgendaCollector, slugOf } from '../lib/agenda.mjs';
import { buildProfiles, buyerTypes, sioeUnits } from '../lib/perfis.mjs';
import { buildMunicipios } from '../lib/municipios.mjs';
import { csvRows, municipiosOf, parseSioe, SIOE_KEEP } from '../lib/sioe.mjs';

const names = { divisions: { 79: 'Serviços comerciais', 45: 'Obras' }, codes: { 79970000: 'Serviços de publicação' } };
const row = (over, year = 2025) => compactRow(contract(over), year);
const byYear = (...entries) => new Map(entries);

test('B1: the band edges are exact (cents, no float)', () => {
  const rows = [19000, 19999.99, 20000, 20999.99, 21000, 18999.99].map((v, i) => row({ idcontrato: String(i), precoContratual: v, tipoprocedimento: 'Ajuste Direto Regime Geral' }));
  const f = b1(byYear([2025, rows]), [2025]);
  const v = f.values.find(x => x.family === 'direct' && x.level === 20000);
  assert.deepEqual([v.below, v.above], [2, 2]); // [19 000, 20 000) and [20 000, 21 000)
  assert.equal(f.headline.stable, false); // 2 below vs 2 above: no "same pattern every year" sentence
  assert.ok(f.rule.includes('95%') && f.src[0].source === 'base-2025');
});

test('B2: framework contracts are out of numerator and denominator', () => {
  const rows = [
    row({ idcontrato: '1', tipoprocedimento: 'Ajuste Direto Regime Geral', tipoContrato: 'Aquisição de bens móveis', precoContratual: 100 }),
    row({ idcontrato: '2', tipoprocedimento: 'Concurso público', tipoContrato: 'Aquisição de bens móveis', precoContratual: 300 }),
    row({ idcontrato: '3', tipoprocedimento: 'Ajuste Direto Regime Geral', tipoContrato: 'Aquisição de bens móveis', precoContratual: 999, numAcordoQuadro: '7' }),
    row({ idcontrato: '4', tipoprocedimento: 'Consulta Prévia', tipoContrato: 'Aquisição de bens móveis,Aquisição de serviços', precoContratual: 50 })
  ];
  const g = b2(byYear([2025, rows]), [2025]).values;
  const goods = g.find(x => x.category === 'goods'), services = g.find(x => x.category === 'services');
  assert.deepEqual([goods.n, goods.direct, goods.euros, goods.directEuros], [3, 1, 450, 100]);
  assert.deepEqual([services.n, services.direct], [1, 0]); // a two-part contract counts in both categories
});

test('B3: small and giant contracts', () => {
  const rows = [100, 4999.99, 5000, 1_000_000, 2_000_000].map((v, i) => row({ idcontrato: String(i), precoContratual: v }));
  const v = b3(byYear([2025, rows]), [2025]).values[0];
  assert.deepEqual([v.contracts, v.small, v.giant], [5, 2, 2]);
  assert.equal(v.giantEuros, 3_000_000);
});

test('B4: a month is shown only when 1.5× an average month in at least 3 of the 4 years', () => {
  const mk = (year, sep, rest) => [
    ...Array.from({ length: sep }, (_, i) => row({ idcontrato: `${year}s${i}`, dataCelebracaoContrato: `10/09/${year}`, cpv: '79970000-4 - x' }, year)),
    // the rest spread over the other eleven months (about 8% each, under 1.5× an average month)
    ...Array.from({ length: rest }, (_, i) => row({ idcontrato: `${year}r${i}`, dataCelebracaoContrato: `10/${String([1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12][i % 11]).padStart(2, '0')}/${year}`, cpv: '79970000-4 - x' }, year))
  ];
  // 1 000 contracts a year, 130 in September (13%) in 2022, 2023, 2025; 80 in 2024
  const f = b4(byYear([2022, mk(2022, 130, 870)], [2023, mk(2023, 130, 870)], [2024, mk(2024, 80, 920)], [2025, mk(2025, 130, 870)]), names);
  assert.deepEqual(f.rows.map(r => [r.division, r.month]), [['79', 9]]);
  const none = b4(byYear([2022, mk(2022, 130, 870)], [2023, mk(2023, 80, 920)], [2024, mk(2024, 80, 920)], [2025, mk(2025, 130, 870)]), names);
  assert.equal(none.rows.length, 0);
});

test('B6: matured leads, successor window, same supplier', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const base = { adjudicante: buyer, tipoContrato: 'Aquisição de serviços', cpv: '79970000-4 - x', precoContratual: 30000 };
  const lead = row({ ...base, idcontrato: 'L', idprocedimento: 'P1', dataCelebracaoContrato: '01/01/2023', prazoExecucao: 365 }, 2023); // ends 2024-01-01
  const renewed = row({ ...base, idcontrato: 'R', idprocedimento: 'P2', dataCelebracaoContrato: '15/01/2024', prazoExecucao: 100 }, 2024); // same supplier, after the end
  const early = row({ ...base, idcontrato: 'E', idprocedimento: 'P3', dataCelebracaoContrato: '01/06/2023', prazoExecucao: null }, 2023);   // before the end: not a successor
  const f = b6(byYear([2023, [lead, early]], [2024, [renewed]]), names, isoDay('2026-10-18'));
  // Leads: L (ends 2024-01-01) and R (ends 2024-04-24); E has no prazo, so no end. E, signed before L's end, is not L's successor; R is.
  assert.deepEqual(f.total, { leads: 2, withSuccessor: 1, sameSupplier: 1, firstOpenless: 0 });
  assert.deepEqual(f.divisions, []); // a category with under 30 leads is not shown
  assert.ok(f.rule.includes('«Aquisição de serviços»'));
});

test('B7: one distinct bidder per procedure (union of NIFs), lots do not inflate', () => {
  const lot = (id, bidders, euros) => row({ idcontrato: id, idprocedimento: 'P9', concorrentes: bidders, precoContratual: euros, cpv: '45000000-7 - Obras' });
  const rows = [lot('a', `${COMPANY_A}-A`, 100), lot('b', `${COMPANY_A}-A`, 200), lot('c', `${COMPANY_A}-A`, 50),
    row({ idcontrato: 'x', idprocedimento: 'P8', concorrentes: `${COMPANY_A}-A,${COMPANY_B}-B`, cpv: '79970000-4 - x' }),
    row({ idcontrato: 'y', idprocedimento: 'P7', concorrentes: '-Sem NIF', cpv: '79970000-4 - x' })];
  const v = b7(byYear([2025, rows]), names, [2025]).values;
  const all = v.find(x => x.division === '*');
  assert.deepEqual([all.procedures, all.single], [2, 1]); // P9 (1 bidder, three lots count once) and P8; P7 has no NIF
  assert.deepEqual(v.find(x => x.division === '45'), { year: 2025, division: '45', name: 'Obras', procedures: 1, single: 1 });
});

test('B8/B9: spreads by nearest rank, shares', () => {
  const rows = Array.from({ length: 40 }, (_, i) => row({
    idcontrato: String(i), dataDecisaoAdjudicacao: '01/03/2025', dataCelebracaoContrato: `${String(1 + (i % 10)).padStart(2, '0')}/03/2025`, dataPublicacao: '20/03/2025',
    numAcordoQuadro: i < 10 ? '5' : null, ProcedimentoCentralizado: i < 4 ? 'Sim' : 'Não', ContratEcologico: 'Não'
  }));
  const t8 = b8(byYear([2025, rows], [2026, []]), names).values.find(x => x.division === '*');
  assert.equal(t8.decide.n, 40); assert.equal(t8.decide.median, 4); // sign − decided: 0..9 repeated four times, median (rank 20) = 4
  const t9 = b9(byYear([2025, rows], [2026, []]), names).values.find(x => x.division === '*');
  assert.deepEqual([t9.n, t9.framework, t9.centralised, t9.eco], [40, 10, 4, 0]);
});

test('B10: the last modification and the +50% edge are compared in cents', () => {
  const orig = new Map([['A', 10.01], ['B', 100], ['C', 100], ['Z', 0]]);
  const mods = new Map([[2025, [
    { id: 'A', ground: 'g1', price: 15.015, date: 5, published: 5 },   // 1.5 × 10.01 = 15.015 → in cents 1502 > 1501.5: above
    { id: 'B', ground: 'g1', price: 150, date: 5, published: 5 },      // exactly +50%
    { id: 'B', ground: 'g2', price: 120, date: 4, published: 9 },      // earlier modification: not the last
    { id: 'C', ground: 'g2', price: 90, date: 5, published: 5 },       // below the original
    { id: 'Z', ground: 'g2', price: 10, date: 5, published: 5 }        // no positive original price: not counted
  ]]]);
  const f = b10(mods, new Map([[2025, orig]]), [2025]);
  const v = f.values[0];
  assert.deepEqual([v.rows, v.withMod, v.exceeds, v.above50, v.exactly50, v.atLeast50], [5, 3, 2, 1, 1, 2]);
  assert.deepEqual(f.grounds[0].grounds, [{ text: 'g2', rows: 3 }, { text: 'g1', rows: 2 }]);
});

/* ---------------- entities ---------------- */
const asOfDay = isoDay('2026-10-18');
function collect(contracts, takedown = new Set()) {
  const ec = new EntityCollector({ takedown, cpvNames: names, years: [2025, 2026], asOfDay });
  for (const [c, year] of contracts) ec.add(c, compactRow(c, year));
  return ec;
}
const keys = { 2025: 'base-2025:aaa', 2026: 'base-2026:bbb' };

test('entities: pages, price split, closing lines add up, person range never named', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const cs = [
    [contract({ idcontrato: '1', adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda,${COMPANY_B} - Beta, Lda,${COMPANY_C} - Gama, Lda`, precoContratual: 3000 }), 2025],
    [contract({ idcontrato: '2', adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 1000 }), 2025],
    [contract({ idcontrato: '3', adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 500 }), 2026],
    [contract({ idcontrato: '4', adjudicante: buyer, adjudicatarios: `${PERSON_2} - Pessoa Inventada`, precoContratual: 700 }), 2025],
    [contract({ idcontrato: '5', adjudicante: buyer, adjudicatarios: `- Pessoa Sem Nif`, precoContratual: 200 }), 2025],
    [contract({ idcontrato: '6', adjudicante: `${BAD_NIF} - Comprador Inventado`, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 100 }), 2026],
    [contract({ idcontrato: '7', adjudicante: buyer, adjudicatarios: `${COMPANY_B} - Beta, Lda`, precoContratual: 50, tipoprocedimento: 'Ajuste Direto Regime Geral' }), 2026]
  ];
  const { pages, closing } = collect(cs).finish(keys);
  assert.deepEqual([...pages.keys()].sort(), [BODY_6, COMPANY_A].sort()); // B and C have 2 and 1 contracts: no page
  const a = pages.get(COMPANY_A);
  assert.equal(a.supplier.perYear.find(p => p.year === 2025).euros, 2000); // 3000/3 + 1000
  assert.equal(a.supplier.perYear.find(p => p.year === 2025).src.rule.includes('um idcontrato repetido conta uma vez'), true);
  assert.equal(a.supplier.counterparts[0].nif, BODY_6);
  assert.equal(a.supplier.closing.nonPageRange.contracts, 1); // the buyer with a failing check digit is never named
  const m = pages.get(BODY_6).buyer;
  assert.equal(m.closing.noNifSupplier.contracts, 1);
  assert.equal(m.closing.nonPageRange.contracts, 1);       // the person-range supplier
  assert.deepEqual([m.closing.belowMinimum.entities, m.closing.more.entities], [0, 0]); // B (2 contracts) and C (1) are named in the list, unlinked
  assert.deepEqual(m.counterparts.filter(c => !c.linked).map(c => c.nif).sort(), [COMPANY_B, COMPANY_C].sort());
  assert.ok(m.counterparts.every(c => c.nif !== PERSON_2));
  assert.deepEqual(m.biggest.map(b => b.id), ['1', '2', '3', '7']); // no contract with a no-NIF or person supplier, sorted by value
  assert.equal(m.biggest[0].coSuppliers, 2);
  assert.equal(m.directAward.contracts, 1); assert.equal(m.directAward.ofContracts, 6);
  assert.equal(closing[0].year, 2025);
});

test('entities: one contract of 1 M€ or more earns a page; just under it does not', () => {
  const buyer = `${BODY_6} - Infraestruturas de Exemplo`;
  const cs = [
    [contract({ idcontrato: '1', adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Concessionária, SA`, precoContratual: 1_000_000 }), 2025],
    [contract({ idcontrato: '2', adjudicante: buyer, adjudicatarios: `${COMPANY_B} - Beta, Lda`, precoContratual: 999_999 }), 2025]
  ];
  const { pages } = collect(cs).finish(keys);
  assert.ok(pages.has(COMPANY_A));
  assert.ok(!pages.has(COMPANY_B));
  assert.deepEqual(pages.get(BODY_6).buyer.counterparts.map(c => [c.nif, c.linked]), [[COMPANY_A, true], [COMPANY_B, false]]);
});

test('entities v1.1: grounds of direct awards by exact text, framework call-offs out; supplier direct-award share', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const ad = 'Ajuste Direto Regime Geral';
  const cs = [
    [contract({ idcontrato: '1', adjudicante: buyer, tipoprocedimento: ad, fundamentacao: 'Artigo 20.º, n.º 1, alínea d) do CCP', precoContratual: 100 }), 2025],
    [contract({ idcontrato: '2', adjudicante: buyer, tipoprocedimento: ad, fundamentacao: 'Artigo 20.º, n.º 1, alínea d) do CCP', precoContratual: 200 }), 2025],
    [contract({ idcontrato: '3', adjudicante: buyer, tipoprocedimento: ad, fundamentacao: 'artigo 20.º, n.º 1, alínea d) do CCP', precoContratual: 50 }), 2026], // other spelling: its own row
    [contract({ idcontrato: '4', adjudicante: buyer, tipoprocedimento: ad, fundamentacao: null, precoContratual: 10 }), 2026],
    [contract({ idcontrato: '5', adjudicante: buyer, tipoprocedimento: ad, fundamentacao: 'Artigo 259.º', numAcordoQuadro: 'AQ-1', precoContratual: 999 }), 2026], // call-off: out
    [contract({ idcontrato: '6', adjudicante: buyer, precoContratual: 400 }), 2025]
  ];
  const { pages } = collect(cs).finish(keys);
  const g = pages.get(BODY_6).buyer.noTenderGrounds;
  assert.deepEqual(g.rows.map(r => [r.text, r.contracts, r.euros]), [
    ['Artigo 20.º, n.º 1, alínea d) do CCP', 2, 300], ['artigo 20.º, n.º 1, alínea d) do CCP', 1, 50], ['Sem fundamento indicado', 1, 10]
  ]);
  assert.equal(g.others.contracts, 0);
  const s = pages.get(COMPANY_A).supplier.directAward;
  assert.deepEqual([s.contracts, s.ofContracts, s.euros, s.ofEuros], [4, 5, 360, 760]); // contract 5 (framework) out of both
  assert.ok(s.src.rule.includes('adjudicatarios'));
});

test('entities v1.2: a listed contract carries its modifications by the B10 rule; the page cites the modifications file', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const cs = [1, 2, 3].map(i => [contract({ idcontrato: String(i), adjudicante: buyer, precoContratual: 1000 * i }), 2025]);
  const byId = lastModifications([
    { id: '2', ground: 'Trabalhos Complementares (art. 370.º do CCP)', price: 2500, date: isoDay('2025-06-01'), published: isoDay('2025-06-05') },
    { id: '2', ground: 'Outro', price: 2100, date: isoDay('2025-05-01'), published: isoDay('2025-07-01') }
  ]);
  const { pages } = collect(cs).finish(keys, { byId, keys: { 2025: 'base-mod-2025:ccc', 2026: 'base-mod-2026:ddd' } });
  const rows = pages.get(BODY_6).buyer.biggest;
  const m = rows.find(r => r.id === '2').modifications;
  assert.deepEqual([m.count, m.initial, m.price, m.date, m.ground], [2, 2000, 2500, '2025-06-01', 'Trabalhos Complementares (art. 370.º do CCP)']);
  assert.equal(m.src.source, 'base-mod-2025');
  assert.ok(rows.filter(r => r.id !== '2').every(r => !r.modifications));
  assert.ok(pages.get(BODY_6).sources.includes('base-mod-2025:ccc'));
});

test('entities: framework name and tender documents on a row; price-only share of competitive euros; resolved and annulled contracts', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const cs = [
    [contract({ idcontrato: '1', adjudicante: buyer, precoContratual: 4000, TipoCriterioAdjudicacao: 'Monofator', linkPecasProc: 'https://www.acingov.pt/x?id=1', tipoFimContrato: 'Resolução do Contrato' }), 2025],
    [contract({ idcontrato: '2', adjudicante: buyer, precoContratual: 1000, TipoCriterioAdjudicacao: 'Melhor relação qualidade – preço', linkPecasProc: 'javascript:alert(1)' }), 2025],
    [contract({ idcontrato: '3', adjudicante: buyer, precoContratual: 500, TipoCriterioAdjudicacao: null, tipoFimContrato: 'Revogação do Contrato' }), 2026],          // no criterion: out of the share
    [contract({ idcontrato: '4', adjudicante: buyer, precoContratual: 300, tipoprocedimento: 'Ajuste Direto Regime Geral', TipoCriterioAdjudicacao: 'Monofator' }), 2026], // direct award: out
    [contract({ idcontrato: '5', adjudicante: buyer, precoContratual: 200, TipoCriterioAdjudicacao: 'Monofator', numAcordoQuadro: 'AQ-9', DescrAcordoQuadro: 'AQ de &amp; papel',
      tipoprocedimento: 'Ao abrigo de acordo-quadro (art.º 258.º)', tipoFimContrato: 'O cumprimento, a impossibilidade definitiva e todas as restantes causas de extinção das obrigações reconhecidas pelo direito civil' }), 2026], // framework: out
    [contract({ idcontrato: '6', adjudicante: buyer, adjudicatarios: `${PERSON_2} - Pessoa Inventada`, precoContratual: 50, tipoFimContrato: 'Anulado ou Declarado Nulo' }), 2026] // counted, never listed
  ];
  const { pages } = collect(cs).finish(keys);
  const b = pages.get(BODY_6).buyer;
  assert.deepEqual([b.priceOnly.contracts, b.priceOnly.ofContracts, b.priceOnly.euros, b.priceOnly.ofEuros], [1, 2, 4000, 5000]); // 1 and 2 only
  const rows = Object.fromEntries(b.biggest.map(r => [r.id, r]));
  assert.equal(rows['1'].documents, 'https://www.acingov.pt/x?id=1');
  assert.equal(rows['2'].documents, undefined);                  // not an http(s) address: never linked
  assert.deepEqual([rows['5'].framework, rows['5'].frameworkName], ['AQ-9', 'AQ de & papel']);
  assert.equal(rows['1'].ended, 'Resolução do Contrato');
  assert.equal(rows['5'].ended, undefined);                      // the ordinary end is not a termination
  const t = b.terminated;
  assert.deepEqual(t.terms.map(x => [x.term, x.contracts]), [['Resolução do Contrato', 1], ['Revogação do Contrato', 1], ['Anulado ou Declarado Nulo', 1]]); // ties: more euros first
  assert.equal(t.contracts, 3);
  assert.deepEqual(t.rows.map(r => r.id), ['1', '3']);           // the contract with a person is counted, not listed
  assert.ok(t.src.rule.includes('tipoFimContrato'));
  assert.equal(pages.get(COMPANY_A).supplier.terminated.contracts, 2);
  assert.equal(pages.get(COMPANY_A).supplier.priceOnly, undefined); // a seller does not choose how it is chosen
});

test('entities: R19 takedown removes the page, the counterpart rows, the top-10 name and the index entry', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const cs = [1, 2, 3].map(i => [contract({ idcontrato: String(i), adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 1000 * i }), 2025]);
  const open = collect(cs).finish(keys).pages;
  const gone = collect(cs, new Set([COMPANY_A])).finish(keys).pages;
  assert.ok(open.has(COMPANY_A) && !gone.has(COMPANY_A));                                              // page and index entry
  const m = gone.get(BODY_6).buyer;
  assert.ok(m.counterparts.every(c => c.nif !== COMPANY_A));                                          // counterpart list
  assert.equal(m.closing.removed.contracts, 3); assert.equal(m.closing.removed.euros, 6000);          // the list still adds up
  assert.ok(m.biggest.every(b => b.counterpart.removed && b.counterpart.nif === null && b.object === null)); // top-10: no name, no object
  assert.ok(!JSON.stringify([...gone.values()]).includes(COMPANY_A));                                  // nowhere in the JSON
});

test('entities: person-shaped designations (stop check 4)', () => {
  assert.ok(personShaped('José Cotta'));
  assert.ok(!personShaped('Almeida Ferrão, Lda'));
  assert.ok(!personShaped('Município de Exemplo'));
  assert.ok(!personShaped('ALFA EXEMPLO'));
});

/* ---------------- agenda ---------------- */
test('agenda: eligibility, renewal, bare codes, shards by district', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const ag = new AgendaCollector({ asOfDay });
  const ok = { adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 8000, prazoExecucao: 365, dataCelebracaoContrato: '15/12/2026' };
  const all = [];
  const add = (over, year = 2026) => { const c = contract({ ...ok, ...over }); const r = compactRow(c, year); all.push(r); ag.add(c, r); };
  // planned end = 2026-12-15 + 365 days = 2027-12-15: outside +400 days of 2026-10-18 (2027-11-22)? use a shorter prazo instead
  add({ idcontrato: 'open', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026', localExecucao: 'Portugal, Faro, Lagos' }); // ends 2027-01-09
  add({ idcontrato: 'ren', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026', idprocedimento: 'P2', localExecucao: 'Portugal, Faro, Lagos' });
  add({ idcontrato: 'next', prazoExecucao: 0, dataCelebracaoContrato: '10/10/2026', idprocedimento: 'P3' });       // no end: not listed, but a successor of the others
  add({ idcontrato: 'nonif', adjudicatarios: '- Pessoa Sem Nif', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026' });
  add({ idcontrato: 'person', adjudicatarios: `${PERSON_2} - Pessoa`, prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026' });
  add({ idcontrato: 'small', precoContratual: 100, prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026' });
  add({ idcontrato: 'goods', tipoContrato: 'Aquisição de bens móveis', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026' });
  add({ idcontrato: 'bare', cpv: '79000000-4 - x', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026', localExecucao: 'Portugal, Faro, Lagos,Portugal, Lisboa, Lisboa' });
  add({ idcontrato: 'toosoon', prazoExecucao: 10, dataCelebracaoContrato: '01/10/2026' });                           // ends in 2026-10-11: before today + 30
  add({ idcontrato: 'nowhere', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026', localExecucao: null });
  const out = ag.finish({ rowsByYear: byYear([2026, all]), nameFor: () => null, hasPage: n => n === BODY_6, cpvNames: names });
  const faro = out.files.find(f => f.slug === 'faro'), noPlace = out.files.find(f => f.slug === 'sem-local'), lisboa = out.files.find(f => f.slug === 'lisboa');
  assert.deepEqual(out.files.map(f => f.slug), ['faro', 'lisboa', 'sem-local']);
  const ids = f => f.rows.map(r => r[0]).sort();
  assert.deepEqual(ids(faro), ['bare', 'open', 'ren']);
  assert.deepEqual(ids(lisboa), ['bare']);       // several concelhos: in each district's shard
  assert.deepEqual(ids(noPlace), ['nowhere']);
  assert.ok(!ids(noPlace).some(i => ['nonif', 'person', 'small', 'goods', 'toosoon', 'next'].includes(i))); // not eligible
  const open = faro.rows.find(r => r[0] === 'open');
  assert.equal(open[10], '2026-10-10');          // renewedBy: 'next', signed ≥1 day later, other procedure
  assert.equal(open[4], '2027-01-09');
  assert.equal(faro.rows.find(r => r[0] === 'bare')[10], null); // a bare division code is never matched
  assert.equal(faro.names[BODY_6][1], 1); assert.equal(faro.names[COMPANY_A][1], 0);
  assert.equal(slugOf('Região Autónoma dos Açores'), 'regiao-autonoma-dos-acores');
  assert.deepEqual(out.index.rowFields.slice(0, 4), ['id', 'buyer', 'holders', 'euros']);
  // Outlook: only the not-renewed ('bare'; 'nowhere' was renewed by 'next'), once nationally and once in each of its districts.
  const o = out.index.outlook;
  assert.deepEqual([o.from, o.to], ['2026-11-17', '2027-10-18']);
  assert.deepEqual(o.total, { contracts: 1, euros: 8000 });
  assert.deepEqual(o.divisions.map(d => [d.code, d.contracts, d.districts]), [['79', 1, [['faro', 1, 8000], ['lisboa', 1, 8000]]]]);
  assert.deepEqual(o.districts.map(d => [d.slug, d.divisions]), [['faro', [['79', 1, 8000]]], ['lisboa', [['79', 1, 8000]]]]);
  assert.deepEqual(o.biggest.map(b => [b.id, b.districts, b.buyer[2]]), [['bare', ['faro', 'lisboa'], 1]]);
  assert.deepEqual(o.buyers, [[BODY_6, 'Município de Exemplo', 1, 1, 8000]]); // [nif, name, has page, contracts, euros]
  assert.deepEqual(o.holders.map(h => [h[0], h[2], h[3], h[4]]), [[COMPANY_A, 0, 1, 8000]]);
  // byEntity: the buyer with a page sees its open contract as buyer (the holder has no page here).
  const ent = out.byEntity.get(BODY_6);
  assert.deepEqual([ent.buyer.contracts, ent.buyer.euros, ent.buyer.rows[0].id, ent.buyer.rows[0].other[0]], [1, 8000, 'bare', COMPANY_A]);
  assert.equal(out.byEntity.has(COMPANY_A), false);
  // R19: a NIF removed on request has no contract in the Agenda, as buyer or as holder.
  const gone = new AgendaCollector({ asOfDay, takedown: new Set([COMPANY_A]) });
  const gc = contract({ ...ok, idcontrato: 'gone', prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026' });
  gone.add(gc, compactRow(gc, 2026));
  assert.equal(gone.rows.length, 0);
});

test('perfis: buyer type by subsector code, award history, holder volume split equally, takedown removed', () => {
  const ent = (nipc, subsector, ministry = '') => ({ nipc, subsector, ministry });
  const typeOf = buyerTypes([
    ent(BODY_6, 'S131322 - Administração Local / Municipios'),
    ent(nifFrom('50500001'), 'S13112 - Administração Central / Serviços e Fundos Autónomos da AC', 'Ministério da Saúde'),
    ent(nifFrom('50500002'), 'S131323 - Administração Local / Freguesias', 'Ministério da Saúde'),   // a freguesia stays a freguesia
    ent(nifFrom('50500003'), 'S11001AC - Administração Central / Sociedades Não Financeiras do Sector Público (Detentor: AC)'),
    ent(nifFrom('50500004'), 'S99999 - desconhecido'),
    ent(BODY_6, 'S13111 - Administração Central / Estado')                                              // first spelling wins
  ]);
  assert.equal(typeOf.get(BODY_6), 'mun');
  assert.equal(typeOf.get(nifFrom('50500001')), 'saude');
  assert.equal(typeOf.get(nifFrom('50500002')), 'fre');
  assert.equal(typeOf.get(nifFrom('50500003')), 'emp');
  assert.equal(typeOf.has(nifFrom('50500004')), false);
  const units = sioeUnits([{ nipc: BODY_6, ministry: 'Ministério da Saúde', type: 'Instituto Público' }, { nipc: BODY_6, ministry: 'Outro', type: 'Outro' }, { nipc: 'x', ministry: 'M', type: 'T' }, { nipc: nifFrom('50500009'), ministry: '', type: '' }]);
  assert.deepEqual(units.get(BODY_6), { ministry: 'Ministério da Saúde', unit: 'Instituto Público' }); // first spelling wins
  assert.equal(units.size, 1);                                                                         // a bad NIPC and an empty row are left out
  const buyer = `${BODY_6} - Município de Exemplo`;
  const mk = (id, over) => row({ idcontrato: id, adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 1000, ...over }, 2026);
  const rows = [
    mk('a', { tipoprocedimento: 'Ajuste Direto Regime Geral' }), mk('b', { tipoprocedimento: 'Ajuste Direto Regime Geral' }),
    mk('c', { tipoprocedimento: 'Concurso público' }),
    mk('d', { tipoprocedimento: 'Consulta Prévia', adjudicatarios: `${COMPANY_A} - Alfa, Lda,${COMPANY_B} - Beta, Lda` })
  ];
  const p = buildProfiles({ nifs: new Set([BODY_6, COMPANY_A, COMPANY_B]), typeOf, rowsByYear: byYear([2026, rows]), years: [2026] });
  assert.deepEqual(p.buyers[BODY_6], [0, 4, 1, 1, 2, 0]);       // type index (mun), total, tender, invitation, direct, other
  assert.deepEqual(p.holders[COMPANY_A], [4, 3500]);              // 1000 + 1000 + 1000 + 500 (joint contract split equally)
  assert.deepEqual(p.holders[COMPANY_B], [1, 500]);
  const outside = buildProfiles({ nifs: new Set([BODY_6]), typeOf: new Map(), rowsByYear: byYear([2026, rows]), years: [2026] });
  assert.equal(outside.buyers[BODY_6][0], 5);                     // not in SIOE: 'out'
  const off = buildProfiles({ nifs: new Set([BODY_6]), typeOf: new Map(), withTypes: false, rowsByYear: byYear([2026, rows]), years: [2026] });
  assert.equal(off.buyers[BODY_6][0], -1);                        // SIOE off: no type at all
  const none = buildProfiles({ nifs: new Set([BODY_6, COMPANY_A]), typeOf, rowsByYear: byYear([2026, rows]), years: [2026], takedown: new Set([COMPANY_A, BODY_6]) });
  assert.deepEqual([none.buyers[BODY_6], none.holders[COMPANY_A]], [undefined, undefined]);
});

/* ---------------- municípios and SIOE ---------------- */
test('SIOE: only twelve named columns are read; the municipalities come from the subsector code', () => {
  const header = [' Código SIOE', 'Classe', 'Situação atual', 'Designação', 'Sigla', 'NIPC', 'Ministério/Secretaria Regional', 'Subsetor Contas Nacionais', 'Âmbito', 'Âmbito Territorial', 'Tipo de Entidade', 'Tipo de Dependência', 'Membro de Órgão 1', 'Morada'];
  const ok = nifFrom('50500001');
  const lines = [header.join(';'),
    `1;C;Ativa;"Município ""Exemplo""; Norte";ME;${ok};X;S131322 - Administração Local / Municipios;a;b;c;d;PESSOA INVENTADA;"Rua\nInventada"`,
    `2;C;Ativa;Freguesia Exemplo;FE;${nifFrom('50500002')};X;S131323 - Freguesias;a;b;c;d;OUTRA PESSOA;Rua`].join('\r\n');
  assert.deepEqual([...csvRows('a;"b;c";d\n"x""y";2')], [['a', 'b;c', 'd'], ['x"y', '2']]);
  assert.throws(() => parseSioe(lines), /expected 6309/); // a two-row export is refused (row count out of ±5%)
  const rows = lines.split('\r\n').slice(1);
  const entities = [...csvRows([header.join(';'), ...rows].join('\r\n'))].slice(1).map(r => ({ nipc: r[5], name: r[3], subsector: r[7] }));
  assert.deepEqual(municipiosOf(entities), [{ nif: ok, name: 'Município "Exemplo"; Norte' }]);
  assert.deepEqual(Object.keys(SIOE_KEEP).length, 12);
  assert.ok(!Object.values(SIOE_KEEP).some(n => /Membro|Morada|Email|Telefone|Contacto/.test(n)));
});

test('municípios: beside p10/p50/p90, "few" under 100 contracts, no ordering by a metric', () => {
  const ms = ['50500001', '50500002', '50500003'].map((p, i) => ({ nif: nifFrom(p), name: `Município ${'CBA'[i]}` }));
  const mk = (nif, n, direct) => Array.from({ length: n }, (_, i) => compactRow(contract({
    idcontrato: `${nif}-${i}`, adjudicante: `${nif} - X`, precoContratual: i % 2 ? 1000 : 9000, tipoprocedimento: i < direct ? 'Ajuste Direto Regime Geral' : 'Concurso público', dataCelebracaoContrato: '01/03/2025', dataPublicacao: '05/03/2025'
  }), 2025));
  const rows = [...mk(ms[0].nif, 100, 50), ...mk(ms[1].nif, 10, 10), ...mk(ms[2].nif, 200, 20)];
  const out = buildMunicipios(ms, byYear([2025, rows], [2026, []]), names);
  assert.deepEqual(out.municipios.map(m => m.nif), ms.map(m => m.nif).sort()); // by NIF (a neutral, fixed order), never by a metric
  const [a, b, c] = ms.map(m => out.municipios.find(x => x.nif === m.nif));
  assert.deepEqual([a.few, b.few, c.few], [false, true, false]);
  assert.equal(a.directShare.value, 50); assert.equal(a.publishDays.value, 4);
  assert.equal(a.smallShare.p50, out.distribution.smallShare.p50);
  assert.ok(a.topCategories.length <= 5 && a.src.length >= 5);
});

test('same input, same output (R16): the figures do not depend on the order rows arrive in', () => {
  const rows = Array.from({ length: 50 }, (_, i) => row({ idcontrato: `c${i}`, precoContratual: 19000 + i * 40, tipoprocedimento: 'Ajuste Direto Regime Geral' }));
  const shuffled = [...rows].reverse();
  assert.equal(JSON.stringify(b1(byYear([2025, rows]), [2025])), JSON.stringify(b1(byYear([2025, shuffled]), [2025])));
  assert.equal(JSON.stringify(b3(byYear([2025, rows]), [2025])), JSON.stringify(b3(byYear([2025, shuffled]), [2025])));
  assert.ok(dayIso(parseDay('01/01/2025')) === '2025-01-01');
});

test('agenda painel: cells reconcile with the open contracts, national counts each once, deterministic, biggest first', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const build = () => {
    const ag = new AgendaCollector({ asOfDay });
    const all = [];
    const add = (over) => { const c = contract({ adjudicante: buyer, adjudicatarios: `${COMPANY_A} - Alfa, Lda`, precoContratual: 8000, ...over, prazoExecucao: 100, dataCelebracaoContrato: '01/10/2026' }); const r = compactRow(c, 2026); all.push(r); ag.add(c, r); };
    add({ idcontrato: 'a', precoContratual: 9000, localExecucao: 'Portugal, Faro, Lagos' });
    add({ idcontrato: 'b', precoContratual: 12000.55, localExecucao: 'Portugal, Faro, Lagos,Portugal, Lisboa, Lisboa' });
    add({ idcontrato: 'c', precoContratual: 7000, adjudicatarios: `${COMPANY_A} - Alfa, Lda,${COMPANY_B} - Beta, Lda`, localExecucao: null });
    add({ idcontrato: 'd', precoContratual: 20000, localExecucao: 'Portugal, Lisboa, Lisboa' });
    return ag.finish({ rowsByYear: new Map([[2026, all]]), nameFor: () => null, hasPage: () => false, cpvNames: names });
  };
  const out = build(), p = out.painel;

  const sum = rows => Math.round(rows.reduce((s, r) => s + r[r.length - 1] * 100, 0));
  assert.equal(sum(p.national), 4800055);                                           // each contract once
  assert.equal(sum(p.cells), 6000110);                                     // 'b' counts in Faro and in Lisboa
  assert.ok(p.cells.some(c => c[0] === -1));                                       // 'c' has no district
  assert.equal(p.national.reduce((s, r) => s + r[3], 0), 4);
  const months = out.index.outlook.months.map(m => [m.month, m.euros.reduce((s, x) => s + x, 0)]);
  const byMonth = new Map();
  for (const r of p.national) byMonth.set(p.months[r[2]], (byMonth.get(p.months[r[2]]) ?? 0) + r[4]);
  assert.deepEqual([...byMonth].map(([m, e]) => [m, Math.round(e * 100) / 100]), months.map(([m, e]) => [m, Math.round(e * 100) / 100]));
  assert.deepEqual(p.contracts.map(c => c[3]), [20000, 12000.55, 9000, 3500, 3500]); // by amount desc; a joint contract split equally
  assert.deepEqual(p.contracts.map(c => c[0]), ['d', 'b', 'a', 'c', 'c']);
  assert.deepEqual(p.districts.map(d => d.slug), ['faro', 'lisboa']);
  assert.equal(p.contracts.find(c => c[0] === 'c')[4], -1);
  assert.deepEqual(p.parties.map(x => x[0]), [...p.parties.map(x => x[0])].sort());
  assert.equal(JSON.stringify(build().painel), JSON.stringify(p));                 // R16: the same input, the same bytes
});
