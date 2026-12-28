/**
 * The pure rules of the email alerts on this device (no Angular, no DOM; tested by tools/test/avisos-rules.test.mjs): the private link
 * kept in this browser once the email is confirmed, how the server's list joins the browser's, and which follows stay only here.
 * The server side is worker/follow.mjs; the plan is docs/ToDo/plano-seguir-email.md (F4).
 */
import { FOLLOW_KINDS, FOLLOW_MAX, Follow, FollowKind, followKey } from './follow-rules';

/** Where this browser keeps its link to the server list (only after a confirm or an opened /eu link). */
export const AVISOS_KEY = 'relator.avisos.v1';
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
export const SITE = 'https://relator.pt';

/** The Turnstile site key of relator.pt (F0); any other address (localhost, a preview) gets Cloudflare's always-passing test key. */
export const TURNSTILE_KEY = '0x4AAAAAAG-ddvMlvpt-UUTm';
export const TURNSTILE_TEST_KEY = '1x00000000000000000000AA';
export const turnstileKeyFor = (host: string): string => host === 'relator.pt' || host === 'www.relator.pt' ? TURNSTILE_KEY : TURNSTILE_TEST_KEY;

/** The consent wording (the Worker logs its version: worker/follow.mjs WORDING; a test keeps both texts equal). */
export const CONSENT_TEXT = 'Quero receber por email as novidades do que sigo. Posso deixar de receber num clique.';
export const POLITICAL_TEXT = 'Aceito que o Relator guarde os partidos e deputados que sigo, para me enviar as novidades.';

/** Kinds the server keeps only with the separate political consent. */
export const isPolitical = (k: string): boolean => k === 'partido' || k === 'deputado';

export interface AvisosLink { token: string; at: string }

/** The saved link, or null for anything else. */
export function readLink(raw: unknown): AvisosLink | null {
  const o = raw && typeof raw === 'object' ? raw as Record<string, unknown> : null;
  const token = typeof o?.['token'] === 'string' ? o['token'] : '';
  return TOKEN_RE.test(token) ? { token, at: typeof o?.['at'] === 'string' ? o['at'] : '' } : null;
}

export const pageLink = (token: string): string => `${SITE}/eu/${token}`;

/** One follow as the server keeps it (codes and ids, no name). */
export interface ServerFollow { kind: string; ref: string; at?: string }

/** What /api/eu, /api/confirm and /api/follow answer. */
export interface AvisosState {
  status: 'pending' | 'active' | 'bounced' | 'unsubscribed';
  frequency: 'daily' | 'weekly';
  /** Masked («d••••@outlook.com»). */
  email: string;
  political: boolean;
  confirmedAt: string | null;
  lastSentDay: string | null;
  follows: ServerFollow[];
}

/**
 * The browser's list after the server's has joined it: everything here stays (in its order), then whatever the server holds that this
 * browser does not, with its name from `nameOf` (the ref when no name is known yet). Kinds the site does not show yet (deputado) wait
 * on the server. At most FOLLOW_MAX.
 */
export function joinServer(local: readonly Follow[], server: readonly ServerFollow[], nameOf: (kind: FollowKind, ref: string) => string | null): Follow[] {
  const keys = new Set(local.map(followKey)), out = [...local];
  for (const s of server) {
    const kind = s.kind as FollowKind;
    if (!FOLLOW_KINDS.includes(kind) || keys.has(`${kind}:${s.ref}`) || out.length >= FOLLOW_MAX) continue;
    keys.add(`${kind}:${s.ref}`);
    out.push({ kind, ref: s.ref, name: nameOf(kind, s.ref) ?? s.ref, ...(s.at ? { at: s.at } : {}) });
  }
  return out;
}

/** The server's follows this browser does not have yet. */
export function missingHere(local: readonly Follow[], server: readonly ServerFollow[]): ServerFollow[] {
  const keys = new Set(local.map(followKey));
  return server.filter(s => FOLLOW_KINDS.includes(s.kind as FollowKind) && !keys.has(`${s.kind}:${s.ref}`));
}

/** The browser's follows the server does not hold (a party without the political consent, or added before the link existed). */
export function onlyHere(local: readonly Follow[], server: readonly ServerFollow[]): Set<string> {
  const keys = new Set(server.map(s => `${s.kind}:${s.ref}`));
  return new Set(local.map(followKey).filter(k => !keys.has(k)));
}

/** The list as the server wants it in a request. */
export const toServer = (list: readonly { kind: string; ref: string }[]): { kind: string; ref: string }[] => list.map(f => ({ kind: f.kind, ref: f.ref }));

export const FREQUENCY_TEXT: Record<'daily' | 'weekly', string> = {
  daily: 'Todos os dias, só quando há novidades',
  weekly: 'Uma vez por semana, à segunda-feira'
};
