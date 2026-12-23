import { BudgetFile, moneyYears } from '../../core/models/budget.models';
import { TutelasFile } from '../../core/models/derived.models';
import { Hearing, HearingGroup, InfluenceFile } from '../../core/models/influence.models';
import { Vote, VotesFile } from '../../core/models/vote.models';
import { AREA_MINISTRIES, ThemeFilter, areaColor, committeeCode, filterAreas, filterCommittees } from '../../core/site/themes';
import { AREA_SHORT } from '../financas/fin-format';
import { dateNum } from '../../core/format';

/**
 * What a theme page and the Temas landing show for one theme or one sub-theme (docs/design.md §6.5 "A theme page", §6.6), counted
 * in the browser from the files the screens already load: votes.json, influencia.json, budget.json and derived/tutelas.json. The join
 * is the one rule of core/site/themes.ts: a vote, an opinion or a hearing through its competent committee, the budget through the
 * theme's COFOG areas, the contracts through the ministries of those areas (AREA_MINISTRIES). Nothing is guessed: a sub-theme with
 * no area of its own has no budget and no ministry (empty lists), and the page says so.
 */
export interface ThemeSlice {
  counts: { votes: number; approved: number; laws: number; moving: number; hearings: number; opinions: number; consultations: number; open: number };
  /** The last twelve months of first-reading votes: approved and rejected (Votações' own split). */
  months: { m: string; a: number; r: number }[];
  /** Laws approved in the final overall vote, newest first. */
  laws: Vote[];
  /** Initiatives approved on first reading and still on their way, newest step first, and how many sit at each stage. */
  moving: Vote[];
  stages: [label: string, n: number][];
  /** Groups with seats today and how many of the theme's votes they proposed (authors.names), most first. */
  authors: { party: string; n: number }[];
  hearings: Hearing[];
  groups: Partial<Record<HearingGroup, number>>;
  /** Consultations open today (from ≤ today ≤ to), closing soonest first. */
  open: { ini: string; to: string; title: string }[];
  /** The newest budget: each area of the slice, approved and spent so far (millions of euros). */
  areas: { code: string; name: string; color: string; plan: number; spent: number | null }[];
  budgetYear: number | null;
  spentUntil: number | null;
  /** The Government's ministries of those areas (Portugal, not the regions) in the year of tutelas.json. */
  ministries: { name: string; color: string; euros: number; contracts: number }[];
  contractsYear: number | null;
  /** The three biggest suppliers, buyers and markets of those ministries together. */
  suppliers: { name: string; euros: number }[];
  bodies: { name: string; euros: number }[];
  divisions: { name: string; euros: number }[];
}

export interface ThemeFiles { votes?: VotesFile; inf?: InfluenceFile; budget?: BudgetFile; tutelas?: TutelasFile | null }

const clean = (s: string | null | undefined): string => (s ?? '').trim().replace(/\s+/g, ' ');

