import { DestroyRef, Signal, inject, signal } from '@angular/core';
import { HearingGroup, Money } from '../../core/models/influence.models';
import { MONTHS, nf, ptDate } from '../barometro/barometro.util';
import { LIST_PAGE } from '../../core/site/list-page';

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

/** "2026-10-19" → "19 out" this year, "19 out 2025" before: the one muted line of a row on a phone. */
export const dayMonth = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const s = shortDate(iso);
  return iso.slice(0, 4) === todayIso().slice(0, 4) ? s.slice(0, -5) : s;
};

/** "Projeto de Lei 255/XVII …" cut to `max` characters at a word, never mid-word: a row's title on a phone. */
export const cutWords = (t: string, max: number): string => t.length <= max ? t : t.slice(0, max).replace(/[\s,;:.–—-]+\S*$/, '') + '…';

/**
 * The site's phone width (styles.css), live. Only for what CSS cannot do on its own: a shorter placeholder, a row that opens
 * on a tap, fewer tags before "+N". The PC look never reads it.
 */
export function phoneSignal(): Signal<boolean> {
  const mq = typeof matchMedia === 'function' ? matchMedia('(max-width: 560px)') : null;
  const s = signal(!!mq?.matches);
  if (mq) {
    const on = (e: MediaQueryListEvent) => s.set(e.matches);
    mq.addEventListener('change', on);
    inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', on));
  }
  return s.asReadonly();
}

/** A tap on a phone row opens it, unless it landed on a link or a button of its own. */
export const ownTap = (e: Event): boolean => !(e.target as HTMLElement).closest('a, button, vp-src, vp-info');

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

/** Rows shown per page before "Ver mais": the site's list size (5 on a phone, 10 on a PC). */
export const PAGE = LIST_PAGE;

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

/**
 * The EU Transparency Register's fixed vocabulary in its own Portuguese (the register's PT version and the EU policy areas as
 * europa.eu names them): categories, what an organisation represents, areas of interest. Only these fixed lists are translated;
 * what an organisation writes itself (its name, legal form, clients' subjects) stays word for word. An unknown term keeps the
 * register's English. The address keeps the English (?categoria=, ?interesse=), so links do not change.
 */
const EU_PT: Readonly<Record<string, string>> = {
  // Categories (Annex I of the 2021 Interinstitutional Agreement)
  'Professional consultancies': 'Consultoras profissionais',
  'Law firms': 'Escritórios de advogados',
  'Self-employed individuals': 'Trabalhadores por conta própria',
  'Companies & groups': 'Empresas e grupos',
  'Trade and business associations': 'Associações comerciais e empresariais',
  'Trade unions and professional associations': 'Sindicatos e associações profissionais',
  'Other in house lobbyists': 'Outros representantes internos',
  'Non-governmental organisations, platforms and networks and similar': 'Organizações não governamentais, plataformas, redes e similares',
  'Think tanks and research institutions': 'Grupos de reflexão e instituições de investigação',
  'Academic institutions': 'Instituições académicas',
  'Organisations representing churches and religious communities': 'Organizações representativas de igrejas e comunidades religiosas',
  'Associations and networks of public authorities': 'Associações e redes de autoridades públicas',
  'Other organisations, public or mixed entities': 'Outras organizações, entidades públicas ou mistas',
  // What it represents
  'Does not represent commercial interests': 'Não representa interesses comerciais',
  'Promotes their own interests or the collective interests of their members': 'Promove os seus interesses ou os interesses coletivos dos seus membros',
  'Advances interests of their clients': 'Promove os interesses dos seus clientes',
  // Areas of interest (EU policy areas)
  'Agriculture and rural development': 'Agricultura e desenvolvimento rural',
  'Audiovisual and media': 'Audiovisual e meios de comunicação',
  'Banking and financial services': 'Banca e serviços financeiros',
  'Borders and security': 'Fronteiras e segurança',
  'Budget': 'Orçamento',
  'Business and industry': 'Empresas e indústria',
  'Climate action': 'Ação climática',
  'Communication': 'Comunicação',
  'Competition': 'Concorrência',
  'Consumers': 'Consumidores',
  'Culture': 'Cultura',
  'Culture and media': 'Cultura e meios de comunicação',
  'Customs': 'Alfândegas',
  'Development': 'Desenvolvimento',
  'Digital economy and society': 'Economia e sociedade digitais',
  'Economy, finance and the euro': 'Economia, finanças e o euro',
  'Education and training': 'Educação e formação',
  'Employment and social affairs': 'Emprego e assuntos sociais',
  'Energy': 'Energia',
  'Enlargement': 'Alargamento',
  'Environment': 'Ambiente',
  'European neighbourhood policy': 'Política europeia de vizinhança',
  'External relations': 'Relações externas',
  'Food safety': 'Segurança alimentar',
  'Foreign affairs and security policy': 'Negócios estrangeiros e política de segurança',
  'Fraud prevention': 'Luta contra a fraude',
  'Home affairs': 'Assuntos internos',
  'Humanitarian aid and civil protection': 'Ajuda humanitária e proteção civil',
  'Institutional affairs': 'Assuntos institucionais',
  'International co-operation and development': 'Cooperação internacional e desenvolvimento',
  'Justice and fundamental rights': 'Justiça e direitos fundamentais',
  'Maritime affairs and fisheries': 'Assuntos marítimos e pescas',
  'Migration and asylum': 'Migração e asilo',
  'Public health': 'Saúde pública',
  'Regional policy': 'Política regional',
  'Research and innovation': 'Investigação e inovação',
  'Single market': 'Mercado único',
  'Sport': 'Desporto',
  'Statistics': 'Estatísticas',
  'Taxation': 'Fiscalidade',
  'Trade': 'Comércio',
  'Trans-European Networks': 'Redes transeuropeias',
  'Transport': 'Transportes',
  'Youth': 'Juventude'
};
/** A fixed term of the EU register in Portuguese; a term not in the list stays as the register writes it. */
export const euPt = (term: string): string => EU_PT[term] ?? term;
