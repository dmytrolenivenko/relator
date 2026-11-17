import { fold } from './text';

/** The legal forms the name search ignores. A copy of NAME_LEGAL_FORMS in tools/lib/constants.mjs: change both together. */
const LEGAL_FORMS = ['lda', 'sa', 'unipessoal', 'crl', 'eip', 'ep', 'epe', 'sgps'];

/**
 * The name normaliser of the search (R3), a line-for-line copy of `normaliseName` in tools/lib/base.mjs: folded (no case, no accents,
 * one space), "s.a.", "sociedade unipessoal" and "unip." dropped, then every legal form. "Alfa, Lda." and "ALFA" become the same word.
 * Apply it to the typed text and to the names alike.
 */
export function normaliseName(name: string | null | undefined): string {
  const folded = fold(String(name ?? '')).replace(/\s+/g, ' ').trim();
  const s = folded.replace(/\bs\s?\.\s?a\.?(?=\s|$|,)/g, ' ').replace(/\bsociedade unipessoal\b/g, ' ').replace(/\bunip\./g, ' ');
  return s.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(t => t && !LEGAL_FORMS.includes(t)).join(' ');
}
