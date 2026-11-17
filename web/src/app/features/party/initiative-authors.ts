import { InitiativeAuthors } from '../../core/models/activity.models';
import { authorText } from '../../core/site/seo-text';

/** Every author the file gives, in full: for the receipt (it lives in core/site/seo-text.ts, which the build's prerender also reads). */
export { authorText };

/** Deputies named on a row before "e mais N" (the receipt lists them all). */
const DEPUTIES_SHOWN = 3;

/** A list of names, shortened to three then "e mais N" (a row of a list). */
export function shortNames(names: readonly string[]): string {
  return names.length <= DEPUTIES_SHOWN ? names.join(', ') : names.slice(0, DEPUTIES_SHOWN).join(', ') + ` e mais ${names.length - DEPUTIES_SHOWN}`;
}

/** The authors without the "Proposto por " prefix, shortened when many deputies are named. */
export function authorShort(a: InitiativeAuthors): string {
  if (a.groups.length || a.deputies.length <= DEPUTIES_SHOWN) return authorText(a);
  return [a.other, a.committee, shortNames(a.deputies)].filter(Boolean).join(' · ');
}

/** The same, shortened on the page when many deputies are named. */
export function authorLine(a: InitiativeAuthors): string {
  return 'Proposto por ' + authorShort(a);
}
