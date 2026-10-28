/**
 * elections.mjs — relator.pt
 *
 * B15, municipal contracts around a general local election (docs/build-spec-dinheiro-addendum-b11-b14.md). The date of each election
 * is read from the Comissão Nacional de Eleições, never typed: the index page lists every general local election as a link whose
 * address holds the year and whose date is in a machine-readable attribute; the election's own page repeats the date, and the two must
 * agree or the build stops. The CNE publishes HTML only (no API, no dados.gov.pt file), so this is a Tier 2 source with a loud stop.
 *
 * Pure functions (`parse*`, `b15`) plus one reader (`fetchElections`) that takes the downloader as an argument, so tools/test can run
 * them on invented pages.
 */
import {
  B3_SMALL_EUROS, CNE_INDEX_URL, CNE_MIN_LOCAL_ELECTIONS, CNE_SITE, ELECTION_COMPARE_YEARS, ELECTION_WINDOW_DAYS, N_CELL
} from './constants.mjs';
import { dayIso, isoDay, round2, text, yearOfDay } from './base.mjs';

const MONTHS = { janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** "2025-10-12T00:00:00+01:00" → "2025-10-12": the calendar day as the CNE wrote it (the zone is never applied). */
const dayOfAttr = s => String(s ?? '').slice(0, 10);

/**
 * The general local elections of the index page: under "Autárquica" → "Gerais", each a link /content/eleicoes-autarquicas-<year> whose
 * visible text is dd/mm/yyyy and whose span carries the same day in `content`. Stops unless the three agree for every entry.
 */
export function parseLocalElections(html) {
  const a = html.indexOf('<strong>Autárquica</strong>');
  const g = a < 0 ? -1 : html.indexOf('<strong>Gerais</strong>', a);
  if (g < 0) throw new Error('CNE: the "Autárquica → Gerais" group is not on the index page');
  const end = html.indexOf('</ul>', g);
  const block = html.slice(g, end < 0 ? undefined : end);
  const out = [];
  for (const m of block.matchAll(/<a href="\/content\/eleicoes-autarquicas-(\d{4})"[^>]*><span[^>]*content="([^"]+)"[^>]*>(\d{2})\/(\d{2})\/(\d{4})<\/span>/g)) {
    const [, hrefYear, content, dd, mm, yyyy] = m;
    const iso = dayOfAttr(content);
    if (!ISO.test(iso) || iso !== `${yyyy}-${mm}-${dd}` || iso.slice(0, 4) !== hrefYear) throw new Error(`CNE: the entry of ${hrefYear} disagrees with itself (${iso}, ${dd}/${mm}/${yyyy})`);
    out.push({ year: Number(hrefYear), date: iso, url: `${CNE_SITE}/content/eleicoes-autarquicas-${hrefYear}` });
  }
  if (out.length < CNE_MIN_LOCAL_ELECTIONS) throw new Error(`CNE: ${out.length} general local elections on the index (expected at least ${CNE_MIN_LOCAL_ELECTIONS})`);
  if (new Set(out.map(e => e.year)).size !== out.length) throw new Error('CNE: a general local election is listed twice');
  return out.sort((x, y) => x.year - y.year);
}

/** The election's own page: its type ("Eleição Autárquica Geral") and its day, from the `content` attribute and from the long form. */
export function parseElectionPage(html) {
  const type = text(html.match(/field-name-field-eleicao-tipo[\s\S]*?<div class="field-item[^"]*">([^<]+)</)?.[1] ?? '');
  const field = html.match(/field-name-field-eleicao-data[\s\S]*?<span[^>]*content="([^"]+)"[^>]*>([^<]+)<\/span>/);
  if (!field) throw new Error('CNE: the election page has no date field');
  const iso = dayOfAttr(field[1]);
  const long = field[2].match(/(\d{1,2})\s+([A-Za-zçÇ]+),?\s+(\d{4})/);
  const month = long && MONTHS[long[2].toLowerCase()];
  if (!ISO.test(iso) || !long || !month || `${long[3]}-${String(month).padStart(2, '0')}-${long[1].padStart(2, '0')}` !== iso) throw new Error(`CNE: the date of an election page disagrees with itself (${iso}, "${field[2]}")`);
  return { type, date: iso };
}

