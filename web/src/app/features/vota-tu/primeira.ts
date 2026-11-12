/*
 * «Posso votar?» (Vota tu): the pure half. Reads primeira-vez.json (tools/primeira-vez.mjs) into swipe cards and draws a round.
 * No imports, so tools/test/vota-tu-primeira.test.mjs runs it as it is. Nothing here writes a question or an answer: every card
 * is one official CNE question and its official answer, word for word, with the verdict the file carries («Sim» or «Não»).
 */

export interface PrimeiraCard {
  id: string;
  /** The CNE question, word for word. */
  q: string;
  /** The CNE answer, word for word (lines kept). */
  a: string;
  /** Read from the file (the answer's first word), never worked out here. */
  verdict: 'sim' | 'nao';
  /** The CNE page, https://www.cne.pt/ only. */
  url: string;
  /** The day the page was read (AAAA-MM-DD), from the card's own receipt. */
  verified: string;
}

/** Six cards a round, three Sim and three Não, so nobody scores by swiping one way. */
export const ROUND = 6;
export const PER_VERDICT = 3;
/** Shown when the file is missing: the CNE's own FAQ index, never a question of ours. */
export const CNE_FAQ_FALLBACK = 'https://www.cne.pt/content/perguntas-frequentes-tema-eleicao-0';
const OFFICIAL = 'https://www.cne.pt/';

/**
 * Which cards count for the score. A rule on the text, never a hand-picked list: the CNE answer opens with «Sim» or «Não», its first
 * words do not make it conditional («Não, se estiver no interior…», «Sim, em eleições para…»), and the question is not two questions
 * («…Posso votar antecipadamente? O que devo fazer e em que prazo?»). The rest are shown after the round, in «Para ler», without points.
 */
export const isScored = (c: { q: string; a: string }): boolean =>
  /^(Sim|Não)(\.|\n|, (?!se\b|em\b))/.test(c.a) && !/\b(O que|Em que|Como|Quando|Onde)\b/.test(c.q);

/** The answer's first sentence and the rest, word for word. A stop is a sentence end only before a space and a capital letter (or at the end): «www.eportugal», «13.º» and «n.º 2» are not. */
export function splitAnswer(a: string): { head: string; rest: string } {
  const m = a.match(/^([\s\S]*?[.!?])(?=\s+[A-ZÀ-Ú]|\s*$)\s*([\s\S]*)$/);
  return m ? { head: m[1].replace(/\n/g, ' '), rest: m[2].trim() } : { head: a, rest: '' };
}

/** The queue: six dots and the urn. A right answer moves you up one place (the dot ahead steps back); from the last place you go into the urn. A wrong one moves nothing. */
export const LANE = 6;
export interface Lane { order: string[]; urn: boolean }
export const startLane = (): Lane => ({ order: ['me', 'o1', 'o2', 'o3', 'o4', 'o5'], urn: false });
export function stepUp(l: Lane): Lane {
  if (l.urn) return l;
  const s = l.order.indexOf('me');
  if (s >= LANE - 1) return { order: l.order, urn: true };
  const o = [...l.order]; [o[s], o[s + 1]] = [o[s + 1], o[s]];
  return { order: o, urn: false };
}

const str = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/**
 * The cards of a primeira-vez.json, or null when a round cannot be drawn (not the file's shape, or fewer than three of either verdict).
 * A card that is not whole (no text, an unknown verdict, a link that is not the CNE's, a receipt the file does not carry) is left out.
 */
export function readPrimeira(raw: unknown): PrimeiraCard[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const f = raw as { sources?: unknown; cards?: unknown };
  if (!Array.isArray(f.cards) || !Array.isArray(f.sources)) return null;
  const day = new Map<string, string>();
  for (const s of f.sources as Record<string, unknown>[]) {
    if (s && str(s['id']) && str(s['fetchedAt']) && /^\d{4}-\d{2}-\d{2}/.test(s['fetchedAt'])) day.set(s['id'], s['fetchedAt'].slice(0, 10));
  }
  const out: PrimeiraCard[] = [];
  for (const c of f.cards as Record<string, unknown>[]) {
    const src = (c?.['src'] ?? null) as Record<string, unknown> | null;
    const verified = src && str(src['source']) ? day.get(src['source']) : undefined;
    const verdict = c?.['verdict'];
    if (!c || !str(c['id']) || !str(c['q']) || !str(c['a']) || (verdict !== 'sim' && verdict !== 'nao')) continue;
    if (!str(c['url']) || !c['url'].startsWith(OFFICIAL) || !verified) continue;
    out.push({ id: c['id'], q: c['q'], a: c['a'], verdict, url: c['url'], verified });
  }
  const n = (v: string) => out.filter(c => c.verdict === v && isScored(c)).length;
  return n('sim') >= PER_VERDICT && n('nao') >= PER_VERDICT ? out : null;
}

/** A round: three Sim and three Não among the scored cards, six distinct cards, in random order. The draw is never editorial. */
export function drawRound(pool: PrimeiraCard[], shuffle: <T>(a: T[]) => T[]): PrimeiraCard[] {
  const pick = (v: string) => shuffle(pool.filter(c => c.verdict === v && isScored(c))).slice(0, PER_VERDICT);
  return shuffle([...pick('sim'), ...pick('nao')]);
}

/** How many answers match the card's own verdict. Read from the card, never computed from its text. */
export const scoreRound = (round: PrimeiraCard[], said: ('sim' | 'nao' | undefined)[]): number =>
  round.reduce((n, c, i) => n + (said[i] === c.verdict ? 1 : 0), 0);

/** The cards without points, for the «Para ler» list: the CNE's answer depends on the case. */
export const unscoredOf = (pool: PrimeiraCard[]): PrimeiraCard[] => pool.filter(c => !isScored(c));
