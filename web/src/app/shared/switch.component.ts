import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../core/ui/icon.component';
import { PickComponent, PickOption } from './pick.component';

/** Up to this many short choices (no counts, no colours) are a segmented control, on a PC and on a phone; more, or longer, are a dropdown. */
const SEGMENT_MAX = 4, SEGMENT_LABEL = 14;

/**
 * Switching what a section shows, or sorting a list (docs/design.md §7.2, decision D3, 07-12-2026): ONE rule on every screen.
 * Up to four short choices without counts or colours are a segmented control (.segctl): on a PC at its own width with the muted
 * `label` before it, on a phone the width of the screen. More, or long names, or counts, are a dropdown: on a PC a `vp-pick`
 * with the `label` before it, on a phone one row ("label" over the current choice) that opens a bottom sheet with every choice.
 * Never tabs, chips or pills that wrap, a row cut at the edge, or a bare `<select>`. `phone` forces 'segment' or 'sheet' for both
 * sizes when the rule picks wrong. Two switches in one section sit side by side in a `.sw-row` on a phone, both as sheets
 * (phone="sheet"): never two rows of choosers stacked.
 */
@Component({
  selector: 'vp-switch',
  standalone: true,
  imports: [IconComponent, PickComponent],
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    @if (segmented()) {
      <div class="sw-line">
        <span class="sw-k wide-only">{{ label() }}</span>
        <div class="segctl sw-seg" role="group" [attr.aria-label]="label()">
          @for (o of options(); track o.key) {
            <button type="button" [class.on]="o.key === value()" [attr.aria-pressed]="o.key === value()" [disabled]="o.disabled" (click)="pick.emit(o.key)">{{ o.label }}</button>
          }
        </div>
      </div>
    } @else {
      <div class="sw-line wide-only">
        <span class="sw-k">{{ label() }}</span>
        <vp-pick class="sw-pick" [options]="options()" [value]="value()" [label]="label()" (pick)="pick.emit($event)" />
      </div>
      @let cur = current();
      <button type="button" class="seg-pick phone-only" aria-haspopup="dialog" [attr.aria-expanded]="open()" [attr.aria-label]="label() + ': ' + (cur?.label ?? '')" (click)="show()">
        <span class="sp-t"><span class="sp-k">{{ label() }}</span>
        <span class="sp-v">@if (cur?.color) { <i [class.sq]="cur!.square" [style.background]="cur!.color"></i> }<span>{{ cur?.label }}</span>@if (cur?.count != null) { <b>{{ cur!.count }}</b> }</span></span>
      </button>
      @if (open()) {
        <!-- Moved to <body> when it opens: a reveal transform on any ancestor would otherwise pin "fixed" to it. -->
        <div #sheet class="seg-sheet">
          <div class="ss-back" (click)="close()"></div>
          <div class="ss-body" role="dialog" [attr.aria-label]="label()">
            <div class="ss-head"><b>{{ label() }}</b></div>
            @for (o of options(); track o.key) {
              <button type="button" [class.on]="o.key === value()" [class.ind]="o.indent" [attr.aria-pressed]="o.key === value()" [disabled]="o.disabled" (click)="choose(o.key)">
                @if (o.color) { <i [class.sq]="o.square" [class.ic]="o.icon" [style.background]="o.color">@if (o.icon) { <vp-icon [name]="o.icon" /> }</i> }
                <span>{{ o.label }}</span>@if (o.count != null) { <b>{{ o.count }}</b> }
              </button>
            }
          </div>
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .phone-only { display: none !important; }
    @media (max-width: 560px) {
      .wide-only { display: none !important; }
      .phone-only { display: flex !important; }
    }
  `
})
export class SwitchComponent {
  readonly options = input.required<PickOption[]>();
  readonly value = input.required<string>();
  /** What it switches: the muted word before the control on a PC, the title of the phone sheet, the accessible name. */
  readonly label = input.required<string>();
  /** 'auto' follows the rule above; 'segment' or 'sheet' force one (PC and phone alike). */
  readonly phone = input<'auto' | 'segment' | 'sheet'>('auto');
  readonly pick = output<string>();

  readonly open = signal(false);
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');

  readonly segmented = computed(() => {
    const p = this.phone(), o = this.options();
    if (p !== 'auto') return p === 'segment';
    return o.length <= SEGMENT_MAX && o.every(x => x.count == null && !x.color && x.label.length <= SEGMENT_LABEL);
  });
  readonly current = computed(() => this.options().find(o => o.key === this.value()));

  constructor() {
    effect(() => { const s = this.sheet()?.nativeElement; if (s && s.parentElement !== document.body) document.body.append(s); });
    // Leaving the page with the sheet open: the page scrolls again.
    inject(DestroyRef).onDestroy(() => this.close());
  }

  show(): void {
    this.open.set(true);
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => this.sheet()?.nativeElement.querySelector<HTMLElement>('button.on')?.focus());
  }
  close(): void {
    if (!this.open()) return;
    this.open.set(false);
    document.documentElement.style.overflow = '';
  }
  choose(key: string): void {
    this.close();
    this.pick.emit(key);
  }
}
