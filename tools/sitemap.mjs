/**
 * sitemap.mjs — relator.pt
 *
 * Writes sitemap.xml into the built site, after `ng build` (web/package.json "build"), from the data
 * the build itself carries: every party, deputy, vote, initiative, hearing, audience and EU register organisation page that exists today, and the company and body pages
 * prerender.mjs writes as HTML (lib/prerender.mjs prerenderedEntities: the same list). The other /entidade/<nif> addresses work in the
 * app but serve the shell's HTML to a crawler, so they are left out. <lastmod> where the data dates the page (votes, initiatives:
 * their newest event; entity pages: the contracts' data day).
 * No download, no data change. Fails loudly if a data file is missing or has a new shape.
 * Usage: node tools/sitemap.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, hearingLastmod, initiativeLastmod, orgLastmod, prerenderedEntities, urlset, voteLastmod } from './lib/prerender.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// VP_BUILD_DIR: a build elsewhere (a check on a copy, never web/dist).
const OUT = process.env.VP_BUILD_DIR ? path.resolve(process.env.VP_BUILD_DIR) : path.join(ROOT, 'web', 'dist', 'relator-web', 'browser');
const read = name => JSON.parse(fs.readFileSync(path.join(OUT, 'data', name), 'utf8'));

const parties = read('parties.json').parties;
const deputies = read('deputies.json').deputies;
const votes = read('votes.json').votes;
const ini = read('activity.json').initiatives;
const initiatives = ini && typeof ini === 'object' ? Object.entries(ini) : [];
// Influência (optional, like the steps that write it): every hearing, audience and EU register organisation has its page.
const influence = fs.existsSync(path.join(OUT, 'data', 'influencia.json')) ? read('influencia.json') : null;
const euFile = fs.existsSync(path.join(OUT, 'data', 'registo-ue.json')) ? read('registo-ue.json') : null;
const hearings = influence?.audicoes ?? [], audiences = influence?.audiencias ?? [], orgs = euFile?.rows ?? [];
// The Government (optional, like governo.mjs): one page per ministry.
const ministries = fs.existsSync(path.join(OUT, 'data', 'governo.json')) ? read('governo.json').ministries ?? [] : [];
if (![hearings, audiences, orgs].every(Array.isArray)) throw new Error('sitemap.mjs: influencia.json or registo-ue.json changed shape.');
if (![parties, deputies, votes].every(Array.isArray) || !initiatives.length) {
  throw new Error('sitemap.mjs: a data file changed shape (parties, deputies, votes or initiatives).');
}

/** [path, lastmod | null] */
const entries = [
  ...['/', '/partidos', '/deputados', '/votacoes', '/iniciativas', '/vota-tu', '/vota-tu/palavras-e-votos', '/o-que-defendem', '/sobre', '/privacidade',
    '/governo', '/financas', '/orcamento', '/contratos', '/concorrencia', '/mercado', '/parlamento',
    '/influencia', '/leis', '/em-discussao', '/audicoes', '/audiencias', '/registo-ue', '/lei-do-lobby'].map(p => [p, null]),
  ...parties.map(p => [`/partido/${p.slug}`, null]),
  ...deputies.map(d => [`/deputado/${d.id}`, null]),
  ...ministries.map(m => [`/ministro/${m.slug}`, null]),
  ...votes.map(v => [`/votacao/${v.id}`, voteLastmod(v)]),
  ...initiatives.map(([id, i]) => [`/iniciativa/${id}`, initiativeLastmod(i)]),
  ...hearings.map(h => [`/audicao/${h.id}`, hearingLastmod(h)]),
  ...audiences.map(h => [`/audiencia/${h.id}`, hearingLastmod(h)]),
  ...orgs.map(r => [`/organizacao/${r.id}`, orgLastmod(r)]),
  ...entityEntries()
];

/* Finanças is four pages (/orcamento, /contratos, /concorrencia, /mercado): a category and a município open in place there (their old
 * addresses redirect). An Orçamento area (/orcamento/area/:code), a Barómetro figure (/concorrencia/:id) and a contract ending (/contrato/:id) do have a page of their own in the
 * app (level 3 of their rows), but no HTML is written for them (34 685 contract pages would pass Cloudflare's 20 000-file cap), so a crawler would get the shell: left out, like the other
 * /entidade/<nif>. Only the prerendered /entidade/:nif are listed (entityEntries). */

/** /entidade/<nif> for each company and body page written as HTML (docs/dinheiro/build-spec.md M2). Without the derived data: none, as before. */
function entityEntries() {
  const file = name => path.join(OUT, 'derived', name);
  if (!fs.existsSync(file('index.json')) || !fs.existsSync(file('entidades-lista.json'))) return [];
  const pages = JSON.parse(fs.readFileSync(file('index.json'), 'utf8')).pages;
  const lista = JSON.parse(fs.readFileSync(file('entidades-lista.json'), 'utf8'));
  if (!Array.isArray(lista.rows) || lista.rows.length !== pages) {
    throw new Error(`sitemap.mjs: derived/entidades-lista.json has ${lista.rows?.length} rows, derived/index.json says ${pages} pages.`);
  }
  const day = /^\d{4}-\d{2}-\d{2}/.test(String(lista.asOf ?? '')) ? String(lista.asOf).slice(0, 10) : null;
  return prerenderedEntities(lista.rows).map(([nif]) => [`/entidade/${nif}`, day]);
}

const seen = new Set();
const unique = entries.filter(([p]) => !seen.has(p) && seen.add(p));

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
