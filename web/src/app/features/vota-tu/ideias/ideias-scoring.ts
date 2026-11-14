/**
 * «Diz e faz»: the pure rules of the game, no imports so tools/test can run them. Every number the reader sees is a
 * count of their own answers by one rule printed on the page; nothing here judges a party (docs/produto.md §2, rules 7 and 8).
 */
/** `cont`: the phrase starts in the middle of a list, so the card shows «…» before it (tools/programas/game-cards.mjs). */
export interface Pledge { id: string; party: string; theme: string; text: string; page: number; cont?: 1 }
export interface Act { id: string; party: string; theme: string; title: string; num: string; date: string; outcome: 'lei' | 'rejeitada' | 'curso'; type?: string; url?: string | null }
/** One row of data/ideias-atos.json (tools/ideias-atos.mjs): nothing is attributed to a party or a theme there. */
export interface RawAct { id: string; type: string; num: string; date: string; outcome: Act['outcome']; authors: string[]; committee: string | null; title: string; url: string | null }
/** One answer: `yes` is «a que prefiro» (a duel) or «queria que passasse» (an act); null counts nothing. */
export interface Answer { party: string; yes: boolean | null; double?: boolean }
export interface Score { s: number; m: number; pct: number | null }
/** Two anonymous phrases of two different parties on one theme: the reader picks one (or none). */
export interface Duel { id: string; theme: string; a: Pledge; b: Pledge }

/** Every party appears in this many duels in a game: the same evidence for each, against this many different parties. */
export const PHRASES_PER_PARTY = 4;
/** A party's most recent acts: at most this many that already became law, so a party with a majority does not always win the stamp. */
export const MAX_LAW_PER_PARTY = 1;
/** At most this many acts of a theme the reader did not choose, and only for a party that has one in the chosen themes. */
export const MAX_OFF_THEME = 1;
export const READABLE_WORDS = 25;
/** A «% of acts» gap is only shown when the party had at least this many points in play on acts: with 1 or 2 answers a % jumps by 50 points. */
export const MIN_GAP_POINTS = 3;
/** Among the parties' phrases of a duel, the second is the one of about the same length as the first, out of this many whole sentences in the pool. */
export const MATCH_POOL = 6;
/** The words that make an Infraestruturas e habitação phrase a housing one (the same pattern as tools/programas/game-cards.mjs; a test checks they are equal). */
export const HOUSING = /habita|arrend|\brendas?\b|inquilin|senhori|imóve|imove|\bcasas?\b|\bIMT\b|\bIMI\b|alojament|residên|condomín|\bsolo\b|urbaní|construç|reabilit|despej|hipotec|prédio|fogos|devolut|alugu|bairro/iu;
/** «habitacao» is Habitação when the text has housing words, and «infraestruturas» (transport and the rest of its committee) when it has none. */
export const refineTheme = (sub: string, text: string): string => (sub === 'habitacao' && !HOUSING.test(text) ? 'infraestruturas' : sub);
export const MAX_IMPORTANT = 3;
export const FINALISTS = 4;
export const ACTS_PER_PARTY = 3;
/** Fewer parties than this measured: nobody leaves (as the journey's own cuts). */
export const MIN_MEASURED = 3;

export const RULE_PALAVRAS = 'Duelos entre duas frases de dois partidos diferentes, sem nome, sobre o mesmo tema: escolhes a que está mais perto de ti, ou nenhuma. A frase escolhida dá um ponto ao seu partido; o outro fica sem. Cada partido entra em 4 duelos e defronta 4 partidos diferentes (sorteados), por isso nenhum tem mais frases do que outro; com 1 tema os duelos são todos desse tema, com 2 repartem-se a meio, com 3 a primeira escolha leva metade. São frases do programa eleitoral de 2025, palavra por palavra: preferimos as inteiras, e as que começam a meio de uma lista (com «…» à frente) só entram se o partido não tiver outras no tema. Frases que nomeiam um partido, o próprio ou outro, ficam de fora, porque davam a resposta. «Importa-me muito» vale dois pontos, nesse duelo, para os dois partidos. «Nenhuma das duas» não conta. Percentagem = pontos ganhos a dividir pelos pontos em jogo nos duelos em que o partido entrou. Para ordenar usamos (pontos + 1) a dividir por (pontos em jogo + 2), para que «1 de 1» não ganhe a «5 de 6». A Aliança Democrática (PSD e CDS-PP, que concorreram juntos) conta como um só partido.';
export const RULE_ATOS = 'Até 3 projetos ou propostas de lei de cada partido que ficou, as mais recentes nos teus temas, qualquer que tenha sido o resultado, mas com no máximo uma que já virou lei: quem governa tem maioria e vê mais projetos aprovados, e assim nenhum partido parece ganhar sempre. Preferimos as que se percebem sem ir ler a lei (até 25 palavras e sem citar outras leis pelo número). Se um partido tiver só 1 ou 2 nos teus temas, completamos com uma de outro tema (o cartão diz «Outro tema»); se não tiver nenhuma, fica sem propostas e só contam as frases. Os projetos de lei contam para o partido que os assina; as propostas de lei do Governo contam para a Aliança Democrática (PSD e CDS-PP), que o forma (no jogo «Quem» ficam de fora, porque lá a pergunta é qual partido escreveu a lei). Os projetos assinados por mais de um partido, e os que dizem o nome de quem os propôs, não entram. «Queria que passasse» dá um ponto ao partido que a propôs; «não sei» não conta. É uma contagem das tuas respostas, não diz se o partido cumpriu o que escreveu.';

