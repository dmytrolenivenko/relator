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

test('twins across days are the same question by their simple titles, never two subjects that share a phrase (panel r16)', async () => {
  const F = await importTs('src/app/features/vota-tu/familias.ts');
  const w = F.titleWords;
  assert.ok(F.sameQuestion(w('Baixar para 5% o IRS sobre as rendas de casa'), w('Baixar de 25 % para 15 % o IRS sobre as rendas de casa')));
  assert.ok(F.sameQuestion(w('Só dar descontos de IRS aos senhorios com rendas dentro dos limites da renda acessível'), w('Dar o desconto de IRS só aos senhorios com rendas dentro dos limites da renda acessível')));
  assert.ok(!F.sameQuestion(w('Aprovar uma carta de direitos das pessoas idosas'), w('Aprovar uma carta de direitos da língua das pessoas surdas')));
  assert.ok(!F.sameQuestion(w('Dar transportes públicos gratuitos aos jovens até aos 25 anos'), w('Dar transportes públicos gratuitos em todo o país aos antigos combatentes')));
  const laws = [{ id: 'a', title: 'x' }, { id: 'b', title: 'y' }, { id: 'c', title: 'z' }, { id: 'd', title: 'w' }];
  const simple = { a: 'Baixar para 5% o IRS sobre as rendas de casa', b: 'Proibir coleiras de choque', c: 'Baixar de 25 % para 15 % o IRS sobre as rendas de casa', d: 'Criar um provedor' };
  const out = F.withTwins(new Map([['b', 'b'], ['d', 'b']]), laws, id => simple[id]);
  assert.equal(out.get('c'), out.get('a'), 'twins on different days join');
  assert.equal(out.get('d'), out.get('b'), 'an existing family stays together');
  assert.notEqual(out.get('a'), out.get('b'));
});
