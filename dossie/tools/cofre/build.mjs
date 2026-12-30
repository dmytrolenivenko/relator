/*
 * Rebuilds the cofre: the analyses (no AI), the AI check, the portraits and the page. Run: node tools/cofre/build.mjs
 * Needs .work/raw/IniciativasXV.json and IniciativasXVI.json (see README). The AI judgements (.work/cofre/ai-out/) are NOT redone:
 * after new data, run packs.mjs and the agents again (tools/cofre/prompt-verifica.md), or verifica.mjs will fail on changed inputs.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
for (const s of ['pivo', 'dissidencia', 'gaveta', 'sala', 'comissao', 'tempo', 'autor', 'extras', 'temas', 'lobby', 'verifica', 'oe', 'rumo', 'retratos', 'painel', 'publico', 'semana']) {
  console.log('▶', s); execFileSync(process.execPath, [path.join(import.meta.dirname, s + '.mjs')], { stdio: 'inherit' });
}
