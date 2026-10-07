import { effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/**
 * Puts the page's name in the tab title once the data is loaded. Call from a field initializer.
 * `description` (optional) also replaces the page description, for search engines that run the page.
 */
export function pageTitle(name: () => string | null | undefined, description?: () => string | null | undefined): void {
  const title = inject(Title);
  const meta = inject(Meta);
  effect(() => {
    const n = name();
    if (!n) return;
    title.setTitle(`Relator.pt · ${n}`);
    meta.updateTag({ property: 'og:title', content: `Relator.pt · ${n}` });
    const d = description?.();
    if (d) {
      meta.updateTag({ name: 'description', content: d });
      meta.updateTag({ property: 'og:description', content: d });
    }
  });
}
