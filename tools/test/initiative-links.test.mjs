import test from 'node:test';
import assert from 'node:assert/strict';
import { JOINT_RULE, RAPPORTEUR_RULE, jointOf, rapporteursOf } from '../lib/initiative-links.mjs';

const j = (id, autor, nr, titulo, descTipo = 'Projeto de Lei') => ({ id, autor, nr, leg: 'XVII', titulo, descTipo, tipo: 'J', sel: '1' });

test('rapporteurs: as the file writes them, once per deputy and committee, in file order', () => {
  const ini = { IniId: 1, IniEventos: [
    { Fase: 'Baixa comissão distribuição inicial generalidade', Comissao: [
      { Nome: 'Comissão de Saúde ', Relatores: [{ id: '7345', nome: ' Pedro  Frazão', gp: 'CH' }] },
      { Nome: 'Comissão de Defesa Nacional', Relatores: [{ id: '8196', nome: 'Ana Martins', gp: 'CH' }, { id: null, nome: 'Sem Id', gp: 'PS' }] }
    ] },
    { Fase: 'Baixa comissão especialidade', Comissao: [{ Nome: 'Comissão de Saúde', Relatores: [{ id: '7345', nome: 'Pedro Frazão', gp: 'CH' }, { id: '1', nome: '' }] }] }
  ] };
  assert.deepEqual(rapporteursOf(ini), [
    { id: '7345', name: 'Pedro Frazão', party: 'CH', committee: 'Comissão de Saúde' },
    { id: '8196', name: 'Ana Martins', party: 'CH', committee: 'Comissão de Defesa Nacional' },
    { id: null, name: 'Sem Id', party: 'PS', committee: 'Comissão de Defesa Nacional' }
  ]);
  assert.deepEqual(rapporteursOf({ IniEventos: [{ Comissao: [{ Nome: 'X' }] }] }), []);
  assert.match(RAPPORTEUR_RULE, /nunca pelo nome/);
});

test('joint initiatives: official order, once per id, never itself, words as the file writes them', () => {
  const ini = { IniId: 315162, IniEventos: [
    { Fase: 'Discussão generalidade', IniciativasConjuntas: [j('315209', 'CH', '61', 'Restringe as normas\n\n'), j('315224', 'BE', '68', 'Outra'), j('315162', 'Governo', '3', 'A própria')] },
    { Fase: 'Votação na especialidade', IniciativasConjuntas: [j('315224', 'BE', '68', 'Outra'), j('315075', 'PSD, CDS-PP', '23', 'Recomenda', 'Projeto de Resolução')] }
  ] };
  assert.deepEqual(jointOf(ini), [
    { id: '315209', author: 'CH', type: 'Projeto de Lei', number: '61/XVII', title: 'Restringe as normas' },
    { id: '315224', author: 'BE', type: 'Projeto de Lei', number: '68/XVII', title: 'Outra' },
    { id: '315075', author: 'PSD, CDS-PP', type: 'Projeto de Resolução', number: '23/XVII', title: 'Recomenda' }
  ]);
  assert.deepEqual(jointOf({ IniId: 1, IniEventos: [{ IniciativasConjuntas: [{ id: '', autor: 'X' }] }] }), []);
  assert.match(JOINT_RULE, /IniciativasConjuntas/);
});
