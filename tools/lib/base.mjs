/**
 * base.mjs — relator.pt
 *
 * The shared core of the Dinheiro build (docs/build-spec-dinheiro.md, rules R1–R20): reads a Portal BASE year
 * as a stream, and holds the fixed rules every figure is computed with — parties, NIFs, dates, planned end,
 * contract types, direct awards, the personal-data filter on contract objects, successors. Pure functions
 * with no I/O except `readContracts`, so tools/test can cover each rule with invented rows.
 *
 * Thresholds live in constants.mjs. Only the parsed fields a figure needs are kept per contract (`compactRow`):
 * the raw objects of a year (~170 MB of JSON) are never all in memory at once (R17).
 */
import { decode } from './official.mjs';
import { unzip } from './zip.mjs';
import {
  AWARD_CRITERIA, DAY_MS, DIRECT_AWARD_MARK, EMAIL, ID_WORDS, KNOWN_TYPES, NAME_LEGAL_FORMS, NINE_DIGITS, OBJECT_MAX_CHARS,
  PAGEABLE_PREFIXES, PERSON_TITLE_NAME, PHONE_LIKE, PROCEDURE_FAMILIES, SUCCESSOR_MIN_GAP_DAYS, TERMINATION_ORDINARY, TERMINATION_TERMS,
  TYPE_LEASE, TYPE_SERVICES
} from './constants.mjs';

/* ------------------------------------------------------------------ *
 * Text
 * ------------------------------------------------------------------ */
/** Windows-1252 punctuation that arrives as a C1 control (U+0080–U+009F: quotes, dashes) when a notice's text was read as Latin-1: put back. Slots cp1252 leaves undefined, and zero-width marks, drop. */
const CP1252 = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' };
const fixC1 = s => s.replace(/[\u0080-\u009f]/g, c => CP1252[c.charCodeAt(0)] ?? '').replace(/[\u200b-\u200d\ufeff]/g, '');

/**
 * Text as the file gives it, HTML entities decoded (R3: buyers, suppliers and bidders alike). Decoded until it stops changing:
 * IMPIC double-encodes some names ("Assertivo &amp;amp; Dinâmico"), and an "&amp;" left on a page would read as a bug.
 */
export const text = s => {
  let v = String(s ?? '');
  for (let i = 0; i < 3; i++) { const d = decode(v); if (d === v) break; v = d; }
  return fixC1(v).trim();
};

/** Empty in the file: null, '' or the literal string 'null' (stop check 9). */
export const isEmpty = v => v === null || v === undefined || String(v).trim() === '' || String(v).trim() === 'null';

/** Spellings of "nothing" other than the three we know: the build stops on one (a new empty marker would be read as data). */
export const UNKNOWN_EMPTY = /^(none|null|nan|n\/a|n\.a\.|undefined|-+)$/i;
export const isUnknownEmpty = v => typeof v === 'string' && v.trim() !== 'null' && UNKNOWN_EMPTY.test(v.trim());

/** Lower case, no accents, single spaces: "habitacao" finds "Habitação". */
export const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** R3 name normaliser for search: folded, legal forms dropped ("Alfa, Lda." and "ALFA" are the same word). */
export function normaliseName(name) {
  const s = fold(name).replace(/\bs\s?\.\s?a\.?(?=\s|$|,)/g, ' ').replace(/\bsociedade unipessoal\b/g, ' ').replace(/\bunip\./g, ' ');
  return s.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(t => t && !NAME_LEGAL_FORMS.includes(t)).join(' ');
}

/** R3: the most frequent spelling in a Map(name → count); a tie goes to the alphabetically first. */
export function commonName(counts) {
  let best = null, bestN = 0;
  for (const [name, n] of counts) if (n > bestN || (n === bestN && best !== null && name < best)) { best = name; bestN = n; }
  return best;
}

/* ------------------------------------------------------------------ *
 * NIF (R4)
 * ------------------------------------------------------------------ */
