import { Component, input } from '@angular/core';
import { FlagSegment } from './flag-text';

/** A flag sentence from the catalogue: plain text, bold and the line's official link. */
@Component({
  selector: 'vp-flag-text',
  standalone: true,
  template: `@for (s of segments(); track $index) {@if (s.link) {<a [href]="href()" target="_blank" rel="noopener">{{ s.text }}</a>} @else if (s.bold) {<b>{{ s.text }}</b>} @else {{{ s.text }}}}`,
  styles: `
    :host { display: contents; }
    b { color: var(--ink); font-weight: 600; }
  `
})
export class FlagTextComponent {
  readonly segments = input.required<FlagSegment[]>();
  readonly href = input('https://www.parlamento.pt');
}
