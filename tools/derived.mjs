/**
 * derived.mjs — relator.pt
 *
 * The Dinheiro build (docs/dinheiro/build-spec.md): from the Portal BASE zips (contracts and their modifications) it writes
 *   web/public/derived/barometro.json         the Barómetro figures (M1)
 *   web/public/derived/index.json             build meta: sources, years, counts, the constants used
 *   web/public/derived/entidades/<NNN>.json   the entity pages, 1 000 shards by the 6th–8th digits of the NIF (M2), and entidades-index.json
 *   web/public/derived/agenda/                the Agenda de contratos, one shard per district (M3)
 *   web/public/derived/categorias.json        one market per CPV division: totals, rates beside the median, who sells and buys (docs/dinheiro/plano.md M1, free part)
 *   web/public/derived/tutelas.json           who answers for the money: every buyer's ministry (SIOE), per ministry what, how and with whom
 *   web/public/derived/municipios.json        the Raio-X do município (M5; on by default, VP_SIOE=0 switches it off)
 * `derived-sources.json` goes to the data folder instead, so tools/run.mjs keeps the raw copies of the zips it cites
 * and the site shows their receipts like any other.
 *
 * derived/ is not committed (built at deploy) and sits outside the data folder tools/run.mjs swaps. It rebuilds once a week, on the
 * first run of each Monday (IMPIC republishes every zip weekly; lib/constants.mjs derivedWeek): otherwise exit 3, nothing new. (It used to follow
 * contracts.mjs's contratos/, the yearly totals; that step was retired on 1 Nov 2026, nothing on the site read it any more.)
 * Stop checks (spec §9) fail the build; the published derived/ stays as it was. Facts only: rules in lib/base.mjs and lib/barometro.mjs.
 *
 * Usage: node --max-old-space-size=4096 tools/derived.mjs   (VP_DERIVED_REFRESH=1 rebuilds anyway)
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, download, keepRaw, parseJson, writeOut
} from './lib/official.mjs';
import * as C from './lib/constants.mjs';
import {
  UNKNOWN_EMPTY, compactRow, dayIso, interner, isEmpty, isoDay, jsonOfZip, parseDay, readContracts, sortKeys, terminationOf, text, criterionTexts, awardCriterion
} from './lib/base.mjs';
import { b1, b10, b11, b12, b13, b14, b16, b2, b3, b4, b6, b7, b8, b9 } from './lib/barometro.mjs';
import { b15, fetchElections } from './lib/elections.mjs';
import { jsonArrayItems, isPageableNif, lastModifications } from './lib/base.mjs';
import zlib from 'node:zlib';
import { EntityCollector, personShaped } from './lib/entities.mjs';
import { AgendaCollector } from './lib/agenda.mjs';
import { BUYER_TYPES, PROFILE_RULES, buildProfiles, buyerTypes, sioeUnits } from './lib/perfis.mjs';
import { CATEGORY_RULES, CategoryCollector, totalsDisagree } from './lib/categorias.mjs';
import { TUTELA_RULES, buildTutelas, ministryByNif, priceRises } from './lib/tutelas.mjs';
import { fetchSioe, isEnded, municipiosOf, parseSioe, situations } from './lib/sioe.mjs';
import { buildMunicipios } from './lib/municipios.mjs';
import { xlsxRows } from './lib/xlsx.mjs';
import { entidadesTop } from './lib/entidades-top.mjs';
import { FUNDS_RULES, biggest, executionPct, prrByMunicipio, prrProjects, prrRecipients, pt2030Recipients, r2, recipientTiming, topItems } from './lib/fundos.mjs';

const KEEP_PUBLISHED = 3; // nothing new to build: tools/run.mjs keeps the published derived/
const DERIVED_DIR = process.env[C.FLAGS.outDir] ? path.resolve(process.env[C.FLAGS.outDir]) : path.join(ROOT, 'web', 'public', 'derived');
const NEXT_DIR = `${DERIVED_DIR}.next`;
const stamp = () => C.derivedWeek(); // the Monday of this week: one build per week
const readJsonIf = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);

/* ------------------------------------------------------------------ *
 * 0. Is there anything to build? Only in a new week (from Monday), under new rules, or when derived/ is missing.
 * ------------------------------------------------------------------ */
const published = readJsonIf(path.join(DERIVED_DIR, 'index.json'));
if (process.env[C.FLAGS.refresh] !== '1' && published && published.rulesVersion === C.DERIVED_RULES_VERSION) {
  if (process.env[C.FLAGS.key] && published.inputKey === process.env[C.FLAGS.key]) {
    console.log(`derived/ restored from the cache under key ${published.inputKey}: nothing to build.`);
    process.exit(KEEP_PUBLISHED);
  }
  if (published.refreshedIn === stamp()) {
    console.log(`derived/ built for the week of ${published.refreshedIn}: next refresh next Monday (${C.FLAGS.refresh}=1 to rebuild now).`);
    process.exit(KEEP_PUBLISHED);
  }
}

const dataset = async id => {
  const d = parseJson(await download(C.API + id + '/'));
  if (!d.resources?.length) throw new Error(`dados.gov.pt: dataset ${id} has no files`);
  return d;
};
const stop = msg => { throw new Error(`derived: ${msg}. Nothing published.`); };

/* ------------------------------------------------------------------ *
 * 1. CPV names
 * ------------------------------------------------------------------ */
const sources = [];
const cpvSet = await dataset(C.CPV_SLUG);
const cpvRes = cpvSet.resources.find(r => /\.json$/i.test(r.url));
if (!cpvRes) stop('no JSON file in the CPV list');
const cpvBuf = await download(cpvRes.url);
sources.push(keepRaw(decodeURIComponent(cpvRes.url.split('/').pop()), cpvBuf, {
  id: 'cpv', name: `dados.gov.pt · ${cpvSet.title}`, page: cpvSet.page, url: cpvRes.url, licence: `Licença ${cpvSet.license} indicada em dados.gov.pt`, publishedAt: cpvRes.last_modified
}));
const names = { divisions: {}, codes: {} };
for (const c of parseJson(cpvBuf)) {
  const code = String(c.codigo ?? '');
  const m = code.match(/^(\d{8})-\d/);
  if (!m) continue;
  names.codes[m[1]] = text(c.descricao);
  if (/^\d{2}000000$/.test(m[1])) names.divisions[m[1].slice(0, 2)] = text(c.descricao);
}
if (Object.keys(names.divisions).length < 40) stop(`CPV list: only ${Object.keys(names.divisions).length} divisions`);

/* ------------------------------------------------------------------ *
 * 2. The five BASE years → compact rows (one JSON in memory at a time, R17)
 * ------------------------------------------------------------------ */
