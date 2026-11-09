import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAD_NIF, BODY_6, BODY_98, COMPANY_A, COMPANY_B, COMPANY_C, ESTATE_70, PERSON_1, PERSON_2, PERSON_3, SOLE_45, SOLE_8, contract, nifFrom
} from './fixtures.mjs';
import {
  bidderNifs, checkDigit, commonName, compactRow, contractTypes, cpv8Of, divisionOf, isBareDivision, isDirect, isLease, isPageableNif,
  isServices, isUnknownEmpty, jsonArrayItems, mayHavePersonalData, normaliseName, objectText, parseDay, parseParties, percentile,
  plannedEnd, procedureFamily, readContracts, sortKeys, successorOf, unknownTypeParts, dayIso, placesOf, nameAfter, nifOf,
  awardCriterion, documentsUrl, terminationOf
} from '../lib/base.mjs';

test('R4 check digit and page ranges', () => {
  assert.ok(checkDigit(COMPANY_A));
  assert.ok(!checkDigit(BAD_NIF));
  assert.ok(!checkDigit('12345678'));
  for (const n of [COMPANY_A, COMPANY_B, BODY_6, BODY_98, nifFrom('71000013'), nifFrom('72000014'), nifFrom('99000015')]) assert.ok(isPageableNif(n), n);
  for (const n of [PERSON_1, PERSON_2, PERSON_3, SOLE_45, SOLE_8, ESTATE_70, BAD_NIF, nifFrom('90000016'), nifFrom('91000017')]) assert.ok(!isPageableNif(n), n);
});

test('R2 parties: commas and " - " in names, entities, no-NIF suppliers', () => {
  const p = parseParties(`${COMPANY_A} - Alfa, Lda,${COMPANY_B} - Beta - Gama &amp; Filhos, SA,- Maria Inventada`);
  assert.deepEqual(p.map(x => x.nif), [COMPANY_A, COMPANY_B, null]);
  assert.equal(p[0].name, 'Alfa, Lda');
  assert.equal(p[1].name, 'Beta - Gama & Filhos, SA');
  assert.equal(p[2].name, 'Maria Inventada');
  assert.deepEqual(parseParties('null'), []);
  assert.deepEqual(parseParties(''), []);
  assert.deepEqual(parseParties('texto sem nif'), [{ nif: null, name: null }]);
  assert.equal(nifOf(`${BODY_6} - Câmara`), BODY_6);
  assert.equal(nameAfter(`${BODY_6} - JJR &amp; Filhos`), 'JJR & Filhos');
});

test('R3 name: most frequent spelling, tie alphabetical; normaliser drops legal forms', () => {
  assert.equal(commonName(new Map([['B', 2], ['A', 2], ['C', 1]])), 'A');
  assert.equal(commonName(new Map([['X', 1], ['Y', 3]])), 'Y');
  assert.equal(normaliseName('Alfa Exemplo, Lda.'), normaliseName('ALFA EXEMPLO'));
  assert.equal(normaliseName('Beta Exemplo, S.A.'), 'beta exemplo');
  assert.equal(normaliseName('Ação Única Unipessoal, Lda'), 'acao unica');
});

test('R1 dedupe: a repeated idcontrato counts once, the first row wins', () => {
  const rows = [contract({ idcontrato: '7', ContratEcologico: 'Não' }), contract({ idcontrato: '7', ContratEcologico: 'Sim' }), contract({ idcontrato: '8' })];
  const stats = { rows: 0, repeated: 0 };
  const out = [...readContracts(Buffer.from(JSON.stringify(rows)), stats)];
  assert.equal(out.length, 2);
  assert.equal(out[0].ContratEcologico, 'Não');
  assert.deepEqual(stats, { rows: 3, repeated: 1 });
  assert.throws(() => [...readContracts(Buffer.from(JSON.stringify([contract({ precoContratual: '10' })])))], /no numeric price/);
});

test('R17 streaming reader: strings with braces, quotes, escapes, accents, BOM', () => {
  const rows = [{ a: 'x}{"y\\', b: [1, { c: ']' }], d: 'Ação' }, { a: '}' }];
  const buf = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(' \n' + JSON.stringify(rows, null, 2))]);
  assert.deepEqual([...jsonArrayItems(buf)], rows);
  assert.deepEqual([...jsonArrayItems(Buffer.from('[]'))], []);
  assert.throws(() => [...jsonArrayItems(Buffer.from('{"a":1}'))], /not a JSON array/);
  assert.throws(() => [...jsonArrayItems(Buffer.from('[1,2]'))], /not an object/);
  assert.throws(() => [...jsonArrayItems(Buffer.from('[{"a":1}'))], /not closed/);
});

