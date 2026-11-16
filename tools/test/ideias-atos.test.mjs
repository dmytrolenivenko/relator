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

test('actsFrom: a bill that passed and awaits publication is «em curso», not a stop (the 16 Nov 2026 failure)', () => {
  for (const label of ['A aguardar publicação', 'Promulgada', 'Vetada pelo Presidente', 'Aprovada na generalidade', 'Aprovada na nova votação do decreto']) {
    const [a] = actsFrom([rec({ stage: { label } })]);
    assert.equal(a.outcome, 'curso', label);
  }
  // Still refused on purpose: these need the owner's decision on where they belong.
  for (const label of ['Retirada', 'Não admitida', 'Caducou com o fim da legislatura']) {
    assert.throws(() => actsFrom([rec({ stage: { label } })]), new RegExp(label));
  }
});

test('actsFrom: every label stageOf gives a voted bill is placed in OUTCOME (or ends in a way refused on purpose)', async () => {
  const { stageOf } = await import('../lib/stages.mjs');
  const ev = (Fase, DataFase, resultado) => ({ Fase, DataFase, Votacao: resultado ? [{ id: Fase + DataFase, resultado }] : [] });
  const bills = [
    [ev('Votação na generalidade', '2026-01-01', 'Aprovado')],
    [ev('Votação final global', '2026-01-01', 'Aprovado')],
    [ev('Votação final global', '2026-01-01', 'Aprovado'), ev('Envio para promulgação', '2026-02-01')],
    [ev('Votação final global', '2026-01-01', 'Aprovado'), ev('Publicação - Decreto (DR)', '2026-03-01')],
    [ev('Votação na generalidade', '2026-01-01', 'Rejeitado')]
  ];
  for (const IniEventos of bills) {
    const s = stageOf({ IniDescTipo: 'Projeto de Lei', IniEventos });
    assert.ok(OUTCOME[s.label], `stages.mjs gives «${s.label}» (${IniEventos.map(e => e.Fase).join(' > ')}) but OUTCOME does not place it`);
  }
});

test('actsFrom: newest first, then by id; a row without a date or title is left out', () => {
  const acts = actsFrom([
    rec({ iniId: '5', dates: { entrada: '2026-01-01' } }), rec({ iniId: '9', dates: { entrada: '2026-05-01' } }),
    rec({ iniId: '7', dates: { entrada: '2026-05-01' } }), rec({ iniId: '8', dates: {} }), rec({ iniId: '6', title: { value: ' ' } })
  ]);
  assert.deepEqual(acts.map(a => a.id), ['7', '9', '5']);
});
