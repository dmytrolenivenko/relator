/*
 * Theme audit for «O teu percurso»: plays N journeys headless (percurso-sim.mjs) and prints, per journey, the topics picked
 * and every law title and debate sentence the reader saw, act by act, so off-theme items can be read and counted.
 * node tools/sim/percurso-themes.mjs [N=40] [out.txt]
 */
import fs from 'node:fs';
import { makeGame, play, clone } from './percurso-sim.mjs';

const N = +(process.argv[2] ?? 40), out = process.argv[3];
const game = await makeGame('base');
const label = new Map(game.def.themes.flatMap(t => t.topics.map(x => [x.id, `${x.label} [${t.label}]`])));
const lines = [];
for (let i = 0; i < N; i++) {
  const X = ['PS', 'AD', 'CH', 'IL', 'L', 'BE', 'PCP'][i % 7];
  const r = await play(game, clone(X, 0.15), 9001 + i * 31);
  if (r.error || !r.seen) { lines.push(`#${i} ERROR ${r.error ?? 'no seen'}`); continue; }
  const s = r.seen;
  lines.push(`#${i} ${r.door} · ${s.topics.map(t => label.get(t) ?? t).join(' | ')}`);
  for (const k of ['bills', 'cards', 'lines', 'final']) for (const t of s[k]) lines.push(`  ${k.padEnd(5)} ${t.slice(0, 150)}`);
  for (const d of s.duel) { lines.push(`  duel  «${d.topic}»`); for (const q of d.q) lines.push(`        - ${q.slice(0, 140)}`); }
}
game.cleanup();
const txt = lines.join('\n');
if (out) fs.writeFileSync(out, txt); else console.log(txt);
console.log(`done ${N}`);