const base = await dataset(C.BASE_DATASET);
const zips = new Map(base.resources.map(r => [Number(r.url.match(/contratos(\d{4})\.zip$/i)?.[1]), r]).filter(([y]) => y));
// The "build date" is the day of the newest zip, so the same zips give the same figures whenever they are read.
const asOf = C.BASE_YEARS.map(y => String(zips.get(y)?.last_modified ?? '').slice(0, 10)).sort().at(-1);
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) stop('the BASE zips carry no publication date');
const asOfDay = isoDay(asOf);
const takedown = new Set(readJsonIf(path.join(ROOT, C.TAKEDOWN_FILE)) ?? []);
for (const n of takedown) if (!/^\d{9}$/.test(n)) stop(`${C.TAKEDOWN_FILE}: "${n}" is not a NIF`);

/* ------------------------------------------------------------------ *
 * 2a. EU funds (D4): the PRR's entities and projects, the PT2030 operations, by NIF (rules F1–F4 in lib/fundos.mjs).
 *     Read before the BASE years (one big workbook in memory at a time, freed before the contracts come in). A stage of its own:
 *     a file it cannot read leaves the pages without funds (never wrong funds), records it in index.json `partial`, and run.mjs
 *     turns the job red after the deploy, so the cache is not kept and the next run tries again.
 * ------------------------------------------------------------------ */
const partial = [];
const fundSources = [];
let funds = null;
async function readFunds() {
  const fstop = msg => { throw new Error(`EU funds: ${msg}`); };
  const workbook = async (setId, id, label) => {
    const set = await dataset(setId);
    const r = set.resources.filter(x => /\.xlsx$/i.test(x.url)).sort((a, b) => String(b.last_modified).localeCompare(String(a.last_modified)))[0];
    if (!r) fstop(`no .xlsx in dataset ${setId}`);
    const buf = await download(r.url);
    const licence = set.license && set.license !== 'notspecified' ? `Licença ${set.license} indicada em dados.gov.pt (${label})` : `Licença não indicada em dados.gov.pt (${label})`;
    fundSources.push(keepRaw(decodeURIComponent(r.url.split('/').pop()), buf, { id, name: `${label} · ${set.title}`, page: set.page, url: r.url, licence, publishedAt: r.last_modified }));
    return buf;
  };
  const prr = prrRecipients(xlsxRows(await workbook(C.PRR_ENTITIES_DATASET, 'prr-entidades', 'Estrutura de Missão Recuperar Portugal')), { takedown });
  const unknownRoles = [...prr.roles.keys()].filter(r => !C.PRR_ALL_ROLES.includes(r));
  if (unknownRoles.length) fstop(`PRR roles not known: ${unknownRoles.join(', ')}`);
  const [lo, hi] = C.FUNDS_PRR_CONTRACTED_RANGE;
  if (prr.totals.a < lo || prr.totals.a > hi) fstop(`PRR contracted to final and direct beneficiaries is ${Math.round(prr.totals.a / 1e6)} M€ (expected ${lo / 1e9}–${hi / 1e9} mil M€)`);
  // The biggest projects of each named recipient get their names, amounts and dates; every project of theirs gets its timing (F5).
  const codes = new Set(), all = new Set();
  for (const x of prr.byNif.values()) {
    for (const it of topItems(x, C.FUNDS_TOP_ITEMS).top) codes.add(it.code);
    for (const code of x.items.keys()) all.add(code);
  }
  const projects = prrProjects(xlsxRows(await workbook(C.PRR_PROJECTS_DATASET, 'prr-projetos', 'Estrutura de Missão Recuperar Portugal')), codes, all);
  if (projects.byCode.size < codes.size * 0.95) fstop(`only ${projects.byCode.size} of ${codes.size} PRR projects named in the project list`);
  if (projects.timing.size < all.size * 0.95) fstop(`only ${projects.timing.size} of ${all.size} PRR projects of named recipients in the project list`);
  console.log(`EU funds: PRR projects of ${projects.asOf}: ${projects.totals.late} of ${projects.totals.finished} finished after the planned end, ${projects.totals.overdue} of ${projects.totals.open} unfinished past it; ${projects.totals.loans} loans.`);
  const pt = pt2030Recipients(xlsxRows(await workbook(C.PT2030_DATASET, 'pt2030-operacoes', 'Agência para o Desenvolvimento e Coesão')), { takedown });
  const [plo, phi] = C.FUNDS_PT2030_APPROVED_RANGE;
  if (pt.totals.a < plo || pt.totals.a > phi) fstop(`PT2030 fund approved is ${Math.round(pt.totals.a / 1e6)} M€ (expected ${plo / 1e9}–${phi / 1e9} mil M€)`);
  // Each total against the last build: money committed may grow, but a big fall means the file lost rows.
  const was = readJsonIf(path.join(DERIVED_DIR, 'fundos.json'));
  for (const [k, now, before] of [['PRR', prr.totals.a, was?.prr?.contracted], ['PT2030', pt.totals.a, was?.pt2030?.approved]]) {
    if (before && now < before * (1 - C.FUNDS_MAX_SHRINK)) fstop(`${k} total fell from ${Math.round(before / 1e6)} to ${Math.round(now / 1e6)} M€ since the last build`);
  }
  console.log(`EU funds: PRR ${prr.byNif.size} named recipients (${Math.round(prr.totals.p / 1e6)} of ${Math.round(prr.totals.a / 1e6)} M€ paid), PT2030 ${pt.byNif.size} (${Math.round(pt.totals.p / 1e6)} of ${Math.round(pt.totals.a / 1e6)} M€), heap ${Math.round(process.memoryUsage().heapUsed / 1e6)} MB`);
  return { prr, projects, pt };
}
try {
  funds = await readFunds();
} catch (err) {
  partial.push(`fundos europeus (D4): ${err.message}`);
  fundSources.length = 0;
  console.log(`::warning::derived: ${err.message}. The pages are built without EU funds; the job turns red after the deploy.`);
}
const entities = new EntityCollector({ takedown, cpvNames: names, years: C.PAGE_YEARS, asOfDay });
const agenda = new AgendaCollector({ asOfDay, takedown });
const categories = new CategoryCollector({ years: C.DISPLAY_YEARS, year: C.CATEGORY_YEAR, takedown });
const rowsByYear = new Map();
const counts = {};
const quality = { unknownTypes: new Map(), unknownEmpty: new Map(), unknownTerms: new Map(), noNifSuppliers: 0, suppliers: 0, core: {} };
const intern = interner();

