/* The home page question deck (HomeVoteComponent): pure rules, tested in tools/test/deck-rules.test.mjs. No imports. */

/** The votes the reader has not answered yet, in the order given (newest first), at most `max`. */
export function freshDeck<T extends { id: string }>(votes: T[], answered: Record<string, unknown>, max = 10): T[] {
  return votes.filter(v => !(v.id in answered)).slice(0, max);
}

/** How many of these vote dates (YYYY-MM-DD) are after the day of the reader's last visit; 0 on a first visit. */
export function newSince(dates: string[], visto: string | null): number {
  return visto ? dates.filter(d => d > visto).length : 0;
}
