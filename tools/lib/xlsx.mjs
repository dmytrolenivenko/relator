/**
 * xlsx.mjs — relator.pt
 *
 * Reads the first sheet of an Excel workbook (.xlsx: Office Open XML inside a zip) row by row, the way the PRR's Estrutura de
 * Missão and the AD&C publish their lists on dados.gov.pt. Written here for the same reason as xls.mjs: the data job runs with
 * deploy secrets and has no third-party code.
 *
 * The PRR's entity sheet is over 300 MB of XML, close to the longest string V8 can hold, so the sheet is never turned into one
 * string: rows are found in the bytes and decoded one at a time. It reads only what these lists use (shared strings, inline
 * strings, numbers, formula strings, booleans) and throws on anything else (an error cell, a cell type it does not know, a row out
 * of order), so a change in the publisher's files stops the run instead of publishing a wrong number.
 *
 * Usage: for (const row of xlsxRows(buffer)) …   row: (string | number | boolean | null)[], the header row first
 */
import { unzip } from './zip.mjs';

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** XML text → string: the five named entities, numeric references, and OOXML's own _xHHHH_ escape for control characters. */
export function xmlText(s) {
  return s
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
      if (!(e in ENTITY)) throw new Error(`xlsx: unknown XML entity ${m}`);
      return ENTITY[e];
    })
    .replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

/** The text of a <si> or <is> element: every <t> run, in order (rich text keeps its words, drops its formatting). */
const runs = xml => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>|<t\s*\/>/g)].map(m => xmlText(m[1] ?? '')).join('');

function sharedStrings(data) {
  if (!data) return [];
  const xml = data.toString('utf8');
  const out = [];
  for (const m of xml.matchAll(/<si>([\s\S]*?)<\/si>|<si\s*\/>/g)) out.push(m[1] === undefined ? '' : runs(m[1]));
  const count = Number(xml.match(/<sst[^>]*\suniqueCount="(\d+)"/)?.[1] ?? out.length);
  if (count !== out.length) throw new Error(`xlsx: ${out.length} shared strings read, the file says ${count}`);
  return out;
}

/** The first sheet's part name, from the workbook and its relationships (never assumed to be sheet1.xml). */
function firstSheet(files) {
  const get = name => files.find(f => f.name === name)?.data.toString('utf8');
  const wb = get('xl/workbook.xml'), rels = get('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) throw new Error('xlsx: no workbook');
  const id = wb.match(/<sheet\s[^>]*\br:id="([^"]+)"/)?.[1];
  const target = id && [...rels.matchAll(/<Relationship\s[^>]*>/g)].map(m => m[0]).find(r => r.includes(`Id="${id}"`))?.match(/Target="([^"]+)"/)?.[1];
  if (!target) throw new Error('xlsx: first sheet not found');
  return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
}

const colIndex = ref => { let n = 0; for (const ch of ref) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

/** One <row>…</row> → its cell values by column. */
function readRow(xml, strings, rowNo) {
  const out = [];
  let next = 0;
  for (const m of xml.matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = m[1] ?? '', body = m[2] ?? '';
    const ref = attrs.match(/\br="([A-Z]+)(\d+)"/);
    if (ref && Number(ref[2]) !== rowNo) throw new Error(`xlsx: cell ${ref[1]}${ref[2]} inside row ${rowNo}`);
    const col = ref ? colIndex(ref[1]) : next;
    next = col + 1;
    const t = attrs.match(/\bt="(\w+)"/)?.[1] ?? 'n';
    const v = body.match(/<v>([^<]*)<\/v>/)?.[1];
    let value;
    if (t === 's') {
      if (v === undefined || !(Number(v) in strings)) throw new Error(`xlsx: row ${rowNo}: shared string ${v} out of range`);
      value = strings[Number(v)];
    } else if (t === 'inlineStr') value = runs(body);
    else if (t === 'str') value = v === undefined ? '' : xmlText(v);
    else if (t === 'n') {
      if (v === undefined || v === '') value = null;
      else { value = Number(v); if (!Number.isFinite(value)) throw new Error(`xlsx: row ${rowNo}: number "${v}" not read`); }
    } else if (t === 'b') value = v === '1';
    else throw new Error(`xlsx: row ${rowNo}: cell of type "${t}" not read here${t === 'e' ? ` (an error cell: ${v})` : ''}`);
    out[col] = value;
  }
  return Array.from(out, x => x === undefined ? null : x);
}

/** Every row of the first sheet, in order; an empty row in the file is an empty array, so positions stay row numbers − 1. */
export function* xlsxRows(buf) {
  const files = unzip(buf);
  const strings = sharedStrings(files.find(f => f.name === 'xl/sharedStrings.xml')?.data);
  const name = firstSheet(files);
  const sheet = files.find(f => f.name === name)?.data;
  if (!sheet) throw new Error(`xlsx: no part ${name}`);
  const open = Buffer.from('<row'), close = Buffer.from('</row>');
  let pos = sheet.indexOf('<sheetData'), last = 0;
  if (pos < 0) throw new Error('xlsx: no sheetData');
  for (;;) {
    const start = sheet.indexOf(open, pos);
    if (start < 0) break;
    const tagEnd = sheet.indexOf('>', start);
    const tag = sheet.subarray(start, tagEnd + 1).toString('utf8');
    if (!/^<row[\s>/]/.test(tag)) { pos = start + 4; continue; }
    const rowNo = Number(tag.match(/\br="(\d+)"/)?.[1] ?? last + 1);
    if (rowNo <= last) throw new Error(`xlsx: row ${rowNo} after row ${last}`);
    for (; last + 1 < rowNo; last++) yield [];
    last = rowNo;
    if (tag.endsWith('/>')) { yield []; pos = tagEnd + 1; continue; }
    const end = sheet.indexOf(close, tagEnd);
    if (end < 0) throw new Error(`xlsx: row ${rowNo} is not closed`);
    yield readRow(sheet.subarray(tagEnd + 1, end).toString('utf8'), strings, rowNo);
    pos = end + close.length;
  }
}

/** Excel's day number (1900 system) → "AAAA-MM-DD". */
export const excelDate = n => new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 10);
