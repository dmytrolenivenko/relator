/**
 * Themes: one calm colour family per field of public life, so the same subject reads the same in Finanças, Influência and Parlamento
 * (Saúde's budget and the Comissão de Saúde share a rose). The rule and every value: docs/design.md §4.
 * Colour for *who / what about* only: never a result (spent, approved, who spoke), which keeps the site's meaning colours.
 * Never in the same chart as party colours. Each shade is at least 3:1 on white.
 */
export type ThemeKey = 'social' | 'educacao' | 'economia' | 'seguranca' | 'ambiente' | 'estado';

export interface Theme { key: ThemeKey; label: string; /** One word, for a chart's key on a card. */ short: string; color: string }

/** In the order of the legend. `color` is the theme's base shade (its first area's, and its committees'). */
export const THEMES: readonly Theme[] = [
  { key: 'social', label: 'Saúde e social', short: 'Social', color: '#9E4C5C' },
  { key: 'educacao', label: 'Educação e cultura', short: 'Educação', color: '#2F6E8F' },
  { key: 'economia', label: 'Economia e infraestruturas', short: 'Economia', color: '#9C7629' },
  { key: 'seguranca', label: 'Segurança e justiça', short: 'Segurança', color: '#3D4A61' },
  { key: 'ambiente', label: 'Ambiente', short: 'Ambiente', color: '#616200' },
  { key: 'estado', label: 'Estado e finanças', short: 'Estado', color: '#AB836E' }
];

/** The ten budget areas (COFOG codes in budget.json): their theme and their own shade, so two areas of a theme stay apart. */
export const AREA_THEME: Readonly<Record<string, { theme: ThemeKey; color: string }>> = {
  '07': { theme: 'social', color: '#9E4C5C' },
  '10': { theme: 'social', color: '#BF8590' },
  '09': { theme: 'educacao', color: '#2F6E8F' },
  '08': { theme: 'educacao', color: '#739AAF' },
  '04': { theme: 'economia', color: '#9C7629' },
  '06': { theme: 'economia', color: '#AA915A' },
  '02': { theme: 'seguranca', color: '#3D4A61' },
  '03': { theme: 'seguranca', color: '#6A7AAE' },
  '05': { theme: 'ambiente', color: '#616200' },
  '01': { theme: 'estado', color: '#AB836E' }
};

/**
 * The Government's ministries behind each budget area (the names of tutelas.json): a fixed list, kept by hand, as the budget
 * files say nothing about ministries. A ministry not listed (Presidência, Agricultura, joint ministries) has no area and is grey.
 */
export const AREA_MINISTRIES: Readonly<Record<string, readonly string[]>> = {
  '01': ['Ministério das Finanças'], '02': ['Ministério da Defesa Nacional'], '03': ['Ministério da Administração Interna', 'Ministério da Justiça'],
  '04': ['Ministério da Economia e da Coesão Territorial'], '05': ['Ministério do Ambiente e Energia'], '07': ['Ministério da Saúde'],
  '08': ['Ministério da Cultura, Juventude e Desporto'], '09': ['Ministério da Educação, Ciência e Inovação'], '10': ['Ministério do Trabalho, Solidariedade e Segurança Social']
};

/**
 * Parliament committees (codes in influencia.json): the theme of the COFOG area whose official definition covers the committee's
 * subject (Negócios Estrangeiros and Assuntos Europeus: COFOG 01 "assuntos externos"; Assuntos Constitucionais, Direitos,
 * Liberdades e Garantias: COFOG 03, which holds the courts, hence "Segurança e justiça"; Agricultura e Pescas: Economia; the user's
 * calls of 29-10-2026). A committee not listed (mixed subjects, inquiries, eventual committees) has no theme and is grey.
 */
export const COMMITTEE_THEME: Readonly<Record<string, ThemeKey>> = {
  CS: 'social', CTSSI: 'social',
  CEC: 'educacao', CCCJD: 'educacao',
  CECT: 'economia', CIMH: 'economia', CAPes: 'economia',
  CDN: 'seguranca', CACDLG: 'seguranca',
  CAEne: 'ambiente',
  COFAP: 'estado', CNECP: 'estado', CAE: 'estado', CREPL: 'estado', CTED: 'estado'
};

