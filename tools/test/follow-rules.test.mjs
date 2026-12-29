import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

/*
 * «Seguir» in the browser (web/src/app/core/reader/follow-rules.ts, plan docs/ToDo/plano-seguir-email.md F2): an old saved list
 * (companies and bodies, relator.follow.v1) keeps working; a list holds only well-formed follows; each follow gets the lines of the
 * day's events that are its own, "novo" after the last visit.
 */
const R = await importTs('src/app/core/reader/follow-rules.ts');

test('follow: a list saved before every kind existed (companies and bodies, { nif, name }) reads as entidade follows', () => {
  assert.deepEqual(R.readFollows({ follows: [{ nif: '500100144', name: 'Câmara' }, { nif: '12', name: 'not a NIF' }], seen: 'x' }),
    [{ kind: 'entidade', ref: '500100144', name: 'Câmara' }]);
});

test('follow: only well-formed follows, each once, at most FOLLOW_MAX', () => {
  const list = R.readFollows({ follows: [
    { kind: 'partido', ref: 'PS', name: 'Partido Socialista', at: '2026-12-24T10:00:00Z' }, { kind: 'partido', ref: 'PS', name: 'twice' },
    { kind: 'partido', ref: 'ps; drop', name: 'x' }, { kind: 'iniciativa', ref: '377352', name: 'Orçamento' }, { kind: 'tema', ref: 'social', name: 'Saúde e social' },
    { kind: 'tema', ref: 'nope', name: 'x' }, { kind: 'deputado', ref: '1517', name: 'Um Deputado' }, { kind: 'deputado', ref: 'abc', name: 'x' }, null, 'x'
  ] });
  assert.deepEqual(list.map(f => `${f.kind}:${f.ref}`), ['partido:PS', 'iniciativa:377352', 'tema:social', 'deputado:1517']);
  assert.equal(list[0].at, '2026-12-24T10:00:00Z');
  const many = R.readFollows({ follows: Array.from({ length: 250 }, (_, i) => ({ kind: 'iniciativa', ref: String(i + 1), name: 'x' })) });
  assert.equal(many.length, R.FOLLOW_MAX);
  // A tampered list loses only its odd entries, never the whole list.
  assert.deepEqual(R.readFollows({ follows: [{ kind: '__proto__', ref: 'x' }, { kind: 'toString', ref: 'x' }, { kind: 'tema', ref: 'ambiente', name: 'Ambiente' }] }).map(f => f.ref), ['ambiente']);
});

const item = (o) => ({ k: 'voto', ini: '1', ref: 'Projeto de Lei 1/XVII', title: 'Título 1', url: 'https://parlamento.pt/1', groups: ['PS'], by: 'PS', com: null, stage: null, votes: [], t: 'x', ...o });
const days = [
  { day: '2026-12-15', generatedAt: '2026-12-15T05:30:00Z', items: [
    item({ ini: '1', k: 'fase', t: 'aprovada na generalidade · etapa 3 de 7', com: 'Comissão de Saúde ', votes: [{ id: '9', fase: 'Votação na generalidade', result: 'Aprovado', pos: 'FC', unanime: false }] }),
    item({ ini: '2', k: 'nova', t: 'nova iniciativa · CH', groups: ['CH'], title: 'Título 2', com: 'Comissão de Saúde' }),
    item({ ini: '3', k: 'fim', t: 'publicada no Diário da República', groups: ['PS'], title: 'Título 3', com: 'Comissão de Defesa Nacional' })
  ], parties: { PS: { n: 1, votes: [['1', '9', 'F']], t: 'PS votou a favor' }, CH: { n: 1, votes: [['1', '9', 'C']], t: 'CH votou contra' } } },
  { day: '2026-12-10', generatedAt: '2026-12-10T05:30:00Z', items: [item({ ini: '1', k: 'fase', t: 'na comissão · etapa 2 de 7' })],
    parties: { PS: { n: 3, votes: [], t: 'PS em 3 votações: 2 a favor, 1 contra' } } }
];

