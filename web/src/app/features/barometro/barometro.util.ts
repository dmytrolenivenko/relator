import { BarometroFile, BarometroSrc } from '../../core/models/derived.models';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { MONTHS, dateNum as ptDate, dec, eurLong as eurM, eurWhole as eurN, nf, pct } from '../../core/format';

// The formatters live in core/format; re-exported here because the whole Barómetro imports them from this file.
export { nf, dec, pct, ptDate, MONTHS, eurM, eurN };
/** The same share as a number, for a bar. */
export const share = (num: number, den: number): number => den > 0 ? 100 * num / den : 0;

/** The year of the file as the page names it: 2026 is always "ano em curso". */
export const yearLabel = (y: number, current = 2026): string => y === current ? `${y} (ano em curso)` : String(y);

export const CURRENT_YEAR = 2026;

/** Shown wherever 2026 appears (docs/dinheiro/build-spec.md §8, Freshness). */
export const FRESH = '2026 é um ano em curso e os contratos são publicados com atraso (mediana 9 dias, 36% após 20).';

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
