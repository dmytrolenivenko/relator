import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «A tua vida primeiro» (docs/arquivo/plano-vida-primeiro.md): the eight life cards are one fixed table (vida.ts). Every topic must exist
 * in the programmes file with enough speakers, every theme pick must be a real sub-theme with laws in the game, and three cards never
 * break the games' limits. Real data: web/public/programas/defendem.json, data/votes.json, data/candidaturas.json.
 */
const V = await importTs('src/app/features/vota-tu/vida.ts');
const PM = await importTs('src/app/features/vota-tu/percurso-prometem.ts');
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const TH = await importTs('src/app/core/site/themes.ts');
const PUB = path.resolve(import.meta.dirname, '../../web/public');
const read = f => JSON.parse(fs.readFileSync(path.join(PUB, f), 'utf8'));
const def = read('programas/defendem.json');
const cf = read('data/candidaturas.json');
const data = D.buildVotaTuData(read('data/votes.json'), read('data/parties.json'), () => null, undefined, undefined, undefined, undefined, cf.candidaturas);
const units = cf.candidaturas.map(c => c.code);
const progOf = u => cf.candidaturas.find(c => c.code === u)?.programme ?? null;
const CODE = new Map(data.themes.map(t => [t.id, TH.committeeCode(t.name)]));
const inPick = (pick, l) => { const [t, s] = pick.split(':'); const f = TH.readThemeFilter(t, s ?? null); return TH.themeFilterOn(f) && TH.matchesCommittee(CODE.get(l.theme), f); };
const themeOfTopic = id => { const s = TH.THEME_SUBS.find(x => x.key === id.split('.')[0]); return s ? `${s.theme}:${s.key}` : null; };

test('eight cards, unique ids, each with an icon, a label, topics and picks', () => {
  assert.equal(V.VIDA.length, 8);
  assert.equal(new Set(V.VIDA.map(v => v.id)).size, 8);
  for (const v of V.VIDA) { assert.ok(v.icon && v.label, v.id); assert.ok(v.topics.length >= 1, v.id); assert.ok(v.picks.length >= 1, v.id); }
});

test('every topic exists in the programmes file, belongs to one of the card\'s picks, and has at least 2 programmes speaking', () => {
  const ids = new Set(def.themes.flatMap(t => t.topics.map(x => x.id)));
  const sp = PM.topicSpeakers(def, units, progOf);
  for (const v of V.VIDA) for (const t of v.topics) {
    assert.ok(ids.has(t), `${v.id}: ${t} not in defendem.json`);
    assert.ok(v.picks.includes(themeOfTopic(t)), `${v.id}: ${t} outside its picks`);
    assert.ok((sp[t] ?? 0) >= 2, `${v.id}: ${t} has ${sp[t] ?? 0} speakers`);
  }
});

test('every pick is a real sub-theme and every card reaches laws in the game', () => {
  for (const v of V.VIDA) {
    for (const p of v.picks) { const [t, s] = p.split(':'); assert.ok(TH.THEME_SUBS.some(x => x.key === s && x.theme === t), `${v.id}: ${p}`); }
    const n = data.all.filter(l => v.picks.some(p => inPick(p, l))).length;
    assert.ok(n >= 5, `${v.id}: only ${n} laws`);
  }
});

test('toggleLife: tap order, at most 3, unknown ids ignored', () => {
  let s = [];
  for (const id of ['casa', 'saude', 'salario', 'impostos']) s = V.toggleLife(s, id);
  assert.deepEqual(s, ['casa', 'saude', 'salario']);
  assert.deepEqual(V.toggleLife(s, 'saude'), ['casa', 'salario']);
  assert.deepEqual(V.toggleLife(['casa'], 'nada'), ['casa']);
});

test('picksOfLife: every card gets its first theme before any card gets a second, never more than 3', () => {
  assert.deepEqual(V.picksOfLife(['salario', 'casa', 'saude']), ['social:trabalho', 'economia:habitacao', 'social:saude']);
  assert.deepEqual(V.picksOfLife(['salario', 'casa']), ['social:trabalho', 'economia:habitacao', 'economia:economia']);
  assert.deepEqual(V.picksOfLife(['seguranca', 'imigracao']), ['seguranca:justica'], 'one committee, one pick');
  for (const a of V.VIDA) for (const b of V.VIDA) for (const c of V.VIDA) {
    const p = V.picksOfLife([a.id, b.id, c.id]);
    assert.ok(p.length >= 1 && p.length <= 3);
    for (const x of [a, b, c]) assert.ok(x.picks.some(k => p.includes(k)), `${a.id},${b.id},${c.id}: ${x.id} lost`);
  }
});

test('topicsOfLife: round-robin within the act-1 limits (4 topics, 3 themes): every picked card plays', () => {
  const ok = (taken, t) => PM.canPick(taken, t, themeOfTopic);
  assert.deepEqual(V.topicsOfLife(['salario', 'casa', 'saude'], ok), ['trabalho.salarios', 'habitacao.rendas', 'saude.primarios', 'habitacao.compra']);
  for (const a of V.VIDA) for (const b of V.VIDA) for (const c of V.VIDA) {
    const ids = [...new Set([a.id, b.id, c.id])], t = V.topicsOfLife(ids, ok);
    assert.ok(t.length <= PM.N_ROUNDS);
    for (const id of ids) assert.ok(V.lifeCard(id).topics.some(x => t.includes(x)), `${ids}: ${id} has no topic`);
  }
});

test('lifeOfLaw: the picked cards a law belongs to, in tap order', () => {
  const law = data.all.find(l => inPick('seguranca:justica', l));
  assert.deepEqual(V.lifeOfLaw(['imigracao', 'casa', 'seguranca'], p => inPick(p, law)).map(v => v.id), ['imigracao', 'seguranca']);
  assert.deepEqual(V.lifeOfLaw(['casa'], p => inPick(p, law)), []);
});
