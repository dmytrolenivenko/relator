/**
 * prerender.mjs — relator.pt
 *
 * Runs after `ng build` and sitemap.mjs (web/package.json "build"). Writes each public page as its own HTML file, with the page's real
 * title, description and main facts in it, so search engines and AI crawlers that do not run JavaScript read the page; a browser shows
 * the same text for a moment and the app then replaces it. Pages: every party, deputy, vote and initiative, the sections, every hearing, audience and EU register organisation, and the
 * biggest companies and bodies (ENTITY_PAGES). Any other address still gets the app's own index.html, as before.
 * `partido/psd.html` is served at /partido/psd by Cloudflare (html_handling), with no redirect; index.html becomes the home text.
 * Also writes llms.txt. No download, no data change. Fails loudly: a data file with a new shape, a page with no text, too many files.
 * Pure builders and the wording: tools/lib/prerender.mjs, web/src/app/core/site/seo-text.ts. Usage: node tools/prerender.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATIC_PAGES, deputyPage, entityPage, hearingPage, initiativePage, llmsTxt, orgPage, partyPage, prerenderedEntities, render, staticPage, votePage } from './lib/prerender.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// VP_BUILD_DIR: a build elsewhere (a check on a copy, never web/dist).
const OUT = process.env.VP_BUILD_DIR ? path.resolve(process.env.VP_BUILD_DIR) : path.join(ROOT, 'web', 'dist', 'relator-web', 'browser');

/** Companies and bodies given their own HTML: prerenderedEntities in lib/prerender.mjs (ENTITY_PAGES, biggest first; sitemap.mjs lists the
 *  same ones). Cloudflare serves at most 20,000 files per version on the Free plan (100,000 on Paid): the whole site must stay under. */
const FILE_LIMIT = 19_500;
const LIST_LINKS = 100;

const read = (...p) => JSON.parse(fs.readFileSync(path.join(OUT, ...p), 'utf8'));
const exists = (...p) => fs.existsSync(path.join(OUT, ...p));