/**
 * The same committees by their official name, for the files that give a name and no code (summary.json, votes.json, the opinions and
 * consultations of influencia.json). Compared without case, accents or spaces at the ends; a renamed committee is grey until added here.
 */
export const COMMITTEE_NAMES: Readonly<Record<string, string>> = {
  CS: 'Comissão de Saúde', CTSSI: 'Comissão de Trabalho, Segurança Social e Inclusão',
  CEC: 'Comissão de Educação e Ciência', CCCJD: 'Comissão de Cultura, Comunicação, Juventude e Desporto',
  CECT: 'Comissão de Economia e Coesão Territorial', CIMH: 'Comissão de Infraestruturas, Mobilidade e Habitação', CAPes: 'Comissão de Agricultura e Pescas',
  CDN: 'Comissão de Defesa Nacional', CACDLG: 'Comissão de Assuntos Constitucionais, Direitos, Liberdades e Garantias',
  CAEne: 'Comissão de Ambiente e Energia',
  COFAP: 'Comissão de Orçamento, Finanças e Administração Pública', CNECP: 'Comissão de Negócios Estrangeiros e Comunidades Portuguesas',
  CAE: 'Comissão de Assuntos Europeus', CREPL: 'Comissão da Reforma do Estado e Poder Local',
  CTED: 'Comissão de Transparência e Estatuto dos Deputados'
};
const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const CODE_BY_NAME = new Map(Object.entries(COMMITTEE_NAMES).map(([code, name]) => [fold(name), code]));

/**
 * No theme: a light residual grey, as the flow's "Todos os outros" (FLOW_REST). Lighter than Estado e finanças' slate on purpose,
 * so the two never read alike; always labelled "Sem tema", so it is the one colour allowed under 3:1 (docs/design.md §6).
 */
export const THEME_GREY = '#C2C8C4';

/** Shown wherever these colours appear (as PARTY_COLOR_RULE). */
export const THEME_RULE = 'Cores por tema, escolhidas pelo Relator.pt: cada área do Orçamento, cada comissão e cada ministério tem a cor do seu tema (Saúde e social, Educação e cultura, Economia e infraestruturas, Segurança e justiça, Ambiente, Estado e finanças). Uma comissão tem o tema da área da classificação oficial da despesa (COFOG) que cobre o seu assunto; um ministério, o da área do Orçamento que tutela. As comissões de inquérito, as de vários assuntos e os ministérios sem área ficam a cinzento. As cores não vêm dos ficheiros oficiais.';

export const themeOf = (k: ThemeKey): Theme => THEMES.find(t => t.key === k)!;
export const areaColor = (code: string): string => AREA_THEME[code]?.color ?? THEME_GREY;
export const areaTheme = (code: string): Theme | null => AREA_THEME[code] ? themeOf(AREA_THEME[code].theme) : null;
export const committeeTheme = (code: string | null | undefined): Theme | null => code && COMMITTEE_THEME[code] ? themeOf(COMMITTEE_THEME[code]) : null;
export const committeeColor = (code: string | null | undefined): string => committeeTheme(code)?.color ?? THEME_GREY;
/** A committee's code from its official name (null when unknown). */
export const committeeCode = (name: string | null | undefined): string | null => name ? CODE_BY_NAME.get(fold(name)) ?? null : null;
export const committeeThemeByName = (name: string | null | undefined): Theme | null => committeeTheme(committeeCode(name));
export const committeeColorByName = (name: string | null | undefined): string => committeeThemeByName(name)?.color ?? THEME_GREY;

const AREA_BY_MINISTRY = new Map(Object.entries(AREA_MINISTRIES).flatMap(([code, names]) => names.map(n => [n, code] as const)));
/** A ministry's budget area (null for one with no area). */
export const ministryArea = (name: string): string | null => AREA_BY_MINISTRY.get(name) ?? null;
/** A ministry's colour: its area's shade, as in Orçamento; grey with no area. */
export const ministryColor = (name: string): string => { const a = ministryArea(name); return a ? areaColor(a) : THEME_GREY; };