/** Check digit of a 9-digit NIF: s = Σ d[i]·(9−i), i = 0..7; c = 11 − (s mod 11), ≥10 → 0; valid iff c = d[8]. */
export function checkDigit(nif) {
  if (!/^\d{9}$/.test(String(nif))) return false;
  let s = 0;
  for (let i = 0; i < 8; i++) s += Number(nif[i]) * (9 - i);
  let c = 11 - (s % 11);
  if (c >= 10) c = 0;
  return c === Number(nif[8]);
}

/** A valid NIF in a company/public-body range: the only kind that may be named or given a page. */
export const isPageableNif = nif => checkDigit(nif) && PAGEABLE_PREFIXES.some(p => String(nif).startsWith(p));

/* ------------------------------------------------------------------ *
 * Parties (R2)
 * ------------------------------------------------------------------ */
/** "514181435 - Alfa, Lda,504615947 - Beta" → [{ nif, name }]. Names may hold commas and " - "; no 9-digit prefix = no NIF. */
export function parseParties(field) {
  if (isEmpty(field)) return [];
  const s = text(field);
  const marks = [...s.matchAll(/(?:^|,)\s*(\d{9}|)\s*-\s*/g)];
  if (!marks.length) return [{ nif: null, name: null }];
  return marks.map((m, i) => ({ nif: m[1] || null, name: s.slice(m.index + m[0].length, marks[i + 1]?.index ?? s.length).trim() || null }));
}

/** The buyer: "NIF - name" (one party). */
export const nifOf = s => String(s ?? '').match(/^\s*(\d{9})\s*-/)?.[1] ?? null;
export const nameAfter = s => text(s).replace(/^\s*\d{9}\s*-\s*/, '').trim();

/** Bidders (concorrentes) → distinct 9-digit NIFs, ascending. Bidders without a NIF are never counted as anyone's competitor. */
export function bidderNifs(field) {
  if (isEmpty(field)) return [];
  return [...new Set([...String(field).matchAll(/(?:^|,)\s*(\d{9})\s*-/g)].map(m => m[1]))].sort();
}

/** "Portugal, Coimbra, Coimbra,Portugal, Lisboa, Lisboa" → distinct "Distrito|Concelho" pairs. */
export function placesOf(field) {
  const parts = text(field).split(',').map(s => s.trim());
  const out = new Set();
  for (let i = 0; i + 2 < parts.length; i++) {
    if (parts[i] === 'Portugal' && parts[i + 1] && parts[i + 2] && parts[i + 2] !== 'Portugal') { out.add(`${parts[i + 1]}|${parts[i + 2]}`); i += 2; }
  }
  return [...out];
}

/* ------------------------------------------------------------------ *
 * Dates (day numbers: whole days since 1970-01-01, UTC)
 * ------------------------------------------------------------------ */
/**
 * "dd/mm/yyyy" or "yyyy-mm-dd" (either sometimes followed by a time) → day number; null if missing or not a real date. Never sort
 * dates as text. Portal BASE wrote dd/mm/yyyy until its November 2026 export, which switched the notices to yyyy-mm-dd.
 */
export function parseDay(s) {
  const v = String(s ?? '').trim();
  const pt = /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T].*)?$/.exec(v), iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(v);
  if (!pt && !iso) return null;
  const [d, mo, y] = pt ? [Number(pt[1]), Number(pt[2]), Number(pt[3])] : [Number(iso[3]), Number(iso[2]), Number(iso[1])];
  const t = Date.UTC(y, mo - 1, d);
  const dt = new Date(t);
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? t / DAY_MS : null;
}
export const dayIso = day => new Date(day * DAY_MS).toISOString().slice(0, 10);
export const isoDay = iso => Date.parse(iso + 'T00:00:00Z') / DAY_MS;
export const yearOfDay = day => new Date(day * DAY_MS).getUTCFullYear();
export const monthOfDay = day => new Date(day * DAY_MS).getUTCMonth() + 1;

/** R7: planned end = signing date + prazoExecucao days, when prazo > 0 and the date parses; else null. Always worded "fim previsto". */
export function plannedEnd(signDay, prazo) {
  const n = isEmpty(prazo) ? NaN : Number(prazo);
  return signDay !== null && Number.isInteger(n) && n > 0 ? signDay + n : null;
}

/* ------------------------------------------------------------------ *
 * Procedures and contract types (R8, R9, R11)
 * ------------------------------------------------------------------ */
