import { Component, ElementRef, inject, input, output, signal } from '@angular/core';
import { IconComponent } from '../core/ui/icon.component';

/** One option of a dropdown or a tab row. */
export interface PickOption {
  key: string;
  label: string;
  /** Shown after the label, in green (a count). */
  count?: number | string | null;
  /** A party colour dot before the label. */
  color?: string | null;
  /** The colour mark is a square: a theme or a type (docs/design.md §4.6: parties are circles). */
  square?: boolean;
  /** A symbol (core/ui/icon.component.ts) inside the square: a sub-theme. */
  icon?: string | null;
  /** One step in (a sub-theme under its theme). */
  indent?: boolean;
  disabled?: boolean;
}

/**
 * The site's dropdown (phones: the lists of a deputy, the parties on Deputados, "Ordenar por" on Partidos, the tabs
 * of a chart): a full-width button with the current choice, and a menu under it (.drop-btn / .drop, styles.css).
 * A tap outside or Escape closes it.
 */
@Component({
  selector: 'vp-pick',
  standalone: true,
  imports: [IconComponent],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'open.set(false)' },
  template: `
    @let cur = current();
    <button type="button" class="drop-btn" [attr.aria-expanded]="open()" [attr.aria-label]="label() + ': ' + (cur?.label ?? '')" (click)="toggle()">
      @if (prefix()) { <span class="drop-k">{{ prefix() }}</span> }
      @if (cur?.color) { <i [class.sq]="cur!.square" [class.ic]="cur!.icon" [style.background]="cur!.color">@if (cur!.icon) { <vp-icon [name]="cur!.icon!" /> }</i> }
      <span class="drop-v">{{ cur?.label }}</span>@if (cur?.count != null) { <b>{{ cur!.count }}</b> }
    </button>
    @if (open()) {
      <div class="drop" role="menu" [attr.aria-label]="label()">
        @for (o of options(); track o.key) {
          <button type="button" role="menuitemradio" [class.on]="o.key === value()" [class.ind]="o.indent" [attr.aria-checked]="o.key === value()" [disabled]="o.disabled"
                  (click)="choose(o.key)">
            @if (o.color) { <i [class.sq]="o.square" [class.ic]="o.icon" [style.background]="o.color">@if (o.icon) { <vp-icon [name]="o.icon" /> }</i> }{{ o.label }}@if (o.count != null) { <b>{{ o.count }}</b> }
          </button>
        }
      </div>
    }
  `,
  styles: `:host { position: relative; display: block; }`
})
export class PickComponent {
  readonly options = input.required<PickOption[]>();
  readonly value = input.required<string>();
  /** What the menu chooses (for screen readers). */
  readonly label = input.required<string>();
  /** Muted words before the choice on the button ("Ordenar por"). */
  readonly prefix = input<string>('');
  readonly pick = output<string>();

  readonly open = signal(false);
  private readonly host = inject(ElementRef<HTMLElement>);

  current(): PickOption | undefined {
    return this.options().find(o => o.key === this.value());
  }

  /** Opening centres the chosen option in the menu (it may be past the first rows); the page itself does not move. */
  toggle(): void {
    this.open.set(!this.open());
    if (this.open()) setTimeout(() => {
      const m = this.host.nativeElement.querySelector('.drop') as HTMLElement | null, on = m?.querySelector('.on') as HTMLElement | null;
      if (m && on) m.scrollTop = on.offsetTop - m.clientHeight / 2 + on.offsetHeight / 2;
    });
  }

  choose(key: string): void {
    this.open.set(false);
    this.pick.emit(key);
  }

  outside(e: Event): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.open.set(false);
  }
}
