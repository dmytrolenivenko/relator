/**
 * worker/dispatch.mjs — relator.pt
 *
 * Sending the alerts (docs/ToDo/plano-seguir-email.md §3, §6; phase F5). Called by the daily data run once the new data is live
 * (POST /api/dispatch with DISPATCH_SECRET, tools/dispatch.mjs) and by the 14:00 UTC Cron Trigger as a fallback (index.mjs scheduled).
 *
 * - Idempotent: delivery (subscriber_id, day) is claimed before the send, so a second run, the cron after the dispatch, or a retry never
 *   sends twice on one day. A failed send can be claimed again by a later run; one stuck «sending» is never resent.
 * - Never an empty email (D4): no line, no email, no row.
 * - Daily: the days after the last email (at most the last 7). Weekly: on Mondays, the last 7 days. Before any email: the day files
 *   written after the confirmation. Companies and bodies: contracts published after the last email's day.
 * - Batches with a cursor (`after` = the last subscriber id done), so each call stays inside a Worker's limits on subrequests and
 *   queries; the caller loops until `next` is null. (A Cloudflare Queue would replace the loop at volume.)
 * The data comes from the site's own static files (env.ASSETS), read once per call.
 */
import { EMAIL_LINES, digestLines, subjectOf } from './digest.mjs';
import { alertEmail, send } from './mail.mjs';
import { dayOf, followsOf, forget, json, nowOf, sameSecret, tokenFor } from './follow.mjs';

export const BATCH = 10;
const WINDOW_DAYS = 7;
const KEEP_DELIVERY_DAYS = 365;
const KEEP_STOPPED_DAYS = 365;
const FORGET_PER_DAY = 50;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const isMonday = day => new Date(day + 'T00:00:00Z').getUTCDay() === 1;

/** The site's files, read through the assets binding, each once per call; null when missing or unreadable. */
function files(env) {
  const cache = new Map();
  return path => {
    if (!cache.has(path)) {
      cache.set(path, (async () => {
        try {
          const r = await env.ASSETS.fetch(new Request(`https://relator.pt/${path}`));
          return r.ok ? await r.json() : null;
        } catch { return null; }
      })());
    }
    return cache.get(path);
  };
}

/** The day files one subscriber is owed today. */
async function daysFor(read, index, s, day) {
  const from = addDays(day, -(WINDOW_DAYS - 1));
  const list = (index?.days ?? []).filter(d => d.day <= day && d.day >= from && (s.last_sent_day ? d.day > s.last_sent_day : d.at > (s.confirmed_at ?? '')));
  return (await Promise.all(list.map(d => read(`data/events/${d.day}.json`)))).filter(Boolean);
}

/** Followed companies and bodies: their recent contracts, both sides (derived/entidades/<shard>.json, as the site reads them). */
async function entitiesFor(read, follows) {
  const out = {};
  for (const f of follows.filter(x => x.kind === 'entidade')) {
    const shard = await read(`derived/entidades/${f.ref.slice(5, 8)}.json`);
    const e = shard?.entities?.[f.ref];
    if (e) out[f.ref] = { name: e.name, recent: [...(e.buyer?.recent ?? []), ...(e.supplier?.recent ?? [])] };
  }
  return out;
}

/** One subscriber, today: sends when there is something and nobody sent it yet. → 'sent' | 'empty' | 'taken' | 'failed'. */
async function one(env, read, index, s, day) {
  const db = env.DB;
  const follows = await followsOf(db, s.id);
  if (!follows.length) return 'empty';
  const days = await daysFor(read, index, s, day);
  const since = s.last_sent_day ?? (s.confirmed_at ?? '').slice(0, 10);
  const lines = digestLines({ days, follows, entities: await entitiesFor(read, follows), sinceDay: since });
  if (!lines.length) return 'empty';
  // The claim: a new row, or a failed one taken again. Zero changes = someone else has it.
  const claim = await db.prepare(`INSERT INTO delivery (subscriber_id, day, status) VALUES (?, ?, 'sending')
    ON CONFLICT (subscriber_id, day) DO UPDATE SET status = 'sending', error = NULL WHERE delivery.status = 'failed'`).bind(s.id, day).run();
  if (!claim.meta?.changes) return 'taken';
  try {
    const token = await tokenFor(env, s.id, s.token_gen);
    const id = await send(env, s.email, alertEmail({ lines, subject: subjectOf(lines), token, max: EMAIL_LINES, weekly: s.frequency === 'weekly' }));
    await db.batch([
      db.prepare("UPDATE delivery SET status = 'sent', provider_id = ? WHERE subscriber_id = ? AND day = ?").bind(id, s.id, day),
      db.prepare('UPDATE subscriber SET last_sent_day = ? WHERE id = ?').bind(day, s.id)
    ]);
    return 'sent';
  } catch (e) {
    await db.prepare("UPDATE delivery SET status = 'failed', error = ? WHERE subscriber_id = ? AND day = ?").bind(String(e?.message ?? e).slice(0, 200), s.id, day).run();
    return 'failed';
  }
}

