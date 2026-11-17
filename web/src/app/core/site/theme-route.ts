import { ActivatedRoute, Router } from '@angular/router';
import { NO_THEME_FILTER, ThemeFilter, readThemeFilter, themeFilterParams } from './themes';

/**
 * Where a screen's theme filter comes from (docs/design.md §6.6). Inside a theme page the address is /tema/:key/<screen> and the
 * theme is fixed by the path (only `sub` may change); anywhere else it is ?tema=<key>&sub=<key>, and old committee addresses
 * (?tema=<committee>, ?comissao=<code>) are read as their sub-theme.
 */
export interface RouteTheme { filter: ThemeFilter; fixed: boolean }

export function themeFromRoute(route: ActivatedRoute, committeeParam: string | null = null): RouteTheme {
  const key = route.snapshot.paramMap.get('key'), q = route.snapshot.queryParamMap;
  if (key) { const f = readThemeFilter(key, q.get('sub')); return { filter: f.theme ? f : NO_THEME_FILTER, fixed: !!f.theme }; }
  return { filter: readThemeFilter(q.get('tema'), q.get('sub'), committeeParam ? q.get(committeeParam) : null), fixed: false };
}

/** The query params a screen writes for its filter: inside a theme page the path holds the theme, so only `sub` is written. */
export function themeQuery(f: ThemeFilter, fixed: boolean): { tema: string | null; sub: string | null } {
  const p = themeFilterParams(f);
  return fixed ? { tema: null, sub: p.sub } : p;
}

/** The screens a theme page opens, by their key in core/site/sections.ts: /tema/:key/<screen> ↔ /<screen>. */
export const THEME_SCREENS = ['votacoes', 'iniciativas', 'leis', 'em-discussao', 'audicoes', 'orcamento', 'contratos', 'entidades', 'mercado'] as const;

/**
 * The ✕ on "Só Saúde e social": leave the theme, keep the screen and every other filter. Inside a theme page that means the
 * same screen outside it (/tema/social/votacoes?mes=… → /votacoes?mes=…).
 */
export function leaveTheme(router: Router, route: ActivatedRoute, screen: string): void {
  const q = { ...route.snapshot.queryParams };
  delete q['tema']; delete q['sub']; delete q['comissao'];
  void router.navigate(route.snapshot.paramMap.get('key') ? ['/' + screen] : [], { queryParams: q, ...(route.snapshot.paramMap.get('key') ? {} : { replaceUrl: true }) });
}
