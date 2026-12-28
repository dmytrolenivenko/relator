/**
 * worker/follow.mjs — relator.pt
 *
 * The email alerts of «Seguir», server side (docs/ToDo/plano-seguir-email.md §3, §5, §7; phase F3). No registration: the email is the
 * only thing asked and the private link (relator.pt/eu/<token>) is the identity. The server only knows the list: codes and ids of what
 * is followed, never page content; the pages draw everything from the public data files.
 *
 * Rules kept here:
 * - Every endpoint is POST (the one-click unsubscribe is a POST too, RFC 8058). The confirm link opens an Angular page that asks for one
 *   more tap, so an email scanner that opens links confirms nothing.
 * - A private link's token is HMAC-SHA256(TOKEN_SECRET, id + link number), base64url; the database keeps only its SHA-256, so a copy of
 *   the database opens no one's page, and the daily alert can still put each subscriber's link in the email (dispatch.mjs). «Gerar novo
 *   link» raises the number: every older link stops. Sending the link again sends the same link, so a stranger cannot lock anyone out.
 * - Double opt-in: nothing but the confirmation email is sent before the address is confirmed; a pending row dies after 48 h.
 * - Parties and deputies are special data (GDPR art. 9): stored only with the separate political consent, which is logged.
 * - The answers to subscribe and resend-link never say whether an address is registered. At most 3 such emails per address per day.
 * - No request header is read but content-length (and, on /api/dispatch and /api/email-events only, their secret or signature); no IP,
 *   no user agent. Turnstile is checked without the visitor's IP.
 */
import { confirmEmail, linkEmail, send } from './mail.mjs';
import { dispatchRequest } from './dispatch.mjs';
import { emailEvents } from './webhook.mjs';

/** The consent wording, versioned (plan §7). A change of words = a new version; consent_log keeps which one was agreed to. */
export const WORDING = '2026-12-24';
export const CONSENT_TEXT = 'Quero receber por email as novidades do que sigo. Posso deixar de receber num clique.';
export const POLITICAL_TEXT = 'Aceito que o Relator guarde os partidos e deputados que sigo, para me enviar as novidades.';

export const FOLLOW_MAX = 200;
export const PENDING_HOURS = 48;
export const LINKS_PER_DAY = 3;
export const MAX_BODY = 16_384;
const POLITICAL = new Set(['partido', 'deputado']);
// The same refs as web/src/app/core/reader/follow-rules.ts (themes by their key's shape: the Worker does not load THEMES).
const REF = {
  partido: r => /^[A-Z][A-Za-z-]{0,11}$/.test(r),
  deputado: r => /^\d{1,9}$/.test(r),
  iniciativa: r => /^\d{1,9}$/.test(r),
  tema: r => /^[a-z][a-z0-9-]{0,39}$/.test(r),
  entidade: r => /^\d{9}$/.test(r)
};
export const KINDS = Object.keys(REF);
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export const ROUTES = ['/api/subscribe', '/api/confirm', '/api/eu', '/api/follow', '/api/unsubscribe', '/api/delete', '/api/resend-link', '/api/dispatch', '/api/email-events'];

/* ---------- small helpers */

export const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
export const nowOf = env => (env.NOW ? new Date(env.NOW()) : new Date());
export const dayOf = d => d.toISOString().slice(0, 10);

export function cleanEmail(e) {
  const s = String(e ?? '').trim().toLowerCase();
  return s.length <= 254 && EMAIL_RE.test(s) ? s : null;
}

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** 32 random bytes, base64url (43 characters): a placeholder hash while a new row has no id yet. */
export function newToken() { return b64url(crypto.getRandomValues(new Uint8Array(32))); }

/** The private link's token of subscriber `id`, link number `gen` (43 characters). Throws without TOKEN_SECRET. */
export async function tokenFor(env, id, gen) {
  if (!env.TOKEN_SECRET) throw new Error('no TOKEN_SECRET');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.TOKEN_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`relator-avisos:${id}:${gen}`))));
}
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/** Same length, every character compared: the check takes the same time whatever is wrong (secrets, signatures). */
export function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

