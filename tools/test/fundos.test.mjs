import test from 'node:test';
import assert from 'node:assert/strict';
import { biggest, executionPct, placeKey, prrByMunicipio, prrProjects, prrRecipients, projectTiming, pt2030Recipients, recipientTiming, timingCounts, topItems } from '../lib/fundos.mjs';
import { xmlText } from '../lib/xlsx.mjs';

// Synthetic rows only. 503093742 and 500000000-style NIFs: valid check digits, company ranges (5…).
const CO = '503093742', BODY = '600000001', PERSON_ID = 'XK0001';
const PRR_HEAD = ['cd_entidade', 'dt_referencia', 'nif_entidade', 'ds_entidade', 'papel_entidade', 'atividade_economica', 'localizacao_sede', 'valor_contratado', 'valor_pago', 'cd_projeto'];
const prr = (nif, role, a, p, project, name = 'Empresa X, S.A.') => [nif, '2026-10-23', nif, name, role, 84130, 'Lisboa', a, p, project];

test('F1: only final and direct beneficiaries count; the intermediary copy of the same money is not added again', () => {
  const r = prrRecipients([PRR_HEAD,
    prr(BODY, 'Beneficiário Intermediário', 1000, 400, 'P1', 'IAPMEI'),
    prr(CO, 'Beneficiário Final', 1000, 400, 'P1'),
    prr(CO, 'Beneficiário Direto', 500, 500, 'P2'),
    prr(CO, 'Fornecedor', 900, 0, 'P1')
  ]);
  assert.equal(r.totals.a, 1500);
  assert.equal(r.totals.p, 900);
  assert.equal(r.byNif.size, 1);
  assert.equal(r.byNif.get(CO).a, 1500);
  assert.equal(r.roles.get('Fornecedor'), 1);
  assert.equal(r.asOf, '2026-10-23');
});

test('F1: the same project on two rows of one NIF is one item, its amounts summed', () => {
  const r = prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 100, 50, 'P1'), prr(CO, 'Beneficiário Final', 30, 10, 'P1')]);
  const { count, top } = topItems(r.byNif.get(CO), 5);
  assert.equal(count, 1);
  assert.deepEqual([top[0].a, top[0].p], [130, 60]);
});

test('F3: anonymised ids and NIFs outside the company ranges are one line, never named; a takedown NIF too', () => {
  const r = prrRecipients([PRR_HEAD,
    prr(PERSON_ID, 'Beneficiário Final', 10, 5, 'P9'), prr('123456789', 'Beneficiário Final', 20, 20, 'P8'), prr(CO, 'Beneficiário Final', 1, 1, 'P7')
  ], { takedown: new Set([CO]) });
  assert.equal(r.byNif.size, 0);
  assert.equal(r.others.ids.size, 3);
  assert.equal(r.others.a, 31);
});

test('F4: a changed header, an amount that is not a number, or two reference days stop', () => {
  assert.throws(() => prrRecipients([['nif', ...PRR_HEAD.slice(1)]]), /header changed/);
  assert.throws(() => prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 'muito', 1, 'P1')]), /not a number/);
  const other = prr(CO, 'Beneficiário Final', 1, 1, 'P2'); other[1] = '2026-10-24';
  assert.throws(() => prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 1, 1, 'P1'), other]), /reference days/);
});

const PROJ_HEAD = ['cd_projeto', 'dt_referencia', 'ds_projeto', 'sumario', 'valor_aprovado', 'valor_pago', 'subvencoes', 'emprestimos', 'nota_final_candidatura', 'cd_investimento', 'dt_inicio', 'dt_prevista_conclusao', 'dt_efetiva_conclusao'];
// A project row as the file writes it: an unfinished project's row stops before dt_efetiva_conclusao (12 cells, not 13).
const proj = (code, approved, paid, loan, plan, end, name = 'Projeto ' + code) => {
  const r = [code, '2026-10-27', name, 'texto livre', approved, paid, approved - loan, loan, '10', 'C02-i01', '2023-01-01', plan];
  if (end) r.push(end);
  return r;
};

