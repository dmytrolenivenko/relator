// B11–B15 (docs/build-spec-dinheiro-addendum-b11-b14.md), on invented rows and invented CNE pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY_6, COMPANY_A, COMPANY_B, nifFrom, contract } from './fixtures.mjs';
import { compactRow, isoDay, parseDay } from '../lib/base.mjs';
import { b11, b12, b13, b14, b16 } from '../lib/barometro.mjs';
import { b15, fetchElections, parseAllBallots, parseElectionPage, parseLocalElections } from '../lib/elections.mjs';
import { N_CELL } from '../lib/constants.mjs';

const names = { divisions: {}, codes: {} };
const row = (over, year = 2025) => compactRow(contract({ Ano: year, ...over }), year);
const many = (n, over, year = 2025) => Array.from({ length: n }, (_, i) => row({ ...over, idcontrato: `${over.idcontrato ?? 'x'}-${i}`, idprocedimento: `${over.idprocedimento ?? 'p'}-${i}` }, year));

test('B11: published after the year, after the planned end, before signing; the part year is not scored', () => {
  const rows = [
    row({ idcontrato: '1', dataCelebracaoContrato: '15/12/2025', dataPublicacao: '02/01/2026', prazoExecucao: 365 }),            // after the year, not after the end
    row({ idcontrato: '2', dataCelebracaoContrato: '01/03/2025', dataPublicacao: '01/04/2025', prazoExecucao: 10 }),             // after the planned end
    row({ idcontrato: '3', dataCelebracaoContrato: '10/03/2025', dataPublicacao: '05/03/2025', prazoExecucao: 0 }),              // published before signed; no end
    row({ idcontrato: '4', dataCelebracaoContrato: '10/03/2025', dataPublicacao: '12/03/2025', prazoExecucao: 100, precoContratual: 250 }) // on time
  ];
  const [v25, v26] = b11(new Map([[2025, rows], [2026, [row({ idcontrato: '9', dataPublicacao: '02/01/2027' }, 2026)]]]), names, [2025, 2026], 2026).values;
  assert.equal(v25.contracts, 4);
  assert.equal(v25.afterYear.n, 1);
  assert.equal(v25.afterEnd.n, 1);
  assert.equal(v25.afterEnd.of, 3);          // the one without a positive term has no end
  assert.equal(v25.negative, 1);
  assert.equal(v25.lag.n, 3);                // the negative lag is counted apart, not in the median
  assert.equal(v26.partYear, true);
  assert.equal(v26.afterYear.n, 0);          // "after 31 December" is not defined for the year in progress
  assert.deepEqual(v26.divisions, []);
});

test('B11: a division needs N_CELL contracts with a publication date to be shown', () => {
  const rows = [...many(N_CELL, { dataPublicacao: '02/01/2026' }), ...many(N_CELL - 1, { cpv: '45000000-7 - Obras', dataPublicacao: '02/01/2026' })];
  const [v] = b11(new Map([[2025, rows]]), names, [2025], 2026).values;
  assert.deepEqual(v.divisions.map(d => [d.division, d.contracts, d.late]), [['79', N_CELL, N_CELL]]);
});

