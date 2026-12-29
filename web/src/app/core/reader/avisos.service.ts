import { Injectable, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, forkJoin, map, of } from 'rxjs';
import { ActivityService } from '../data/activity.service';
import { PartiesService } from '../data/parties.service';
import { THEMES } from '../site/themes';
import { FollowKind } from './follow-rules';
import { AVISOS_KEY, AvisosLink, AvisosState, ServerFollow, readLink, turnstileKeyFor } from './avisos-rules';

/** An answer of the alerts' Worker: the HTTP status and its JSON (null when there was none, or no network: status 0). */
export interface ApiAnswer<T = Record<string, unknown>> { status: number; body: (T & { error?: string }) | null }
export type StateAnswer = ApiAnswer<AvisosState & { ok: true; local?: ServerFollow[]; full?: ServerFollow[]; token?: string }>;

interface TurnstileApi {
  render(el: HTMLElement, o: { sitekey: string; callback: (t: string) => void; 'expired-callback': () => void; 'error-callback': () => void; language: string; appearance?: string }): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global { interface Window { turnstile?: TurnstileApi } }

/**
 * The email alerts, on this device (plan docs/ToDo/plano-seguir-email.md §1, F4; the server is worker/follow.mjs). Nothing here runs
 * until the visitor asks for email: before that the follow list never leaves the browser. After a confirm (or an opened /eu link) this
 * browser keeps the private link (AVISOS_KEY) and every «Seguir» tap also updates the server list (sync). Requests carry no cookie and
 * no referrer; the link's token is sent in the body, never in an address the server logs.
 */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly parties = inject(PartiesService);
  private readonly activity = inject(ActivityService);

  /** The link this browser holds (null = the email alerts are not set up here). */
  readonly link = signal<AvisosLink | null>(this.read());

  connect(token: string): void {
    const l = { token, at: new Date().toISOString() };
    this.link.set(l);
    try { localStorage.setItem(AVISOS_KEY, JSON.stringify(l)); } catch { /* storage blocked: kept for this tab */ }
  }

  disconnect(): void {
    this.link.set(null);
    try { localStorage.removeItem(AVISOS_KEY); } catch { /* nothing kept */ }
  }

  subscribe(b: { email: string; frequency: 'daily' | 'weekly'; follows: ServerFollow[]; consent: boolean; political: boolean; turnstile: string }): Promise<ApiAnswer<{ ok: true; local: ServerFollow[] }>> {
    return this.post('/api/subscribe', b);
  }
  resendLink(email: string, turnstile: string): Promise<ApiAnswer> { return this.post('/api/resend-link', { email, turnstile }); }
  confirm(t: string): Promise<StateAnswer> { return this.post('/api/confirm', { t }); }
  load(t: string): Promise<StateAnswer> { return this.post('/api/eu', { t }); }
  manage(t: string, ops: { add?: ServerFollow[]; remove?: ServerFollow[]; frequency?: 'daily' | 'weekly'; political?: boolean; receive?: boolean; newLink?: boolean }): Promise<StateAnswer> {
    return this.post('/api/follow', { t, ...ops });
  }
  remove(t: string): Promise<ApiAnswer> { return this.post('/api/delete', { t }); }

  /** A «Seguir» tap on a device with the link: the same change on the server. Best effort; a party without the consent stays here. */
  sync(add: ServerFollow[], remove: ServerFollow[]): void {
    const l = this.link();
    if (!l || (!add.length && !remove.length)) return;
    void this.manage(l.token, { add, remove }).then(a => { if (a.status === 404) this.disconnect(); });
  }

  /** Names for follows that came from the server (it keeps codes only): the files are read only for the kinds that need them. */
  namesFor(list: readonly ServerFollow[]): Observable<(kind: FollowKind, ref: string) => string | null> {
    const need = (k: string) => list.some(f => f.kind === k);
    return forkJoin({
      p: need('partido') ? this.parties.file$.pipe(map(f => new Map(f.parties.map(p => [p.code, p.name.value])))) : of(new Map<string, string>()),
      a: need('iniciativa') || need('deputado') ? this.activity.file$.pipe(map(f => ({ i: f.initiatives as Record<string, { title: string }>, d: f.deputyNames ?? {} })))
        : of({ i: {} as Record<string, { title: string }>, d: {} as Record<string, string> })
    }).pipe(map(({ p, a }) => (kind: FollowKind, ref: string) =>
      kind === 'partido' ? p.get(ref) ?? null : kind === 'deputado' ? a.d[ref] ?? null : kind === 'iniciativa' ? a.i[ref]?.title ?? null : kind === 'tema' ? THEMES.find(t => t.key === ref)?.label ?? null : null));
  }
  namesNow(list: readonly ServerFollow[]): Promise<(kind: FollowKind, ref: string) => string | null> {
    return firstValueFrom(this.namesFor(list)).catch(() => () => null);
  }

  /**
   * A Turnstile check in `el` (loaded from challenges.cloudflare.com only when a form needs it, never on page load). `onToken` gets
   * the answer, or '' when it expires or fails. Returns a function that resets the widget (after a refused answer) and one that removes it.
   */
  async turnstile(el: HTMLElement, onToken: (t: string) => void): Promise<{ reset: () => void; remove: () => void }> {
    const api = await loadTurnstile();
    const id = api.render(el, { sitekey: turnstileKeyFor(location.hostname), callback: onToken, 'expired-callback': () => onToken(''), 'error-callback': () => onToken(''), language: 'pt-PT', appearance: 'always' });
    return { reset: () => { onToken(''); api.reset(id); }, remove: () => api.remove(id) };
  }

  private async post<T>(url: string, body: unknown): Promise<ApiAnswer<T>> {
    try {
      const r = await fetch(url, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      return { status: r.status, body: await r.json().catch(() => null) };
    } catch { return { status: 0, body: null }; }
  }

  private read(): AvisosLink | null {
    try { return readLink(JSON.parse(localStorage.getItem(AVISOS_KEY) ?? 'null')); } catch { return null; }
  }
}

let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return loading ??= new Promise<TurnstileApi>((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => window.turnstile ? ok(window.turnstile) : ko(new Error('turnstile'));
    s.onerror = () => { loading = null; ko(new Error('turnstile')); };
    document.head.appendChild(s);
  });
}
