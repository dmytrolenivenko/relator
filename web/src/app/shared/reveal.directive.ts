import { Directive, ElementRef, OnDestroy, afterNextRender, inject } from '@angular/core';

/**
 * vpReveal: the bars inside grow in once, the first time the block scrolls into view (styles.css, "Reveal").
 * The hidden start (.rv-pre) is set here, never in the CSS, so without JavaScript, or with reduced motion, every bar is simply
 * there. Children mark what moves: .grow-y (a column, from its base), .grow-x (a bar, from its start), .pop (a dot); --i staggers them.
 */
@Directive({ selector: '[vpReveal]', standalone: true })
export class RevealDirective implements OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private io: IntersectionObserver | null = null;

  constructor() {
    afterNextRender(() => {
      const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (still || typeof IntersectionObserver !== 'function') return;
      this.el.classList.add('rv-pre');
      this.io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        this.io?.disconnect();
        this.io = null;
        // One frame in the hidden state first, so a block already on screen still plays.
        requestAnimationFrame(() => { this.el.classList.remove('rv-pre'); this.el.classList.add('rv-in'); });
      }, { rootMargin: '0px 0px -8% 0px' });
      this.io.observe(this.el);
    });
  }

  ngOnDestroy(): void { this.io?.disconnect(); }
}
