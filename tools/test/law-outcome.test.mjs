import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogueCheck, diplomasByInitiative, lawDocuments, lawVotes, partiesInTitle, standingCounts } from '../lib/law-outcome.mjs';
import { parseLine } from '../lib/vote-line.mjs';

const CODES = ['PSD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'CDS-PP', 'PAN', 'JPP'];

test('party codes in a title: whole codes only, PS never inside PSD, L never inside PPL or XVII', () => {
  assert.deepEqual(partiesInTitle('Proposta de Alteração PPL 14_XVII_1 - GP (CH)', CODES), ['CH']);
  assert.deepEqual(partiesInTitle('PA 1 - Proposta de alteração do GP do L', CODES), ['L']);
  assert.deepEqual(partiesInTitle('Proposta de substituição integral - GP do PS e GP do PCP', CODES), ['PS', 'PCP']);
  assert.deepEqual(partiesInTitle('Proposta de alteração do PSD e do CDS-PP', CODES), ['PSD', 'CDS-PP']);
  assert.deepEqual(partiesInTitle('Proposta de Alteração_01_JPP', CODES), ['JPP']);
  assert.deepEqual(partiesInTitle('Propostas de alteração', CODES), []);
});

const doc = (TipoDocumento, TituloDocumento, URL, DataDocumento = '2026-01-02') => ({ TipoDocumento, TituloDocumento, URL, DataDocumento });
const ini = (IniId, docs, votes = []) => ({ IniId, IniEventos: [{ Fase: 'Baixa comissão especialidade', Comissao: [{ Documentos: docs }] }, ...votes] });

test('documents: change types by the official type, contributions by the title, repeats once, oldest first', () => {
  const r = lawDocuments([
    ini('1', [
      doc('Texto final', 'Texto final', 'u1', '2026-02-01'),
      doc('Proposta de alteração', 'Proposta de alteração - GP (IL)', 'u2', '2026-01-10'),
      doc('Outro', 'Contributo Associação X', 'u3'),
      doc('Parecer AP', 'Contributo espontâneo - Conselho Y', 'u4'),
      doc('Nota técnica', 'Nota técnica', 'u5'),
      doc('Texto final', 'Texto final', 'u1', '2026-02-01')
    ])
  ], CODES);
  assert.deepEqual(r.changes.get('1').map(c => c.kind), ['alteracao', 'final']);
  assert.deepEqual(r.changes.get('1')[0].parties, ['IL']);
  assert.deepEqual(r.contributions.get('1').map(c => [c.title, !!c.spontaneous]), [['Contributo Associação X', false], ['Contributo espontâneo - Conselho Y', true]]);
  assert.throws(() => lawDocuments([ini('2', [doc('Outro', 'Contributo Z', 'u9')])], CODES), /format may have changed/);
});

test('votes: deciding phases only, positions by the vote-line rule, an unreadable line left out and listed', () => {
  const base = [doc('Texto final', 'Texto final', 'u1'), doc('Proposta de alteração', 'PA', 'u2')];
  const v = (Fase, detalhe, extra = {}) => ({ Fase, DataFase: '2026-03-01', Votacao: [{ id: '9', data: '2026-03-02', resultado: 'Aprovado', detalhe, ...extra }] });
  const { votes, unreadable } = lawVotes([
    ini('1', base, [
      v('Votação na generalidade', 'A Favor: <I>PSD</I>, <I> CDS-PP</I><BR>Contra:<I>CH</I><BR>Abstenção:<I>PS</I>'),
      v('Requerimento', 'A Favor: <I>PSD</I>'),
      v('Votação final global', null, { unanime: 'unanime' }),
      v('Votação na especialidade', 'A Favor: <I>XYZ</I>')
    ])
  ], CODES, parseLine);
  assert.deepEqual(votes.get('1').map(x => x.phase), ['Votação na generalidade', 'Votação final global']);
  assert.deepEqual(votes.get('1')[0].positions, { PSD: 'F', 'CDS-PP': 'F', CH: 'C', PS: 'A' });
  assert.equal(votes.get('1')[1].unanimous, true);
  assert.equal(unreadable.length, 1);
});

test('diplomas: number with its suffix and year, the first DR I série publication, joined by IniId', () => {
  const m = diplomasByInitiative([
    { Tipo: 'Lei', Numero: '12', Numero2: 'B', AnoCivil: '2026', Iniciativas: [{ IniId: '77' }],
      Publicacao: [{ pubTipo: 'DAR II série', pubdt: '2026-04-01' }, { pubTipo: 'DR I série', pubdt: '2026-04-15', URLDiario: 'https://dr/1' }] },
    { Tipo: 'Resolução', Numero: '3', AnoCivil: '2026', Iniciativas: [{ IniId: '78' }], Publicacao: [] }
  ]);
  assert.deepEqual(m.get('77'), { type: 'Lei', number: '12-B/2026', date: '2026-04-15', url: 'https://dr/1' });
  assert.deepEqual(m.get('78'), { type: 'Resolução', number: '3/2026' });
  assert.throws(() => diplomasByInitiative([]), /empty/);
  // The decree sent to the President and the law published: the published law stands for the initiative, whatever the order.
  const two = diplomasByInitiative([
    { Tipo: 'Decreto da Assembleia da República', Numero: '106', AnoCivil: '2026', Iniciativas: [{ IniId: '9' }], Publicacao: [{ pubTipo: 'DAR II série A', pubdt: '2026-07-24' }] },
    { Tipo: 'Lei', Numero: '58', AnoCivil: '2026', Iniciativas: [{ IniId: '9' }], Publicacao: [{ pubTipo: 'DR I série', pubdt: '2026-08-24', URLDiario: 'https://dr/58' }] }
  ]);
  assert.deepEqual(two.get('9'), { type: 'Lei', number: '58/2026', date: '2026-08-24', url: 'https://dr/58' });
});

test('catalogue: new datasets are listed; a page that is not the catalogue stops', () => {
  const page = names => names.map(n => `<a href="https://www.parlamento.pt/Cidadania/Paginas/${n}.aspx">Recursos</a>`).join('');
  const known = ['DA1', 'DA2', 'DA3', 'DA4', 'DA5', 'DA6', 'DA7', 'DA8', 'DA9', 'DA10'];
  assert.deepEqual(catalogueCheck(page(known), known).unknown, []);
  assert.deepEqual(catalogueCheck(page([...known, 'DARegistoTransparencia']), known).unknown, ['DARegistoTransparencia']);
  assert.throws(() => catalogueCheck(page(['DA1']), known), /may have changed/);
});

test('standing counts: one law once however many initiatives gave it, resolutions apart, other legislatures out', () => {
  const ini = (IniId, IniDescTipo, IniLeg = 'XVII') => ({ IniId, IniDescTipo, IniLeg });
  const list = [
    ini(1, 'Projeto de Lei'), ini(2, 'Proposta de Lei'), ini(3, 'Projeto de Resolução'),
    ini(4, 'Projeto de Lei'), ini(5, 'Projeto de Lei'), ini(6, 'Projeto de Lei', 'XVI')
  ];
  const ends = { 1: 'publicada', 2: 'publicada', 3: 'publicada', 4: 'rejeitada', 5: null, 6: null };
  const diplomas = new Map([['1', { type: 'Lei', number: '62/2026' }], ['2', { type: 'Lei', number: '62/2026' }], ['3', { type: 'Resolução da Assembleia da República', number: '9/2026' }]]);
  assert.deepEqual(standingCounts(list, 'XVII', i => ({ end: ends[i.IniId] }), diplomas),
    { initiatives: 5, laws: 1, resolutions: 1, onItsWay: 1 });
});