/**
 * The theme label of a list row (`.theme-chip` in styles.css; docs/design.md §4.4): the theme of the competent committee, named.
 * Without a committee it says why: "Ainda sem comissão" while the initiative is still on its way (Parliament assigns one a few days
 * after it comes in), "Sem comissão" once it has ended without one (rejected, withdrawn, lapsed).
 */
export function themeChip(committeeName: string | null | undefined, ended: boolean, code: string | null = committeeCode(committeeName)): { label: string; color: string; none: boolean; committee: string | null; icon: string | null } {
  const t = committeeTheme(code), committee = committeeName ? committeeName.trim().replace(/^Comissão d[aeo]s? /, '') : null;
  return t ? { label: t.label, color: t.color, none: false, committee, icon: subIcon(subOfCommittee(code)) }
    : { label: committeeName ? 'Sem tema' : ended ? 'Sem comissão' : 'Ainda sem comissão', color: THEME_GREY, none: true, committee, icon: null };
}

/** A chart's key: each theme present once, in the legend's order, then "Sem tema" if any mark has none. */
export function themeKey(themes: readonly (Theme | null)[]): { label: string; color: string }[] {
  const seen = new Set(themes.map(t => t?.key ?? null));
  return [...THEMES.filter(t => seen.has(t.key)).map(t => ({ label: t.short, color: t.color })), ...(seen.has(null) ? [{ label: 'Sem tema', color: THEME_GREY }] : [])];
}

/**
 * Sub-themes (docs/design.md §4.4): one committee each (two when they share a subject), with the budget area that covers it if it
 * has one of its own. A sub-theme takes its area's shade; one with no area takes the theme's base shade and is always named.
 */
export interface SubTheme { key: string; theme: ThemeKey; label: string; committees: readonly string[]; area: string | null }
export const THEME_SUBS: readonly SubTheme[] = [
  { key: 'saude', theme: 'social', label: 'Saúde', committees: ['CS'], area: '07' },
  { key: 'trabalho', theme: 'social', label: 'Trabalho e proteção social', committees: ['CTSSI'], area: '10' },
  { key: 'educacao', theme: 'educacao', label: 'Educação e ciência', committees: ['CEC'], area: '09' },
  { key: 'cultura', theme: 'educacao', label: 'Cultura, comunicação e desporto', committees: ['CCCJD'], area: '08' },
  { key: 'economia', theme: 'economia', label: 'Economia', committees: ['CECT'], area: '04' },
  { key: 'habitacao', theme: 'economia', label: 'Infraestruturas e habitação', committees: ['CIMH'], area: '06' },
  { key: 'agricultura', theme: 'economia', label: 'Agricultura e pescas', committees: ['CAPes'], area: null },
  { key: 'defesa', theme: 'seguranca', label: 'Defesa', committees: ['CDN'], area: '02' },
  { key: 'justica', theme: 'seguranca', label: 'Justiça, direitos e segurança', committees: ['CACDLG'], area: '03' },
  { key: 'ambiente', theme: 'ambiente', label: 'Ambiente e energia', committees: ['CAEne'], area: '05' },
  { key: 'financas', theme: 'estado', label: 'Finanças e administração pública', committees: ['COFAP'], area: '01' },
  { key: 'externos', theme: 'estado', label: 'Assuntos externos e europeus', committees: ['CNECP', 'CAE'], area: null },
  { key: 'reforma', theme: 'estado', label: 'Reforma do Estado e poder local', committees: ['CREPL', 'CTED'], area: null } // CTED: lobbying, MPs' pay and subsidies (user, 2026-12-04; was «Sem tema»)
];
export const subsOf = (k: ThemeKey): SubTheme[] => THEME_SUBS.filter(s => s.theme === k);
/** A sub-theme's symbol (core/ui/icon.component.ts, `t-<key>`): inside its square, it says which sub-theme where two share a shade. */
export const subIcon = (s: SubTheme | undefined | null): string | null => s ? `t-${s.key}` : null;
export const subColor = (s: SubTheme): string => s.area ? areaColor(s.area) : themeOf(s.theme).color;

