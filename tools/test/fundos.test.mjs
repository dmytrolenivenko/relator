import test from 'node:test';
import assert from 'node:assert/strict';
import { biggest, prrProjects, prrRecipients, pt2030Recipients, topItems } from '../lib/fundos.mjs';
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

test('PRR projects: only the codes asked for, by their own header', () => {
  const head = ['cd_projeto', 'dt_referencia', 'ds_projeto', 'sumario', 'valor_aprovado', 'valor_pago', 'subvencoes', 'emprestimos', 'nota_final_candidatura', 'cd_investimento', 'dt_inicio', 'dt_prevista_conclusao', 'dt_efetiva_conclusao'];
  const m = prrProjects([head, ['P1', '2026-10-23', 'Escola nova', 'texto', 1, 1, 1, 0, '10', 'C02-i01', null, null, null], ['P2', '2026-10-23', 'Outro', '', 1, 1, 1, 0, '', '', null, null, null]], new Set(['P1']));
  assert.deepEqual([...m.keys()], ['P1']);
  assert.deepEqual(m.get('P1'), { name: 'Escola nova', investment: 'C02-i01' });
});

const PT_HEAD = ['Data', 'Código da Operação', 'Nome da Operação', 'Designação do Programa', 'Nif Beneficiário', 'Nome do Beneficiário', 'Sigla do Fundo', 'Fundo Aprovado', 'Fundo Pago', 'Designação do estado da Operação'];
const pt = (code, nif, fund, a, p) => [46295, code, 'Operação ' + code, 'COMPETE 2030', nif, 'Empresa Y', fund, a, p, 'Em Execução'];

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

test('F4: a PT2030 column missing stops', () => {
  assert.throws(() => pt2030Recipients([PT_HEAD.filter(h => h !== 'Fundo Pago')]), /Fundo Pago/);
});

test('the national list: most paid first, ties by committed money then NIF', () => {
  const r = prrRecipients([PRR_HEAD, prr(CO, 'Beneficiário Final', 10, 5, 'P1'), prr(BODY, 'Beneficiário Final', 20, 5, 'P2')]);
  assert.deepEqual(biggest(r.byNif, 5).map(x => x.nif), [BODY, CO]);
});

test('xlsx text: XML entities and the _xHHHH_ escape are read; an unknown entity stops', () => {
  assert.equal(xmlText('A &amp; B &#233; _x000D_'), 'A & B é \r');
  assert.throws(() => xmlText('&nbsp;'), /unknown XML entity/);
});
