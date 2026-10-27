import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * One line under the head of a screen the lobbying law will add to: says what the law adds that this list does not have, and
 * points to /lei-do-lobby. Pareceres and Consultas do not carry it: the law does not change what they list.
 */
@Component({
  selector: 'vp-lobby-note',
  standalone: true,
  imports: [RouterLink],
  template: `<p class="lobby-note"><ng-content />{{ ' ' }}<a routerLink="/lei-do-lobby">O que muda com a lei do lobby ›</a></p>`,
  styles: `
    :host { display: block; }
    .lobby-note { margin: 0; padding: 10px 14px; border-radius: var(--radius); background: var(--band); font-size: 14px; line-height: 1.45; color: var(--muted); max-width: 70ch; }
    .lobby-note a { font-weight: 600; white-space: nowrap; }
  `
})
export class LobbyNoteComponent {}