/** Every ballot on the index ("Todas as eleições e Referendos"): { date, title }, for the context line. Rows whose date does not parse are skipped. */
export function parseAllBallots(html) {
  const out = [];
  for (const m of html.matchAll(/<li class="views-row[^"]*">([\s\S]*?)<\/li>/g)) {
    const row = m[1];
    const d = row.match(/content="(\d{4}-\d{2}-\d{2})T[^"]*"/)?.[1];
    const title = row.match(/views-field-title">\s*<span class="field-content">([^<]+)</)?.[1];
    if (d && title) out.push({ date: d, title: text(title) });
  }
  return out;
}

/**
 * Reads the CNE and returns the receipts and the data B15 needs. `download` and `keep` are the build's own (lib/official.mjs); only the
 * pages of elections inside the years the contracts cover are opened (the rest are checked on the index alone).
 */
export async function fetchElections({ download, keep, fromYear }) {
  const indexBuf = await download(CNE_INDEX_URL);
  const html = indexBuf.toString('utf8');
  const receipts = [keep('cne-eleicoes-referendos.html', indexBuf, {
    id: 'cne-index', name: 'CNE · Eleições e referendos (índice de atos eleitorais)', page: CNE_INDEX_URL, url: CNE_INDEX_URL,
    licence: 'Licença não indicada pela CNE: só as datas, com a ligação à fonte'
  })];
  const local = parseLocalElections(html);
  const used = [];
  for (const e of local.filter(x => x.year >= fromYear)) {
    const buf = await download(e.url);
    const page = parseElectionPage(buf.toString('utf8'));
    if (page.date !== e.date) throw new Error(`CNE: the index gives ${e.date} for the ${e.year} local elections and their own page ${page.date}`);
    if (!/aut[áa]rquica geral/i.test(page.type)) throw new Error(`CNE: the ${e.year} page is of type "${page.type}", not a general local election`);
    receipts.push(keep(`cne-autarquicas-${e.year}.html`, buf, { id: `cne-${e.year}`, name: `CNE · Eleições Autárquicas ${e.year}`, page: e.url, url: e.url, licence: 'Licença não indicada pela CNE: só as datas, com a ligação à fonte' }));
    used.push({ ...e, receipt: `cne-${e.year}` });
  }
  return { local: used, ballots: parseAllBallots(html), receipts };
}

/* ------------------------------------------------------------------ *
 * B15
 * ------------------------------------------------------------------ */
const shiftYears = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - n); return d.toISOString().slice(0, 10); };

/**
 * `municipalities`: [{ nif }] from SIOE. For each general local election inside the contracts' years: the municípios' contracts signed in
 * [E − 90 days, E) and in the same calendar days of the one and two years before (a window is shown only when the files cover it).
 * Aggregate over all of them, never per município.
 */
export function b15(rowsByYear, municipalities, elections, asOfDay) {
  const rule = `Contratos dos ficheiros do Portal BASE em que o NIF do adjudicante é o de um município (subsetor «Administração Local / Municípios» do SIOE, com NIPC), com data de celebração (dataCelebracaoContrato) nos ${ELECTION_WINDOW_DAYS} dias anteriores ao dia de uma eleição autárquica geral (data da Comissão Nacional de Eleições), e nos mesmos dias do calendário de um e de dois anos antes. Preço = precoContratual completo. Ajuste direto = tipoprocedimento contém «ajuste direto», sem contar contratos ao abrigo de acordo-quadro (numAcordoQuadro vazio) no numerador nem no denominador. «Abaixo de ${B3_SMALL_EUROS.toLocaleString('pt-PT')} €» = preço contratual inferior a esse valor. Soma sobre todos os municípios; nunca por município. Um idcontrato repetido conta uma vez.`;
  const munis = new Set(municipalities.map(m => m.nif));
  const first = Math.min(...rowsByYear.keys()), last = Math.max(...rowsByYear.keys());
  const covered = (from, to) => yearOfDay(from) >= first && yearOfDay(to) <= last;
  const windowStats = (from, to) => { // signing days in [from, to)
    const w = { contracts: 0, euros: 0, nonFramework: 0, direct: 0, small: 0 };
    for (const rows of rowsByYear.values()) for (const r of rows) {
      if (!r.buyer || !munis.has(r.buyer) || r.sign === null || r.sign < from || r.sign >= to) continue;
      w.contracts++; w.euros += r.euros;
      if (r.euros < B3_SMALL_EUROS) w.small++;
      if (!r.framework) { w.nonFramework++; if (r.direct) w.direct++; }
    }
    return { ...w, euros: round2(w.euros) };
  };
  const out = [];
  for (const e of elections.local) {
    const E = isoDay(e.date);
    if (E > asOfDay) continue; // the election has not happened in the data yet
    const windows = [];
    for (const back of [0, ...ELECTION_COMPARE_YEARS]) {
      const day = isoDay(shiftYears(e.date, back));
      const from = day - ELECTION_WINDOW_DAYS, to = day;
      if (!covered(from, to)) continue;
      windows.push({ back, election: back === 0, from: dayIso(from), to: dayIso(to), ...windowStats(from, to) });
    }
    if (windows.length < 2 || !windows[0].election) continue; // one window alone compares with nothing
    // Every other ballot that fell in any of the compared windows (the election itself is the window's end, not part of it).
    const context = elections.ballots.filter(b => windows.some(w => b.date >= w.from && b.date < w.to)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.title < b.title ? -1 : 1));
    out.push({ date: e.date, year: e.year, url: e.url, windows, context });
  }
  const src = [
    ...[...rowsByYear.keys()].sort().map(y => ({ source: `base-${y}`, field: 'adjudicante, dataCelebracaoContrato, precoContratual, tipoprocedimento, numAcordoQuadro', rule, year: y })),
    { source: 'sioe', field: 'Subsetor Contas Nacionais, NIPC', rule: 'Municípios = entidades do SIOE com subsetor de código S131322 e NIPC válido.', year: last },
    { source: 'cne-index', field: 'eleições autárquicas gerais: data', rule: 'Lista «Autárquica → Gerais» do índice de eleições da CNE; a data do atributo content, confirmada pela página da eleição.', year: last },
    ...elections.local.map(e => ({ source: e.receipt, field: 'data da eleição', rule: 'Campo «data» da página da eleição na CNE; tem de coincidir com o índice.', year: e.year }))
  ];
  return { id: 'B15', rule, windowDays: ELECTION_WINDOW_DAYS, minN: N_CELL, municipalities: munis.size, elections: out, src };
}
