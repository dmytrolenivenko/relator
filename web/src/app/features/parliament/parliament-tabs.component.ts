import { Component, computed, input } from '@angular/core';
import { SECTIONS } from '../../core/sections';

type Tab = 'partidos' | 'deputados' | 'votacoes' | 'iniciativas';

/**
 * The title of a Parlamento screen. Moving between Partidos, Deputados, Votações and Iniciativas is the card strip above it
 * (core/section-nav.component.ts, in the app shell), which also carries the shared filters between the two lists.
 */
@Component({
  selector: 'vp-parliament-tabs',
  standalone: true,
  template: `<h1>{{ label() }}</h1>`,
  styles: `
    :host { display: block; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; line-height: 1.05; }
    @media (max-width: 560px) { h1 { font-size: 28px; line-height: 1.15; } }
  `
})
export class ParliamentTabsComponent {
  readonly tab = input.required<Tab>();
  readonly label = computed(() => SECTIONS.parlamento.screens.find(s => s.key === this.tab())?.label ?? '');
}
