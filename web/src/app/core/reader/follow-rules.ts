/**
 * The pure rules of «Seguir» (no Angular, no DOM; tested by tools/test/follow-rules.test.mjs): what a saved list may hold, and which
 * lines of the day's events (web/public/data/events/<day>.json, written by tools/events.mjs) belong to what this browser follows.
 * The words of every line are the pipeline's (tools/lib/events.mjs: `t` on each item and party row); here they are only chosen and
 * put after a title. Plan: docs/ToDo/plano-seguir-email.md §1, §4.
 */
import { THEMES, ThemeKey, committeeThemeByName } from '../site/themes';

export type FollowKind = 'partido' | 'deputado' | 'iniciativa' | 'tema' | 'entidade';
export interface Follow {
  kind: FollowKind;
  /** partido: the group's code (PS) · deputado: the official id · iniciativa: its id · tema: the theme key · entidade: the NIF. */
  ref: string;
  /** The name shown in the list, kept from the page where Seguir was clicked. */
  name: string;
  /** When it was followed (ISO). */
  at?: string;
}

/** The most a list keeps (the server list will hold the same, plan §5). */
export const FOLLOW_MAX = 200;
/** The kinds in the order /seguir shows them. */
export const FOLLOW_KINDS: readonly FollowKind[] = ['partido', 'deputado', 'iniciativa', 'tema', 'entidade'];

const REF: Record<FollowKind, (r: string) => boolean> = {
  partido: r => /^[A-Z][A-Za-z-]{0,11}$/.test(r),
  deputado: r => /^\d{1,9}$/.test(r),
  iniciativa: r => /^\d{1,9}$/.test(r),
  tema: r => THEMES.some(t => t.key === r),
  entidade: r => /^\d{9}$/.test(r)
};

/**
 * A saved list as it is read back, whatever wrote it: the current shape ({ kind, ref, name, at }) or the first one, companies and
 * bodies only ({ nif, name }, 'relator.follow.v1'), which keeps working. Anything else, a doubled entry or past FOLLOW_MAX is dropped.
 */
export function readFollows(raw: unknown): Follow[] {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { follows?: unknown }).follows) ? (raw as { follows: unknown[] }).follows : [];
  const out: Follow[] = [], keys = new Set<string>();
  for (const x of list) {
    if (!x || typeof x !== 'object') continue;
    const o = x as Record<string, unknown>;
    const kind = (typeof o['kind'] === 'string' ? o['kind'] : 'nif' in o ? 'entidade' : '') as FollowKind;
    const ref = String(o['ref'] ?? o['nif'] ?? '');
    if (!Object.hasOwn(REF, kind) || !REF[kind](ref) || keys.has(`${kind}:${ref}`)) continue;
    keys.add(`${kind}:${ref}`);
    out.push({ kind, ref, name: typeof o['name'] === 'string' && o['name'] ? o['name'] : ref, ...(typeof o['at'] === 'string' ? { at: o['at'] } : {}) });
    if (out.length >= FOLLOW_MAX) break;
  }
  return out;
}

/* ---------- The events files (the shape tools/events.mjs writes) */

export interface EventVote { id: string; fase: string; date: string | null; result: string | null; pos: string | null; unanime: boolean }
export interface EventItem {
  /** nova · fim · fase · voto (tools/lib/events.mjs). */
  k: 'nova' | 'fim' | 'fase' | 'voto';
  ini: string; ref: string; title: string; url: string | null;
  groups: string[]; by: string;
  /** The competent committee's official name, or null. */
  com: string | null;
  /** New initiatives only: the ids of the deputies who signed it (older day files have none). */
  deps?: string[];
  stage: { label: string; i: number; n: number; end: string | null; date: string | null } | null;
  votes: EventVote[];
  /** The sentence after the title. */
  t: string;
}
export interface EventParty { n: number; votes: [string, string, string][]; t: string }
export interface EventDay {
  format: number; day: string; generatedAt: string; legislature: string; order: string[]; rule: string;
  basis: { today: { file: string; generatedAt: string | null; source: string | null; sha256: string | null; url: string | null }; before: { rev: string; generatedAt: string | null } };
  items: EventItem[]; parties: Record<string, EventParty>; deputies?: Record<string, string>; unreadable: unknown[];
}
export interface EventIndex { format: number; generatedAt: string; keepDays: number; days: { day: string; at: string; n: number }[] }

