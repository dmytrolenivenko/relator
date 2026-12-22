/*
 * «Às claras» (docs/ToDo/plano-diz-propoe-vota.md): what each candidacy SAYS (its 2025 programme), PROPOSES (laws and recomendações it took to
 * Parliament) and VOTES (its recorded position), on one of the eight life cards (vida.ts), with no name on the cards until the reader has
 * answered. The card links the three: its programme topics give the sentences, its title rule (isAbout) tags laws AND resolutions alike.
 * Pure: no DOM, no imports at runtime (tools/test/lib/ts.mjs); the caller hands in the card's rule and the party names.
 * tools/test/vota-tu-claras.test.mjs pins it.
 */
import type { Law } from './vota-tu-data';
import type { Moves } from './percurso-pontos';
import { nf } from '../../core/format';

/**
 * The points, at most 2 (the owner, 2026-11-23): a sentence weighs one vote; a proposal weighs two (wrote it = voted for it + wrote it,
 * the Questionário's rule). A vote: +1 the reader's way, −1 the other way, 0 abstained; whoever proposed it ±2.
 */
export const W_DIZ = 1, W_PROP = 2, W_VOTE = 1;
export type Kind = 'lei' | 'rec';
/** lei = became law · aprovada = a recomendação that passed · rejeitada · curso = a law approved in the first vote, not decided yet. */
export type Fate = 'lei' | 'aprovada' | 'rejeitada' | 'curso';
export type Pos = 'F' | 'A' | 'C';

export interface Quote { id: string; q: string; g: number; blind: boolean; on: boolean; /** It can be read on its own: no back-reference, whole thought, 6 words or more (see `standalone`). Never rewritten: only chosen. */ ok: boolean }
export interface Act { law: Law; kind: Kind; fate: Fate; by: string[]; pos: Record<string, Pos | null> }
/** One programme entry of programas/defendem.json, as this game reads it. */
export interface Entry { i: string; p: string; q: string; g: number; a?: string[]; b?: number; /** Curation layer: 3 = game sentence, 2 = «O que defendem» (docs/frases-curadoria-2026-12-18.md). */ c?: number; /** Topics where it is its party's grid sentence. */ k?: string[] }

/**
 * The sentences a game deals from, by the curation: a party's game sentences (`c: 3`) on the topics when one of them is `usable`; else its
 * «O que defendem» ones (`c: 2`); else none: a sentence outside both failed the cleaning rules (cut, broken, a duplicate). `layered` false = a
 * file with no layers at all (an older one, a test's): every sentence, as before. Never two layers mixed.
 */
export function curatedPool<T extends { c?: number }>(xs: readonly T[], usable: (x: T) => boolean = () => true, layered = true): T[] {
  if (!layered) return [...xs];
  const g = xs.filter(x => x.c === 3);
  if (g.some(usable)) return g;
  return xs.filter(x => (x.c ?? 0) >= 2);
}

/**
 * Whether a programme sentence can be read on its own (plan docs/ToDo/plano-jogos-7-8.md F4): it starts with a capital or a quote, not with a word that
 * points back («Esta medida…», «Desta forma…», «Assim…»), has at least 6 words, and does not end mid-thought (a comma, a colon, a dash or a connective). The text itself is never changed; a sentence that fails is simply not dealt.
 */
