import { InitiativeAuthors } from '../../core/models/activity.models';
import { authorText } from '../../core/seo-text';

/** Every author the file gives, in full: for the receipt (it lives in core/seo-text.ts, which the build's prerender also reads). */
export { authorText };

/** Deputies named on a row before "e mais N" (the receipt lists them all). */
const DEPUTIES_SHOWN = 3;

/** The same, shortened on the page when many deputies are named. */
export function authorLine(a: InitiativeAuthors): string {
  if (a.groups.length || a.deputies.length <= DEPUTIES_SHOWN) return 'Proposto por ' + authorText(a);
  const named = a.deputies.slice(0, DEPUTIES_SHOWN).join(', ') + ` e mais ${a.deputies.length - DEPUTIES_SHOWN}`;
  return 'Proposto por ' + [a.other, a.committee, named].filter(Boolean).join(' · ');
}
