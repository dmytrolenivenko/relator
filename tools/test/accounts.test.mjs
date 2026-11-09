import test from 'node:test';
import assert from 'node:assert/strict';
import { accountsOf, plenaryVote } from '../lib/accounts.mjs';

const CODES = ['PSD', 'CH', 'PS', 'IL', 'L', 'PCP', 'CDS-PP', 'BE', 'PAN', 'JPP', 'MPT'];
const SEATS = ['PSD', 'CH', 'PS', 'IL', 'L', 'PCP', 'CDS-PP', 'BE', 'PAN', 'JPP'];
const LINE = 'A Favor: <I>PSD</I>, <I> CDS-PP</I><BR>Contra:<I>CH</I>, <I> IL</I>, <I> L</I>, <I> PCP</I>, <I> BE</I>, <I> PAN</I><BR>Abstenção:<I>PS</I>, <I> JPP</I>';
const report = (extra = {}) => ({
  Assunto: 'Conta Geral do Estado de 2025', Tipo: 'CGE', DescTipo: 'Conta Geral do Estado', DataEntrada: '2026-05-15',
  Comissao: 'Comissão de Orçamento, Finanças e Administração Pública ',
  Relatores: [{ gp: 'CH', id: '1', nome: 'Deputado Inventado' }],
  VotacaoDebate: [{ ausencias: null, data: '2026-10-21', descricao: null, detalhe: LINE, id: '193206', resultado: 'Aprovado', unanime: null }],
  VotacaoRelatorio: { data: '2026-10-21', descricao: 'Relatório aprovado com alterações sugeridas durante a apresentação', detalhe: null, resultado: 'Aprovado' },
  Documentos: [{ DataDocumento: '2026-10-21 00:00:00.0', TipoDocumento: 'Parecer', TituloDocumento: 'Parecer final COFAP', URL: 'http://example.test/p.pdf' }],
  ...extra
});

test('the State account: only Tipo CGE, the year from its title, the vote line in seat order, word for word', () => {
  const [a, ...more] = accountsOf([report(), { Tipo: 'RSI', Assunto: 'Relatório Anual de Segurança Interna 2025' }], CODES, SEATS);
  assert.equal(more.length, 0);
  assert.equal(a.year, 2025);
  assert.equal(a.title, 'Conta Geral do Estado de 2025');
  assert.equal(a.committee, 'Comissão de Orçamento, Finanças e Administração Pública');
  assert.deepEqual(a.rapporteurs, [{ name: 'Deputado Inventado', party: 'CH' }]);
  const v = a.plenary[0];
  assert.equal(v.date, '2026-10-21');
  assert.equal(v.result, 'Aprovado');
  assert.deepEqual(v.positions.map(p => `${p.code}:${p.vote}`), ['PSD:F', 'CH:C', 'PS:A', 'IL:C', 'L:C', 'PCP:C', 'CDS-PP:F', 'BE:C', 'PAN:C', 'JPP:A']);
  assert.equal(v.line, 'A Favor: PSD, CDS-PP\nContra:CH, IL, L, PCP, BE, PAN\nAbstenção:PS, JPP', 'the line as plainLine gives it (spacing of the file)');
  assert.equal(v.unanimous, false);
  assert.deepEqual(a.report, { date: '2026-10-21', result: 'Aprovado', note: 'Relatório aprovado com alterações sugeridas durante a apresentação' });
  assert.deepEqual(a.docs, [{ title: 'Parecer final COFAP', type: 'Parecer', date: '2026-10-21', url: 'http://example.test/p.pdf' }]);
});

test('the State account: not voted yet, newest year first, a CGE title without a year or twice the same year stops', () => {
  const list = accountsOf([report({ Assunto: 'Conta Geral do Estado de 2026', VotacaoDebate: null, VotacaoRelatorio: null }), report()], CODES, SEATS);
  assert.deepEqual(list.map(a => a.year), [2026, 2025]);
  assert.deepEqual(list[0].plenary, []);
  assert.equal(list[0].report, null);
  assert.throws(() => accountsOf([report({ Assunto: 'Conta do Estado' })], CODES, SEATS), /sem ano/);
  assert.throws(() => accountsOf([report(), report()], CODES, SEATS), /duas contas de 2025/);
});

test('a plenary vote: a line the rule cannot read stops; a unanimous vote with no line keeps its result and no positions', () => {
  assert.throws(() => plenaryVote({ id: '1', detalhe: 'A Favor: XYZ', resultado: 'Aprovado' }, CODES, SEATS), /XYZ/);
  const u = plenaryVote({ id: '2', data: '2026-06-01', detalhe: null, resultado: 'Aprovado', unanime: 'unanime', descricao: 'Com a ausência do GP do Livre.' }, CODES, SEATS);
  assert.deepEqual(u, { id: '2', date: '2026-06-01', result: 'Aprovado', line: null, positions: [], note: 'Com a ausência do GP do Livre.', unanimous: true });
  const d = plenaryVote({ id: '3', data: '2026-06-01', detalhe: 'A Favor: <I>PSD</I><BR>Contra: <I>PS</I>, <I>Ana Inventada (PSD)</I>', resultado: 'Aprovado', ausencias: ['JPP'] }, CODES, SEATS);
  assert.deepEqual(d.dissent, [{ name: 'Ana Inventada', party: 'PSD', position: 'C' }]);
  assert.deepEqual(d.absent, ['JPP']);
});