/** Who the Government is, for the game: one coalition, counted as one party. Its bills and its parties' own bills all count for it. */
export const COALITION = { code: 'AD', authors: ['PSD', 'CDS-PP', 'Governo'] } as const;
export const MAX_TITLE_WORDS = 45;
export const GENERIC_WORDS = 6;

/** The game party an author list counts for, or null: a bill signed by several parties, or by anyone else, or by a party with no programme. */
export function gameParty(authors: readonly string[], parties: readonly string[]): string | null {
  if (!authors.length) return null;
  if (authors.every(a => (COALITION.authors as readonly string[]).includes(a))) return parties.includes(COALITION.code) ? COALITION.code : null;
  return authors.length === 1 && parties.includes(authors[0]) ? authors[0] : null;
}

/** A title that says nothing on its own («Altera o Código do Trabalho») or is a slogan with a dash, not a title. */
export const unusableTitle = (title: string): boolean =>
  (title.trim().split(/\s+/).length < GENERIC_WORDS && /^(Altera|Altera[cç][aã]o|Procede|Aprova)\b/i.test(title.trim())) || /\s[-–—]\s/.test(title);

/**
 * The acts of the game from the daily file: each one's party and theme, without those whose title gives the author away, says nothing
 * or is too long for a card. `themeOf` is the app's committee → sub-theme rule (core/themes.ts), `hidesAuthor` its plain-title check (plain-title.ts).
 */
export function buildActs(raw: readonly RawAct[], parties: readonly string[], themeOf: (committee: string | null) => string | null, hidesAuthor: (title: string, authors: string[]) => boolean): Act[] {
  const out: Act[] = [];
  for (const r of raw) {
    const party = gameParty(r.authors, parties), sub = themeOf(r.committee), theme = sub ? refineTheme(sub, r.title) : null;
    if (!party || !theme || r.title.split(/\s+/).length > MAX_TITLE_WORDS || unusableTitle(r.title) || hidesAuthor(r.title, r.authors)) continue;
    out.push({ id: r.id, party, theme, title: r.title, num: r.num, date: r.date, outcome: r.outcome, type: r.type, url: r.url });
  }
  return out;
}

/** mulberry32: a small seeded generator, so a game can be replayed and tested. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffled<T>(xs: readonly T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Who meets whom: the parties in a seeded order, each facing the next two and the two before it round a ring, so every party is in
 * exactly PHRASES_PER_PARTY duels against that many different parties (any 5 or more), in a seeded order.
 */
export function pairings(parties: readonly string[], seed: number): [string, string][] {
  const r = rng(seed), ring = shuffled(parties, r), n = ring.length, out: [string, string][] = [];
  if (n < PHRASES_PER_PARTY + 1) throw new Error(`pairings needs at least ${PHRASES_PER_PARTY + 1} parties, got ${n}`);
  for (let i = 0; i < n; i++) for (const k of [1, 2]) out.push([ring[i], ring[(i + k) % n]]);
  return shuffled(out, r);
}

/** How many duels each chosen theme gets, in the order picked: half and half for two, a half and two quarters for three. */
export function duelsPerTheme(themes: number, duels: number): number[] {
  const w = themes <= 1 ? [1] : themes === 2 ? [1, 1] : [2, 1, 1], sum = w.reduce((a, b) => a + b, 0);
  const out = w.map(x => Math.floor((x * duels) / sum));
  out[0] += duels - out.reduce((a, b) => a + b, 0);
  return out;
}

/**
 * The game's duels: each pairing gets a theme (as many duels per theme as `duelsPerTheme` says), and each side a phrase of its party in
 * that theme, never used twice, whole sentences before those that start mid-list. `missing` lists a party and theme with no phrase left
 * (its duel is dropped). Which side is A is a coin toss.
 */
