import { Injectable, signal } from '@angular/core';

/**
 * The header's "Vota tu!" link (and the phone's raised disc) while the Vota tu page is already open: the router ignores a link to the
 * page you are on, so the link bumps `requests` and the page goes back to its three doors (docs/design.md §10.1).
 */
@Injectable({ providedIn: 'root' })
export class VotaTuLobbyService {
  readonly requests = signal(0);
  open(): void { this.requests.update(n => n + 1); }
}
