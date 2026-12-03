/*
 * «Às claras» (docs/ToDo/plano-diz-propoe-vota.md): what each candidacy SAYS (its 2025 programme), PROPOSES (laws and recomendações it took to
 * Parliament) and VOTES (its recorded position), on one of the eight life cards (vida.ts), with no name on the cards until the reader has
 * answered. The card links the three: its programme topics give the sentences, its title rule (isAbout) tags laws AND resolutions alike.
 * Pure: no DOM, no imports at runtime (tools/test/lib/ts.mjs); the caller hands in the card's rule and the party names.
 * tools/test/vota-tu-claras.test.mjs pins it.
 */
import type { Law } from './vota-tu-data';
import type { Moves } from './percurso-pontos';

/**
 * The points, at most 2 (the owner, 2026-11-23): a sentence weighs one vote; a proposal weighs two (wrote it = voted for it + wrote it,
 * the Questionário's rule). A vote: +1 the reader's way, −1 the other way, 0 abstained; whoever proposed it ±2.
 */
export const W_DIZ = 1, W_PROP = 2, W_VOTE = 1;
/** The Votam round: at most this many proposals where the parties in play split. */
export const N_VOTES = 5;

export type Kind = 'lei' | 'rec';
/** lei = became law · aprovada = a recomendação that passed · rejeitada · curso = a law approved in the first vote, not decided yet. */
export type Fate = 'lei' | 'aprovada' | 'rejeitada' | 'curso';
export type Pos = 'F' | 'A' | 'C';

export interface Quote { id: string; q: string; g: number; blind: boolean; on: boolean }
export interface Act { law: Law; kind: Kind; fate: Fate; by: string[]; pos: Record<string, Pos | null> }
/** One programme entry of programas/defendem.json, as this game reads it. */
export interface Entry { i: string; p: string; q: string; g: number; a?: string[]; b?: number }

export const kindOf = (l: Law): Kind => (/^Projeto de Resolu/.test(l.num) ? 'rec' : 'lei');
export function fateOf(l: Law): Fate {
  if (kindOf(l) === 'rec') return l.res === 'Aprovado' ? 'aprovada' : 'rejeitada';
  if (l.end === 'publicada') return 'lei';
  if (l.end === 'rejeitada' || l.res === 'Rejeitado') return 'rejeitada';
  return 'curso';
}

/**
 * A sentence may be dealt face-down when it does not give its party away: it names NO party, its own or another (whole words,
 * case-sensitive: «livre» is a word, «Livre» a party). «…as medidas aprovadas pelo PSD» tells the reader who is speaking as well as a signature. `on`: it also passes the card's own title rule, so the round stays on
 * the card's subject (a topic's stems are written for long programmes: «residência» is also a victim's home).
 */
export function quotesOf(entries: readonly Entry[], unit: string, topics: readonly string[], onRule: (q: string) => boolean, names: readonly string[]): Quote[] {
  /* `names`: every party's names, as regex sources (escaped words, or a pattern on purpose such as «socialistas?»). */
  const named = (q: string): boolean => names.some(n => new RegExp('(^|[^\\p{L}])(' + n + ')($|[^\\p{L}])', 'u').test(q));
  // A readable card: a sentence of 50 to 220 characters that starts as a sentence (a list item from mid-sentence, «que aprofunde…», comes later).
  const len = (q: string): number => (q.length >= 50 && q.length <= 220 ? 0 : 1) + (/^\p{Ll}/u.test(q) ? 1 : 0);
  return entries.filter(e => e.p === unit && (e.a ?? []).some(a => topics.includes(a)))
    .map(e => ({ id: e.i, q: e.q, g: e.g, blind: !named(e.q), on: onRule(e.q) }))
    .sort((a, b) => Number(b.on) - Number(a.on) || Number(b.blind) - Number(a.blind) || len(a.q) - len(b.q) || a.g - b.g);
}
/**
 * The regex sources for «names a party», from the names the data files give (programmes, candidaturas, the vote file): each name whole, its
 * pieces («CDU — Coligação Democrática Unitária», «AD — COLIGAÇÃO PSD/CDS»), every capitalised acronym in it (PSD, CDS, CDU), and a one-word
 * ballot name in title case too («CHEGA» → «Chega»). Two letters at least. Plus the two family words a programme uses for itself.
 */
