import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../core/ui/icon.component';
import { PickOption } from './pick.component';

/** Up to this many short choices (no counts) are a segmented control on a phone; more, or longer, open a sheet. */
const SEGMENT_MAX = 3, SEGMENT_LABEL = 14;

/**
 * Switching what a section shows (docs/design.md §7.2). PC: underline tabs (.view-tabs). Phone, one rule everywhere (option A,
 * 30-10-2026): up to three short choices are a segmented control the width of the screen; more, or long names, or counts, are
 * one row ("Ver" over the current choice) that opens a bottom sheet with every choice, the look of the Filtros sheet. Never a
 * row that wraps or is cut at the edge. `phone` forces one of the two when the rule picks wrong. Two switches in one section sit
 * side by side in a `.sw-row`, both as sheets (phone="sheet"): never two rows of choosers stacked.
 */
@Component({
  selector: 'vp-switch',
  standalone: true,
  imports: [IconComponent],
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="wide-only" [class.view-tabs]="wide() === 'tabs'" [class.choice]="wide() === 'chips'" role="group" [attr.aria-label]="label()">
      @if (wide() === 'chips' && caption()) { <span class="choice-label">{{ caption() }}</span> }
      @for (o of options(); track o.key) {
        <button type="button" [class.on]="o.key === value()" [attr.aria-pressed]="o.key === value()" [disabled]="o.disabled" (click)="pick.emit(o.key)">
          {{ o.label }}@if (o.count != null) { <b>{{ o.count }}</b> }
        </button>
      }
    </div>
    @if (segmented()) {
      <div class="segctl phone-only" role="group" [attr.aria-label]="label()">
        @for (o of options(); track o.key) {
          <button type="button" [class.on]="o.key === value()" [attr.aria-pressed]="o.key === value()" [disabled]="o.disabled" (click)="pick.emit(o.key)">{{ o.label }}</button>
        }
      </div>
    } @else {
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
      .wide-only { display: none; }
      .phone-only { display: flex !important; }
      .segctl.phone-only { display: grid !important; }
    }
  `
})
export class SwitchComponent {
  readonly options = input.required<PickOption[]>();
  readonly value = input.required<string>();
  readonly label = input.required<string>();
  /** Phone: 'auto' follows the rule above; 'segment' or 'sheet' force one. */
  readonly phone = input<'auto' | 'segment' | 'sheet'>('auto');
  /** PC look: underline tabs, or the .choice chips a section used before (its PC look stays as it was). */
  readonly wide = input<'tabs' | 'chips'>('tabs');
  /** Chips on PC: muted words before them ("Ver", "Ano"). */
  readonly caption = input('');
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
