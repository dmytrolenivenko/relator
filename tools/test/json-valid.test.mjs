import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/*
 * Every JSON file the site fetches must parse. On 14 Nov 2026 a hand-resolved merge of `release` into `master` left
 * web/public/data/resumos.json one `},` short; the games fetch it as optional, so nothing crashed and every card
 * silently fell back to the official title. This test names the first file that does not parse.
 */
const PUBLIC = path.resolve(import.meta.dirname, '../../web/public');
const DIRS = ['data', 'programas'];

function jsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? jsonFiles(path.join(dir, e.name)) : e.name.endsWith('.json') ? [path.join(dir, e.name)] : []);
}

for (const d of DIRS) {
  test(`every .json under web/public/${d} parses`, () => {
    const files = jsonFiles(path.join(PUBLIC, d));
    assert.ok(files.length > 0, `no json files found under web/public/${d}`);
    for (const f of files) {
      try { JSON.parse(fs.readFileSync(f, 'utf8')); }
      catch (e) { assert.fail(`${path.relative(PUBLIC, f)} is not valid JSON: ${e.message}`); }
    }
  });
}
