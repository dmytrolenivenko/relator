export interface Ranked<T> {
  item: T;
  value: number | null;
  /** 1-based; equal values share it ("1, 2, 2, 4"). null = no value, listed last. */
  pos: number | null;
}

/** Highest first. Ties keep the input order; a missing value goes last, never counted as 0. */
export function rank<T>(items: T[], value: (x: T) => number | null): Ranked<T>[] {
  const withValue = items.map(item => ({ item, value: value(item) }));
  const known = withValue.filter(x => x.value !== null).sort((a, b) => (b.value as number) - (a.value as number));
  const out: Ranked<T>[] = known.map((x, i) => ({ ...x, pos: i + 1 }));
  out.forEach((x, i) => { if (i > 0 && x.value === out[i - 1].value) x.pos = out[i - 1].pos; });
  return [...out, ...withValue.filter(x => x.value === null).map(x => ({ ...x, pos: null }))];
}
