import test from 'node:test';
import assert from 'node:assert/strict';
import { INDIVIDUALS, initiativeIndex, committeeNames, fromInitiatives, hearingGroup, hearings, money, opinionEntry, parseEuRegister, splitEntities } from '../lib/influence.mjs';

const deputyRecords = [
  { AtividadeDeputadoList: [{ Audicoes: [{ CmsAb: 'COFAP', CmsNo: 'Comissão de Orçamento, Finanças e Administração Pública ' }], Audiencias: [{ CmsAb: 'GT-ILRI', CmsNo: 'Grupo de Trabalho X' }] }] },
  { AtividadeDeputadoList: [{ Audicoes: [{ CmsAb: 'COFAP', CmsNo: 'Comissão de Orçamento, Finanças e Administração Pública' }, { CmsAb: 'DUP', CmsNo: 'Um' }, { CmsAb: 'DUP', CmsNo: 'Dois' }] }] }
];

test('committee names: one name per code, trimmed; a code with two names has none', () => {
  const n = committeeNames(deputyRecords);
  assert.equal(n.get('COFAP'), 'Comissão de Orçamento, Finanças e Administração Pública');
  assert.equal(n.get('GT-ILRI'), 'Grupo de Trabalho X');
  assert.equal(n.get('DUP'), null);
});

test('entities split on ";" only', () => {
  assert.deepEqual(splitEntities('Embaixada da Dinamarca;Novo Nordisk; Leo Pharma'), ['Embaixada da Dinamarca', 'Novo Nordisk', 'Leo Pharma']);
  assert.deepEqual(splitEntities('Ministro da Saúde, Secretária de Estado'), ['Ministro da Saúde, Secretária de Estado']);
  assert.deepEqual(splitEntities(null), []);
});

test('hearings: committee from the number, initiatives by id, empty records skipped, newest first', () => {
  const names = committeeNames(deputyRecords);
  const refs = new Map([['audiencia:2', ['900']]]);
  const { rows, unreadable } = hearings([
    { IDAudiencia: 1, NumeroAudiencia: '1-COFAP-XVII', Data: '2025-10-30', Entidades: 'Sindicato A', Assunto: 'Audiência do Sindicato A', Concedida: 'Concedida' },
    { IDAudiencia: 2, NumeroAudiencia: '3-GT-ILRI-XVII', Data: '2026-01-05', Entidades: 'Associação B;Empresa C', Assunto: 'Sobre a lei', Concedida: 'Em apreciação' },
    { IDAudiencia: 3, NumeroAudiencia: '2-COFAP-XVII', Data: null, Entidades: null, Assunto: null }
  ], 'audiencia', names, refs);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(r => r.id), ['2', '1']);
  assert.deepEqual(rows[0], { id: '2', n: '3-GT-ILRI-XVII', date: '2026-01-05', c: 'GT-ILRI', who: ['Associação B', 'Empresa C'], subject: 'Sobre a lei', g: 'outros', status: 'Em apreciação', ini: ['900'] });
  assert.equal(rows[1].c, 'COFAP');
  assert.equal(unreadable.length, 0);
});

test('hearings: an unknown code or a bad date is published without it and listed; a repeated id stops', () => {
  const names = committeeNames(deputyRecords);
  const { rows, unreadable } = hearings([
    { IDAudicao: 5, NumeroAudicao: '9-XYZ-XVII', Data: '2026-02-01', Entidades: 'Ordem dos Médicos', Assunto: 's' },
    { IDAudicao: 6, NumeroAudicao: 'sem número', Data: '01/02/2026', Entidades: 'Ordem dos Enfermeiros', Assunto: 's' },
    { IDAudicao: 7, NumeroAudicao: '2-DUP-XVII', Data: '2026-02-02', Entidades: 'Outra', Assunto: 's' }
  ], 'audicao', names);
  assert.deepEqual(rows.map(r => r.c), [null, null, null]);
  assert.equal(rows.find(r => r.id === '6').date, null);
  assert.equal(unreadable.length, 4);
  assert.equal('status' in rows[0], false);
  assert.throws(() => hearings([{ IDAudicao: 1, NumeroAudicao: '1-COFAP-XVII', Data: '2026-01-01', Entidades: 'A', Assunto: 's' },
    { IDAudicao: 1, NumeroAudicao: '1-COFAP-XVII', Data: '2026-01-01', Entidades: 'A', Assunto: 's' }], 'audicao', names), /appears twice/);
  assert.throws(() => hearings(undefined, 'audicao', names), /missing/);
});