test('dates: parsed as dates, with or without a time; impossible dates are null', () => {
  assert.equal(dayIso(parseDay('01/03/2025')), '2025-03-01');
  assert.equal(parseDay('01/03/2025 10:11:12'), parseDay('01/03/2025'));
  assert.equal(parseDay('31/02/2025'), null);
  assert.equal(parseDay(null), null);
  assert.equal(parseDay('2025-03-01'), parseDay('01/03/2025')); // Portal BASE's November 2026 format
  assert.equal(parseDay('2025-03-01T10:11:12'), parseDay('01/03/2025'));
  assert.equal(parseDay('2025-02-31'), null);
  assert.equal(parseDay('2025-3-1'), null);
  assert.ok(parseDay('02/01/2025') < parseDay('01/02/2025')); // 2 Jan before 1 Feb, which text order would get wrong
});

test('R7 planned end: only with a positive prazo and a signing date', () => {
  const d = parseDay('01/01/2025');
  assert.equal(dayIso(plannedEnd(d, 31)), '2025-02-01');
  assert.equal(plannedEnd(d, 0), null);
  assert.equal(plannedEnd(d, -5), null);
  assert.equal(plannedEnd(d, null), null);
  assert.equal(plannedEnd(d, 'null'), null);
  assert.equal(plannedEnd(null, 30), null);
});

test('R8 types: whole parts, never a substring; unknown parts are reported', () => {
  const t = contractTypes('Aquisição de serviços, Locação de bens móveis');
  assert.ok(isServices(t) && isLease(t));
  assert.ok(!isServices(contractTypes('Aquisição de serviços públicos')));
  assert.deepEqual(unknownTypeParts(contractTypes('Aquisição de serviços,Coisa Nova')), ['Coisa Nova']);
  assert.deepEqual(contractTypes(''), []);
});

test('R9/R10 procedures and bidders by NIF set', () => {
  assert.ok(isDirect('Ajuste direto regime geral'));
  assert.ok(isDirect('AJUSTE DIRETO'));
  assert.ok(!isDirect('Concurso público'));
  assert.equal(procedureFamily('Consulta prévia'), 'consulta');
  assert.equal(procedureFamily('Concurso limitado por prévia qualificação'), 'concurso');
  assert.equal(procedureFamily('Contratação excluída II'), 'other');
  assert.deepEqual(bidderNifs(`${COMPANY_B}-Beta,${COMPANY_A}-Alfa,${COMPANY_A}-Alfa outra grafia,-Sem NIF`), [COMPANY_A, COMPANY_B].sort());
  assert.deepEqual(bidderNifs('null'), []);
});

test('R11 bare division codes', () => {
  assert.ok(isBareDivision('79000000-4 - Serviços'));
  assert.ok(!isBareDivision('79970000-4 - Serviços'));
  assert.equal(cpv8Of('79970000-4 - Serviços de publicação'), '79970000');
  assert.equal(divisionOf('79970000-4 - x'), '79');
  assert.equal(cpv8Of(null), null);
});

test('R15 personal data in object text', () => {
  for (const s of ['Honorários do Dr. Silva', 'Contacto joao@exemplo.pt', 'Telefone 912345678', 'NIF 123456789', 'Passaporte de um utente',
    'cartão de cidadão', 'Eng.ª Maria Santos', 'Sr. Pedro', 'Bilhete de identidade n.º 5']) assert.ok(mayHavePersonalData(s), s);
  for (const s of ['Reparação da Rua das Flores n.º 12', 'Serviços de engenharia', 'Aquisição de 1200 cadeiras', 'Manutenção do jardim']) assert.ok(!mayHavePersonalData(s), s);
  const o = objectText(contract({ objectoContrato: 'Apoio ao Dr. Inventado  Silva', descContrato: null }));
  assert.deepEqual(o, { text: null, omitted: true });
  assert.deepEqual(objectText(contract({ objectoContrato: 'Obras  &amp; reparação', descContrato: 'null' })), { text: 'Obras & reparação', omitted: false });
  assert.equal(objectText(contract({ objectoContrato: 'a'.repeat(300), descContrato: 'b'.repeat(300) })).text.length, 401);
  assert.deepEqual(objectText(contract({ objectoContrato: null, descContrato: null })), { text: null, omitted: false });
  assert.equal(objectText(contract({ objectoContrato: 'Limpeza', descContrato: 'Limpeza' })).text, 'Limpeza'); // a repeated description is shown once
});

