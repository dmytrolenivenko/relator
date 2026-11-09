import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMITTEE_VOTE_RULE, PHASES, ROUTES, STAGE_RULE, phaseStage, stageOf } from '../lib/stages.mjs';

const ev = (Fase, DataFase, ...votes) => ({ Fase, DataFase, Votacao: votes.map(([id, resultado, detalhe]) => ({ id, resultado, detalhe })) });
const ini = (IniDescTipo, ...IniEventos) => ({ IniDescTipo, IniEventos });

test('a law from filing to the Diário da República: every stage, published', () => {
  const s = stageOf(ini('Proposta de Lei',
    ev('Entrada', '2025-07-18'), ev('Admissão', '2025-07-22'), ev('Baixa comissão distribuição inicial generalidade', '2025-07-22'),
    ev('Votação na generalidade', '2025-09-30', [1, 'Aprovado', 'A Favor: PSD']), ev('Baixa comissão especialidade', '2025-09-30'),
    ev('Votação final global', '2025-12-19', [2, 'Aprovado', 'A Favor: PSD']), ev('Envio para promulgação', '2025-12-19'),
    ev('Promulgação', '2025-12-29'), ev('Envio INCM', '2026-01-02'), ev('Lei (Publicação DR)', '2026-01-06')));
  assert.equal(s.route, 'lei');
  assert.equal(s.at, 'publicada');
  assert.equal(s.index, ROUTES.lei.length - 1);
  assert.equal(s.end, 'publicada');
  assert.equal(s.label, 'Publicada no Diário da República');
  assert.equal(s.date, '2026-01-06');
});

test('rejected at the first-reading vote ends there; a later approval does not count as rejected', () => {
  const r = stageOf(ini('Projeto de Lei', ev('Entrada', '2026-09-18'), ev('Votação na generalidade', '2026-09-30', [7, 'Rejeitado', 'Contra: PSD'])));
  assert.deepEqual([r.end, r.label, r.at, r.date], ['rejeitada', 'Rejeitada na generalidade', 'generalidade', '2026-09-30']);
  const a = stageOf(ini('Projeto de Lei', ev('Entrada', '2025-06-03'), ev('Votação na generalidade', '2025-07-11', [8, 'Aprovado', 'x']),
    ev('Baixa comissão especialidade', '2025-07-11')));
  assert.deepEqual([a.end, a.label, a.at], [null, 'Em especialidade', 'especialidade']);
});

test('the stage is the furthest reached, even when a later date has an earlier stage', () => {
  const s = stageOf(ini('Projeto de Lei', ev('Entrada', '2025-01-01'), ev('Votação na generalidade', '2025-02-01', [1, 'Aprovado', 'x']),
    ev('Baixa comissão especialidade', '2025-02-01'), ev('Parecer da ALRAA', '2025-03-01')));
  assert.equal(s.at, 'especialidade');
  assert.equal(s.events.at(-1).stage, 'comissao');
});

test('a resolution has no President: its votes fold into one "Votação" stage', () => {
  assert.equal(phaseStage('Votação final global', 'resolucao'), 'votacao');
  assert.equal(phaseStage('Baixa comissão especialidade', 'resolucao'), 'votacao');
  assert.equal(phaseStage('Envio para Ratificação / Assinatura', 'tratado'), 'presidente');
  assert.equal(phaseStage('Baixa comissão para discussão', 'deliberacao'), 'entrada');
  const s = stageOf(ini('Projeto de Resolução', ev('Entrada', '2026-09-21'), ev('Votação na generalidade', '2026-09-25', [3, 'Aprovado', 'x'])));
  assert.deepEqual([s.route, s.at, s.label], ['resolucao', 'votacao', 'Aprovada na generalidade']);
});

test('a repeated record (same phase, date and votes) counts once; a different vote on the same day stays', () => {
  const s = stageOf(ini('Proposta de Lei', ev('Entrada', '2025-06-25'),
    ev('Votação na generalidade', '2025-10-28', [1, 'Aprovado', 'A Favor: PSD']), ev('Votação na generalidade', '2025-10-28', [1, 'Aprovado', 'A Favor: PSD']),
    ev('Votação na generalidade', '2025-10-28', [2, 'Aprovado', 'A Favor: CH'])));
  assert.equal(s.events.length, 3);
});

