import { Tender } from '../../core/models/concursos.models';

/*
 * Open tenders on Oportunidades (D8): which are still open for the reader, and how a deadline is said. The file was built on one
 * day; a tender whose deadline passed since then is no longer shown, whatever the file says.
 */

const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** The reader's own day, "AAAA-MM-DD". */
export const todayIso = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayShort = (iso: string): string => `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]}`;
export const dayLong = (iso: string): string => `${dayShort(iso)} ${iso.slice(0, 4)}`;
const daysBetween = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000);

/** Still open on `today` (the deadline day itself included). */
export const stillOpen = (t: Tender, today: string): boolean => t.deadline >= today;

/** "hoje", "amanhã", "em 6 dias": how long is left, in the reader's words. */
export function timeLeft(t: Tender, today: string): string {
  const n = daysBetween(today, t.deadline);
  return n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`;
}

export const TENDER_NOTE = 'Aberto = o prazo para propostas do anúncio, ou do seu último anúncio de alteração, ainda não passou. Os anúncios não dizem se um concurso foi depois anulado ou ficou sem propostas: confirme sempre nas peças do procedimento.';

export type TenderOrder = 'prazo' | 'valor' | 'dias';
export const TENDER_ORDERS: { key: TenderOrder; label: string }[] = [{ key: 'prazo', label: 'Prazo mais próximo' }, { key: 'valor', label: 'Maior preço base' }, { key: 'dias', label: 'Menos dias para propostas' }];

/** T8: the days a tender gave for proposals; a file or notice without them sorts last (never as zero). */
const daysOf = (t: Tender): number => t.window ?? Number.MAX_SAFE_INTEGER;

/**
 * Nearest deadline first (then the biggest), the biggest base price first (tenders without one last), or the fewest days given for
 * proposals first (then the nearest deadline).
 */
export function sortTenders(rows: Tender[], order: TenderOrder): Tender[] {
  return [...rows].sort((a, b) => order === 'valor'
    ? (b.price ?? -1) - (a.price ?? -1) || a.deadline.localeCompare(b.deadline) || a.id.localeCompare(b.id)
    : order === 'dias'
      ? daysOf(a) - daysOf(b) || a.deadline.localeCompare(b.deadline) || a.id.localeCompare(b.id)
      : a.deadline.localeCompare(b.deadline) || (b.price ?? -1) - (a.price ?? -1) || a.id.localeCompare(b.id));
}

/** T8: "14 dias", "1 dia". */
export const daysWord = (n: number): string => `${n} ${n === 1 ? 'dia' : 'dias'}`;
