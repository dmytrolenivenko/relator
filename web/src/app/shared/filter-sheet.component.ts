import { Component, DestroyRef, ElementRef, HostListener, NgZone, ViewEncapsulation, afterRender, inject, signal } from '@angular/core';
import { NavigationEnd, NavigationSkipped, Router } from '@angular/router';
import { filter, take } from 'rxjs';

/**
 * The filters of a list, as a phone app shows them. Wraps everything inside a `.filter-bar`:
 *   <div class="filter-bar"><vp-filter-sheet> search, selects, "Ordenar por", Limpar </vp-filter-sheet></div>
 * On a PC it draws nothing of its own (display: contents): the bar keeps its row of controls exactly as before.
 * On a phone the bar is the search field and one "Filtros" button (with how many are on); the button opens a sheet from the
 * bottom of the screen with every control, full width, and "Feito" to close it. Nothing a page passes in changes: the
 * selects keep their own bindings, so a choice applies at once, as before.
 *
 * The open sheet is a modal dialog: focus moves into it and stays there (Tab cycles), and it closes with Feito, a tap on the dimmed
 * page, Escape, a swipe down on its head, or the phone's Back (it adds one step to the history while open, and takes it away again).
 */
@Component({
  selector: 'vp-filter-sheet',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  host: { '[class.fs-open]': 'open()' },
  template: `
    <button type="button" class="fs-btn" aria-haspopup="dialog" [attr.aria-expanded]="open()" (click)="toggle(true)">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="7" r="2.2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="10" cy="17" r="2.2" stroke="currentColor" stroke-width="2" fill="none"/></svg>
      Filtros@if (count()) { <b>{{ count() }}</b> }
    </button>
    <div class="fs-back" (click)="toggle(false)"></div>
    <div class="fs-body" [attr.role]="open() ? 'dialog' : 'group'" [attr.aria-modal]="open() || null" aria-label="Filtros" (keydown)="trap($event)">
      <div class="fs-head" (pointerdown)="dragStart($event)"><b>Filtros</b><button type="button" class="fs-done" (click)="toggle(false)">Feito</button></div>
      <ng-content />
    </div>
  `,
  styles: `
    /* PC: not there. Its content sits straight in the .filter-bar row. */
    vp-filter-sheet, vp-filter-sheet > .fs-body { display: contents; }
    vp-filter-sheet > .fs-btn, vp-filter-sheet > .fs-back, vp-filter-sheet .fs-head { display: none; }
    @media (max-width: 560px) {
      .filter-bar:has(> vp-filter-sheet) { flex-wrap: nowrap; gap: 8px; padding: 10px 0; }
      /* The sticky bar is a stacking context: while its sheet is open it rises above the site header, or the header covers the dimmed page. */
      .filter-bar:has(> vp-filter-sheet.fs-open) { z-index: 1000; }
      vp-filter-sheet { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; }
      /* Closed: the search field and the button, nothing else. */
      vp-filter-sheet:not(.fs-open) > .fs-body > :not(.search) { display: none; }
      vp-filter-sheet:not(.fs-open) > .fs-body > .search { flex: 1 1 auto; min-width: 0; }
      vp-filter-sheet > .fs-btn { order: 2; display: inline-flex; align-items: center; gap: 6px; flex: none; min-height: 44px; padding: 0 14px;
        font: 600 15px var(--sans); color: var(--green); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 10px; cursor: pointer; }
      vp-filter-sheet > .fs-btn b { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: var(--green); color: #fff; font-size: 12px; line-height: 20px; text-align: center; }
      /* Open: a sheet from the bottom, every control full width, over a dimmed page. */
      vp-filter-sheet.fs-open > .fs-back { display: block; position: fixed; inset: 0; z-index: 1000; background: rgba(16, 24, 20, .38); animation: fs-fade .2s ease both; }
      vp-filter-sheet.fs-open > .fs-body { display: grid; gap: 12px; align-content: start; position: fixed; left: 0; right: 0; bottom: 0; z-index: 1001;
        max-height: 82dvh; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px calc(20px + env(safe-area-inset-bottom));
        background: var(--surface); border-radius: 18px 18px 0 0; box-shadow: 0 -8px 30px rgba(0, 0, 0, .16); animation: fs-up .28s var(--ease-move) both; }
      /* The head is the handle: a swipe down on it closes the sheet (it never scrolls, so the finger is the sheet's). */
      vp-filter-sheet.fs-open .fs-head { touch-action: none; }
      vp-filter-sheet.fs-open > .fs-body.fs-moved { animation: none; } /* once dragged, the rise must not play again */
      vp-filter-sheet.fs-open > .fs-body.fs-settle { transition: transform .2s var(--ease-move); }
      vp-filter-sheet.fs-open .fs-head { display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 1;
        margin: 0 -16px; padding: 18px 16px 12px; background: var(--surface); border-bottom: 1px solid var(--line); }
      vp-filter-sheet.fs-open .fs-head::before { content: ''; position: absolute; top: 7px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: var(--line-strong); }
      vp-filter-sheet.fs-open .fs-head > b { font-size: 18px; }
      vp-filter-sheet .fs-done { min-height: 40px; padding: 0 16px; font: 600 15px var(--sans); color: #fff; background: var(--green); border: 0; border-radius: 10px; cursor: pointer; }
      vp-filter-sheet.fs-open > .fs-body > :not(.fs-head) { width: 100%; max-width: none; flex: none; }
      vp-filter-sheet.fs-open > .fs-body > .search { display: none; } /* it stays the bar's, not the sheet's */
      vp-filter-sheet.fs-open > .fs-body select, vp-filter-sheet.fs-open > .fs-body input { width: 100%; min-height: 48px; font-size: 16px; }
      vp-filter-sheet.fs-open > .fs-body .choice { flex-wrap: wrap; }
      vp-filter-sheet.fs-open > .fs-body .choice-label { flex-basis: 100%; margin-bottom: 2px; font-weight: 600; color: var(--ink); }
      vp-filter-sheet.fs-open > .fs-body .reset { width: 100%; }
    }
    @keyframes fs-up { from { transform: translateY(100%); } }
    @keyframes fs-fade { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { vp-filter-sheet.fs-open > .fs-body, vp-filter-sheet.fs-open > .fs-back { animation: none; } }
  `
})
export class FilterSheetComponent {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  /** The history step the open sheet added (so Back closes it), and the address when it opened. */
  private stepped = false;
  private urlAtOpen = '';
  private readonly onPop = () => this.popped();
  readonly open = signal(false);
  /** How many filters are on: selects off their first ("Todos …") option, ticked boxes, chip rows off their first chip. Read from the controls themselves. */
  readonly count = signal(0);

