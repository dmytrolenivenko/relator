import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KEEP_DAYS, deputiesOf, diffEvents, indexOf, itemText, partyText, seenKeys } from '../lib/events.mjs';

/*
 * The events of «Seguir» (tools/events.mjs, lib/events.mjs, docs/ToDo/plano-seguir-email.md §4): a fixed yesterday/today
 * pair gives exactly these events; a day where only the times moved gives none; a phase the stage rule cannot read gives
 * none and is listed; nothing reported once is reported again; no person is in the file.
 */
const ORDER = ['PSD', 'CH', 'PS'];
const stage = (label, i, n = 7, end = null, date = '2026-12-10') => ({ label, end, i, n, date });
const ini = (id, o = {}) => ({
  iniId: id, type: 'Projeto de Lei', number: `${id}/XVII`, title: `Título ${id}`, entrada: '2026-12-01',
  url: `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${id}`,
  authors: { groups: ['PS'], other: 'Grupos Parlamentares', committee: null, deputies: [{ id: '9', name: 'Uma Deputada' }], signers: ['9'] },
  themeId: '8456', stage: stage('Na comissão', 1), ...o
});
const route = (...e) => ({ r: 'lei', e });
const phase = (date, fase, index, votes = []) => [date, fase, index, votes];
const day = ({ activity = {}, percurso = {}, generatedAt = '2026-12-14T05:00:00Z' } = {}) => ({
  activity: { generatedAt, legislature: 'XVII', themes: [{ id: '8456', name: 'Comissão de Saúde ' }], initiatives: activity },
  percurso: { generatedAt, parties: ORDER, initiatives: percurso, sources: [{ id: 'ar-iniciativas:abc', sha256: 'abc', url: 'https://app.parlamento.pt/x' }] }
});

const yesterday = day({
  activity: { 1: ini('1'), 2: ini('2', { stage: stage('Em especialidade', 3) }), 3: ini('3', { stage: stage('Na generalidade', 2) }), 4: ini('4') },
  percurso: {
    1: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-02', 'Baixa comissão para discussão', 1)),
    2: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-05', 'Baixa comissão especialidade', 3)),
    3: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-09', 'Discussão generalidade', 2)),
    4: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-02', 'Baixa comissão para discussão', 1))
  }
});
const today = day({
  generatedAt: '2026-12-15T05:00:00Z',
  activity: {
    1: ini('1', { stage: stage('Na generalidade', 2) }),                                     // stage moved: fase
    2: ini('2', { stage: stage('Publicada no Diário da República', 6, 7, 'publicada') }),   // route ended: fim
    3: ini('3', { stage: stage('Aprovada na generalidade', 2) }),                            // label changed in the stage, with a vote
    4: ini('4'),                                                                             // only a phase nobody can read
    5: ini('5', { authors: { groups: ['CH', 'PSD'], other: 'Grupos Parlamentares', committee: null, deputies: [], signers: [] } }) // new: nova
  },
  percurso: {
    1: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-02', 'Baixa comissão para discussão', 1), phase('2026-12-14', 'Discussão generalidade', 2)),
    2: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-05', 'Baixa comissão especialidade', 3), phase('2026-12-14', 'Lei (Publicação DR)', 6)),
    3: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-09', 'Discussão generalidade', 2),
      phase('2026-12-14', 'Votação na generalidade', 2, [['900', 'Aprovado', 'FCA', 0], ['901', 'Rejeitado', null, 1]])),
    4: route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-02', 'Baixa comissão para discussão', 1), phase('2026-12-14', 'Fase com nome novo', -1)),
    5: route(phase('2026-12-14', 'Entrada', 0))
  }
});

