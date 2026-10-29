import { Component, computed, input } from '@angular/core';

/** One piece of a symbol: a closed shape, an open line, a mark inside a shape, or a small filled dot. */
type Part = ['sh' | 'ln' | 'ct' | 'pt', 'path', string] | ['sh' | 'ln' | 'ct' | 'pt', 'circle', number, number, number] | ['sh' | 'ln' | 'ct' | 'pt', 'rect', number, number, number, number, number];

/**
 * The site's symbols on a 24 grid, keyed by the section or screen they stand for (the keys of core/sections.ts): plain geometric
 * outlines of two or three pieces, so they read at 20px in the strip and the tab bar. Chosen 2026-10-29 (docs/design-cores-simbolos-3.html).
 */
export const ICONS: Record<string, Part[]> = {
  inicio: [['sh', 'path', 'M4.5 10.5 12 4.5l7.5 6V19.5h-15z'], ['ct', 'path', 'M10 19.5v-4.5h4v4.5']],
  parlamento: [['sh', 'path', 'M2.5 18a9.5 9.5 0 0 1 19 0z'], ['ct', 'path', 'M7.5 18a4.5 4.5 0 0 1 9 0']],
  financas: [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M14.6 9.3a3.6 3.6 0 1 0 0 5.4M8.6 11h4.4M8.6 13h4.4']],
  influencia: [['sh', 'circle', 12, 12, 2.8], ['ln', 'path', 'M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4']],
  procurar: [['sh', 'circle', 10.5, 10.5, 6], ['ln', 'path', 'M15 15l5 5']],
  partidos: [['ln', 'path', 'M6.5 21V3.5'], ['sh', 'path', 'M6.5 4.5h11l-2.5 3.75 2.5 3.75h-11z']],
  deputados: [['sh', 'circle', 12, 8, 3.6], ['sh', 'path', 'M5 20.5a7 7 0 0 1 14 0z']],
  votacoes: [['sh', 'rect', 8, 3.5, 8, 8, 1], ['sh', 'rect', 4, 11, 16, 9.5, 2], ['ct', 'path', 'M9.5 14.5h5']],
  iniciativas: [['sh', 'rect', 5.5, 3, 13, 18, 2], ['ct', 'path', 'M12 8.5v7M8.5 12h7']],
  orcamento: [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M12 12V3.5M12 12l6 6']],
  contratos: [['sh', 'rect', 5.5, 3, 13, 18, 2], ['ct', 'path', 'M9 8h6M9 12h6M9 16h3']],
  entidades: [['sh', 'rect', 5.5, 5, 13, 15.5, 1.5], ['ct', 'path', 'M9 9h2M13 9h2M9 13h2M13 13h2'], ['ln', 'path', 'M3 20.5h18']],
  concorrencia: [['sh', 'rect', 4, 12, 4, 8.5, 1], ['sh', 'rect', 10, 6, 4, 14.5, 1], ['sh', 'rect', 16, 9.5, 4, 11, 1]],
  oportunidades: [['sh', 'rect', 4, 5.5, 16, 15, 2], ['ct', 'path', 'M4 10h16'], ['ln', 'path', 'M8.5 3.5v3.5M15.5 3.5v3.5']],
  leis: [['sh', 'path', 'M3.5 5.5h6a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 0-2.5-2.5h-6z'], ['sh', 'path', 'M20.5 5.5h-6A2.5 2.5 0 0 0 12 8v12a2.5 2.5 0 0 1 2.5-2.5h6z']],
  'em-discussao': [['sh', 'path', 'M4 5h16v11h-9l-4.5 3.5V16H4z'], ['ct', 'path', 'M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01']],
  audicoes: [['sh', 'rect', 9, 3, 6, 11, 3], ['ln', 'path', 'M6 11a6 6 0 0 0 12 0M12 17v4']],
  'registo-ue': Array.from({ length: 12 }, (_, i): Part => ['pt', 'circle', +(12 + 8 * Math.sin(i * Math.PI / 6)).toFixed(2), +(12 - 8 * Math.cos(i * Math.PI / 6)).toFixed(2), 1.35]),
  'lei-do-lobby': [['sh', 'path', 'M5 5.5h11l3 3-3 3H5z'], ['ln', 'path', 'M9 11.5V21']]
};

/** A symbol by key, drawn in the current text colour. Decorative: the name always sits next to it (or in the link's label). */
@Component({
  selector: 'vp-icon',
  standalone: true,
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      @for (p of parts(); track $index) {
        @switch (p[1]) {
          @case ('path') { <path [attr.class]="p[0]" [attr.d]="p[2]" /> }
          @case ('circle') { <circle [attr.class]="p[0]" [attr.cx]="p[2]" [attr.cy]="p[3]" [attr.r]="p[4]" /> }
          @case ('rect') { <rect [attr.class]="p[0]" [attr.x]="p[2]" [attr.y]="p[3]" [attr.width]="p[4]" [attr.height]="p[5]" [attr.rx]="p[6]" /> }
        }
      }
    </svg>
  `,
  styles: `
    :host { display: inline-block; flex: none; width: 1em; height: 1em; line-height: 0; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; }
    .sh, .ln, .ct { fill: none; stroke: currentColor; stroke-width: var(--icon-stroke, 1.7); stroke-linecap: round; stroke-linejoin: round; }
    .pt { fill: currentColor; }
  `
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly parts = computed(() => (ICONS[this.name()] ?? []) as (string | number)[][]);
}