test('B12: days to the first modification, term longer / more than doubled; unmatched ids counted', () => {
  const rows = [
    row({ idcontrato: 'a', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 100 }),
    row({ idcontrato: 'b', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 100 }),
    row({ idcontrato: 'c', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 100 })
  ];
  const d = s => parseDay(s);
  const mods = new Map([[2025, [
    { id: 'a', date: d('11/03/2025'), term: 100, published: d('12/03/2025'), price: 1, ground: 'x' },               // 10 days, same term
    { id: 'a', date: d('01/09/2025'), term: 250, published: d('02/09/2025'), price: 1, ground: 'x' },               // last: 250 > 2 × 100
    { id: 'b', date: d('01/05/2025'), term: 150, published: d('02/05/2025'), price: 1, ground: 'x' },               // 61 days, longer, not double
    { id: 'c', date: d('01/02/2025'), term: 90, published: d('02/02/2025'), price: 1, ground: 'x' },                // before signing
    { id: 'zz', date: d('01/05/2025'), term: 90, published: null, price: 1, ground: 'x' }                          // not in the contracts file
  ]]]);
  const v = b12(mods, new Map([[2025, rows]]), [2025]).values[0];
  const all = v.cells.find(c => c.key === '*');
  assert.equal(v.unmatched, 1);
  assert.equal(v.negative, 1);
  assert.equal(all.contracts, 3);
  assert.equal(all.timed, 2);                 // the negative one has no days
  assert.equal(all.within, 2);                // 'a' (10 days) and 'b' (61 days); 'c' has no days
  assert.equal(all.termWith, 3);
  assert.equal(all.termLonger, 2);            // a (250), b (150); c shortened to 90
  assert.equal(all.termDouble, 1);            // only a: strictly more than 2 ×
  assert.deepEqual(v.cells.map(c => c.key), ['*']); // family / type cuts under N_CELL are not shown
});

test('B13: only single-contract, competitive, non-framework, no-lots procedures with a base price and a listed bidder', () => {
  const nifs = Array.from({ length: 6 }, (_, i) => nifFrom(`5300000${i + 1}`));
  const list = k => nifs.slice(0, k).map((n, i) => `${n}-Empresa ${i}`).join(',');
  const rows = [
    row({ idcontrato: '1', idprocedimento: 'P1', precoBaseProcedimento: 1000, precoContratual: 900, concorrentes: list(1) }),    // 1 bidder, 10%
    row({ idcontrato: '2', idprocedimento: 'P2', precoBaseProcedimento: 1000, precoContratual: 1000, concorrentes: list(2) }),   // 2 bidders, at the base price
    row({ idcontrato: '3', idprocedimento: 'P3', precoBaseProcedimento: 1000, precoContratual: 800, concorrentes: list(6) }),    // 5+ bidders, 20%
    row({ idcontrato: '4', idprocedimento: 'P4', precoBaseProcedimento: 1000, precoContratual: 1100, concorrentes: list(3) }),   // above the base price: apart
    row({ idcontrato: '5', idprocedimento: 'P5', precoBaseProcedimento: 5000, precoContratual: 100, concorrentes: list(2) }),    // two lots of one procedure …
    row({ idcontrato: '6', idprocedimento: 'P5', precoBaseProcedimento: 5000, precoContratual: 200, concorrentes: list(2) }),    // … neither compared
    row({ idcontrato: '7', idprocedimento: 'P7', precoBaseProcedimento: 1000, precoContratual: 500, concorrentes: list(2), numAcordoQuadro: 'AQ-1' }), // framework
    row({ idcontrato: '8', idprocedimento: 'P8', precoBaseProcedimento: 1000, precoContratual: 500, concorrentes: list(2), Lotes: 'Lote 1' }),          // names lots
    row({ idcontrato: '9', idprocedimento: 'P9', precoBaseProcedimento: 1000, precoContratual: 500, concorrentes: list(2), tipoprocedimento: 'Ajuste direto regime geral' }), // direct
    row({ idcontrato: '10', idprocedimento: 'P10', precoBaseProcedimento: null, precoContratual: 500, concorrentes: list(2) }),  // no base price
    row({ idcontrato: '11', idprocedimento: 'P11', precoBaseProcedimento: 1000, precoContratual: 500, concorrentes: null })      // no bidder listed
  ];
  const out = b13(new Map([[2025, rows]]), names, [2025]);
  const cell = bucket => out.values.find(v => v.division === '*' && v.bucket === bucket);
  assert.equal(cell('1').n, 1);
  assert.equal(cell('1').median, 0.1);
  assert.equal(cell('2').atBase, 1);
  assert.equal(cell('2').median, 0);
  assert.equal(cell('3-4').above, 1);
  assert.equal(cell('3-4').n, 0);
  assert.equal(cell('5+').median, 0.2);
  assert.equal(out.population[0].used, 4);
  assert.equal(out.values.filter(v => v.division !== '*').length, 0); // a division cut needs N_CELL procedures
});