export function partyNames(raw: readonly (string | null | undefined)[]): string[] {
  const out = new Set<string>(['socialistas?', 'comunistas?']);
  const lit = (n: string): string => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const add = (n: string): void => { const t = n.trim(); if (t.length >= 2) out.add(lit(t)); };
  for (const r of raw) {
    if (!r) continue;
    add(r);
    for (const p of r.split(/\s+[—–-]\s+|[/,()]/)) add(p);
    for (const m of r.match(/(?<!\p{L})\p{Lu}{2,}(?!\p{L})/gu) ?? []) add(m);
    if (/^\p{Lu}{3,}$/u.test(r.trim())) add(r.trim()[0] + r.trim().slice(1).toLowerCase());
  }
  return [...out];
}
/**
 * The game is two laps of the three rounds (the owner, 2026-11-24: one lap «feels way too fast»): each lap deals a party a new sentence and
 * a new proposal, and five new proposals to vote on. A party with nothing left for the second lap sits that round out.
 */
export const LAPS = 2;
/** The sentences dealt for a party, one per lap: blind and on the card first, then blind; never one that names a party. */
export function dealtQuotes(qs: readonly Quote[], n = LAPS): Quote[] {
  return [...qs.filter(q => q.blind && q.on), ...qs.filter(q => q.blind && !q.on)].slice(0, n);
}
/** The sentence dealt for a party in the first lap; null = nothing safe to deal (the party sits the round out). */
export const dealtQuote = (qs: readonly Quote[]): Quote | null => dealtQuotes(qs, 1)[0] ?? null;

/** A face-down proposal must not name its author: «Autorizar o Governo a…» is the Government's own bill. */
export const namesAuthor = (title: string): boolean => /Autoriza\w* o Governo|^Governo\b/i.test(title);
/** The proposal a party is judged on: a law that became law, else its newest law, else a recomendação that passed, else its newest one. */
export function dealtAct(acts: readonly Act[]): Act | null {
  return dealtActs(acts, 1)[0] ?? null;
}
/**
 * A party's proposals in the order they are dealt, one per lap: laws that became law, its other laws (newest first), recomendações that
 * passed, its other recomendações; never one that names its author, never one already dealt to another party (`used`: a joint bill once).
 */
export function dealtActs(acts: readonly Act[], n = LAPS, used: ReadonlySet<string> = new Set()): Act[] {
  const ok = acts.filter(a => !namesAuthor(a.law.title) && !used.has(a.law.id));
  const leis = ok.filter(a => a.kind === 'lei'), recs = ok.filter(a => a.kind === 'rec');
  const order = [...leis.filter(a => a.fate === 'lei'), ...leis.filter(a => a.fate !== 'lei'), ...recs.filter(a => a.fate === 'aprovada'), ...recs.filter(a => a.fate !== 'aprovada')];
  return order.slice(0, n);
}

/**
 * The Votam round: proposals where the parties in play split (at least one for and one against), the dealt proposals left out. Laws before
 * recomendações; then the most divided; then the newest. One per vote pattern first (the same split again teaches nothing), then fill up.
 */
export function splitActs(acts: readonly Act[], field: readonly string[], skip: ReadonlySet<string>, n = N_VOTES): Act[] {
  const split = acts.filter(a => !skip.has(a.law.id)).filter(a => { const ks = field.map(u => a.pos[u]); return ks.includes('F') && ks.includes('C'); });
  const div = (a: Act): number => { const ks = field.map(u => a.pos[u]); return Math.min(ks.filter(k => k === 'F').length, ks.filter(k => k === 'C').length); };
  const sorted = [...split].sort((a, b) => (a.kind === 'lei' ? 0 : 1) - (b.kind === 'lei' ? 0 : 1) || div(b) - div(a) || b.law.date.localeCompare(a.law.date) || b.law.id.localeCompare(a.law.id));
  const pat = (a: Act): string => field.map(u => a.pos[u] ?? '-').join('');
  const out: Act[] = [], seen = new Set<string>();
  for (const a of sorted) if (out.length < n && !seen.has(pat(a))) { seen.add(pat(a)); out.push(a); }
  for (const a of sorted) if (out.length < n && !out.includes(a)) out.push(a);
  return out;
}

