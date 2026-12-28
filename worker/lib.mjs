/**
 * worker/lib.mjs — relator.pt
 *
 * The only server code of the site: two POST endpoints that count what is read and take a line of feedback
 * (docs/dinheiro/build-spec.md §12), and the email alerts of «Seguir» (follow.mjs, the D1 database relator-avisos: what is stored
 * there and why is in that file and in docs/ToDo/plano-seguir-email.md). Everything else is served by the static assets, as before
 * (run_worker_first is only /api/*).
 *
 * What is stored per event: the event name, the page path and the DAY. Never: IP, user agent, referrer, cookies, a visitor or session id,
 * anything that links two visits, or the text of a search (only the NIF of the page found, or "(sem resultado)"). This file never reads
 * request headers and never logs request metadata (follow.mjs reads only content-length, and the secret or signature of its two machine
 * endpoints). Cloudflare itself still sees IPs to deliver pages; the privacy page says so.
 *
 * Storage of the counts is Workers Analytics Engine, which keeps data for 3 months (VERIFY against Cloudflare's current documentation
 * before the privacy page claims "90 dias"); the counts never touch the alerts' database. Analytics must never break a page: any error drops the event
 * silently and the answer is always 204. Rate limits are Cloudflare rules in front of /api/*, not code here (a Worker has no state to count in).
 */
import { ROUTES as FOLLOW_ROUTES, handleFollow } from './follow.mjs';
import { EMAIL, ID_WORDS, NINE_DIGITS, PERSON_TITLE_NAME, PHONE_LIKE } from '../tools/lib/constants.mjs';

export const EVENTS = ['view', 'search', 'download', 'feedback', 'claim', 'game'];
// What happened in Vota tu: a fixed verb and a short lower-case name, never an answer, a party, a theme or a score.
const GAME = /^(?:(?:start|share|again):(?:funil|cartas|cegas|percurso|duo|dia|primeira|diz)|finish:(?:funil|cartas|cegas|duo|dia|primeira|diz|percurso(?:-(?:5|10|15|20|mais))?)|step:(?:door|themes|swipe|d1|lines|d2|final|disagree|result|duo[a-z0-9-]{0,12}|p-(?:temas|prometem|queres|cartas|linhas|dossie|final|boletim|dia)))$/;
const MAX_BODY = 4_096, MAX_FEEDBACK = 500, MAX_PATH = 200, NO_RESULT = '(sem resultado)';
export const REDACTED = '[removido]';
// 9 or more digits split by spaces, dots or dashes ("912 345 678") are a phone number or an id, whatever the grouping.
const GROUPED_DIGITS = /\d(?:[\s.-]?\d){8,}/g;

/** R15 on a free text: e-mails, phones, 9-digit numbers, id words and "Dr. Name" never reach the store. */
export function redact(text) {
  return String(text ?? '')
    .replace(new RegExp(EMAIL.source, 'g'), REDACTED)
    .replace(GROUPED_DIGITS, REDACTED)
    .replace(new RegExp(PHONE_LIKE.source, 'g'), REDACTED)
    .replace(new RegExp(NINE_DIGITS.source, 'g'), REDACTED)
    .replace(new RegExp(ID_WORDS.source, 'gi'), REDACTED)
    .replace(new RegExp(PERSON_TITLE_NAME.source, 'g'), REDACTED)
    .replace(/\s+/g, ' ').trim().slice(0, MAX_FEEDBACK);
}

/** The path alone: no query, no hash, nothing that is not a site path. */
export function cleanPath(p) {
  const s = String(p ?? '').split(/[?#]/)[0];
  return s.startsWith('/') && s.length <= MAX_PATH && /^[\w\-./%]+$/.test(s) ? s : '/';
}

const day = () => new Date().toISOString().slice(0, 10);
const noContent = () => new Response(null, { status: 204 });

async function readJson(request) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export async function handle(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  if (FOLLOW_ROUTES.includes(url.pathname)) return handleFollow(request, env, url);
  try {
    const body = await readJson(request);
    if (!body || typeof body !== 'object') return noContent();
    if (url.pathname === '/api/event') {
      if (!EVENTS.includes(body.e)) return noContent();
      // A search is counted by the NIF of the page found (or "no result") and never by what was typed.
      const q = body.e === 'search' ? (body.q === NO_RESULT || /^\d{9}$/.test(String(body.q ?? '')) ? body.q : NO_RESULT) : '';
      const g = body.e === 'game' && typeof body.g === 'string' ? body.g : '';
      if (body.e === 'game' && !GAME.test(g)) return noContent();
      env.EVENTS?.writeDataPoint({ indexes: ['event'], blobs: ['event', body.e, cleanPath(body.p), body.e === 'game' ? g : q, day()], doubles: [1] });
    } else if (url.pathname === '/api/feedback') {
      const t = redact(body.t);
      if (t) env.EVENTS?.writeDataPoint({ indexes: ['feedback'], blobs: ['feedback', 'feedback', cleanPath(body.p), t, day()], doubles: [1] });
    } else return new Response(null, { status: 404 });
  } catch { /* an event that cannot be stored is dropped: analytics never breaks a page */ }
  return noContent();
}
