import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LINE_IDS, MIN_WITH_VALUE, cofreProblems } from '../../dossie/tools/cofre/publico-gate.mjs';

const UNITS = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const V = { lado: 0.5, promete: 50, manda: 10, cadeira: 2, propostas: 40, autor: 20, dinheiro: 100, escreve: -10 };
const good = () => ({
  units: UNITS,
  axes: Array.from({ length: 9 }, (_, i) => ({ id: `t${i}` })),
  lines: LINE_IDS.map(id => ({ id, rule: 'regra', src: { source: 'ar-iniciativas:x' }, by: Object.fromEntries(UNITS.map(u => [u, { v: V[id], text: 'Uma frase', n: 10 }])) }))
});

test('cofre gate: a sound file passes', () => assert.deepEqual(cofreProblems(good()), []));

test('cofre gate: out-of-range values, broken sentences, missing lines and thin lines are refused', () => {
  const f = good();
  f.lines[1].by.AD.v = 140;                       // a percentage over 100
  f.lines[2].by.CH.text = 'undefined votações';   // a template that lost its number
  for (const u of UNITS.slice(0, UNITS.length - MIN_WITH_VALUE + 1)) f.lines[3].by[u].v = null; // too few candidacies with a number
  const p = cofreProblems(f);
  assert.ok(p.some(x => x.startsWith('promete/AD')));
  assert.ok(p.some(x => x.startsWith('manda/CH: broken')));
  assert.ok(p.some(x => x.startsWith('cadeira: only')));
  const g = good(); g.lines.pop();
  assert.ok(cofreProblems(g).some(x => x.startsWith('lines are')));
  assert.deepEqual(cofreProblems(null), ['not a cofre file (lines/units missing)']);
});

test('cofre gate: the published cofre.json passes, when there is one', t => {
  const file = path.join(import.meta.dirname, '../../web/public/data/cofre.json');
  if (!fs.existsSync(file)) return t.skip('no cofre.json');
  assert.deepEqual(cofreProblems(JSON.parse(fs.readFileSync(file, 'utf8'))), []);
});
