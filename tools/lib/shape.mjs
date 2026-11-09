/**
 * shape.mjs — relator.pt
 *
 * The shape of an official file, and what changed in it since the last copy: the change report run.mjs writes when a step fails
 * or its numbers fell (tools/change-report.mjs, .data-changes.md). Covered by tools/test/shape.test.mjs.
 *
 * Shapes only, never values: a field's path, what kind of thing it holds (text, number, list, object, empty) and, for short texts,
 * a mask of them ("17/04/2026" → "99/99/9999", "Lote 1" → "a 9"). So the report says "dates changed from 99/99/9999 to
 * 9999-99-99" without copying a word an outsider typed into the file (a buyer writes descricaoAnuncio): the report can be read by
 * an AI later (stage 3 of the self-healing plan) without carrying instructions hidden in the data.
 *
 * Read: JSON (also the .txt files parlamento.pt serves as JSON), a .zip of JSON files, .xlsx (first sheet, first row = names).
 * Anything else (HTML, XML, .xls, PDF) only by size.
 */
import { jsonArrayItems } from './base.mjs';
import { unzip } from './zip.mjs';
import { xlsxRows } from './xlsx.mjs';

const FIRST = 1000;           // items of a big list that are all looked at …
const EVERY = 25;             // … then one in EVERY
const NESTED = 50;            // items looked at in a list inside an item
const MAX_DEPTH = 6;
const MAX_PATHS = 3000;
const MAX_PATTERNS = 30;      // more distinct masks than this: "varied" (free text, names)
const SHORT = 40;             // longer texts are only "text"
const WHOLE_JSON_MAX = 200e6; // a JSON that is not one big list is parsed whole only below this
const EMPTY_SHIFT = 0.05;     // 5 points more or fewer empty values is worth a line
export const MAX_LINES = 40;

/** A short text with every digit 9 and every run of letters "a"; a longer one is just "text". */
export const mask = s => (s.length > SHORT ? 'text' : s.replace(/\d/g, '9').replace(/\p{L}+/gu, 'a'));

const kindOf = v =>
  v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) ? 'empty'
    : Array.isArray(v) ? 'list' : typeof v === 'object' ? 'object' : typeof v === 'string' ? 'text' : typeof v;

/** Keys that are ids ("315031", …): one path "{id}" for all of them, not one field per initiative. */
const idKeyed = keys => keys.length >= 20 && keys.filter(k => /^\d+$/.test(k)).length >= keys.length * 0.9;

function walk(v, p, acc, depth) {
  let e = acc.get(p);
  if (!e) {
    if (acc.size >= MAX_PATHS) return;
    acc.set(p, e = { n: 0, kinds: {}, patterns: new Map(), varied: false });
  }
  const k = kindOf(v);
  e.n++;
  e.kinds[k] = (e.kinds[k] ?? 0) + 1;
  if (k === 'text' && !e.varied) {
    const m = mask(v.trim());
    e.patterns.set(m, (e.patterns.get(m) ?? 0) + 1);
    if (e.patterns.size > MAX_PATTERNS) { e.varied = true; e.patterns.clear(); }
  }
  if (depth >= MAX_DEPTH) return;
  if (k === 'list') for (const x of spread(v, NESTED)) walk(x, p + '[]', acc, depth + 1);
  if (k === 'object') {
    const keys = Object.keys(v);
    if (idKeyed(keys)) for (const key of spread(keys, NESTED)) walk(v[key], p + '{id}', acc, depth + 1);
    else for (const key of keys) walk(v[key], `${p}.${key}`, acc, depth + 1);
  }
}

/** At most `max` items, spread over the whole list. */
const spread = (list, max) => (list.length <= max ? list : Array.from({ length: max }, (_, i) => list[Math.floor((i * list.length) / max)]));

/** Walks the items of one big list: the first FIRST, then one in EVERY. Returns how many there were. */
function walkItems(items, p, acc) {
  let i = 0;
  for (const x of items) { if (i < FIRST || i % EVERY === 0) walk(x, p, acc, 1); i++; }
  return i;
}

