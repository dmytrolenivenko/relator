/**
 * contracts.mjs — relator.pt
 *
 * Builds web/public/data/contratos/<ano>.json (the last YEARS years published) and contratos/index.json:
 * the public contracts registered in Portal BASE, added up — who buys, what, where, from whom, and how much
 * went without a tender. Only totals are published, never the list of contracts.
 *
 * Source: IMPIC, "Contratos Públicos - Portal Base" on dados.gov.pt (one zip of JSON per year, found through the
 * dados.gov.pt API), and the official CPV list on dados.gov.pt for the names of the kinds of purchase.
 *
 * One file per year on purpose: tools/run.mjs keeps a new copy of an official file only when the numbers it backs
 * change, so a past year that did not move keeps its old copy (each zip is 12–55 MB).
 *
 * People: suppliers without a NIF in the file (as a rule, individuals: IMPIC removes their NIF but keeps the name)
 * are added up in one line, never named. Companies are shown by the name the file gives them.
 *
 * Usage: node --max-old-space-size=4096 tools/contracts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { LIVE_DIR, OUT_DIR, assertDecoded, decode, download, keepRaw, parseJson, writeOut } from './lib/official.mjs';
import { unzip } from './lib/zip.mjs';

// Once a month: IMPIC republishes every zip about weekly, and each new copy whose totals moved is archived forever
// (R2, locked). Yearly totals a few weeks old read the same. Until the month turns, exit 3: tools/run.mjs keeps the
// published contratos/ as it is. VP_CONTRACTS_REFRESH=1 rebuilds anyway.
const KEEP_PUBLISHED = 3;
// Bump when a rule changes the numbers (v2: a repeated idcontrato counts once). A published build made under an older version is rebuilt
// at once, even in the same month, or the fix would wait for the next monthly refresh.
const RULES_VERSION = 2;
const liveIndex = path.join(LIVE_DIR, 'contratos', 'index.json');
if (process.env.VP_CONTRACTS_REFRESH !== '1' && fs.existsSync(liveIndex)) {
  // refreshedIn, not generatedAt: a month's refresh always changes the data, so the daily job commits it.
  const published = JSON.parse(fs.readFileSync(liveIndex, 'utf8'));
  const built = published.rulesVersion === RULES_VERSION ? published.refreshedIn : null;
  if (built === new Date().toISOString().slice(0, 7)) {
    console.log(`contratos/ built in ${built}: next refresh next month (VP_CONTRACTS_REFRESH=1 to rebuild now).`);
    process.exit(KEEP_PUBLISHED);
  }
}

// Only the newest years: each year is a 35–55 MB zip (~340 MB of JSON). Two = the current year and the last
// complete one; older years would multiply the download and the archive for little reading.
const YEARS = 2;
const TOP = 12;
const API = 'https://dados.gov.pt/api/1/datasets/';
const BASE_SLUG = 'contratos-publicos-portal-base-impic-contratos-de-2012-a-2026';
const CPV_SLUG = 'lista-de-codigos-e-descricoes-de-cpv-vocabulario-comum-para-os-contratos-publicos';

const RULES = {
  total: 'Soma do preço contratual (precoContratual) de todos os contratos do ficheiro do ano; um idcontrato repetido conta uma vez.',
  noTender: 'Contratos cujo procedimento (tipoprocedimento) tem «ajuste direto» no nome: adjudicados sem concurso. Um idcontrato repetido conta uma vez.',
  bodies: 'Agrupado pelo NIF da entidade adjudicante; o nome é a grafia mais frequente desse NIF no ficheiro. Soma do preço contratual. Um idcontrato repetido conta uma vez.',
  what: 'Divisão CPV = os 2 primeiros dígitos do código CPV do contrato (o primeiro, se houver vários); nome da lista oficial de códigos CPV. Soma do preço contratual. Um idcontrato repetido conta uma vez.',
  places: 'Concelho do local de execução (localExecucao = "País, Distrito, Concelho", um ou mais). Um só concelho: esse concelho. Vários: «Vários concelhos». Sem concelho: «Sem concelho indicado». Soma do preço contratual. Um idcontrato repetido conta uma vez.',
  suppliers: 'Agrupado pelo NIF do adjudicatário; com vários adjudicatários, o preço é dividido em partes iguais. Adjudicatários sem NIF no ficheiro (em regra pessoas singulares) somados numa só linha, sem nomes. Um idcontrato repetido conta uma vez.',
  procedures: 'Tipo de procedimento (tipoprocedimento), como está no ficheiro. Soma do preço contratual. Um idcontrato repetido conta uma vez.',
  noTenderBodies: 'Por NIF da entidade adjudicante: soma do preço dos contratos por ajuste direto, e essa soma ÷ tudo o que a entidade contratou no ano. Só entidades com pelo menos 1 milhão de euros contratados no ano. Um idcontrato repetido conta uma vez.',
  biggest: 'Os contratos com o maior preço contratual do ano. Ficam de fora os que têm um adjudicatário sem NIF no ficheiro (em regra pessoas singulares), para não mostrar nomes de pessoas.',
  months: 'Mês da data de celebração do contrato (dataCelebracaoContrato), só para datas desse ano. Soma do preço contratual. Um idcontrato repetido conta uma vez.',
  sme: 'Parte do preço que vai para adjudicatários cujo NIF está na lista de PME do contrato (adjudicatarioPMEs); com vários adjudicatários, o preço é dividido em partes iguais. Um idcontrato repetido conta uma vez.',
  singleBidderBodies: 'Por NIF da entidade adjudicante: soma do preço dos contratos com concorrência prevista (sem ajuste direto) e a lista de concorrentes preenchida que tiveram um único concorrente; ao lado, quantos foram de todos os desse tipo da entidade. Um idcontrato repetido conta uma vez.',
  smeSuppliers: 'Por NIF do adjudicatário, só quando esse NIF está na lista de PME do contrato (adjudicatarioPMEs): soma da sua parte do preço (com vários adjudicatários, o preço é dividido em partes iguais). Um idcontrato repetido conta uma vez.',
  singleBidder: 'Só contratos com concorrência prevista (sem ajuste direto) e com a lista de concorrentes preenchida (concorrentes): os que tiveram um único concorrente (um só NIF na lista). Um idcontrato repetido conta uma vez.'
};

// Not computed on purpose: price paid ÷ base price (precoBaseProcedimento). The base price is the whole procedure's,
// and a contract is often one lot or one supplier of it, so the ratio (median 0,39 in public tenders) is not a discount.
const MONTH_NAMES =['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// Text as the file gives it, HTML entities decoded (IMPIC writes some names as "JJR &amp; Filhos").
const text = s => decode(String(s ?? '')).trim();

async function dataset(slug) {
  const d = parseJson(await download(API + slug + '/'));
  if (!d.resources?.length) throw new Error(`dados.gov.pt: dataset ${slug} has no files`);
  return d;
}

/* ------------------------------------------------------------------ *
 * 1. CPV names (divisions: "33000000-0" → "Equipamento médico, medicamentos e …")
 * ------------------------------------------------------------------ */
