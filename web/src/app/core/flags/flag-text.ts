/**
 * Turns a flag-catalog.ts template and a flag's values into text (syntax in flag-catalog.ts).
 * No imports and plain TypeScript only: tools/lib/flags.mjs imports this file in Node as is.
 */

export interface FlagSegment {
  text: string;
  bold?: boolean;
  /** The line's official link (the page decides the address). */
  link?: boolean;
}

type Vars = Record<string, unknown>;

const empty = (v: unknown): boolean => v === null || v === undefined || v === '';
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Values the templates use that are not stored in the flag itself. */
export function flagVars(flag: Vars): Vars {
  if (flag['kind'] !== 'vote-changed') return flag;
  const resultChanged = flag['wasResult'] !== flag['nowResult'];
  const lineChanged = flag['wasLine'] !== flag['nowLine'];
  return { ...flag, resultChanged, lineChanged, bothChanged: resultChanged && lineChanged, onlyLine: !resultChanged };
}

/**
 * The template as segments (plain, bold, link), or null when a value outside [ ... ] is missing.
 * `site`: dates as DD-MM-YYYY; otherwise (issue, log) as the data has them.
 */
export function flagSegments(template: string, vars: Vars, site = true): FlagSegment[] | null {
  // 1 · optional parts, on the template (a value can never open or close one)
  const kept = template.replace(/\[(\?(\w+) )?([^\]]*)\]/g, (_all, cond: string | undefined, name: string | undefined, body: string) => {
    if (cond) return vars[name as string] === true ? body : '';
    return [...body.matchAll(/\{(\w+)\}/g)].some(m => empty(vars[m[1]])) ? '' : body;
  });
  // 2 · bold and link marks, on the template too
  const parts: FlagSegment[] = [];
  for (const m of kept.matchAll(/\*([^*]*)\*|<([^>]*)>|([^*<]+)/g)) {
    if (m[1] !== undefined) parts.push({ text: m[1], bold: true });
    else if (m[2] !== undefined) parts.push({ text: m[2], link: true });
    else parts.push({ text: m[3] });
  }
  // 3 · the values
  let hole = false;
  const fill = (text: string) => text.replace(/\{(\w+)(?:#([^|}]*)\|([^}]*)|\|([^}]*))?\}/g, (_all, name: string, one?: string, many?: string, fallback?: string) => {
    const v = vars[name];
    if (one !== undefined) return `${v} ${v === 1 ? one : many}`;
    if (empty(v)) {
      if (fallback === undefined) hole = true;
      return fallback ?? '';
    }
    return site && typeof v === 'string' && ISO_DAY.test(v) ? v.split('-').reverse().join('-') : String(v);
  });
  const out = parts.map(p => ({ ...p, text: fill(p.text) }));
  return hole ? null : site ? out : out.map(p => ({ text: p.text }));
}

/** The same, as plain text. */
export function flagText(template: string, vars: Vars, site = true): string | null {
  return flagSegments(template, vars, site)?.map(s => s.text).join('') ?? null;
}