/** Every number and list of a theme page for one filter. Parts whose file has not arrived yet are empty, never guessed. */
export function themeSlice(files: ThemeFiles, f: ThemeFilter, today: string): ThemeSlice {
  const committees = filterCommittees(f) ?? new Set<string>();
  const isIn = (c: string | null | undefined) => !!c && committees.has(c);
  const { votes: vf, inf, budget, tutelas } = files;

  // Parlamento: the votes of the slice's committees (a vote recorded twice counts once).
  const v = (vf?.votes ?? []).filter(x => !x.duplicateOf && isIn(committeeCode(x.theme.name)));
  const laws = v.filter(x => x.kind === 'lei' && x.finalResult?.value === 'Aprovado')
    .sort((a, b) => (b.dates.finalGlobal ?? '').localeCompare(a.dates.finalGlobal ?? ''));
  const byMonth = new Map<string, { a: number; r: number }>();
  for (const x of v) {
    const m = (x.dates.generalidade ?? '').slice(0, 7);
    if (!m) continue;
    const c = byMonth.get(m) ?? { a: 0, r: 0 };
    if (x.result.value === 'Aprovado') c.a++; else c.r++;
    byMonth.set(m, c);
  }
  const moving = v.filter(x => x.stage && !x.stage.end && x.result.value === 'Aprovado' && !x.finalResult?.value)
    .sort((a, b) => (b.stage!.date ?? '').localeCompare(a.stage!.date ?? ''));
  const stages = new Map<string, number>();
  for (const x of moving) stages.set(x.stage!.label, (stages.get(x.stage!.label) ?? 0) + 1);
  const seated = new Set(inf?.parties ?? vf?.parties ?? []), auth = new Map<string, number>();
  for (const x of v) for (const n of x.authors.names) if (seated.has(n)) auth.set(n, (auth.get(n) ?? 0) + 1);

  // Influência: hearings by their committee code, opinions and consultations by their committee's name.
  const hearings = inf ? [...inf.audicoes, ...inf.audiencias].filter(h => isIn(h.c)) : [];
  const groups: Partial<Record<HearingGroup, number>> = {};
  for (const h of hearings) groups[h.g] = (groups[h.g] ?? 0) + 1;
  const opinions = inf ? inf.opinions.filter(o => isIn(committeeCode(o.committee))) : [];
  const consultations = inf ? inf.consultations.filter(c => isIn(committeeCode(c.committee))) : [];
  const open = consultations.filter(c => c.from && c.to && c.from <= today && today <= c.to && inf!.initiatives[c.ini])
    .sort((a, b) => a.to!.localeCompare(b.to!))
    .map(c => ({ ini: c.ini, to: c.to!, title: clean(inf!.initiatives[c.ini].title) }));

  // Finanças: the newest budget's areas, then the ministries that run them.
  const codes = [...(filterAreas(f) ?? [])];
  const y = moneyYears(budget?.years).at(-1) ?? null;
  const areas = y ? codes.map(code => ({ code, name: AREA_SHORT[code] ?? code, color: areaColor(code), plan: y.plan.byArea[code] ?? 0, spent: y.spent?.byArea[code] ?? null })) : [];
  const ministries: ThemeSlice['ministries'] = [], picked: TutelasFile['ministries'] = [];
  if (tutelas) for (const code of codes) for (const name of AREA_MINISTRIES[code] ?? []) {
    const m = tutelas.ministries.find(z => z.region === 'republica' && z.name === name);
    if (!m) continue;
    const yr = m.years.find(z => z.year === tutelas.year);
    picked.push(m);
    ministries.push({ name, color: areaColor(code), euros: yr?.euros ?? 0, contracts: yr?.contracts ?? 0 });
  }
  const merge = <T extends { name: string; euros?: number }>(rows: T[], id: (x: T) => string) => {
    const by = new Map<string, { name: string; euros: number }>();
    for (const x of rows) { const k = id(x), o = by.get(k) ?? { name: x.name, euros: 0 }; o.euros += x.euros ?? 0; by.set(k, o); }
    return [...by.values()].sort((a, b) => b.euros - a.euros).slice(0, 3);
  };

  return {
    counts: { votes: v.length, approved: v.filter(x => x.result.value === 'Aprovado').length, laws: laws.length, moving: moving.length,
      hearings: hearings.length, opinions: opinions.reduce((n, o) => n + o.asked.length, 0), consultations: consultations.length, open: open.length },
    months: [...byMonth].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([m, c]) => ({ m, ...c })),
    laws, moving, stages: [...stages].sort((a, b) => b[1] - a[1]),
    authors: [...auth].sort((a, b) => b[1] - a[1]).map(([party, n]) => ({ party, n })),
    hearings, groups, open,
    areas, budgetYear: y?.year ?? null, spentUntil: y?.spent?.untilMonth ?? null,
    ministries: ministries.sort((a, b) => b.euros - a.euros), contractsYear: tutelas?.year ?? null,
    suppliers: merge(picked.flatMap(m => m.suppliers), x => x.nif),
    bodies: merge(picked.flatMap(m => m.bodies), x => x.nif),
    divisions: merge(picked.flatMap(m => m.divisions), x => x.division)
  };
}

/** Short Portuguese month names, for an axis and the "gasto até" line. */
export const MONTH_SHORT = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
/** "2026-03" → "mar. 2026". */
export const monthLabel = (ym: string): string => `${MONTH_SHORT[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
/** "2026-11-30" → "30-11-2026" (docs/design.md §11). */
export const dmy = (iso: string | null | undefined): string => dateNum(iso);
