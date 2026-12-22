/*
 * «O que prometem», act 2 of «O teu percurso» (docs/ToDo/plano-percurso-8.md), and the topic picking of act 1 that feeds it: the reader
 * picks up to four topics, and for each one every candidacy's programme says one thing, word for word with its page, with the party
 * hidden; the reader stars the one they would sign first and may cross the one they would never sign (choiceOf).
 * Pure functions, no DOM and no clock; types only (tools/test/lib/ts.mjs). The data is web/public/programas/defendem.json.
 * Silence is never a position: a candidacy with nothing on a topic shows an empty bubble and is not measured on it.
 */
import type { Share } from './dossier';

export interface DefEntry { i: string; p: string; t: string[]; q: string; g: number; a?: string[]; /** Curation layer: 3 = game sentence, 2 = «O que defendem» (docs/frases-curadoria-2026-12-18.md). */ c?: number; /** Topics where it is its party's grid sentence. */ k?: string[] }
/** `s`: the topic's pattern on accent-folded lower-case text (tools/programas/defendem-topics.mjs), the same that files the programme sentences. */
export interface DefTopic { id: string; label: string; s?: string }
export interface DefTheme { key: string; label: string; topics: DefTopic[] }
export interface DefFile { themes: DefTheme[]; entries: DefEntry[] }
export interface Quote { id: string; q: string; page: number }
/** One screen of the act: a topic, and for every candidacy its quote or null (it wrote nothing quotable on it). */
export interface Round { topic: DefTopic; theme: string; quotes: Record<string, Quote | null> }

/** How many topics the reader picks (and the act plays), and how many candidacies must have something to say on one for it to be played at all. */
export const N_ROUNDS = 4, MIN_SPEAKERS = 4;
/** With fewer candidacies in play a topic needs fewer speakers: one fewer than are playing, between 2 and MIN_SPEAKERS (3 play → 2, 5 → 4, 9 → 4). */
export const minSpeakersFor = (n: number): number => Math.max(2, Math.min(MIN_SPEAKERS, n - 1));

const FIRST_WORDS = /^(Estes|Estas|Esta medida|Os mesmos|Para isso|Neste sentido)/;
/**
 * A party's or a government's name in the sentence gives the author away («o PS irá…», «A Iniciativa Liberal propõe»): the act is blind, so
 * such a sentence is never played (the 2026-11-20 panel found them). Case-sensitive on purpose: «livre» or «chega» as words stay.
 */
const NAMES = /\b(AD|PSD|CDS(-PP)?|PS|Chega|CHEGA|IL|Iniciativa Liberal|Livre|LIVRE|PCP|CDU|BE|Bloco( de Esquerda)?|PAN|JPP|Juntos pelo Povo|Governo da AD)\b/;
/** A quote that stands alone: one whole sentence of 9 to 24 words, no PDF hyphen, no link, no party's name, not leaning on the paragraph before it. */
export function quotable(q: string): boolean {
  const n = q.trim().split(/\s+/).length;
  return /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(q) && !FIRST_WORDS.test(q) && !NAMES.test(q) && !/\w- \w/.test(q) && !/\bhttps?:/.test(q) && n >= 9 && n <= 24;
}

