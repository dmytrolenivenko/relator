import test from 'node:test';
import assert from 'node:assert/strict';
import { PENDING, articleTitles, bucketOf, dayOf, proposerOf, summarise, yearOfFile } from '../lib/amendments.mjs';

const SEATS = ['PSD', 'CH', 'PS', 'L', 'CDS-PP'];
const props = (party, n = 2) => ({ Proponente: Array.from({ length: n }, (_, i) => ({ GP_Partido: party, Deputado: `Deputado ${i}` })) });
const am = (id, field, estado, party = field) => ({
  ID: String(id), Numero: `${id}C`, Titulo: `Artigo ${id}.º`, Data: '07/11/2025 20:00:00', Estado: estado,
  GrupoParlamentar_Partido: field, Proponentes: props(party), Ficheiro: `http://example.test/${id}.pdf`
});

test('file name gives the year; anything else none', () => {
  assert.equal(yearOfFile('OEPropostasAlteracao2026Or_json.txt'), 2026);
  assert.equal(yearOfFile('OE2026Or_json.txt'), null);
});

test('states: fixed lists, empty is pending, unknown stops', () => {
  assert.equal(bucketOf('Aprovado(a) em Comissão'), 'approved');
  assert.equal(bucketOf('Aprovado(a) por Unanimidade em Comissão'), 'approved');
  assert.equal(bucketOf('Aprovado(a) Parcialmente em Comissão'), 'partial');
  assert.equal(bucketOf('Rejeitado(a) em Plenário'), 'rejected');
  assert.equal(bucketOf('Retirado(a)'), 'notVoted');
  assert.equal(bucketOf(null), PENDING);
  assert.equal(bucketOf('  '), PENDING);
  assert.equal(bucketOf('Admitida'), PENDING);
  assert.equal(bucketOf('Entrada (via IPA)'), PENDING);
  // not listed: never stops, never guessed from the wording
  assert.equal(bucketOf('Aprovado(a) com Alterações'), 'other');
  assert.equal(bucketOf('Em votação'), 'other');
});

test('proposer: group, joint, deputies by name, unknown stops', () => {
  assert.deepEqual(proposerOf(am(1, 'CH', ''), SEATS), { key: 'CH', parties: ['CH'], kind: 'group' });
  assert.deepEqual(proposerOf(am(2, 'PSD, CDS-PP', '', 'PSD'), SEATS), { key: 'PSD, CDS-PP', parties: ['PSD', 'CDS-PP'], kind: 'joint' });
  assert.deepEqual(proposerOf(am(3, 'Ana Inventada, Rui Inventado', '', 'PSD'), SEATS), { key: 'deputados:PSD', parties: ['PSD'], kind: 'deputies' });
  assert.deepEqual(proposerOf(am(4, 'XYZ', '', 'XYZ'), SEATS), { key: 'XYZ', parties: [], kind: 'group', unknown: true });
});

test('summary: counts add up, seat order, approved list, repeated id stops', () => {
  const s = summarise([
    am(10, 'PS', 'Rejeitado(a) em Comissão'),
    am(11, 'CH', 'Aprovado(a) em Comissão'),
    am(12, 'CH', 'Retirado(a)'),
    am(13, 'PSD, CDS-PP', 'Aprovado(a) Parcialmente em Comissão', 'PSD'),
    am(14, 'Ana Inventada', 'Rejeitado(a) em Plenário', 'PSD'),
    am(15, 'PSD', 'Aprovado(a) em Plenário'),
    am(16, 'L', null)
  ], SEATS);
  assert.deepEqual(s.groups.map(g => g.key), ['PSD', 'PSD, CDS-PP', 'deputados:PSD', 'CH', 'PS', 'L']);
  assert.deepEqual(s.total, { proposed: 7, approved: 2, partial: 1, rejected: 2, notVoted: 1, pending: 1, other: 0 });
  assert.deepEqual(s.warnings, []);
  for (const g of s.groups) {
    const c = g.counts;
    assert.equal(c.approved + c.partial + c.rejected + c.notVoted + c.pending + c.other, c.proposed, g.key);
    assert.equal(Object.values(g.byState).reduce((a, b) => a + b, 0), c.proposed, g.key);
  }
  assert.deepEqual(s.approved.map(a => a.id), ['15', '13', '11']);
  assert.equal(s.approved[0].date, '2025-11-07');
  assert.throws(() => summarise([am(1, 'PS', ''), am(1, 'PS', '')], SEATS), /repeated ID/);
  assert.throws(() => summarise([], SEATS), /no PropostaDeAlteracao/);
});

test('summary: a new state or proposer never stops the run, is counted as other, kept word for word, and reported', () => {
  const s = summarise([am(1, 'PS', 'Aprovado(a) com Alterações'), am(2, 'XYZ', 'Admitida'), am(3, 'PS', 'Rejeitado(a) em Comissão')], SEATS);
  assert.equal(s.total.proposed, 3);
  assert.equal(s.total.other, 1);
  assert.equal(s.total.approved, 0, 'an unlisted "Aprovado(a)…" is not published as approved');
  assert.equal(s.approved.length, 0);
  assert.equal(s.groups.find(g => g.key === 'PS').byState['Aprovado(a) com Alterações'], 1);
  assert.equal(s.groups.find(g => g.key === 'XYZ').counts.pending, 1);
  assert.equal(s.warnings.length, 2);
});

test('article titles: distinct, one or many, none', () => {
  assert.equal(articleTitles({ Iniciativas_Artigos: { Iniciativa_Artigo: { Titulo: 'Transferências orçamentais' } } }), 'Transferências orçamentais');
  assert.equal(articleTitles({ Iniciativas_Artigos: { Iniciativa_Artigo: [{ Titulo: 'A' }, { Titulo: 'B' }, { Titulo: 'A' }] } }), 'A; B');
  assert.equal(articleTitles({ Iniciativas_Artigos: null }), null);
});

test('dayOf', () => {
  assert.equal(dayOf('21/11/2025 00:00:00'), '2025-11-21');
  assert.equal(dayOf(null), null);
});
