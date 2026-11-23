/**
 * «Diz e faz» (Máscaras Fora, plan §10), the pure rules, no imports so tools/test can run them: the eight duels of programme quotes
 * (every candidacy in exactly two), the four finalists, the up to six duels of bills among them, the two bars (Diz and Faz) and the
 * order the masks fall in. Every number the reader sees is a count of their own answers by a rule printed on the page; nothing here
 * judges a party (docs/produto.md §2, rules 7 and 8). Places are by candidacy (AD once): who owns a bill is `ownerOf`, the caller's
 * `candOfAuthors` (candidaturas.ts). Tests: tools/test/ideias-*.test.mjs.
 */
/** `cont`: the quote starts in the middle of a list, so the card shows it with a capital first letter (display only); `play`: it may be dealt (tools/programas/game-cards.mjs `playBlock`); `list`: a list item that reads on its own and may be dealt (rule B). */
export interface Pledge { id: string; party: string; theme: string; text: string; page: number; cont?: 1; play?: 1; list?: 1 }
/**
 * One bill of the game. `by` = who signed it as the file names them («Governo», «PSD», «CDS-PP», «PSD e CDS-PP»), `kind` = for a candidacy that
 * forms the Government, a bill of the Government or one of its own groups. `lead` is the short text the card leads with and `ai` says whether it is AI text.
 */
export interface Act { id: string; party: string; theme: string; title: string; num: string; date: string; outcome: 'lei' | 'rejeitada' | 'curso'; type?: string; url?: string | null; by: string; kind: 'own' | 'gov'; lead: string; ai: boolean }
/** One row of data/ideias-atos.json (tools/ideias-atos.mjs): nothing is attributed to a party or a theme there. */
export interface RawAct { id: string; type: string; num: string; date: string; outcome: Act['outcome']; authors: string[]; committee: string | null; title: string; url: string | null }
/** One answer: `yes` is «a que prefiro» (a duel of quotes or of bills); null counts nothing. */
export interface Answer { party: string; yes: boolean | null; double?: boolean }
export interface Score { s: number; m: number; pct: number | null }
/** Two anonymous quotes of two different candidacies on one theme: the reader picks one (or none). */
export interface Duel { id: string; theme: string; a: Pledge; b: Pledge }
/** Two anonymous bills of two of the four finalists: `same` = on the same sub-theme, `other` = at least one is from outside the reader's themes («Outro tema»). */
export interface FazDuel { id: string; a: Act; b: Act; same: boolean; other: boolean }

/** Every candidacy is in this many duels of quotes, against this many different candidacies (as many as there are; with 3 or 4 playing, some meet twice). Even. */
export const PHRASES_PER_PARTY = 4;
/** «Importa-me muito» doubles a duel: at most this many in a game. */
export const MAX_IMPORTANT = 3;
/** The masks that go on to the bills; every pair of them meets this many times there, so each plays (FINALISTS − 1) × FAZ_ROUNDS duels of bills. */
export const FINALISTS = 4;
export const FAZ_ROUNDS = 2;
export const FAZ_PER_FINALIST = (FINALISTS - 1) * FAZ_ROUNDS;
/** A candidacy's bills: at most this many that already became law (who governs has a majority), and at most this many from outside the reader's themes. */
export const MAX_LAW_PER_PARTY = 2;
export const MAX_OFF_THEME = 1;
export const READABLE_WORDS = 25;
/** Among the candidacies' quotes of a duel, the second is the one of about the same length as the first, out of this many whole sentences in the pool. */
export const MATCH_POOL = 6;
/** The words that make an Infraestruturas e habitação phrase a housing one (the same pattern as tools/programas/game-cards.mjs; a test checks they are equal). */
export const HOUSING = /habita|arrend|\brendas?\b|inquilin|senhori|imóve|imove|\bcasas?\b|\bIMT\b|\bIMI\b|alojamentos? (?:local|locais|estudantil|estudantis|acess[ií]vel|a custos)|residên|condomín|solos? urbanos?|urbaní|reabilit|despej|hipotec|prédio|fogos|devolut|alugu|bairro/iu;
/** «habitacao» is Habitação when the text has housing words, and «infraestruturas» (transport and the rest of its committee) when it has none. */
export const refineTheme = (sub: string, text: string): string => (sub === 'habitacao' && !HOUSING.test(text) ? 'infraestruturas' : sub);

