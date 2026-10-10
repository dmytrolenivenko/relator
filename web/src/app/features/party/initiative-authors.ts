import { InitiativeAuthors } from '../../core/models/activity.models';

/** Deputies named on a row before "e mais N" (the receipt lists them all). */
const DEPUTIES_SHOWN = 3;

/** Every author the file gives, in full: for the receipt. */
export function authorText(a: InitiativeAuthors): string {
  if (a.groups.length) return a.groups.join(', ');
  return [a.other, a.committee, a.deputies.join(', ')].filter(Boolean).join(' · ') || 'A fonte não indica';
}

/** The same, shortened on the page when many deputies are named. */
export function authorLine(a: InitiativeAuthors): string {
  if (a.groups.length || a.deputies.length <= DEPUTIES_SHOWN) return 'Proposto por ' + authorText(a);
  const named = a.deputies.slice(0, DEPUTIES_SHOWN).join(', ') + ` e mais ${a.deputies.length - DEPUTIES_SHOWN}`;
  return 'Proposto por ' + [a.other, a.committee, named].filter(Boolean).join(' · ');
}
