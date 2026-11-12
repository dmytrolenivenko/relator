/*
 * What the dossier (vota-tu-percurso.ts) shows about a finalist beyond its votes, as pure functions: did the laws it wrote become
 * law, what it asked of the Budget and what it got, and the deputies it has in the reader's district. No DOM, no randomness;
 * tools/test/vota-tu-candidatos.test.mjs pins it. Everything is a count or a text copied from the official files
 * (votes.json, orcamento-alteracoes.json, deputados/counts.json, deputies.json): nothing here is a score of the party.
 */
import type { DeputyLite } from './vota-tu-data';
import type { Outcome } from './dossier';

/** «Falou ou fez?»: one dot per outcome of a law the party wrote in the reader's themes, grouped (became law, still on its way, fell); capped, with how many more. */
export const MAX_DOTS = 36;
export function lawDots(outcomes: Outcome[], cap = MAX_DOTS): { dots: Outcome[]; more: number; total: number } {
  const order: Outcome[] = ['lei', 'curso', 'caiu'], all = order.flatMap(o => outcomes.filter(x => x === o));
  return { dots: all.slice(0, cap), more: Math.max(0, all.length - cap), total: all.length };
}

/** One row of orcamento-alteracoes.json `groups`: the amendments of a party alone ('group'), of several together ('joint'), or of individual deputies ('deputies'). */
export interface BudgetGroup { key: string; kind: string; parties?: string[]; counts: { proposed: number; approved: number; partial: number } }
export interface BudgetItem { about: string; state: string; proposer: string; date?: string }
/** Asked / got: «got» = approved plus approved in part. Alone, and with others (a joint group names the party in `parties`). Individual deputies' amendments are left out. */
export function budgetOf(groups: BudgetGroup[], party: string): { own: { asked: number; got: number } | null; joint: { key: string; asked: number; got: number }[] } {
  const got = (g: BudgetGroup) => g.counts.approved + g.counts.partial, own = groups.find(g => g.kind === 'group' && g.key === party);
  return {
    own: own ? { asked: own.counts.proposed, got: got(own) } : null,
    joint: groups.filter(g => g.kind === 'joint' && (g.parties ?? []).includes(party)).map(g => ({ key: g.key, asked: g.counts.proposed, got: got(g) }))
  };
}
/** Up to `n` different approved requests the party made (alone or with others), the newest first: what it actually got. */
export function budgetWins(items: BudgetItem[], party: string, n = 2): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const it of [...items].filter(x => x.proposer.split(', ').includes(party) && /^Aprovado/.test(x.state)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))) {
    const t = it.about.trim();
    if (t && !seen.has(t) && out.length < n) { seen.add(t); out.push(t); }
  }
  return out;
}

/** deputados/counts.json, the parts used here. */
export interface CountsFile {
  counts: Record<string, Record<string, number>>;
  themes?: Record<string, { name: string; n: number }[]>;
  extra?: Record<string, Record<string, number | null>>;
}
export interface Cand { id: string; name: string; initiatives: number; approved: number; speeches: number; dissent: number; onTheme: boolean; top: string }
/** The seats of a district by party, biggest first (the party's own order on a tie): for the row of dots. */
export function seatRow(deps: Pick<DeputyLite, 'party' | 'district'>[], district: string, order: string[] = []): { party: string; n: number }[] {
  const by = new Map<string, number>();
  for (const d of deps) if (d.district === district) by.set(d.party, (by.get(d.party) ?? 0) + 1);
  const at = (p: string) => { const i = order.indexOf(p); return i < 0 ? 999 : i; };
  return [...by].map(([party, n]) => ({ party, n })).sort((a, b) => b.n - a.n || at(a.party) - at(b.party) || a.party.localeCompare(b.party));
}
/**
 * The party's deputies in the reader's district, the `n` who wrote most: first those whose most frequent committee is one of the
 * reader's themes, then by initiatives signed, then by name. `total` = all the party's deputies there.
 */
export function candidatesOf(deps: DeputyLite[], file: CountsFile | null, party: string, district: string, readerCommittees: Set<string>, n = 3): { total: number; list: Cand[] } {
  const here = deps.filter(d => d.party === party && d.district === district);
  const list = here.map(d => {
    const c = file?.counts[d.id] ?? {}, th = file?.themes?.[d.id] ?? [];
    return { id: d.id, name: d.name, initiatives: c['initiatives'] ?? 0, approved: file?.extra?.[d.id]?.['approved'] ?? 0, speeches: c['speeches'] ?? 0, dissent: c['dissent'] ?? 0,
      onTheme: th.some(t => readerCommittees.has(t.name.trim())), top: th[0] ? th[0].name.trim().replace(/^Comissão d[aeo]s? /i, '') : '' } as Cand;
  }).sort((a, b) => Number(b.onTheme) - Number(a.onTheme) || b.initiatives - a.initiatives || a.name.localeCompare(b.name, 'pt'));
  return { total: here.length, list: list.slice(0, n) };
}
