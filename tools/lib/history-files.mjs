/**
 * history-files.mjs — relator.pt
 *
 * What the history keeps of a day: the files worth looking back at, by name. Used by history.mjs (what to save) and
 * history-backfill.mjs (what to read from git). The rule: keep what the site stated as a fact that day; leave out what
 * is a slice of another kept file, fixed text or an index rebuilt from the bucket.
 *
 * Kept, from web/public/data: the files below, every deputados/<id>.json and every orcamento-alteracoes/<year>.json (the budget
 * amendments not approved, each with its votes); contratos/<year>.json until tools/contracts.mjs was retired, 1 Nov 2026 (the contract
 * totals are in derived/categorias.json since).
 * Kept, from web/public/derived (not in git, built monthly): the Finanças totals and the entity lists, as "derived/<file>".
 * Left out: summary.json (a slice of votes + parties), glossary.json (text, in git), archive.json and history.json
 * (indexes of the bucket), raw/ (the official files: archive.mjs keeps them), logos/ (archived as files too),
 * derived/entidades/ and derived/agenda/ (~230 MB of per-company pages, rebuilt from the archived zips).
 */
import fs from 'node:fs';
import path from 'node:path';

export const DATA_FILES = [
  'parties.json', 'votes.json', 'deputies.json', 'activity.json', 'percurso.json',
  'influencia.json', 'registo-ue.json', 'plenario.json',
  'budget.json', 'orcamento-alteracoes.json', 'concursos.json',
  'flags.json', 'derived-sources.json'
];
export const DATA_FOLDERS = ['deputados', 'orcamento-alteracoes'];
export const DERIVED_FILES = [
  'barometro.json', 'categorias.json', 'municipios.json', 'tutelas.json', 'fundos.json', 'index.json',
  'entidades-index.json', 'entidades-lista.json'
];
/** Without these the day is not worth keeping: the job stops instead. */
export const REQUIRED = ['parties.json', 'votes.json'];

/** The day's files as { rel, abs }, sorted by rel; `missing` lists the named files not there (optional ones only). */
export function historyFiles(dataDir, derivedDir) {
  const found = new Map();
  const add = (rel, abs) => { if (fs.existsSync(abs) && fs.statSync(abs).isFile()) found.set(rel, abs); };
  for (const rel of DATA_FILES) add(rel, path.join(dataDir, rel));
  for (const dir of DATA_FOLDERS) {
    const abs = path.join(dataDir, dir);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs)) if (f.endsWith('.json')) add(`${dir}/${f}`, path.join(abs, f));
  }
  for (const f of DERIVED_FILES) add(`derived/${f}`, path.join(derivedDir, f));
  const missing = [...DATA_FILES, ...DERIVED_FILES.map(f => `derived/${f}`)].filter(rel => !found.has(rel));
  const absent = REQUIRED.filter(rel => !found.has(rel));
  if (absent.length) throw new Error(`No ${absent.join(', ')} in ${dataDir}: run the data scripts first.`);
  const files = [...found.entries()].map(([rel, abs]) => ({ rel, abs })).sort((a, b) => a.rel.localeCompare(b.rel));
  return { files, missing };
}

/** The deputy ids a day has files for ("deputados/1132.json" → "1132"). */
export const deputyIdsOf = rels => rels.filter(r => /^deputados\/\d+\.json$/.test(r)).map(r => r.slice(10, -5));