/** One line of what is new for one follow. */
export interface FollowLine {
  /** The day Relator saw it (YYYY-MM-DD). */
  day: string;
  /** Seen after the last visit to /seguir. */
  novo: boolean;
  text: string;
  /** The initiative the line is about (our page /iniciativa/:id), when it is one. */
  ini: string | null;
  /** Its official page, when there is one initiative. */
  url: string | null;
}

/** The fixed words after the title for a followed deputy on /seguir (the email puts the name first: worker/digest.mjs). */
export const DEP_SIGNED = 'assinou esta iniciativa nova';

/** A follow's key in the map linesFor returns. */
export const followKey = (f: { kind: FollowKind; ref: string }): string => `${f.kind}:${f.ref}`;

/** The theme of an item, through its competent committee (core/site/themes.ts). */
export const themeOfItem = (it: EventItem): ThemeKey | null => committeeThemeByName(it.com)?.key ?? null;

/**
 * Every line of these days for each follow (companies and bodies have none: their news are their contracts, /seguir reads them as
 * before). Newest day first. `seen` = the last visit (ISO); a day file generated after it is "novo"; '' = nothing is new.
 *   partido   its line of the day (one vote: «PS votou contra: <title>»; more: «PS em 4 votações: …»), and every new initiative it signed
 *   deputado  every new initiative the deputy signed («<title>: assinou esta iniciativa nova»)
 *   iniciativa every change of that initiative, without its title (the row is the law)
 *   tema       every new initiative and every vote of an initiative of its committees, with the title
 */
export function linesFor(days: readonly EventDay[], follows: readonly Follow[], seen: string): Map<string, FollowLine[]> {
  const out = new Map<string, FollowLine[]>();
  const want = (k: FollowKind) => new Set(follows.filter(f => f.kind === k).map(f => f.ref));
  const party = want('partido'), dep = want('deputado'), ini = want('iniciativa'), theme = want('tema');
  const push = (key: string, l: FollowLine) => { const a = out.get(key) ?? []; a.push(l); out.set(key, a); };
  for (const d of [...days].sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : 0)) {
    const novo = !!seen && d.generatedAt > seen;
    const line = (text: string, it: EventItem | null): FollowLine => ({ day: d.day, novo, text, ini: it?.ini ?? null, url: it?.url ?? null });
    const byIni = new Map(d.items.map(it => [it.ini, it]));
    for (const [p, row] of Object.entries(d.parties ?? {})) {
      if (!party.has(p)) continue;
      const one = row.n === 1 ? byIni.get(row.votes[0][0]) ?? null : null;
      push(`partido:${p}`, line(one ? `${row.t}: ${one.title}` : row.t, one));
    }
    for (const it of d.items) {
      if (ini.has(it.ini)) push(`iniciativa:${it.ini}`, line(it.t, it));
      if (it.k === 'nova') for (const g of it.groups) if (party.has(g)) push(`partido:${g}`, line(`${it.title}: ${it.t}`, it));
      if (it.k === 'nova') for (const id of it.deps ?? []) if (dep.has(id)) push(`deputado:${id}`, line(`${it.title}: ${DEP_SIGNED}`, it));
      const th = themeOfItem(it);
      if (th && theme.has(th) && (it.k === 'nova' || it.votes.length)) push(`tema:${th}`, line(`${it.title}: ${it.t}`, it));
    }
  }
  return out;
}

/** The days a page needs: the index's days of the last `within` days, newest first, at most `max`. */
export function daysToLoad(index: EventIndex | null, today: string, within = 30, max = 30): string[] {
  if (!index) return [];
  const cut = new Date(Date.parse(today + 'T00:00:00Z') - (within - 1) * 864e5).toISOString().slice(0, 10);
  return index.days.map(d => d.day).filter(d => d >= cut).sort().reverse().slice(0, max);
}
