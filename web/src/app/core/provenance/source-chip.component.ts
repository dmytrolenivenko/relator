import { Component, computed, inject, input } from '@angular/core';
import { SourceRef } from '../models/party.models';
import { ProvenanceService, ReceiptItem } from './provenance.service';

/**
 * The quiet source link of a section, head or card (one each, docs/design.md §7.8): the green word «Fontes», always that word
 * (decision D4, 07-12-2026), for one value or many; the receipt lists them and the aria-label says how many. It stands only in the
 * heading's tools slot (`vp-section-head`), the L3 head, under a strip or in a card's foot, never in a count line or a sentence. Opens the receipt: which official file, which field, which rule, and where to check it yourself.
 */
@Component({
  selector: 'vp-src',
  standalone: true,
  template: `
    <button type="button" class="src" [attr.aria-label]="aria()" (click)="open($event)">Fontes</button>
  `,
  styles: `
    :host { display: inline-block; vertical-align: baseline; line-height: 1.2; }
    /* Plain green text button, the same word for one value and for a list */
    .src {
      position: relative; cursor: pointer; padding: 2px 0; margin: 0; border: 0; background: none;
      font: 600 13px/1.2 var(--sans); letter-spacing: 0; text-transform: none; color: var(--green); white-space: nowrap;
      text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px;
    }
    /* 32px touch target without moving anything around it */
    .src::before { content: ''; position: absolute; inset: -8px -4px; }
    .src:hover { text-decoration-color: var(--green); }
    .src:focus-visible { outline: 2px solid var(--green); outline-offset: 3px; border-radius: 2px; }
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

  readonly aria = computed(() => 'Fontes (' + (this.items()?.length ?? 1) + '): ' + (this.title() ?? this.label()));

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