test('hearing groups: a fixed rule on titles and words, first match wins', () => {
  assert.equal(hearingGroup(['Ministra da Saúde', 'Ordem dos Médicos'], 'Orçamento'), 'governo');
  assert.equal(hearingGroup(['Secretário de Estado da Economia'], 's'), 'governo');
  assert.equal(hearingGroup(['Professor Doutor João Costa, Ex-Ministro da Educação'], 's'), 'outros');
  assert.equal(hearingGroup(['Peticionários da Petição n.º 230/XVII/2.ª'], 's'), 'peticao');
  assert.equal(hearingGroup(['Associação X'], 'Petição n.º 12/XVII - «Pela escola»'), 'peticao');
  assert.equal(hearingGroup(['Embaixador do Japão em Portugal, Tsutomu Nakagawa'], 's'), 'externo');
  assert.equal(hearingGroup(['Comissão de Petições da Assembleia da República de Moçambique'], 's'), 'externo');
  assert.equal(hearingGroup(['Delegação do Congresso dos EUA'], 's'), 'externo');
  assert.equal(hearingGroup(['Associação Portuguesa de Empresas de Congressos'], 's'), 'outros');
  assert.equal(hearingGroup(['Associação Nacional das Assembleias Municipais (ANAM)'], 's'), 'outros');
  assert.equal(hearingGroup(['Sindicato A'], 'Audiência ao Sindicato A'), 'outros');
});

test('hearing groups: a Government member named after an honorific, or only in the subject, is still the Government', () => {
  assert.equal(hearingGroup(['Senhor Ministro da Defesa Nacional'], 's'), 'governo');
  assert.equal(hearingGroup(['Sr.ª Ministra da Cultura'], 's'), 'governo');
  // A Minister heard on a petition: the Government wins over "Peticionários" (first match).
  assert.equal(hearingGroup(['Peticionário'], 'Audição da Ministra da Economia sobre a Petição n.º 92/XVII'), 'governo');
  assert.equal(hearingGroup([], 'Audição regimental do Ministro da Defesa Nacional'), 'governo');
  assert.equal(hearingGroup(['Gabinete'], 'Audição do Senhor Secretário de Estado da Economia'), 'governo');
  // Others in the same sentence, a former minister, a ministry or a foreign minister's audience are not.
  assert.equal(hearingGroup(['Startup Portugal'], 'Audições, a requerimento do GP do CH para audição do Secretário de Estado da Economia'), 'outros');
  assert.equal(hearingGroup(['Pedro Siza Vieira'], 'Audição do ex-Ministro da Economia'), 'outros');
  assert.equal(hearingGroup(['Serviços Partilhados do Ministério da Saúde'], 'Audição dos Serviços Partilhados do Ministério da Saúde'), 'outros');
  assert.equal(hearingGroup(['Thomas Byrne, Ministro de Estado da Irlanda'], 'Audiência com o Ministro de Estado da Irlanda'), 'outros');
  assert.equal(hearingGroup(['Peticionário'], 'Audição do primeiro peticionário da Petição n.º 92/XVII'), 'peticao');
});