export const RULE_PALAVRAS = 'Ato 1: até dezasseis duelos entre duas frases de duas candidaturas diferentes, sem nome, sobre o mesmo tema: escolhes a que está mais perto de ti, ou nenhuma. A frase escolhida dá um ponto à sua candidatura; a outra fica sem. Cada candidatura que joga entra em 4 duelos e defronta 4 candidaturas diferentes (sorteadas; se jogarem só 3 ou 4, algumas encontram-se duas vezes, e com 2 encontram-se sempre), por isso nenhuma tem mais frases do que outra; com 2 temas os duelos repartem-se a meio, com 3 o primeiro leva metade. São frases do programa eleitoral de 2025, palavra por palavra: só entram frases inteiras (de 8 a 22 palavras, que se percebem sem o parágrafo à volta) e itens de lista que se leem sozinhos (vinham de uma lista e aparecem com maiúscula inicial: as palavras são as do programa). Um tema só aparece se pelo menos 5 das 8 candidaturas tiverem 6 frases nele; a que tiver menos não joga os duelos desse tema («não jogou neste tema») e não perde por isso: conta só o que jogou. Se nenhum dos teus temas lhe serve, fica de fora do jogo e nunca é a mais perto. Frases que nomeiam um partido, o próprio ou outro, ficam de fora, porque davam a resposta. «Importa-me muito» (no máximo 3) vale dois pontos, nesse duelo, para as duas candidaturas. «Nenhuma das duas» não conta. Para ordenar usamos (pontos + 1) a dividir por (pontos em jogo + 2), para que «1 de 1» não ganhe a «5 de 6». O PSD e o CDS-PP concorreram juntos (AD) e contam como uma só candidatura: o programa é um só. Cada candidatura ocupa um lugar.';
export const RULE_ATOS = 'Ato 2: todas as candidaturas jogam, ninguém fica de fora pelas frases. Com 5 ou mais, cada uma joga 2 duelos entre propostas de lei, com as duas vizinhas de um anel sorteado; com 4, jogam 12 duelos, seis cada uma (cada par encontra-se duas vezes); com 2 ou 3, encontram-se mais vezes, para cada uma ter também seis. Cada lado é uma proposta ou um projeto de lei que essa candidatura assinou, sobre o mesmo tema quando há, sem o nome e sem o resultado (o resultado aparece depois de escolheres). Escolhes a que preferias que passasse, ou nenhuma: a escolhida «queria-se», a outra «não». Cada candidatura mostra no máximo duas que já viraram lei: quem governa tem maioria e vê mais projetos aprovados, e assim nenhuma parece ganhar sempre. Se faltar uma sobre o tema, completamos com uma de outro tema (o cartão diz «Outro tema»). As propostas do Governo contam para a AD (PSD e CDS-PP), que o forma; ficam de fora o Orçamento do Estado e as que dizem «Governo» no título. Os projetos assinados por mais de uma candidatura não entram. É uma contagem das tuas respostas, não diz se alguém cumpriu o que escreveu: as frases e as propostas só se ligam pelo tema. O JPP não publicou um programa nacional em 2025 e por isso não joga.';
export const RULE_ORDEM = 'As máscaras caem da mais longe para a mais perto de ti. A ordem é a das frases e das propostas juntas: (pontos + 1) a dividir por (pontos em jogo + 2). Cada candidatura tem poucas respostas (4 duelos de frases e, as quatro finalistas, 6 de propostas), por isso mostramos contagens e não percentagens.';