/**
 * One batch of the day's sending. `after` = the cursor from the previous batch (0 to start). → counts and `next` (null when done).
 * The first batch also drops old sending rows, and the addresses stopped (unsubscribed, bounced) 12 months ago, as «Apagar tudo» does.
 */
export async function dispatch(env, { day = dayOf(nowOf(env)), after = 0, limit = BATCH } = {}) {
  const db = env.DB, read = files(env);
  if (!after) {
    await db.prepare('DELETE FROM delivery WHERE day < ?').bind(addDays(day, -KEEP_DELIVERY_DAYS)).run();
    const at = nowOf(env).toISOString();
    const { results: gone } = await db.prepare("SELECT id, email FROM subscriber WHERE status IN ('unsubscribed', 'bounced') AND stopped_at < ? LIMIT ?")
      .bind(addDays(day, -KEEP_STOPPED_DAYS), FORGET_PER_DAY).all();
    for (const s of gone) await forget(db, s, at);
  }
  const index = await read('data/events/index.json');
  const weekly = isMonday(day);
  const { results } = await db.prepare(`SELECT * FROM subscriber s WHERE s.status = 'active' AND s.id > ?
      AND (s.frequency = 'daily' OR ?) AND (s.last_sent_day IS NULL OR s.last_sent_day < ?)
      AND NOT EXISTS (SELECT 1 FROM delivery d WHERE d.subscriber_id = s.id AND d.day = ? AND d.status <> 'failed')
    ORDER BY s.id LIMIT ?`).bind(after, weekly ? 1 : 0, day, day, limit).all();
  const counts = { sent: 0, empty: 0, taken: 0, failed: 0 };
  for (const s of results) counts[await one(env, read, index, s, day)]++;
  return { day, ...counts, next: results.length === limit ? results.at(-1).id : null };
}

/** Every batch of the day, inside one invocation (the cron): stops after `rounds` batches. */
export async function dispatchAll(env, { day, rounds = 4 } = {}) {
  const total = { sent: 0, empty: 0, taken: 0, failed: 0, batches: 0, next: null };
  let after = 0;
  do {
    const r = await dispatch(env, { day, after });
    for (const k of ['sent', 'empty', 'taken', 'failed']) total[k] += r[k];
    total.batches++; total.next = after = r.next;
  } while (after && total.batches < rounds);
  return total;
}

/** POST /api/dispatch, `authorization: Bearer <DISPATCH_SECRET>`, body { day?, after? }. */
export async function dispatchRequest(request, env) {
  if (!env.DISPATCH_SECRET || !env.TOKEN_SECRET || !env.ASSETS) return json(503, { error: 'indisponivel' });
  if (!sameSecret(request.headers.get('authorization') ?? '', `Bearer ${env.DISPATCH_SECRET}`)) return json(401, { error: 'segredo' });
  let b = {};
  try { const t = await request.text(); b = t ? JSON.parse(t) : {}; } catch { return json(400, { error: 'pedido' }); }
  const day = b.day === undefined ? dayOf(nowOf(env)) : b.day;
  const after = b.after === undefined ? 0 : b.after;
  if (!DAY_RE.test(String(day)) || Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day || !Number.isInteger(after) || after < 0) return json(400, { error: 'pedido' });
  try { return json(200, await dispatch(env, { day, after })); } catch { return json(503, { error: 'indisponivel' }); }
}
