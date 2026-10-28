/**
 * The site's list size: how many rows a list shows first, and how many each «Ver mais» adds. 5 on a phone, 10 on a PC, for every
 * list on every page (28 Oct 2026). Read once when the app loads (the same 560 px line as the pages' own phone checks).
 */
export const LIST_PAGE = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches ? 5 : 10;
