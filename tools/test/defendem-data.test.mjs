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

test('curation layers (docs/frases-curadoria-2026-12-18.md): game sentences are a part of «O que defendem», the grid ones are game ones, no party flooded', () => {
  const layers = JSON.parse(readFileSync(at('../programas/curadoria-camadas.json'), 'utf8'));
  const byId = new Map(out.entries.map(e => [e.i, e]));
  for (const id of [...Object.keys(layers.defendem), ...layers.jogos]) assert.ok(byId.has(id), `${id} of curadoria-camadas.json is not in the programmes`);
  for (const e of out.entries) if (e.c !== undefined) assert.ok(e.c === 2 || e.c === 3, e.i);
  for (const id of layers.jogos) { assert.equal(byId.get(id).c, 3, id); assert.ok(id in layers.defendem, `${id}: a game sentence is also shown in «O que defendem»`); }
  for (const [t, row] of Object.entries(layers.grelha)) for (const [p, id] of Object.entries(row)) {
    const e = byId.get(id);
    assert.equal(e.p, p, `${t}: ${id} is not ${p}'s`); if (layers.lider[t]?.[p] === id) assert.ok(e.k.includes(t), `${id} marks its grid topic ${t}`); assert.equal(e.c, 3, `${id}: a grid sentence is a game one`);
  }
  // The leads (playtest 2026-12-18): every party × topic of «O que defendem» has one, shown, its own; in a game topic it is the grid's.
  // A lead never starts in the middle of a sentence («e que…», «ou com…», «a promoção…») when the party has a whole one on the topic.
  const mid = /^(?:(?:e|ou|mas|que|com|a|o|as|os|da|do|de|em|na|no|para|por)\s|\p{Ll}\p{L}*(?:ando|endo|indo)\s)/u;
  for (const [t, row] of Object.entries(layers.lider)) for (const [p, id] of Object.entries(row)) {
    const e = byId.get(id);
    assert.equal(e.p, p, `${t}: ${id} is not ${p}'s`); assert.ok(e.c && e.k.includes(t), `${id} is shown and marks its lead topic ${t}`);
    if (layers.grelha[t]?.[p] && !mid.test(byId.get(layers.grelha[t][p]).q)) assert.equal(id, layers.grelha[t][p], `${t}/${p}: in a game topic the lead is the grid sentence`);
    if (mid.test(e.q)) assert.ok(!out.entries.some(x => x.p === p && x.c && x.a?.includes(t) && /^\p{Lu}/u.test(x.q)), `${t}/${p}: ${id} opens mid-sentence although a whole one is there`);
  }
  // The point of it: no programme shows more than half of what the biggest one shows (PAN 1 303 and L 1 712 in the archive).
  const shown = {}; for (const e of out.entries) if (e.c) shown[e.p] = (shown[e.p] ?? 0) + 1;
  assert.ok(Object.values(shown).reduce((a, b) => a + b, 0) < out.entries.length / 2, 'O que defendem shows less than half the archive');
  assert.ok(Object.values(shown).every(n => n <= 700), JSON.stringify(shown));
  // Every sentence that names a party is out of the games (the games are blind), and the words are never changed by the layer.
  const named = /\b(?:Iniciativa Liberal|Partido Socialista|PCP|CDU|PAN|Livre|LIVRE|Chega|CHEGA|Bloco de Esquerda)\b/;
  for (const e of out.entries.filter(e => e.c === 3)) assert.ok(!named.test(e.q), `${e.i} names a party`);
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
  assert.deepEqual(topicsOf('saude', 'Contratar médicos de família'), ['primarios']);
  assert.deepEqual(topicsOf('saude', 'Contratar médicos e enfermeiros'), ['medicos']);
  assert.deepEqual(topicsOf('ambiente', 'Aguardar a decisão'), []);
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

test('a quote marked for the blind game names no party and reads alone (8 to 22 words, no PDF hyphen)', () => {
  const blind = out.entries.filter(e => e.b);
  assert.ok(blind.length > 2000);
  for (const e of blind) {
    const n = e.q.trim().split(/\s+/).length;
    assert.ok(n >= 8 && n <= 22, e.i);
    assert.ok(!/(?<![\p{L}\d-])(PS|PSD|CDS|CDS-PP|AD|CHEGA|Chega|IL|Iniciativa Liberal|LIVRE|Livre|PCP|CDU|BE|Bloco|PAN|ADN|JPP)(?![\p{L}\d-])/u.test(e.q), e.i + ': ' + e.q);
    assert.ok(e.a?.length, e.i);
  }
});

test('almost every topic can be played blind by at least three programmes', () => {
  let ok = 0, all = 0;
  for (const t of out.themes) for (const x of t.topics) { all++; if (new Set(out.entries.filter(e => e.b && e.a?.includes(x.id)).map(e => e.p)).size >= 3) ok++; }
  assert.ok(ok / all > 0.9, `${ok} of ${all}`);
});

/*
 * Owner 21-12-2026 («check they are all good for prod»): what «Principais» and the games show reads on its own and has no PDF defect.
 * A sentence starting mid-way, with a word the PDF broke, or (games) opening in capitals stays only under «Todas»
 * (tools/programas/curadoria-frases.mjs `midSentence`, `pdfSplit`, `shouts`). The page capitalises a list item (core/util/text.ts `showQuote`).
 */
test('shown sentences: none starts mid-way or carries a word broken by the PDF; no game sentence opens in capitals', () => {
  const MID = /^(?:e|ou|mas|que|com|sem|de|da|do|das|dos|em|na|no|nas|nos|ao|aos|à|às|para|por|pela|pelo|se|nomeadamente|designadamente|incluindo|bem como|também)\s|^\p{L}+(?:ando|endo|indo)(?![\p{L}])/u;
  const bad = out.entries.filter(x => x.c >= 2 && (MID.test(x.q.trim()) || /\p{L}- (?!e |ou )\p{Ll}/u.test(x.q))).map(x => `${x.i}: ${x.q.slice(0, 60)}`);
  assert.deepEqual(bad, []);
  const shout = out.entries.filter(x => x.c === 3 && /^[\p{Lu}\d\s,.%€()–-]{20,}/u.test(x.q.trim())).map(x => `${x.i}: ${x.q.slice(0, 60)}`);
  assert.deepEqual(shout, []);
});
