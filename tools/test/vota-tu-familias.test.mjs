// Near-twin bills (familias.ts): same committee, same first-vote day, titles sharing two meaningful words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { importTs } from './lib/ts.mjs';

const F = await importTs('src/app/features/vota-tu/familias.ts');
const votes = JSON.parse(fs.readFileSync(new URL('../../web/public/data/votes.json', import.meta.url), 'utf8')).votes
  .filter(v => v.kind === 'lei' && !v.duplicateOf && v.dates?.generalidade && v.theme?.id);
const laws = votes.map(v => ({ id: v.id, title: v.title.value, theme: v.theme.id, date: v.dates.generalidade }));
const fam = F.familiesOf(laws);
const famOfTitle = re => { const l = laws.find(x => re.test(x.title)); assert.ok(l, `no law ${re}`); return fam.get(l.id); };

test('titleWords: meaningful words only, no accents, no stop words', () => {
  assert.deepEqual([...F.titleWords('Altera o Código do Trabalho, consagrando o subsídio de refeição (Lei n.º 7/2009)')].sort(), ['consagrando', 'refeicao', 'subsidio', 'trabalho']);
});

test('familiesOf: the same day\'s bills on hospital boards are one family; a different subject that day is not', () => {
  const a = famOfTitle(/eleição dos presidentes dos conselhos de administração das ULS/);
  assert.equal(famOfTitle(/Novas regras para a constituição dos Conselhos de Administração/), a);
  const pma = laws.find(x => /Procriação Medicamente Assistida/.test(x.title));
  if (pma) assert.notEqual(fam.get(pma.id), famOfTitle(/Fim das Taxas Moderadoras/));
});

test('familiesOf: never joins laws of different days or committees; every law has a family', () => {
  const byId = new Map(laws.map(l => [l.id, l]));
  for (const l of laws) { const r = byId.get(fam.get(l.id)); assert.ok(r); assert.equal(r.theme, l.theme); assert.equal(r.date, l.date); }
  const n = new Set(fam.values()).size;
  assert.ok(n < laws.length && n > laws.length / 3, `${n} families for ${laws.length} laws`);
});

test('similarIndex: the same subject on different days is similar (rent freeze, dentist career, funeral allowance); unrelated tax bills are not', () => {
  const sim = F.similarIndex(laws);
  const idOf = re => { const l = laws.find(x => re.test(x.title)); assert.ok(l, `no law ${re}`); return l.id; };
  const rent = idOf(/^Revogação do congelamento de rendas/), rent2 = idOf(/verdadeira revogação dos regimes de congelamento de rendas/);
  assert.ok(sim(rent).includes(rent2) && sim(rent2).includes(rent));
  assert.ok(sim(idOf(/^Cria a Carreira Especial de Medicina Dentária/)).includes(idOf(/^Criação da carreira de médico dentista/)));
  assert.ok(sim(idOf(/^Aumenta o valor do subsídio de funeral/)).length >= 3);
  assert.ok(!sim(idOf(/^Revogação do congelamento de rendas/)).includes(idOf(/^Cria a Carreira Especial de Medicina Dentária/)));
});
