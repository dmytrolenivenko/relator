import { Component, input, output } from '@angular/core';
import { PickComponent, PickOption } from './pick.component';

/**
 * Switching what a section shows: underline tabs (.view-tabs) on a wide screen; on a phone, where long official
 * labels would wrap, the same choices in the site's dropdown (unless `tabsOnPhone`).
 */
@Component({
  selector: 'vp-switch',
  standalone: true,
  imports: [PickComponent],
  template: `
    <div class="view-tabs" [class.wide-only]="!tabsOnPhone()" role="group" [attr.aria-label]="label()">
      @for (o of options(); track o.key) {
        <button type="button" [class.on]="o.key === value()" [attr.aria-pressed]="o.key === value()" [disabled]="o.disabled" (click)="pick.emit(o.key)">
          {{ o.label }}@if (o.count != null) { <b>{{ o.count }}</b> }
        </button>
      }
    </div>
    @if (!tabsOnPhone()) {
      <vp-pick class="phone-only" [options]="options()" [value]="value()" [label]="label()" (pick)="pick.emit($event)" />
    }
  `,
  styles: `
    :host { display: block; }
    .phone-only { display: none; }
    @media (max-width: 560px) {
      .wide-only { display: none; }
      .phone-only { display: block; }
    }
  `
})
export class SwitchComponent {
  readonly options = input.required<PickOption[]>();
  readonly value = input.required<string>();
  readonly label = input.required<string>();
  /** Few short choices: tabs on phones too. */
  readonly tabsOnPhone = input(false);
  readonly pick = output<string>();
}