export const MAX_TITLE_WORDS = 45;
export const GENERIC_WORDS = 6;
/** The State Budget and the Grandes Opções: nobody can answer «querias isto?» about a whole budget. */
export const isBudget = (title: string): boolean => /Orçamento do Estado|Grandes Opções/i.test(title);

/** A title that says nothing on its own («Altera o Código do Trabalho») or is a slogan with a dash, not a title. */
export const unusableTitle = (title: string): boolean =>
  (title.trim().split(/\s+/).length < GENERIC_WORDS && /^(Altera|Altera[cç][aã]o|Procede|Aprova)\b/i.test(title.trim())) || /\s[-–—]\s/.test(title);
/** True when a bill's title can be understood without reading the law: short, and not citing other laws by their number. */
export const readable = (title: string): boolean => title.trim().split(/\s+/).length <= READABLE_WORDS && !/n\.?º\s*\d|Decreto-Lei|Decreto Legislativo/i.test(title);

/**
 * The bills of the game from the daily file: each one's candidacy (`ownerOf`: the Government's bill is the Government candidacy's) and theme,
 * without the State Budget, without a Government bill whose title says «Governo» (it would give the author away), without one that has no short
 * text to lead with. `themeOf` is the app's committee → sub-theme rule (core/site/themes.ts); `leadOf` the short text (cardText, else plainTitle, else a readable title).
 */
