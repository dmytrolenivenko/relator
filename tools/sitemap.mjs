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
  '/', '/partidos', '/deputados', '/votacoes', '/iniciativas', '/vota-tu', '/sobre',
  ...parties.map(p => `/partido/${p.slug}`),
  ...deputies.map(d => `/deputado/${d.id}`),
  ...votes.map(v => `/votacao/${v.id}`),
  ...initiatives.map(id => `/iniciativa/${id}`)
];
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + [...new Set(paths)].map(p => `  <url><loc>${escape(SITE + encodeURI(p))}</loc></url>`).join('\n')
  + '\n</urlset>\n';
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), xml);
console.log(`sitemap.xml: ${new Set(paths).size} pages.`);