const sources = [];
const cpvSet = await dataset(CPV_SLUG);
const cpvRes = cpvSet.resources.find(r => /\.json$/i.test(r.url));
if (!cpvRes) throw new Error('dados.gov.pt: no JSON file in the CPV list');
const cpvBuf = await download(cpvRes.url);
const cpvReceipt = keepRaw(decodeURIComponent(cpvRes.url.split('/').pop()), cpvBuf, {
  id: 'cpv', name: `dados.gov.pt · ${cpvSet.title}`, page: cpvSet.page, url: cpvRes.url, licence: `Licença ${cpvSet.license} indicada em dados.gov.pt`
});
const cpvNames = {};
for (const c of parseJson(cpvBuf)) { const m = String(c.codigo).match(/^(\d{2})000000/); if (m) cpvNames[m[1]] = text(c.descricao); }
if (Object.keys(cpvNames).length < 40) throw new Error(`CPV list: only ${Object.keys(cpvNames).length} divisions`);

/* ------------------------------------------------------------------ *
 * 2. One year of contracts → totals
 * ------------------------------------------------------------------ */
const nifOf = s => String(s ?? '').match(/^\s*(\d{9})\s*-/)?.[1] ?? null;
const nameAfter = s => text(s).replace(/^\s*\d{9}\s*-\s*/, '').trim();

/** "514181435 - GROWSKILLS UNIPESSOAL, LDA,504615947 - MEO …" → [{ nif, name }]; names may hold commas. */
function suppliersOf(field) {
  const s = text(field);
  const marks = [...s.matchAll(/(?:^|,)\s*(\d{9}|)\s*-\s*/g)];
  if (!marks.length) return s.trim() && s !== 'null' ? [{ nif: null, name: null }] : [];
  return marks.map((m, i) => ({ nif: m[1] || null, name: s.slice(m.index + m[0].length, marks[i + 1]?.index ?? s.length).trim() }));
}