/** A sentence answered: its party ±1; the others are not measured by it. */
export const dizMoves = (unit: string, agree: boolean, field: readonly string[]): Moves => Object.fromEntries(field.map(u => [u, u === unit ? (agree ? W_DIZ : -W_DIZ) : null]));
/** A party's own proposal answered: its party ±2 (Sim = would vote for it). */
export const propMoves = (unit: string, yes: boolean, field: readonly string[]): Moves => Object.fromEntries(field.map(u => [u, u === unit ? (yes ? W_PROP : -W_PROP) : null]));
/** A proposal voted by the reader: whoever proposed it ±2, the others ±1 by their vote, 0 abstained, null = no clear position. */
export function voteMoves(act: Act, want: boolean, field: readonly string[]): Moves {
  const s = want ? 1 : -1;
  return Object.fromEntries(field.map(u => {
    if (act.by.includes(u)) return [u, s * W_PROP];
    const p = act.pos[u];
    return [u, p === null || p === undefined ? null : p === 'A' ? 0 : (p === 'F' ? 1 : -1) * s * W_VOTE];
  }));
}

/** What one party did on the card, for its answer card: counts only, no verdict. VOTA counts only the OTHER parties' proposals. */
export interface Facts { n: number; leis: Act[]; recs: Act[]; lei: number; aprov: number; others: Act[]; F: Act[]; A: Act[]; C: Act[] }
export function factsOf(unit: string, nQuotes: number, acts: readonly Act[]): Facts {
  const mine = acts.filter(a => a.by.includes(unit)), others = acts.filter(a => !a.by.includes(unit) && a.pos[unit]);
  const leis = mine.filter(a => a.kind === 'lei'), recs = mine.filter(a => a.kind === 'rec');
  return {
    n: nQuotes, leis, recs, lei: leis.filter(a => a.fate === 'lei').length, aprov: recs.filter(a => a.fate === 'aprovada').length,
    others, F: others.filter(a => a.pos[unit] === 'F'), A: others.filter(a => a.pos[unit] === 'A'), C: others.filter(a => a.pos[unit] === 'C')
  };
}
const nf = (n: number): string => n.toLocaleString('pt-PT');
const pl = (n: number, one: string, many: string): string => `${nf(n)} ${n === 1 ? one : many}`;
/** The one counted line where a party's words and proposals part: «Escreve 31 frases sobre Imigração. Nenhuma lei: só 1 recomendação ao Governo.» */
export function gapLine(f: Facts, label: string): string {
  if (f.n && !f.leis.length && !f.recs.length) return `Escreve ${pl(f.n, 'frase', 'frases')} sobre ${label}. Não propôs nenhuma lei nem recomendação.`;
  if (f.n && !f.leis.length) return `Escreve ${pl(f.n, 'frase', 'frases')} sobre ${label}. Nenhuma lei: só ${pl(f.recs.length, 'recomendação', 'recomendações')} ao Governo.`;
  if (!f.n && (f.leis.length || f.recs.length)) return `O programa não fala de ${label}. Propôs ${f.leis.length ? pl(f.leis.length, 'lei', 'leis') : pl(f.recs.length, 'recomendação', 'recomendações')}.`;
  return '';
}
/**
 * «Palavra dada» (2026-11-24): before the cards turn, the reader bets on each card of a Dizem or Propõem round, so the game's own action is
 * catching the distance between words and acts while it plays, not only reading it at the end. Dizem, 1st lap: did this party get a law on
 * the card's subject approved (a recomendação is not a law; «did it propose one» was true for 8 of 9 on every card, a free point)? Dizem, 2nd lap: did one of its laws on it become law? Propõem: did this
 * proposal pass (the card's stamp: anything but «Rejeitada»)? The bets never move a party's points.
 */
export type Bet = 'aprovou' | 'virou' | 'passou';
export const betOf = (k: 'diz' | 'prop', lap: number): Bet => (k === 'prop' ? 'passou' : lap === 0 ? 'aprovou' : 'virou');
/** What really happened, for a bet on one party (its facts on the card) or one proposal. */
export function betTruth(bet: Bet, f: Facts, act?: Act | null): boolean {
  if (bet === 'aprovou') return f.leis.some(a => a.fate !== 'rejeitada');
  if (bet === 'virou') return f.lei > 0;
  return !!act && act.fate !== 'rejeitada';
}
/** The answer the card shows once it turns: counts only. */
export function betFact(bet: Bet, f: Facts, label: string, act?: Act | null): string {
  if (bet === 'aprovou') {
    const ok = f.leis.filter(a => a.fate !== 'rejeitada').length;
    if (f.leis.length) return `Propôs ${pl(f.leis.length, 'lei', 'leis')} sobre ${label}; ${ok ? `${pl(ok, 'aprovada', 'aprovadas')}` : 'nenhuma foi aprovada'}.`;
  }
  if (bet === 'aprovou') return `Só palavras: nenhuma lei sobre ${label}${f.recs.length ? `, só ${pl(f.recs.length, 'recomendação', 'recomendações')} ao Governo` : ''}.`;
  if (bet === 'virou') return f.lei ? `${pl(f.lei, 'lei sua virou', 'leis suas viraram')} lei.` : f.leis.length ? `Propôs ${pl(f.leis.length, 'lei', 'leis')}; nenhuma virou lei.` : `Nenhuma lei sobre ${label}: nada podia virar lei.`;
  return act && act.fate !== 'rejeitada' ? 'Passou na votação.' : 'Foi rejeitada.';
}
/** The reader's bets, counted: how many were right of how many were placed. */
export const betTally = (bets: readonly { bet: boolean; truth: boolean }[]): { right: number; of: number } => ({ right: bets.filter(b => b.bet === b.truth).length, of: bets.length });