test('opinion entries: "<entidade> em <AAAA-MM-DD>" only', () => {
  assert.deepEqual(opinionEntry('Conselho Superior da Magistratura em 2025-07-09'), { who: 'Conselho Superior da Magistratura', date: '2025-07-09' });
  assert.deepEqual(opinionEntry('Ordem em Lisboa em 2026-01-02 '), { who: 'Ordem em Lisboa', date: '2026-01-02' });
  assert.equal(opinionEntry('Conselho Superior da Magistratura'), null);
  assert.equal(opinionEntry(null), null);
});

const ini = (id, comissoes) => ({ IniId: id, IniDescTipo: 'Projeto de Lei', IniNr: '1', IniLeg: 'XVII', IniTitulo: 'T', IniEventos: comissoes.map(c => ({ Comissao: [c] })) });

test('initiatives: opinions per committee without repeats, consultations once, hearing ids cited', () => {
  const r = fromInitiatives([
    ini('10', [
      { Nome: 'Comissão A ', PedidosParecer: [{ nome: 'Ordem X em 2026-01-02', link: '' }], PareceresRecebidos: [{ nome: 'Ordem X em 2026-01-20', link: 'https://example.test/p.pdf' }],
        DatainicioApreciacaoPublica: '2026-01-01', DatafimApreciacaoPublica: '2026-01-31', Audicoes: [{ id: '55', data: '2026-01-10', tipo: 'AUP' }] },
      { Nome: 'Comissão A', PedidosParecer: [{ nome: 'Ordem X em 2026-01-02', link: '' }, { nome: 'sem data' }],
        DatainicioApreciacaoPublica: '2026-01-01', DatafimApreciacaoPublica: '2026-01-31', Audicoes: [{ id: '55', data: '2026-01-10' }], Audiencias: [{ id: '7', data: '2026-01-11' }] }
    ])
  ]);
  assert.equal(r.opinions.length, 1);
  assert.deepEqual(r.opinions[0], {
    ini: '10', committee: 'Comissão A',
    asked: [{ who: 'Ordem X', date: '2026-01-02' }],
    got: [{ who: 'Ordem X', date: '2026-01-20', url: 'https://example.test/p.pdf' }]
  });
  assert.equal(r.consultations.length, 1);
  assert.deepEqual(r.consultations[0], { ini: '10', committee: 'Comissão A', from: '2026-01-01', to: '2026-01-31' });
  assert.deepEqual(r.refs.get('audicao:55'), ['10']);
  assert.deepEqual(r.refs.get('audiencia:7'), ['10']);
  assert.deepEqual(r.cited.get('10'), [{ kind: 'audicao', id: '55', date: '2026-01-10' }, { kind: 'audiencia', id: '7', date: '2026-01-11' }]);
  assert.equal(r.unreadable.length, 1);
  assert.throws(() => fromInitiatives([]), /empty/);
});

test('money: a value, a range, none; another currency stops', () => {
  assert.deepEqual(money('<costs type="CostRange" currency="€"><range><min>100</min><max>199</max></range></costs>', 'costs'), { min: 100, max: 199 });
  assert.deepEqual(money('<revenue type="CostRange" currency="€"><range><max>10000</max></range></revenue>', 'revenue'), { max: 10000 });
  assert.deepEqual(money('<totalBudget type="AbsoluteCost" currency="€"><absoluteCost>533549</absoluteCost></totalBudget>', 'totalBudget'), { abs: 533549 });
  assert.equal(money('<grants/>', 'costs'), null);
  assert.throws(() => money('<costs currency="$"><absoluteCost>1</absoluteCost></costs>', 'costs'), /not €/);
});

const ir = (code, country, category, extra = '') => `<interestRepresentative><identificationCode>${code}</identificationCode>
  <registrationDate>2020-01-02T10:00:00+00:00</registrationDate><name><originalName>Org ${code} &amp; Filhos</originalName></name>
  <registrationCategory>${category}</registrationCategory>
  <headOffice><address>Rua 1</address><country>${country}</country><phone><phoneNumber>912345678</phoneNumber></phone></headOffice>
  <members><members>2.0</members><membersFTE>0.75</membersFTE><infoMembers>Ana Inventada</infoMembers></members>
  <interests><interest><name>Energy</name></interest><interest><name>Trade</name></interest></interests>
  <financialData><closedYear type="X"><startDate>2025-01-01</startDate><endDate>2025-12-01</endDate>${extra}</closedYear></financialData>
  </interestRepresentative>`;
