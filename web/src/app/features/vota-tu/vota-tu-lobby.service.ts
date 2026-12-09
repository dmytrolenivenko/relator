import { Injectable, signal } from '@angular/core';

/**
 * The header's "Vota tu!" link (and the phone's raised disc) while the Vota tu page is already open: the router ignores a link to the
 * page you are on, so the link bumps `requests` and the page goes back to its three doors (docs/design.md §10.1).
 * The header's Vota tu panel (04-12-2026) does the same for one game: the page reads `?jogo=` only when it opens, so a game picked
 * there while the page is open is passed through `game` (a new object each time, so the same game twice still counts).
 */
@Injectable({ providedIn: 'root' })
export class VotaTuLobbyService {
  readonly requests = signal(0);
  open(): void { this.requests.update(n => n + 1); }

  readonly game = signal<{ id: string } | null>(null);
  openGame(id: string): void { this.game.set({ id }); }
}