for (const year of C.BASE_YEARS) {
  const r = zips.get(year);
  if (!r) stop(`no contratos${year}.zip in the BASE dataset`);
  const buf = await download(r.url);
  const json = jsonOfZip(buf, `contratos${year}.zip`);
  sources.push(keepRaw(decodeURIComponent(r.url.split('/').pop()), buf, {
    id: `base-${year}`, name: `IMPIC · Portal BASE · contratos registados em ${year}`, page: base.page, url: r.url,
    licence: `Licença ${base.license} indicada em dados.gov.pt (IMPIC)`, publishedAt: r.last_modified
  }));
  const stats = { rows: 0, repeated: 0 };
  const rows = [];
  const missing = Object.fromEntries(C.STOP.coreFields.map(f => [f, 0]));
  for (const c of readContracts(json, stats, `BASE ${year}`)) {
    if (Number(c.Ano) !== year) stop(`BASE ${year}: contract ${c.idcontrato} is of year ${c.Ano}`);
    for (const f of C.STOP.coreFields) if (isEmpty(c[f]) && !(f === 'prazoExecucao' && Number(c[f]) === 0)) missing[f]++;
    for (const f of ['numAcordoQuadro', 'concorrentes', 'idprocedimento', 'dataDecisaoAdjudicacao', 'dataFechoContrato']) {
      const v = c[f];
      if (typeof v === 'string' && v.trim() !== 'null' && UNKNOWN_EMPTY.test(v.trim())) quality.unknownEmpty.set(`${f}:${v}`, (quality.unknownEmpty.get(`${f}:${v}`) ?? 0) + 1);
    }
    const row = compactRow(c, year, intern);
    // A criterion (B16) or an end of contract (pages) the constants do not know would fall out of every count: stop on it.
    if (row.criterion === 'unknown') for (const t of criterionTexts(c).filter(t => awardCriterion(t) === 'unknown')) quality.unknownTerms.set(`criterio:${t}`, (quality.unknownTerms.get(`criterio:${t}`) ?? 0) + 1);
    if (terminationOf(c.tipoFimContrato) === 'unknown') quality.unknownTerms.set(`tipoFimContrato:${text(c.tipoFimContrato)}`, (quality.unknownTerms.get(`tipoFimContrato:${text(c.tipoFimContrato)}`) ?? 0) + 1);
    for (const t of row.unknownTypes) quality.unknownTypes.set(t, (quality.unknownTypes.get(t) ?? 0) + 1);
    quality.suppliers += row.supplierNifs.length + row.noNifSuppliers;
    quality.noNifSuppliers += row.noNifSuppliers;
    rows.push(row);
    if (C.PAGE_YEARS.includes(year)) entities.add(c, row);
    agenda.add(c, row);
    categories.add(c, row);
  }
  if (!rows.length) stop(`BASE ${year}: no contracts in the file`);
  for (const f of C.STOP.coreFields) if (missing[f] > rows.length * C.STOP.coreMissing) stop(`BASE ${year}: ${f} missing on ${missing[f]} of ${rows.length} contracts (over ${C.STOP.coreMissing * 100}%)`);
  rowsByYear.set(year, rows);
  counts[year] = { contracts: rows.length, repeated: stats.repeated };
  console.log(`BASE ${year}: ${rows.length} contracts (${stats.repeated} repeated idcontrato rows counted once), heap ${Math.round(process.memoryUsage().heapUsed / 1e6)} MB`);
}
if (quality.unknownEmpty.size) stop(`new spelling(s) of "empty": ${[...quality.unknownEmpty].map(([k, n]) => `${k} ×${n}`).join(', ')}`);
if (quality.unknownTerms.size) stop(`value(s) not in AWARD_CRITERIA / TERMINATION_TERMS (constants.mjs): ${[...quality.unknownTerms].map(([k, n]) => `${k} ×${n}`).join(', ')}`);
if (quality.unknownTypes.size) console.log(`::warning::tipoContrato parts outside the known list: ${[...quality.unknownTypes].map(([k, n]) => `${k} ×${n}`).join(', ')}`);
const noNifShare = quality.noNifSuppliers / quality.suppliers;
if (noNifShare < C.STOP.noNifSupplierShare[0] || noNifShare > C.STOP.noNifSupplierShare[1]) stop(`suppliers without a NIF are ${(noNifShare * 100).toFixed(1)}% (expected ${C.STOP.noNifSupplierShare.map(x => x * 100).join('–')}%)`);

// Stop check 1: each year against its own last stored run, never year to year.
if (published?.counts) {
  const weeks = Math.max(1, Math.ceil((Date.now() - Date.parse(published.builtAt ?? 0)) / (7 * 86_400_000)));
  const current = Math.max(...C.BASE_YEARS);
  for (const y of C.BASE_YEARS) {
    const was = published.counts[y]?.contracts, now = counts[y].contracts;
    if (!was) continue;
    const grow = y === current ? C.STOP.currentYearGrowthPerWeek * weeks : C.STOP.pastYearGrowthPerRun;
    const shrink = y === current ? C.STOP.currentYearShrink : C.STOP.pastYearShrink;
    if (now > was * (1 + grow) || now < was * (1 - shrink)) stop(`BASE ${y}: ${was} → ${now} contracts since the last build (allowed +${(grow * 100).toFixed(1)}% / −${(shrink * 100).toFixed(1)}%)`);
  }
}

/* ------------------------------------------------------------------ *
 * 3. Modifications (B10, B12, pages): original prices from the same zips, modification rows by contract year (every year read)
 * ------------------------------------------------------------------ */
const modSet = await dataset(C.MODIFICATIONS_DATASET);
const mods = new Map(), originals = new Map();
for (const year of C.MODIFICATION_YEARS) {
  const r = modSet.resources.find(x => new RegExp(`modcontrats${year}\\.json$`, 'i').test(x.url));
  if (!r) stop(`no modcontrats${year}.json in the modifications dataset`);
  const buf = await download(r.url);
  sources.push(keepRaw(decodeURIComponent(r.url.split('/').pop()), buf, {
    id: `base-mod-${year}`, name: `IMPIC · Portal BASE · modificações contratuais dos contratos de ${year}`, page: modSet.page, url: r.url,
    licence: `Licença ${modSet.license} indicada em dados.gov.pt (IMPIC)`, publishedAt: r.last_modified
  }));
  const list = [];
  for (const m of jsonArrayItems(buf)) {
    if (Number(m.Ano) !== year) stop(`modifications ${year}: a row of year ${m.Ano}`);
    if (typeof m.modifContratoPrecoAlterado !== 'number') stop(`modifications ${year}: contract ${m.idcontrato} has no numeric price`);
    list.push({ id: String(m.idcontrato), ground: m.modifContratoFundamento, price: m.modifContratoPrecoAlterado, date: parseDay(m.modifContratoData), published: parseDay(m.modifDataPublicacao), term: isEmpty(m.modifPrazoExecucao) ? null : Number(m.modifPrazoExecucao) });
  }
  mods.set(year, list);
  originals.set(year, new Map(rowsByYear.get(year).map(r => [r.id, r.euros])));
}