  constructor() {
    // Leaving the page with the sheet open: the page scrolls again (the step stays in the history, at this page's address).
    inject(DestroyRef).onDestroy(() => {
      removeEventListener('popstate', this.onPop);
      if (this.open()) document.documentElement.style.overflow = '';
    });
    afterRender(() => {
      const root = this.el.nativeElement;
      const n = Array.from(root.querySelectorAll('select')).filter(s => s.selectedIndex > 0).length
        + root.querySelectorAll('input[type="checkbox"]:checked').length
        // A chip row off its first choice (a topic on Concorrência, an order on Ministérios) is on too.
        + Array.from(root.querySelectorAll('.choice')).filter(c => { const b = c.querySelectorAll('button'); return b.length > 1 && !b[0].classList.contains('on') && !!c.querySelector('button.on'); }).length;
      if (n !== this.count()) this.count.set(n);
    });
  }

  toggle(on: boolean): void {
    if (on === this.open()) return;
    this.show(on);
    if (on) {
      // One step in the history, at the same address: the phone's Back closes the sheet instead of leaving the page.
      this.urlAtOpen = this.router.url;
      history.pushState({ ...history.state, vpSheet: true }, '');
      this.stepped = true;
      addEventListener('popstate', this.onPop);
    } else if (this.stepped) {
      history.back(); // takes the step away again; popped() does the rest
    }
  }

  private show(on: boolean): void {
    this.open.set(on);
    document.documentElement.style.overflow = on ? 'hidden' : '';
    const body = this.body();
    if (body && !on) { body.style.transform = ''; body.classList.remove('fs-moved'); }
    // After the sheet is drawn (as vp-switch does): a microtask ran before the class that shows it, and focus went nowhere.
    const root = this.el.nativeElement;
    if (on) setTimeout(() => root.querySelector<HTMLElement>('.fs-done')?.focus());
    else if (root.contains(document.activeElement)) setTimeout(() => root.querySelector<HTMLElement>('.fs-btn')?.focus({ preventScroll: true }));
  }

  /**
   * The sheet's history step is gone (Back, or toggle(false)). A filter chosen in the sheet replaced that step's address, so the
   * step under it still holds the old one: once the router has gone there, it comes back to the filters chosen, in place.
   */
  private popped(): void {
    if (!this.stepped) return;
    this.stepped = false;
    removeEventListener('popstate', this.onPop);
    if (this.open()) this.show(false);
    const now = this.router.url;
    if (now === this.urlAtOpen) return;
    this.router.events.pipe(filter(e => e instanceof NavigationEnd || e instanceof NavigationSkipped), take(1))
      .subscribe(() => { if (this.router.url !== now) void this.router.navigateByUrl(now, { replaceUrl: true }); });
  }

  /** Tab and Shift+Tab stay inside the open sheet. */
  trap(e: KeyboardEvent): void {
    if (!this.open() || e.key !== 'Tab') return;
    const items = Array.from(this.body()?.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])
      .filter(x => !x.hasAttribute('disabled') && x.getClientRects().length > 0);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /** A swipe down on the head drags the sheet with the finger; let go past a quarter of its height (or after a flick) and it closes. */
  dragStart(e: PointerEvent): void {
    const body = this.body();
    if (!this.open() || !body || e.button !== 0) return;
    const y0 = e.clientY, t0 = performance.now();
    let dy = 0;
    this.zone.runOutsideAngular(() => {
      const move = (m: PointerEvent) => {
        dy = Math.max(0, m.clientY - y0);
        if (dy > 4) { body.classList.add('fs-moved'); body.style.transform = `translateY(${dy}px)`; }
      };
      const end = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', end);
        removeEventListener('pointercancel', end);
        const flick = dy > 40 && dy / (performance.now() - t0) > .5;
        if (dy > body.offsetHeight / 4 || flick) { this.zone.run(() => this.toggle(false)); return; }
        if (dy <= 4) return;
        body.classList.add('fs-settle');
        body.style.transform = '';
        setTimeout(() => body.classList.remove('fs-settle'), 220);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
  }

  private body(): HTMLElement | null {
    return this.el.nativeElement.querySelector<HTMLElement>(':scope > .fs-body');
  }

  @HostListener('document:keydown.escape') onEscape(): void { if (this.open()) this.toggle(false); }
}
