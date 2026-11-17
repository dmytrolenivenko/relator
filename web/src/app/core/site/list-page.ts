import { Injectable, NgZone, WritableSignal, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, Scroll } from '@angular/router';

/**
 * The site's list size: how many rows a list shows first, and how many each «Ver mais» adds. 5 on a phone, 10 on a PC, for every
 * list on every page (28 Oct 2026). Read once when the app loads (the same 560 px line as the pages' own phone checks).
 */
export const LIST_PAGE = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches ? 5 : 10;

/** How long the shell keeps trying to land a restored place or an anchor while the page's data comes in. */
const SETTLE_MS = 5000;
/** Once landed, how long it holds the place against late content above it (unless the reader moves first). */
const HOLD_MS = 1200;

/**
 * Where the page stands when the address changes (started once by the app shell):
 * - a new page (a link, a button) starts at the top;
 * - the same page with other filters (?…) or another tab (#…) keeps its place;
 * - Back / Forward lands where the reader was, waiting (up to 5 s) for the page to be tall enough again;
 * - a new page with #anchor (#lista, #contratos) lands on that element once it is there, and holds it while the content above loads.
 * The reader always wins: a scroll, a tap or a key stops any of this.
 */
@Injectable({ providedIn: 'root' })
export class PageScroll {
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  /** Rows shown per list, by address and list (listLimit), for Back. */
  private readonly shown = new Map<string, number>();
  private path: string | null = null;
  private newPage = false;
  private openedAt = 0;
  private touched = false;
  private job = 0;
  /** The navigation in progress (or the last one) came from Back / Forward. */
  popped = false;
  /** The shell is landing a restored place: an opened row must not pull the page elsewhere. */
  restoring = false;

  start(): void {
    if (typeof document === 'undefined') return;
    // The browser's own restore jumps before the page has its rows; the shell does it instead.
    try { history.scrollRestoration = 'manual'; } catch { /* old browser: it keeps its own */ }
    this.zone.runOutsideAngular(() => {
      const stop = () => { this.touched = true; this.job++; this.restoring = false; };
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(type, stop, { capture: true, passive: true });
    });
    this.router.events.subscribe(e => {
      if (e instanceof NavigationStart) this.popped = e.navigationTrigger === 'popstate';
      if (e instanceof NavigationEnd) {
        const next = pathOf(e.urlAfterRedirects);
        this.newPage = next !== this.path;
        this.path = next;
        if (!this.newPage) return;
        this.openedAt = Date.now();
        this.touched = false;
        this.job++;
        this.restoring = this.popped;
        // At once, before the new page draws at the old one's place; Back and #anchor land after it (the Scroll event below).
        if (!this.popped) scrollTo(0, 0);
      }
      // The router's Scroll event comes after the new page has drawn, with the place it had (Back) or the #anchor.
      if (e instanceof Scroll && e.routerEvent instanceof NavigationEnd && this.newPage) {
        if (e.position) this.land(() => e.position![1]);
        else if (e.anchor) this.land(() => this.topOf(document.getElementById(e.anchor!)));
        else if (this.popped) { this.restoring = false; scrollTo(0, 0); }
      }
    });
  }

  /**
   * An opened row from the address (?abrir=…) may scroll itself into view: only in the first seconds of a page opened by a link,
   * never after Back (the reader's own place wins) and never once the reader has scrolled or tapped.
   */
  mayReveal(): boolean {
    return !this.popped && !this.touched && Date.now() - this.openedAt < SETTLE_MS;
  }

  /** Lands `el` under the header (as an #anchor), and holds it there while the content above it loads. */
  reveal(el: Element): void {
    this.land(() => this.topOf(el));
  }

  /** The rows a list showed at this address, if the reader came back to it (Back / Forward). */
  shownAt(url: string, key: string): number | undefined {
    return this.popped ? this.shown.get(url + ' ' + key) : undefined;
  }

  remember(url: string, key: string, n: number): void {
    this.shown.set(url + ' ' + key, n);
    if (this.shown.size > 200) this.shown.delete(this.shown.keys().next().value!);
  }

  /** The y to scroll to for an element: its top under the sticky header (scroll-padding-top), or null while it is not there. */
  private topOf(el: Element | null): number | null {
    if (!el || !el.isConnected) return null;
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    // The element's own scroll-margin-top too (a list row clears the sticky table head under the site header).
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    return el.getBoundingClientRect().top + scrollY - pad - margin;
  }

  /**
   * Tries every 50 ms until the target exists and the page is tall enough to put it at the top, then holds it there for a moment
   * (late charts above it would push it down). Gives up after SETTLE_MS, going as far as the page allows.
   */
  private land(target: () => number | null): void {
    const job = ++this.job, begun = Date.now();
    let landedAt = 0;
    this.zone.runOutsideAngular(() => {
      const tick = () => {
        if (job !== this.job) return;
        const y = target(), max = document.documentElement.scrollHeight - innerHeight, late = Date.now() - begun > SETTLE_MS;
        if (y != null && (y <= max + 1 || late)) {
          const to = Math.max(0, Math.min(Math.round(y), max));
          if (Math.abs(scrollY - to) > 2) scrollTo(0, to);
          landedAt ||= Date.now();
          if (Date.now() - landedAt > HOLD_MS || late) { this.restoring = false; return; }
        } else if (late) { this.restoring = false; return; }
        setTimeout(tick, 50);
      };
      tick();
    });
  }
}

/**
 * A list's "Mostrar mais" count that survives Back: the reader who opened 30 rows and a row's page comes back to 30 rows, so the
 * shell can land where they were. A drop-in for `signal(LIST_PAGE)`; call it in a field initializer, one per list (`key` tells
 * two lists of one page apart):
 *
 *   readonly limit = listLimit();             // was: signal(PAGE)
 *   more(): void { this.limit.update(n => n + LIST_PAGE); }
 *
 * Remembered per address in memory (a reload starts again at the first page). Set it back to LIST_PAGE when the filters change,
 * as before, but not on the first read of the address: that would undo the count Back brought back.
 */
export function listLimit(key = '', first = LIST_PAGE): WritableSignal<number> {
  const router = inject(Router), scroll = inject(PageScroll);
  const nav = router.getCurrentNavigation();
  const url = nav?.finalUrl ? router.serializeUrl(nav.finalUrl) : router.url;
  const limit = signal(scroll.shownAt(url, key) ?? first);
  const set = limit.set.bind(limit);
  limit.set = (n: number) => { set(n); scroll.remember(router.url, key, n); };
  limit.update = fn => limit.set(fn(limit()));
  return limit;
}

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}
