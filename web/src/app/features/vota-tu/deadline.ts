/**
 * A law whose own title sets a period that is already over («até dezembro de 2025», «entre 18 de maio e 15 de novembro de 2026»)
 * asks the reader about something that can no longer happen (round 15 playtest). Pure: no DOM, no clock of its own.
 * Only an END the title sets counts: «até …» and the second date of «entre … e …». A date that only names another act
 * («Decreto-Lei n.º 97/2026, de 30 de maio de 2026»), an event («tempestades de janeiro de 2026») or a plain year («para 2026») never does.
 */
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const M = MONTHS.join('|');
// «até [31 de] [dezembro de] 2026» and «entre [os dias] 18 de maio e 15 de novembro de 2026».
const UNTIL = new RegExp(`\\baté\\s+(?:ao\\s+)?(?:(?:dia\\s+)?(\\d{1,2})\\s+de\\s+)?(?:(${M})\\s+de\\s+)?(20\\d\\d)\\b`, 'gi');
const BETWEEN = new RegExp(`\\bentre\\b[^()]{0,60}?\\be\\s+(?:(\\d{1,2})\\s+de\\s+)?(?:(${M})\\s+de\\s+)?(20\\d\\d)\\b`, 'gi');

/** The last day of the period a title sets, as YYYY-MM-DD, or null when it sets none. */
export function deadlineOf(title: string): string | null {
  const ends: string[] = [];
  for (const re of [UNTIL, BETWEEN]) {
    for (const m of title.matchAll(re)) {
      const y = +m[3], mo = m[2] ? MONTHS.indexOf(m[2].toLowerCase()) + 1 : 12;
      const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(), d = m[1] ? Math.min(+m[1], last) : last;
      ends.push(`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
  }
  return ends.length ? ends.sort().at(-1)! : null;
}

/** True when the title's own period ended before `today` (YYYY-MM-DD). */
export const pastDeadline = (title: string, today: string): boolean => { const d = deadlineOf(title); return d !== null && d < today; };
