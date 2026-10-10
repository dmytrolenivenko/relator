import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { BackService } from './back.service';

const SITE = 'https://relator.pt';

/**
 * Search engines: one address per page. After each navigation the canonical link (and og:url) is the
 * path alone, so ?voltar=…, filters and #tabs don't count as other pages. A new page also starts from the
 * site's own description and its route title (pageTitle replaces them once its data is in). Call once, from the app shell.
 */
export function canonicalUrls(): void {
  const doc = inject(DOCUMENT);
  const meta = inject(Meta);
  const siteDescription = meta.getTag('name="description"')?.content ?? '';
  let path: string | null = null;
  const router = inject(Router);
  router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
    const next = e.urlAfterRedirects.split(/[?#]/)[0];
    if (next !== path) {
      meta.updateTag({ name: 'description', content: siteDescription });
      meta.updateTag({ property: 'og:description', content: siteDescription });
      // The route's own title: the tab title is only set after NavigationEnd.
      let r = router.routerState.snapshot.root;
      while (r.firstChild) r = r.firstChild;
      meta.updateTag({ property: 'og:title', content: r.title ?? 'Relator.pt' });
    }
    path = next;
    const url = SITE + next;
    let link = doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = doc.createElement('link');
      link.rel = 'canonical';
      doc.head.appendChild(link);
    }
    link.href = url;
    meta.updateTag({ property: 'og:url', content: url });
  });
}

/** Asks search engines not to index the page while `when()` is true (an address that shows "não encontrado"). */
export function noIndex(when: () => boolean = () => true): void {
  const meta = inject(Meta);
  effect(() => {
    if (when()) meta.updateTag({ name: 'robots', content: 'noindex' });
    else meta.removeTag('name="robots"');
  });
  inject(DestroyRef).onDestroy(() => meta.removeTag('name="robots"'));
}

/**
 * Puts the page's name in the tab title once the data is loaded. Call from a field initializer.
 * `description` (optional) also replaces the page description, for search engines that run the page.
 */
export function pageTitle(name: () => string | null | undefined, description?: () => string | null | undefined): void {
  const title = inject(Title);
  const meta = inject(Meta);
  const back = inject(BackService);
  effect(() => {
    const n = name();
    if (!n) return;
    title.setTitle(`Relator.pt · ${n}`);
    back.name.set(n);
    meta.updateTag({ property: 'og:title', content: `Relator.pt · ${n}` });
    const d = description?.();
    if (d) {
      meta.updateTag({ name: 'description', content: d });
      meta.updateTag({ property: 'og:description', content: d });
    }
  }, { allowSignalWrites: true });
}
