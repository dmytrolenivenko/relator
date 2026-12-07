/**
 * The one way the site says "this one is above / below / about the same as the reference" (docs/design.md §7.4, "Comparisons"):
 * a sign, then the words. ▲ above, ▼ below, = about the same. Never the sign alone (colour and signs never carry meaning alone,
 * principle 3) and never a different wording per screen: Finanças rows, the opened municipality and the party page all use it.
 */
export type VsDir = 'acima' | 'abaixo' | 'perto';

const SIGN: Record<VsDir, string> = { acima: '▲', abaixo: '▼', perto: '=' };

/** "▲ acima", "▼ abaixo do Governo", "= perto": the sign, then the word, then an optional tail ("do Governo"). */
export function vsMark(dir: VsDir, tail = ''): string {
  return `${SIGN[dir]} ${dir}${tail ? ' ' + tail : ''}`;
}

/** The party page's own wording of the same three states: a sign, then the gap in points or times. */
export function vsGap(dir: VsDir, gap: string): string {
  return `${SIGN[dir]} ${gap}`;
}
