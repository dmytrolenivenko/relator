/*
 * «Para que lado», laws only: how much each published law with a side changes (alto / médio / baixo), so one IRC cut does not
 * weigh the same as one small exemption. Same blind text as the side packs. → .work/cofre/ai-in/rumo-peso.json (one AI pack).
 * Manual: run after rumo.mjs when the set of laws changes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, readJson } from './lib.mjs';
import { aiLine } from './rumo-regras.mjs';

const IN = path.join(WORK, 'ai-in');
const text = {};
for (const f of fs.readdirSync(IN).filter(f => /^rumo-\d+\.json$/.test(f))) for (const x of readJson(path.join(IN, f))) text[x.key.split(':')[0]] ||= x;
const seen = new Set(), rows = [];
for (const l of readJson(path.join(WORK, 'rumo.json')).lines) for (const x of l.laws) {
  if (seen.has(x.id)) continue; seen.add(x.id); const t = text[x.id] || {};
  rows.push({ key: x.id, title: t.title || x.title, official: t.official, text: t.text });
}
fs.writeFileSync(path.join(IN, 'rumo-peso.json'), JSON.stringify(rows, null, 1));
console.log('laws', rows.length);