test('events: a fixed yesterday/today pair gives exactly these events', () => {
  const { items, parties, unreadable, note } = diffEvents(yesterday, today);
  assert.equal(note, null);
  assert.deepEqual(items.map(i => [i.k, i.ini, i.t]), [
    ['fim', '2', 'publicada no Diário da República'],
    ['fase', '1', 'na generalidade · etapa 3 de 7'],
    ['fase', '3', 'aprovada na generalidade · etapa 3 de 7'],
    ['nova', '5', 'nova iniciativa · CH e PSD']
  ]);
  const three = items.find(i => i.ini === '3');
  assert.deepEqual(three.votes.map(v => [v.id, v.fase, v.result, v.pos, v.unanime]), [['900', 'Votação na generalidade', 'Aprovado', 'FCA', false], ['901', 'Votação na generalidade', 'Rejeitado', null, true]]);
  assert.equal(three.com, 'Comissão de Saúde');
  assert.equal(three.url, 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=3');
  assert.deepEqual(items.find(i => i.ini === '5').groups, ['CH', 'PSD']);
  // Per party: the line's letter, and a unanimous vote with no line as «por unanimidade».
  assert.deepEqual(parties.PSD, { n: 2, F: 1, U: 1, votes: [['3', '900', 'F'], ['3', '901', 'U']], t: 'PSD em 2 votações: 1 a favor, 1 por unanimidade' });
  assert.equal(parties.CH.t, 'CH em 2 votações: 1 contra, 1 por unanimidade');
  assert.equal(parties.PS.t, 'PS em 2 votações: 1 abstenção, 1 por unanimidade');
  assert.deepEqual(unreadable, [{ ini: '4', fase: 'Fase com nome novo', date: '2026-12-14', why: 'fase que a regra das etapas não conhece' }]);
});

test('events: only generatedAt moved → no event', () => {
  const again = structuredClone(yesterday);
  again.activity.generatedAt = again.percurso.generatedAt = '2026-12-15T05:00:00Z';
  assert.deepEqual(diffEvents(yesterday, again), { items: [], parties: {}, unreadable: [], note: null });
});

test('events: a renamed phase is unreadable and makes no event; a stage that moved back neither', () => {
  const t = structuredClone(yesterday);
  // Parliament renamed «Baixa comissão especialidade» (the furthest known phase of 2): the rule no longer reads it, the stage falls back.
  t.percurso.initiatives['2'] = route(phase('2026-12-01', 'Entrada', 0), phase('2026-12-05', 'Baixa à comissão (especialidade)', -1));
  t.activity.initiatives['2'] = ini('2', { stage: stage('Deu entrada', 0) });
  const { items, unreadable } = diffEvents(yesterday, t);
  assert.deepEqual(items, []);
  assert.deepEqual(unreadable.map(u => [u.ini, u.why]), [['2', 'fase que a regra das etapas não conhece'], ['2', 'a etapa recuou (Em especialidade → Deu entrada)']]);
});

test('events: what an earlier day reported is not reported again (a day whose data was not committed)', () => {
  const first = diffEvents(yesterday, today);
  const seen = seenKeys([{ items: first.items }]);
  const second = diffEvents(yesterday, today, { seen });
  assert.deepEqual(second.items, []);
  assert.deepEqual(second.parties, {});
  // A new vote on an item already reported is still news, as a vote.
  const later = structuredClone(today);
  later.percurso.initiatives['3'].e.push(phase('2026-12-16', 'Votação final global', 4, [['902', 'Aprovado', 'FFC', 0]]));
  const third = diffEvents(yesterday, later, { seen });
  assert.deepEqual(third.items.map(i => [i.k, i.ini, i.t, i.votes.map(v => v.id)]), [['voto', '3', 'votação final global: aprovado', ['902']]]);
  assert.equal(third.parties.PS.t, 'PS votou contra');
});

test('events: no earlier copy or a new legislature → nothing is news', () => {
  assert.equal(diffEvents(null, today).items.length, 0);
  const next = structuredClone(today);
  next.activity.legislature = 'XVIII';
  const r = diffEvents(yesterday, next);
  assert.equal(r.items.length, 0);
  assert.match(r.note, /legislatura nova/);
});

test('events: the words (one vote, a burst, results counted)', () => {
  assert.equal(partyText('PS', { n: 1, C: 1 }), 'PS votou contra');
  assert.equal(partyText('PS', { n: 1, A: 1 }), 'PS absteve-se');
  assert.equal(partyText('PS', { n: 30, F: 22, C: 6, A: 2 }), 'PS em 30 votações: 22 a favor, 6 contra, 2 abstenções');
  const votes = [['Rejeitado'], ['Rejeitado'], ['Aprovado']].map(([result], i) => ({ id: String(i), fase: 'Votação na especialidade', result }));
  assert.equal(itemText({ k: 'voto', votes }), '3 votações: 2 rejeitadas, 1 aprovada');
  assert.equal(itemText({ k: 'fase', stage: stage('A aguardar publicação', 6), votes: [] }), 'a aguardar publicação · etapa 7 de 7');
  assert.equal(itemText({ k: 'nova', by: 'Governo', votes: [] }), 'nova iniciativa · Governo');
});

// Owner, 29-12-2026 (plano-cofre-tres-partes.md 1b): deputies can be followed. A person enters an event only as a deputy who signed
// a new initiative, by the official id; the day file names those ids (deputiesOf), nothing else about anyone.
test('events: a new initiative lists its signers by id only; the day file names them, nobody else', () => {
  const { items } = diffEvents(yesterday, today);
  for (const it of items) {
    assert.deepEqual(Object.keys(it).sort(), ['by', 'com', 'deps', 'groups', 'ini', 'k', 'ref', 'stage', 't', 'title', 'url', 'votes']);
    assert.doesNotMatch(JSON.stringify(it), /Uma Deputada|signers|deputies/);
    for (const id of it.deps) assert.match(id, /^\d+$/);
    if (it.k !== 'nova') assert.deepEqual(it.deps, []);
  }
  assert.ok(items.some(it => it.k === 'nova'), 'the fixture has a new initiative');
  const signed = [{ k: 'nova', deps: ['9', '77'] }, { k: 'voto', deps: [] }];
  assert.deepEqual(deputiesOf(signed, { 9: 'Uma Deputada', 8: 'Outro Deputado' }), { 9: 'Uma Deputada' });
});

test('events: the index keeps the last 90 days, newest first', () => {
  const { keep, drop } = indexOf([{ day: '2026-09-25' }, { day: '2026-12-15' }, { day: '2026-09-26' }, { day: '2026-12-01' }], '2026-12-24');
  assert.equal(KEEP_DAYS, 90);
  assert.deepEqual(keep.map(d => d.day), ['2026-12-15', '2026-12-01', '2026-09-26']);
  assert.deepEqual(drop, ['2026-09-25']);
});

test('events.mjs: writes the day file and the index; a second run the same day keeps what the first wrote', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'relator-events-'));
  try {
    const write = (dir, d) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'activity.json'), JSON.stringify(d.activity)); fs.writeFileSync(path.join(dir, 'percurso.json'), JSON.stringify(d.percurso)); };
    write(path.join(tmp, 'a'), yesterday); write(path.join(tmp, 'b'), today);
    const out = path.join(tmp, 'events');
    const run = (prev, now) => spawnSync(process.execPath, [path.resolve(import.meta.dirname, '../events.mjs'), '--prev', path.join(tmp, prev), '--today', path.join(tmp, now), '--day', '2026-12-15', '--out', out], { encoding: 'utf8' });
    const r1 = run('a', 'b');
    assert.equal(r1.status, 0, r1.stderr);
    const file = JSON.parse(fs.readFileSync(path.join(out, '2026-12-15.json'), 'utf8'));
    assert.equal(file.items.length, 4);
    assert.equal(file.basis.today.source, 'ar-iniciativas:abc');
    assert.ok(!('sources' in file), 'no `sources` key: run.mjs keeps only the raw copies the published files cite');
    // Same day, nothing new (yesterday is now today's copy): the file stays as it was.
    const r2 = run('b', 'b');
    assert.equal(r2.status, 0, r2.stderr);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, '2026-12-15.json'), 'utf8')), file);
    const index = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8'));
    assert.deepEqual(index.days, [{ day: '2026-12-15', at: file.generatedAt, n: 4 }]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