function main() {
  const parties = read('data', 'parties.json').parties;
  const { deputies, legislature } = read('data', 'deputies.json');
  const votes = read('data', 'votes.json').votes;
  const activity = read('data', 'activity.json').initiatives;
  if (![parties, deputies, votes].every(Array.isArray) || !activity || typeof activity !== 'object' || typeof legislature !== 'string') {
    throw new Error('prerender.mjs: a data file changed shape (parties, deputies, votes or initiatives).');
  }
  const initiatives = Object.entries(activity).map(([id, i]) => ({ ...i, iniId: i.iniId ?? id }));
  const initiativeIds = new Set(initiatives.map(i => String(i.iniId)));
  // E3: optional, like the step that writes it; no file (or no key yet) = pages without a summary.
  const resumos = exists('data', 'resumos.json') ? read('data', 'resumos.json').items ?? {} : {};
  const partyOf = code => parties.find(p => p.code === code);
  // Influência: hearings, audiences and the EU register's organisations. Optional like the steps that write them; present but of a new shape = fail.
  const influence = exists('data', 'influencia.json') ? read('data', 'influencia.json') : null;
  const euFile = exists('data', 'registo-ue.json') ? read('data', 'registo-ue.json') : null;
  if ((influence && (!Array.isArray(influence.audicoes) || !Array.isArray(influence.audiencias))) || (euFile && !Array.isArray(euFile.rows))) {
    throw new Error('prerender.mjs: influencia.json or registo-ue.json changed shape.');
  }
  const hearings = influence?.audicoes ?? [], audiences = influence?.audiencias ?? [], orgs = euFile?.rows ?? [];

  let entities = [], years = [];
  if (exists('derived', 'entidades-lista.json')) {
    const lista = read('derived', 'entidades-lista.json');
    if (!Array.isArray(lista.rows) || !Array.isArray(lista.years)) throw new Error('prerender.mjs: derived/entidades-lista.json changed shape.');
    years = lista.years;
    entities = prerenderedEntities(lista.rows);
  }

  const latest = (rows, date) => [...rows].sort((a, b) => String(date(b) ?? '').localeCompare(String(date(a) ?? ''))).slice(0, LIST_LINKS);
  const short = s => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > 140 ? `${t.slice(0, 139)}…` : t; };
  const extras = {
    '/partidos': parties.map(p => [`/partido/${p.slug}`, p.name.value]),
    '/deputados': deputies.map(d => [`/deputado/${d.id}`, d.name.value]),
    '/votacoes': latest(votes, v => v.dates?.generalidade).map(v => [`/votacao/${v.id}`, short(`${v.type.value} ${v.number} · ${v.title.value}`)]),
    '/iniciativas': latest(initiatives, i => i.entrada).map(i => [`/iniciativa/${i.iniId}`, short(`${i.type} ${i.number} · ${i.title}`)]),
    '/audicoes': latest(hearings, h => h.date).map(h => [`/audicao/${h.id}`, short(`${h.who[0] ?? ''} · ${h.subject}`)]),
    '/audiencias': latest(audiences, h => h.date).map(h => [`/audiencia/${h.id}`, short(`${h.who[0] ?? ''} · ${h.subject}`)]),
    '/registo-ue': latest(orgs, r => r.updated ?? r.registered).map(r => [`/organizacao/${r.id}`, short(r.name)])
  };

  const template = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  if (template.includes('class="pre"')) throw new Error('prerender.mjs: index.html is already prerendered. Run the build again (npm --prefix web run build).');

  const pages = [
    ...STATIC_PAGES.map(sp => staticPage(sp, extras)),
    ...parties.map(partyPage),
    ...deputies.map(d => deputyPage(d, legislature, partyOf)),
    ...votes.map(v => votePage(v, initiativeIds, resumos)),
    ...initiatives.map(i => initiativePage(i, resumos)),
    ...hearings.map(h => hearingPage(h, 'audicao', influence.committees, influence.initiatives)),
    ...audiences.map(h => hearingPage(h, 'audiencia', influence.committees, influence.initiatives)),
    ...orgs.map(orgPage),
    ...entities.map(r => entityPage(r, years))
  ];

  let written = 0;
  const seen = new Set();
  for (const pg of pages) {
    if (seen.has(pg.path)) throw new Error(`prerender.mjs: two pages for ${pg.path}.`);
    seen.add(pg.path);
    // A page with no name or no real text is a bug in the data or the builder, never something to publish.
    if (!pg.name?.trim() || !pg.description || pg.description.length < 20 || pg.body.replace(/<[^>]*>/g, '').trim().length < 60) {
      throw new Error(`prerender.mjs: ${pg.path} came out empty.`);
    }
    const file = path.join(OUT, pg.path === '/' ? 'index.html' : `${pg.path.slice(1)}.html`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, render(template, pg));
    written++;
  }

  const counts = { parties: parties.length, deputies: deputies.length, votes: votes.length, initiatives: initiatives.length, entities: entities.length, hearings: hearings.length, audiences: audiences.length, orgs: orgs.length };
  fs.writeFileSync(path.join(OUT, 'llms.txt'), llmsTxt(counts));

  const files = countFiles(OUT);
  if (files > FILE_LIMIT) throw new Error(`prerender.mjs: ${files} files in the site; Cloudflare's Free plan takes 20,000 per version. Lower ENTITY_PAGES.`);
  console.log(`prerender: ${written} pages as HTML (${parties.length} parties, ${deputies.length} deputies, ${votes.length} votes, ${initiatives.length} initiatives, ${hearings.length} hearings, ${audiences.length} audiences, ${orgs.length} organisations, ${entities.length} companies and bodies), llms.txt; ${files} files in the site.`);
}

function countFiles(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1;
  return n;
}

main();
