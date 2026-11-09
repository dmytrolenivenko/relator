import { Component, input } from '@angular/core';

/** The sticky header of a `.ltab` list (docs/design.md §7.3): Estado · Iniciativa · Tema · the number's name. Hidden on a phone; for the eye only (aria-hidden). */
@Component({
  selector: 'vp-list-head',
  standalone: true,
  host: { class: 'lhead-row', 'aria-hidden': 'true' },
  template: `<span>Estado</span><span>Iniciativa</span><span>Tema</span><span class="r">{{ num() }}</span><span></span>`
})
export class ListHeadComponent {
  /** The number column's name: Ouvidos, Etapa or Resultado. */
  readonly num = input.required<string>();
}
