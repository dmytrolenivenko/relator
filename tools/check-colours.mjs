// Colour lint (docs/design.md §4): the greys, vote colours and system colours live in :root tokens or one core/*.ts file.
// Fails when a component or stylesheet holds a retired colour, or a hex that a token or core file already owns.
// Run: node tools/check-colours.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../web/src');
const SOURCE = ['core/site/themes.ts', 'core/site/org-types.ts', 'core/site/party-colors.ts', 'core/site/sections.ts'];
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const HEX = /#[0-9A-Fa-f]{6}\b/g;

const owned = new Set();
for (const f of SOURCE) for (const m of read('app/' + f).matchAll(HEX)) owned.add(m[0].toUpperCase());
// Tokens whose value components must take from var(--…); styles.css :root (first 60 lines) is where they are defined.
const TOKENS = /--(none|rest|ext|ext-now|pos-f|pos-c|green-2|kind-[0-3]|warn|warn-mid|warn-line|green-line|band-2|paper):\s*(#[0-9A-Fa-f]{6})/g;
for (const m of read('styles.css').split('\n').slice(0, 60).join('\n').matchAll(TOKENS)) owned.add(m[2].toUpperCase());

// Values retired on 30-10-2026 (docs/design.md §4.6 audit); they must not come back.
const retired = ['#B9C0BB', '#B9C1BB', '#8A948E', '#8E9891', '#7B8188', '#7C8835', '#1F6A33', '#9E2B20', '#2E8540', '#4A7F63',
  '#2F6F4F', '#8FB59E', '#D7141A', '#F28C1E', '#E8559A', '#0B6E4F', '#14A6DE', '#8CBF3F', '#29B3A6'];

const bad = [];
const checkFile = p => {
  const isRoot = p.endsWith('styles.css');
  fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(HEX)) {
      const hex = m[0].toUpperCase();
      const where = `${path.relative(root, p)}:${i + 1}`;
      if (retired.includes(hex)) bad.push(`${where} retired ${hex}`);
      else if (owned.has(hex) && !(isRoot && i < 60)) bad.push(`${where} ${hex} belongs to a token or core file, use it`);
    }
  });
};
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return walk(p);
  const unix = p.split(path.sep).join('/');
  if (/\.(ts|css|html)$/.test(e.name) && !/vota-tu/.test(unix) && !SOURCE.some(s => unix.endsWith(s))) checkFile(p);
});

walk(path.join(root, 'app'));
checkFile(path.join(root, 'styles.css'));
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('colours ok');