/**
 * The theme filter every screen reads (docs/design.md §6.6): `?tema=<theme key>&sub=<sub-theme key>`. Nothing chosen = everything.
 * Old addresses still work: a committee code (`?comissao=CS`) or a committee name is read as the sub-theme that holds it.
 */
export interface ThemeFilter { theme: ThemeKey | null; sub: string | null }
export const NO_THEME_FILTER: ThemeFilter = { theme: null, sub: null };
const isThemeKey = (k: string | null | undefined): k is ThemeKey => !!k && THEMES.some(t => t.key === k);

export function readThemeFilter(tema: string | null | undefined, sub?: string | null, committee?: string | null): ThemeFilter {
  if (isThemeKey(tema)) {
    const s = sub ? THEME_SUBS.find(x => x.key === sub && x.theme === tema) : undefined;
    return { theme: tema, sub: s?.key ?? null };
  }
  const code = committee ?? (tema && COMMITTEE_THEME[tema] ? tema : committeeCode(tema));
  const s = code ? THEME_SUBS.find(x => x.committees.includes(code)) : undefined;
  return s ? { theme: s.theme, sub: s.key } : NO_THEME_FILTER;
}
export const themeFilterOn = (f: ThemeFilter): boolean => f.theme !== null;
/** The address of a filter, to merge into a screen's own query params (null removes the key). */
export const themeFilterParams = (f: ThemeFilter): { tema: string | null; sub: string | null } => ({ tema: f.theme, sub: f.theme ? f.sub : null });

/** The committee codes a filter keeps; null = every committee (no filter). */
export function filterCommittees(f: ThemeFilter): ReadonlySet<string> | null {
  if (!f.theme) return null;
  return new Set(THEME_SUBS.filter(s => s.theme === f.theme && (!f.sub || s.key === f.sub)).flatMap(s => s.committees));
}
export function matchesCommittee(code: string | null | undefined, f: ThemeFilter): boolean {
  const set = filterCommittees(f);
  return !set || (!!code && set.has(code));
}
export const matchesCommitteeName = (name: string | null | undefined, f: ThemeFilter): boolean => matchesCommittee(committeeCode(name), f);

/** The budget areas a filter keeps (COFOG codes); null = all. A sub-theme with no area of its own keeps none. */
export function filterAreas(f: ThemeFilter): ReadonlySet<string> | null {
  if (!f.theme) return null;
  return new Set(THEME_SUBS.filter(s => s.theme === f.theme && (!f.sub || s.key === f.sub)).map(s => s.area).filter((a): a is string => !!a));
}
export const matchesArea = (code: string, f: ThemeFilter): boolean => { const set = filterAreas(f); return !set || set.has(code); };
/** A ministry passes when the area it runs passes (AREA_MINISTRIES); a ministry with no area never passes a filter. */
export const matchesMinistry = (name: string | null | undefined, f: ThemeFilter): boolean => {
  if (!f.theme) return true;
  const a = name ? ministryArea(name) : null;
  return !!a && matchesArea(a, f);
};

/** What a filter is called and coloured (the chip over a filtered list, the button of the control). */
export function themeFilterLabel(f: ThemeFilter): { label: string; color: string; icon: string | null } | null {
  if (!f.theme) return null;
  const s = f.sub ? THEME_SUBS.find(x => x.key === f.sub) : undefined;
  return s ? { label: s.label, color: subColor(s), icon: subIcon(s) } : { label: themeOf(f.theme).label, color: themeOf(f.theme).color, icon: null };
}
/** Shown where a screen cannot be filtered by theme: nothing is guessed. */
export const THEME_FILTER_OFF = 'Os ficheiros oficiais não dizem o assunto.';
/** The sub-theme that holds a committee (by code); undefined for a committee with no theme. */
/** The theme page a committee's chip opens: its sub-theme, inside its theme (null for a committee with no theme). */
export const themeDoor = (code: string | null | undefined): { link: string[]; query: { sub: string } } | null => {
  const s = subOfCommittee(code);
  return s ? { link: ['/tema', s.theme], query: { sub: s.key } } : null;
};
export const subOfCommittee = (code: string | null | undefined): SubTheme | undefined => code ? THEME_SUBS.find(s => s.committees.includes(code)) : undefined;
