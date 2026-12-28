/**
 * dispatch.mjs — relator.pt
 *
 * The last step of the daily data run (.github/workflows/deploy-prod.yml): once the day's data and events are live, asks the Worker to
 * send the email alerts (POST /api/dispatch, worker/dispatch.mjs), batch after batch until it says it is done. The Worker decides who
 * gets what and never sends twice on one day, so running this again is safe; the 14:00 UTC cron sends whatever this missed.
 * Needs DISPATCH_SECRET (never printed). Without it, it says so and stops with success: the alerts are optional for a release.
 * Usage: node tools/dispatch.mjs [--url https://relator.pt] [--day YYYY-MM-DD] [--max 200]
 */
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const URL_ = arg('url', 'https://relator.pt');
const DAY = arg('day', undefined);
const MAX = Number(arg('max', '200'));

const secret = process.env.DISPATCH_SECRET;
if (!secret) { console.log('dispatch.mjs: no DISPATCH_SECRET, no alerts sent.'); process.exit(0); }

const total = { sent: 0, empty: 0, taken: 0, failed: 0 };
let after = 0, batches = 0;
do {
  const res = await fetch(`${URL_}/api/dispatch`, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ...(DAY ? { day: DAY } : {}), after })
  }).catch(() => null);
  const body = res ? await res.json().catch(() => null) : null;
  if (res?.status !== 200 || !body) { console.log(`::warning::dispatch.mjs: the Worker answered ${res ? res.status : 'nothing (no network)'} ${body?.error ?? ''} after ${batches} batch(es); the 14:00 cron will try.`); break; }
  for (const k of Object.keys(total)) total[k] += body[k] ?? 0;
  after = body.next; batches++;
} while (after && batches < MAX);
console.log(`dispatch.mjs: ${batches} batch(es): ${total.sent} sent, ${total.empty} with nothing new, ${total.taken} already sent, ${total.failed} failed.`);
if (total.failed) console.log(`::warning::dispatch.mjs: ${total.failed} alert(s) failed; the 14:00 cron tries them again.`);
