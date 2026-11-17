import { Injectable, NgZone, inject } from '@angular/core';

/** Bars that grow from their start (left), by the site's shared classes: every list, split bar and track. */
const GROW_X = [
  '.rank-bar > i', '.hbar-track > i', '.vb > .seg', '.vbar > .seg', '.segs', '.all-mix > i', '.atrack > .fill',
  '.a-track > .fill', '.mv-track > i', '.mv-strip > i', '[data-grow="x"]'
].join(', ');
/** Columns that rise from their base: the weekly charts, the deputies' ends, small card charts. */
const GROW_Y = ['.wk-stack', '.mv-cols > i', '[data-grow="y"]'].join(', ');
/** Already animated by [vpReveal] in its own block: left alone here. */
const OWN = '.grow-x, .grow-y, .pop';
/** What counts as one chart for the stagger: its bars rise one after another, the whole chart within ~0.7 s. */
const GROUP = 'ol, ul, .wk-chart, .sky, .mv-cols, .mv-strip, .vb, .vbar, section';
const SPREAD_MS = 200, STEP_MS = 20; // the standard (styles.css): step 20 ms, whole stagger within 200 ms

/**
 * Every bar on the site grows in the first time it is seen, on every page, old and new, without the page asking for it
 * (docs/arquitetura.md, design rule 21). It watches the page for bars with the shared classes above, hides each one at its
 * base (.rva-pre-x / .rva-pre-y, styles.css) until it scrolls into view, then lets it rise, neighbours one after another.
 * A new chart only has to use the shared classes, or mark its bars data-grow="x" / "y". Reduced motion: nothing is touched.
 */
@Injectable({ providedIn: 'root' })
export class AutoRevealService {
  private readonly zone = inject(NgZone);
  private readonly seen = new WeakSet<Element>();
  /**
   * What is observed is the bar's parent (its track), not the bar: a bar hidden at scale 0 inside a track that clips (overflow:
   * hidden) has no visible area, so the browser never reports it as seen and it would stay at 0 for ever.
   */
  private readonly byTarget = new Map<Element, Element[]>();
  private io: IntersectionObserver | null = null;
  private pending: Element[] = [];
  private queued = false;

  start(root: HTMLElement): void {
    if (this.io || typeof IntersectionObserver !== 'function' || typeof MutationObserver !== 'function') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.zone.runOutsideAngular(() => {
      this.io = new IntersectionObserver(entries => this.reveal(entries.filter(e => e.isIntersecting).map(e => e.target)), { rootMargin: '0px 0px -6% 0px' });
      new MutationObserver(records => {
        for (const r of records) r.addedNodes.forEach(n => { if (n instanceof Element) this.pending.push(n); });
        this.schedule();
      }).observe(root, { childList: true, subtree: true });
      this.pending.push(root);
      this.schedule();
    });
  }

  /** Scan what was added once per frame, not once per node. */
  private schedule(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      const nodes = this.pending;
      this.pending = [];
      for (const n of nodes) {
        if (!n.isConnected) continue;
        for (const [sel, axis] of [[GROW_X, 'x'], [GROW_Y, 'y']] as const) {
          if (n.matches(sel)) this.watch(n, axis);
          n.querySelectorAll(sel).forEach(el => this.watch(el, axis));
        }
      }
    });
  }

  private watch(el: Element, axis: 'x' | 'y'): void {
    if (this.seen.has(el) || el.matches(OWN) || el.closest('.rv-pre, .rv-in')) return;
    this.seen.add(el);
    el.classList.add('rva-pre-' + axis);
    const t = el.parentElement ?? el, list = this.byTarget.get(t);
    if (list) list.push(el);
    else { this.byTarget.set(t, [el]); this.io!.observe(t); }
  }

  /** The bars that came into view together rise together: in page order, each chart's own neighbours one after another. */
  private reveal(targets: Element[]): void {
    const els = targets.flatMap(t => { this.io!.unobserve(t); const l = this.byTarget.get(t) ?? []; this.byTarget.delete(t); return l.filter(e => e.isConnected); });
    if (!els.length) return;
    const groups = new Map<Element | null, Element[]>();
    for (const el of els) {
      const g = el.parentElement?.closest(GROUP) ?? null;
      groups.set(g, [...(groups.get(g) ?? []), el]);
    }
    for (const list of groups.values()) {
      list.sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
      const step = Math.min(STEP_MS, SPREAD_MS / Math.max(1, list.length));
      list.forEach((el, i) => {
        const axis = el.classList.contains('rva-pre-y') ? 'y' : 'x', h = el as HTMLElement;
        h.style.setProperty('--rva-delay', `${Math.round(i * step)}ms`);
        el.classList.replace('rva-pre-' + axis, 'rva-' + axis);
        // Once grown, the bar is a plain bar again: its own hover and transitions are not held by the animation.
        el.addEventListener('animationend', () => { el.classList.remove('rva-' + axis); h.style.removeProperty('--rva-delay'); }, { once: true });
      });
    }
  }
}