test('President: vetoed, promulgated or waiting, from the last phase', () => {
  const base = [ev('Entrada', '2025-01-01'), ev('Votação final global', '2025-02-01', [1, 'Aprovado', 'x']), ev('Envio para promulgação', '2025-02-02')];
  assert.equal(stageOf(ini('Proposta de Lei', ...base)).label, 'No Presidente da República');
  assert.equal(stageOf(ini('Proposta de Lei', ...base, ev('Veto (Publicação)', '2025-03-01'))).label, 'Vetada pelo Presidente');
  assert.equal(stageOf(ini('Proposta de Lei', ...base, ev('Promulgação', '2025-03-01'))).label, 'Promulgada');
  assert.equal(stageOf(ini('Proposta de Lei', ...base, ev('Promulgação', '2025-03-01'), ev('Envio INCM', '2025-03-03'))).label, 'A aguardar publicação');
});

test('withdrawn and not admitted end the route; lapsing only when the legislature ended', () => {
  assert.equal(stageOf(ini('Projeto de Lei', ev('Entrada', '2025-01-01'), ev('Retirada da iniciativa', '2025-02-01'))).end, 'retirada');
  assert.equal(stageOf(ini('Projeto de Lei', ev('Entrada', '2025-01-01'), ev('Não admissão', '2025-01-02'))).end, 'nao-admitida');
  const open = ini('Projeto de Lei', ev('Entrada', '2025-01-01'), ev('Baixa comissão distribuição inicial generalidade', '2025-01-02'));
  assert.equal(stageOf({ ...open, DataFimleg: '2026-09-15' }).end, null);
  assert.equal(stageOf(open, { legislatureEnded: true }).end, 'caducada');
});

test('an unknown phase name keeps its name, has no stage, does not move the stage, and is reported', () => {
  const s = stageOf(ini('Projeto de Lei', ev('Entrada', '2025-01-01'), ev('Fase  nova\n do Parlamento', '2025-05-01')));
  assert.equal(s.at, 'entrada');
  assert.deepEqual(s.unknown, ['Fase nova do Parlamento']);
  assert.equal(s.events[1].stage, null);
  assert.equal(phaseStage('  votação NA generalidade '), 'generalidade');
});

test('the published rule names every phase and every route', () => {
  for (const names of Object.values(PHASES)) for (const n of names) assert.ok(STAGE_RULE.includes(`"${n}"`), n);
  const all = Object.values(PHASES).flat();
  assert.equal(new Set(all).size, all.length, 'a phase in two stages');
});

test('committee votes sit on their phase, apart from plenary votes, and never end the route', () => {
  const com = (Nome, ...Votacao) => ({ Nome, Votacao });
  const baixa = { Fase: 'Baixa comissão especialidade', DataFase: '2025-10-29', Comissao: [com('Comissão de Saúde  ', {
    id: 9, resultado: 'Rejeitado', detalhe: 'A Favor: <I>PS</I><BR>Contra:<I>PSD</I>', unanime: null, data: '2025-11-05', descricao: ' Artigo 2.º ' })] };
  const s = stageOf(ini('Projeto de Lei', ev('Entrada', '2025-10-01'), ev('Votação na generalidade', '2025-10-28', [1, 'Aprovado', 'A Favor: PSD']), baixa));
  assert.equal(s.end, null, 'a rejected committee vote does not reject the initiative');
  assert.equal(s.label, 'Em especialidade');
  const e = s.events.find(x => x.fase === 'Baixa comissão especialidade');
  assert.deepEqual(e.votes, []);
  assert.deepEqual(e.committee, [{ id: '9', result: 'Rejeitado', line: 'A Favor: <I>PS</I><BR>Contra:<I>PSD</I>', unanime: false,
    committee: 'Comissão de Saúde', description: 'Artigo 2.º', date: '2025-11-05' }]);
  assert.deepEqual(s.events.find(x => x.fase === 'Votação na generalidade').committee, []);
  // The file repeats a phase once per committee, each with its own vote: none is dropped as a repeat; a bare repeat still is.
  const twice = stageOf(ini('Proposta de Lei', ev('Entrada', '2025-10-01'),
    { Fase: 'Baixa comissão distribuição inicial generalidade', DataFase: '2025-10-09', Comissao: [com('A', { id: 1, resultado: 'Aprovado' })] },
    { Fase: 'Baixa comissão distribuição inicial generalidade', DataFase: '2025-10-09', Comissao: [com('B', { id: 2, resultado: 'Aprovado', data: null })] },
    ev('Baixa comissão distribuição inicial generalidade', '2025-10-09'), ev('Baixa comissão distribuição inicial generalidade', '2025-10-09')));
  assert.deepEqual(twice.events.map(x => x.committee.map(v => `${v.committee}:${v.id}:${v.date}`).join()), ['', 'A:1:2025-10-09', 'B:2:2025-10-09', '']);
  assert.match(COMMITTEE_VOTE_RULE, /Comissao\[\]\.Votacao\[\]/);
});
