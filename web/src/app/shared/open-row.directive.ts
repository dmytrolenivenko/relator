import { Directive, ElementRef, effect, inject, input, untracked } from '@angular/core';
import { PageScroll } from '../core/site/list-page';

/**
 * vpOpenRow: the row a shared link opened (?abrir=, ?figura=, ?deputado=…) scrolls to the top of the screen once it is drawn, so a
 * link lands on the row and not one or two screens above it. Put it on the row (or the panel it opens) with whether it is the open one:
 *
 *   <li [vpOpenRow]="opened() === r.key"> … </li>
 *
 * It acts once, and only in the first seconds of a page opened by a link: not after Back (the reader's place wins), not when the
 * reader opens a row themselves (they tapped, so they are already looking at it), not once they have scrolled.
 */
@Directive({ selector: '[vpOpenRow]', standalone: true })
export class OpenRowDirective {
  readonly vpOpenRow = input(false);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, scroll = inject(PageScroll);
    let done = false;
    effect(() => {
      if (done || !this.vpOpenRow()) return;
      done = true;
      untracked(() => { if (scroll.mayReveal()) scroll.reveal(el); });
    });
  }
}