test('B14: every contract falls in exactly one line, and the end years add up', () => {
  const asOf = isoDay('2026-10-18');
  const rows = [
    row({ idcontrato: '1', dataCelebracaoContrato: '01/03/2026', prazoExecucao: 730, precoContratual: 100 }),   // ends 2028
    row({ idcontrato: '2', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, precoContratual: 10 }),     // ended
    row({ idcontrato: '3', prazoExecucao: 0, precoContratual: 1 }),                                             // no term
    row({ idcontrato: '4', dataCelebracaoContrato: null, prazoExecucao: 100, precoContratual: 2 }),             // no signing date
    row({ idcontrato: '5', dataCelebracaoContrato: '01/03/2026', prazoExecucao: 40000, precoContratual: 7 }),   // implausible term
    row({ idcontrato: '6', dataCelebracaoContrato: '01/03/2026', prazoExecucao: 365 * 12, precoContratual: 3 }) // ends 2038: later than the years listed
  ];
  const a = b14(new Map([[2026, rows]]), names, asOf).cells[0];
  assert.deepEqual([a.contracts, a.future.n, a.ended.n, a.noTerm.n, a.implausible.n, a.later.n], [6, 2, 1, 2, 1, 1]);
  assert.equal(a.euros, 123);
  assert.equal(a.byYear.find(y => y.year === 2028).euros, 100);
  assert.equal(a.byYear.reduce((s, y) => s + y.euros, 0) + a.later.euros, a.future.euros);
});

test('B14 closes: the reported close against the planned end; each contract with a planned end in one line', () => {
  const asOf = isoDay('2026-10-18');
  const rows = [
    row({ idcontrato: '1', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, dataFechoContrato: '20/03/2025' }),  // before the planned end (31/03)
    row({ idcontrato: '2', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, dataFechoContrato: '30/04/2025' }),  // 30 days after: within
    row({ idcontrato: '3', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, dataFechoContrato: '01/05/2025' }),  // 31 days after: later
    row({ idcontrato: '4', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, dataFechoContrato: '01/02/2025' }),  // before signing: apart
    row({ idcontrato: '5', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, dataFechoContrato: '01/01/2027' }),  // after the data's date: apart
    row({ idcontrato: '6', dataCelebracaoContrato: '01/03/2025', prazoExecucao: 30, dataFechoContrato: null }),          // reports none
    row({ idcontrato: '7', prazoExecucao: 0, dataFechoContrato: '20/03/2025' })                                          // no planned end: not counted
  ];
  const v = b14(new Map([[2025, rows]]), names, asOf).closes.values[0];
  assert.deepEqual([v.withEnd, v.reported, v.before, v.within, v.after, v.apart], [6, 5, 1, 1, 1, 2]);
  assert.equal(v.median, 30);                                    // of −11, 30, 31 (nearest rank)
  assert.equal(v.before + v.within + v.after + v.apart, v.reported);
});

test('B16: price alone, several factors (both spellings each), no criterion apart; direct awards and frameworks out', () => {
  const rows = [
    row({ idcontrato: '1', TipoCriterioAdjudicacao: 'Monofator', precoContratual: 100 }),
    row({ idcontrato: '2', TipoCriterioAdjudicacao: 'Preço ou custo', precoContratual: 50 }),
    row({ idcontrato: '3', TipoCriterioAdjudicacao: 'Multifator', precoContratual: 1000 }),
    row({ idcontrato: '4', TipoCriterioAdjudicacao: 'Melhor relação qualidade – preço', precoContratual: 500 }),
    row({ idcontrato: '5', TipoCriterioAdjudicacao: null, precoContratual: 7 }),
    row({ idcontrato: '6', TipoCriterioAdjudicacao: 'Monofator', tipoprocedimento: 'Ajuste Direto Regime Geral', precoContratual: 9 }),
    row({ idcontrato: '7', TipoCriterioAdjudicacao: 'Multifator', numAcordoQuadro: 'AQ-1', precoContratual: 9 })
  ];
  const all = b16(new Map([[2025, rows]]), names, [2025]).values.find(v => v.division === '*');
  assert.deepEqual([all.contracts, all.price.n, all.price.euros, all.multi.n, all.multi.euros, all.none.n], [5, 2, 150, 2, 1500, 1]);
  assert.equal(compactRow(contract({ TipoCriterioAdjudicacao: 'Leilão eletrónico' }), 2025).criterion, 'unknown'); // the build stops on it
});

