import { Injectable, NgZone, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';

/**
 * Chart marks that carry no name of their own: weekly columns, card minis, the month calendar, the split bars. A mark with its
 * name beside it (a row, an .hbar, a tile) is not here: a tap on it does what a click does.
 */
const MARKS = ['.wk-seg', '.mv-col', 'vp-month-stack .mo', '.vbar > button.seg', '.vb > button.seg'].join(', ');

/**
 * How far above its own box a tapped mark is drawn (styles.css: a weekly part grows 14px up; vp-bars grows a bar by 8px). The card
 * is measured from there, so its arrow rests on the bar's top edge (the white line) instead of sinking into the grown part.
 */
const LIFT: [string, number][] = [['.wk-seg', 14], ['.bar', 8], ['vp-month-stack .mo', 14]];

/**
 * Marks whose own box is taller than the bar they stand for: a month button (headroom + bar + label) and a mini-chart column
 * (full height, the bar sits at its foot). The card is measured from the bar inside, else it floats in the empty sky above it.
 */
const BAR_INSIDE: [string, string][] = [['vp-month-stack .mo', '.stack'], ['.mv-col', ':scope > i']];

/** What the card says: a name (the line that opens) and up to two quiet lines, with the mark's colour as a square. */
export interface Peek { head: string; lines?: string[]; color?: string }

/**
 * Touch screens have no hover, so the name and value a bar shows under the mouse never appear, and a tap went straight to the
 * click (a page, a list, an opened row). Here, on touch, the first tap on a bar only opens a card over it with that name and value;
 * a tap on the card does what the click does (the /deputados chart's rule, for every chart). A mouse and the keyboard are untouched.
 *
 * Marks with the shared classes above are handled for their page, from their aria-label (or title). A chart that draws its bars its
 * own way (vp-bars) calls show() with its own words and action. The card is fixed to the screen, over the header, so no chart
 * that scrolls sideways can clip it. A second tap on the same bar, a scroll, a tap elsewhere, Escape or a new page closes it.
 */
@Injectable({ providedIn: 'root' })
export class TapPeekService {
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private card: HTMLButtonElement | null = null;
  private mark: Element | null = null;
  private act: (() => void) | null = null;
  private pointer = '';
  private started = false;

  start(): void {
    if (this.started || typeof document === 'undefined') return;
    this.started = true;
    this.zone.runOutsideAngular(() => {
      document.addEventListener('pointerdown', e => {
        this.pointer = e.pointerType;
        if (this.card && !this.card.contains(e.target as Node) && !this.mark?.contains(e.target as Node)) this.hide();
      }, true);
      document.addEventListener('click', e => this.onClick(e), true);
      document.addEventListener('keydown', e => { if (e.key === 'Escape') this.hide(); });
      addEventListener('scroll', () => this.hide(), { capture: true, passive: true });
      addEventListener('resize', () => this.hide());
    });
    this.router.events.subscribe(e => { if (e instanceof NavigationStart) this.hide(); });
  }

  /** A tap on touch: not a mouse, and not the keyboard or a script (both click with detail 0, so the card's own click goes through). */
  isTap(e: Event): boolean {
    return (e as MouseEvent).detail !== 0 && ((e as PointerEvent).pointerType || this.pointer) === 'touch';
  }

  /** Opens the card over this mark; a tap on it runs act (in Angular's zone). */
  show(mark: Element, peek: Peek, act: () => void): void {
    // A second tap on the bar whose card is open closes it (until then the card covers what is above the chart).
    if (mark === this.mark) { this.hide(); return; }
    this.hide();
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'tap-peek';
    const head = document.createElement('span');
    head.className = 'tp-head';
    if (peek.color) { const i = document.createElement('i'); i.style.background = peek.color; head.append(i); }
    const name = document.createElement('b');
    name.textContent = peek.head + ' ›';
    head.append(name);
    card.append(head);
    for (const l of (peek.lines ?? []).filter(Boolean)) { const s = document.createElement('span'); s.textContent = l; card.append(s); }
    card.addEventListener('click', e => { e.stopPropagation(); this.hide(); this.zone.run(act); });
    document.body.append(card);
    mark.classList.add('peeked');
    this.card = card; this.mark = mark; this.act = act;
    this.place();
  }

  hide(): void {
    this.card?.remove();
    this.mark?.classList.remove('peeked');
    this.card = this.mark = this.act = null;
  }

  /**
   * Over the mark (as drawn, grown part included), its arrow on the mark's middle; near a screen edge the card shifts inward and the arrow stays on the mark.
   * Never under the header: if the mark is too high, the card stops just below it.
   */
  private place(): void {
    const card = this.card!, lift = LIFT.find(([s]) => this.mark!.matches(s))?.[1] ?? 0;
    const inside = BAR_INSIDE.find(([s]) => this.mark!.matches(s))?.[1];
    const r = ((inside && this.mark!.querySelector(inside)) || this.mark!).getBoundingClientRect();
    const w = card.offsetWidth, h = card.offsetHeight, vw = document.documentElement.clientWidth, gap = 12;
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
    const mid = r.left + r.width / 2, left = Math.min(Math.max(mid - w / 2, gap), vw - gap - w);
    card.style.left = left + 'px';
    card.style.top = Math.max(header + 8, r.top - lift - h - 10) + 'px';
    card.style.setProperty('--arrow', Math.min(Math.max(mid - left, 14), w - 14) + 'px');
  }

  private onClick(e: MouseEvent): void {
    if (!this.isTap(e)) return;
    const mark = (e.target as Element | null)?.closest?.(MARKS);
    if (!mark || (mark as HTMLButtonElement).disabled) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (mark === this.mark) { this.hide(); return; } // a second tap on the same bar closes its card
    const words = (mark.getAttribute('aria-label') || mark.getAttribute('title') || '').replace(/[.,]\s*(clica|ver)\b.*$/i, '').trim();
    if (!words) return;
    const cut = words.indexOf(': ');
    // The mark's own fill as the card's square; a hatched or wrapping mark has none.
    const fill = getComputedStyle(mark).backgroundColor, color = fill === 'transparent' || fill === 'rgba(0, 0, 0, 0)' ? undefined : fill;
    const peek: Peek = cut > 0 ? { head: words.slice(0, cut), lines: [words.slice(cut + 2)], color } : { head: words, color };
    this.show(mark, peek, () => (mark as HTMLElement).click());
  }
}
