/*
 * The party pick of «Com quem jogas?», as pure maths (vota-tu-shared.ts `fieldAct` keeps the state and calls this).
 * Rule (owner, 09-12-2026, plan docs/ToDo/plano-abertura-jogos.md §3.2 rule 10): «Todos» means every candidacy is IN, so a tap on a party
 * that is in takes out ONLY that party, also while «Todos» is on. (The old rule kept only the tapped one and read as «all deselected».)
 */
export type FieldKind = 'all' | 'some' | 'draft' | 'none';
export interface FieldPick {
  /** Who is in after the tap, in `universe` order. */
  picked: string[];
  /** all = everyone; some = at least 2 but not everyone (the field is narrowed); draft = 1 (below the field's floor of 2); none = nobody yet. */
  kind: FieldKind;
}

/** What a pick of `picked.length` of `total` candidacies is. */
export function kindOf(count: number, total: number): FieldKind {
  return count >= total ? 'all' : count >= 2 ? 'some' : count === 1 ? 'draft' : 'none';
}

/** The pick after a tap on `u`: `current` is who is in now (everyone while «Todos» is on). A code outside `universe` changes nothing. */
export function tapField(universe: readonly string[], current: readonly string[], u: string): FieldPick {
  const now = universe.filter(x => current.includes(x));
  const next = !universe.includes(u) ? now : now.includes(u) ? now.filter(x => x !== u) : universe.filter(x => x === u || now.includes(x));
  return { picked: next, kind: kindOf(next.length, universe.length) };
}
