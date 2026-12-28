/**
 * live-age.mjs — relator.pt
 *
 * After the deploy: how old is the Parliament data the LIVE site serves? votes.mjs (activity.json) and resumos.mjs (resumos.json) write a
 * new generatedAt every run that read parlamento.pt, whether the data changed or not. A date older than VP_LIVE_MAX_DAYS (default 2) means the
 * site has gone that long without Parliament's data: exit 1, the run turns red. Needs no notes from the data job (28 Dec 2026: the notes were
 * lost on the way, every run was green, the site kept 17 Dec's data for 11 days).
 *
 * Usage: node tools/live-age.mjs        VP_LIVE_URL (default https://relator.pt), VP_LIVE_MAX_DAYS (default 2)
 */
const BASE = (process.env.VP_LIVE_URL || 'https://relator.pt').replace(/\/$/, '');
const MAX_DAYS = Number(process.env.VP_LIVE_MAX_DAYS ?? 2);
const FILES = [
  { path: 'data/activity.json', what: 'initiatives and votes (votes.mjs)' },
  { path: 'data/resumos.json', what: 'register of the law texts for the explanations (resumos.mjs)' }
];

let red = 0;
for (const f of FILES) {
  const url = `${BASE}/${f.path}?age=${Date.now()}`;
  let at = null, why = null;
  try {
    const res = await fetch(url, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) why = `HTTP ${res.status}`;
    else at = (await res.json()).generatedAt ?? null;
    if (!why && !at) why = 'no generatedAt in the file';
  } catch (e) { why = e.message; }
  if (why) { red++; console.log(`::error title=Live data unreadable::${f.path} (${f.what}): ${why}`); continue; }
  const days = (Date.now() - Date.parse(at)) / 86_400_000;
  const line = `${f.path} (${f.what}): built ${at}, ${days.toFixed(1)} days ago`;
  if (days > MAX_DAYS) {
    red++;
    console.log(`::error title=Live data is ${Math.floor(days)} days old::${line}. The site has not had Parliament's data since then: read the data job (a site that refused the run, a failed step).`);
  } else console.log(`ok  ${line}`);
}
if (red) process.exit(1);
console.log(`The live site's Parliament data is at most ${MAX_DAYS} days old.`);
