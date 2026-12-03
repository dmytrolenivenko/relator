import { NO_THEME_FILTER, ThemeFilter } from '../../core/site/themes';
import { PickOption } from '../pick.component';

/**
 * What a list screen says about its filters (docs/ToDo/plano-filtros.md §3). The page owns the state; `vp-filters` only draws it
 * and reports `{ key, value }` back. '' always means "not on" (the first option of a select or chip row is the "all" option, value '').
 */
export type FilterOption = { value: string; label: string; count?: number; disabled?: boolean; color?: string;
  /** A select shows consecutive options with the same group under one <optgroup>. */ group?: string };

export type FilterDef =
  | { kind: 'search'; key: string; placeholder: string; label: string; placeholderPhone?: string }
  /** options[0] is the "all" option, value ''. */
  | { kind: 'select'; key: string; label: string; options: FilterOption[]; primary?: boolean; group?: string; off?: boolean; offText?: string; default?: string }
  /** Not drawn as a control: a filter set elsewhere on the page (a bar clicked in a chart). Its value is its text; it shows as an active tag, and its × sends ''. */
  | { kind: 'tag'; key: string; label: string }
  /** A row of buttons; the first option is "all" (value ''). */
  | { kind: 'chips'; key: string; label: string; options: FilterOption[] }
  /** On = 'on'. */
  | { kind: 'toggle'; key: string; label: string; primary?: boolean; group?: string; off?: boolean; offText?: string }
  /**
   * The site's theme filter. The value is 'social' or 'social:saude' (themeToKey), or the key of one of `extras`, or ''.
   * `counts` are the per-key counts `vp-theme-pick` takes.
   */
  | { kind: 'theme'; key: string; label: string; counts?: ReadonlyMap<string, number> | null; extras?: PickOption[]; primary?: boolean; off?: boolean; offText?: string; group?: string };

export type FilterValues = Record<string, string>;

export type FilterOrder =
  /** One button that flips between two orders: value '' shows `off`, anything else shows `on`; a click emits '' or `onValue` (default '1'). */
  | { kind: 'toggle'; key: string; on: string; off: string; onValue?: string }
  /** «Ordenar por»; `default` is the option that is not a filter. */
  | { kind: 'select'; key: string; label: string; options: FilterOption[]; default?: string };

export type FilterChange = { key: string; value: string };

/** A ThemeFilter as the string `vp-filters` carries ('' = no theme). */
export const themeToKey = (f: ThemeFilter): string => f.theme ? f.theme + (f.sub ? ':' + f.sub : '') : '';
export function keyToTheme(k: string): ThemeFilter {
  if (!k) return NO_THEME_FILTER;
  const [theme, sub] = k.split(':');
  return { theme: theme as ThemeFilter['theme'], sub: sub ?? null };
}