/**
 * The reader's own gap line for a party, counts only: what it wrote agreed with them and its votes did not (or the other way round), on at
 * least two votes. Empty when words and votes point the same way.
 */
export function readerGap(dizPts: number, same: number, apart: number): string {
  if (same + apart < 2) return '';
  if (dizPts > 0 && apart > same) return `Concordaste com o que escreve; votou ao contrário de ti em ${apart} de ${same + apart}.`;
  if (dizPts < 0 && same > apart) return `Não concordaste com o que escreve; votou como tu em ${same} de ${same + apart}.`;
  return '';
}

/**
 * «Passaram das palavras à lei?» (the result's own answer, plan docs/ToDo/plano-vota-tu-seis-jogos.md step 3): how far each party got on the
 * card, from `factsOf`. Three steps: wrote (a sentence in the programme), proposed (a law, not a recomendação ao Governo) and became law
 * (`lei`, which already leaves the recomendações out). `reach` is the furthest step.
 */
export type Reach = 'lei' | 'propos' | 'escreveu' | 'nada';
export interface Steps { unit: string; n: number; leis: number; lei: number; reach: Reach }
const REACH_RANK: Record<Reach, number> = { lei: 3, propos: 2, escreveu: 1, nada: 0 };
export const stepsOf = (unit: string, f: Facts): Steps => ({ unit, n: f.n, leis: f.leis.length, lei: f.lei, reach: f.lei > 0 ? 'lei' : f.leis.length > 0 ? 'propos' : f.n > 0 ? 'escreveu' : 'nada' });
/** The parties ordered by the furthest step reached (then by how many laws became law, were proposed, were written; then as given). */
export const orderBySteps = (xs: readonly Steps[]): Steps[] => xs.map((x, i) => ({ x, i })).sort((a, b) => REACH_RANK[b.x.reach] - REACH_RANK[a.x.reach] || b.x.lei - a.x.lei || b.x.leis - a.x.leis || b.x.n - a.x.n || a.i - b.i).map(o => o.x);
/** «escreveu 6 frases · propôs 4 leis · 1 virou lei»: three steps, counts only (the last is left out when nothing was proposed). */
export function stepsLine(s: Steps): string {
  const w = s.n ? `escreveu ${pl(s.n, 'frase', 'frases')}` : 'não escreveu nada';
  const p = s.leis ? `propôs ${pl(s.leis, 'lei', 'leis')}` : 'não propôs nenhuma lei';
  const l = !s.leis ? '' : s.lei === 0 ? 'nenhuma virou lei' : s.lei === 1 ? '1 virou lei' : `${nf(s.lei)} viraram lei`;
  return [w, p, l].filter(Boolean).join(' · ');
}
/** «Em Habitação, 2 de 6 partidos passaram das palavras à lei. 3 escreveram e não propuseram nenhuma.» Passed = wrote and one of its laws became law. */
export function stepsSentence(label: string, xs: readonly Steps[]): string {
  const N = xs.length, passed = xs.filter(x => x.n > 0 && x.lei > 0).length, talk = xs.filter(x => x.n > 0 && x.leis === 0).length;
  const head = passed === 0 ? `Em ${label}, ${N === 1 ? 'o partido não passou' : `nenhum dos ${N} partidos passou`} das palavras à lei.`
    : `Em ${label}, ${passed} de ${N} ${N === 1 ? 'partido' : 'partidos'} ${passed === 1 ? 'passou' : 'passaram'} das palavras à lei.`;
  return talk ? `${head} ${talk} ${talk === 1 ? 'escreveu e não propôs nenhuma' : 'escreveram e não propuseram nenhuma'}.` : head;
}