export function buildActs(raw: readonly RawAct[], ownerOf: (authors: readonly string[]) => string | null, themeOf: (committee: string | null) => string | null,
  leadOf: (r: RawAct) => { text: string; ai: boolean } | null): Act[] {
  const out: Act[] = [];
  for (const r of raw) {
    const party = ownerOf(r.authors), sub = themeOf(r.committee), theme = sub ? refineTheme(sub, r.title) : null, gov = r.authors.includes('Governo');
    if (!party || !theme || isBudget(r.title) || (gov && /\bGoverno\b/.test(r.title))) continue;
    const lead = leadOf(r);
    if (!lead || !lead.text.trim()) continue;
    out.push({ id: r.id, party, theme, title: r.title, num: r.num, date: r.date, outcome: r.outcome, type: r.type, url: r.url, by: gov ? 'Governo' : r.authors.join(' e '), kind: gov ? 'gov' : 'own', lead: lead.text.trim(), ai: lead.ai });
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
 * Who meets whom: the candidacies in a seeded ring, each facing the next one, then the one after (PHRASES_PER_PARTY / 2 steps round the
 * ring), so every one is in exactly PHRASES_PER_PARTY duels, against that many different candidacies when there are more than that (with 3 or 4
 * some pairs meet twice; two meet every time), in a seeded order. One or none: no duel.
 */
export function pairings(parties: readonly string[], seed: number): [string, string][] {
  const r = rng(seed), ring = shuffled(parties, r), n = ring.length;
  if (n < 2) return [];
  if (n === 2) return Array.from({ length: PHRASES_PER_PARTY }, (): [string, string] => [ring[0], ring[1]]);
  const out: [string, string][] = [];
  for (let step = 1; step <= PHRASES_PER_PARTY / 2; step++) ring.forEach((c, i) => out.push([c, ring[(i + step) % n]]));
  return shuffled(out, r);
}

/** How many duels each chosen theme gets, in the order picked: half and half for two, a half and two quarters for three. */
export function duelsPerTheme(themes: number, duels: number): number[] {
  const w = themes <= 1 ? [1] : themes === 2 ? [1, 1] : [2, 1, 1], sum = w.reduce((a, b) => a + b, 0);
  const out = w.map(x => Math.floor((x * duels) / sum));
  out[0] += duels - out.reduce((a, b) => a + b, 0);
  return out;
}

/** Fewer players than this and the reader's themes are not offered together (the screen says so): a duel needs two. The reader may play with only two («Com quem jogas?»). */
export const MIN_PLAYERS = 2;
/** Theme → the candidacies that sit out its duels (thin in it: tools/programas/game-cards.mjs `sitsOut`); a candidacy not listed plays. */
export type SitsOut = Readonly<Record<string, readonly string[]>>;
/** The candidacies that play at least one of the reader's themes, in the order given: the others sit the whole game out. */
export function playersOf(parties: readonly string[], themes: readonly string[], sitsOut: SitsOut = {}): string[] {
  return parties.filter(p => themes.some(t => !(sitsOut[t] ?? []).includes(p)));
}

/**
 * The game's duels of quotes. The candidacies that play (`playersOf`) stand in a seeded ring, each facing the next, so each is in exactly PHRASES_PER_PARTY
 * duels against that many different ones (rule D: with fewer than 8 playing there are fewer duels, never fewer duels for one of them). Each duel gets a theme that BOTH
 * sides play (`sitsOut`), as many duels per theme as `duelsPerTheme` says when the ring allows it (the ring is redrawn, seeded, until it does; otherwise the
 * nearest fit), and each side a quote of its candidacy in that theme that the cards file marks `play`, never used twice. `missing` lists a candidacy and theme with
 * no quote left (its duel is dropped); `outOfGame` the candidacies that play none of the themes. Which side is A is a coin toss.
 */
export function pickDuels(all: readonly Pledge[], parties: readonly string[], themes: readonly string[], seed: number, sitsOut: SitsOut = {}): { duels: Duel[]; missing: { party: string; theme: string }[]; outOfGame: string[] } {
  const r = rng(seed ^ 0x9E3779B9), players = playersOf(parties, themes, sitsOut), outOfGame = parties.filter(p => !players.includes(p));
  const plays = (p: string, t: string): boolean => !(sitsOut[t] ?? []).includes(p);
  const wanted = (n: number): string[] => duelsPerTheme(themes.length, n).flatMap((k, i) => Array<string>(k).fill(themes[i]));
  /** Themes for the pairs: the exact slots by backtracking, in the order of a seeded shuffle; null when no assignment keeps every side playing its theme. */
  const assign = (pairs: [string, string][], slots: string[]): string[] | null => {
    const left = [...slots], out: string[] = [];
    const go = (i: number): boolean => {
      if (i === pairs.length) return true;
      for (const t of [...new Set(left)]) {
        if (!plays(pairs[i][0], t) || !plays(pairs[i][1], t)) continue;
        left.splice(left.indexOf(t), 1); out[i] = t;
        if (go(i + 1)) return true;
        left.push(t);
      }
      return false;
    };
    return go(0) ? out : null;
  };
  let pairs: [string, string][] = [], slots: string[] = [];
  for (let attempt = 0; attempt < 200; attempt++) {
    pairs = pairings(players, seed + attempt * 7919);
    const got = assign(pairs, shuffled(wanted(pairs.length), r));
    if (got) { slots = got; break; }
    slots = [];
  }
  if (!slots.length && pairs.length) {
    // No ring fits the exact split: each duel takes any theme both sides play (the least used first); a duel with none is dropped.
    const used = new Map<string, number>(themes.map(t => [t, 0]));
    pairs = pairings(players, seed);
    slots = pairs.map(([x, y]) => { const ok = themes.filter(t => plays(x, t) && plays(y, t)).sort((u, v) => used.get(u)! - used.get(v)!)[0] ?? ''; if (ok) used.set(ok, used.get(ok)! + 1); return ok; });
  }
  const pool = new Map<string, Pledge[]>(), missing: { party: string; theme: string }[] = [];
  const len = (x: Pledge): number => x.text.trim().split(/\s+/).length;
  /** The next unused quote of a candidacy in a theme; with `like`, the one of about that length among the first MATCH_POOL (abstract against abstract, short against short). */
  const next = (p: string, t: string, like?: number): Pledge | null => {
    const key = `${p}|${t}`;
    if (!pool.has(key)) pool.set(key, shuffled(all.filter(x => x.party === p && x.theme === t && x.play), r));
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
    const t = slots[i];
    if (!t) return;
    const x = next(p, t), y = x ? next(q, t, len(x)) : next(q, t);
    if (x && y) { const flip = r() < 0.5; duels.push({ id: `${x.id}|${y.id}`, theme: t, a: flip ? y : x, b: flip ? x : y }); }
  });
  return { duels, missing, outOfGame };
}

/** The two answers a duel gives: the chosen side's candidacy gains, the other's is in play and gains nothing; none chosen counts for neither. Quotes and bills alike. */
export function duelAnswers(d: { a: { id: string; party: string }; b: { id: string; party: string } }, choice: 'a' | 'b' | null, double: boolean): (Answer & { id: string })[] {
  const one = (p: { id: string; party: string }, yes: boolean | null) => ({ id: p.id, party: p.party, yes, double: yes !== null && double });
  return choice === null ? [one(d.a, null), one(d.b, null)] : [one(d.a, choice === 'a'), one(d.b, choice === 'b')];
}

/** Points per candidacy: «yes» = 1 (2 when doubled), over the points in play. */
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
 * What candidacies are ranked by: points + 1 over points in play + 2, so «1 de 1» (67) does not beat «5 de 6» (75) and one that was skipped
 * does not win by having few answers (scoring.ts `rankKey`, the same). Null when nothing was in play.
 */
export function rankOf(x: Score): number | null {
  return x.m > 0 ? Math.round(((x.s + 1) / (x.m + 2)) * 1e6) / 1e6 : null;
}

/**
 * The finalists: the `n` candidacies that rank highest by quotes (`rankOf`), ties and the unmeasured settled by a seeded coin, never by name.
 * Fewer candidacies than `n`: all of them.
 */
export function finalistsOf(parties: readonly string[], w: Record<string, Score>, seed: number, n = FINALISTS): string[] {
  const r = rng(seed ^ 0x51ED270B), coin = new Map(parties.map(p => [p, r()]));
  return [...parties].sort((a, b) => (rankOf(w[b]) ?? -1) - (rankOf(w[a]) ?? -1) || coin.get(a)! - coin.get(b)!).slice(0, n);
}

/**
 * The duels of bills among the finalists (with more than FINALISTS playing: a ring, 2 duels each): every pair meets FAZ_ROUNDS times (4 finalists, 12 duels, 6 each), all pairs once before any meets again. Each side is a bill its candidacy signed, never used
 * twice, at most MAX_LAW_PER_PARTY that already became law per candidacy; the same sub-theme when it can be, the reader's themes before any other,
 * the newest first; a candidacy that forms the Government alternates its own bills and the Government's. A pair with no bill on one side
 * is dropped, and a candidacy with no bill at all sits out («sem propostas»).
 */
export function fazDuels(finalists: readonly string[], acts: readonly Act[], themes: readonly string[], seed: number): FazDuel[] {
  const r = rng(seed ^ 0x2545F491), used = new Set<string>(), laws = new Map<string, number>(), taken = new Map<string, number>();
  const once: [string, string][] = [];
  for (let i = 0; i < finalists.length; i++) for (let j = i + 1; j < finalists.length; j++) once.push([finalists[i], finalists[j]]);
  // With fewer than FINALISTS (the reader played with 2 or 3), the pairs meet more often, so each still plays FAZ_PER_FINALIST duels.
  const rounds = finalists.length >= FINALISTS ? FAZ_ROUNDS : Math.ceil(FAZ_PER_FINALIST / Math.max(1, finalists.length - 1));
  // More than FINALISTS play (2026-11-23, panel: a party judged on 3 phrases never reached the bills): nobody is cut, and the candidacies stand in a seeded ring, each meeting its two neighbours, so each plays 2 duels of bills.
  const ring = finalists.length > FINALISTS, ord = ring ? shuffled([...finalists], r) : [];
  const pairs = ring ? ord.map((c, i) => [c, ord[(i + 1) % ord.length]] as [string, string]) : Array.from({ length: rounds }, () => shuffled(once, r)).flat();
  const rank = (a: Act): number => (themes.includes(a.theme) ? 0 : 1);
  const newest = (x: Act, y: Act): number => y.date.localeCompare(x.date) || y.id.localeCompare(x.id);
  const free = (c: string): Act[] => acts.filter(a => a.party === c && !used.has(a.id) && !(a.outcome === 'lei' && (laws.get(c) ?? 0) >= MAX_LAW_PER_PARTY));
  /** The best few bills of a candidacy to start from: own and Government alternate, then reader's themes, then newest. */
  const best = (c: string, only?: string): Act[] => {
    const turn = (taken.get(c) ?? 0) % 2 === 0 ? 'own' : 'gov', mine = free(c).filter(a => only === undefined || a.theme === only);
    return mine.sort((x, y) => rank(x) - rank(y) || (x.kind === turn ? 0 : 1) - (y.kind === turn ? 0 : 1) || newest(x, y));
  };
  const out: FazDuel[] = [];
  for (const [x, y] of pairs) {
    // A bill of x with a bill of y on the same theme, the best by rank; else the best of each. A third side of the same theme beats a better rank.
    let pick: { a: Act; b: Act; same: boolean; score: number } | null = null;
    for (const a of best(x).slice(0, 12)) {
      const mate = best(y, a.theme)[0];
      if (mate) { const score = rank(a) + rank(mate); if (!pick || !pick.same || score < pick.score) pick = { a, b: mate, same: true, score }; }
    }
    if (!pick) { const a = best(x)[0], b = best(y)[0]; if (a && b) pick = { a, b, same: a.theme === b.theme, score: rank(a) + rank(b) }; }
    if (!pick) continue;
    for (const [a, c] of [[pick.a, x], [pick.b, y]] as [Act, string][]) { used.add(a.id); taken.set(c, (taken.get(c) ?? 0) + 1); if (a.outcome === 'lei') laws.set(c, (laws.get(c) ?? 0) + 1); }
    const flip = r() < 0.5, a = flip ? pick.b : pick.a, b = flip ? pick.a : pick.b;
    out.push({ id: `${a.id}|${b.id}`, a, b, same: pick.same, other: rank(pick.a) === 1 || rank(pick.b) === 1 });
  }
  return out;
}

/** One candidacy's standing at the end: its two counts (quotes, bills), both added up, and the key it ranks by (null when nothing was in play). */
export interface Standing { code: string; diz: Score; faz: Score; all: Score; key: number | null }

/**
 * The masks in the order they fall: the furthest first, the closest last. A candidacy is ranked by its quotes and its bills added up (`rankOf` of the
 * sum); equal ones by quotes, then by bills, then by the seeded mask order (`order`), never by name. Unmeasured first of all.
 */
export function standings(parties: readonly string[], diz: Record<string, Score>, faz: Record<string, Score>, order: readonly string[]): Standing[] {
  const zero: Score = { s: 0, m: 0, pct: null };
  const rows = parties.map(code => {
    const d = diz[code] ?? zero, f = faz[code] ?? zero, m = d.m + f.m, all: Score = { s: d.s + f.s, m, pct: m ? Math.round((100 * (d.s + f.s)) / m) : null };
    return { code, diz: d, faz: f, all, key: rankOf(all) };
  });
  const at = (c: string): number => { const i = order.indexOf(c); return i < 0 ? order.length : i; };
  return rows.sort((a, b) => (a.key ?? -1) - (b.key ?? -1) || (rankOf(a.diz) ?? -1) - (rankOf(b.diz) ?? -1) || (rankOf(a.faz) ?? -1) - (rankOf(b.faz) ?? -1) || at(b.code) - at(a.code));
}

/** The closest candidacy or candidacies: those that match the last one on every key (quotes, bills, both added up); a real tie, told as one. Empty when nothing was measured. */
export function closest(st: readonly Standing[]): string[] {
  const top = st[st.length - 1];
  if (!top || top.key === null) return [];
  return st.filter(x => x.key === top.key && rankOf(x.diz) === rankOf(top.diz) && rankOf(x.faz) === rankOf(top.faz)).map(x => x.code);
}

const outOf = (x: Score): string => `${x.s} de ${x.m}`;
const ratio = (x: Score): number => (x.m ? x.s / x.m : 0);
/**
 * The sentence for the closest, counts only: «O que escreveu ficou perto de ti (3 de 4); o que propôs, menos (1 de 3).» or «Diz e faz: perto de ti nas duas
 * (…).». «Perto» is half or more of the points in play; a gap under 15 points is the same on both.
 */
export function closeSentence(dz: Score, fz: Score): string {
  if (!dz.m && !fz.m) return 'Faltaram respostas para tirar uma conclusão.';
  if (!fz.m) return `O que escreveu ficou perto de ti (${outOf(dz)}). Sem propostas respondidas: só contam as frases.`;
  if (!dz.m) return `O que propôs ficou perto de ti (${outOf(fz)}). Sem frases aplaudidas: só contam as propostas.`;
  const gap = ratio(dz) - ratio(fz);
  if (Math.max(ratio(dz), ratio(fz)) < 0.5) return `Foi a mais perto, mas pouco: ${outOf(dz)} nas frases e ${outOf(fz)} nas propostas.`;
  if (Math.abs(gap) < 0.15) return `Diz e faz: perto de ti nas duas (${outOf(dz)} nas frases, ${outOf(fz)} nas propostas).`;
  return gap > 0 ? `O que escreveu ficou perto de ti (${outOf(dz)}); o que propôs, menos (${outOf(fz)}).` : `O que propôs ficou mais perto de ti (${outOf(fz)}) do que o que escreveu (${outOf(dz)}).`;
}

/** «A, B e C». */
export function joinNames(xs: string[]): string { return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`; }

/** The bet before the masks fall: right when the candidacy guessed is among the closest, null without a guess or a result. */
export function guessHit(guess: string | null, near: readonly string[]): boolean | null {
  return guess === null || !near.length ? null : near.includes(guess);
}

/** The text that is shared: the result line, the bet and the link. Never a single answer. */
export function shareText(sentence: string, hit: boolean | null, url: string): string {
  const g = hit === null ? '' : hit ? ' Apostei antes de caírem as máscaras e acertei.' : ' Apostei antes de caírem as máscaras e enganei-me.';
  return `Diz e faz: ${sentence}${g} E tu? ${url}`;
}

/**
 * «Isto disse → isto propôs»: for one candidacy, a quote the reader applauded (a «muito» one first, then the order of the game) with up to `n` of its bills on
 * the same theme (the ones from the bills round first, then the newest). The link is the theme and nothing else: it never says a bill fulfils a promise. Null when
 * no applauded quote has a bill of the same theme.
 */
export function saidAndDid(code: string, applauded: readonly { p: Pledge; double: boolean }[], acts: readonly Act[], shownIds: ReadonlySet<string>, n = 2): { quote: Pledge; acts: Act[] } | null {
  const mine = applauded.filter(x => x.p.party === code).sort((x, y) => Number(y.double) - Number(x.double));
  for (const { p } of mine) {
    const bills = acts.filter(a => a.party === code && a.theme === p.theme).sort((x, y) => Number(shownIds.has(y.id)) - Number(shownIds.has(x.id)) || y.date.localeCompare(x.date) || y.id.localeCompare(x.id)).slice(0, n);
    if (bills.length) return { quote: p, acts: bills };
  }
  return null;
}
