import { Component, ElementRef, HostListener, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { GLOSSARY_URL, GlossaryService } from './glossary.service';

/**
 * A parliamentary term with the official definition on hover (desktop) or tap (phone).
 * Hover or focus shows it; a click or tap keeps it open until the next click, a click
 * elsewhere, Escape or focus moving away. Leaving the word waits a moment, so the pointer
 * can reach the pop-up's link across the gap.
 *
 *   <vp-term t="Votação na Generalidade">generalidade</vp-term>
 *
 * `t` must be the term exactly as the official glossary writes it. If the glossary
 * does not have it, the word is shown plain — no explanation of our own.
 *
 * `passive`: hover only, for words inside a button or link (no nested controls, no link in
 * the pop-up). The page must then show the definition with its link somewhere reachable.
 */
@Component({
  selector: 'vp-term',
  standalone: true,
  // One <ng-content> only: Angular projects content once, so the word is always inside
  // the same span and only becomes interactive when the glossary has the term.
  template: `
    <span class="word" [class.term]="!!entry()"
          [attr.role]="entry() && !passive() ? 'button' : null" [attr.tabindex]="entry() && !passive() ? 0 : null" [attr.aria-expanded]="entry() && !passive() ? open() : null"
          (click)="toggle($event)" (keydown.enter)="toggle($event)" (focus)="peek()"><ng-content /></span>
    @if (open() && entry(); as e) {
      <span class="pop" role="tooltip">
        <strong>{{ e.term }}</strong>
        <span class="def">{{ e.definition }}</span>
        @for (s of e.seeAlso ?? []; track s) { <span class="see">V. {{ s }}</span> }
        @if (passive()) {
          <span class="from">Glossário oficial da Assembleia da República</span>
        } @else {
          <a [href]="glossaryUrl" target="_blank" rel="noopener" (click)="$event.stopPropagation()">Glossário oficial da Assembleia da República ↗</a>
        }
      </span>
    }
  `,
  styles: `
    :host { position: relative; display: inline; }
    .term {
      cursor: help;
      text-decoration: underline dotted var(--green); text-decoration-thickness: 1.5px; text-underline-offset: 3px;
    }
    .term:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 2px; }
    .pop {
      position: absolute; z-index: 30; left: 0; top: calc(100% + 6px); width: min(320px, 80vw);
      display: grid; gap: 6px; padding: 12px 14px; text-align: left;
      background: var(--surface); color: var(--ink); border: 1px solid var(--line-strong);
      border-radius: var(--radius); box-shadow: 0 10px 28px rgb(20 30 25 / .12);
      font: 400 13.5px/1.5 var(--sans); letter-spacing: 0; text-transform: none; white-space: normal;
    }
    /* Phones: anchored to the word it runs off the screen; pinned to the bottom instead. */
    @media (max-width: 600px) {
      /* Phones: a sheet docked to the bottom over a dimmed page (the 100vmax shadow is the dimming), like every other sheet here. */
      .pop { position: fixed; left: 0; right: 0; top: auto; bottom: 0; z-index: 1002; width: auto; max-height: 70vh; overflow-y: auto;
        padding: 26px 20px calc(22px + env(safe-area-inset-bottom)); border: 0; border-radius: 18px 18px 0 0; font-size: 15px;
        box-shadow: 0 -8px 30px rgb(0 0 0 / .16), 0 0 0 100vmax rgb(16 24 20 / .38); animation: pop-up .26s var(--ease-move) both; }
      .pop::before { content: ''; position: absolute; top: 9px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: var(--line-strong); }
      @keyframes pop-up { from { transform: translateY(100%); } }
    }
    .pop strong { font-size: 14px; font-weight: 600; }
    .pop .def { white-space: pre-line; }
    .pop .see { font-size: 12.5px; color: var(--muted); }
    .pop a { font-size: 12px; color: var(--green); }
    .pop .from { font-size: 12px; color: var(--muted); }
  `
})
export class TermComponent implements OnDestroy {
  private readonly glossary = inject(GlossaryService);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly t = input.required<string>();
  readonly passive = input(false);
  // Phones: no pop-up, the word is plain (a long definition over the page is too much there).
  private readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
  readonly entry = computed(() => (this.phone ? null : this.glossary.lookup(this.t())));
  readonly open = signal(false);
  readonly glossaryUrl = GLOSSARY_URL;
  /** Opened by a click/tap/Enter: stays open when the pointer leaves. */
  private pinned = false;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;

  /** Hover or focus: show, without pinning. On a phone the tap's focus comes first, so the tap then pins it. */
  peek(): void {
    clearTimeout(this.closeTimer);
    if (this.entry() && !this.open()) { this.open.set(true); this.pinned = false; }
  }

  toggle(event: Event): void {
    if (!this.entry() || this.passive()) return;
    event.stopPropagation();
    event.preventDefault();
    clearTimeout(this.closeTimer);
    if (this.open() && this.pinned) this.close();
    else { this.open.set(true); this.pinned = true; }
  }

  close(): void {
    clearTimeout(this.closeTimer);
    this.open.set(false);
    this.pinned = false;
  }

  // Mouse only: touch has no hover, and its emulated events would open and close in one tap.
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

  /** Keyboard focus moving to something outside (no target = a click elsewhere, handled below). */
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