/* ---------- B15 and the CNE reader ---------- */
const indexHtml = (years, { badDate = false } = {}) => {
  const items = years.map(y => `<li class="views-row"> <a href="/content/eleicoes-autarquicas-${y}"><span property="dc:date" datatype="xsd:dateTime" content="${y}-10-12T00:00:00+01:00" class="date-display-single">${badDate ? '13' : '12'}/10/${y}</span></a> </li>`).join('');
  const all = [
    ['2025-10-12', 'Eleições Autárquicas 2025'], ['2024-06-09', 'Eleição para o Parlamento Europeu 2024'], ['2024-09-10', 'Eleição inventada de teste']
  ].map(([d, t]) => `<li class="views-row"><span class="views-field-field-algures-em"><a href="/content/x"><span content="${d}T00:00:00+00:00" class="date-display-single">x</span></a></span> | <span class="views-field views-field-title"> <span class="field-content">${t}</span> </span></li>`).join('');
  return `<p> <strong>Legislativa</strong></p><ul><li><a href="/content/eleicoes-para-assembleia-da-republica-2025"><span content="2025-05-18T00:00:00+01:00">18/05/2025</span></a></li></ul>
    <p> <strong>Autárquica</strong></p> <p><a class="toggleNextDiv" href="#"><strong>Gerais</strong></a></p><div><ul>${items}</ul></div><p><strong>Intercalares</strong></p><ul><li><a href="/content/eleicoes-autarquicas-2030"><span content="2030-01-01T00:00:00+00:00">01/01/2030</span></a></li></ul>
    <ul>${all}</ul>`;
};
const FOURTEEN = [1976, 1979, 1982, 1985, 1989, 1993, 1997, 2001, 2005, 2009, 2013, 2017, 2021, 2025];
const pageHtml = (iso, long, type = 'Eleição Autárquica Geral') => `<div class="field field-name-field-eleicao-tipo"><div class="field-items"><div class="field-item even">${type}</div></div></div><div class="field field-name-field-eleicao-data"><div class="field-items"><div class="field-item even"><span property="dc:date" content="${iso}T00:00:00+01:00" class="date-display-single">${long}</span></div></div></div>`;

test('CNE index: the "Gerais" group only, dates agree with their own link and address', () => {
  const l = parseLocalElections(indexHtml(FOURTEEN));
  assert.equal(l.length, 14);
  assert.deepEqual(l.at(-1), { year: 2025, date: '2025-10-12', url: 'https://www.cne.pt/content/eleicoes-autarquicas-2025' });
  assert.ok(!l.some(e => e.year === 2030), 'an intercalar election below the group is not a general one');
  assert.throws(() => parseLocalElections(indexHtml(FOURTEEN, { badDate: true })), /disagrees with itself/);
  assert.throws(() => parseLocalElections(indexHtml(FOURTEEN.slice(1))), /expected at least 14/);
  assert.throws(() => parseLocalElections('<p>nada</p>'), /group is not on the index/);
});

test('CNE election page: type and day, the long form must match the attribute', () => {
  assert.deepEqual(parseElectionPage(pageHtml('2025-10-12', 'Domingo, 12 Outubro, 2025')), { type: 'Eleição Autárquica Geral', date: '2025-10-12' });
  assert.throws(() => parseElectionPage(pageHtml('2025-10-12', 'Domingo, 13 Outubro, 2025')), /disagrees with itself/);
  assert.throws(() => parseElectionPage('<p>nada</p>'), /no date field/);
});

