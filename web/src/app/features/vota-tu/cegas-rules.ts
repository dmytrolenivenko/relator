/*
 * «Às cegas» (vota-tu-cegas.ts): the pure counting behind the result's closing sentence (plan docs/ToDo/plano-vota-tu-seis-jogos.md, step 2).
 * No DOM and no party names of its own: the caller says which candidacy an author stands for (`partyOf`: PSD and CDS-PP read AD, the Government
 * reads as the candidacy that forms it). Counts only, never percentages. tools/test/vota-tu-cegas.test.mjs pins it.
 */

/** Whether a candidacy's name is feminine in Portuguese («da AD», «dela»): the caller reads it from candidaturas.json (`fem`), never a list here. */
export type IsFem = (party: string) => boolean;
const masc: IsFem = () => false;
/** «do PS» / «da AD». */
export const ofParty = (p: string, fem: IsFem = masc): string => `${fem(p) ? 'da' : 'do'} ${p}`;
const his = (p: string, fem: IsFem): string => fem(p) ? 'dela' : 'dele';

/** How many of the reader's picks belonged to each candidacy, biggest first (a tie keeps `order`, then the name). */
export interface PickCount { party: string; n: number }

/**
 * The picks per candidacy. `picks` is one entry per author with the number of different proposals the reader chose from them (0 is ignored);
 * two authors that stand for the same candidacy (the Government and the candidacy that forms it) are added together, so the AD counts once.
 * An author with no candidacy (`partyOf` returns null) is counted under its own name.
 */
export function pickedByParty(picks: readonly { author: string; n: number }[], partyOf: (author: string) => string | null, order: readonly string[] = []): PickCount[] {
  const by = new Map<string, number>();
  for (const { author, n } of picks) { if (n > 0) { const p = partyOf(author) ?? author; by.set(p, (by.get(p) ?? 0) + n); } }
  const rank = (p: string): number => { const i = order.indexOf(p); return i < 0 ? order.length : i; };
  return [...by].map(([party, n]) => ({ party, n })).sort((a, b) => b.n - a.n || rank(a.party) - rank(b.party) || a.party.localeCompare(b.party, 'pt'));
}

/** «Escolheste 12 propostas. Eram: 5 do CH, 4 do PS, 3 do L.» (empty when nothing was picked). Plain text: the caller escapes it. */
export function pickSentence(counts: readonly PickCount[], fem: IsFem = masc): string {
  const total = counts.reduce((t, c) => t + c.n, 0);
  if (!total) return '';
  const head = `Escolheste ${total} ${total === 1 ? 'proposta' : 'propostas'}.`;
  if (counts.length === 1) return `${head} ${total === 1 ? 'Era' : 'Eram todas'} ${ofParty(counts[0].party, fem)}.`;
  return `${head} Eram: ${counts.map(c => `${c.n} ${ofParty(c.party, fem)}`).join(', ')}.`;
}

/**
 * The favourite named before playing, against what was picked: «Antes disseste PS: 4 das 12 eram dele.» Empty without a favourite or without
 * picks. `counts` is `pickedByParty`'s answer; a favourite that was not picked at all counts 0.
 */
export function favSentence(fav: string | null, counts: readonly PickCount[], fem: IsFem = masc): string {
  const total = counts.reduce((t, c) => t + c.n, 0);
  if (!fav || !total) return '';
  const n = counts.find(c => c.party === fav)?.n ?? 0, h = his(fav, fem);
  const say = total === 1 ? (n ? `a única proposta era ${h}` : `a única proposta não era ${h}`)
    : n === 0 ? `nenhuma das ${total} era ${h}`
    : n === total ? `todas as ${total} eram ${h}`
    : n === 1 ? `1 das ${total} era ${h}` : `${n} das ${total} eram ${h}`;
  return `Antes disseste ${fav}: ${say}.`;
}
