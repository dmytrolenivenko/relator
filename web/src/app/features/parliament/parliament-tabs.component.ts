import { Component, computed, input } from '@angular/core';
import { SECTIONS } from '../../core/site/sections';

type Tab = 'partidos' | 'deputados' | 'votacoes' | 'iniciativas' | 'governo';

/**
 * The title of a Parlamento screen. Moving between Partidos, Deputados, Votações and Iniciativas is the card strip above it
 * (core/ui/section-nav.component.ts, in the app shell), which also carries the shared filters between the two lists.
 */
@Component({
  selector: 'vp-parliament-tabs',
  standalone: true,
  template: `<h1>{{ label() }}</h1>`,
  styles: `
    :host { display: block; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; line-height: 1.05; }
    /* Phones: the strip of symbols above names the screen; the title stays for screen readers only (as in fin-head). */
    @media (max-width: 720px) { h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; } }
  `
})
export class ParliamentTabsComponent {
  readonly tab = input.required<Tab>();
  readonly label = computed(() => SECTIONS.parlamento.screens.find(s => s.key === this.tab())?.label ?? '');
}