test('PRR projects: names, amounts and dates only for the codes asked for; timing for every code of `all`', () => {
  const r = prrProjects([PROJ_HEAD, proj('P1', 100, 40, 0, '2026-06-30', null, 'Escola nova'), proj('P2', 50, 50, 0, '2025-12-31', '2025-12-01'), proj('P3', 9, 9, 0, '2025-01-31', '2025-03-02')], new Set(['P1']), new Set(['P1', 'P3']));
  assert.deepEqual([...r.byCode.keys()], ['P1']);
  const p1 = r.byCode.get('P1');
  assert.deepEqual([p1.name, p1.investment, p1.approved, p1.paid, p1.loan, p1.plan, p1.end], ['Escola nova', 'C02-i01', 100, 40, false, '2026-06-30', null]);
  assert.deepEqual(p1.timing, { state: 'overdue', days: 119 });
  assert.deepEqual([...r.timing.keys()], ['P1', 'P3']);
  assert.deepEqual(r.timing.get('P3'), { state: 'late', days: 30 });
  assert.equal(r.asOf, '2026-10-27');
  // The totals cover the whole list, asked for or not.
  assert.deepEqual([r.totals.projects, r.totals.finished, r.totals.late, r.totals.open, r.totals.overdue], [3, 2, 1, 1, 1]);
});

test('F5: late, on time, past the planned end, still running; no planned end counts nowhere', () => {
  assert.deepEqual(projectTiming('2025-01-31', '2025-03-02', '2026-10-27'), { state: 'late', days: 30 });
  assert.deepEqual(projectTiming('2025-01-31', '2025-01-31', '2026-10-27'), { state: 'onTime', days: 0 });
  assert.deepEqual(projectTiming('2025-01-31', '2024-12-01', '2026-10-27'), { state: 'onTime', days: 0 });
  assert.deepEqual(projectTiming('2026-10-26', null, '2026-10-27'), { state: 'overdue', days: 1 });
  assert.deepEqual(projectTiming('2026-10-27', null, '2026-10-27'), { state: 'running', days: 0 });
  assert.equal(projectTiming(null, null, '2026-10-27'), null);
  assert.deepEqual(timingCounts([{ state: 'late', days: 3 }, { state: 'onTime', days: 0 }, { state: 'overdue', days: 9 }, { state: 'running', days: 0 }, null]), { finished: 2, late: 1, open: 2, overdue: 1 });
});

test('F5: a recipient counts all its projects, the ones missing from the project list nowhere', () => {
  const r = prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 100, 50, 'P1'), prr(CO, 'Beneficiário Final', 30, 10, 'P2'), prr(CO, 'Beneficiário Final', 1, 1, 'P9')]);
  const timing = new Map([['P1', { state: 'overdue', days: 5 }], ['P2', { state: 'late', days: 2 }]]);
  assert.deepEqual(recipientTiming(r.byNif.get(CO), timing), { finished: 1, late: 1, open: 1, overdue: 1 });
});

test('F6: a loan is emprestimos above zero; the loans and their amount are summed over the list', () => {
  const r = prrProjects([PROJ_HEAD, proj('P1', 100, 40, 100, '2026-06-30', null), proj('P2', 50, 50, 0, '2026-12-31', null)], new Set(['P1', 'P2']));
  assert.equal(r.byCode.get('P1').loan, true);
  assert.equal(r.byCode.get('P2').loan, false);
  assert.deepEqual([r.totals.loans, r.totals.loanEuros, r.totals.approved, r.totals.paid], [1, 100, 150, 90]);
});

