/* Imports one pure TypeScript module from web/ into a node test: transpiled with the typescript package installed under web/, no bundler. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const WEB = path.resolve(import.meta.dirname, '../../../web');
export async function importTs(relFromWeb) {
  let ts;
  try { ts = createRequire(path.join(WEB, 'package.json'))('typescript'); }
  catch { throw new Error('tools/test/lib/ts.mjs: typescript not found under web/node_modules. Run: npm --prefix web ci'); }
  const file = path.join(WEB, relFromWeb);
  const src = fs.readFileSync(file, 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
  // Type-only imports vanish in transpile; a remaining relative import means the module is not pure. Fail loudly.
  if (/^\s*import\s.*from\s+['"]\./m.test(out)) throw new Error(`${relFromWeb} imports a sibling module at runtime; a tested module must be pure`);
  return import('data:text/javascript;base64,' + Buffer.from(out).toString('base64'));
}