export function pickDuels(all: readonly Pledge[], parties: readonly string[], themes: readonly string[], seed: number): { duels: Duel[]; missing: { party: string; theme: string }[] } {
  const r = rng(seed ^ 0x9E3779B9), pairs = pairings(parties, seed);
  const slots = shuffled(duelsPerTheme(themes.length, pairs.length).flatMap((n, i) => Array<string>(n).fill(themes[i])), r);
  const pool = new Map<string, Pledge[]>(), missing: { party: string; theme: string }[] = [];
  const len = (x: Pledge): number => x.text.trim().split(/\s+/).length;
  /** The next unused phrase of a party in a theme; with `like`, the one of about that length among the first MATCH_POOL (abstract against abstract, short against short). */
  const next = (p: string, t: string, like?: number): Pledge | null => {
    const key = `${p}|${t}`;
    if (!pool.has(key)) pool.set(key, shuffled(all.filter(x => x.party === p && x.theme === t), r).sort((x, y) => (x.cont ? 1 : 0) - (y.cont ? 1 : 0)));
    const mine = pool.get(key)!;
    if (!mine.length && !missing.some(m => m.party === p && m.theme === t)) missing.push({ party: p, theme: t });
    if (!mine.length) return null;
    if (like === undefined) return mine.shift()!;
    const head = mine.slice(0, MATCH_POOL);
    const best = head.reduce((a, b) => (Math.abs(len(b) - like) < Math.abs(len(a) - like) ? b : a));
    return mine.splice(mine.indexOf(best), 1)[0];
  };
  const duels: Duel[] = [];
  pairs.forEach(([p, q], i) => {
    const t = slots[i], x = next(p, t), y = x ? next(q, t, len(x)) : next(q, t);
    if (x && y) { const flip = r() < 0.5; duels.push({ id: `${x.id}|${y.id}`, theme: t, a: flip ? y : x, b: flip ? x : y }); }
  });
  return { duels, missing };
}

/** The two answers a duel gives: the chosen side's party gains, the other's party is in play and gains nothing; none chosen counts for neither. */
export function duelAnswers(d: Duel, choice: 'a' | 'b' | null, double: boolean): (Answer & { id: string })[] {
  const one = (p: Pledge, yes: boolean | null) => ({ id: p.id, party: p.party, yes, double: yes !== null && double });
  return choice === null ? [one(d.a, null), one(d.b, null)] : [one(d.a, choice === 'a'), one(d.b, choice === 'b')];
}

/** The newest `n` proposals of a party in the chosen themes (any outcome), newest first. */
export function pickActs(all: readonly Act[], party: string, themes: readonly string[], n = ACTS_PER_PARTY): Act[] {
  return all.filter(a => a.party === party && themes.includes(a.theme)).sort((x, y) => y.date.localeCompare(x.date) || x.id.localeCompare(y.id)).slice(0, n);
}

/** True when a bill's title can be understood without reading the law: short, and not citing other laws by their number. */
export const readable = (title: string): boolean => title.trim().split(/\s+/).length <= READABLE_WORDS && !/n\.?º\s*\d|Decreto-Lei|Decreto Legislativo/i.test(title);

/**
 * The acts a finalist shows: up to `n` in the chosen themes, newest first, those that can be understood before those that cannot, with
 * at most MAX_LAW_PER_PARTY that already became law. A party with some but fewer than `n` is topped up with up to MAX_OFF_THEME of
 * another theme (the card says so); a party with none in the chosen themes has none: it is measured on its phrases alone.
 */
export function pickActsFor(all: readonly Act[], party: string, themes: readonly string[], n = ACTS_PER_PARTY): Act[] {
  const mine = all.filter(a => a.party === party), on = (a: Act) => themes.includes(a.theme);
  const newest = (xs: Act[]) => [...xs].sort((x, y) => y.date.localeCompare(x.date) || x.id.localeCompare(y.id));
  const out: Act[] = []; let laws = 0;
  const take = (xs: Act[], max: number) => {
    let got = 0;
    for (const a of xs) {
      if (out.length >= n || got >= max) break;
      if (a.outcome === 'lei') { if (laws >= MAX_LAW_PER_PARTY) continue; laws++; }
      out.push(a); got++;
    }
  };
  take([...newest(mine.filter(a => on(a) && readable(a.title))), ...newest(mine.filter(a => on(a) && !readable(a.title)))], n);
  if (out.length) take([...newest(mine.filter(a => !on(a) && readable(a.title))), ...newest(mine.filter(a => !on(a) && !readable(a.title)))], MAX_OFF_THEME);
  return out;
}

