import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { Location } from '@angular/common';

interface TocEntry { id: string; label: string }

/** Where a heading counts as "being read": this far under the top of the window (the header is about 64px). */
const READ_LINE = 140;

/**
 * The layout of every L3 page (docs/design.md §6.5, §7.9): what is projected with `[top]` (head, key facts, the AI summary) across
 * the whole width, then the sections in one column with, on a wide screen, a small index on their left that stays in view.
 * The index is read from the page itself: every `section` heading (`.section-head h2[id]`) in the body, in order, so a block that
 * draws nothing (no joint initiatives, no hearings) has no entry and a new block needs no wiring. Under 760px, or with fewer
 * than two sections, there is no index.
 */
@Component({
  selector: 'vp-l3-page',
  standalone: true,
  template: `
    <ng-content select="[top]" />
    <div class="grid" [class.indexed]="toc().length > 1">
      @if (toc().length > 1) {
        <nav class="toc" aria-label="Nesta página">
          @for (s of toc(); track s.id) {
            <a [href]="href(s.id)" [class.on]="active() === s.id" [attr.aria-current]="active() === s.id ? 'location' : null" (click)="go($event, s.id)">{{ s.label }}</a>
          }
        </nav>
      }
      <div class="body" #body><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; container-type: inline-size; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; }
    .grid.indexed { grid-template-columns: 170px minmax(0, 1fr); }
    .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 40px; min-width: 0; align-content: start; }
    .toc { position: sticky; top: calc(var(--header-h, 0px) + 24px); align-self: start; display: grid; border-left: 2px solid var(--line); font-size: 13.5px; line-height: 1.35; }
    .toc a { margin-left: -2px; padding: 6px 0 6px 12px; border-left: 2px solid transparent; color: var(--muted); text-decoration: none; }
    .toc a:hover { color: var(--ink); }
    .toc a.on { color: var(--ink); font-weight: 600; border-left-color: var(--green); }
    @container (max-width: 760px) {
      .grid.indexed { grid-template-columns: minmax(0, 1fr); }
      .toc { display: none; }
    }
  `
})
export class L3PageComponent {
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  private readonly location = inject(Location);
  readonly toc = signal<TocEntry[]>([]);
  readonly active = signal<string | null>(null);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.body().nativeElement;
      const scan = () => {
        const next = Array.from(el.querySelectorAll<HTMLElement>('section .section-head h2[id]')).map(h => ({ id: h.id, label: headingText(h) }));
        const now = this.toc();
        if (next.length !== now.length || next.some((s, i) => s.id !== now[i].id || s.label !== now[i].label)) this.toc.set(next);
        read();
      };
      // The heading being read: the last one above the read line (the first one before any is reached).
      const read = () => {
        const hs = this.toc().map(s => document.getElementById(s.id)).filter((h): h is HTMLElement => !!h);
        let on = hs[0]?.id ?? null;
        for (const h of hs) if (h.getBoundingClientRect().top < READ_LINE) on = h.id;
        if (on !== this.active()) this.active.set(on);
      };
      let frame = 0;
      const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(read); };
      const watch = new MutationObserver(scan);
      watch.observe(el, { childList: true, subtree: true, characterData: true });
      window.addEventListener('scroll', onScroll, { passive: true });
      scan();
      destroy.onDestroy(() => { watch.disconnect(); window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); });
    });
  }

  /** A real address for each entry (this page + #id), so it can be opened in a new tab or copied. */
  href(id: string): string {
    return `${this.location.path().split('#')[0]}#${id}`;
  }

  go(e: MouseEvent, id: string): void {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    this.active.set(id);
  }
}

/** The heading's words without its muted qualifier (`small`) or its sources. */
function headingText(h: HTMLElement): string {
  const c = h.cloneNode(true) as HTMLElement;
  c.querySelectorAll('small, vp-src, vp-info, .sr-only').forEach(x => x.remove());
  return (c.textContent ?? '').replace(/\s+/g, ' ').trim();
}
