import { Component, ElementRef, HostListener, OnDestroy, inject, input, signal } from '@angular/core';

/**
 * A small (i) after a short line: the longer explanation for whoever wants it, on hover (desktop) or
 * tap (phone). Same pop-up and the same open / close rules as the glossary terms (vp-term).
 *
 *   <p class="lede"><b>2315</b> iniciativas <vp-info label="Sobre esta lista">Cada linha é …</vp-info></p>
 *
 * The content stays in the page (hidden), so it is still read by search engines and screen readers on demand.
 */
@Component({
  selector: 'vp-info',
  standalone: true,
  template: `
    <button type="button" class="i" [attr.aria-label]="label()" [attr.aria-expanded]="open()" (click)="toggle($event)" (focus)="peek()">
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" /><path d="M8 7.2v4.3" /><circle class="dot" cx="8" cy="4.8" r=".9" /></svg>
    </button>
    <!-- Phones: a sheet with its own name and a close button (on a PC it is a pop-up beside the (i), which needs neither). -->
    <span class="pop" role="note" [attr.aria-label]="label()" [hidden]="!open()"><span class="pop-head" aria-hidden="true"><b>{{ label() }}</b><button type="button" class="pop-x" tabindex="-1" (click)="close(); $event.stopPropagation()">Fechar</button></span><ng-content /></span>
  `,
  styles: `
    :host { position: relative; display: inline-block; vertical-align: -2px; margin-left: 4px; }
    .i {
      display: inline-grid; place-items: center; width: var(--i-box, 22px); height: var(--i-box, 22px); margin: -3px 0; padding: 0;
      background: none; border: 0; border-radius: 50%; cursor: help; color: var(--i-color, var(--green));
    }
    .i svg { width: var(--i-size, 16px); height: var(--i-size, 16px); fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; }
    .i svg .dot { fill: currentColor; stroke: none; }
    .i:hover, .i[aria-expanded="true"] { background: var(--green-soft); }
    .i:focus-visible { outline: 2px solid var(--green); outline-offset: 1px; }
    /* The glossary pop-up's look. */
    .pop {
      position: absolute; z-index: 30; left: -8px; top: calc(100% + 6px); width: min(360px, 84vw);
      display: block; padding: 12px 14px; text-align: left;
      background: var(--surface); color: var(--ink); border: 1px solid var(--line-strong);
      border-radius: var(--radius); box-shadow: 0 10px 28px rgb(20 30 25 / .12);
      font: 400 13.5px/1.5 var(--sans); letter-spacing: 0; text-transform: none; white-space: normal;
    }
    .pop[hidden] { display: none; }
    .pop-head { display: none; }
    @media (max-width: 600px) {
      /* Phones: a sheet docked to the bottom over a dimmed page (the 100vmax shadow is the dimming), like every other sheet here. */
      .pop { position: fixed; left: 0; right: 0; top: auto; bottom: 0; z-index: 1002; width: auto; max-height: 70vh; overflow-y: auto;
        padding: 26px 20px calc(22px + env(safe-area-inset-bottom)); border: 0; border-radius: 18px 18px 0 0; font-size: 15px;
        box-shadow: 0 -8px 30px rgb(0 0 0 / .16), 0 0 0 100vmax rgb(16 24 20 / .38); animation: pop-up .26s var(--ease-move) both; }
      .pop-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: -6px 0 10px; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
      .pop-head b { font-size: 17px; font-weight: 600; color: var(--ink); }
      .pop-x { min-height: 40px; padding: 0 14px; font: 600 15px var(--sans); color: var(--green); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 10px; cursor: pointer; }
      .pop::before { content: ''; position: absolute; top: 9px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: var(--line-strong); }
      @keyframes pop-up { from { transform: translateY(100%); } }
    }
  `
})
export class InfoComponent implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);

  /** What the button says to screen readers, e.g. "Sobre esta lista". */
  readonly label = input('Mais informação');
  readonly open = signal(false);
  private pinned = false;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;

  peek(): void {
    clearTimeout(this.closeTimer);
    if (!this.open()) { this.open.set(true); this.pinned = false; }
  }

  toggle(event: Event): void {
    event.stopPropagation();
    clearTimeout(this.closeTimer);
    if (this.open() && this.pinned) this.close();
    else { this.open.set(true); this.pinned = true; }
  }

  close(): void {
    clearTimeout(this.closeTimer);
    this.open.set(false);
    this.pinned = false;
  }

  @HostListener('pointerenter', ['$event'])
  onPointerEnter(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.peek();
  }

  @HostListener('pointerleave', ['$event'])
  onPointerLeave(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || this.pinned) return;
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.close(), 80);
  }

  @HostListener('focusout', ['$event'])
  onFocusOut(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    if (to && !this.host.nativeElement.contains(to)) this.close();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.close();
  }

  ngOnDestroy(): void {
    clearTimeout(this.closeTimer);
  }
}