/** Points per party: «yes» = 1 (2 when doubled), over the points in play. */
export function tally(parties: readonly string[], answers: readonly Answer[]): Record<string, Score> {
  const out: Record<string, Score> = {};
  for (const p of parties) {
    let s = 0, m = 0;
    for (const a of answers) if (a.party === p && a.yes !== null) { const w = a.double ? 2 : 1; m += w; if (a.yes) s += w; }
    out[p] = { s, m, pct: m ? Math.round((100 * s) / m) : null };
  }
  return out;
}

/**
 * What parties are ranked by: points + 1 over points in play + 2, so «1 de 1» (67) does not beat «5 de 6» (75) and a party that was skipped
 * does not win by having few answers; with many answers it is the plain share. The % shown stays the plain share. Null when nothing was in play.
 */
export function rankOf(x: Score): number | null {
  return x.m > 0 ? Math.round(((x.s + 1) / (x.m + 2)) * 1e6) / 1e6 : null;
}

/** The `n` parties that rank highest, and any tied with the last; when fewer than MIN_MEASURED are measured nobody leaves. */
export function keepTop(parties: readonly string[], sc: Record<string, Score>, n = FINALISTS): string[] {
  const measured = parties.filter(p => rankOf(sc[p]) !== null);
  if (measured.length < MIN_MEASURED || measured.length <= n) return [...parties];
  const ranked = [...measured].sort((a, b) => rankOf(sc[b])! - rankOf(sc[a])!);
  const cut = rankOf(sc[ranked[n - 1]])!;
  return ranked.filter(p => rankOf(sc[p])! >= cut);
}

/** The party or parties that rank highest, or none when nothing was measured. */
export function leaders(parties: readonly string[], sc: Record<string, Score>): string[] {
  const m = parties.filter(p => rankOf(sc[p]) !== null);
  if (!m.length) return [];
  const top = Math.max(...m.map(p => rankOf(sc[p])!));
  return m.filter(p => rankOf(sc[p]) === top);
}

/** Both measures for a party and the gap between them, in points of %. `gap` is null when either is missing. */
export function wordsAndActs(code: string, w: Record<string, Score>, a: Record<string, Score>): { words: number | null; acts: number | null; gap: number | null } {
  const x = w[code]?.pct ?? null, y = a[code]?.pct ?? null;
  return { words: x, acts: y, gap: x === null || y === null || (a[code]?.m ?? 0) < MIN_GAP_POINTS ? null : y - x };
}

/** «A, B e C». */
export function joinNames(xs: string[]): string { return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`; }

/** The fixed sentence of the result. Three or more tied parties are counted, not listed: the rows below name them. */
export function verdict(wl: string[], al: string[], name: (c: string) => string): string {
  const tie = (xs: string[]) => xs.length > 2;
  const near = (xs: string[]) => (tie(xs) ? `há um empate entre ${xs.length} partidos` : `ficaste mais perto de ${joinNames(xs.map(name))}`);
  const then = (xs: string[]) => (tie(xs) ? `um empate entre ${xs.length} partidos` : `de ${joinNames(xs.map(name))}`);
  if (!wl.length) return 'Responderam-se poucas frases para tirar uma conclusão. Tenta outra vez com mais respostas.';
  if (!al.length) return `Pelas frases, ${near(wl)}. Faltaram respostas sobre propostas.`;
  if (wl.length === al.length && wl.every(c => al.includes(c))) return `Pelas frases e pelas propostas, ${near(wl)}.`;
  return `Pelas frases, ${near(wl)}; pelas propostas, ${then(al)}.`;
}

/** The guess before the reveal: right when the guessed party is among the leaders by words. */
export function guessHit(guess: string | null, wl: readonly string[]): boolean | null {
  return guess === null || !wl.length ? null : wl.includes(guess);
}

/** The text that is shared: the result sentence, the guess and the link. Never a single answer. */
export function shareText(sentence: string, hit: boolean | null, url: string): string {
  const g = hit === null ? '' : hit ? ' Adivinhei antes de ver os nomes.' : ' Não adivinhei: enganei-me antes de ver os nomes.';
  return `Diz e faz: ${sentence}${g} E tu? ${url}`;
}

/** The order the masks come off: the furthest party first, the closest last. Unmeasured first of all. */
export function revealOrder(parties: readonly string[], sc: Record<string, Score>): string[] {
  return [...parties].sort((a, b) => (rankOf(sc[a]) ?? -1) - (rankOf(sc[b]) ?? -1) || a.localeCompare(b));
}

/** A line for a party only when its two measures really differ (15 points or more): the share of acts the reader wanted against the share of sentences chosen. */
export function gapLabel(gap: number | null): string {
  if (gap === null || Math.abs(gap) < 15) return '';
  return gap > 0 ? 'Gostaste mais das propostas no Parlamento do que das frases do programa' : 'Gostaste mais das frases do programa do que das propostas no Parlamento';
}