export async function sha256(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** A list from a request: known kinds and well-formed refs only, no doubles, at most FOLLOW_MAX. */
export function cleanFollows(list) {
  const out = [], keys = new Set();
  for (const x of Array.isArray(list) ? list : []) {
    const kind = String(x?.kind ?? ''), ref = String(x?.ref ?? '');
    if (!Object.hasOwn(REF, kind) || !REF[kind](ref) || keys.has(`${kind}:${ref}`)) continue;
    keys.add(`${kind}:${ref}`);
    out.push({ kind, ref });
    if (out.length >= FOLLOW_MAX) break;
  }
  return out;
}

/** «d••••@outlook.com»: the page shows which address receives, without spelling it out to whoever was forwarded the link. */
export function maskEmail(e) {
  const [u, d] = e.split('@');
  return `${u[0]}${'•'.repeat(Math.min(Math.max(u.length - 1, 3), 8))}@${d}`;
}

async function readBody(request) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try { const v = JSON.parse(text); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}

/** Turnstile, server side. Without a secret or on any doubt: refused. The visitor's IP is not sent (it is optional). */
export async function turnstileOk(env, response) {
  if (!env.TURNSTILE_SECRET || typeof response !== 'string' || !response || response.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    return res.ok && (await res.json()).success === true;
  } catch { return false; }
}

/* ---------- the database */

const log = (db, id, action, at) =>
  db.prepare('INSERT INTO consent_log (subscriber_id, at, action, wording_version) VALUES (?, ?, ?, ?)').bind(id, at, action, WORDING);

/** A subscriber by its link's token (only the current link number opens it). */
async function byToken(db, token) {
  if (!TOKEN_RE.test(String(token ?? ''))) return null;
  return db.prepare('SELECT * FROM subscriber WHERE token_hash = ?').bind(await sha256(token)).first();
}

export async function followsOf(db, id) {
  const { results } = await db.prepare('SELECT kind, ref, created_at FROM follow WHERE subscriber_id = ? ORDER BY created_at, kind, ref').bind(id).all();
  return results.map(r => ({ kind: r.kind, ref: r.ref, at: r.created_at }));
}

async function state(db, s) {
  return {
    status: s.status, frequency: s.frequency, email: maskEmail(s.email), political: !!s.political,
    confirmedAt: s.confirmed_at, lastSentDay: s.last_sent_day, follows: await followsOf(db, s.id)
  };
}

/** Pending rows older than 48 h go, with their follows and consent lines (the request was never confirmed). */
async function dropStalePending(db, now) {
  const cut = new Date(now.getTime() - PENDING_HOURS * 3600_000).toISOString();
  const where = "SELECT id FROM subscriber WHERE status = 'pending' AND created_at < ?";
  await db.batch([
    db.prepare(`DELETE FROM follow WHERE subscriber_id IN (${where})`).bind(cut),
    db.prepare(`DELETE FROM consent_log WHERE subscriber_id IN (${where})`).bind(cut),
    db.prepare("DELETE FROM subscriber WHERE status = 'pending' AND created_at < ?").bind(cut)
  ]);
}

/** One more confirmation or link email for this address today? Counts it when yes. */
async function mayMail(db, s, now) {
  const day = dayOf(now), n = s.link_day === day ? s.link_n : 0;
  if (n >= LINKS_PER_DAY) return false;
  await db.prepare('UPDATE subscriber SET link_day = ?, link_n = ? WHERE id = ?').bind(day, n + 1, s.id).run();
  return true;
}

/** Sends without ever failing the request: the answer must not depend on whether the address exists. */
async function mail(env, to, msg) {
  try { await send(env, to, msg); return true; } catch { return false; }
}

function replaceFollows(db, id, follows, at) {
  return [
    db.prepare('DELETE FROM follow WHERE subscriber_id = ?').bind(id),
    ...follows.map(f => db.prepare('INSERT INTO follow (subscriber_id, kind, ref, created_at) VALUES (?, ?, ?, ?)').bind(id, f.kind, f.ref, at))
  ];
}

/* ---------- the endpoints */

/** The same answer whatever the address is (new, pending, confirmed, bounced, over the day's limit). */
const SENT = local => json(200, { ok: true, local });

async function subscribe(env, b) {
  const db = env.DB, now = nowOf(env), at = now.toISOString();
  const email = cleanEmail(b.email);
  if (!email) return json(400, { error: 'email' });
  if (b.consent !== true) return json(400, { error: 'consent' });
  if (!env.TOKEN_SECRET) return json(503, { error: 'indisponivel' });
  if (!(await turnstileOk(env, b.turnstile))) return json(403, { error: 'turnstile' });
  const frequency = b.frequency === 'weekly' ? 'weekly' : 'daily';
  const political = b.political === true;
  const all = cleanFollows(b.follows);
  // Without the separate consent a party stays in the browser only; the rest is stored (plan §7).
  const local = political ? [] : all.filter(f => POLITICAL.has(f.kind));
  const follows = political ? all : all.filter(f => !POLITICAL.has(f.kind));

  await dropStalePending(db, now);
  let s = await db.prepare('SELECT * FROM subscriber WHERE email = ?').bind(email).first();

  if (s?.status === 'bounced') return SENT(local);
  if (s && s.status !== 'pending') {
    // Confirmed once (receiving, or stopped): nothing changes from a form anyone can fill. The owner gets the link to their page,
    // where «Gerir» adds, removes and turns the emails back on. It is the same link as before: nothing stops working.
    if (await mayMail(db, s, now)) await mail(env, email, linkEmail(await tokenFor(env, s.id, s.token_gen)));
    return SENT(local);
  }
  // Pending and over the day's limit: the confirmation already sent stays valid, nothing changes.
  if (s && !(await mayMail(db, s, now))) return SENT(local);

  if (!s) {
    // The id makes the token: the row goes in with a random placeholder hash, then takes its own.
    await db.prepare('INSERT INTO subscriber (email, status, frequency, token_hash, political, created_at, link_day, link_n) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
      .bind(email, 'pending', frequency, await sha256(newToken()), political ? 1 : 0, at, dayOf(now)).run();
    s = await db.prepare('SELECT * FROM subscriber WHERE email = ?').bind(email).first();
    await db.prepare('UPDATE subscriber SET token_hash = ? WHERE id = ?').bind(await sha256(await tokenFor(env, s.id, s.token_gen)), s.id).run();
  } else {
    // Pending, asked again: the same confirmation link again, the list as asked now. The 48 h count from the first ask.
    await db.prepare('UPDATE subscriber SET frequency = ?, political = ? WHERE id = ?').bind(frequency, political ? 1 : 0, s.id).run();
  }
  const token = await tokenFor(env, s.id, s.token_gen);
  await db.batch([
    ...replaceFollows(db, s.id, follows, at),
    log(db, s.id, 'subscribe', at),
    ...(political ? [log(db, s.id, 'political_consent', at)] : [])
  ]);
  await mail(env, email, confirmEmail(token));
  return SENT(local);
}

async function confirm(env, b) {
  const db = env.DB, at = nowOf(env).toISOString();
  const s = await byToken(db, b.t);
  if (!s) return json(404, { error: 'link' });
  if (s.status === 'pending') {
    await db.batch([
      db.prepare("UPDATE subscriber SET status = 'active', confirmed_at = ? WHERE id = ?").bind(at, s.id),
      log(db, s.id, 'confirm', at)
    ]);
    s.status = 'active'; s.confirmed_at = at;
  }
  return json(200, { ok: true, ...(await state(db, s)) });
}

async function eu(env, b) {
  const s = await byToken(env.DB, b.t);
  return s ? json(200, { ok: true, ...(await state(env.DB, s)) }) : json(404, { error: 'link' });
}

/**
 * «Gerir»: add or remove follows, the frequency, the political consent (given or withdrawn), receive or not, a new link.
 * A party added without the political consent is answered back in `local`: it stays in the browser.
 */
async function manage(env, b) {
  const db = env.DB, at = nowOf(env).toISOString();
  const s = await byToken(db, b.t);
  if (!s) return json(404, { error: 'link' });
  if (s.status === 'pending') return json(409, { error: 'pending' });
  const ops = [];
  let political = !!s.political;
  if (b.political === true && !political) { political = true; ops.push(db.prepare('UPDATE subscriber SET political = 1 WHERE id = ?').bind(s.id), log(db, s.id, 'political_consent', at)); }
  if (b.political === false && political) {
    political = false;
    ops.push(db.prepare('UPDATE subscriber SET political = 0 WHERE id = ?').bind(s.id),
      db.prepare("DELETE FROM follow WHERE subscriber_id = ? AND kind IN ('partido', 'deputado')").bind(s.id),
      log(db, s.id, 'political_withdraw', at));
  }
  if ((b.frequency === 'daily' || b.frequency === 'weekly') && b.frequency !== s.frequency) {
    ops.push(db.prepare('UPDATE subscriber SET frequency = ? WHERE id = ?').bind(b.frequency, s.id), log(db, s.id, 'change', at));
  }
  if (b.receive === false && s.status === 'active') ops.push(stop(db, s.id, at), log(db, s.id, 'unsubscribe', at));
  if (b.receive === true && s.status === 'unsubscribed') ops.push(db.prepare("UPDATE subscriber SET status = 'active', stopped_at = NULL WHERE id = ?").bind(s.id), log(db, s.id, 'subscribe', at));

  for (const f of cleanFollows(b.remove)) ops.push(db.prepare('DELETE FROM follow WHERE subscriber_id = ? AND kind = ? AND ref = ?').bind(s.id, f.kind, f.ref));
  const add = cleanFollows(b.add), local = add.filter(f => POLITICAL.has(f.kind) && !political);
  if (ops.length) await db.batch(ops);
  const have = await followsOf(db, s.id), keys = new Set(have.map(f => `${f.kind}:${f.ref}`));
  let room = FOLLOW_MAX - have.length;
  const full = [], ins = [];
  for (const f of add) {
    if ((POLITICAL.has(f.kind) && !political) || keys.has(`${f.kind}:${f.ref}`)) continue;
    if (room <= 0) { full.push(f); continue; }
    room--; keys.add(`${f.kind}:${f.ref}`);
    ins.push(db.prepare('INSERT INTO follow (subscriber_id, kind, ref, created_at) VALUES (?, ?, ?, ?)').bind(s.id, f.kind, f.ref, at));
  }
  if (ins.length) await db.batch(ins);
  let token;
  if (b.newLink === true) {
    // «Gerar novo link»: the next link number; every older link (in every email sent) stops opening the page.
    token = await tokenFor(env, s.id, s.token_gen + 1);
    await db.prepare('UPDATE subscriber SET token_gen = token_gen + 1, token_hash = ? WHERE id = ?').bind(await sha256(token), s.id).run();
  }
  const fresh = await db.prepare('SELECT * FROM subscriber WHERE id = ?').bind(s.id).first();
  return json(200, { ok: true, ...(await state(db, fresh)), local, full, ...(token ? { token } : {}) });
}

/** One click, from the page or from the mail app's own button (List-Unsubscribe-Post, RFC 8058: a form POST to ?t=…). */
async function unsubscribe(env, b, url) {
  const db = env.DB, at = nowOf(env).toISOString();
  const s = await byToken(db, b?.t ?? url.searchParams.get('t'));
  if (!s) return json(404, { error: 'link' });
  // Only a receiving row stops; a pending one already gets nothing and is deleted after 48 h (stopping it would keep it for good).
  if (s.status === 'active') {
    await db.batch([stop(db, s.id, at), log(db, s.id, 'unsubscribe', at)]);
  }
  return json(200, { ok: true, status: 'unsubscribed' });
}

const stop = (db, id, at) => db.prepare("UPDATE subscriber SET status = 'unsubscribed', stopped_at = ? WHERE id = ?").bind(at, id);

/** One subscriber gone: the address, the list, the sending log and the consent lines; one line stays: 'delete' + the email's SHA-256. */
export async function forget(db, s, at) {
  await db.batch([
    db.prepare('DELETE FROM follow WHERE subscriber_id = ?').bind(s.id),
    db.prepare('DELETE FROM delivery WHERE subscriber_id = ?').bind(s.id),
    db.prepare('DELETE FROM consent_log WHERE subscriber_id = ?').bind(s.id),
    db.prepare('DELETE FROM subscriber WHERE id = ?').bind(s.id),
    db.prepare('INSERT INTO consent_log (subscriber_id, email_hash, at, action, wording_version) VALUES (NULL, ?, ?, ?, ?)').bind(await sha256(s.email), at, 'delete', WORDING)
  ]);
}

/** «Apagar tudo». */
async function remove(env, b) {
  const s = await byToken(env.DB, b.t);
  if (!s) return json(404, { error: 'link' });
  await forget(env.DB, s, nowOf(env).toISOString());
  return json(200, { ok: true, deleted: true });
}

async function resendLink(env, b) {
  const db = env.DB, now = nowOf(env);
  const email = cleanEmail(b.email);
  if (!email) return json(400, { error: 'email' });
  if (!env.TOKEN_SECRET) return json(503, { error: 'indisponivel' });
  if (!(await turnstileOk(env, b.turnstile))) return json(403, { error: 'turnstile' });
  await dropStalePending(db, now);
  const s = await db.prepare('SELECT * FROM subscriber WHERE email = ?').bind(email).first();
  // «Se o email estiver registado, enviámos o link»: the same answer either way.
  if (!s || (s.status !== 'active' && s.status !== 'pending' && s.status !== 'unsubscribed') || !(await mayMail(db, s, now))) return SENT([]);
  const token = await tokenFor(env, s.id, s.token_gen);
  await mail(env, email, s.status === 'pending' ? confirmEmail(token) : linkEmail(token));
  return SENT([]);
}

/** /api/<one of ROUTES>, POST already checked by the caller. Any failure of the database answers 503, never a stack. */
export async function handleFollow(request, env, url) {
  if (!env.DB) return json(503, { error: 'indisponivel' });
  // These two read their own body and headers (a secret, a signature).
  if (url.pathname === '/api/dispatch') return dispatchRequest(request, env);
  if (url.pathname === '/api/email-events') return emailEvents(request, env);
  const isOneClick = url.pathname === '/api/unsubscribe' && url.searchParams.has('t');
  const b = isOneClick ? {} : await readBody(request);
  if (!b) return json(400, { error: 'pedido' });
  try {
    switch (url.pathname) {
      case '/api/subscribe': return await subscribe(env, b);
      case '/api/confirm': return await confirm(env, b);
      case '/api/eu': return await eu(env, b);
      case '/api/follow': return await manage(env, b);
      case '/api/unsubscribe': return await unsubscribe(env, isOneClick ? null : b, url);
      case '/api/delete': return await remove(env, b);
      case '/api/resend-link': return await resendLink(env, b);
    }
  } catch { return json(503, { error: 'indisponivel' }); }
  return json(404, { error: 'pedido' });
}
