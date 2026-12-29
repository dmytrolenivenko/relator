/*
 * Cofre: split lobby packs 2..6 into smaller packs (lobby-<k><a|b|c>.json, ~45 items) so one agent can read a whole pack,
 * and merge the agents' outputs back into ai-out/lobby-<k>.json (same order as the big pack, keys checked).
 * Usage: node tools/cofre/lobby-split.mjs split | merge
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, readJson } from './lib.mjs';

const IN = path.join(WORK, 'ai-in'), OUT = path.join(WORK, 'ai-out'), PER = 45, PACKS = [2, 3, 4, 5, 6];
const parts = n => Array.from({ length: Math.ceil(n / PER) }, (_, j) => String.fromCharCode(97 + j));
const mode = process.argv[2];
for (const k of PACKS) {
  const big = readJson(path.join(IN, `lobby-${k}.json`));
  if (mode === 'split') {
    parts(big.length).forEach((s, j) => fs.writeFileSync(path.join(IN, `lobby-${k}${s}.json`), JSON.stringify(big.slice(j * PER, (j + 1) * PER), null, 1)));
    console.log(`lobby-${k}`, big.length, '→', parts(big.length).map(s => k + s).join(' '));
  } else if (mode === 'merge') {
    const out = [];
    for (const s of parts(big.length)) { const f = path.join(OUT, `lobby-${k}${s}.json`); if (!fs.existsSync(f)) { console.log('missing', f); out.length = 0; break; } out.push(...readJson(f)); }
    const bad = big.filter((x, j) => out[j]?.n !== x.n).length;
    if (out.length !== big.length || bad) { console.log(`lobby-${k}: NOT merged (${out.length}/${big.length}, ${bad} key mismatches)`); continue; }
    fs.writeFileSync(path.join(OUT, `lobby-${k}.json`), JSON.stringify(out));
    console.log(`lobby-${k}: merged ${out.length}`);
  } else { console.log('usage: split | merge'); break; }
}