/** R9: tipoprocedimento contains "ajuste direto". */
export const isDirect = proc => DIRECT_AWARD_MARK.test(String(proc ?? ''));
/** Family for B1/B6: 'direct' | 'consulta' | 'concurso' | 'other'. */
export const procedureFamily = proc => PROCEDURE_FAMILIES.find(f => f.test(String(proc ?? '')))?.key ?? 'other';

/** R8: tipoContrato split on "," into trimmed whole parts. */
export const contractTypes = s => isEmpty(s) ? [] : text(s).split(',').map(p => p.trim()).filter(Boolean);
export const isServices = parts => parts.includes(TYPE_SERVICES);
export const isLease = parts => parts.includes(TYPE_LEASE);
/** Parts outside the known list: counted apart and warned about (stop check 8). */
export const unknownTypeParts = parts => parts.filter(p => !KNOWN_TYPES.includes(p));

/** R11: "45000000-7": a bare division code, never used to match or profile. */
export const isBareDivision = cpv => /^\d{2}0{6}-\d/.test(String(cpv ?? '').trim());
/** First CPV code of the field, 8 digits ("79970000-4 - Serviços de publicação" → "79970000"). */
export const cpv8Of = cpv => String(cpv ?? '').match(/^\s*(\d{8})-\d/)?.[1] ?? null;
export const divisionOf = cpv => cpv8Of(cpv)?.slice(0, 2) ?? null;

/* ------------------------------------------------------------------ *
 * Award criterion (B16), how a contract ended and its documents (entity pages)
 * ------------------------------------------------------------------ */
/** Compared folded, any dash as "-": the file writes "qualidade – preço" with an en dash, and older notices vary. */
const sameTerm = s => fold(s).replace(/[‐-―]/g, '-').replace(/\s*-\s*/g, '-');
const CRITERION_OF = new Map(AWARD_CRITERIA.flatMap(c => c.values.map(v => [sameTerm(v), c.key])));
/** TipoCriterioAdjudicacao → 'price' | 'multi' (AWARD_CRITERIA); null when empty; 'unknown' for any other value (the build stops on it). */
export function awardCriterion(v) {
  if (isEmpty(v)) return null;
  return CRITERION_OF.get(sameTerm(text(v))) ?? 'unknown';
}
const TERMINATION_OF = new Map(TERMINATION_TERMS.map(t => [sameTerm(t), t]));
/**
 * tipoFimContrato → the official term (as TERMINATION_TERMS writes it) when the contract was resolved, revoked, annulled or refused a
 * visa; null when empty or the ordinary end; 'unknown' for any other value (the build stops on it).
 */
export function terminationOf(v) {
  if (isEmpty(v)) return null;
  const k = sameTerm(text(v));
  if (k === sameTerm(TERMINATION_ORDINARY)) return null;
  return TERMINATION_OF.get(k) ?? 'unknown';
}

/** linkPecasProc: the tender documents' address when it is a plain http(s) URL; anything else is never linked (null). */
export function documentsUrl(v) {
  if (isEmpty(v)) return null;
  const s = String(v).trim();
  if (/\s/.test(s)) return null;
  try { return /^https?:$/.test(new URL(s).protocol) ? s : null; } catch { return null; }
}

/* ------------------------------------------------------------------ *
 * Contract object text and personal data (R15)
 * ------------------------------------------------------------------ */
/** True when text may name an individual: it is then omitted, never shown. No name heuristic is used (it matched 22.5%). */
export function mayHavePersonalData(s) {
  return PERSON_TITLE_NAME.test(s) || EMAIL.test(s) || PHONE_LIKE.test(s) || NINE_DIGITS.test(s) || ID_WORDS.test(s) || ID_WORDS.test(fold(s));
}

/** objectoContrato + " " + descContrato, each cut at 200 chars, entities decoded, whitespace collapsed. */
export function objectText(c) {
  const cut = v => isEmpty(v) ? '' : text(v).replace(/\s+/g, ' ').slice(0, OBJECT_MAX_CHARS);
  const [o, d] = [cut(c.objectoContrato), cut(c.descContrato)];
  const s = (d && d !== o ? `${o} ${d}` : o).replace(/\s+/g, ' ').trim(); // IMPIC often repeats the object as its description
  return s ? { text: mayHavePersonalData(s) ? null : s, omitted: mayHavePersonalData(s) } : { text: null, omitted: false };
}