test('F4: a project date that is not a day, an amount that is not a number, or two reference days stop', () => {
  assert.throws(() => prrProjects([PROJ_HEAD, proj('P1', 1, 1, 0, '31/12/2026', null)], new Set()), /date "31\/12\/2026" not read/);
  assert.throws(() => prrProjects([PROJ_HEAD, proj('P1', 'muito', 1, 0, '2026-12-31', null)], new Set()), /not a number/);
  const other = proj('P2', 1, 1, 0, '2026-12-31', null); other[1] = '2026-10-28';
  assert.throws(() => prrProjects([PROJ_HEAD, proj('P1', 1, 1, 0, '2026-12-31', null), other], new Set()), /reference days/);
  assert.throws(() => prrProjects([['cd_projeto', 'dt_referencia', 'ds_projeto']], new Set()), /header changed/);
});

test('F8: head-office names join a município by the normalised official name; Nacional, homonyms and strangers are left apart', () => {
  assert.equal(placeKey('Câmara Municipal de Angra do Heroísmo'), 'angra do heroismo');
  assert.equal(placeKey('MUNICÍPIO DE VILA DO BISPO'), 'vila do bispo');
  assert.equal(placeKey('Município de Lagoa (Açores)'), 'lagoa');
  assert.equal(placeKey('Albergaria-a-Velha'), 'albergaria a velha');
  const r = prrRecipients([PRR_HEAD,
    prr(CO, 'Beneficiário Final', 100, 50, 'P1'), prr(BODY, 'Beneficiário Final', 10, 5, 'P2'), prr(PERSON_ID, 'Beneficiário Final', 1, 1, 'P3'),
    ...[['Nacional', 7], ['Lagoa', 3], ['Vila da Praia da Vitória', 2], ['Atlântida', 1], ['Angra do Heroísmo', 4]].map(([sede, a], i) => { const x = prr(CO, 'Beneficiário Final', a, 0, 'Q' + i); x[6] = sede; return x; })
  ]);
  assert.deepEqual([...r.bySede.get('Lisboa').ids].sort(), [BODY, CO, PERSON_ID].sort());
  const j = prrByMunicipio(r.bySede, [
    { nif: '500051070', names: ['Município de Lisboa', 'MUNICIPIO DE LISBOA'] },
    { nif: '500000001', names: ['Município de Lagoa'] }, { nif: '500000002', names: ['Município de Lagoa (Açores)'] },
    { nif: '500000003', names: ['Município da Praia da Vitória'] }, { nif: '500000004', names: ['Câmara Municipal de Angra do Heroísmo'] }
  ]);
  assert.deepEqual(j.byNif.get('500051070'), { sede: 'Lisboa', contracted: 111, paid: 56, recipients: 3 });
  assert.equal(j.byNif.get('500000003').contracted, 2);
  assert.equal(j.byNif.get('500000004').contracted, 4);
  assert.equal(j.national.contracted, 7);
  assert.deepEqual(j.unattributed.map(u => [u.sede, u.why]), [['Atlântida', 'sem município'], ['Lagoa', 'dois municípios']]);
});

test('F8: two head-office names on one município stop', () => {
  const r = prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 1, 1, 'P1'), (() => { const x = prr(CO, 'Beneficiário Final', 1, 1, 'P2'); x[6] = 'LISBOA'; return x; })()]);
  assert.throws(() => prrByMunicipio(r.bySede, [{ nif: '500051070', names: ['Município de Lisboa'] }]), /two head-office names/);
});

const PT_HEAD = ['Data', 'Código da Operação', 'Nome da Operação', 'Designação do Programa', 'Nif Beneficiário', 'Nome do Beneficiário', 'Sigla do Fundo', 'Custo Total Elegível Aprovado', 'Fundo Aprovado', 'Custo Total Elegível Executado', 'Fundo Pago', 'Designação do estado da Operação'];
const pt = (code, nif, fund, a, p, ca = 2 * a, ce = 0) => [46295, code, 'Operação ' + code, 'COMPETE 2030', nif, 'Empresa Y', fund, ca, a, ce, p, 'Em Execução'];