test('CNE reader: stops when the index and the election page disagree or the page is of another type', async () => {
  const keep = (fileName, buf, meta) => ({ ...meta, fileName, sha256: 'x', bytes: buf.length, copy: '' });
  const html = indexHtml(FOURTEEN);
  const ok = async url => Buffer.from(url.endsWith('eleicoes-referendos') ? html : pageHtml('2025-10-12', 'Domingo, 12 Outubro, 2025'));
  const got = await fetchElections({ download: ok, keep, fromYear: 2023 });
  assert.deepEqual(got.local.map(e => e.year), [2025]);
  assert.equal(got.receipts.length, 2);
  assert.equal(got.ballots.length, parseAllBallots(html).length);
  const apart = async url => Buffer.from(url.endsWith('eleicoes-referendos') ? html : pageHtml('2025-10-19', 'Domingo, 19 Outubro, 2025'));
  await assert.rejects(fetchElections({ download: apart, keep, fromYear: 2023 }), /own page/);
  const other = async url => Buffer.from(url.endsWith('eleicoes-referendos') ? html : pageHtml('2025-10-12', 'Domingo, 12 Outubro, 2025', 'Eleição Intercalar'));
  await assert.rejects(fetchElections({ download: other, keep, fromYear: 2023 }), /not a general local election/);
});

test('B15: the 90 days before the election against the same days of the two years before; municípios only; aggregate', () => {
  const muni = BODY_6, other = nifFrom('60000099');
  const at = (id, sign, over = {}) => row({ idcontrato: id, adjudicante: `${over.buyer ?? muni} - Município`, dataCelebracaoContrato: sign, ...over }, Number(sign.slice(-4)));
  const rowsByYear = new Map([
    [2023, [at('a', '20/08/2023'), at('b', '20/08/2023', { precoContratual: 9000, tipoprocedimento: 'Ajuste direto regime geral' })]],
    [2024, [at('c', '20/08/2024')]],
    [2025, [
      at('d', '20/08/2025'), at('e', '21/08/2025', { tipoprocedimento: 'Ajuste direto regime geral' }), at('f', '22/08/2025', { precoContratual: 4999, tipoprocedimento: 'Ajuste direto regime geral', numAcordoQuadro: 'AQ-1' }),
      at('g', '12/10/2025'),                              // election day itself: not in [E − 90, E)
      at('h', '20/08/2025', { buyer: other })             // not a município
    ]]
  ]);
  const elections = { local: [{ year: 2025, date: '2025-10-12', url: 'u', receipt: 'cne-2025' }, { year: 2029, date: '2029-10-14', url: 'u', receipt: 'cne-2029' }],
    ballots: [{ date: '2024-06-09', title: 'Eleição para o Parlamento Europeu 2024' }, { date: '2025-10-12', title: 'Eleições Autárquicas 2025' }, { date: '2024-08-01', title: 'Inventada' }] };
  const out = b15(rowsByYear, [{ nif: muni }], elections, isoDay('2026-01-01'));
  assert.equal(out.elections.length, 1, 'a future election and one without comparison windows are not shown');
  const [w0, w1, w2] = out.elections[0].windows;
  assert.deepEqual([w0.from, w0.to], ['2025-07-14', '2025-10-12']);
  assert.deepEqual([w0.contracts, w0.nonFramework, w0.direct, w0.small], [3, 2, 1, 3]); // all three are under 5 000 €
  assert.deepEqual([w1.back, w1.contracts], [1, 1]);
  assert.deepEqual([w2.back, w2.contracts, w2.direct], [2, 2, 1]);
  assert.deepEqual(out.elections[0].context.map(c => c.title), ['Inventada'], 'only ballots inside the windows, and not the election itself');
  assert.ok(out.src.some(s => s.source === 'cne-index') && out.src.some(s => s.source === 'sioe'));
  // a file that does not cover the earlier years shows nothing to compare with
  assert.equal(b15(new Map([[2025, rowsByYear.get(2025)]]), [{ nif: muni }], elections, isoDay('2026-01-01')).elections.length, 0);
});