test('R12 successor: different procedure, at least a day later; parallel lots never count', () => {
  const lead = { id: 'L', sign: 100, procId: 'P1' };
  const lot = { id: 'a', sign: 100, procId: 'P1', suppliers: [] };       // parallel lot, same procedure
  const sameDay = { id: 'b', sign: 100, procId: 'P2', suppliers: [] };   // same day: not "at least 1 day after"
  const later = { id: 'd', sign: 400, procId: 'P3', suppliers: [] };
  const early = { id: 'c', sign: 300, procId: 'P2', suppliers: [] };
  assert.equal(successorOf(lead, [lot, sameDay]), null);
  assert.equal(successorOf(lead, [later, early, lot]).id, 'c');
  assert.equal(successorOf(lead, [later, early], { after: 350, until: 500 }).id, 'd');
  assert.equal(successorOf(lead, [early], { after: 350, until: 500 }), null);
  assert.equal(successorOf({ ...lead, sign: null }, [later]), null);
  assert.equal(successorOf(lead, [{ id: 'x', sign: 300, procId: 'P9' }, { id: 'w', sign: 300, procId: 'P8' }]).id, 'w'); // tie → lower id
});

test('compactRow reads one contract once', () => {
  const r = compactRow(contract({
    idcontrato: '5', adjudicatarios: `${COMPANY_A} - A,${COMPANY_B} - B,- Pessoa Inventada`, tipoprocedimento: 'Ajuste direto regime geral',
    concorrentes: `${COMPANY_C}-C`, numAcordoQuadro: '123', prazoExecucao: 10, cpv: '45000000-7 - Obras', ProcedimentoCentralizado: 'Sim'
  }), 2025);
  assert.deepEqual(r.supplierNifs, [COMPANY_A, COMPANY_B]);
  assert.equal(r.noNifSuppliers, 1);
  assert.ok(r.direct && r.framework && r.bare && r.centralised && !r.eco);
  assert.deepEqual(r.bidders, []); // a direct award has no competing bidders
  assert.equal(dayIso(r.end), '2025-03-25');
  assert.equal(r.cpv8, '45000000');
  const lots = compactRow(contract({ concorrentes: `${COMPANY_C}-C`, numAcordoQuadro: 'null' }), 2025);
  assert.deepEqual(lots.bidders, [COMPANY_C]);
  assert.ok(!lots.framework);
  assert.deepEqual(placesOf('Portugal, Coimbra, Coimbra,Portugal, Lisboa, Lisboa'), ['Coimbra|Coimbra', 'Lisboa|Lisboa']);
});

test('award criterion, how a contract ended, the documents link: known terms only', () => {
  assert.equal(awardCriterion('Monofator'), 'price');
  assert.equal(awardCriterion(' preço ou custo '), 'price');
  assert.equal(awardCriterion('Melhor relação qualidade - preço'), 'multi'); // a hyphen where the file writes an en dash
  assert.equal(awardCriterion('null'), null);
  assert.equal(awardCriterion('Sorteio'), 'unknown');
  assert.equal(terminationOf('Resolução do Contrato'), 'Resolução do Contrato');
  assert.equal(terminationOf('Contrato Anulado, Declarado Nulo ou Objecto de Recusa de Visto'), 'Contrato Anulado, Declarado Nulo ou Objecto de Recusa de Visto');
  assert.equal(terminationOf('O cumprimento, a impossibilidade definitiva e todas as restantes causas de extinção das obrigações reconhecidas pelo direito civil'), null);
  assert.equal(terminationOf(null), null);
  assert.equal(terminationOf('Caducidade'), 'unknown');
  assert.equal(documentsUrl('https://www.base.gov.pt/x?a=1'), 'https://www.base.gov.pt/x?a=1');
  assert.equal(documentsUrl('www.acingov.pt'), null);
  assert.equal(documentsUrl('javascript:alert(1)'), null);
  assert.equal(documentsUrl(''), null);
  const r = compactRow(contract({ dataFechoContrato: '18/02/2025', TipoCriterioAdjudicacao: 'Multifator' }), 2025);
  assert.deepEqual([dayIso(r.closed), r.criterion], ['2025-02-18', 'multi']);
});

test('R16 determinism: sorted keys, nearest-rank percentiles', () => {
  assert.equal(JSON.stringify(sortKeys({ b: 1, a: { d: 1, c: [{ z: 1, y: 2 }] } })), '{"a":{"c":[{"y":2,"z":1}],"d":1},"b":1}');
  assert.equal(percentile([1, 2, 3, 4], 0.5), 2);
  assert.equal(percentile([1, 2, 3, 4], 0.9), 4);
  assert.equal(percentile([], 0.5), null);
  assert.ok(isUnknownEmpty('N/A') && isUnknownEmpty('None') && !isUnknownEmpty('null') && !isUnknownEmpty('Alfa'));
});
