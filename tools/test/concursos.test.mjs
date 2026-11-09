import test from 'node:test';
import assert from 'node:assert/strict';
import { isoDay } from '../lib/base.mjs';
import { openTenders, readNotice } from '../lib/concursos.mjs';

const DOCS = 'https://plataforma.example/pecas/1';
const notice = (over = {}) => ({
  nAnuncio: '1/2026', dataPublicacao: '02/01/2026', nifEntidade: '500000000', designacaoEntidade: 'Câmara Municipal de Exemplo',
  descricaoAnuncio: 'Aquisição de serviços de limpeza', url: 'https://files.diariodarepublica.pt/x.pdf', tipoActo: 'Anúncio de procedimento',
  tiposContrato: ['Aquisição de serviços'], PrecoBase: '100000.50', CPVs: ['90910000-9 - Serviços de limpeza'], modeloAnuncio: 'Concurso público',
  PecasProcedimento: DOCS, DataLimitePropostas: '20/01/2026', Lotes: [], ...over
});
const today = isoDay('2026-01-15');

test('T1/T4: a procedure is open while its deadline has not passed (the deadline day itself included)', () => {
  const { rows } = openTenders([notice(), notice({ nAnuncio: '2/2026', DataLimitePropostas: '15/01/2026' }), notice({ nAnuncio: '3/2026', DataLimitePropostas: '14/01/2026' })], { today });
  assert.deepEqual(rows.map(r => r.id), ['2/2026', '1/2026']);
  assert.equal(rows[1].deadline, '2026-01-20');
  assert.equal(rows[1].published, '2026-01-02');
});

test('T2/T3: a change joins the latest earlier procedure of the same buyer and documents, and its later deadline wins', () => {
  const { rows, stats } = openTenders([
    notice({ DataLimitePropostas: '10/01/2026' }),
    notice({ nAnuncio: '9/2026', tipoActo: 'Anúncio de Alteração', dataPublicacao: '08/01/2026', DataLimitePropostas: '30/01/2026' })
  ], { today });
  assert.equal(stats.attached, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, '1/2026');
  assert.equal(rows[0].deadline, '2026-01-30');
  assert.equal(rows[0].changed, true);
});

test('T2: a change with no procedure of the same buyer and documents stands alone; another buyer never takes it', () => {
  const { rows, stats } = openTenders([
    notice({ nifEntidade: '600000000' }),
    notice({ nAnuncio: '9/2026', tipoActo: 'Anúncio de Alteração', DataLimitePropostas: '30/01/2026' })
  ], { today });
  assert.equal(stats.attached, 0);
  assert.deepEqual(rows.map(r => r.id).sort(), ['1/2026', '9/2026']);
});

test('T2: a change published before the procedure does not join it', () => {
  const { stats } = openTenders([
    notice({ dataPublicacao: '10/01/2026' }),
    notice({ nAnuncio: '9/2026', tipoActo: 'Anúncio de Alteração', dataPublicacao: '05/01/2026' })
  ], { today });
  assert.equal(stats.attached, 0);
});

test('T4: no deadline → not listed, counted; T5: a base price that is not a number is none, never zero', () => {
  const { rows, stats } = openTenders([notice({ DataLimitePropostas: '' }), notice({ nAnuncio: '2/2026', PrecoBase: 'n/d' })], { today });
  assert.equal(stats.noDeadline, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, null);
});

test('T6: the category is the CPV division of the first CPV; T7: a takedown buyer is left out', () => {
  const { rows } = openTenders([notice({ CPVs: ['45200000-9 - Obras', '90910000-9 - Limpeza'] }), notice({ nAnuncio: '2/2026', nifEntidade: '511111111' })], { today, takedown: new Set(['511111111']) });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].division, '45');
});

test('a notice without its buyer or with an unreadable deadline is unreadable; an unknown kind is counted apart', () => {
  assert.ok(readNotice(notice({ nifEntidade: '' })).unreadable);
  assert.ok(readNotice(notice({ DataLimitePropostas: '2026-02-31' })).unreadable);
  const { rows, stats } = openTenders([notice({ tipoActo: 'Anúncio novo' })], { today });
  assert.equal(rows.length, 0);
  assert.equal(stats.unknownActs.get('Anúncio novo'), 1);
});

test('a bad link is dropped, not published; urgent tenders are marked', () => {
  const { rows } = openTenders([notice({ url: 'javascript:alert(1)', PecasProcedimento: 'null', tipoActo: 'Anúncio de concurso urgente' })], { today });
  assert.equal(rows[0].dr, null);
  assert.equal(rows[0].documents, null);
  assert.equal(rows[0].urgent, true);
});