/* ------------------------------------------------------------------ *
 * Successor (R12)
 * ------------------------------------------------------------------ */
/**
 * R12: among `candidates` (contracts of the SAME buyer and the SAME 8-digit CPV, each { id, sign, procId, suppliers }),
 * the earliest one signed at least 1 day after `lead.sign` from a DIFFERENT procedure (parallel lots never count).
 * `window` ({ after, until }, day numbers) narrows it to signings in (after, until] (B6). Ties → lower id. null when none.
 */
export function successorOf(lead, candidates, window = null) {
  let best = null;
  for (const c of candidates) {
    if (c.id === lead.id || c.sign === null || lead.sign === null) continue;
    if (c.sign < lead.sign + SUCCESSOR_MIN_GAP_DAYS) continue;
    if (lead.procId !== null && c.procId === lead.procId) continue;
    if (window && !(c.sign > window.after && c.sign <= window.until)) continue;
    if (!best || c.sign < best.sign || (c.sign === best.sign && c.id < best.id)) best = c;
  }
  return best;
}

/* ------------------------------------------------------------------ *
 * Numbers: determinism (R16), percentiles
 * ------------------------------------------------------------------ */
/** R16: amount descending, then id ascending. */
export const byAmountThenId = (a, b) => b.euros - a.euros || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** Euros to the cent as an integer: comparisons on cents never meet float error. */
export const cents = v => Math.round(v * 100);
export const round2 = v => Math.round(v * 100) / 100;

/** Nearest-rank percentile of an ascending array of numbers: the value at position ceil(p·n) (1-based). p in (0, 1]. */
export function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}

/** JSON with every object's keys sorted, so the same figures give the same bytes (R16). Arrays keep their order. */
export function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
  return v;
}

/* ------------------------------------------------------------------ *
 * Reading a year (R1, R17)
 * ------------------------------------------------------------------ */
/**
 * Yields the top-level items of a JSON array one by one, scanning the bytes (JSON's structural characters are ASCII,
 * and a multi-byte UTF-8 character never contains one): the whole file is never parsed into one object tree.
 */
export function* jsonArrayItems(buf) {
  let i = 0;
  const n = buf.length;
  if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) i = 3;
  const space = b => b === 0x20 || b === 0x0A || b === 0x0D || b === 0x09;
  while (i < n && space(buf[i])) i++;
  if (buf[i] !== 0x5B) throw new Error('the file is not a JSON array');
  i++;
  let depth = 0, start = -1, inString = false, escaped = false;
  for (; i < n; i++) {
    const b = buf[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (b === 0x5C) escaped = true;
      else if (b === 0x22) inString = false;
      continue;
    }
    if (b === 0x22) { if (depth === 0) throw new Error('JSON array holds a value that is not an object'); inString = true; continue; }
    if (b === 0x7B || b === 0x5B) { if (depth === 0) start = i; depth++; continue; }
    if (b === 0x7D || b === 0x5D) {
      if (depth === 0) { if (b === 0x5D) return; throw new Error('JSON array is broken'); }
      depth--;
      if (depth === 0) yield JSON.parse(buf.toString('utf8', start, i + 1));
      continue;
    }
    if (depth === 0 && !space(b) && b !== 0x2C) throw new Error('JSON array holds a value that is not an object');
  }
  throw new Error('JSON array is not closed');
}

/** The one JSON file inside a BASE zip, as bytes (stops unless there is exactly one). */
export function jsonOfZip(zipBuf, where = 'zip') {
  const files = unzip(zipBuf).filter(f => /\.json$/i.test(f.name));
  if (files.length !== 1) throw new Error(`${where}: expected one JSON file in the zip, found ${files.length}`);
  return files[0].data;
}

/**
 * R1: the contracts of one year's JSON bytes, the first row of each idcontrato only. `stats` (optional) is filled
 * while iterating: { rows, repeated }. A price that is not a number stops the build.
 */
