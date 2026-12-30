import test from 'node:test';
import assert from 'node:assert/strict';
import { plenarySittings, readLabel, readPoints } from '../lib/ordem-do-dia.mjs';

// The file escapes its HTML once more (&lt;p&gt;, &amp;ccedil;), as AgendaParlamentar_json.txt does.
const esc = html => html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = (bid, label) => `<p><strong><a href="http://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${bid}">${label}</a></strong></p>`;
const sitting = (over = {}) => ({ SectionId: 4, Id: 1, EventStartDate: '06/01/2027', EventStartTime: '15:00:00', ReuNumero: '32', InternetText: esc('<p><strong>ORDEM DO DIA</strong></p>'), ...over });

test('agenda: label → kind, number and author', () => {
  assert.deepEqual(readLabel('Projeto de Lei n.º 850/XVII/2.ª (BE)'), { kind: 'Projeto de Lei', number: '850/XVII', party: 'BE' });
  assert.deepEqual(readLabel('Projeto de Resolução n.º 1409/XVII/2.ª (CDS-PP)'), { kind: 'Projeto de Resolução', number: '1409/XVII', party: 'CDS-PP' });
  assert.deepEqual(readLabel('Petição sem número'), { kind: 'Petição sem número', number: null, party: null });
});

test('agenda: a bold numbered point, its linked initiatives and their titles; times tables and notes left out', () => {
  const points = readPoints(esc([
    '<p><strong>ORDEM DO DIA</strong></p>', '<p><strong>15:00</strong></p>', '<p>&nbsp;</p>',
    '<p><strong>1 - Fixa&ccedil;&atilde;o da Ordem do Dia, requerida pelo BE</strong></p>',
    link(377454, 'Projeto de Lei n.&ordm; 850/XVII/2.&ordf; (BE)'), '<p>Rep&otilde;e a isen&ccedil;&atilde;o de IVA</p>',
    link(377530, 'Projeto de Lei n.&ordm; 873/XVII/2.&ordf; (BE)'), '<p>Fixa margens m&aacute;ximas</p>',
    '<table><tr><td>Tempos</td></tr><tr><td>PSD</td><td>6 m</td></tr></table>',
    '<p><span><strong>Notas:</strong></span></p>', '<p><span>* Os autores disp&otilde;em de mais 1 minuto.</span></p>',
    '<p style="x"><br><strong>2 - Vota&ccedil;&otilde;es regimentais</strong></p>'
  ].join('\n')));
  assert.deepEqual(points, [
    { n: 1, heading: 'Fixação da Ordem do Dia, requerida pelo BE', items: [
      { bid: '377454', kind: 'Projeto de Lei', number: '850/XVII', party: 'BE', title: 'Repõe a isenção de IVA' },
      { bid: '377530', kind: 'Projeto de Lei', number: '873/XVII', party: 'BE', title: 'Fixa margens máximas' }
    ] },
    { n: 2, heading: 'Votações regimentais', items: [] }
  ]);
});

test('agenda: the point number written inside the link opens a point of its own; an unnumbered bold line is a point too', () => {
  const points = readPoints(esc([
    link(377388, '1 - Proposta de Lei n.&ordm; 113/XVII/2.&ordf; (GOV)'), '<p>Zona Franca da Madeira</p>',
    link(377203, '2 - Projeto de Lei n.&ordm; 748/XVII/2.&ordf; (L)'), '<p>Jogos</p>',
    link(377207, 'Projeto de Lei n.&ordm; 752/XVII/2.&ordf; (L)'), '<p>Publicidade</p>'
  ].join('')));
  assert.deepEqual(points.map(p => [p.n, p.heading, p.items.map(i => i.number)]), [[1, null, ['113/XVII']], [2, null, ['748/XVII', '752/XVII']]]);
  assert.deepEqual(readPoints(esc('<p><strong>ORDEM DO DIA</strong></p><p><strong>Declara&ccedil;&otilde;es Pol&iacute;ticas</strong></p>')),
    [{ n: null, heading: 'Declarações Políticas', items: [] }]);
});

test('agenda: only plenary sittings, oldest first, with «há votações»; other sections ignored', () => {
  const { days, unreadable } = plenarySittings([
    sitting({ Id: 2, EventStartDate: '08/01/2027', EventStartTime: '10:00:00', ReuNumero: '34', InternetText: esc('<p><strong>1 - Vota&ccedil;&otilde;es regimentais</strong></p>') }),
    sitting(),
    { SectionId: 7, Id: 3, EventStartDate: '05/01/2027', Title: 'Comissão' },
    { SectionId: 23, Id: 4, EventStartDate: '31/01/2027', Title: 'Calendarização' }
  ]);
  assert.deepEqual(unreadable, []);
  assert.deepEqual(days.map(d => [d.id, d.date, d.time, d.meeting, d.votes]), [['1', '2027-01-06', '15:00', '32', false], ['2', '2027-01-08', '10:00', '34', true]]);
});

test('agenda: a day it cannot read is reported; a file that is not a list stops; an unknown entity stops', () => {
  assert.equal(plenarySittings([sitting({ EventStartDate: '2027-01-06' })]).unreadable.length, 1);
  assert.throws(() => plenarySittings({ events: [] }), /not a list/);
  assert.throws(() => readPoints(esc('<p><strong>1 - Caf&zzz;</strong></p>')), /Undecoded HTML entity/);
});

test('agenda: letter-suffixed numbers, a number outside the bold, notes never titles, common named entities', () => {
  assert.deepEqual(readLabel('Projeto de Resolução n.º 5-A/XVII/2.ª (PSD/CDS-PP)'), { kind: 'Projeto de Resolução', number: '5-A/XVII', party: 'PSD/CDS-PP' });
  const points = readPoints(esc([
    '<p>3 - <strong>Debate de urg&ecirc;ncia</strong></p>',
    link(1, 'Projeto de Lei n.&ordm; 9/XVII/2.&ordf; (L)'),
    '<p>Notas: cada grupo tem 5 min &ndash; &laquo;regra&raquo;</p>'
  ].join('')));
  assert.equal(points[0].heading, 'Debate de urgência');
  assert.equal(points[0].n, 3);
  assert.equal(points[0].items[0].title, null);
});