/** Adds amounts by key, remembering how often each spelling of the name appears. */
class Tally {
  constructor() { this.m = new Map(); }
  add(key, amount, name = null) {
    const t = this.m.get(key) ?? { amount: 0, count: 0, names: new Map() };
    t.amount += amount; t.count++;
    if (name) t.names.set(name, (t.names.get(name) ?? 0) + 1);
    this.m.set(key, t);
  }
  top(n, label) {
    const all = [...this.m].map(([key, t]) => ({ key, name: label(key, t), amount: round(t.amount), count: t.count })).sort((a, b) => b.amount - a.amount);
    const rest = all.slice(n);
    return { rows: all.slice(0, n), others: { amount: round(rest.reduce((s, x) => s + x.amount, 0)), count: rest.reduce((s, x) => s + x.count, 0), groups: rest.length } };
  }
}
const round = v => Math.round(v * 100) / 100;
const commonName = t => [...t.names].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

/** "Portugal, Coimbra, Coimbra,Portugal, Lisboa, Lisboa" → distinct "Distrito|Concelho" pairs. */
function placesOf(field) {
  const parts = text(field).split(',').map(s => s.trim());
  const out = new Set();
  for (let i = 0; i + 2 < parts.length; i++) if (parts[i] === 'Portugal' && parts[i + 1] && parts[i + 2] && parts[i + 2] !== 'Portugal') { out.add(`${parts[i + 1]}|${parts[i + 2]}`); i += 2; }
  return [...out];
}
const BASE_CONTRACT = 'https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=';

/** Keeps the n highest-priced entries in `list` (most expensive first); `make` builds an entry only when it gets in. */
function keepTop(list, price, make, n) {
  if (list.length >= n && price <= list.at(-1).price) return;
  list.push(make());
  list.sort((a, b) => b.price - a.price);
  if (list.length > n) list.pop();
}