/** A small deterministic hash, so a journey can be replayed and tested. */
function hash(s: string, seed: number): number {
  let h = (seed ^ 0x811C9DC5) >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

/**
 * The PDF's line-break hyphens put back together («Muni-cipais» → «Municipais», «arrenda-mento» → «arrendamento»; the panel of
 * 2026-11-23 read them as careless): a hyphen is joined only when the joined word is itself a word of the programmes (the corpus
 * `words`), so «bem-estar», «pré-escolar» or «fá-lo» stay as written. This restores the printed word; the sentence stays word for word.
 */
export function joinBreaks(q: string, words: ReadonlySet<string>): string {
  return q.replace(/([A-Za-zÀ-ÿ]{2,})-([a-zà-ÿ]{2,})/g, (m, a: string, b: string) => { const w = (a + b).toLowerCase(); return words.has(w) || (w.endsWith('s') && words.has(w.slice(0, -1))) ? a + b : m; });
}
const corpusMemo = new WeakMap<DefFile, Set<string>>();
/** Every word of the programmes (lower case, no hyphenated pieces): what `joinBreaks` checks a joined word against. */
function corpusOf(def: DefFile): Set<string> {
  let w = corpusMemo.get(def);
  if (!w) { w = new Set<string>(); for (const e of def.entries) for (const t of e.q.replace(/[A-Za-zÀ-ÿ]+-[A-Za-zÀ-ÿ]+/g, ' ').toLowerCase().match(/[a-zà-ÿ]+/g) ?? []) w.add(t); corpusMemo.set(def, w); }
  return w;
}

/** The quote of every candidacy on a topic (one per candidacy, drawn by the seed from the quotable ones in page order). */
function table(def: DefFile, units: readonly string[], programmeOf: (u: string) => string | null, seed: number) {
  const words = corpusOf(def);
  const byTopic = new Map<string, DefEntry[]>();
  for (const e of def.entries) for (const a of e.a ?? []) { if (!quotable(e.q)) continue; (byTopic.get(a) ?? byTopic.set(a, []).get(a)!).push(e); }
  const layered = def.entries.some(e => e.c);
  /**
   * The k-th quote of a candidacy on a topic (k = 0 the first round): a different sentence each round, none twice; null when it has no k-th.
   * By the curation (docs/frases-curadoria-2026-12-18.md): its game sentences on the topic, else its «O que defendem» ones, never one that
   * failed the cleaning rules; its lead (k, its best on the topic) first, then the rest drawn by the seed. A file with no layers: all, as before.
   */
  const quoteFor = (topic: string, u: string, k = 0): Quote | null => {
    const prog = programmeOf(u);
    if (!prog) return null;
    const mine = (byTopic.get(topic) ?? []).filter(e => e.p === prog).sort((x, y) => x.g - y.g || x.i.localeCompare(y.i));
    const games = mine.filter(e => e.c === 3);
    // Its lead on the topic (k) comes first even when it is not a game sentence (a topic outside the games has its lead in «O que defendem»).
    const lead = layered ? mine.find(e => e.k?.includes(topic) && (e.c ?? 0) >= 2) : undefined;
    const pool = !layered ? mine : games.length ? games : mine.filter(e => (e.c ?? 0) >= 2), c = lead && !pool.includes(lead) ? [lead, ...pool] : pool;
    if (k >= c.length) return null;
    const best = c.find(e => e.k?.includes(topic)), rest = c.filter(e => e !== best), h = hash(topic + '|' + u, seed);
    const e = best ? (k === 0 ? best : rest[(h + k - 1) % rest.length]) : c[(h + k) % c.length];
    return { id: e.i, q: joinBreaks(e.q.replace(/\s+/g, ' ').trim(), words), page: e.g };
  };
  /** Round k of a topic: from the second round on, the topic id carries «#k+1» so each round has its own pick (★/✕). */
  const roundOf = (t: DefTopic, theme: string, k = 0): Round => ({ topic: k ? { ...t, id: `${t.id}#${k + 1}` } : t, theme, quotes: Object.fromEntries(units.map(u => [u, quoteFor(t.id, u, k)])) as Record<string, Quote | null> });
  return { roundOf };
}
const speakersIn = (r: Round): number => Object.values(r.quotes).filter(Boolean).length;

/** Every topic with how many candidacies have something quotable on it: what act 1 shows beside each topic. */
export function topicSpeakers(def: DefFile, units: readonly string[], programmeOf: (u: string) => string | null): Record<string, number> {
  const { roundOf } = table(def, units, programmeOf, 0);
  return Object.fromEntries(def.themes.flatMap(th => th.topics.map(t => [t.id, speakersIn(roundOf(t, th.key))])));
}

/**
 * Act 1 as topics: whether `id` can be added to the picked ones now. At most `max` topics, inside at most `maxThemes` themes (the game
 * deals its cards by theme); `themeOf` maps a topic to the game's pick key of its theme (null: unknown topic).
 */
export function canPick(picked: readonly string[], id: string, themeOf: (topic: string) => string | null, max = N_ROUNDS, maxThemes = 3): boolean {
  if (picked.includes(id) || picked.length >= max) return false;
  const t = themeOf(id);
  if (!t) return false;
  return new Set([...picked.map(themeOf), t]).size <= maxThemes;
}
/** The game's theme picks of the picked topics: distinct, in the order the topics were picked (the first topic's theme first). */
export const themePicksOf = (picked: readonly string[], themeOf: (topic: string) => string | null): string[] =>
  [...new Set(picked.map(themeOf).filter((x): x is string => !!x))];

/**
 * How many rounds each topic gets: with few candidacies a round is a choice among few quotes, so a topic is played again with other
 * sentences (5 or fewer in play → 2 rounds, more → 1). Shorter since the panel of 2026-11-23 (it was 3 with 3–4 in play): a third
 * round on one topic read as padding.
 */
export const roundsPerTopic = (n: number): number => n <= 5 ? 2 : 1;

/** At most this many sentences in one round (the panel of 2026-11-23: rounds of 8 or 9 were too long to read and rank; r12: 5 still too long). */
export const MAX_QUOTES = 3;
/**
 * Rounds of at most `max` sentences: a round with more speakers keeps the `max` candidacies read least so far in the act (ties by a
 * seeded draw), so with 9 in play everyone still gets read about as often. The others are left out of that round (no key: not shown,
 * not measured); a round with `max` speakers or fewer is unchanged, silence included.
 */
export function capRounds(rounds: readonly Round[], max: number, seed: number): Round[] {
  const shown = new Map<string, number>();
  return rounds.map(r => {
    const sp = Object.keys(r.quotes).filter(u => r.quotes[u]);
    const keep = sp.length <= max ? Object.keys(r.quotes)
      : [...sp].sort((a, b) => (shown.get(a) ?? 0) - (shown.get(b) ?? 0) || hash(r.topic.id + '|' + a, seed) - hash(r.topic.id + '|' + b, seed)).slice(0, max);
    for (const u of keep) if (r.quotes[u]) shown.set(u, (shown.get(u) ?? 0) + 1);
    return keep.length === Object.keys(r.quotes).length ? r : { ...r, quotes: Object.fromEntries(keep.map(u => [u, r.quotes[u]])) as Record<string, Quote | null> };
  });
}

/** The rounds of the act for the topics the reader picked, in that order; a topic with too few candidacies to quote is left out. */

export function roundsOfTopics(def: DefFile, picked: readonly string[], units: readonly string[], programmeOf: (u: string) => string | null, seed: number, min = MIN_SPEAKERS, per = 1): Round[] {
  const { roundOf } = table(def, units, programmeOf, seed);
  // Every topic's first round, then every topic's second, …: a later round is played only while enough candidacies still have a new sentence.
  return Array.from({ length: per }, (_, k) => picked.flatMap(id => {
    const th = def.themes.find(x => x.topics.some(t => t.id === id));
    const r = th ? roundOf(th.topics.find(t => t.id === id)!, th.key, k) : null;
    return r && speakersIn(r) >= min ? [r] : [];
  })).flat();
}

/**
 * The rounds when the reader picked whole themes: `subs` are the programme themes, the first pick first; topics are dealt
 * round-robin over them, each theme's best covered topic first.
 */
export function roundsOf(def: DefFile, subs: readonly string[], units: readonly string[], programmeOf: (u: string) => string | null, seed: number, n = N_ROUNDS, min = MIN_SPEAKERS, per = 1): Round[] {
  const { roundOf } = table(def, units, programmeOf, seed);
  const queues = subs.map(s => {
    const th = def.themes.find(t => t.key === s);
    return th ? th.topics.map(t => roundOf(t, th.key)).filter(r => speakersIn(r) >= min).sort((x, y) => speakersIn(y) - speakersIn(x) || x.topic.id.localeCompare(y.topic.id)) : [];
  });
  const out: Round[] = [];
  for (let k = 0; out.length < n && queues.some(q => q.length > k); k++) {
    for (const q of queues) { if (out.length >= n) break; if (q[k]) out.push(q[k]); }
  }
  // Extra rounds of the same topics with other sentences (roundsPerTopic), after every topic's first round.
  const more = Array.from({ length: per - 1 }, (_, j) => out.map(r => roundOf(r.topic, r.theme, j + 1)).filter(r => speakersIn(r) >= min)).flat();
  return [...out, ...more];
}

/**
 * «Assinava»: for each candidacy, the quotes the reader signed out of the ones it had on the rounds played so far. A candidacy with
 * no quote on a round is not measured on it (m does not grow), so it is never pulled down for what its programme does not say.
 */
export function saidOf(rounds: readonly Round[], signed: ReadonlySet<string>, units: readonly string[], played: number = rounds.length): Record<string, Share> {
  const r: Record<string, Share> = Object.fromEntries(units.map(u => [u, { s: 0, m: 0, pct: null }]));
  for (const round of rounds.slice(0, played)) for (const u of units) {
    const q = round.quotes[u];
    if (!q) continue;
    r[u].m++; if (signed.has(q.id)) r[u].s++;
  }
  for (const u of units) r[u].pct = r[u].m ? Math.round(100 * r[u].s / r[u].m) : null;
  return r;
}
/**
 * Frente a frente's «Diz»: one topic of the reader's themes on which both have a quote of their own, a topic not played in act 2
 * first (then a played one, dealt again). Null when there is none: a candidacy with no programme is never given a quote.
 */
export function duelRound(def: DefFile, subs: readonly string[], played: ReadonlySet<string>, a: string, b: string, programmeOf: (u: string) => string | null, seed: number): Round | null {
  const two = (r: Round) => !!r.quotes[a] && !!r.quotes[b] && r.quotes[a]!.id !== r.quotes[b]!.id;
  const all = roundsOf(def, subs, [a, b], programmeOf, seed, 999, 2).filter(two);
  return all.find(r => !played.has(r.topic.id)) ?? roundsOf(def, subs, [a, b], programmeOf, seed + 1, 999, 2).filter(two)[0] ?? null;
}

/**
 * What the reader marked on one topic, by quote id: the quotes they would sign (★) and the ones they would never sign (✕), any number of
 * each, all or none (owner, 04-12-2026: «it is not voting, these phrases can be good from all the parties»). A single id is the shape of
 * journeys saved before that day, and of Frente a frente's one pick: read it through starsOf/vetosOf/markOf, never `.star` directly.
 */
export interface Pick2 { star?: string | string[]; veto?: string | string[] }
const idsOf = (x: string | string[] | undefined): string[] => x === undefined ? [] : Array.isArray(x) ? x : [x];
export const starsOf = (p: Pick2 | undefined): string[] => idsOf(p?.star);
export const vetosOf = (p: Pick2 | undefined): string[] => idsOf(p?.veto);
/** One quote's mark: +1 ★, −1 ✕, 0 none. */
export const markOf = (p: Pick2 | undefined, id: string): 1 | -1 | 0 => starsOf(p).includes(id) ? 1 : vetosOf(p).includes(id) ? -1 : 0;
/** The reader marked something on this topic (a ★ or a ✕): only then does it count. */
export const hasMark = (p: Pick2 | undefined): boolean => starsOf(p).length + vetosOf(p).length > 0;
/** A tap on one of a quote's two buttons: it sets that mark (1 ★, −1 ✕), or clears it when the quote already has it. */
export function setMark(p: Pick2 | undefined, id: string, to: 1 | -1): Pick2 | undefined {
  const had = markOf(p, id), star = starsOf(p).filter(x => x !== id), veto = vetosOf(p).filter(x => x !== id);
  if (had !== to) (to === 1 ? star : veto).push(id);
  return star.length || veto.length ? { ...(star.length ? { star } : {}), ...(veto.length ? { veto } : {}) } : undefined;
}

/**
 * «O que prometem», as a share: on each topic every quote shown is worth 2 points to its candidacy; a quote the reader would sign (★) gets 2,
 * one they would never sign (✕) gets 0, an unmarked one 1 (no opinion either way). Any number of ★ and ✕ per topic (2026-12-04). A candidacy
 * with no quote on a topic is not measured on it (m does not grow), so it is never pulled down for what its programme does not say.
 * A topic counts once the reader has marked something on it (a ★ or a ✕).
 */
export function choiceOf(rounds: readonly Round[], picks: Readonly<Record<string, Pick2>>, units: readonly string[]): Record<string, Share> {
  const r: Record<string, Share> = Object.fromEntries(units.map(u => [u, { s: 0, m: 0, pct: null }]));
  for (const round of rounds) {
    const p = picks[round.topic.id];
    if (!hasMark(p)) continue;
    for (const u of units) {
      const q = round.quotes[u];
      if (!q) continue;
      r[u].m += 2; r[u].s += 1 + markOf(p, q.id);
    }
  }
  for (const u of units) r[u].pct = r[u].m ? Math.round(100 * r[u].s / r[u].m) : null;
  return r;
}
