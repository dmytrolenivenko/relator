/**
 * worker/webhook.mjs — relator.pt
 *
 * POST /api/email-events: the provider's word on what happened to an email (plan §6 «Bounces»; phase F5). Resend signs each call the
 * Svix way: headers svix-id, svix-timestamp, svix-signature («v1,<base64>», several split by spaces) over «id.timestamp.body» with the
 * endpoint's secret (RESEND_WEBHOOK_SECRET, «whsec_<base64>»). Anything unsigned, badly signed or older than 5 minutes is refused.
 * A hard bounce or a complaint stops every email to that address (status bounced); a soft bounce changes nothing. Nothing of the
 * call is stored but that status and the delivery's.
 */
import { json, nowOf, sameSecret } from './follow.mjs';

const MAX = 65_536;
const TOLERANCE_S = 300;

const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const toB64 = bytes => btoa(String.fromCharCode(...bytes));

/** The Svix signature of `body` for these headers, or null. */
export async function svixSignature(secret, id, timestamp, body) {
  const key = await crypto.subtle.importKey('raw', fromB64(String(secret).replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toB64(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`))));
}

export async function verify(env, headers, body) {
  const id = headers.get('svix-id'), ts = headers.get('svix-timestamp'), sig = headers.get('svix-signature');
  if (!env.RESEND_WEBHOOK_SECRET || !id || !ts || !sig || !/^\d{1,12}$/.test(ts)) return false;
  if (Math.abs(nowOf(env).getTime() / 1000 - Number(ts)) > TOLERANCE_S) return false;
  let want;
  try { want = await svixSignature(env.RESEND_WEBHOOK_SECRET, id, ts, body); } catch { return false; }
  return sig.split(' ').some(p => { const [v, s] = p.split(','); return v === 'v1' && sameSecret(s, want); });
}

export async function emailEvents(request, env) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > MAX) return json(413, { error: 'pedido' });
  const body = await request.text();
  if (body.length > MAX) return json(413, { error: 'pedido' });
  if (!(await verify(env, request.headers, body))) return json(401, { error: 'assinatura' });
  let ev;
  try { ev = JSON.parse(body); } catch { return json(400, { error: 'pedido' }); }
  const type = String(ev?.type ?? ''), data = ev?.data ?? {};
  const hard = type === 'email.complained' || (type === 'email.bounced' && String(data.bounce?.type ?? 'Permanent').toLowerCase() !== 'transient');
  if (!hard) return json(200, { ok: true, ignored: type });
  const to = (Array.isArray(data.to) ? data.to : [data.to]).map(e => String(e ?? '').trim().toLowerCase()).filter(Boolean);
  const db = env.DB, ops = [], at = nowOf(env).toISOString();
  for (const e of to) ops.push(db.prepare("UPDATE subscriber SET status = 'bounced', stopped_at = ? WHERE email = ? AND status <> 'bounced'").bind(at, e));
  if (data.email_id) ops.push(db.prepare("UPDATE delivery SET status = 'bounced', error = ? WHERE provider_id = ?").bind(type, String(data.email_id)));
  try { if (ops.length) await db.batch(ops); } catch { return json(503, { error: 'indisponivel' }); }
  return json(200, { ok: true });
}
