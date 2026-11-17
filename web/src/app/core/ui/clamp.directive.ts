import { Directive, ElementRef, OnDestroy, OnInit, inject, output } from '@angular/core';

/**
 * On a .clamp-3 element: says whether the clamp hides text right now (it depends on the screen width),
 * so the "Mostrar tudo" toggle only shows when there is something to show.
 */
@Directive({ selector: '[vpClamp]', standalone: true })
export class ClampDirective implements OnInit, OnDestroy {
  readonly overflow = output<boolean>({ alias: 'vpClamp' });
  private readonly el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly observer = new ResizeObserver(() => this.check());

  ngOnInit(): void {
    this.observer.observe(this.el);
  }

  ngOnDestroy(): void {
    this.observer.disconnect();
  }

  private check(): void {
    if (this.el.classList.contains('clamp-3')) this.overflow.emit(this.el.scrollHeight > this.el.clientHeight + 1);
  }
}
