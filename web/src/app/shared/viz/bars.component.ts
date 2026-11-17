import { Component, computed, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { RevealDirective } from '../reveal.directive';
import { TapPeekService } from '../../core/ui/tap-peek.service';

/** One bar: `value` sets its height (drawn in the order given); `text` is the value on the name card; `color` its fill. */
export interface BarItem { key: string; label: string; value: number; text: string; sub?: string; color?: string }

/**
 * The bars of "Os mais ativos" on /deputados (ends.component), for any list: one thin bar per row, tallest first, the pointed one
 * lit with its name card over it, the rest faded. A click picks the bar; the page finds that row in the list below. The chart
 * rises as one piece when it comes into view, and again whenever the list it draws changes (a new tab or button).
 */
@Component({
  selector: 'vp-bars',
  standalone: true,
  imports: [RevealDirective],
  template: `
    <div class="scroll" [style.--n]="items().length">
      @for (k of [key()]; track k) {
        <div #sky class="sky" vpReveal [style.max-width.px]="items().length * 28" [class.spot]="hover() !== null || !!selected()" role="group" [attr.aria-label]="label()"
          (pointermove)="track($event)" (pointerleave)="hover.set(null)" (click)="clickAt($event)">
          @for (b of items(); track b.key; let i = $index) {
            <button type="button" class="bar" [class.hl]="hover() === i" [class.on]="b.key === selected()" [style.height.%]="h(b.value)" [style.background]="b.color ?? 'var(--amount)'"
              [style.--gw]="hover() === i || b.key === selected() ? grow(b.value).w + 'px' : null" [style.--gh]="hover() === i || b.key === selected() ? grow(b.value).h + 'px' : null"
              [attr.aria-label]="b.label + ', ' + b.text" (focus)="hover.set(i)" (blur)="hover.set(null)"></button>
          }
          @if (!touch() && tip(); as t) {
            <div class="tip" [class.l]="t.x < 12" [class.r]="t.x > 88" [style.left.%]="t.x" [style.bottom]="'calc(' + t.h + '% + ' + (t.up + 14) + 'px)'" aria-hidden="true">
              <span class="t">@if (t.b.color) { <i [style.background]="t.b.color"></i> }<b>{{ t.b.label }}</b></span>
              <span class="n"><b>{{ t.b.text }}</b> · {{ t.i + 1 }}.º de {{ items().length }}</span>
              @if (t.b.sub) { <span class="n">{{ t.b.sub }}</span> }
            </div>
          }
        </div>
      }
      <div class="axis" [style.max-width.px]="items().length * 28"><span>{{ hi() }}</span><span>{{ lo() }}</span></div>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .sky { position: relative; display: flex; align-items: flex-end; height: 200px; margin-top: 12px; cursor: pointer; transform-origin: 50% 100%; }
    .sky.rv-pre { transform: scaleY(0); }
    .sky.rv-in { animation: sky-rise var(--rv-dur) var(--ease-move) backwards; }
    @keyframes sky-rise { from { transform: scaleY(0); } }
    .bar { position: relative; flex: 1 1 0; min-width: 1px; min-height: 2px; border: 0; border-right: 1px solid var(--surface); background-clip: padding-box; padding: 0; border-radius: 2px 2px 0 0; cursor: pointer; transition: opacity .22s ease; }
    .sky.spot .bar, .sky:has(.bar.peeked) .bar { opacity: .32; }
    .sky.spot .bar.hl, .sky.spot .bar.on, .sky .bar.peeked { opacity: 1; transition: none; }
    /* Touch: the tapped bar is lit like a pointed one while its card (TapPeekService) is open. */
    .bar.peeked { outline: none; z-index: 2; }
    .bar.hl, .bar.on, .bar:focus-visible { z-index: 2; outline: none; }
    .bar.hl::before, .bar.on::before, .bar.peeked::before, .bar:focus-visible::before { content: ""; position: absolute; left: 50%; bottom: 0; width: var(--gw, calc(100% + 6px)); height: var(--gh, calc(100% + 8px));
      transform: translateX(-50%); background: inherit; background-clip: border-box; border-radius: 3px 3px 0 0; pointer-events: none; }
    /* Touch: the tapped bar grows in quickly (.1s) and settles back gently (.3s), the pace of the weekly charts; the others fade the
       same way. Its grown copy is always there, the bar's own size at rest, so letting go can animate too. (PC hover stays instant:
       it follows the pointer across the bars.) */
    @media (hover: none) {
      .bar { transition: opacity .3s ease; }
      .sky:has(.bar.peeked) .bar:not(.peeked) { transition: opacity .1s ease-out; }
      .bar::before { content: ""; position: absolute; left: 50%; bottom: 0; width: 100%; height: 100%; transform: translateX(-50%); background: inherit;
        border-radius: 2px 2px 0 0; pointer-events: none; transition: width .3s ease, height .3s ease; }
      .bar.peeked::before { transition: width .1s ease-out, height .1s ease-out; }
    }
    .tip { position: absolute; z-index: 5; display: grid; gap: 2px; padding: 8px 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px;
      box-shadow: 0 6px 18px rgba(28, 38, 33, .16); font-size: 13px; color: var(--ink); white-space: nowrap; pointer-events: none;
      transform: translateX(-50%); transition: left .08s linear, bottom .08s linear; animation: tip-in .12s ease-out; }
    .tip::after { content: ""; position: absolute; left: 50%; bottom: -6px; width: 10px; height: 10px; background: var(--surface);
      border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); transform: translateX(-50%) rotate(45deg); }
    .tip.l { transform: translateX(-16px); } .tip.l::after { left: 16px; }
    .tip.r { transform: translateX(calc(-100% + 16px)); } .tip.r::after { left: calc(100% - 16px); }
    .tip .t { display: flex; align-items: center; gap: 7px; }
    .tip i { width: 10px; height: 10px; border-radius: 2px; flex: none; }
    .tip b { font-weight: 600; }
    .tip .n { color: var(--muted); font-size: 12.5px; } .tip .n b { color: var(--ink); }
    @keyframes tip-in { from { opacity: 0; } to { opacity: 1; } }
    .axis { display: flex; justify-content: space-between; margin-top: 4px; font-size: 12px; color: var(--muted); }
    @media (max-width: 560px) {
      /* A soft edge shadow shows on whichever side has more to scroll to (and nowhere when the chart fits). */
      .scroll { overflow-x: auto; overscroll-behavior-x: contain;
        background: linear-gradient(to right, var(--surface) 30%, transparent) left / 28px 100% no-repeat local,
                    linear-gradient(to left, var(--surface) 30%, transparent) right / 28px 100% no-repeat local,
                    linear-gradient(to right, rgba(0, 0, 0, .14), transparent) left / 12px 100% no-repeat scroll,
                    linear-gradient(to left, rgba(0, 0, 0, .14), transparent) right / 12px 100% no-repeat scroll; }
      /* A 7px bar is not tappable: its hit area is the whole column above it. */
      .bar::after { content: ""; position: absolute; left: -1px; right: -1px; bottom: 0; top: -300px; }
      .scroll .sky, .scroll .axis { min-width: calc(var(--n) * 8px); }
      .sky { height: 160px; }
      .tip { white-space: normal; width: max-content; max-width: 220px; }
    }
  `
})
export class BarsComponent {
  readonly items = input.required<BarItem[]>();
  readonly selected = input<string | null>(null);
  readonly label = input('');
  readonly hi = input('mais');
  readonly lo = input('menos');
  /** Changes when the chart shows another list (a tab or button): the bars rise again. */
  readonly key = input('');
  readonly pick = output<string>();
  readonly hover = signal<number | null>(null);
  private readonly peek = inject(TapPeekService);
  /** The last click was a tap: the shared card stands in for the name card over the chart (which a sideways scroll would clip). */
  readonly touch = signal(false);
  private readonly max = computed(() => Math.max(1e-9, ...this.items().map(b => b.value)));
  h(v: number): number { return 100 * Math.max(0, v) / this.max(); }
  /** The name card over the pointed bar (or the selected one). */
  readonly tip = computed(() => {
    const items = this.items(), sel = this.selected();
    const i = this.hover() ?? (sel ? items.findIndex(b => b.key === sel) : -1);
    if (i === null || i < 0 || !items[i]) return null;
    return { i, b: items[i], x: 100 * (i + 0.5) / items.length, h: this.h(items[i].value), up: this.grow(items[i].value).up };
  });

  private readonly sky = viewChild<ElementRef<HTMLElement>>('sky');
  private readonly box = signal({ w: 0, h: 0 });
  private readonly measure = effect(onCleanup => {
    const el = this.sky()?.nativeElement;
    if (!el || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => this.box.set({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    onCleanup(() => ro.disconnect());
  });

  /** The pointed bar's size in pixels: the smaller it is, the more it grows (an almost empty one to ~12px wide, ~30px taller; a tall one by 8px). */
  grow(value: number): { w: number; h: number; up: number } {
    const { w, h } = this.box(), n = this.items().length || 1;
    const barW = Math.max(1, (w || 600) / n - 1), barH = Math.max(2, (this.h(value) / 100) * (h || 200));
    const up = Math.max(8, 30 - barH / 5);
    return { w: Math.round(Math.max(barW + 6, 12)), h: Math.round(barH + up), up: Math.round(up) };
  }

  /** The pointer's horizontal position picks the bar: its whole strip counts, even the empty space above it. */
  private columnAt(e: MouseEvent): number {
    const n = this.items().length, box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * n)));
  }
  track(e: PointerEvent): void {
    if (e.pointerType === 'touch' || !this.items().length) return;
    const i = this.columnAt(e);
    if (this.hover() !== i) this.hover.set(i);
  }
  /** Touch: a tap opens the shared card over the bar (its name, value and place); a tap on the card picks it. */
  clickAt(e: MouseEvent): void {
    if (!this.items().length) return;
    const i = (e as PointerEvent).pointerType === 'mouse' ? (this.hover() ?? this.columnAt(e)) : this.columnAt(e);
    const b = this.items()[i];
    this.touch.set(this.peek.isTap(e));
    if (!this.touch()) { this.pick.emit(b.key); return; }
    const bar = (e.currentTarget as HTMLElement).querySelectorAll('.bar')[i];
    if (bar) this.peek.show(bar, { head: b.label, lines: [`${b.text} · ${i + 1}.º de ${this.items().length}`, b.sub ?? ''], color: b.color }, () => this.pick.emit(b.key));
  }
}
