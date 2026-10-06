import { effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

/** Puts the party's or deputy's name in the tab title once the data is loaded. Call from a field initializer. */
export function pageTitle(name: () => string | null | undefined): void {
  const title = inject(Title);
  effect(() => {
    const n = name();
    if (n) title.setTitle(`Relator.pt · ${n}`);
  });
}
