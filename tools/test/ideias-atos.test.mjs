import test from 'node:test';
import assert from 'node:assert/strict';
import { actsFrom, OUTCOME, TYPES } from '../ideias-atos.mjs';

const rec = (over = {}) => ({
  iniId: '1', type: { value: 'Projeto de Lei' }, number: '10/XVII', title: { value: '  Cria   o registo\n nacional  ' },
  authors: { names: ['PAN'] }, theme: { name: 'Comissão de Saúde ' }, dates: { entrada: '2026-03-01' },
  stage: { label: 'Rejeitada na generalidade' }, links: { official: 'https://example.test/1' }, duplicateOf: null, ...over
});

test('actsFrom: keeps laws and proposals, drops resolutions and repeated votes', () => {
  const acts = actsFrom([
    rec({ iniId: '1' }),
    rec({ iniId: '2', type: { value: 'Proposta de Lei' }, authors: { names: ['Governo'] } }),
    rec({ iniId: '3', type: { value: 'Projeto de Resolução' } }),
    rec({ iniId: '4', duplicateOf: '1' })
  ]);
  assert.deepEqual(acts.map(a => a.id).sort(), ['1', '2']);
  assert.deepEqual(TYPES, ['Projeto de Lei', 'Proposta de Lei']);
});

test('actsFrom: the title is one line, the committee is trimmed, nothing is attributed to a game party', () => {
  const [a] = actsFrom([rec()]);
  assert.equal(a.title, 'Cria o registo nacional'); assert.equal(a.committee, 'Comissão de Saúde');
  assert.deepEqual(a.authors, ['PAN']); assert.equal(a.outcome, 'rejeitada');
});

test('actsFrom: each known stage gets its outcome; an unknown stage stops the run', () => {
  assert.equal(OUTCOME['Publicada no Diário da República'], 'lei');
  assert.equal(OUTCOME['Rejeitada na votação final global'], 'rejeitada');
  assert.equal(OUTCOME['Em especialidade'], 'curso');
  assert.throws(() => actsFrom([rec({ stage: { label: 'Caducada' } })]), /Caducada/);
});

test('actsFrom: newest first, then by id; a row without a date or title is left out', () => {
  const acts = actsFrom([
    rec({ iniId: '5', dates: { entrada: '2026-01-01' } }), rec({ iniId: '9', dates: { entrada: '2026-05-01' } }),
    rec({ iniId: '7', dates: { entrada: '2026-05-01' } }), rec({ iniId: '8', dates: {} }), rec({ iniId: '6', title: { value: ' ' } })
  ]);
  assert.deepEqual(acts.map(a => a.id), ['7', '9', '5']);
});
