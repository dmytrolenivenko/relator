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
  const n = (v: string) => out.filter(c => c.verdict === v).length;
  return n('sim') >= PER_VERDICT && n('nao') >= PER_VERDICT ? out : null;
}

/** A round: three Sim and three Não, six distinct cards, in random order. The draw is never editorial. */
export function drawRound(pool: PrimeiraCard[], shuffle: <T>(a: T[]) => T[]): PrimeiraCard[] {
  const pick = (v: string) => shuffle(pool.filter(c => c.verdict === v)).slice(0, PER_VERDICT);
  return shuffle([...pick('sim'), ...pick('nao')]);
}

/** How many answers match the card's own verdict. Read from the card, never computed from its text. */
export const scoreRound = (round: PrimeiraCard[], said: ('sim' | 'nao' | undefined)[]): number =>
  round.reduce((n, c, i) => n + (said[i] === c.verdict ? 1 : 0), 0);
