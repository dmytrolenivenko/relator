import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOT, HOT_OTHER, hotOf, hotActTest } from '../programas/defendem-hot.mjs';

const at = p => new URL(p, import.meta.url);
const out = JSON.parse(readFileSync(at('../../web/public/programas/defendem.json'), 'utf8'));
const votes = JSON.parse(readFileSync(at('../../web/public/data/votes.json'), 'utf8')).votes;

test('five hot themes, in the order of the cover tiles, each with topics and a bill rule', () => {
  assert.deepEqual(Object.keys(HOT), ['imigracao', 'seguranca', 'corrupcao', 'guerra', 'costumes']);
  for (const [k, h] of Object.entries(HOT)) {
    assert.ok(h.label && h.topics.length >= 6 && h.acts, k);
    const ids = h.topics.map(t => t[0]);
    assert.equal(new Set(ids).size, ids.length, k + ': unique topic ids');
    assert.ok(!ids.includes(HOT_OTHER), k + ': «outros» is reserved for the catch-all');
    for (const [, label, stems] of h.topics) assert.ok(label && stems, k);
  }
});

test('hotOf: accents and case do not matter, and a quote can sit in two topics', () => {
  assert.deepEqual(hotOf('Rejeitar o Pacto em matéria de Migração e Asilo da União Europeia'), ['imigracao.asilo', 'imigracao.fronteiras']);
  assert.ok(hotOf('RETIRAR A NACIONALIDADE PORTUGUESA aos binacionais que cometam crimes violentos').includes('imigracao.nacionalidade'));
  assert.ok(hotOf('Legalizar e regulamentar o consumo e a venda de canábis').includes('costumes.droga'));
  assert.ok(hotOf('Prevenir e combater a corrupção, com a regulamentação do lobbying').includes('corrupcao.lobby'));
});

test('hotOf: words that only look like the subject are not matched (each was a real false positive)', () => {
  const none = q => assert.deepEqual(hotOf(q).filter(x => !x.endsWith('.' + HOT_OTHER)), [], q);
  none('Visto que o investimento caiu, é preciso rever o modelo');                          // «visto que», not a visa
  none('Atingir a neutralidade carbónica até 2045');                                         // not military neutrality
  none('Reforçar o Serviço Nacional de Saúde com mais camas');                               // «serviço nacional», not national service
  none('Aprovar modelo de gestão para as Áreas Marinhas Protegidas Oceânicas');              // «marinhas», not the Navy
  none('Permitir a prescrição de medicamentos por farmacêuticos');                           // prescription, not statute of limitations
  none('Garantir a transparência dos processos de colocação de alunos');                     // transparency of a school list
  assert.deepEqual(hotOf('Repor o visto prévio do Tribunal de Contas no âmbito dos contratos').filter(x => x.startsWith('imigracao.')), []); // a court audit, not a visa
  none('Reforçar o ensino do português no estrangeiro');                                     // abroad, not immigration
  none('Evitar manter informação em servidores estrangeiros');                               // data servers
  none('Atribuir aos vigilantes da natureza o direito à reforma antecipada');                // nature wardens, not private security
});

test('a quote on immigration that fits no topic goes under «outros»; a quote on nothing hot is in none', () => {
  assert.deepEqual(hotOf('Reforçando os recursos humanos da área das migrações'), ['imigracao.outros']);
  assert.deepEqual(hotOf('Baixar o IRC para 15%'), []);
  assert.deepEqual(hotOf('Apoiar as empresas estrangeiras que investem em Portugal'), []);
});

test('the file on disk carries exactly what hotOf says, and every id is declared', () => {
  const declared = new Set(out.hot.flatMap(h => h.topics.map(t => t.id)));
  assert.deepEqual(out.hot.map(h => h.key), Object.keys(HOT));
  for (const e of out.entries) {
    assert.deepEqual(e.h ?? [], hotOf(e.q), e.i);
    for (const id of e.h ?? []) assert.ok(declared.has(id), id);
  }
});

test('every hot topic is real: at least five quotes, from at least three programmes', () => {
  for (const h of out.hot) for (const t of h.topics) {
    const es = out.entries.filter(e => e.h?.includes(t.id));
    assert.ok(es.length >= 5, `${t.id}: ${es.length} quotes`);
    if (!t.id.endsWith('.' + HOT_OTHER)) assert.ok(new Set(es.map(e => e.p)).size >= 3, `${t.id}: few programmes`);
  }
});

test('immigration is the flagship: every programme is in it, and so is silence on the rest of the board', () => {
  const by = {};
  for (const e of out.entries) if (e.h?.some(x => x.startsWith('imigracao.'))) by[e.p] = (by[e.p] ?? 0) + 1;
  assert.deepEqual(Object.keys(by).sort(), ['AD', 'ADN', 'BE', 'CH', 'IL', 'L', 'PAN', 'PCP', 'PS']);
  assert.ok(Object.values(by).reduce((a, b) => a + b, 0) > 180);
  const costumes = {};
  for (const e of out.entries) if (e.h?.some(x => x.startsWith('costumes.'))) costumes[e.p] = (costumes[e.p] ?? 0) + 1;
  assert.ok(costumes.AD < 15 && costumes.IL < 15, 'silence is the story: AD and IL write little on moral issues');
});

test('bills: the immigration rule picks the Nationality Law, the Foreigners Law and the two EU Pact bills, and not a Tribunal de Contas «visto»', () => {
  const t = hotActTest('imigracao'), picked = votes.filter(v => t(v.title.value));
  const has = n => picked.some(v => v.number === n);
  assert.ok(has('1/XVII') && has('20/XVII') && has('3/XVII'), 'nationality and foreigners laws');
  assert.ok(has('75/XVII') && has('76/XVII'), 'the EU Migration and Asylum Pact bills');
  assert.ok(!picked.some(v => /Tribunal de Contas/i.test(v.title.value)));
  assert.ok(picked.length >= 20 && picked.length <= 40, String(picked.length));
});

test('bills: the EU Pact bills name their regulations, so each can link to EUR-Lex by rule', () => {
  const eu = votes.filter(v => ['75/XVII', '76/XVII'].includes(v.number));
  assert.equal(eu.length >= 2, true);
  const nums = new Set(eu.flatMap(v => [...v.title.value.matchAll(/(?:20\d\d)\/(\d{3,4})/g)].map(m => m[0])));
  assert.ok(nums.size >= 7, [...nums].join(' '));
});

test('bills: no theme\'s rule is empty or takes in most of Parliament', () => {
  for (const k of Object.keys(HOT)) {
    const t = hotActTest(k), n = votes.filter(v => t(v.title.value)).length;
    assert.ok(n >= 8 && n < 100, `${k}: ${n}`);
  }
});
