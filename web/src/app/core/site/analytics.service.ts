import { Injectable } from '@angular/core';

export type AnalyticsEvent = 'view' | 'search' | 'download' | 'feedback' | 'claim' | 'game';

/** What a search that found nothing is counted as (never the typed text). */
export const NO_RESULT = '(sem resultado)';

/**
 * Privacy-safe counting (docs/dinheiro/build-spec.md §12): which event, on which page path, and for a search only the NIF of the page
 * found. Fire-and-forget POSTs to our own origin: no cookie, no storage of any kind, no visitor id, no referrer, never awaited,
 * never throws, and an error (the endpoints do not exist under `ng serve`) is dropped silently. A `game` event carries `g`: what
 * happened in Vota tu (`start:`, `step:`, `finish:`, `share:`, `again:` + a name), never an answer, a party, a theme or a score.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  /** `path` defaults to the page the visitor is on. `q` is only for `search`: the NIF of the page chosen or NO_RESULT. */
  event(name: AnalyticsEvent, detail?: { path?: string; q?: string | null; g?: string }): void {
    const body: { e: AnalyticsEvent; p: string; q?: string | null; g?: string } = { e: name, p: detail?.path ?? this.here() };
    if (name === 'search') body.q = detail?.q ?? NO_RESULT;
    if (name === 'game') body.g = detail?.g ?? '';
    this.post('/api/event', body);
  }

  /** The visitor's own words (≤500 characters, redacted by the Worker before storage), with the page and nothing else. */
  feedback(path: string, text: string): void {
    this.post('/api/feedback', { p: path, t: text.slice(0, 500) });
  }

  private here(): string {
    try { return location.pathname; } catch { return '/'; }
  }

  private post(url: string, body: unknown): void {
    try {
      fetch(url, { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify(body) })
        .catch(() => { /* best effort: dropped */ });
    } catch { /* no fetch, or a blocked request: dropped */ }
  }
}