const startsWith = (buf, byte) => {
  let i = buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF ? 3 : 0;
  while (i < buf.length && [0x20, 0x0A, 0x0D, 0x09].includes(buf[i])) i++;
  return buf[i] === byte;
};

/**
 * The shape of one file: { format, bytes, records?, paths: Map(path → { n, kinds, patterns, varied }), entries? (zip), note? }.
 * Never throws: a file it cannot read gets a `note`.
 */
export function shapeOf(buf, fileName = '') {
  const ext = fileName.toLowerCase().split('.').pop();
  const out = { format: ext, bytes: buf.length, paths: new Map() };
  try {
    if (ext === 'zip') {
      out.format = 'zip';
      out.entries = new Map(unzip(buf).map(f => [f.name, shapeOf(f.data, f.name)]));
      return out;
    }
    if (ext === 'xlsx') {
      out.format = 'xlsx';
      let names = null;
      const records = (function* () {
        for (const row of xlsxRows(buf)) {
          if (!row.length) continue;
          if (!names) { names = row.map((x, i) => String(x ?? '').trim() || `column ${i + 1}`); continue; }
          yield Object.fromEntries(names.map((n, i) => [n, row[i] ?? null]));
        }
      })();
      out.records = walkItems(records, '[]', out.paths);
      return out;
    }
    if (startsWith(buf, 0x5B)) {
      out.format = 'json';
      out.records = walkItems(jsonArrayItems(buf), '[]', out.paths);
      return out;
    }
    if (startsWith(buf, 0x7B)) {
      out.format = 'json';
      if (buf.length > WHOLE_JSON_MAX) { out.note = 'too big to read whole'; return out; }
      walk(JSON.parse(buf.toString('utf8').replace(/^﻿/, '')), '', out.paths, 0);
      return out;
    }
    out.note = 'not compared (only JSON, .zip and .xlsx are)';
  } catch (err) {
    out.note = `not read: ${String(err.message).slice(0, 120)}`;
  }
  return out;
}

const dominant = e => {
  const full = Object.entries(e.kinds).filter(([k]) => k !== 'empty');
  return full.length ? full.sort((a, b) => b[1] - a[1])[0][0] : 'empty';
};
const topPattern = e => {
  if (e.varied || !e.patterns.size) return null;
  const [m, n] = [...e.patterns].sort((a, b) => b[1] - a[1])[0];
  const texts = e.kinds.text ?? 0;
  return n >= texts * 0.5 ? m : null;
};
const emptyShare = e => (e.kinds.empty ?? 0) / e.n;
const pct = x => `${Math.round(x * 100)}%`;
const KIND = { text: 'text', number: 'a number', boolean: 'true/false', list: 'a list', object: 'an object', empty: 'empty' };
const ERROR_LINES = 40, ERROR_LINE_MAX = 300, QUOTE_MAX = 40;
const LONG_QUOTE = new RegExp(`"[^"\\n]{${QUOTE_MAX + 1},}"|'[^'\\n]{${QUOTE_MAX + 1},}'|\`[^\`\\n]{${QUOTE_MAX + 1},}\`|“[^”\\n]{${QUOTE_MAX + 1},}”|«[^»\\n]{${QUOTE_MAX + 1},}»`, 'g');
/**
 * A failed step's stderr, made fit for the report (and the AI that reads it): the last ERROR_LINES lines, without colour codes or
 * control characters. A quoted value longer than QUOTE_MAX is cut to its length (a script's message may quote what it could not
 * read, and that is text from the official file); short quotes stay ("deadline "2026-02-31" not read" is the clue). No backticks,
 * so it cannot close the report's code block.
 */
// Node's own notices (a typeless package.json, an experimental feature) print to stderr on every run: not the script's error.
const NODE_NOTICE = /^\(node:\d+\) |^\(Use `node --|^Reparsing as ES module|^To eliminate this warning/;
export function errorTail(text) {
  return String(text ?? '')
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')
    .split(/\r?\n/).filter(l => l.trim() && !NODE_NOTICE.test(l)).slice(-ERROR_LINES)
    .map(l => l.replace(/[\p{Cc}]/gu, '').replace(LONG_QUOTE, q => `${q[0]}… ${q.length - 2} characters …${q.at(-1)}`).replace(/`/g, "'"))
    .map(l => (l.length > ERROR_LINE_MAX ? `${l.slice(0, ERROR_LINE_MAX)} …` : l))
    .join('\n');
}

