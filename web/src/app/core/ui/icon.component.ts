import { Component, computed, input } from '@angular/core';

/** One piece of a symbol: a closed shape, an open line, a mark inside a shape, or a small filled dot. */
type Part = ['sh' | 'ln' | 'ct' | 'pt', 'path', string] | ['sh' | 'ln' | 'ct' | 'pt', 'circle', number, number, number] | ['sh' | 'ln' | 'ct' | 'pt', 'rect', number, number, number, number, number];

/**
 * The site's symbols on a 24 grid, keyed by the section or screen they stand for (the keys of core/site/sections.ts): plain geometric
 * outlines of two or three pieces, so they read at 20px in the strip and the tab bar. Chosen 2026-10-29 (docs/design-cores-simbolos-3.html).
 */
export const ICONS: Record<string, Part[]> = {
  inicio: [['sh', 'path', 'M4.5 10.5 12 4.5l7.5 6V19.5h-15z'], ['ct', 'path', 'M10 19.5v-4.5h4v4.5']],
  parlamento: [['sh', 'path', 'M2.5 18a9.5 9.5 0 0 1 19 0z'], ['ct', 'path', 'M7.5 18a4.5 4.5 0 0 1 9 0']],
  financas: [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M14.6 9.3a3.6 3.6 0 1 0 0 5.4M8.6 11h4.4M8.6 13h4.4']],
  influencia: [['sh', 'circle', 12, 12, 2.8], ['ln', 'path', 'M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4']],
  procurar: [['sh', 'circle', 10.5, 10.5, 6], ['ln', 'path', 'M15 15l5 5']],
  /** The two branches' pages (31-10-2026, docs/design.md §6.1): Acompanhar's four sections as four squares, Temas as a tag,
   *  Seguidos as a bell (what is new in what you follow). */
  acompanhar: [['sh', 'rect', 4, 4, 16, 16, 2.5], ['ct', 'path', 'M12 4v16M4 12h16']],
  temas: [['sh', 'path', 'M3.5 4.5v7l9 9 8-8-9-9h-7a1 1 0 0 0-1 1z'], ['ct', 'circle', 8, 8, 1.6]],
  seguir: [['sh', 'path', 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z'], ['ln', 'path', 'M10 21h4']],
  /** Vota tu (the phone tab bar): a tick going into a ballot box. */
  'vota-tu': [['sh', 'rect', 4, 11, 16, 9.5, 2], ['ln', 'path', 'M8.5 6.5l2.5 2.5 5-5.5']],
  partidos: [['ln', 'path', 'M6.5 21V3.5'], ['sh', 'path', 'M6.5 4.5h11l-2.5 3.75 2.5 3.75h-11z']],
  deputados: [['sh', 'circle', 12, 8, 3.6], ['sh', 'path', 'M5 20.5a7 7 0 0 1 14 0z']],
  votacoes: [['sh', 'rect', 8, 3.5, 8, 8, 1], ['sh', 'rect', 4, 11, 16, 9.5, 2], ['ct', 'path', 'M9.5 14.5h5']],
  iniciativas: [['sh', 'rect', 5.5, 3, 13, 18, 2], ['ct', 'path', 'M12 8.5v7M8.5 12h7']],
  governo: [['sh', 'path', 'M3 9.5 12 4l9 5.5z'], ['ln', 'path', 'M6 11.5v6M10 11.5v6M14 11.5v6M18 11.5v6'], ['sh', 'rect', 3, 18.5, 18, 2.5, 0.5]],
  orcamento: [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M12 12V3.5M12 12l6 6']],
  contratos: [['sh', 'rect', 5.5, 3, 13, 18, 2], ['ct', 'path', 'M9 8h6M9 12h6M9 16h3']],
  entidades: [['sh', 'rect', 5.5, 5, 13, 15.5, 1.5], ['ct', 'path', 'M9 9h2M13 9h2M9 13h2M13 13h2'], ['ln', 'path', 'M3 20.5h18']],
  concorrencia: [['sh', 'rect', 4, 12, 4, 8.5, 1], ['sh', 'rect', 10, 6, 4, 14.5, 1], ['sh', 'rect', 16, 9.5, 4, 11, 1]],
  oportunidades: [['sh', 'rect', 4, 5.5, 16, 15, 2], ['ct', 'path', 'M4 10h16'], ['ln', 'path', 'M8.5 3.5v3.5M15.5 3.5v3.5']],
  leis: [['sh', 'path', 'M3.5 5.5h6a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 0-2.5-2.5h-6z'], ['sh', 'path', 'M20.5 5.5h-6A2.5 2.5 0 0 0 12 8v12a2.5 2.5 0 0 1 2.5-2.5h6z']],
  'em-discussao': [['sh', 'path', 'M4 5h16v11h-9l-4.5 3.5V16H4z'], ['ct', 'path', 'M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01']],
  audicoes: [['sh', 'rect', 9, 3, 6, 11, 3], ['ln', 'path', 'M6 11a6 6 0 0 0 12 0M12 17v4']],
  'registo-ue': Array.from({ length: 12 }, (_, i): Part => ['pt', 'circle', +(12 + 8 * Math.sin(i * Math.PI / 6)).toFixed(2), +(12 - 8 * Math.cos(i * Math.PI / 6)).toFixed(2), 1.35]),
  'lei-do-lobby': [['sh', 'path', 'M5 5.5h11l3 3-3 3H5z'], ['ln', 'path', 'M9 11.5V21']],
  // Key-number symbols (`vp-stat-strip`, docs/design.md §7.4): generic, never a section's own symbol (each is drawn unlike every navigation
  // key above: a bare € not Finanças' coin, a calendar with days not Oportunidades' blank one, a closed book not Leis' open one, a hand
  // microphone not Audições' studio one, two buildings not Entidades' one, a pennant not Partidos' flag, a folder not Temas' tag, two
  // bubbles not Em discussão's one); `s-<what it counts>`. Chosen in shared/ui/stat-icons.ts.
  's-count': [['ln', 'path', 'M9.5 4 8 20M16 4l-1.5 16M4.5 9h15.5M4 15h15.5']],
  's-people': [['sh', 'circle', 9, 8.5, 3], ['sh', 'path', 'M3.5 19.5a5.5 5.5 0 0 1 11 0z'], ['ln', 'path', 'M15.5 5.8a3 3 0 0 1 0 5.4M17.5 14.3a5.5 5.5 0 0 1 3 5.2']],
  's-star': [['sh', 'path', 'M12 3.5l2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.4l-5.2 3 1.2-5.8-4.4-4 5.9-.7z']],
  's-date': [['sh', 'rect', 4, 5.5, 16, 15, 2], ['ct', 'path', 'M4 10h16M8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17.2h.01M12 17.2h.01'], ['ln', 'path', 'M8.5 3.5v3.5M15.5 3.5v3.5']],
  's-clock': [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M12 7.5V12l3 2']],
  's-pin': [['sh', 'path', 'M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z'], ['ct', 'circle', 12, 10, 2.2]],
  's-check': [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M8 12.3l2.8 2.8 5.2-5.6']],
  's-cross': [['sh', 'circle', 12, 12, 8.5], ['ct', 'path', 'M9 9l6 6M15 9l-6 6']],
  's-euro': [['ln', 'path', 'M18 7a6.5 6.5 0 1 0 0 10M4.5 10.5h9M4.5 13.5h9']],
  's-percent': [['ln', 'path', 'M18 6 6 18'], ['sh', 'circle', 7.5, 7.5, 2.2], ['sh', 'circle', 16.5, 16.5, 2.2]],
  's-doc': [['sh', 'path', 'M6 3.5h8l4 4V20.5H6z'], ['ct', 'path', 'M9 12h6M9 16h6']],
  's-book': [['sh', 'path', 'M5 18.5v-13a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0 0 4h12'], ['ct', 'path', 'M9 8h6']],
  's-vote': [['ln', 'path', 'M4.5 8l2 2 3.5-4M13.5 8H20M4.5 16l2 2 3.5-4M13.5 16H20']],
  's-chat': [['sh', 'path', 'M3.5 4.5h11v8H9l-3.5 3v-3h-2z'], ['ln', 'path', 'M17.5 8.5h3v8h-2v3l-3.5-3h-4.5V15']],
  's-mic': [['sh', 'circle', 12, 7.5, 4], ['ln', 'path', 'M12 11.5v9M8.5 20.5h7']],
  's-building': [['sh', 'rect', 4, 9.5, 7, 11, 1], ['sh', 'rect', 11, 3.5, 9, 17, 1], ['ct', 'path', 'M14.5 7.5h2M14.5 11.5h2M14.5 15.5h2']],
  's-folder': [['sh', 'path', 'M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2.5H19a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z']],
  's-job': [['sh', 'rect', 3.5, 8, 17, 11.5, 2], ['ln', 'path', 'M9 8V6h6v2M3.5 13.5h17']],
  's-seat': [['ln', 'path', 'M6 12.5V7.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5'], ['sh', 'path', 'M3 12.5a1.5 1.5 0 0 1 3 0V15h12v-2.5a1.5 1.5 0 0 1 3 0V18H3z'], ['ln', 'path', 'M5 18v2M19 18v2']],
  's-flag': [['ln', 'path', 'M6.5 21V3.5'], ['sh', 'path', 'M6.5 4.5 18.5 8.5l-12 4z']],
  's-link': [['ln', 'path', 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1']],
  // Sub-themes (docs/design.md §4.4, docs/design-tema-icones.html): `t-<key of THEME_SUBS>`. They sit in a square of the theme's colour, so
  // they are plain lines that read at 12px; the symbol says WHICH sub-theme where two of them share a shade.
  't-saude': [['ln', 'path', 'M12 5v14M5 12h14']],
  't-trabalho': [['sh', 'rect', 4, 8, 16, 11, 2], ['ln', 'path', 'M9 8V6h6v2']],
  't-educacao': [['sh', 'path', 'M3 9l9-4 9 4-9 4z'], ['ln', 'path', 'M7 11.5V16c3 2 7 2 10 0v-4.5']],
  't-cultura': [['ln', 'path', 'M9 17V6l10-2v11'], ['sh', 'circle', 7, 17, 2], ['sh', 'circle', 17, 15, 2]],
  't-economia': [['ln', 'path', 'M5 19V11M12 19V6M19 19v-6']],
  't-habitacao': [['ln', 'path', 'M4 11l8-6 8 6M6 10v9h12v-9']],
  't-agricultura': [['ln', 'path', 'M12 20V8M12 12c-3 0-4-2-4-4 3 0 4 2 4 4zM12 12c3 0 4-2 4-4-3 0-4 2-4 4zM12 17c-3 0-4-2-4-4 3 0 4 2 4 4zM12 17c3 0 4-2 4-4-3 0-4 2-4 4z']],
  't-defesa': [['sh', 'path', 'M12 4l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V7z']],
  't-justica': [['ln', 'path', 'M12 5v14M7 19h10M5 8h14M5 8l-2 5h4zM19 8l-2 5h4z']],
  't-ambiente': [['sh', 'circle', 12, 12, 3.5], ['ln', 'path', 'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4']],
  't-financas': [['ln', 'path', 'M3 9l9-5 9 5M6 10v8M10 10v8M14 10v8M18 10v8M4 19h16']],
  't-externos': [['sh', 'circle', 12, 12, 8], ['ln', 'path', 'M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16']],
  't-reforma': [['sh', 'circle', 12, 12, 3], ['ln', 'path', 'M12 4v3M12 17v3M4 12h3M17 12h3M6.3 6.3l2.1 2.1M15.6 15.6l2.1 2.1M17.7 6.3l-2.1 2.1M8.4 15.6l-2.1 2.1']]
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
