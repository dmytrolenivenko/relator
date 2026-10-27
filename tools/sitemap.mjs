/**
 * sitemap.mjs — relator.pt
 *
 * Writes sitemap.xml into the built site, after `ng build` (web/package.json "build"), from the data
 * the build itself carries: every party, deputy, vote and initiative page that exists today.
 * No download, no data change. Fails loudly if a data file is missing or has a new shape.
 * Usage: node tools/sitemap.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://relator.pt';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'web', 'dist', 'relator-web', 'browser');
const read = name => JSON.parse(fs.readFileSync(path.join(OUT, 'data', name), 'utf8'));

const parties = read('parties.json').parties;
const deputies = read('deputies.json').deputies;
const votes = read('votes.json').votes;
const ini = read('activity.json').initiatives;
const initiatives = ini && typeof ini === 'object' ? Object.keys(ini) : [];
if (![parties, deputies, votes].every(Array.isArray) || !initiatives.length) {
  throw new Error('sitemap.mjs: a data file changed shape (parties, deputies, votes or initiatives).');
}

const paths = [
  '/', '/partidos', '/deputados', '/votacoes', '/iniciativas', '/vota-tu', '/sobre', '/privacidade',
  '/financas', '/orcamento', '/contratos', '/concorrencia', '/mercado', '/parlamento',
  '/influencia', '/leis', '/em-discussao', '/audicoes', '/audiencias', '/registo-ue', '/lei-do-lobby',
  ...parties.map(p => `/partido/${p.slug}`),
  ...deputies.map(d => `/deputado/${d.id}`),
  ...votes.map(v => `/votacao/${v.id}`),
  ...initiatives.map(id => `/iniciativa/${id}`),
  ...entityPaths()
];

/* Finanças is four pages (/orcamento, /contratos, /concorrencia, /mercado): a category, a município and a Barómetro figure open in
 * place there (their old addresses redirect), so they are not pages of their own here. Only /entidade/:nif is (entityPaths). */

/** /entidade/<nif> for every company and body page (docs/build-spec-dinheiro.md M2). Without the derived data: none, as before. */
function entityPaths() {
  const file = name => path.join(OUT, 'derived', name);
  if (!fs.existsSync(file('index.json')) || !fs.existsSync(file('entidades-index.json'))) return [];
  const pages = JSON.parse(fs.readFileSync(file('index.json'), 'utf8')).pages;
  const entities = JSON.parse(fs.readFileSync(file('entidades-index.json'), 'utf8')).entities;
  if (!Array.isArray(entities) || entities.length !== pages) {
    throw new Error(`sitemap.mjs: derived/entidades-index.json has ${entities?.length} entities, derived/index.json says ${pages}.`);
  }
  return entities.map(([nif]) => `/entidade/${nif}`);
}

const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const unique = [...new Set(paths)];
const urlset = list => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + list.map(p => `  <url><loc>${escape(SITE + encodeURI(p))}</loc></url>`).join('\n')
  + '\n</urlset>\n';

// One file up to 49,000 addresses (the limit is 50,000); beyond that a sitemap index over several files.
const MAX = 49000;
if (unique.length <= MAX) {
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), urlset(unique));
  console.log(`sitemap.xml: ${unique.length} pages.`);
} else {
  const files = [];
  for (let i = 0; i < unique.length; i += MAX) {
    const name = `sitemap-${files.length + 1}.xml`;
    fs.writeFileSync(path.join(OUT, name), urlset(unique.slice(i, i + MAX)));
    files.push(name);
  }
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + files.map(f => `  <sitemap><loc>${SITE}/${f}</loc></sitemap>`).join('\n') + '\n</sitemapindex>\n');
  console.log(`sitemap.xml: index of ${files.length} files, ${unique.length} pages.`);
}
