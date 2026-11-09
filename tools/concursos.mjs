/**
 * concursos.mjs — relator.pt
 *
 * Builds web/public/data/concursos.json (D8, on Oportunidades): the public tenders whose deadline for proposals has not passed,
 * from the Portal BASE tender notices (IMPIC, "Anúncios", one JSON per year on dados.gov.pt, refreshed weekly). Found through the
 * dados.gov.pt API by the pinned dataset id, never a file address: the current year's file, and in the first half of the year the
 * previous one too. Rules T1–T8 in lib/concursos.mjs (tested). The EU's TED is not read: a Portuguese tender above the EU threshold is
 * also announced in the Diário da República, so it is already here.
 *
 * Daily, unlike derived/: deadlines are days away. A step of its own in run.mjs (optional): a file it cannot read keeps the published
 * concursos.json. Stops on: a notice file that is not a JSON array, more than 1% of notices unreadable or of an unknown kind, fewer
 * than TENDERS_MIN_OPEN open tenders.
 *
 * Usage: node tools/concursos.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, download, keepRaw, parseJson, writeOut } from './lib/official.mjs';
import { jsonArrayItems, isoDay } from './lib/base.mjs';
import * as C from './lib/constants.mjs';
import { TENDER_RULES, openTenders } from './lib/concursos.mjs';

const stop = msg => { throw new Error(`concursos: ${msg}. Nothing published.`); };

const todayIso = new Date().toISOString().slice(0, 10);
const today = isoDay(todayIso);
const year = Number(todayIso.slice(0, 4));
const dayOfYear = today - isoDay(`${year}-01-01`);
const years = dayOfYear < C.TENDERS_PREVIOUS_YEAR_UNTIL_DAY ? [year - 1, year] : [year];

const set = parseJson(await download(C.API + C.ANNOUNCEMENTS_DATASET + '/'));
if (!set.resources?.length) stop(`dataset ${C.ANNOUNCEMENTS_DATASET} has no files`);
const takedownFile = path.join(ROOT, C.TAKEDOWN_FILE);
const takedown = new Set(fs.existsSync(takedownFile) ? JSON.parse(fs.readFileSync(takedownFile, 'utf8')) : []);

const sources = [], notices = [], newest = {};
for (const y of years) {
  // The JSON of the year (the dataset also has an .xlsx of each year: same notices, not read).
  const r = set.resources.filter(x => new RegExp(`anuncios${y}\\.json$`, 'i').test(x.url)).sort((a, b) => String(b.last_modified).localeCompare(String(a.last_modified)))[0];
  // Early January: the new year's file is not published yet (C.TENDERS_NEW_YEAR_GRACE_DAYS). Not a parse failure, so not a red
  // job (and not the autofix bot's one attempt): read last year's file alone. A missing previous-year file still stops.
  const notYet = y === year && years.length > 1 && dayOfYear < C.TENDERS_NEW_YEAR_GRACE_DAYS;
  if (!r && notYet) { console.log(`::warning::concursos: no anuncios${y}.json in the dataset yet (day ${dayOfYear + 1} of the year): ${year - 1} read alone.`); continue; }
  if (!r) stop(`no anuncios${y}.json in the dataset`);
  const buf = await download(r.url);
  sources.push(keepRaw(decodeURIComponent(r.url.split('/').pop()), buf, {
    id: `base-anuncios-${y}`, name: `IMPIC · Portal BASE · anúncios de procedimentos de ${y}`, page: set.page, url: r.url,
    licence: `Licença ${set.license} indicada em dados.gov.pt (IMPIC)`, publishedAt: r.last_modified
  }));
  let n = 0;
  for (const x of jsonArrayItems(buf)) { notices.push(x); n++; }
  if (!n && notYet) { console.log(`::warning::concursos: anuncios${y}.json has no notices yet (day ${dayOfYear + 1} of the year): ${year - 1} read alone.`); continue; }
  if (!n) stop(`anuncios${y}.json has no notices`);
  newest[y] = notices.slice(-n).map(x => String(x.dataPublicacao ?? '')).map(s => s.split('/').reverse().join('-')).filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s)).sort().at(-1) ?? null;
}

const { rows, stats, windows } = openTenders(notices, { today, takedown });
// Which buyers have an entity page: derived.mjs runs before this step in run.mjs (or derived/ was restored from the cache). Without
// the index no row links to a page (never a link to a page that does not exist).
const derivedDir = process.env[C.FLAGS.outDir] ? path.resolve(process.env[C.FLAGS.outDir]) : path.join(ROOT, 'web', 'public', 'derived');
const indexFile = path.join(derivedDir, 'entidades-index.json');
const pages = new Set(fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')).entities.map(e => e[0]) : []);
if (!pages.size) console.log('::warning::concursos: no derived/entidades-index.json, so no buyer links to its page.');
const unknown = [...stats.unknownActs.values()].reduce((a, b) => a + b, 0);
if (stats.unreadable.length > stats.notices * C.TENDERS_MAX_UNREADABLE) stop(`${stats.unreadable.length} of ${stats.notices} notices cannot be read (e.g. ${stats.unreadable.slice(0, 3).join('; ')})`);
if (unknown > stats.notices * C.TENDERS_MAX_UNREADABLE) stop(`${unknown} notices of an unknown kind: ${[...stats.unknownActs].map(([k, v]) => `${k} ×${v}`).join(', ')}`);
if (rows.length < C.TENDERS_MIN_OPEN) stop(`only ${rows.length} open tenders (expected ${C.TENDERS_MIN_OPEN}+): the file may have changed`);
// T8: the days for proposals are an extra; a notice without them shows none (a warning, never a stop).
if (stats.noWindow > stats.procedures * C.TENDERS_MAX_UNREADABLE) console.log(`::warning::concursos: ${stats.noWindow} of ${stats.procedures} procedure notices give no PrazoPropostas as whole days.`);
if (unknown) console.log(`::warning::concursos: notices of an unknown kind left out: ${[...stats.unknownActs].map(([k, v]) => `${k} ×${v}`).join(', ')}`);

const field = 'nAnuncio, dataPublicacao, nifEntidade, designacaoEntidade, descricaoAnuncio, tipoActo, tiposContrato, modeloAnuncio, CPVs, PrecoBase, DataLimitePropostas, PrazoPropostas, url, PecasProcedimento, Lotes';
const src = y => ({ source: `base-anuncios-${y}`, field });
writeOut('concursos.json', {
  generatedAt: new Date().toISOString(),
  // The day "open" was judged on, and the newest notice in the file: the site re-checks each deadline against the reader's own day.
  asOf: todayIso,
  newestNotice: newest[year] ?? newest[year - 1] ?? null,
  years,
  rules: { ...TENDER_RULES, window: TENDER_RULES.window.replace('{min}', String(C.TENDERS_WINDOW_MIN)) },
  counts: { notices: stats.notices, procedures: stats.procedures, changes: stats.changes, attached: stats.attached, noDeadline: stats.noDeadline, unreadable: stats.unreadable.length, noWindow: stats.noWindow },
  // T8: days for proposals, the country's median and each listed buyer's ([median, procedures]), only with TENDERS_WINDOW_MIN or more.
  windows: {
    min: C.TENDERS_WINDOW_MIN, national: windows.national,
    buyers: Object.fromEntries([...new Set(rows.map(r => r.nif))].sort().map(nif => [nif, windows.buyers.get(nif)]).filter(([, w]) => w && w.n >= C.TENDERS_WINDOW_MIN).map(([nif, w]) => [nif, [w.median, w.n]]))
  },
  // One receipt per file read (a notice's year is in its number, "17842/2026").
  srcs: years.map(src),
  rows: rows.map(({ cpvs, alone, ...r }) => ({ ...r, page: pages.has(r.nif) })),
  sources
}, { compact: true });

const known = rows.filter(r => r.price !== null);
console.log(`concursos: ${rows.length} open on ${todayIso} (of ${stats.procedures} procedures, ${stats.attached}/${stats.changes} changes joined), ${known.length} with a base price, ${Math.round(known.reduce((t, r) => t + r.price, 0) / 1e6)} M€; notices up to ${newest[year] ?? newest[year - 1]}; days for proposals: median ${windows.national.median} (p10 ${windows.national.p10}, p90 ${windows.national.p90}) over ${windows.national.n} procedures.`);
