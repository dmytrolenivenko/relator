/**
 * slices.mjs — relator.pt
 *
 * Runs in the web build after sitemap.mjs and before prerender.mjs (web/package.json "build"). Cuts small files out of the big published
 * ones, into the build output only (nothing new is committed, every receipt stays the published one):
 *   data/sources.json               every sources[] entry of the data files, once per id, + the party logos (the Fontes tab of /sobre)
 *   data/resumos/<00-63>.json       resumos.json by initiative id % 64 (one summary without the 6 MB file)
 *   ia/explicacoes/<00-63>.json     ia/explicacoes.json the same way (tools/explicacoes.mjs publish)
 *   derived/agenda/onde/<00-99>.json  contract id → agenda shard slug, by the id's last two digits (/contrato/:id without ?d=)
 * `ng serve` has none of these: every reader falls back to the big file when a slice answers 404.
 * Usage: node tools/slices.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { agendaLookup, resumosShards, sourcesIndex } from './lib/slices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// VP_BUILD_DIR: a build elsewhere (a check on a copy, never web/dist).
const OUT = process.env.VP_BUILD_DIR ? path.resolve(process.env.VP_BUILD_DIR) : path.join(ROOT, 'web', 'dist', 'relator-web', 'browser');
const file = (...p) => path.join(OUT, ...p);
const read = (...p) => JSON.parse(fs.readFileSync(file(...p), 'utf8'));
const write = (rel, json) => { fs.mkdirSync(path.dirname(file(rel)), { recursive: true }); fs.writeFileSync(file(rel), JSON.stringify(json)); };

// 1. sources.json
// The files the Fontes tab read one by one, and nothing else: resumos.json alone carries 2,000+ per-initiative sources the tab never listed.
const wanted = ['data/parties.json', 'data/votes.json', 'data/deputies.json', 'data/activity.json', 'data/deputados/shared.json', 'data/glossary.json',
  'data/budget.json', 'data/orcamento-alteracoes.json', 'data/concursos.json', 'data/influencia.json', 'data/registo-ue.json',
  'derived/index.json', 'derived/barometro.json', 'derived/fundos.json'];
const present = wanted.filter(r => fs.existsSync(file(r)));
const missing = wanted.filter(r => !present.includes(r));
const index = sourcesIndex(present.map(r => read(r)), fs.existsSync(file('data/parties.json')) ? read('data/parties.json') : null);
write('data/sources.json', { generatedAt: new Date().toISOString(), ...index });

// 2. resumos shards
let shards = 0;
if (fs.existsSync(file('data/resumos.json'))) {
  for (const [k, v] of resumosShards(read('data/resumos.json'))) { write(`data/resumos/${String(k).padStart(2, '0')}.json`, v); shards++; }
}

// 2b. explicacoes shards (same cut as the summaries)
let expl = 0;
if (fs.existsSync(file('ia/explicacoes.json'))) {
  for (const [k, v] of resumosShards(read('ia/explicacoes.json'))) { write(`ia/explicacoes/${String(k).padStart(2, '0')}.json`, v); expl++; }
}

// 3. agenda lookup
let lookups = 0, ids = 0;
if (fs.existsSync(file('derived/agenda/index.json'))) {
  const skip = new Set(['index', 'painel', 'perfis']);
  const list = fs.readdirSync(file('derived/agenda')).filter(n => n.endsWith('.json') && !skip.has(n.slice(0, -5)))
    .map(n => ({ slug: n.slice(0, -5), rows: read('derived/agenda', n).rows }));
  for (const [k, v] of agendaLookup(list)) { write(`derived/agenda/onde/${k}.json`, v); lookups++; ids += Object.keys(v).length; }
}

console.log(`slices: ${index.sources.length} sources, ${shards} resumos shards, ${expl} explicacoes shards, ${lookups} agenda lookups (${ids} ids)${missing.length ? `; absent: ${missing.join(', ')}` : ''}.`);
