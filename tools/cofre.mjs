/**
 * cofre.mjs — relator.pt
 *
 * Builds web/public/data/cofre.json, the party page's «Em 8 perguntas» (plano-cofre-tres-partes.md steps 3 and 4), every day from
 * fresh data. On a temporary copy of the committed analyses (dossie/.work/cofre, so a runner never rewrites them) it reruns the
 * counting scripts on today's Iniciativas XVII: who decides votes (pivo), what happens to each party's own bills (gaveta), the topic
 * tags (temas), the topic sides with today's votes (rumo) and who asked for what (lobby). The AI readings (ai-in/ai-out) are used as
 * committed: new cases enter when the AI job reads them, and each AI line says up to which day it was read.
 * dossie/tools/cofre/publico.mjs then picks the 8 lines and its gate (publico-gate.mjs) stops the run on anything odd; run.mjs then
 * keeps the published copy.
 *
 * The closed legislatures XV and XVI (for U-turns and re-filed bills) never change: downloaded once into dossie/.work/raw (ignored;
 * the data job caches that folder) when missing.
 *
 * Usage: node tools/cofre.mjs
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OUT_DIR, ROOT, arFolder, download } from './lib/official.mjs';

const DOSSIE = path.join(ROOT, 'dossie');
const RAW_OLD = path.join(DOSSIE, '.work', 'raw');
const COMMITTED = path.join(DOSSIE, '.work', 'cofre');
const SCRIPTS = ['pivo', 'gaveta', 'temas', 'rumo', 'lobby'];

// 1. The closed legislatures, once.
fs.mkdirSync(RAW_OLD, { recursive: true });
for (const leg of ['XV', 'XVI']) {
  const file = path.join(RAW_OLD, `Iniciativas${leg}.json`);
  if (fs.existsSync(file) && fs.statSync(file).size > 1e6) continue;
  const { files } = await arFolder('DAIniciativas', leg);
  const f = files.find(x => x.fileName === `Iniciativas${leg}_json.txt`) ?? files[0];
  if (!f) throw new Error(`No Iniciativas file in the «${leg} Legislatura» folder.`);
  const buf = await download(f.url);
  JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, '')); // a broken download stops here, before it is kept
  fs.writeFileSync(`${file}.part`, buf);
  fs.renameSync(`${file}.part`, file);
  console.log(`cofre: Iniciativas ${leg} downloaded (${(buf.length / 1e6).toFixed(0)} MB), kept for later runs.`);
}

// 2. A temporary copy of the committed analyses and AI readings.
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cofre-'));
const env = { ...process.env, COFRE_WORK: work, VP_OUT_DIR: OUT_DIR };

try {
  fs.cpSync(COMMITTED, work, { recursive: true });
  // 3. The counting scripts on today's data, then the 8 lines (gated).
  for (const s of SCRIPTS) {
    console.log(`cofre: ${s}`);
    execFileSync(process.execPath, [...process.execArgv, path.join(DOSSIE, 'tools', 'cofre', `${s}.mjs`)], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  }
  execFileSync(process.execPath, [path.join(DOSSIE, 'tools', 'cofre', 'publico.mjs')], { env, stdio: 'inherit' });
  // The internal weekly report's one line (plano step 6), for the job log: what waits for a person or for the AI. Writes nothing.
  execFileSync(process.execPath, [path.join(DOSSIE, 'tools', 'cofre', 'semana.mjs')], { env: { ...env, SEMANA_DRY: '1' }, stdio: 'inherit' });
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
