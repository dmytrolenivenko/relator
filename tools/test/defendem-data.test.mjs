import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TOPICS, topicsOf, stanceOf, fold } from '../programas/defendem-topics.mjs';
import { PARTIES, THEMES, build } from '../programas/defendem-data.mjs';

const at = p => new URL(p, import.meta.url);
const out = JSON.parse(readFileSync(at('../../web/public/programas/defendem.json'), 'utf8'));
const frozen = Object.fromEntries(readdirSync(at('../frozen/programas/')).filter(f => f.endsWith('.json')).map(f => { const j = JSON.parse(readFileSync(at(`../frozen/programas/${f}`), 'utf8')); return [j.party, j]; }));

test('the file on disk is what the builder makes now (run tools/programas/defendem-data.mjs after a change)', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(build())), out);
});

test('all nine programmes are in, ADN included, and no JPP', () => {
  assert.deepEqual(out.parties.map(p => p.code).sort(), ['AD', 'ADN', 'BE', 'CH', 'IL', 'L', 'PAN', 'PCP', 'PS']);
  for (const p of out.parties) assert.ok(p.url.startsWith('http') && p.pages > 20 && p.title, p.code);
  assert.equal(PARTIES.length, 9);
});

test('every proposal is a frozen entry\'s quote and page, word for word', () => {
  for (const x of out.entries) {
    const f = frozen[x.p].entries.find(y => y.id === x.i);
    assert.ok(f, `${x.i} is not in ${x.p}.json`);
    assert.equal(x.q, f.quote); assert.equal(x.g, f.page);
    assert.ok(x.t.length && x.t.every(t => f.subs.includes(t)));
  }
  for (const [code, j] of Object.entries(frozen)) {
    const mine = out.entries.filter(x => x.p === code).length, want = j.entries.filter(y => y.subs.some(s => THEMES.some(([k]) => k === s))).length;
    assert.equal(mine, want, `${code}: no proposal lost`);
  }
});

test('the 13 themes are the app\'s sub-themes, in its order', () => {
  const src = readFileSync(at('../../web/src/app/core/site/themes.ts'), 'utf8');
  const keys = [...src.matchAll(/\{ key: '(\w+)', theme: '\w+', label: '([^']+)', committees/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(THEMES, keys);
  assert.deepEqual(Object.keys(TOPICS), keys.map(k => k[0]));
});

test('topics: unique ids, each theme has some, every id on a proposal exists in its theme', () => {
  const ids = new Set();
  for (const t of out.themes) { assert.ok(t.topics.length >= 5, t.key); for (const x of t.topics) { assert.ok(x.id.startsWith(t.key + '.')); assert.ok(!ids.has(x.id), x.id); ids.add(x.id); } }
  for (const x of out.entries) for (const a of x.a ?? []) { assert.ok(ids.has(a), a); assert.ok(x.t.includes(a.split('.')[0])); }
});

test('topics: a theme\'s topics cover most of its proposals, and none matches nothing', () => {
  for (const t of out.themes) {
    const es = out.entries.filter(e => e.t.includes(t.key)), hit = es.filter(e => (e.a ?? []).some(a => a.startsWith(t.key + '.'))).length;
    assert.ok(hit / es.length > 0.5, `${t.key}: only ${hit} of ${es.length}`);
    for (const x of t.topics) assert.ok(es.some(e => (e.a ?? []).includes(x.id)), `${x.id} matches nothing`);
  }
});

test('topicsOf: accents and case do not matter, and a quote can fall in two topics', () => {
  assert.deepEqual(topicsOf('habitacao', 'Congelar as RENDAS e reabilitar imóveis DEVOLUTOS'), ['rendas', 'reabilitacao']);
  assert.deepEqual(topicsOf('saude', 'Contratar médicos de família'), ['medicos', 'primarios']);
  assert.deepEqual(topicsOf('saude', 'Algo sem nenhum assunto'), []);
  assert.equal(fold('Ação'), 'acao');
});

test('stanceOf: only the opening verb counts; silence and a gerund are no stance', () => {
  assert.equal(stanceOf('Manter a Contribuição do Sector Bancário'), 'mantem');
  assert.equal(stanceOf('Continuar a apoiar a Startup Portugal'), 'mantem');
  assert.equal(stanceOf('«Preservar o SNS»'), 'mantem');
  assert.equal(stanceOf('Não aumentar impostos'), 'recusa');
  assert.equal(stanceOf('não renovar os contratos'), 'recusa');
  assert.equal(stanceOf('Rejeitar o Pacto em matéria de Migração'), 'recusa');
  assert.equal(stanceOf('Recusar a proposta'), 'recusa');
  assert.equal(stanceOf('Não tendo esta Agenda avançado com o Governo, o PS retomará'), null);
  assert.equal(stanceOf('Criar um novo imposto'), null);
  assert.equal(stanceOf('Reforçar a manutenção das escolas'), null);
});

test('the stance of a proposal in the file is the one its quote gives', () => {
  for (const x of out.entries) assert.equal(x.s ?? null, stanceOf(x.q), x.i);
  assert.ok(out.entries.filter(x => x.s === 'mantem').length > 50);
});
