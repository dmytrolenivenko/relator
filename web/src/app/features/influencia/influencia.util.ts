import { HearingGroup, Money } from '../../core/models/influence.models';
import { MONTHS, nf, ptDate } from '../barometro/barometro.util';

export { nf, ptDate };

const AR_PAGES = 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/';
/** The official page of a hearing or an audience, by its id (the file's IDAudicao / IDAudiencia). */
export const hearingUrl = (kind: 'audicao' | 'audiencia', id: string): string =>
  `${AR_PAGES}${kind === 'audiencia' ? 'DetalheAudiencia' : 'DetalheAudicao'}.aspx?BID=${encodeURIComponent(id)}`;
/** The register's own page of one organisation. */
export const euUrl = (id: string): string =>
  `https://transparency-register.europa.eu/search-register-or-update/organisation-detail_en?id=${encodeURIComponent(id)}`;

const eur = (n: number): string => `${nf(n)} €`;
/** A declared amount as the register gives it: "533 549 €", "100 000 € a 199 999 €", "até 10 000 €". */
export function moneyText(m: Money | null | undefined): string | null {
  if (!m) return null;
  if (m.abs != null) return eur(m.abs);
  if (m.min != null && m.max != null) return `${eur(m.min)} a ${eur(m.max)}`;
  if (m.max != null) return `até ${eur(m.max)}`;
  if (m.min != null) return `${eur(m.min)} ou mais`;
  return null;
}

/** A declared amount in few characters, for a card: "533 mil €", "700–800 mil €", "0,9–1 M €", "1,2 M €". */
export function moneyShort(m: Money | null | undefined): string | null {
  if (!m) return null;
  const big = (n: number) => n >= 999_500;
  const num = (n: number, inM: boolean) => inM ? (Math.round(n / 100_000) / 10).toLocaleString('pt-PT') : nf(Math.round(n / 1000));
  const s = (n: number) => `${num(n, big(n))} ${big(n) ? 'M' : 'mil'}`;
  if (m.abs != null) return `${s(m.abs)} €`;
  if (m.min != null && m.max != null) { const inM = big(m.max); return `${num(m.min, inM)}–${num(m.max, inM)} ${inM ? 'M' : 'mil'} €`; }
  if (m.max != null) return `até ${s(m.max)} €`;
  if (m.min != null) return `${s(m.min)} € ou mais`;
  return null;
}

/** "AdC - Autoridade da Concorrência" → "Autoridade da Concorrência" (an acronym gives way to the name it stands for),
 *  "Dr. João Leão, membro…" → "Dr. João Leão", "Associação … (ANMP)" → "Associação …": a name as the file writes it, cut to the
 *  part a reader recognises, for a card row. The full name is in the list it opens. */
export function shortName(who: string): string {
  const parts = who.split(/ [-–] /);
  const base = parts.length > 1 && /^[\p{L}.&]{2,8}$/u.test(parts[0]) ? parts[1] : parts[0];
  return base.split(', ')[0].replace(/\s*\([^)]*\)\s*$/, '').trim() || who;
}

/** "2026-11-30" → "30 de novembro de 2026" (a sentence) and → "30 nov 2026" (a list row). */
export const longDate = (iso: string): string => `${+iso.slice(8, 10)} de ${MONTHS[+iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}`;
export const shortDate = (iso: string): string => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1].slice(0, 3)} ${iso.slice(0, 4)}`;

/** "Rui; Ana" style list of the file's entities, for search: folded once per row. */
export const joined = (xs: string[]): string => xs.join(' · ');

/** The viewer's own date (AAAA-MM-DD): the only place the browser's clock is read on these pages. */
export const todayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Options for a filter select: each distinct value with how many rows carry it, A to Z. */
export function counted(values: (string | null | undefined)[]): { value: string; count: number }[] {
  const n = new Map<string, number>();
  for (const v of values) if (v) n.set(v, (n.get(v) ?? 0) + 1);
  return [...n].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value, 'pt'));
}

/** Rows shown per page before "Mostrar mais". */
export const PAGE = 40;

/** The four groups of who spoke (GROUP_RULE), in the order of the tiles and the chart, with their few-word labels. */
export const GROUPS: { key: HearingGroup; label: string; cls: string }[] = [
  { key: 'outros', label: 'Organizações e pessoas', cls: 'ok' },
  { key: 'governo', label: 'Governo', cls: 'no' },
  { key: 'peticao', label: 'Peticionários', cls: 'wait' },
  { key: 'externo', label: 'Parlamentos e embaixadas', cls: 'ext' }
];

/** "2026-10" → "out 26" (a chart column), and → "outubro de 2026" (a filter option). */
export const monthShort = (m: string): string => `${MONTHS[+m.slice(5, 7) - 1].slice(0, 3)} ${m.slice(2, 4)}`;
export const monthLong = (m: string): string => `${MONTHS[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`;

/** Whole days from today (the viewer's) to an AAAA-MM-DD date. */
export { daysBetween } from './lobby-law';
