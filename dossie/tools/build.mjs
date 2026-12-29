/*
 * Rebuilds the whole party dossier except the AI reading: facts → metrics → portraits → dashboard, then checks every citation.
 * The AI reading (docs/ia/, docs/temas/*.ia.md) is written by agents with tools/prompts/ and is NOT redone
 * here; after new votes, rerun it when the facts have moved enough to matter.
 * Run: node tools/build.mjs
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const here = import.meta.dirname;
for (const s of ['dossie.mjs', 'metricas.mjs', 'retratos.mjs', 'painel.mjs', 'check.mjs']) {
  console.log(`\n▶ ${s}`);
  execFileSync(process.execPath, [path.join(here, s)], { stdio: 'inherit' });
}