/** A field name from the file, safe to print: no backticks or control characters, at most 80 characters. */
export const safePath = p => (p || '(the whole file)').replace(/[`\p{Cc}]/gu, '').slice(0, 80);

/** What changed between two shapes, as report lines ("`[].dataPublicacao`: values like `99/99/9999` → `9999-99-99`"). */
export function diffShapes(a, b) {
  const lines = [];
  if (a.format !== b.format) lines.push(`format: ${a.format} → ${b.format}`);
  if (a.note || b.note) { if (b.note) lines.push(`new file ${b.note}`); return lines; }
  if (a.records !== undefined && b.records !== undefined && a.records !== b.records) lines.push(`records: ${a.records.toLocaleString('en')} → ${b.records.toLocaleString('en')}`);
  if (a.entries && b.entries) {
    for (const n of a.entries.keys()) if (!b.entries.has(n)) lines.push(`zip entry gone: \`${safePath(n)}\``);
    for (const n of b.entries.keys()) if (!a.entries.has(n)) lines.push(`new zip entry: \`${safePath(n)}\``);
    for (const [n, s] of b.entries) if (a.entries.has(n)) lines.push(...diffShapes(a.entries.get(n), s).map(l => `\`${safePath(n)}\` ${l}`));
    return lines;
  }
  // Most telling first: a field that holds another kind of thing, then texts written another way, then emptier or fuller fields,
  // then fields gone or new. A new or gone field is reported once, at its shallowest path, and the fields of something that turned
  // into an object are named on that line instead of one line each.
  const kinds = [], masks = [], empties = [];
  const changed = new Map(); // path → its new kind, when that kind changed
  for (const [p, eb] of b.paths) {
    const ea = a.paths.get(p);
    if (!ea) continue;
    const [ka, kb] = [dominant(ea), dominant(eb)];
    if (ka !== kb && ka !== 'empty' && kb !== 'empty') changed.set(p, kb);
    else if (ka === 'text' && kb === 'text') {
      const [ma, mb] = [topPattern(ea), topPattern(eb)];
      if (ma && mb && ma !== mb) masks.push(`\`${safePath(p)}\`: values like \`${ma}\` → \`${mb}\``);
    }
    const [ea0, eb0] = [emptyShare(ea), emptyShare(eb)];
    if (Math.abs(eb0 - ea0) >= EMPTY_SHIFT) empties.push(`\`${safePath(p)}\`: empty in ${pct(ea0)} → ${pct(eb0)}`);
  }
  const childOf = (p, q) => p !== q && p.startsWith(q) && /^[.[{]/.test(p.slice(q.length));
  const added = new Set([...b.paths.keys()].filter(p => !a.paths.has(p)));
  const gone = new Set([...a.paths.keys()].filter(p => !b.paths.has(p)));
  const top = set => [...set].filter(p => ![...set].some(q => childOf(p, q)) && ![...changed.keys()].some(q => childOf(p, q)));
  for (const [p, kb] of changed) {
    const fields = [...added].filter(q => childOf(q, p) && !/[.[{]/.test(q.slice(p.length + 1))).map(q => q.slice(p.length + 1));
    kinds.push(`\`${safePath(p)}\`: was ${KIND[dominant(a.paths.get(p))]}, now ${KIND[kb]}${fields.length ? ` (${safePath(fields.join(', '))})` : ''}`);
  }
  lines.push(...kinds, ...masks, ...empties);
  for (const p of top(gone)) lines.push(`\`${safePath(p)}\`: gone`);
  for (const p of top(added)) lines.push(`\`${safePath(p)}\`: new (${KIND[dominant(b.paths.get(p))]})`);
  return lines;
}
