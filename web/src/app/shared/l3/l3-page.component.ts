import { Component } from '@angular/core';

/**
 * The layout of every L3 page (docs/design.md §6.5, §7.9): what is projected with `[top]` (head, key facts, the AI summary), then the
 * sections, all in one centred column. The side index («Nesta página») was removed on 09-12-2026 (owner: useless and confusing; the
 * content goes to the middle).
 */
@Component({
  selector: 'vp-l3-page',
  standalone: true,
  template: `
    <ng-content select="[top]" />
    <div class="body"><ng-content /></div>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
    .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 40px; min-width: 0; align-content: start; }
  `
})
export class L3PageComponent {}
