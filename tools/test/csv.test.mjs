import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCsv, csvCell, csvDay, csvFileName, csvNumber, csvSlug } from '../../web/src/app/core/util/csv.ts';

const src = { name: 'Portal BASE: contratos 2026', url: 'https://dados.gov.pt/x.zip', sha256: 'a'.repeat(64), fetchedAt: '2026-11-09T05:00:00Z' };
const opts = { screen: 'Contratos · Ministérios', url: '/contratos?lista=ministerios', filters: ['Governo: República', 'Pesquisa: "saúde"'], sources: [src, { ...src, name: 'SIOE', sha256: 'b'.repeat(64), copiedAt: '2026-10-25' }],
  head: ['Ministério', 'Valor (€)'], rows: [['Saúde; "SNS"', 1234.5], ['Educação', 10]] };
const today = new Date(2026, 10, 10);

test('the file starts with a BOM, uses ";" and CRLF, and quotes every cell', () => {
  const t = buildCsv(opts, today);
  assert.equal(t.charCodeAt(0), 0xFEFF);
  assert.ok(t.includes('\r\n') && !/[^\r]\n/.test(t));
  assert.ok(t.includes('"Ministério";"Valor (€)"'));
  assert.ok(t.includes('"Saúde; ""SNS""";"1234,5"'), 'quotes doubled, ";" kept inside the quotes, decimal comma, no grouping');
});

test('the header lines carry the screen, address, filters, every source with its SHA-256, and the day', () => {
  const lines = buildCsv(opts, today).slice(1).split('\r\n');
  assert.equal(lines[0], '"Relator.pt · Contratos · Ministérios"');
  assert.equal(lines[1], '"Endereço: https://relator.pt/contratos?lista=ministerios"');
  assert.equal(lines[2], '"Filtros: Governo: República · Pesquisa: ""saúde"""');
  assert.ok(lines[3].includes('ficheiro de 09-11-2026') && lines[3].includes('SHA-256 ' + 'a'.repeat(64)) && lines[3].includes('https://dados.gov.pt/x.zip'));
  assert.ok(lines[4].includes('ficheiro de 25-10-2026') && lines[4].includes('b'.repeat(64)), 'our copy date wins over the check date');
  assert.equal(lines[5], '"Descarregado em 10-11-2026"');
  assert.equal(lines[6], '');
});

test('no filter says «nenhum»', () => {
  assert.ok(buildCsv({ ...opts, filters: [] }, today).includes('"Filtros: nenhum"'));
});

test('numbers, days, slugs and the file name', () => {
  assert.equal(csvNumber(1234.567), '1234,57');
  assert.equal(csvNumber(5), '5');
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.equal(csvDay('2026-11-09T05:00:00Z'), '09-11-2026');
  assert.equal(csvSlug('Educação e Cultura'), 'educacao-e-cultura');
  assert.equal(csvFileName({ screen: 'Contratos · Ministérios', filters: ['Governo: Açores'] }, today), 'relator-contratos-ministerios-governo-acores-2026-11-10.csv');
});
