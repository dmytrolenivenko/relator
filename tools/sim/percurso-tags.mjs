/*
 * Tag audit for «O teu percurso»: every law of the game's pool with its TAGS, as the game reads them (owner 21-12-2026: «each law has
 * tags: the official theme Parliament gives it, and the "A tua vida" themes»).
 *   - official theme: the sub-theme of its committee (core/site/themes.ts THEME_SUBS, read through the game's own `inPick`);
 *   - life tags: the life cards (vida.ts) whose title rule the law matches, inside one of the card's committees (the game's `lifeTest`).
 * Prints the counts (laws with no official theme, laws per theme, per life tag, laws with no life tag) and, with an out file, every
 * law with its tags, so the tags can be read by a person.
 * node tools/sim/percurso-tags.mjs [out.tsv]
 */
import fs from 'node:fs';
import { makeGame } from './percurso-sim.mjs';

const out = process.argv[2];
const game = await makeGame('base');
const { S, V, G } = game;
const subs = S.PICKS.flatMap(t => t.subs.length ? t.subs.map(s => ({ key: s.key.split(':').pop(), label: s.label })) : [{ key: t.key, label: t.label }]);
const tags = G.probe().tags;
const rows = S.ALL.map(l => ({ l, t: tags(l) }));
const by = (f) => { const m = new Map(); for (const r of rows) for (const k of f(r)) m.set(k, (m.get(k) ?? 0) + 1); return m; };
const off = by(r => [r.t.tema ?? '(sem tema)']), life = by(r => r.t.vida.length ? r.t.vida : ['(sem tag de vida)']);
console.log(`Leis no jogo: ${rows.length}`);
console.log(`Sem tema oficial: ${off.get('(sem tema)') ?? 0}`);
console.log('\nTema oficial (comissão):');
for (const s of subs) console.log(`  ${String(off.get(s.key) ?? 0).padStart(4)}  ${s.label}`);
console.log('\nTemas «A tua vida»:');
for (const v of V.VIDA) console.log(`  ${String(life.get(v.id) ?? 0).padStart(4)}  ${v.label}`);
console.log(`  ${String(life.get('(sem tag de vida)') ?? 0).padStart(4)}  (nenhum)`);
const multi = rows.filter(r => r.t.vida.length > 1).length;
console.log(`Com 2+ tags de vida: ${multi}`);
if (out) {
  const label = new Map(subs.map(s => [s.key, s.label]));
  fs.writeFileSync(out, ['id\ttema\tvida\ttitulo', ...rows.map(r => [r.l.id, label.get(r.t.tema) ?? '', r.t.vida.join(','), r.l.title.replace(/\s+/g, ' ')].join('\t'))].join('\n'));
  console.log(`\n${rows.length} linhas em ${out}`);
}
game.cleanup();