const doc = items => `<?xml version='1.1'?><ListOfIRPublicDetail><metaData><exportDate>2026-10-21T20:00:00Z</exportDate><numberOfIR>${items.length}</numberOfIR></metaData><resultList>${items.join('')}</resultList></ListOfIRPublicDetail>`;

test('EU register: Portuguese head office only, individuals and personal fields dropped', () => {
  const r = parseEuRegister(doc([
    ir('1-1', 'PORTUGAL', 'Professional consultancies',
      '<clients><client><name>Empresa A</name><revenue type="CostRange" currency="€"><range><min>50000</min><max>99999</max></range></revenue><proposal>Energy related</proposal></client></clients>'),
    ir('2-2', 'SPAIN', 'Companies &amp; groups'),
    ir('3-3', 'PORTUGAL', INDIVIDUALS),
    ir('4-4', 'PORTUGAL', 'Companies &amp; groups', '<grants><grant><source>Horizon Europe</source><amount type="AbsoluteCost" currency="€"><absoluteCost>1000</absoluteCost></amount></grant></grants>')
  ]));
  assert.equal(r.total, 4);
  assert.equal(r.individuals, 1);
  assert.deepEqual(r.rows.map(x => x.id), ['1-1', '4-4']);
  const a = r.rows[0];
  assert.equal(a.name, 'Org 1-1 & Filhos');
  assert.deepEqual(a.interests, ['Energy', 'Trade']);
  assert.equal(a.fte, 0.75);
  assert.equal(a.registered, '2020-01-02');
  assert.deepEqual(a.clients, [{ name: 'Empresa A', revenue: { min: 50000, max: 99999 }, about: 'Energy related' }]);
  assert.deepEqual(r.rows[1].grants, [{ from: 'Horizon Europe', amount: { abs: 1000 } }]);
  const text = JSON.stringify(r);
  for (const personal of ['Ana Inventada', '912345678', 'Rua 1']) assert.equal(text.includes(personal), false, personal);
});

test('EU register: a count that does not match the entries stops', () => {
  const xml = doc([ir('1-1', 'PORTUGAL', 'Companies')]).replace('<numberOfIR>1</numberOfIR>', '<numberOfIR>2</numberOfIR>');
  assert.throws(() => parseEuRegister(xml), /numberOfIR/);
});

test('initiative index: the step reached and the authors, as the file names them', () => {
  const ini = [{ IniId: 7, IniDescTipo: 'Projeto de Lei', IniNr: 1, IniLeg: 'XVII', IniTitulo: 'T', IniAutorGruposParlamentares: [{ GP: 'PS' }, { GP: 'PS' }, { GP: 'BE' }] },
    { IniId: 8, IniDescTipo: 'Proposta de Lei', IniNr: 2, IniLeg: 'XVII', IniTitulo: 'U', IniAutorOutros: { nome: 'Governo' } },
    { IniId: 9, IniDescTipo: 'Projeto de Lei', IniNr: 3, IniLeg: 'XVII', IniTitulo: 'V' }];
  const out = initiativeIndex(ini, ['7', '8', '9'], () => ({ label: 'Na comissão', end: null, date: '2026-01-01', index: 1, steps: ['a', 'b', 'c'] }));
  assert.deepEqual(out['7'].authors, ['PS', 'BE']);
  assert.deepEqual(out['8'].authors, ['Governo']);
  assert.deepEqual(out['9'].authors, []);
  assert.deepEqual(out['7'].stage, { label: 'Na comissão', end: null, date: '2026-01-01', i: 1, n: 3 });
});
