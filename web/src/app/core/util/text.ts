/** Search text without case or accents: "habitacao" finds "habitação". */
export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** An electoral district as Portuguese says it after "círculo": "do Porto", "dos Açores", "da Madeira", "de Lisboa". */
export const circleOf = (name: string): string => {
  const art: Record<string, string> = { 'Porto': 'do', 'Açores': 'dos', 'Madeira': 'da', 'Europa': 'da', 'Guarda': 'da' };
  return `${art[name] ?? 'de'} ${name}`;
};

/**
 * A programme sentence as a page shows it (owner 21-12-2026: «why do some start with a small letter?»). The stored quote stays the
 * party's words, character for character; only the display changes: a list item's first letter capitalised («aumento do salário mínimo…»
 * → «Aumento…»), a bullet dash the PDF left at the start dropped («- Renegociação…»), a space before a comma or stop removed.
 */
export const showQuote = (q: string): string => {
  const t = q.trim().replace(/^[-–•·▪]\s+/u, '').replace(/\s+([,.;:!?])(?=\s|$)/gu, '$1');
  return t.replace(/^(\P{L}*)(\p{Ll})/u, (_, pre: string, c: string) => pre + c.toUpperCase());
};
