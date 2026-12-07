// Keeps the screens standard (docs/design.md §7.3, §7.4, §2.2). Run: node tools/check-standards.mjs
// Each rule names the ONE shared place that owns the look; a screen that bypasses it fails the check.
// Exit code 1 when anything is found, so it can sit in CI next to check-colours.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'src');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|html|css)$/.test(e.name)) files.push(p);
  }
})(root);

const rel = f => path.relative(root, f).replace(/\\/g, '/');
const problems = [];
const add = (rule, f, line, text) => problems.push(`${rule}\n    ${rel(f)}:${line}  ${text.trim().slice(0, 140)}`);

// [rule name, regex per line, files allowed to contain it]
const BANNED = [
  ['Type scale: whole pixels only (§2.2). Use 12, 13, 14, 15, 16, 18, 20...', /font(-size)?:[^;{}]*\b\d+\.\d+px/, /chart-bars|barometro\.component\.css|viz\//],
  ['Row meta is one short line, number first, no sentence words (§7.3). Write "40% sem concurso", not "dos contratos, ... do dinheiro".', /dos contratos, \{\{|dos contratos\$\{|do dinheiro · \+|depois de assinar<\/span>/, null],
  ['Comparisons come from core/site/vs-mark.ts (▲ acima, ▼ abaixo, = perto), never typed per screen (§7.4).', /['"`](acima|abaixo|perto)( do Governo)?['"`]\s*:\s*['"`]|['"`](mais|menos): /, /vs-mark\.ts|categoria\.util\.ts|category-detail|municipio-inline|ministerios\.component/],
  ['Vote counts are the vote bar (square + number + word), never a typed sentence (§7.4).', /class="counts">\{\{ summary\(\) \}\}/, null],
  ['Party colour note is the PARTY_COLOR_RULE constant, never retyped.', /Cores indicativas, escolhidas/, null],
  ['Hub cards carry a name and a number: no question or "what is it for" line (§1 principle 9).', /class="hub-(ask|use)"/, /styles\.css/],
  ['No intro paragraph under a section heading: heading and numbers say it (§11).', /class="lede">(?!\s*<ng-content|\s*@if|\s*\{\{)[A-ZÁÉÍÓÚ][^<]{70,}/, /about|method|how|privacy|sources|empresas|follow|not-found|search|barometro/],
];

// One rule file per library piece: tools/standards/*.mjs, each `export default { banned: [[rule, regex, allowedRe|null], ...],
// check?(files, add, rel) }`. Loaded here so parallel phases never edit the same guard file.
const standardsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'standards');
const extra = fs.existsSync(standardsDir)
  ? await Promise.all(fs.readdirSync(standardsDir).filter(f => f.endsWith('.mjs')).sort()
      .map(async f => (await import(pathToFileURL(path.join(standardsDir, f)).href)).default))
  : [];
for (const e of extra) BANNED.push(...(e?.banned ?? []));

for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  lines.forEach((l, i) => {
    for (const [rule, re, ok] of BANNED) {
      if (re.test(l) && !(ok && ok.test(rel(f)))) add(rule, f, i + 1, l);
    }
  });
}

// Every .vs-word must be fed through the shared helper.
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  if (/class="vs-word"/.test(s) && !/vsMark|vsWord|vsGap|vs-mark|compare\(|\.word\b/.test(s)) add('A .vs-word must come from core/site/vs-mark.ts.', f, 1, 'class="vs-word"');
}

for (const e of extra) e?.check?.(files, add, rel);

if (problems.length) {
  console.error(`check-standards: ${problems.length} problem(s)\n`);
  const byRule = new Map();
  for (const p of problems) { const [rule, ...rest] = p.split('\n'); byRule.set(rule, [...(byRule.get(rule) ?? []), rest.join('\n')]); }
  for (const [rule, list] of byRule) console.error(`- ${rule}\n${list.join('\n')}\n`);
  process.exit(1);
}
console.log('check-standards: ok');
