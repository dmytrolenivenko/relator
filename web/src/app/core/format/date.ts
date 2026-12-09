/**
 * The site's one way to write a date (docs/design.md §7.0 «Dates», §11). Pure functions, no Angular.
 * Input is an ISO day ("2026-12-03") or an ISO date-time; output follows D7:
 *   - a date that stands alone (a row, a fact, a flag, «Verificado»): `dateNum` → "03-12-2026";
 *   - a chart tick or a phone row's muted line: `dateShort` → "3 dez";
 *   - inside a sentence: `dateLong` → "3 de dezembro de 2026".
 */

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const DAY = /^(\d{4})-(\d{2})-(\d{2})/;

/** "2026-12-03" → "03-12-2026" (a date-time keeps its day); null or empty → "—". Anything else comes back as it was. */
export const dateNum = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const p = DAY.exec(iso);
  return p ? `${p[3]}-${p[2]}-${p[1]}` : iso;
};

/** "2026-12-03" → "3 dez"; `year: 'auto'` (default) adds the year when it is not this one ("3 dez 2025"), `'always'` always, `'never'` never. */
export const dateShort = (iso: string | null | undefined, o: { year?: 'auto' | 'always' | 'never' } = {}): string => {
  const p = iso ? DAY.exec(iso) : null;
  if (!p) return iso ?? '';
  const y = +p[1], mode = o.year ?? 'auto';
  const withYear = mode === 'always' || (mode === 'auto' && y !== new Date().getFullYear());
  return `${+p[3]} ${MONTHS_SHORT[+p[2] - 1]}${withYear ? ` ${y}` : ''}`;
};

/** "2026-12-03" → "3 de dezembro de 2026" (`year: false` → "3 de dezembro"). */
export const dateLong = (iso: string | null | undefined, o: { year?: boolean } = {}): string => {
  const p = iso ? DAY.exec(iso) : null;
  if (!p) return iso ?? '';
  return `${+p[3]} de ${MONTHS[+p[2] - 1]}${o.year === false ? '' : ` de ${p[1]}`}`;
};

/** ("2026-12-01", "2026-12-03") → "01-12-2026 a 03-12-2026"; one day (or no end) → that day; no start → "—". */
export const dateRange = (from: string | null | undefined, to: string | null | undefined): string =>
  !from ? '—' : !to || to === from ? dateNum(from) : `${dateNum(from)} a ${dateNum(to)}`;

/** "2026-12-03T10:45:00Z" → "03-12-2026, 10:45" (the reader's own clock). */
export const dateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return dateNum(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** "2026-09" → "09-2026": a month that stands alone (a list title, a count line). */
export const dateMonth = (ym: string | null | undefined): string => {
  const p = ym ? /^(\d{4})-(\d{2})/.exec(ym) : null;
  return p ? `${p[2]}-${p[1]}` : (ym ?? '—');
};