test('T8: days for proposals = PrazoPropostas when a whole number of days, zero or more; otherwise none, never zero', () => {
  assert.equal(readNotice(notice({ PrazoPropostas: 18 })).window, 18);
  assert.equal(readNotice(notice({ PrazoPropostas: '0' })).window, 0);
  assert.equal(readNotice(notice({ PrazoPropostas: -34 })).window, null);
  assert.equal(readNotice(notice({ PrazoPropostas: 12.5 })).window, null);
  assert.equal(readNotice(notice({})).window, null);
  // The days the procedure notice gave stay on the row, even when a change extends the deadline; a change standing alone has none.
  const { rows, stats } = openTenders([
    notice({ PrazoPropostas: 18 }),
    notice({ nAnuncio: '9/2026', tipoActo: 'Anúncio de Alteração', dataPublicacao: '08/01/2026', DataLimitePropostas: '30/01/2026', PrazoPropostas: 22 }),
    notice({ nAnuncio: '8/2026', nifEntidade: '600000000', tipoActo: 'Anúncio de Alteração', PrazoPropostas: 5 }),
    notice({ nAnuncio: '7/2026', PecasProcedimento: 'https://plataforma.example/pecas/7', PrazoPropostas: -1 })
  ], { today });
  assert.deepEqual(Object.fromEntries(rows.map(r => [r.id, r.window])), { '1/2026': 18, '8/2026': null, '7/2026': null });
  assert.equal(stats.noWindow, 1);
});

test('T8: the medians count every procedure of the files (open or closed), per buyer and for the country; changes and takedowns are out', () => {
  const ns = [3, 10, 14, 20, 30].map((d, i) => notice({ nAnuncio: `${i + 1}/2026`, PecasProcedimento: `${DOCS}/${i}`, PrazoPropostas: d, DataLimitePropostas: i ? '20/01/2026' : '03/01/2026' }));
  const other = notice({ nAnuncio: '50/2026', nifEntidade: '600000000', PrazoPropostas: 40 });
  const gone = notice({ nAnuncio: '51/2026', nifEntidade: '700000000', PrazoPropostas: 99 });
  const change = notice({ nAnuncio: '52/2026', tipoActo: 'Anúncio de Alteração', PrazoPropostas: 1, PecasProcedimento: `${DOCS}/9` });
  const { windows } = openTenders([...ns, other, gone, change], { today, takedown: new Set(['700000000']) });
  assert.deepEqual(windows.buyers.get('500000000'), { median: 14, n: 5 });
  assert.deepEqual(windows.buyers.get('600000000'), { median: 40, n: 1 });
  assert.equal(windows.buyers.has('700000000'), false);
  assert.deepEqual(windows.national, { median: 14, p10: 3, p90: 40, n: 6 });
});

test('November 2026 export: ISO dates and lots as objects (one per lot and CPV; a single lot is no division)', () => {
  const lot = (numLot, cpv) => ({ numLot, designacaoLote: `Lote ${numLot}`, cpvAliasId: cpv, valorBaseLote: 0 });
  const iso = { dataPublicacao: '2026-01-02', DataLimitePropostas: '2026-01-20' };
  const { rows, stats } = openTenders([
    notice({ ...iso, Lotes: [lot('1', '90910000-9'), lot('1', '90911000-6'), lot('2', '90910000-9')] }),
    notice({ ...iso, nAnuncio: '2/2026', nifEntidade: '600000000', Lotes: [lot('1', '90910000-9')] }),
    notice({ ...iso, nAnuncio: '3/2026', nifEntidade: '700000000', Lotes: null, CPVs: null, tiposContrato: null })
  ], { today });
  assert.equal(stats.unreadable.length, 0);
  assert.equal(rows.find(r => r.id === '1/2026').deadline, '2026-01-20');
  assert.deepEqual(Object.fromEntries(rows.map(r => [r.id, r.lots])), { '1/2026': 2, '2/2026': 0, '3/2026': 0 });
  assert.equal(readNotice(notice({ Lotes: ['Lote 1 - Informática', 'Lote 2 - Mobiliário'] })).lots, 2);
});

test('T2 since November 2026: a change joins the procedure it names, through earlier changes, and lends it its documents', () => {
  const prev = (nAnuncio, act) => [{ antNAnuncio: nAnuncio, antTipoActo: act }];
  const { rows, stats } = openTenders([
    notice({ DataLimitePropostas: '10/01/2026', PecasProcedimento: '' }),
    notice({ nAnuncio: '9/2026', tipoActo: 'Anúncio de Alteração', dataPublicacao: '08/01/2026', DataLimitePropostas: '20/01/2026', anuncioAnterior: prev('1/2026', 'Anúncio de procedimento') }),
    notice({ nAnuncio: '12/2026', tipoActo: 'Anúncio de Alteração', dataPublicacao: '09/01/2026', DataLimitePropostas: '30/01/2026', anuncioAnterior: prev('9/2026', 'Anúncio de Alteração') }),
    // names a procedure of a year not read: the buyer-and-documents rule still applies
    notice({ nAnuncio: '13/2026', nifEntidade: '600000000', tipoActo: 'Anúncio de Alteração', DataLimitePropostas: '30/01/2026', anuncioAnterior: prev('5/2025', 'Anúncio de procedimento') })
  ], { today });
  assert.equal(stats.attached, 2);
  const r = rows.find(x => x.id === '1/2026');
  assert.equal(r.deadline, '2026-01-30');
  assert.equal(r.changed, true);
  assert.equal(r.documents, DOCS);
  assert.equal(rows.find(x => x.id === '13/2026').alone, true);
});