function summarise(year, rows, source) {
  // A repeated idcontrato is exactly two rows with the same price, differing only in flag fields (ContratEcologico, sometimes TipoCriterioAdjudicacao):
  // the first row counts, the repeat never does. Without this every sum below counted those contracts twice (2025: 38,9 M€; 2026: 341,5 M€).
  const seenIds = new Set();
  const contracts = rows.filter(c => !seenIds.has(c.idcontrato) && seenIds.add(c.idcontrato));
  if (contracts.length < rows.length) console.log(`BASE ${year}: ${rows.length - contracts.length} repeated idcontrato rows counted once.`);
  let total = 0, noTenderAmount = 0, noTenderCount = 0;
  const bodies = new Tally(), what = new Tally(), places = new Tally(), suppliers = new Tally(), procedures = new Tally(), smeSuppliers = new Tally();
  const perBody = new Map(); // NIF → { all, direct, names }
  const months = Array.from({ length: 12 }, () => ({ amount: 0, count: 0 }));
  let otherYearDates = 0, smeAmount = 0, withBidders = 0, singleBidder = 0, singleBidderAmount = 0;
  let individuals = { amount: 0, count: 0 };
  const biggest = [];
  for (const c of contracts) {
    const v = c.precoContratual;
    if (typeof v !== 'number' || !isFinite(v)) throw new Error(`BASE ${year}: contract ${c.idcontrato} has no numeric price (${v})`);
    total += v;
    const proc = text(c.tipoprocedimento) || 'Sem procedimento indicado';
    const direct = /ajuste direto/i.test(proc);
    procedures.add(proc, v);
    if (direct) { noTenderAmount += v; noTenderCount++; }

    const bodyNif = nifOf(c.adjudicante), bodyName = nameAfter(c.adjudicante) || null;
    bodies.add(bodyNif ?? 'sem-nif', v, bodyName);
    if (bodyNif) {
      const b = perBody.get(bodyNif) ?? { all: 0, direct: 0, directCount: 0, count: 0, bid: 0, single: 0, singleAmount: 0, names: new Map() };
      b.all += v; b.count++; if (direct) { b.direct += v; b.directCount++; }
      if (bodyName) b.names.set(bodyName, (b.names.get(bodyName) ?? 0) + 1);
      perBody.set(bodyNif, b);
    }

    const div = String(c.cpv ?? '').match(/^\s*(\d{2})\d{6}-\d/)?.[1] ?? null;
    what.add(div ?? 'sem-cpv', v);

    const pl = placesOf(c.localExecucao);
    if (pl.length === 1) { const [d, m] = pl[0].split('|'); places.add(pl[0], v, `${m}|${d}`); }
    else places.add(pl.length ? 'sem-um-concelho' : 'sem-concelho', v);

    const sup = suppliersOf(c.adjudicatarios);
    const smes = String(c.adjudicatarioPMEs ?? '');
    for (const s of sup) {
      const part = v / sup.length;
      if (s.nif) { suppliers.add(s.nif, part, s.name || null); if (smes.includes(s.nif)) { smeAmount += part; smeSuppliers.add(s.nif, part, s.name || null); } }
      else { individuals.amount += part; individuals.count++; }
    }

    const d = String(c.dataCelebracaoContrato ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (d && Number(d[3]) === year) { const m = months[Number(d[2]) - 1]; m.amount += v; m.count++; } else otherYearDates++;


    const bidders = String(c.concorrentes ?? '');
    if (!direct && bidders && bidders !== 'null') {
      withBidders++;
      const one = new Set([...bidders.matchAll(/(\d{9})\s*-/g)].map(m => m[1])).size === 1;
      if (one) { singleBidder++; singleBidderAmount += v; }
      const b = bodyNif && perBody.get(bodyNif);
      if (b) { b.bid++; if (one) { b.single++; b.singleAmount += v; } }
    }

    // Biggest contracts: only with every supplier identified by a NIF (no names of people).
    const named = sup.length && sup.every(s => s.nif);
    const card = () => ({
      id: String(c.idcontrato), price: v, what: text(c.objectoContrato), body: bodyName,
      suppliers: sup.map(s => s.name), procedure: proc, date: c.dataCelebracaoContrato ?? null,
      cpv: div ? cpvNames[div] ?? null : null, url: BASE_CONTRACT + c.idcontrato
    });
    if (named) keepTop(biggest, v, card, 10);

  }

  const src = (field, rule) => ({ source, field, rule });
  const pick = (t, label) => t.top(TOP, label);
  const noTenderRows = [...perBody].filter(([, b]) => b.all >= 1e6 && b.direct > 0)
    .map(([nif, b]) => ({ key: nif, name: [...b.names].sort((x, y) => y[1] - x[1])[0]?.[0] ?? nif, amount: round(b.direct), count: b.directCount, share: Math.round(100 * b.direct / b.all), of: round(b.all) }))
    .sort((a, b) => b.amount - a.amount);
  const singleRows = [...perBody].filter(([, b]) => b.single > 0)
    .map(([nif, b]) => ({ key: nif, name: [...b.names].sort((x, y) => y[1] - x[1])[0]?.[0] ?? nif, amount: round(b.singleAmount), count: b.single, note: `${b.single} de ${b.bid} concursos` }))
    .sort((a, b) => b.amount - a.amount);
  const restOf = rows => ({ amount: round(rows.slice(TOP).reduce((t, r) => t + r.amount, 0)), count: rows.slice(TOP).reduce((t, r) => t + r.count, 0), groups: Math.max(0, rows.length - TOP) });
  const placeRows = pick(places, (k, t) => k === 'sem-concelho' ? 'Sem concelho indicado' : k === 'sem-um-concelho' ? 'Vários concelhos' : commonName(t).split('|')[0]);
  // The district goes next to the name (two concelhos share a name: Lagoa, Calheta). "Vários concelhos" and
  // "Sem concelho indicado" keep a "sem-" key, so the page shows them grey under the ranking, not in it.
  for (const r of placeRows.rows) if (r.key.includes('|')) r.note = r.key.split('|')[0];

  return {
    year, count: contracts.length, total: round(total),
    totalSrc: src('precoContratual', RULES.total),
    noTender: { amount: round(noTenderAmount), count: noTenderCount, src: src('tipoprocedimento, precoContratual', RULES.noTender) },
    procedures: { ...procedures.top(6, k => k), src: src('tipoprocedimento, precoContratual', RULES.procedures) },
    bodies: { ...pick(bodies, (k, t) => k === 'sem-nif' ? 'Entidade sem NIF no ficheiro' : commonName(t)), src: src('adjudicante (NIF - nome), precoContratual', RULES.bodies) },
    what: { ...pick(what, k => k === 'sem-cpv' ? 'Sem código CPV' : cpvNames[k] ?? `Divisão CPV ${k}`), src: { ...src('cpv, precoContratual', RULES.what), also: 'cpv' } },
    places: { ...placeRows, src: src('localExecucao, precoContratual', RULES.places) },
    suppliers: { ...pick(suppliers, (k, t) => commonName(t) ?? k), individuals: { amount: round(individuals.amount), count: individuals.count }, src: src('adjudicatarios (NIF - nome), precoContratual', RULES.suppliers) },
    noTenderBodies: { rows: noTenderRows.slice(0, TOP).map(r => ({ ...r, note: `${r.share}% de ${(r.of / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} M€` })), others: { amount: round(noTenderRows.slice(TOP).reduce((s, r) => s + r.amount, 0)), count: noTenderRows.slice(TOP).reduce((s, r) => s + r.count, 0), groups: Math.max(0, noTenderRows.length - TOP) }, src: src('adjudicante, tipoprocedimento, precoContratual', RULES.noTenderBodies) },
    months: { rows: months.map((m, i) => ({ key: String(i + 1), name: MONTH_NAMES[i], amount: round(m.amount), count: m.count })), others: { amount: 0, count: otherYearDates, groups: 0 }, src: src('dataCelebracaoContrato, precoContratual', RULES.months) },
    biggest: { rows: biggest.map(b => ({ ...b, price: round(b.price) })), src: src('idcontrato, objectoContrato, adjudicante, adjudicatarios, tipoprocedimento, dataCelebracaoContrato, precoContratual', RULES.biggest) },
    singleBidderBodies: { rows: singleRows.slice(0, TOP), others: restOf(singleRows), src: src('adjudicante, tipoprocedimento, concorrentes, precoContratual', RULES.singleBidderBodies) },
    smeSuppliers: { ...pick(smeSuppliers, (k, t) => commonName(t) ?? k), src: src('adjudicatarios, adjudicatarioPMEs, precoContratual', RULES.smeSuppliers) },
    sme: { amount: round(smeAmount), src: src('adjudicatarios, adjudicatarioPMEs, precoContratual', RULES.sme) },
    singleBidder: { count: singleBidder, of: withBidders, amount: round(singleBidderAmount), src: src('concorrentes, precoContratual', RULES.singleBidder) }
  };
}

/* ------------------------------------------------------------------ *
 * 3. The newest YEARS years: download, keep, add up, write
 * ------------------------------------------------------------------ */
const base = await dataset(BASE_SLUG);
// Newest first: a brand-new year (early January) may be published empty, and is then left out until it has contracts.
const zips = base.resources.map(r => ({ r, y: Number(r.url.match(/contratos(\d{4})\.zip$/i)?.[1]) })).filter(x => x.y).sort((a, b) => b.y - a.y);
if (!zips.length) throw new Error('dados.gov.pt: no yearly contract zips');
fs.mkdirSync(path.join(OUT_DIR, 'contratos'), { recursive: true });

const years = [];
for (const [i, { r, y }] of zips.entries()) {
  if (years.length === YEARS) break;
  const buf = await download(r.url);
  const files = unzip(buf).filter(f => /\.json$/i.test(f.name));
  if (files.length !== 1) throw new Error(`${r.url}: expected one JSON file in the zip, found ${files.length}`);
  const contracts = parseJson(files[0].data);
  if (!Array.isArray(contracts)) throw new Error(`BASE ${y}: the file is not a list of contracts`);
  if (!contracts.length) {
    if (i === 0) { console.log(`BASE ${y}: no contracts yet, left out until it has some.`); continue; }
    throw new Error(`BASE ${y}: no contracts in the file`);
  }
  const id = `base-${y}`;
  const receipt = keepRaw(decodeURIComponent(r.url.split('/').pop()), buf, {
    id, name: `IMPIC · Portal BASE · contratos registados em ${y}`, page: base.page, url: r.url,
    licence: `Licença ${base.license} indicada em dados.gov.pt (IMPIC)`
  });
  const wrongYear = contracts.filter(c => Number(c.Ano) !== y).length;
  if (wrongYear > contracts.length * 0.01) throw new Error(`BASE ${y}: ${wrongYear} contracts of another year in the file`);
  const s = summarise(y, contracts, id);
  const { also, ...whatSrc } = s.what.src;
  const out = { generatedAt: new Date().toISOString(), ...s, what: { ...s.what, src: whatSrc, namesSrc: { source: 'cpv', field: 'codigo, descricao' } }, sources: [receipt, cpvReceipt] };
  assertDecoded(JSON.stringify({ ...out, sources: [] }), `contratos/${y}.json`); // an entity decode() does not know stops the run
  writeOut(`contratos/${y}.json`, out);
  years.push(y);
  console.log(`contratos/${y}.json: ${s.count} contratos, ${(s.total / 1e9).toFixed(2)} mil M€, ${Math.round(100 * s.noTender.amount / s.total)}% sem concurso.`);
}
if (years.length < YEARS) throw new Error(`dados.gov.pt: only ${years.length} year(s) with contracts`);
writeOut('contratos/index.json', { generatedAt: new Date().toISOString(), refreshedIn: new Date().toISOString().slice(0, 7), rulesVersion: RULES_VERSION, years: years.sort((a, b) => a - b), sources: [] });
