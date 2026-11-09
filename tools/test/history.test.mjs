import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deputyIdsOf, historyFiles } from '../lib/history-files.mjs';
import { PULSE_VERSION, pulse } from '../lib/pulse.mjs';

const fact = value => ({ value, src: { source: 's', field: 'f' } });
const vote = (o = {}) => ({ kind: 'lei', result: fact('Aprovado'), finalResult: null, unanimous: false, duplicateOf: null, ...o });

const day = {
  'votes.json': {
    legislature: 'XVII',
    votes: [
      vote(), vote({ result: fact('Rejeitado'), kind: 'recomendacao' }), vote({ unanimous: true, finalResult: fact('Aprovado') }),
      vote({ duplicateOf: '1' }) // recorded twice: counts once
    ]
  },
  'parties.json': { generatedAt: '2026-10-27T05:00:00Z', parties: [{ code: 'PSD', inParliament: true, seats: fact(89) }, { code: 'XX', inParliament: false, seats: fact(0) }] },
  'deputies.json': { deputies: [{ id: '7', party: fact('PSD'), district: fact('Lisboa'), status: fact('Efetivo') }] },
  'deputados/7.json': { initiatives: ['1', '2'], speeches: [{}], questions: [], hearings: [{}, {}, {}], votos: [], trips: [{}], dissent: [], rapporteur: { initiatives: [{}] } },
  'percurso.json': { routes: { lei: ['entrada', 'comissao', 'generalidade'] }, initiatives: { 1: { r: 'lei', e: [['d', 'x', 0, []], ['d', 'y', 2, []], ['d', 'z', 1, []]] }, 2: { r: 'lei', e: [['d', 'x', 0, []]] } } },
  'influencia.json': {
    audicoes: [{ ini: ['10'] }], audiencias: [], opinions: [{ ini: '11' }],
    consultations: [{ ini: '12', from: '2026-10-20', to: '2026-10-30' }, { ini: '13', from: '2026-09-01', to: '2026-09-30' }]
  },
  'concursos.json': { asOf: '2026-10-27', rows: [{ price: 0.1 }, { price: 0.2 }] }
};
const read = rel => day[rel] ?? null;

test('pulse: counts each vote once, seats of parties in Parliament only, stage = furthest reached', () => {
  const p = pulse(read, { date: '2026-10-27', deputyIds: ['7'] });
  assert.equal(p.version, PULSE_VERSION);
  assert.deepEqual(p.parlamento.votes, { total: 3, approved: 2, rejected: 1, unanimous: 1, laws: 2, recommendations: 1, finalApproved: 1, finalRejected: 0 });
  assert.deepEqual(p.parlamento.seats, { PSD: 89 });
  assert.deepEqual(p.parlamento.stages, { 'lei:entrada': 1, 'lei:generalidade': 1 });
});

test('pulse: a deputy row joins deputies.json and deputados/<id>.json', () => {
  const p = pulse(read, { date: '2026-10-27', deputyIds: ['7'] });
  assert.deepEqual(p.deputados['7'], { party: 'PSD', district: 'Lisboa', status: 'Efetivo', initiatives: 2, speeches: 1, questions: 0, hearings: 3, votos: 0, trips: 1, dissent: 0, rapporteur: 1 });
});

test('pulse: open consultations on the day itself; laws with input counted once', () => {
  const p = pulse(read, { date: '2026-10-27', deputyIds: [] });
  assert.equal(p.influencia.consultationsOpen, 1);
  assert.equal(p.influencia.lawsWithInput, 4);
  assert.equal(p.financas.tendersOpen.price, 0.3); // to the cent, not 0.30000000000000004
});

test('pulse: a file missing that day leaves its block null, never zero', () => {
  const p = pulse(rel => (rel === 'votes.json' || rel === 'parties.json' ? day[rel] : null), { date: '2026-10-27' });
  assert.equal(p.parlamento.parties, null);
  assert.equal(p.parlamento.contested, null);
  assert.equal(p.influencia, null);
  assert.equal(p.financas, null);
  assert.equal(p.deputados, null);
});

test('pulse: contract totals from derived/categorias.json; an old day falls back to contratos/<year>.json', () => {
  const cat = { total: [{ year: 2025, contracts: 10, euros: 1000.5, direct: 4, directEuros: 300 }] };
  const now = pulse(rel => (rel === 'derived/categorias.json' ? cat : null), { date: '2026-11-01' });
  assert.deepEqual(now.financas.contratos, { 2025: { count: 10, total: 1000.5, noTenderCount: 4, noTenderTotal: 300 } });
  const old = { 'contratos/index.json': { years: [2025] }, 'contratos/2025.json': { count: 9, total: 900, noTender: { count: 3, amount: 200 } } };
  const then = pulse(rel => old[rel] ?? null, { date: '2026-10-01' });
  assert.deepEqual(then.financas.contratos, { 2025: { count: 9, total: 900, noTenderCount: 3, noTenderTotal: 200 } });
});

test('history files: named files, the deputies folder and derived/; left-out files stay out; missing ones listed', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-history-'));
  const data = path.join(root, 'data'), derived = path.join(root, 'derived');
  for (const rel of ['parties.json', 'votes.json', 'summary.json', 'glossary.json', 'archive.json', 'history.json', 'deputados/7.json', 'contratos/2026.json', 'raw/x.json'])
    fs.mkdirSync(path.dirname(path.join(data, rel)), { recursive: true }), fs.writeFileSync(path.join(data, rel), '{}');
  fs.mkdirSync(path.join(derived, 'entidades'), { recursive: true });
  fs.writeFileSync(path.join(derived, 'fundos.json'), '{}');
  fs.writeFileSync(path.join(derived, 'entidades', '1.json'), '{}');
  const { files, missing } = historyFiles(data, derived);
  // contratos/ (the retired contracts.mjs) is no longer kept, even when an old folder is still there.
  assert.deepEqual(files.map(f => f.rel), ['deputados/7.json', 'derived/fundos.json', 'parties.json', 'votes.json']);
  assert.ok(missing.includes('activity.json') && missing.includes('derived/barometro.json'));
  assert.deepEqual(deputyIdsOf(files.map(f => f.rel)), ['7']);
  fs.rmSync(path.join(data, 'votes.json'));
  assert.throws(() => historyFiles(data, derived), /votes\.json/);
  fs.rmSync(root, { recursive: true, force: true });
});
