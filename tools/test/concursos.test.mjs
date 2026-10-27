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
  assert.ok(readNotice(notice({ DataLimitePropostas: '2026-01-20' })).unreadable);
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
