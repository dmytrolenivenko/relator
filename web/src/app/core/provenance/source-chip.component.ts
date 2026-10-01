import { Component, inject, input } from '@angular/core';
import { SourceRef } from '../models/party.models';
import { ProvenanceService, ReceiptItem } from './provenance.service';

/**
 * The small "fonte" button next to a value. Opens the receipt: which official file,
 * which field, which rule, and where to check it yourself.
 *
 * Either one value (src + label + value) or several that sit together (items),
 * e.g. everything on a party card.
 */
@Component({
  selector: 'vp-src',
  standalone: true,
  template: `
    <button type="button" class="src" [attr.aria-label]="'Ver a fonte de: ' + (title() ?? label())" (click)="open($event)">fonte</button>
  `,
  styles: `
    :host { display: inline-block; vertical-align: middle; }
    .src {
      font: 500 10px/1 var(--mono); letter-spacing: .04em; text-transform: uppercase;
      color: var(--green); background: var(--green-soft); border: 1px solid transparent;
      border-radius: 999px; padding: 3px 7px; cursor: pointer;
    }
    .src:hover { border-color: var(--green); }
    .src:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
  `
})
export class SourceChipComponent {
  private readonly provenance = inject(ProvenanceService);

  readonly src = input<SourceRef>();
  readonly label = input<string>('');
  readonly value = input<string | number | null>(null);
  readonly verifyUrl = input<string>();

  /** Several values at once; when set, src/label/value are ignored. */
  readonly items = input<ReceiptItem[]>();
  readonly title = input<string>();

  open(event: Event): void {
    event.stopPropagation(); // chips sit inside clickable cards
    event.preventDefault();

    const items = this.items() ?? [{
      label: this.label(),
      value: this.value() === null ? '—' : String(this.value()),
      src: this.src()!,
      verifyUrl: this.verifyUrl()
    }];
    this.provenance.open({ title: this.title() ?? this.label(), items });
  }
}
