/*
 * The plain title of a law (resumos.json `plainTitle`) on a game card, as pure functions: no DOM. The card keeps the author secret until the
 * answer, so a text that names who proposed the law (a party, a group, a deputy, or «Governo» on a Government law) waits for the back of the card.
 * tools/test/vota-tu-plain-title.test.mjs pins it. The official title is never replaced: it stays behind «Título oficial».
 */

/** True when `text` would give away the law's author: a party sigla or name, a parliamentary group, a deputy, or «Governo» when the Government wrote it. */
export function namesAuthorIn(text: string, parties: { code: string; name: string }[], authors: string[]): boolean {
  const words = new Set(text.split(/[^A-Za-zÀ-ú-]+/));
  return parties.some(p => (p.code.length > 1 && words.has(p.code)) || (p.name !== '' && text.includes(p.name)))
    || /Grupo Parlamentar|d[ao]s? Deputad[ao]s?/i.test(text)
    || (authors.includes('Governo') && /\bGoverno\b/.test(text));
}

/** The plain title to show big, or null: none made, or it names the author and the card is still closed (`open` = the author is already known). */
export function titleToShow(plainTitle: string | undefined, hidesAuthor: boolean, open: boolean): string | null {
  const t = (plainTitle ?? '').trim();
  return !t || (hidesAuthor && !open) ? null : t;
}

/**
 * A law the games may deal: one whose card has something to lead with that does not name its author (the cards keep the author secret).
 * `title` = the simple title (ia/titulos.json, else the summary's `plainTitle`): when there is one it decides alone, because the card falls back
 * to it, and a title that names the author («Autorizar o Governo a…», 10 laws on 2026-12-04) means no text is safe: the card text says the same
 * and the next fallback is the official title. Without a title, the short text (resumos.json `cardText`) must not name the author.
 * A law with neither is never dealt: its card would lead with a 90-word official title. `r` = null/undefined when it has no summary.
 * A text too long to summarise (the Budget, 127 pages) is never dealt either: its card said «Texto demasiado longo para resumir» (panel, 2026-11-23).
 */
export function isPlayable(law: { auth: string }, r: { cardText?: string; plainTitle?: string; tooLong?: boolean } | null | undefined, parties: { code: string; name: string }[], title?: string): boolean {
  if (r?.tooLong) return false;
  const names = (t: string): boolean => namesAuthorIn(t, parties, law.auth.split(', '));
  const t = (title ?? r?.plainTitle ?? '').trim();
  if (t) return !names(t);
  const card = (r?.cardText ?? '').trim();
  return card !== '' && !names(card);
}