const BACKREF = /^(esta|este|estas|estes|essa|esse|essas|esses|isto|isso|aquela|aquele|desta|deste|destas|destes|dessa|desse|nesta|neste|nessa|nesse|assim|ainda|também|além|contudo|porém|todavia|portanto|logo|mas|e|ou|pois|tal|tais|os mesmos|as mesmas|o mesmo|a mesma|por isso|para tal|para isso|para o efeito|nesse sentido|neste sentido)\b/iu;
const TAIL_STOP = new Set(['e', 'ou', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas', 'a', 'o', 'os', 'as', 'que', 'para', 'por', 'com', 'ao', 'aos', 'à', 'às', 'um', 'uma', 'se', 'como', 'ou']);
export function standalone(q: string): boolean {
  const t = q.trim(), words = t.split(/\s+/);
  if (words.length < 6 || !/^[\p{Lu}«"“0-9]/u.test(t) || BACKREF.test(t)) return false;
  // «Permitir, desta forma, …»: a back-reference in the first words.
  if (/^\S+[, ]+\s*(desta|dessa|nesta|nessa|neste|nesse) (forma|medida|maneira|linha)/iu.test(t)) return false;
  // Programme bullets rarely end on a full stop: «mid-thought» means a comma, a colon, a dash or a connective at the end.
  if (/[,:;–—-]$/u.test(t)) return false;
  const last = (words[words.length - 1] ?? '').toLowerCase().replace(/[^\p{L}]/gu, '');
  return !TAIL_STOP.has(last);
}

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
  // The grid sentence of a topic (its party's best there) goes first, then the rest of the order below.
  const grid = (e: Entry): number => ((e.k ?? []).some(t => topics.includes(t)) ? 1 : 0);
  const all = entries.filter(e => e.p === unit && (e.a ?? []).some(a => topics.includes(a)))
    .map(e => ({ e, c: e.c, x: { id: e.i, q: e.q, g: e.g, blind: !named(e.q), on: onRule(e.q), ok: standalone(e.q) } }));
  // A layer counts only if it has something dealable (blind and readable alone): else the next one, so a party never sits out for the curation.
  return curatedPool(all, o => o.x.blind && o.x.ok, entries.some(e => e.c))
    .sort((a, b) => Number(b.x.on) - Number(a.x.on) || grid(b.e) - grid(a.e) || Number(b.x.blind) - Number(a.x.blind) || len(a.x.q) - len(b.x.q) || a.x.g - b.x.g)
    .map(o => o.x);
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
 * The game is three rounds in a row, Dizem, Propõem, Votam, and each round is played in 2 or 3 steps (the owner, 2026-12-03: «one phrase and
 * then to action» was too fast; a theme a party talks a lot about plays Dizem more times, a theme with few laws plays Propõem fewer). A step
 * deals each party a new sentence (Dizem) or a new proposal (Propõem), or a few proposals to vote on (Votam). A party with nothing left for a
 * step sits it out.
 */
export const MAX_STEPS = 3;
/** Votam: this many proposals per step at most. */
export const VOTES_PER_STEP = 4;
/** Dizem and Propõem: this many cards in a step at most (owner 10-12-2026: 4 sentences, 4 proposals, 4 votes). */
export const ITEMS_PER_STEP = 4;
/**
 * Who is dealt in each step of Dizem or Propõem. `counts[i]` = how many cards party i has (`≤ MAX_STEPS`), in the shuffled order of the deal. A step takes
 * at most ITEMS_PER_STEP parties, the ones dealt fewest times so far (then in that order), so no party is dealt twice before every other one that still has
 * a card has been dealt once. The steps: enough to deal every card (at most MAX_STEPS), the cards spread as evenly as they go (5 → 3 + 2, not 4 + 1).
 */
export function spreadSteps(counts: readonly number[], perStep = ITEMS_PER_STEP, maxSteps = MAX_STEPS): number[][] {
  const cap = counts.map(c => Math.min(c, maxSteps)), total = cap.reduce((t, c) => t + c, 0);
  if (!total) return [[]];
  const steps = Math.max(1, Math.min(maxSteps, Math.ceil(total / perStep))), size = Math.min(perStep, Math.ceil(total / steps)), dealt = counts.map(() => 0), out: number[][] = [];
  for (let s = 0; s < steps; s++) {
    const pick = cap.map((_, i) => i).filter(i => dealt[i] < cap[i]).sort((a, b) => dealt[a] - dealt[b] || a - b).slice(0, size);
    for (const i of pick) dealt[i]++;
    out.push(pick.sort((a, b) => a - b));
  }
  return out;
}
/**
 * How many steps a Dizem or Propõem round gets, from how many cards each party has to deal: step k is played while at least half the parties
 * (2 at least) still have a k-th card. Never more than MAX_STEPS; always 1 at least (the round shows its «não fala» / «nenhuma» cards).
 */
export function stepsFor(perParty: readonly number[]): number {
  const need = Math.min(perParty.length, Math.max(2, Math.ceil(perParty.length / 2)));
  let k = 0;
  while (k < MAX_STEPS && perParty.filter(n => n > k).length >= need) k++;
  return Math.max(1, k);
}
/** Votam: the proposals to vote on, split into 1 to MAX_STEPS steps of at most VOTES_PER_STEP, as even as they go (4 → 2 + 2, not 3 + 1). */
export function voteSteps<T>(xs: readonly T[]): T[][] {
  const n = Math.max(1, Math.min(MAX_STEPS, Math.ceil(xs.length / VOTES_PER_STEP))), size = Math.max(1, Math.ceil(xs.length / n));
  return Array.from({ length: n }, (_, i) => xs.slice(i * size, (i + 1) * size));
}
/** The sentences dealt for a party, one per step: blind and on the card first, then blind; never one that names a party. */
export function dealtQuotes(qs: readonly Quote[], n = MAX_STEPS): Quote[] {
  const ok = qs.filter(q => q.ok !== false);
  return [...ok.filter(q => q.blind && q.on), ...ok.filter(q => q.blind && !q.on)].slice(0, n);
}
/** The sentence dealt for a party in the first step; null = nothing safe to deal (the party sits the round out). */
export const dealtQuote = (qs: readonly Quote[]): Quote | null => dealtQuotes(qs, 1)[0] ?? null;

/** A face-down proposal must not name its author: «Autorizar o Governo a…» is the Government's own bill. */
export const namesAuthor = (title: string): boolean => /Autoriza\w* o Governo|^Governo\b/i.test(title);
/** The proposal a party is judged on: a law that became law, else its newest law, else a recomendação that passed, else its newest one. */
export function dealtAct(acts: readonly Act[]): Act | null {
  return dealtActs(acts, 1)[0] ?? null;
}
/**
 * A party's proposals in the order they are dealt, one per step: laws that became law, its other laws (newest first), recomendações that
 * passed, its other recomendações; never one that names its author, never one already dealt to another party (`used`: a joint bill once).
 */
export function dealtActs(acts: readonly Act[], n = MAX_STEPS, used: ReadonlySet<string> = new Set()): Act[] {
  const ok = acts.filter(a => !namesAuthor(a.law.title) && !used.has(a.law.id));
  const leis = ok.filter(a => a.kind === 'lei'), recs = ok.filter(a => a.kind === 'rec');
  const order = [...leis.filter(a => a.fate === 'lei'), ...leis.filter(a => a.fate !== 'lei'), ...recs.filter(a => a.fate === 'aprovada'), ...recs.filter(a => a.fate !== 'aprovada')];
  return order.slice(0, n);
}

/**
 * The Votam round: proposals where the parties in play split (at least one for and one against), the dealt proposals left out. Laws before
 * recomendações; then the most divided; then the newest. One per vote pattern first (the same split again teaches nothing), then fill up.
 */
export function splitActs(acts: readonly Act[], field: readonly string[], skip: ReadonlySet<string>, n = VOTES_PER_STEP * MAX_STEPS): Act[] {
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
const pl = (n: number, one: string, many: string): string => `${nf(n)} ${n === 1 ? one : many}`;
/** The one counted line where a party's words and proposals part: «Escreve 31 frases sobre Imigração. Nenhuma lei: só 1 recomendação ao Governo.» */
export function gapLine(f: Facts, label: string): string {
  // Short (owner 10-12-2026: too much to read); the theme is already the screen's heading, so `label` is not repeated.
  void label;
  if (f.n && !f.leis.length && !f.recs.length) return `${pl(f.n, 'frase', 'frases')}, nenhuma proposta.`;
  if (f.n && !f.leis.length) return `${pl(f.n, 'frase', 'frases')}, nenhuma lei: só ${pl(f.recs.length, 'recomendação', 'recomendações')}.`;
  if (!f.n && (f.leis.length || f.recs.length)) return `Sem frases no programa; propôs ${f.leis.length ? pl(f.leis.length, 'lei', 'leis') : pl(f.recs.length, 'recomendação', 'recomendações')}.`;
  return '';
}
/**
 * «Palavra dada» (2026-11-24): after answering a Dizem card, the reader MAY bet (optional since 2026-12-03, never needed to turn the cards), so
 * the game's own action is catching the distance between words and acts while it plays. One question on every Dizem card: did one of this
 * party's laws on the card's subject pass a vote, published or still on its way (a recomendação is not a law)? «Did it ever propose a law on it»
 * was measured on 2026-12-03 and is true for 8 of 8 parties on 7 of the 8 cards: a free answer, so not that one. 'virou' (became law) and
 * 'passou' (this proposal passed) stay for the result lines. The bets never move a party's points.
 */
export type Bet = 'aprovou' | 'virou' | 'passou';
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
    // «Aprovada» = passed a vote; the result table counts only the published ones («Viraram lei»), so say both when they differ (playtest 14-12-2026 r2: «2 aprovadas» vs 0 in the table).
    const now = ok === f.lei ? '' : f.lei ? ` (${nf(f.lei)} já ${f.lei === 1 ? 'é' : 'são'} lei)` : ' (ainda nenhuma é lei)';
    if (f.leis.length) return `propôs ${pl(f.leis.length, 'lei', 'leis')}, ${ok ? `${nf(ok)} ${ok === 1 ? 'aprovada' : 'aprovadas'}${now}` : 'nenhuma aprovada'}.`;
  }
  if (bet === 'aprovou') return `Só palavras, nenhuma lei${f.recs.length ? `, só ${pl(f.recs.length, 'recomendação', 'recomendações')}` : ''}.`;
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
  if (dizPts > 0 && apart > same) return `Concordas com o que diz; vota ao contrário em ${apart} de ${same + apart}.`;
  if (dizPts < 0 && same > apart) return `Não concordas com o que diz; vota como tu em ${same} de ${same + apart}.`;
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
/**
 * The result's headline, short (2026-12-03, the owner: «bit less words»; the theme is already in the line above it): «3 de 4 passaram das
 * palavras à lei. 1 ficou pelas palavras.» Passed = wrote and one of its laws became law; «ficou pelas palavras» = wrote and proposed no law.
 * Its own words for none, all, two parties and one party, so no result reads «1 de 1» or «nenhum dos 1».
 */
export function stepsSentence(xs: readonly Steps[]): string {
  const N = xs.length, passed = xs.filter(x => x.n > 0 && x.lei > 0).length, talk = xs.filter(x => x.n > 0 && x.leis === 0).length;
  const head = N === 1 ? (passed ? 'Passou das palavras à lei.' : 'Não passou das palavras à lei.')
    : passed === 0 ? `${N === 2 ? 'Nenhum dos dois' : `Nenhum dos ${N}`} passou das palavras à lei.`
      : passed === N ? `${N === 2 ? 'Os dois' : `Os ${N}`} passaram das palavras à lei.`
        : `${passed} de ${N} ${passed === 1 ? 'passou' : 'passaram'} das palavras à lei.`;
  const tail = !talk ? '' : N === 1 ? 'Ficou pelas palavras.' : talk === N ? (N === 2 ? 'Os dois ficaram pelas palavras.' : 'Todos ficaram pelas palavras.') : `${talk} ${talk === 1 ? 'ficou' : 'ficaram'} pelas palavras.`;
  return tail ? `${head} ${tail}` : head;
}
