import { Injectable, signal } from '@angular/core';

/**
 * The header's "Vota tu!" button always opens the games lobby, even mid-game. The router ignores a link to the page
 * you are already on, so the button also bumps this counter and the Vota tu page answers by going back to its hub.
 */
@Injectable({ providedIn: 'root' })
export class VotaTuLobbyService {
  readonly requests = signal(0);
  open(): void { this.requests.update(n => n + 1); }
}
