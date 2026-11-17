import { Component, computed, input } from '@angular/core';
import { ORG_GREY, euType } from '../site/org-types';

/**
 * The label of an organisation in a list row, the twin of vp-theme-chip (docs/design.md §4.7, §7.3): the same tinted `.theme-chip`
 * (a square in the type's colour and its name), coloured by the type of organisation, never by a theme. `category` is the EU register's
 * own category; one with no known type is grey and says so.
 */
@Component({
  selector: 'vp-org-chip',
  standalone: true,
  template: `<span class="theme-chip" [class.none]="!type()" [style.--tc]="color()"><i aria-hidden="true"></i><span class="sr-only">Tipo: </span>{{ label() }}</span>`,
  styles: `:host { display: inline-flex; min-width: 0; max-width: 100%; }`
})
export class OrgChipComponent {
  /** The EU register category of the organisation, word for word. */
  readonly category = input.required<string>();

  readonly type = computed(() => euType(this.category()));
  readonly color = computed(() => this.type()?.color ?? ORG_GREY);
  readonly label = computed(() => this.type()?.label ?? 'Sem tipo');
}
