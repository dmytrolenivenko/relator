import { BarometroFile, BarometroSrc } from '../../core/models/derived.models';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';

const NBSP = ' ';

/** 6580 → "6 580" (a non-breaking space; pt-PT's own grouping would leave four digits bare). */
export const nf = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

/** One decimal with the comma: 53 → "53,0". */
export const dec = (n: number, digits = 1): string => n.toFixed(digits).replace('.', ',');

/** num of den as "53,0%"; "—" when there is nothing to divide. */
export const pct = (num: number, den: number): string => den > 0 ? `${dec(100 * num / den)}%` : '—';
/** The same share as a number, for a bar. */
export const share = (num: number, den: number): number => den > 0 ? 100 * num / den : 0;

/** 584131785.88 → "584,1 milhões de €"; from a thousand millions "mil milhões". */
export const eurM = (e: number): string => Math.abs(e) >= 1e9 ? `${dec(e / 1e9)} mil milhões de €` : `${dec(e / 1e6)} milhões de €`;

/** 20000 → "20 000 €" */
export const eurN = (n: number): string => `${nf(n)}${NBSP}€`;

/** "2026-10-18" → "18-10-2026" */
export const ptDate = (iso: string | null | undefined): string => iso ? iso.split('-').reverse().join('-') : '—';

/** The year of the file as the page names it: 2026 is always "ano em curso". */
export const yearLabel = (y: number, current = 2026): string => y === current ? `${y} (ano em curso)` : String(y);

export const CURRENT_YEAR = 2026;

/** Shown wherever 2026 appears (docs/build-spec-dinheiro.md §8, Freshness). */
export const FRESH = '2026 é um ano em curso e os contratos são publicados com atraso (mediana 9 dias, 36% após 20).';

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "base-2025:7a57e7394cdb" → "base-2025": the key of sourceDates. */
export const baseId = (id: string): string => id.split(':')[0];

/** The oldest publication day among the zips a figure reads (R18). */
export function dataDay(file: BarometroFile, src: BarometroSrc[]): string | null {
  const days = src.map(s => file.sourceDates[baseId(s.source)]).filter((d): d is string => !!d).sort();
  return days[0] ?? null;
}

/** One receipt line per file read: the label and value say what that file contributed to what is on screen. */
export function receiptItems(file: BarometroFile, src: BarometroSrc[], label: (s: BarometroSrc) => string, value: (s: BarometroSrc) => string): ReceiptItem[] {
  return src.map(s => ({
    label: label(s),
    value: value(s),
    src: { source: sourceKey(file.sources, s.source), field: s.field, rule: s.rule }
  }));
}

/** Rows of a division table, by CPV code (never by a figure). The "all divisions" row ("*") is not a division. */
export const byCode = <T extends { division: string }>(rows: T[]): T[] => [...rows].sort((a, b) => a.division.localeCompare(b.division));
export const isAll = (division: string): boolean => division === '*';