export function* readContracts(jsonBuf, stats = { rows: 0, repeated: 0 }, where = 'BASE') {
  const seen = new Set();
  for (const c of jsonArrayItems(jsonBuf)) {
    stats.rows++;
    const id = String(c.idcontrato);
    if (seen.has(id)) { stats.repeated++; continue; }
    seen.add(id);
    if (typeof c.precoContratual !== 'number' || !isFinite(c.precoContratual)) throw new Error(`${where}: contract ${id} has no numeric price (${c.precoContratual})`);
    yield c;
  }
}

/**
 * The modifications of each contract, from rows of the modifications file ({ id, ground, price, date, published }):
 * id → { count, last }. Last = the latest modifContratoData; tie → later modifDataPublicacao, then higher price (B10 and the
 * entity pages share this one rule).
 */
export function lastModifications(list) {
  const out = new Map();
  for (const m of list) {
    const cur = out.get(m.id);
    if (!cur) { out.set(m.id, { count: 1, last: m }); continue; }
    cur.count++;
    const l = cur.last;
    if ((m.date ?? -1) > (l.date ?? -1) || ((m.date ?? -1) === (l.date ?? -1) && ((m.published ?? -1) > (l.published ?? -1) || ((m.published ?? -1) === (l.published ?? -1) && m.price > l.price)))) cur.last = m;
  }
  return out;
}

/** Dictionary of repeated strings (NIFs, procedure names, CPV codes): one copy in memory however often it appears. */
export function interner() {
  const m = new Map();
  return s => { if (s === null || s === undefined) return s; let v = m.get(s); if (v === undefined) { m.set(s, s); v = s; } return v; };
}

/**
 * What the Barómetro needs of one contract, parsed once. `year` is the year of the zip (R6). `intern` shares strings.
 * euros = the full precoContratual (R5's equal split applies only to a supplier's total).
 */
export function compactRow(c, year, intern = s => s) {
  const proc = text(c.tipoprocedimento);
  const types = contractTypes(c.tipoContrato);
  const cpv = isEmpty(c.cpv) ? null : String(c.cpv).trim();
  const suppliers = parseParties(c.adjudicatarios);
  const sign = parseDay(c.dataCelebracaoContrato);
  const direct = isDirect(proc);
  return {
    id: String(c.idcontrato), year, euros: c.precoContratual,
    proc: intern(proc), family: procedureFamily(proc), direct,
    framework: !isEmpty(c.numAcordoQuadro),
    types, unknownTypes: unknownTypeParts(types),
    cpv8: cpv8Of(cpv), division: divisionOf(cpv), bare: cpv ? isBareDivision(cpv) : false,
    buyer: intern(nifOf(c.adjudicante)),
    supplierNifs: suppliers.filter(s => s.nif).map(s => intern(s.nif)),
    noNifSuppliers: suppliers.filter(s => !s.nif).length,
    sign, published: parseDay(c.dataPublicacao), decided: parseDay(c.dataDecisaoAdjudicacao),
    end: plannedEnd(sign, c.prazoExecucao),
    // B12/B13/B14: the original term in days, the whole procedure's base price, and whether the contract names lots
    term: isEmpty(c.prazoExecucao) || !(Number(c.prazoExecucao) > 0) ? null : Number(c.prazoExecucao),
    base: typeof c.precoBaseProcedimento === 'number' && c.precoBaseProcedimento > 0 ? c.precoBaseProcedimento : null,
    lots: !isEmpty(c.Lotes),
    procId: isEmpty(c.idprocedimento) ? null : intern(String(c.idprocedimento)),
    bidders: direct ? [] : bidderNifs(c.concorrentes).map(intern),
    centralised: String(c.ProcedimentoCentralizado ?? '').trim().toLowerCase() === 'sim',
    eco: String(c.ContratEcologico ?? '').trim().toLowerCase() === 'sim',
    // B14: the close the contract reports (dataFechoContrato, a day number or null); B16: how the winner was chosen
    closed: parseDay(c.dataFechoContrato),
    criterion: awardCriterion(c.TipoCriterioAdjudicacao)
  };
}
