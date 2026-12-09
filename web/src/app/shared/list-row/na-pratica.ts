/** One line of «Na prática»: its own label («Hoje», «Com esta lei», «Diferença») when it has one, then the text. */
export interface NaPraticaLine { label: string | null; text: string }

/**
 * «Na prática» as the explanation package writes it (ia/explicacoes, `naPratica`): a first line with the person or case, then lines
 * «Hoje: …», «Com esta lei: …» (or «Se …: …»), «Diferença: …». Split into lines; a line's label is what comes before its first ": "
 * when that is short (a sentence with a colon inside it keeps its words). The words themselves are never changed.
 */
export function naPraticaLines(text: string | null | undefined): NaPraticaLine[] {
  return (text ?? '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const at = l.indexOf(': ');
    return at > 0 && at <= 40 ? { label: l.slice(0, at), text: l.slice(at + 2) } : { label: null, text: l };
  });
}
