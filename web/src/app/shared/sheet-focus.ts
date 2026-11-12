/**
 * Focus for the phone filter sheets that Votações and Iniciativas draw themselves (the others use `vp-filter-sheet`, which does the same):
 * when the sheet opens, focus goes to its «Feito»; when it closes with focus still inside it, focus returns to the «Filtros» button.
 * Run after the sheet is drawn (a timeout, as in `vp-filter-sheet`), or the class that shows it has not been applied and focus goes nowhere.
 * On a PC the sheet draws no box and «Feito» is hidden, so `focus()` finds nothing to move to and the call does nothing.
 */
export function sheetFocus(host: HTMLElement, on: boolean): void {
  setTimeout(() => {
    if (on) host.querySelector<HTMLElement>('.sheet-head .done')?.focus();
    else if (host.contains(document.activeElement) || document.activeElement === document.body) host.querySelector<HTMLElement>('.toggle')?.focus({ preventScroll: true });
  });
}
