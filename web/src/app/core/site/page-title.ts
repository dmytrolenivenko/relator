import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { BackService } from '../ui/back.service';

const SITE = 'https://relator.pt';
/** The site's own description, as in index.html. A constant, not read from the page: a prerendered page's HTML carries its own
 *  description there, and every page opened after it kept it. */
const SITE_DESCRIPTION = 'Partidos, deputados e votações da Assembleia da República e partidos registados no Tribunal Constitucional, '
  + 'a partir dos ficheiros oficiais. Cada valor mostra o ficheiro oficial de onde veio.';

/**
 * Search engines: one address per page. After each navigation the canonical link (and og:url) is the
 * path alone, so ?voltar=…, filters and #tabs don't count as other pages. A new page also starts from the
 * site's own description and its route title (pageTitle replaces them once its data is in). Call once, from the app shell.
 */
export function canonicalUrls(): void {
  const doc = inject(DOCUMENT);
  const meta = inject(Meta);
  let path: string | null = null;
  const router = inject(Router);
  router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
    const next = e.urlAfterRedirects.split(/[?#]/)[0];
    // The first page keeps the description it was served with (a prerendered page has its own); every page after it starts
    // from the site's, never from the previous page's.
    if (path !== null && next !== path) {
      meta.updateTag({ name: 'description', content: SITE_DESCRIPTION });
      meta.updateTag({ property: 'og:description', content: SITE_DESCRIPTION });
    }
    if (next !== path) {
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

/** The page on screen says "não encontrado" (vp-not-found): the shell hides the section strip and the trail above it. */
@Injectable({ providedIn: 'root' })
export class PageMissing {
  readonly on = signal(false);
}

/** Marks the page as not found while the caller is on screen (vp-not-found calls it), and keeps it out of search engines. */
export function notFoundPage(): void {
  const missing = inject(PageMissing);
  noIndex();
  // After this round of change detection: the shell's strip above was already drawn in it.
  queueMicrotask(() => missing.on.set(true));
  inject(DestroyRef).onDestroy(() => queueMicrotask(() => missing.on.set(false)));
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
