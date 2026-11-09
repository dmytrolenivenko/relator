import test from 'node:test';
import assert from 'node:assert/strict';
import { plenaryEvents } from '../lib/plenario.mjs';

const pub = url => [{ URLDiario: url }];
const file = list => ({ AtividadesGerais: { Atividades: list, Relatorios: [] } });

test('plenário: motions, programme and interpelações copied as the file writes them, newest first', () => {
  const { motions, elections, unreadable } = plenaryEvents(file([
    { Tipo: 'PRG', DescTipo: 'Programa do Governo', Assunto: 'Programa do XXV Governo Constitucional', DataEntrada: '2025-06-14', DataAgendamentoDebate: '2025-06-17',
      Sessao: '1', Numero: null, AutoresGP: null, TipoAutor: null, Publicacao: pub('https://debates.parlamento.pt/a'), VotacaoDebate: null },
    { Tipo: 'MOC', DescTipo: 'Moção', Assunto: '  Moção de rejeição  do Programa ', DataEntrada: '2025-06-16', DataAgendamentoDebate: '2025-06-18', Sessao: '1', Numero: '1',
      AutoresGP: ['PCP'], TipoAutor: 'Grupos Parlamentares', Publicacao: null, PublicacaoDebate: pub('https://debates.parlamento.pt/b'),
      VotacaoDebate: [{ data: '2025-06-18', resultado: 'Rejeitado', detalhe: null }] },
    { Tipo: 'ITG', DescTipo: 'Interpelação ao Governo', Assunto: 'Sobre a saúde', DataEntrada: '2026-10-07', DataAgendamentoDebate: null, Sessao: '2', Numero: '6',
      AutoresGP: ['L'], Publicacao: null, PublicacaoDebate: null, VotacaoDebate: null },
    { Tipo: 'VOT', DescTipo: 'Voto', Assunto: 'De pesar' },
    { Tipo: null }
  ]));
  assert.deepEqual(motions.map(m => m.type), ['ITG', 'MOC', 'PRG']);
  assert.equal(motions[0].date, '2026-10-07'); // no debate date: the entry date
  assert.equal(motions[0].url, null);
  assert.deepEqual(motions[1], {
    id: 'MOC-1-1', type: 'MOC', kind: 'Moção', number: '1', date: '2025-06-18', authors: ['PCP'], authorType: null,
    subject: 'Moção de rejeição do Programa', votes: [{ date: '2025-06-18', result: 'Rejeitado', line: null }], url: 'https://debates.parlamento.pt/b'
  });
  assert.equal(motions[2].authorType, null);
  assert.equal(motions[2].url, 'https://debates.parlamento.pt/a');
  assert.deepEqual(elections, []);
  assert.deepEqual(unreadable, []);
});

test('plenário: a vote line is kept as text only when the file has it', () => {
  const { motions } = plenaryEvents(file([
    { Tipo: 'MOC', DescTipo: 'Moção', Assunto: 'Censura', DataAgendamentoDebate: '2026-09-08', Sessao: '1', Numero: '1', AutoresGP: ['CH'],
      VotacaoDebate: [{ data: '2026-09-08', resultado: 'Rejeitado', detalhe: 'A Favor: CH<BR>Contra: PSD, PS' }] }
  ]));
  assert.equal(motions[0].votes[0].line, 'A Favor: CH<BR>Contra: PSD, PS');
});

test('plenário: elections with and without names; names as written, never matched', () => {
  const { elections, unreadable } = plenaryEvents(file([
    { Tipo: 'OEX', DescTipo: 'Eleições e composições de órgãos', OrgaoExterior: 'Conselho de Estado', Assunto: 'Eleição de membros para o Conselho de Estado',
      DataEntrada: '2026-04-10', DataAgendamentoDebate: '2026-04-16', Sessao: '1', Numero: null, Publicacao: pub('https://data.dre.pt/x'),
      Eleitos: [{ cargo: 'Membro', nome: 'Pessoa Exemplo Um ' }, { cargo: 'Efetivo', nome: 'Pessoa Dois (PSD)' }, { cargo: 'Suplente', nome: null }] },
    { Tipo: 'OEX', OrgaoExterior: 'Provedor de Justiça', Assunto: 'Eleição do Provedor de Justiça', DataEntrada: '2026-06-12', DataAgendamentoDebate: '2026-06-12',
      Sessao: '1', Numero: null, Observacoes: 'Candidata não eleita', Eleitos: null },
    { Tipo: 'OEX', OrgaoExterior: 'X', Assunto: 'Y', DataEntrada: '12/06/2026', Sessao: '1', Numero: null }
  ]));
  assert.equal(elections.length, 3);
  assert.deepEqual(elections[0].elected, []);
  assert.equal(elections[0].note, 'Candidata não eleita');
  assert.deepEqual(elections[1].elected, [{ name: 'Pessoa Exemplo Um', role: 'Membro' }, { name: 'Pessoa Dois (PSD)', role: 'Efetivo' }]);
  assert.equal(elections[1].date, '2026-04-16');
  assert.equal(elections[1].url, 'https://data.dre.pt/x');
  assert.equal(elections[2].date, null);
  assert.equal(unreadable.length, 1);
  assert.match(unreadable[0].why, /DataEntrada/);
  assert.equal(new Set(elections.map(e => e.id)).size, 3);
});

test('plenário: a file without the list stops the run', () => {
  assert.throws(() => plenaryEvents({ Audicoes: [] }), /AtividadesGerais/);
});