/* ------------------------------------------------------------------ *
 * 4. Dates and figures
 * ------------------------------------------------------------------ */
const sourceDates = Object.fromEntries(sources.map(s => [s.id, String(s.publishedAt ?? '').slice(0, 10)]));

// SIOE first: B15 needs the municípios, and one export request is made per build (on by default; VP_SIOE=0 switches it off).
let sioeAll = null, sioeReceipt = null;
if (process.env[C.FLAGS.sioe] !== '0') {
  const { text: sioeText, receipt } = await fetchSioe();
  sioeAll = parseSioe(sioeText); sioeReceipt = receipt;
  // «Situação atual»: an ended body answers to no ministry (isEnded in lib/sioe.mjs); every value met is logged, so a new one is seen.
  console.log(`SIOE: ${sioeAll.length} entities; Situação atual: ${[...situations(sioeAll)].map(([k, n]) => `${k} ×${n}${isEnded(k) ? ' (extinto)' : ''}`).join(', ')}.`);
}
// B15: the date of each general local election, from the CNE (index page + the election's own page, which must agree).
let elections = null;
if (sioeAll) {
  elections = await fetchElections({ download, keep: keepRaw, fromYear: C.BASE_YEARS[0] + 1 });
  sources.push(...elections.receipts);
}

const items = {
  B1: b1(rowsByYear, C.BASE_YEARS),
  B2: b2(rowsByYear, C.DISPLAY_YEARS),
  B3: b3(rowsByYear, C.DISPLAY_YEARS),
  B4: b4(rowsByYear, names),
  B6: { ...b6(rowsByYear, names, asOfDay), asOf },
  B7: b7(rowsByYear, names, C.DISPLAY_YEARS),
  B8: b8(rowsByYear, names),
  B9: b9(rowsByYear, names),
  B10: b10(mods, originals, C.MODIFICATION_YEARS),
  B11: b11(rowsByYear, names, C.DISPLAY_YEARS, Math.max(...C.BASE_YEARS)),
  B12: b12(mods, rowsByYear, C.MODIFICATION_YEARS),
  B13: b13(rowsByYear, names, C.DISPLAY_YEARS),
  B14: b14(rowsByYear, names, asOfDay),
  B16: b16(rowsByYear, names, C.DISPLAY_YEARS),
  ...(sioeAll ? { B15: b15(rowsByYear, municipiosOf(sioeAll), elections, asOfDay) } : {})
};
// Stop checks 11–15 (addendum): a figure that cannot be tied back to the file stops the build.
for (const v of items.B11.values) {
  if (v.negative > v.contracts * C.STOP.negativeLagShare) stop(`B11 ${v.year}: ${v.negative} contracts published before they were signed (over ${C.STOP.negativeLagShare * 100}% of ${v.contracts})`);
}
for (const v of items.B12.values) {
  if (v.unmatched > Math.max(v.withMod, 1) * C.STOP.unmatchedModificationShare) stop(`B12 ${v.year}: ${v.unmatched} of ${v.withMod + v.unmatched} modified contracts are not in the contracts file (over ${C.STOP.unmatchedModificationShare * 100}%)`);
}
{
  const all = items.B14.cells.find(c => c.key === '*');
  const sum = all.future.euros + all.ended.euros + all.noTerm.euros + all.implausible.euros;
  if (Math.abs(sum - all.euros) > 1 || all.future.n + all.ended.n + all.noTerm.n + all.implausible.n !== all.contracts) stop(`B14: the lines add up to €${sum} and ${all.future.n + all.ended.n + all.noTerm.n + all.implausible.n} contracts, not €${all.euros} and ${all.contracts}`);
  const yearsSum = all.byYear.reduce((s, y) => s + y.euros, 0) + all.later.euros;
  if (Math.abs(yearsSum - all.future.euros) > 1) stop(`B14: the end years add up to €${yearsSum}, not €${all.future.euros}`);
  // The reported closes: every one in exactly one line, and never more than the contracts with a planned end.
  for (const v of items.B14.closes.values) {
    if (v.before + v.within + v.after + v.apart !== v.reported || v.reported > v.withEnd) stop(`B14 ${v.year}: the closes add up to ${v.before + v.within + v.after + v.apart} of ${v.reported} reported (${v.withEnd} with a planned end)`);
  }
}
// B16: price alone + several factors + no criterion = the contracts counted, per year.
for (const v of items.B16.values.filter(x => x.division === '*')) {
  if (v.price.n + v.multi.n + v.none.n + v.mixed.n !== v.contracts) stop(`B16 ${v.year}: the criteria add up to ${v.price.n + v.multi.n + v.none.n + v.mixed.n} contracts, not ${v.contracts}`);
  if (v.none.n > v.contracts * C.STOP.noCriterionShare) stop(`B16 ${v.year}: ${v.none.n} of ${v.contracts} contracts with competition give no award criterion (over ${C.STOP.noCriterionShare * 100}%)`);
}
for (const p of items.B13.population) {
  if (p.used < p.singleProcedures * C.STOP.b13UsedShare[0] || p.used > p.singleProcedures * C.STOP.b13UsedShare[1]) stop(`B13 ${p.year}: ${p.used} of ${p.singleProcedures} single-contract procedures are comparable (expected ${C.STOP.b13UsedShare.map(x => x * 100).join('–')}%)`);
}
// Stop check 6: a competitive winner is on its own bidder list (measured 98.57% per procedure).
{
  const byProc = new Map();
  for (const rows of rowsByYear.values()) for (const r of rows) {
    if (r.direct || !r.procId || !r.bidders.length || !r.supplierNifs.length) continue;
    const p = byProc.get(r.procId) ?? { ok: false };
    if (r.supplierNifs.some(s => r.bidders.includes(s))) p.ok = true;
    byProc.set(r.procId, p);
  }
  const ok = [...byProc.values()].filter(p => p.ok).length;
  console.log(`Winner on its own bidder list: ${ok} of ${byProc.size} procedures (${(100 * ok / byProc.size).toFixed(2)}%).`);
  if (ok < byProc.size * C.STOP.winnerInOwnBidders) stop(`only ${(100 * ok / byProc.size).toFixed(2)}% of competitive winners are on their own bidder list (expected ≥ ${C.STOP.winnerInOwnBidders * 100}%)`);
}