test('follow: each follow gets its own lines of the events, newest day first, "novo" after the last visit', () => {
  const follows = [{ kind: 'partido', ref: 'PS', name: 'PS' }, { kind: 'partido', ref: 'CH', name: 'CH' }, { kind: 'iniciativa', ref: '1', name: 'Lei 1' }, { kind: 'tema', ref: 'social', name: 'Saúde e social' }, { kind: 'entidade', ref: '500100144', name: 'Câmara' }];
  const m = R.linesFor(days, follows, '2026-12-12T00:00:00Z');
  const txt = k => (m.get(k) ?? []).map(l => [l.day, l.novo, l.text, l.ini]);
  assert.deepEqual(txt('partido:PS'), [['2026-12-15', true, 'PS votou a favor: Título 1', '1'], ['2026-12-10', false, 'PS em 3 votações: 2 a favor, 1 contra', null]]);
  // A new initiative of a followed party is that party's line too.
  assert.deepEqual(txt('partido:CH'), [['2026-12-15', true, 'CH votou contra: Título 1', '1'], ['2026-12-15', true, 'Título 2: nova iniciativa · CH', '2']]);
  // The law's own row: the change without its title.
  assert.deepEqual(txt('iniciativa:1'), [['2026-12-15', true, 'aprovada na generalidade · etapa 3 de 7', '1'], ['2026-12-10', false, 'na comissão · etapa 2 de 7', '1']]);
  // A theme: new initiatives and votes in its committees (a route that ended with no vote is the law's followers' news, not the theme's).
  assert.deepEqual(txt('tema:social'), [['2026-12-15', true, 'Título 1: aprovada na generalidade · etapa 3 de 7', '1'], ['2026-12-15', true, 'Título 2: nova iniciativa · CH', '2']]);
  assert.equal(m.get('entidade:500100144'), undefined);
  assert.equal(m.get('partido:PS')[0].url, 'https://parlamento.pt/1');
});

test('follow: no last visit → nothing is "novo"', () => {
  const m = R.linesFor(days, [{ kind: 'partido', ref: 'PS', name: 'PS' }], '');
  assert.ok(m.get('partido:PS').every(l => !l.novo));
});

test('follow: the days a page loads are the index\'s last 30 days', () => {
  const index = { days: [{ day: '2026-12-20' }, { day: '2026-11-20' }, { day: '2026-11-25' }, { day: '2026-12-01' }] };
  assert.deepEqual(R.daysToLoad(index, '2026-12-24'), ['2026-12-20', '2026-12-01', '2026-11-25']);
  assert.deepEqual(R.daysToLoad(null, '2026-12-24'), []);
});

// Owner, 29-12-2026 (plano-cofre-tres-partes.md 1b): a followed deputy sees every new initiative they signed, and nothing else.
test('follow: a deputy gets the new initiatives they signed, by id', () => {
  const d = [{ day: '2026-12-20', generatedAt: '2026-12-20T05:30:00Z', parties: {}, deputies: { 1517: 'Um Deputado' }, items: [
    item({ ini: '4', k: 'nova', title: 'Título 4', deps: ['1517', '22'] }),
    item({ ini: '5', k: 'nova', title: 'Título 5', deps: ['22'] }),
    item({ ini: '6', k: 'voto', title: 'Título 6', deps: [] })
  ] }, { day: '2026-12-01', generatedAt: '2026-12-01T05:30:00Z', parties: {}, items: [item({ ini: '7', k: 'nova', title: 'Título 7' })] }];
  const m = R.linesFor(d, [{ kind: 'deputado', ref: '1517', name: 'Um Deputado' }], '2026-12-10T00:00:00Z');
  assert.deepEqual(m.get('deputado:1517').map(l => [l.day, l.novo, l.text, l.ini]), [['2026-12-20', true, `Título 4: ${R.DEP_SIGNED}`, '4']]);
});
