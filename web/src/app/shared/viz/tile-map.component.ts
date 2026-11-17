import { Component, computed, input, output } from '@angular/core';
import { THEME_GREY } from '../../core/site/themes';
import { Palette, ramp } from './viz.util';

export interface TileItem { slug: string; label: string; text: string; tone: number | null }

/** Continental districts on a 6 × 8 grid, roughly where they are (col, row). Not a geography lesson: a place to point at. */
const POS: Record<string, [number, number]> = {
  'viana-do-castelo': [1, 0], braga: [2, 0], 'vila-real': [3, 0], braganca: [4, 0],
  porto: [1, 1], aveiro: [1, 2], viseu: [2, 2], guarda: [3, 2],
  leiria: [0, 3], coimbra: [1, 3], santarem: [2, 3], 'castelo-branco': [3, 3],
  lisboa: [0, 4], setubal: [1, 4], portalegre: [3, 4], evora: [2, 5], beja: [2, 6], faro: [2, 7]
};
const COLS = 6, ROWS = 8;

/**
 * Portugal as a grid of district tiles, coloured by the number being read; a click picks a district. Tiles pop in from the north
 * down and glide to the new colour when the lens changes. The islands are not tiles: the page lists them beside.
 */
@Component({
  selector: 'vp-tile-map',
  standalone: true,
  template: `
    <div class="grid" role="group" [attr.aria-label]="label()">
      @for (c of cells(); track c.key) {
        @if (c.t) {
          <button type="button" class="d" [class.on]="selected() === c.t.slug" [class.dim]="!!selected() && selected() !== c.t.slug" [class.ink]="(c.t.tone ?? 0) < .45" [style.background]="color(c.t.tone)" [style.--i]="c.i"
                  [attr.aria-pressed]="selected() === c.t.slug" (click)="pick.emit(c.t.slug)">
            <b>{{ c.t.label }}</b><span>{{ c.t.text }}</span>
          </button>
        } @else { <span class="gap"></span> }
      }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; max-width: 520px; }
    .gap { aspect-ratio: 1; }
    .d { aspect-ratio: 1; display: flex; flex-direction: column; justify-content: space-between; min-width: 0; padding: 7px 8px; border: 0; border-radius: 10px; color: #fff; font: inherit; text-align: left; cursor: pointer;
      transition: transform .15s, background .45s, box-shadow .15s, opacity .25s; animation: tl-pop .5s var(--ease-move) both; animation-delay: calc(var(--i) * 28ms); }
    .d.ink { color: var(--ink); }
    .d:hover { transform: scale(1.06); z-index: 2; box-shadow: 0 6px 16px rgba(15, 61, 42, .18); }
    .d:focus-visible { outline: 3px solid var(--green); outline-offset: 1px; }
    .d.on { outline: 3px solid var(--ink); outline-offset: 1px; z-index: 3; }
    .d.dim { opacity: .55; }
    .d b { font-size: 12.5px; line-height: 1.15; font-weight: 600; overflow-wrap: break-word; } .d span { font-size: 12px; font-weight: 600; }
    @keyframes tl-pop { from { opacity: 0; transform: scale(.8); } }
    @media (max-width: 420px) { .d b { font-size: 10px; } .d span { font-size: 10px; } .d { padding: 4px; } }
    @media (prefers-reduced-motion: reduce) { .d { animation: none; transition: none; } }
  `
})
export class TileMapComponent {
  readonly items = input.required<TileItem[]>();
  readonly selected = input<string | null>(null);
  readonly palette = input<Palette>('green');
  readonly label = input('Distritos');
  readonly pick = output<string>();

  readonly cells = computed(() => {
    const by = new Map(this.items().map(t => [t.slug, t]));
    return Array.from({ length: COLS * ROWS }, (_, k) => {
      const slug = Object.keys(POS).find(s => POS[s][0] === k % COLS && POS[s][1] === Math.floor(k / COLS));
      const t = slug ? by.get(slug) ?? null : null;
      return { key: k, t, i: Math.floor(k / COLS) * 2 + (k % COLS) };
    });
  });
  color(tone: number | null): string { return tone === null ? THEME_GREY : ramp(tone, this.palette()); }
}
