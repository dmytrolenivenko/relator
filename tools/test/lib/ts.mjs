/* Imports one pure TypeScript module from web/ into a node test: transpiled with the typescript package installed under web/, no bundler.
 * Relative imports (`./x`, `../../core/format`) are followed: each file is transpiled once into a temp folder that mirrors web/, so a tested
 * module may import another pure module (the site's formatters in core/format, say). Anything Angular or DOM would fail loudly at import. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const WEB = path.resolve(import.meta.dirname, '../../../web');
let ts, OUT;
const done = new Set();

function load() {
  if (ts) return;
  try { ts = createRequire(path.join(WEB, 'package.json'))('typescript'); }
  catch { throw new Error('tools/test/lib/ts.mjs: typescript not found under web/node_modules. Run: npm --prefix web ci'); }
  OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'relator-ts-'));
  process.on('exit', () => { try { fs.rmSync(OUT, { recursive: true, force: true }); } catch { /* temp folder, the OS clears it */ } });
}

const outFile = (file) => path.join(OUT, path.relative(WEB, file).replace(/\.ts$/, '.mjs'));

/** `./x` → x.ts, or x/index.ts for a folder. */
function resolveTs(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const c of [`${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(c)) return c;
  throw new Error(`tools/test/lib/ts.mjs: ${path.relative(WEB, fromFile)} imports '${spec}', which is not a .ts file under web/`);
}

function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const src = fs.readFileSync(file, 'utf8');
  let out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
  // Type-only imports vanish in transpile; what is left with a relative path is a real runtime import.
  out = out.replace(/(\bfrom\s+|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g, (_m, kw, q, spec) => {
    const dep = resolveTs(file, spec);
    transpile(dep);
    let rel = path.relative(path.dirname(outFile(file)), outFile(dep)).split(path.sep).join('/');
    if (!rel.startsWith('.')) rel = `./${rel}`;
    return `${kw}${q}${rel}${q}`;
  });
  const target = outFile(file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, out);
}

export async function importTs(relFromWeb) {
  load();
  const file = path.join(WEB, relFromWeb);
  transpile(file);
  return import(pathToFileURL(outFile(file)).href);
}
