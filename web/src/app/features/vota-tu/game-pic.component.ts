import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { gamePic } from './game-pics';

/**
 * A game's thumbnail outside the Vota tu page (the home's game cards). The markup is game-pics.ts, the same the hub draws; the
 * styles are the hub's `.vt .pic-*` rules re-rooted at `.gp`, because the home has no `.vt` ancestor. The picture rests on its
 * first frame and moves only while the card around it (`.gp-card`) is pointed at or focused, never in a loop (owner, 3-12-2026).
 * The markup is built here from constants, so it is trusted rather than sanitised (Angular would strip the `style` variables).
 */
@Component({
  selector: 'vp-game-pic',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'gp' },
  template: `<span [innerHTML]="html()"></span>`,
  styles: `
    .gp { --deep: #0F3D2A; --deep-2: #164D36; --deep-3: #2C5E47; --on-deep: #FFFFFF; --yellow: #FFD500; display: block; }
    .gp > span { display: contents; }
    .gp .pic { display: block; border-radius: 7px; background: var(--band); position: relative; overflow: hidden; height: 100%; min-height: 84px; }
    /* Íman */
    .gp .pic-fg .ring { position: absolute; left: 50%; top: 50%; width: 40%; height: 52%; transform: translate(-50%, -50%); border: 1px dashed var(--line-strong); border-radius: 50%; }
    .gp .pic-fg .you { position: absolute; left: 50%; top: 50%; width: 14px; height: 14px; margin: -7px; border-radius: 50%; border: 2px solid var(--ink); background: var(--bg); z-index: 2; }
    /* Rests at its start; pointed at, the three dots glide in, and on leaving they glide back (a transition, so out is as smooth as in). */
    .gp .pic-fg i { position: absolute; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: var(--c); left: var(--x0); top: var(--y0);
      transition: left .3s cubic-bezier(.2, .8, .2, 1), top .3s cubic-bezier(.2, .8, .2, 1); }
    .gp .pic-fg i.p { box-shadow: 0 0 0 2px var(--bg); }
    .gp-card:hover .pic-fg i.p, .gp-card:focus-visible .pic-fg i.p { left: var(--x2); top: var(--y2); transition: left .75s cubic-bezier(.5, 0, .3, 1), top .75s cubic-bezier(.5, 0, .3, 1); }
    /* Faz maioria */
    .gp .pic-mj { background: var(--band); display: grid; align-content: center; padding: 8px 10px; box-sizing: border-box; }
    .gp .pic-mj svg { display: block; width: 100%; height: auto; max-height: 100%; margin: 0 auto; }
    .gp .pic-mj circle.off { fill: var(--line-strong); }
    .gp .pic-mj circle:not(.off) { fill: var(--deep); }
    .gp .pic-mj .maj { stroke: var(--ink); stroke-width: 2; stroke-dasharray: 4 4; }
    .gp .pic-mj circle:not(.off) { transform-box: fill-box; transform-origin: center; transition: transform .35s ease-out; }
    .gp-card:hover .pic-mj circle:not(.off), .gp-card:focus-visible .pic-mj circle:not(.off) { transform: scale(1.4); transition: transform .35s ease-in-out; }
    .gp-card:hover .pic-mj circle:nth-child(3n+2):not(.off), .gp-card:focus-visible .pic-mj circle:nth-child(3n+2):not(.off) { transition-delay: .1s; }
    .gp-card:hover .pic-mj circle:nth-child(3n):not(.off), .gp-card:focus-visible .pic-mj circle:nth-child(3n):not(.off) { transition-delay: .2s; }
    /* Às cegas */
    .gp .pic-b { display: grid; align-content: center; gap: 9px; padding: 0 12px; }
    .gp .pic-b span { height: 6px; border-radius: 2px; background: var(--line-strong); display: block; }
    .gp .pic-b span:nth-child(2) { width: 70%; }
    .gp .pic-b span:nth-child(4) { width: 85%; }
    .gp .pic-b span.r { height: 12px; width: 62%; background: var(--deep); transition: background .4s, width .4s cubic-bezier(.2, .8, .2, 1); }
    .gp-card:hover .pic-b span.r, .gp-card:focus-visible .pic-b span.r { background: var(--yellow); width: 85%; }
    @media (prefers-reduced-motion: reduce) {
      .gp .pic-fg i, .gp .pic-mj circle { transition: none !important; } .gp .pic-b span.r { transition: none; }
    }
  `
})
export class GamePicComponent {
  readonly id = input.required<string>();
  private readonly san = inject(DomSanitizer);
  readonly html = computed(() => this.san.bypassSecurityTrustHtml(gamePic(this.id())));
}
