/*
 * The spreadsheet every list can take away ("Folha de cálculo (CSV)"): plain text, ";" between cells (a Portuguese Excel's
 * list separator), a BOM so accents survive, "\r\n" between lines. A file never travels without its context: the first lines
 * name the screen, the address, the filters that were on and each source file with its SHA-256, so a number found in a
 * spreadsheet can be traced back. Pure (no Angular, no DOM) except `saveFile`, so the builder is unit-tested.
 */

/** What a CSV says about one source file (a subset of `Source`). */
export interface CsvSource { name: string; url: string; sha256: string; fetchedAt: string; copiedAt?: string }

export interface CsvOptions {
  /** The file name's middle part is made from this: «Mercado», «Contratos · Ministérios». */
  screen: string;
  /** The page's path and query, with the leading slash. */
  url: string;
  /** The filters in force, in words; empty = «nenhum». */
  filters: string[];
  sources: CsvSource[];
  head: string[];
  rows: (string | number)[][];
}

const SITE = 'https://relator.pt';

/** One cell of a CSV row: always quoted, quotes doubled. */
export const csvCell = (v: string | number): string => `"${String(v).replace(/"/g, '""')}"`;

/** A number as a Portuguese Excel reads it: decimal comma, no grouping, at most 2 decimals (euros). */
export const csvNumber = (v: number): string => (Number.isFinite(v) ? String(Math.round(v * 100) / 100).replace('.', ',') : '');

const cell = (v: string | number): string => csvCell(typeof v === 'number' ? csvNumber(v) : v);

/** dd-mm-aaaa from an ISO day or timestamp. */
export const csvDay = (iso: string): string => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${m[3]}-${m[2]}-${m[1]}` : iso; };
const isoDay = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A word for a file name: no accents, lower case, hyphens. */
export const csvSlug = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The whole file text (BOM included). */
export function buildCsv(o: CsvOptions, today: Date = new Date()): string {
  const meta = [
    `Relator.pt · ${o.screen}`,
    `Endereço: ${SITE}${o.url}`,
    `Filtros: ${o.filters.length ? o.filters.join(' · ') : 'nenhum'}`,
    ...o.sources.map(s => `Fonte: ${s.name} · ficheiro de ${csvDay(s.copiedAt ?? s.fetchedAt)} · SHA-256 ${s.sha256} · ${s.url}`),
    `Descarregado em ${csvDay(isoDay(today))}`
  ].map(csvCell);
  return '﻿' + [...meta, '', o.head.map(cell).join(';'), ...o.rows.map(r => r.map(cell).join(';'))].join('\r\n') + '\r\n';
}

/** relator-<screen>-<filters>-<aaaa-mm-dd>.csv */
export function csvFileName(o: Pick<CsvOptions, 'screen' | 'filters'>, today: Date = new Date()): string {
  return ['relator', csvSlug(o.screen), csvSlug(o.filters.join(' ')).slice(0, 60), isoDay(today)].filter(Boolean).join('-') + '.csv';
}

function saveFile(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Starts the download of a CSV built from the options. */
export function downloadCsv(o: CsvOptions): void {
  saveFile(csvFileName(o), 'text/csv;charset=utf-8', buildCsv(o));
}

/** Starts the download of a ready-made file (the Agenda's calendar and the old CSV name). */
export const save = saveFile;