test('F2: PT2030 sums the EU fund approved and paid by NIF; one operation paid by two funds is one item', () => {
  const r = pt2030Recipients([PT_HEAD, pt('OP1', CO, 'FEDER', 100, 40), pt('OP1', CO, 'FSE+', 50, 10), pt('OP2', CO, 'FEDER', 10, 0), pt('OP3', 'A12345678', 'FEDER', 5, 5)]);
  const x = r.byNif.get(CO);
  assert.deepEqual([x.a, x.p], [160, 50]);
  const { count, top } = topItems(x, 5);
  assert.equal(count, 2);
  assert.deepEqual(top[0].funds, ['FEDER', 'FSE+']);
  assert.equal(r.totals.operations.size, 3);
  assert.equal(r.others.ids.size, 1);
  assert.equal(r.asOf, '2026-09-30');
});

test('F7: execution = eligible cost executed ÷ approved, per operation (fund rows summed), recipient and total', () => {
  const r = pt2030Recipients([PT_HEAD, pt('OP1', CO, 'FEDER', 100, 40, 200, 50), pt('OP1', CO, 'FSE+', 50, 10, 100, 25), pt('OP2', CO, 'FEDER', 10, 0, 100, 0), pt('OP3', 'A12345678', 'FEDER', 5, 5, 10, 10)]);
  const x = r.byNif.get(CO), op = topItems(x, 5).top[0];
  assert.deepEqual([op.ca, op.ce, executionPct(op.ca, op.ce)], [300, 75, 25]);
  assert.deepEqual([x.ca, x.ce, executionPct(x.ca, x.ce)], [400, 75, 18.8]);
  assert.deepEqual([r.totals.ca, r.totals.ce], [410, 85]);
  assert.equal(executionPct(0, 0), null);
});

test('F7 (QA M1): an operation whose rows repeat the same cost counts it once; different costs are summed and reported', () => {
  // OP1 on two fund rows with the SAME cost columns (200 approved, 50 executed): counted once. OP2 with two different costs: summed.
  const r = pt2030Recipients([PT_HEAD, pt('OP1', CO, 'FEDER', 100, 40, 200, 50), pt('OP1', CO, 'FSE+', 50, 10, 200, 50), pt('OP2', CO, 'FEDER', 10, 0, 100, 20), pt('OP2', CO, 'FSE+', 10, 0, 40, 5)]);
  const x = r.byNif.get(CO);
  assert.deepEqual([x.ca, x.ce, r.totals.ca, r.totals.ce], [340, 75, 340, 75]);   // 200 + (100 + 40); 50 + (20 + 5)
  assert.deepEqual([x.a, x.p], [170, 50]);                                         // the fund's own amounts are per row: summed
  assert.deepEqual(r.cost, { repeated: 1, differ: 1 });
  assert.equal(executionPct(x.ca, x.ce), 22.1);
});

test('F7 (QA M2): execution above 100% is real data and is kept as it is', () => {
  const r = pt2030Recipients([PT_HEAD, pt('OP1', CO, 'FEDER', 10, 5, 100, 134.5)]);
  assert.equal(executionPct(r.byNif.get(CO).ca, r.byNif.get(CO).ce), 134.5);
});

test('F4: a PT2030 column missing stops', () => {
  assert.throws(() => pt2030Recipients([PT_HEAD.filter(h => h !== 'Fundo Pago')]), /Fundo Pago/);
  assert.throws(() => pt2030Recipients([PT_HEAD.filter(h => h !== 'Custo Total Elegível Executado')]), /Custo Total Elegível Executado/);
});

test('the national list: most paid first, ties by committed money then NIF', () => {
  const r = prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 10, 5, 'P1'), prr(BODY, 'Beneficiário Final', 20, 5, 'P2')]);
  assert.deepEqual(biggest(r.byNif, 5).map(x => x.nif), [BODY, CO]);
});

test('xlsx text: XML entities and the _xHHHH_ escape are read; an unknown entity stops', () => {
  assert.equal(xmlText('A &amp; B &#233; _x000D_'), 'A & B é \r');
  assert.throws(() => xmlText('&nbsp;'), /unknown XML entity/);
});