/* ------------------------------------------------------------------ *
 * 5. Write: into derived.next, then swap
 * ------------------------------------------------------------------ */
fs.rmSync(NEXT_DIR, { recursive: true, force: true });
// Company names hold stray "&WORD;" the way the file wrote them ("…&FILHOS;"): shown as written. What stops the build is a real HTML
// entity decode() left behind (an "&amp;" or "&aacute;" on a page would read as a bug).
const HTML_ENTITY = /&(#d+|#x[0-9a-f]+|amp|lt|gt|quot|apos|nbsp|ordm|ordf|copy|reg|euro|ndash|mdash|hellip|laquo|raquo|deg|[a-z](acute|grave|circ|tilde|cedil|uml|ring|slash));/i;
function assertNoHtmlEntities(text, where) {
  const m = text.match(HTML_ENTITY);
  if (m) throw new Error(`Undecoded HTML entity "${m[0]}" in ${where} — extend decode() in lib/official.mjs.`);
}
const write = (file, obj, opts = {}) => {
  // Contract object text is the file's own words and may hold "&Wine;" as written: the entity check covers every other string.
  // (An Agenda row is a positional array whose last element is the object.)
  const checked = file.startsWith('agenda/') && Array.isArray(obj.rows) ? { ...obj, rows: obj.rows.map(r => r.slice(0, -1)) } : obj;
  assertNoHtmlEntities(JSON.stringify({ ...checked, sources: [] }, (k, v) => (k === 'object' ? null : v)), file);
  writeOut(file, sortKeys(obj), { compact: true, ...opts, dir: NEXT_DIR });
};
const generatedAt = asOf; // the day of the data, not of the build: the same files give the same bytes
write('barometro.json', { generatedAt, asOf, sourceDates, years: { display: C.DISPLAY_YEARS, read: C.BASE_YEARS, modifications: C.MODIFICATION_YEARS }, items, sources: sioeReceipt && items.B15 ? [...sources, sioeReceipt] : sources });
const keyOf = s => `${s.id}:${s.sha256.slice(0, 12)}`;
const baseSources = Object.fromEntries(C.PAGE_YEARS.map(y => [y, sources.find(s => s.id === `base-${y}`)]));
// v1.2: each listed contract's modifications, by the same "last modification" rule as B10 (lastModifications in base.mjs).
const modSources = Object.fromEntries(C.PAGE_YEARS.map(y => [y, sources.find(s => s.id === `base-mod-${y}`)]));
for (const y of C.PAGE_YEARS) if (!modSources[y]) stop(`no modifications file for ${y}, a page year`);
const modifications = {
  byId: lastModifications(C.PAGE_YEARS.flatMap(y => mods.get(y) ?? [])),
  keys: Object.fromEntries(C.PAGE_YEARS.map(y => [y, keyOf(modSources[y])]))
};
const { pages, closing } = entities.finish(Object.fromEntries(C.PAGE_YEARS.map(y => [y, keyOf(baseSources[y])])), modifications);
// D4: each page's EU funds (rules F1–F4), with the receipts it cites; before the size check, which covers them too.
const fundKey = id => keyOf(fundSources.find(s => s.id === id));
function fundsOf(nif) {
  const a = funds.prr.byNif.get(nif), b = funds.pt.byNif.get(nif);
  if (!a && !b) return null;
  const out = {};
  if (a) {
    const { count, top } = topItems(a, C.FUNDS_TOP_ITEMS);
    const P = funds.projects;
    out.prr = {
      contracted: r2(a.a), paid: r2(a.p), projects: count,
      // F5 over all its projects, on the day the project list refers to.
      timing: { asOf: P.asOf, ...recipientTiming(a, P.timing) },
      top: top.map(it => {
        const x = P.byCode.get(it.code);
        // F6 (the whole project) and F5 (its dates): absent when the project list does not have the code.
        const project = x ? { approved: r2(x.approved), paid: r2(x.paid), loan: x.loan, plan: x.plan, end: x.end, ...(x.timing && (x.timing.state === 'late' || x.timing.state === 'overdue') ? { late: x.timing.state, days: x.timing.days } : {}) } : null;
        return { code: it.code, name: x?.name ?? null, investment: x?.investment ?? null, contracted: r2(it.a), paid: r2(it.p), ...(project ? { project } : {}) };
      }),
      src: { source: fundKey('prr-entidades'), field: 'nif_entidade, papel_entidade, valor_contratado, valor_pago, cd_projeto', rule: FUNDS_RULES.prr },
      names: { source: fundKey('prr-projetos'), field: 'cd_projeto, ds_projeto, cd_investimento' },
      project: { source: fundKey('prr-projetos'), field: 'valor_aprovado, valor_pago, emprestimos', rule: FUNDS_RULES.project },
      dates: { source: fundKey('prr-projetos'), field: 'dt_referencia, dt_prevista_conclusao, dt_efetiva_conclusao', rule: FUNDS_RULES.timing }
    };
  }
  if (b) {
    const { count, top } = topItems(b, C.FUNDS_TOP_ITEMS);
    out.pt2030 = {
      approved: r2(b.a), paid: r2(b.p), operations: count,
      costApproved: r2(b.ca), costExecuted: r2(b.ce), execution: executionPct(b.ca, b.ce),
      top: top.map(it => ({ code: it.code, name: it.name, programme: it.programme, funds: it.funds, state: it.state, approved: r2(it.a), paid: r2(it.p), costApproved: r2(it.ca), costExecuted: r2(it.ce), execution: executionPct(it.ca, it.ce) })),
      src: { source: fundKey('pt2030-operacoes'), field: 'Nif Beneficiário, Código da Operação, Nome da Operação, Designação do Programa, Sigla do Fundo, Fundo Aprovado, Fundo Pago, Designação do estado da Operação', rule: FUNDS_RULES.pt2030 },
      exec: { source: fundKey('pt2030-operacoes'), field: 'Custo Total Elegível Aprovado, Custo Total Elegível Executado', rule: FUNDS_RULES.execution }
    };
  }
  return out;
}
if (funds) {
  let withFunds = 0;
  for (const e of pages.values()) {
    const f = fundsOf(e.nif);
    if (!f) continue;
    e.funds = f; withFunds++;
    if (f.prr) e.sources.push(fundKey('prr-entidades'), fundKey('prr-projetos'));
    if (f.pt2030) e.sources.push(fundKey('pt2030-operacoes'));
  }
  console.log(`EU funds: on ${withFunds} of ${pages.size} pages.`);
  // Pages for the companies and bodies that received EU funds but have no page from the contracts (fewer than 3 in 2025–26): the
  // same /entidade/:nif, with the funds only (`fundsOnly`). Named by the funds' own rule (F3, the pages' NIF ranges, takedown out);
  // their name as the funds' list writes it (PRR first, else PT2030).
  let fundsOnly = 0;
  for (const nif of new Set([...funds.prr.byNif.keys(), ...funds.pt.byNif.keys()])) {
    if (pages.has(nif)) continue;
    const f = fundsOf(nif), name = funds.prr.byNif.get(nif)?.name || funds.pt.byNif.get(nif)?.name;
    if (!f || !name) continue;
    const sources = [...(f.prr ? [fundKey('prr-entidades'), fundKey('prr-projetos')] : []), ...(f.pt2030 ? [fundKey('pt2030-operacoes')] : [])];
    pages.set(nif, { nif, name, fundsOnly: true, funds: f, sources });
    fundsOnly++;
  }
  console.log(`EU funds: ${fundsOnly} pages for recipients without contracts.`);
}
for (const e of pages.values()) {
  if (!isPageableNif(e.nif)) stop(`a page exists for ${e.nif}, a NIF outside the page ranges or failing its check digit`);
  const kb = Buffer.byteLength(JSON.stringify(e)) / 1024;
  if (kb > C.STOP.entityJsonKb) stop(`the page of ${e.nif} is ${kb.toFixed(0)} KB (budget ${C.STOP.entityJsonKb} KB)`);
}
// What each page has ending (agenda.finish needs the page set), and the buyer's SIOE type: both go on the page itself.
const agendaOut = agenda.finish({ rowsByYear, nameFor: nif => entities.nameFor(nif), hasPage: nif => pages.has(nif), cpvNames: names });
const typeOf = sioeAll ? buyerTypes(sioeAll) : new Map();
for (const e of pages.values()) {
  const x = agendaOut.byEntity.get(e.nif);
  if (x?.buyer && e.buyer) e.buyer.ending = x.buyer;
  if (x?.supplier && e.supplier) e.supplier.ending = x.supplier;
  if (sioeAll && e.buyer) { e.buyerType = BUYER_TYPES.find(t => t.key === (typeOf.get(e.nif) ?? 'out')); e.sources.push(keyOf(sioeReceipt)); }
}
const shardsOf = new Map();
for (const e of [...pages.values()].sort((a, b) => (a.nif < b.nif ? -1 : 1))) {
  const k = e.nif.slice(5, 8);
  (shardsOf.get(k) ?? shardsOf.set(k, {}).get(k))[e.nif] = e;
}
for (const [k, list] of shardsOf) write(`entidades/${k}.json`, { shard: k, generatedAt, asOf, entities: list, sources: C.PAGE_YEARS.map(y => baseSources[y]).concat(C.PAGE_YEARS.map(y => modSources[y]), sioeReceipt ? [sioeReceipt] : [], fundSources) });
write('entidades-index.json', { generatedAt, entities: [...pages.values()].map(e => [e.nif, e.name]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), sources: [] });
// Stop check 4: designations that look like a person, among the pages (baseline = the first build's value, kept in index.json).
// The funds-only pages are checked apart, against their own baseline: they come from other files, with other names.
const personShapedNow = [...pages.values()].filter(e => !e.fundsOnly && personShaped(e.name)).length;
const baseline = published?.personShapedBaseline ?? personShapedNow;
if (personShapedNow > Math.max(baseline * 3, 10)) stop(`${personShapedNow} page names look like a person's (baseline ${baseline}): check the NIF ranges and the names`);
const personShapedFunds = [...pages.values()].filter(e => e.fundsOnly && personShaped(e.name)).length;
const baselineFunds = published?.personShapedFundsBaseline ?? personShapedFunds;
if (personShapedFunds > Math.max(baselineFunds * 3, 10)) stop(`${personShapedFunds} funds-only page names look like a person's (baseline ${baselineFunds}): check the funds' NIF rule and names`);

for (const f of agendaOut.files) {
  const gz = zlib.gzipSync(JSON.stringify(f)).length / 1e6;
  if (gz > C.STOP.districtShardMbGzip) stop(`Agenda shard ${f.slug} is ${gz.toFixed(2)} MB gzipped (budget ${C.STOP.districtShardMbGzip} MB)`);
  write(`agenda/${f.slug}.json`, f);
}
// Same contracts as the index, so the same files: the checked tag on /mercado needs them (empty sources drew no date at all).
const agendaSources = C.PAGE_YEARS.concat(C.BASE_YEARS.filter(y => !C.PAGE_YEARS.includes(y))).sort().map(y => sources.find(s => s.id === `base-${y}`)).concat(sources.find(s => s.id === 'cpv'));
write('agenda/index.json', { generatedAt, asOf, ...agendaOut.index, sources: agendaSources });
write('agenda/painel.json', { generatedAt, asOf, ...agendaOut.painel, sources: agendaSources });
console.log(`entidades: ${pages.size} pages in ${shardsOf.size} shards; ${personShapedNow} person-shaped names; agenda: ${agendaOut.rows} rows in ${agendaOut.files.length} shards.`);

// Categorias: one market per CPV division. Names and page links come from the entity pages, like the Agenda's.
const cat = categories.finish({ nameFor: nif => entities.nameFor(nif), hasPage: nif => pages.has(nif), cpvNames: names });
// The consequence beside each market: contracts of the year that got more expensive after signing (B10's rule), per division.
{
  const rises = priceRises(rowsByYear.get(C.CATEGORY_YEAR) ?? [], mods.get(C.CATEGORY_YEAR) ?? [], r => r.division);
  for (const d of cat.divisions) d.rises = rises.get(d.division) ?? { withMod: 0, exceeds: 0, exceedsEuros: 0 };
  const all = [...rises.values()];
  cat.totalRises = { withMod: all.reduce((s, x) => s + x.withMod, 0), exceeds: all.reduce((s, x) => s + x.exceeds, 0), exceedsEuros: Math.round(100 * all.reduce((s, x) => s + x.exceedsEuros, 0)) / 100 };
}
if (cat.divisions.length < 40) stop(`categorias: only ${cat.divisions.length} CPV divisions with contracts`);
for (const y of C.DISPLAY_YEARS) {
  const sum = cat.divisions.reduce((s, d) => s + d.years.find(x => x.year === y).contracts, 0), all = cat.total.find(x => x.year === y).contracts;
  if (sum > all) stop(`categorias ${y}: the divisions hold ${sum} contracts, more than the ${all} of the year`);
}
{ // One total per year on every screen: Categorias must close on the same figure as the accounting of the pages (hub, Concorrência B3).
  const bad = totalsDisagree(cat.total, closing, asOf, asOf);
  if (bad.length) stop(bad.join('; '));
}
const catSources = C.DISPLAY_YEARS.map(y => sources.find(s => s.id === `base-${y}`)).concat(sources.find(s => s.id === 'cpv'));
write('categorias.json', { generatedAt, asOf, ...cat, rules: { ...CATEGORY_RULES, rises: TUTELA_RULES.rises }, sources: catSources.concat(modSources[C.CATEGORY_YEAR] ?? []) });
console.log(`categorias: ${cat.divisions.length} CPV divisions.`);

// M5, on by default (user, 22 Oct 2026: the DGAEP licence answer is not awaited); VP_SIOE=0 switches it off: one export request, twelve columns, no raw copy kept.
let prrSede = null; // F8, kept for fundos.json
if (sioeAll) {
  const receipt = sioeReceipt;
  const sioeEntities = sioeAll;
  const municipalities = municipiosOf(sioeEntities);
  // Who answers for the money: each buyer's ministry, from the same export (one request per build).
  const ministryOf = ministryByNif(sioeEntities);
  const tut = buildTutelas({ ministryOf, rowsByYear, mods, years: C.DISPLAY_YEARS, year: C.CATEGORY_YEAR, cpvNames: names,
    nameFor: nif => entities.nameFor(nif), hasPage: nif => pages.has(nif), named: nif => isPageableNif(nif) && !takedown.has(nif) });
  if (tut.ministries.length < 15) stop(`tutelas: only ${tut.ministries.length} ministries joined to a contract`);
  write('tutelas.json', { generatedAt, asOf, ...tut, rules: TUTELA_RULES, sources: [...C.DISPLAY_YEARS.map(y => sources.find(s => s.id === `base-${y}`)), modSources[C.CATEGORY_YEAR], receipt].filter(Boolean) });
  console.log(`tutelas: ${tut.ministries.length} ministries, ${Object.keys(tut.buyers).length} buyers joined.`);
  if (municipalities.length < 300 || municipalities.length > 316) stop(`SIOE lists ${municipalities.length} municípios (expected about 308)`);
  const joined = buildMunicipios(municipalities, rowsByYear, names, nif => entities.nameFor(nif));
  const unjoined = joined.municipios.filter(m => !m.contracts).length;
  if (unjoined > municipalities.length * 0.02) stop(`${unjoined} municípios of SIOE have no contract in BASE: the NIF join is broken`);
  // F8: PRR money by the beneficiary's head office, joined by name (SIOE's and BASE's spelling). A join that misses more than 2% of
  // the names is left off (the município rows stay as they are) and listed in `partial`, like a failed funds stage.
  if (funds) {
    let j = null;
    try {
      j = prrByMunicipio(funds.prr.bySede, municipalities.map(m => ({ nif: m.nif, names: [m.name, entities.nameFor(m.nif)].filter(Boolean) })));
    } catch (err) { partial.push(`PRR por concelho (F8): ${err.message}`); }
    const missed = j?.unattributed.filter(u => u.why === 'sem município') ?? [];
    if (j) console.log(`PRR by head office: ${j.byNif.size} municípios joined; unattributed: ${j.unattributed.map(u => `${u.sede} (${u.why})`).join(', ') || 'none'}.`);
    if (j && missed.length > funds.prr.bySede.size * 0.02) partial.push(`PRR por concelho (F8): ${missed.length} nomes de sede sem município (${missed.slice(0, 5).map(u => u.sede).join(', ')})`);
    else if (j) {
      prrSede = j;
      const ref = { source: fundKey('prr-entidades'), field: 'localizacao_sede, papel_entidade, valor_contratado, valor_pago, nif_entidade', rule: FUNDS_RULES.sede };
      for (const m of joined.municipios) { const x = j.byNif.get(m.nif); if (x) m.prr = { ...x, src: ref }; }
    }
  }
  write('municipios.json', { generatedAt, asOf, ...joined, ...(prrSede ? { prrAsOf: funds.prr.asOf, prrNational: prrSede.national, prrUnattributed: prrSede.unattributed } : {}),
    sources: [...C.PAGE_YEARS.map(y => baseSources[y]), receipt, ...(prrSede ? fundSources.filter(s => s.id.split(':')[0] === 'prr-entidades') : [])] });
  console.log(`municipios: ${joined.municipios.length} municípios.`);
} else {
  fs.rmSync(path.join(NEXT_DIR, 'municipios.json'), { force: true });
}
// What a bidder weighs up beside each Agenda contract: buyer type (SIOE code), buyer award history, holder volume (agenda/perfis.json).
{
  const nifs = new Set(agendaOut.files.flatMap(f => Object.keys(f.names)));
  const buyerNifs = new Set(agendaOut.files.flatMap(f => f.rows.map(r => r[1])));
  const prof = buildProfiles({ nifs, buyerNifs, typeOf, withTypes: !!sioeAll, rowsByYear, years: C.DISPLAY_YEARS, takedown });
  const years = C.DISPLAY_YEARS.join(', ');
  const rules = Object.fromEntries(Object.entries(PROFILE_RULES).map(([k, v]) => [k, v.replace('{years}', years).replace('{min}', String(C.N_CELL))]));
  const typed = Object.values(prof.buyers).filter(b => b[0] >= 0 && BUYER_TYPES[b[0]].key !== 'out').length;
  if (sioeAll && typed < Object.keys(prof.buyers).length * 0.5) stop(`perfis: only ${typed} of ${Object.keys(prof.buyers).length} Agenda buyers have a SIOE type: the NIF join is broken`);
  const out = { generatedAt, asOf, years: C.DISPLAY_YEARS, min: C.N_CELL, types: BUYER_TYPES, withTypes: !!sioeAll, rules, ...prof,
    sources: [...C.DISPLAY_YEARS.map(y => sources.find(x => x.id === `base-${y}`)), sioeReceipt].filter(Boolean) };
  const gz = zlib.gzipSync(JSON.stringify(out)).length / 1e6;
  if (gz > 1.5) stop(`perfis.json is ${gz.toFixed(2)} MB gzipped (budget 1.5 MB)`);
  write('agenda/perfis.json', out);
  console.log(`perfis: ${Object.keys(prof.buyers).length} buyers (${typed} typed), ${Object.keys(prof.holders).length} holders, ${gz.toFixed(2)} MB gzipped.`);
}
// The directory (/empresas): every page, what it buys and what it sells, the buyer's type. Names are the pages' own.
{
  const sum = v => v ? v.perYear.reduce((a, p) => ({ contracts: a.contracts + p.contracts, euros: a.euros + p.euros }), { contracts: 0, euros: 0 }) : { contracts: 0, euros: 0 };
  const pct = v => v?.directAward && v.directAward.ofContracts >= C.N_CELL ? Math.round(100 * v.directAward.share) : -1;
  // The ministry and the kind of unit as SIOE writes them ("Direção-geral", "Instituto Público", "Tribunal"…): the lists are the ones in use, most buyers first.
  const unitOf = sioeAll ? sioeUnits(sioeAll) : new Map();
  const listOf = field => {
    const n = new Map();
    for (const e of pages.values()) { const v = e.buyer && unitOf.get(e.nif)?.[field]; if (v) n.set(v, (n.get(v) ?? 0) + 1); }
    return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([v]) => v);
  };
  const ministries = listOf('ministry'), units = listOf('unit');
  // D4: the EU funds paid and committed (PRR paid + PT2030 fund paid; PRR contracted + PT2030 fund approved), 0 without funds.
  const fundCols = e => e.funds ? [Math.round((e.funds.prr?.paid ?? 0) + (e.funds.pt2030?.paid ?? 0)), Math.round((e.funds.prr?.contracted ?? 0) + (e.funds.pt2030?.approved ?? 0))] : [0, 0];
  const rows = [...pages.values()].sort((a, b) => (a.nif < b.nif ? -1 : 1)).map(e => {
    const b = sum(e.buyer), s = sum(e.supplier), u = e.buyer ? unitOf.get(e.nif) : null;
    return [e.nif, e.name, b.contracts, Math.round(b.euros), s.contracts, Math.round(s.euros), pct(e.buyer), pct(e.supplier), e.buyerType ? BUYER_TYPES.findIndex(t => t.key === e.buyerType.key) : -1,
      u?.ministry ? ministries.indexOf(u.ministry) : -1, u?.unit ? units.indexOf(u.unit) : -1, ...fundCols(e)];
  });
  const lista = { generatedAt, asOf, years: C.PAGE_YEARS, min: C.N_CELL, types: BUYER_TYPES, ministries, units, withTypes: !!sioeAll, withFunds: !!funds, rows,
    sources: [...C.PAGE_YEARS.map(y => baseSources[y]), sioeReceipt, ...fundSources].filter(Boolean) };
  const gz = zlib.gzipSync(JSON.stringify(lista)).length / 1e6;
  if (gz > 2) stop(`entidades-lista.json is ${gz.toFixed(2)} MB gzipped (budget 2 MB)`);
  write('entidades-lista.json', lista);
  console.log(`entidades-lista: ${rows.length} rows, ${gz.toFixed(2)} MB gzipped.`);

  const top = entidadesTop(lista);
  write('entidades-top.json', top);
  console.log(`entidades-top: ${top.rows.length} of ${rows.length} rows, ${(zlib.gzipSync(JSON.stringify(top)).length / 1e3).toFixed(0)} kB gzipped.`);
}
// D4: the country's EU funds, for the Finanças landing card and Entidades: totals, everyone not named as one line (F3), and the 20
// named recipients that were paid most, with whether they have a page. Only when the funds stage read its three files.
if (funds) {
  const side = (x, kA, kP, extra) => ({
    [kA]: r2(x.totals.a), paid: r2(x.totals.p), ...extra, recipients: x.byNif.size, asOf: x.asOf,
    others: { count: x.others.ids.size, [kA]: r2(x.others.a), paid: r2(x.others.p) },
    top: biggest(x.byNif, 20).map(r => [r.nif, r.name, r2(r.a), r2(r.p), pages.has(r.nif) ? 1 : 0])
  });
  write('fundos.json', {
    generatedAt, rules: FUNDS_RULES,
    prr: {
      ...side(funds.prr, 'contracted', 'paid', { projects: funds.prr.totals.projects.size }), src: { source: 'prr-entidades', field: 'nif_entidade, ds_entidade, papel_entidade, valor_contratado, valor_pago, cd_projeto', rule: FUNDS_RULES.prr },
      // F5/F6 over the whole project list (every project, whoever its beneficiary), on the day it refers to.
      timing: { asOf: funds.projects.asOf, ...funds.projects.totals, src: { source: 'prr-projetos', field: 'dt_referencia, dt_prevista_conclusao, dt_efetiva_conclusao, valor_aprovado, valor_pago, emprestimos', rule: FUNDS_RULES.timing } },
      // F8: by head office, when SIOE gave the municípios and the join held.
      ...(prrSede ? { sede: { municipios: prrSede.byNif.size, national: prrSede.national, unattributed: prrSede.unattributed } } : {})
    },
    pt2030: {
      ...side(funds.pt, 'approved', 'paid', { operations: funds.pt.totals.operations.size }), src: { source: 'pt2030-operacoes', field: 'Nif Beneficiário, Nome do Beneficiário, Código da Operação, Fundo Aprovado, Fundo Pago', rule: FUNDS_RULES.pt2030 },
      costApproved: r2(funds.pt.totals.ca), costExecuted: r2(funds.pt.totals.ce), execution: executionPct(funds.pt.totals.ca, funds.pt.totals.ce),
      exec: { source: 'pt2030-operacoes', field: 'Custo Total Elegível Aprovado, Custo Total Elegível Executado', rule: FUNDS_RULES.execution }
    },
    named: FUNDS_RULES.named,
    sources: fundSources
  });
  console.log('fundos.json written.');
}
write('index.json', {
  generatedAt, asOf, builtAt: new Date().toISOString(), inputKey: process.env[C.FLAGS.key] ?? null, refreshedIn: stamp(), rulesVersion: C.DERIVED_RULES_VERSION,
  sourceDates, counts, years: C.BASE_YEARS, pages: pages.size, personShapedBaseline: baseline, personShapedFundsBaseline: baselineFunds, fundsOnlyPages: [...pages.values()].filter(e => e.fundsOnly).length, accounting: closing, agendaRows: agendaOut.rows, constants: Object.fromEntries(Object.entries(C).filter(([, v]) => typeof v !== 'function' && !(v instanceof RegExp))),
  // A stage that failed and was left out (the EU funds): run.mjs reads it and turns the job red after the deploy.
  partial,
  sources: [...sources, ...fundSources]
});
// The receipts of the zips (and of the funds' workbooks) go to the data folder too, so run.mjs keeps their raw copies and the site shows their receipts.
const allSources = [...sources, ...fundSources];
writeOut('derived-sources.json', sortKeys({ generatedAt, contents: allSources.map(s => ({ id: s.id.split(':')[0], publishedAt: s.publishedAt, bytes: s.bytes })), sources: allSources }));

fs.rmSync(DERIVED_DIR, { recursive: true, force: true });
fs.renameSync(NEXT_DIR, DERIVED_DIR);
console.log(`derived/: barometro.json written (${Object.keys(items).join(', ')}), data of ${asOf}.`);
