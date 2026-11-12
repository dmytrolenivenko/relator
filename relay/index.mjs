// relator-relay — fetches an official page for the daily job when GitHub's runners are refused by the site (ECONNREFUSED).
// Called by tools/lib/official.mjs download() ONLY after a direct fetch failed to connect.
// Not an open proxy: it needs the shared token, answers GET only, and only for the hosts below.
const HOSTS = new Set([
  'www.tribunalconstitucional.pt',
  'app.parlamento.pt',
  'www.parlamento.pt'
]);

export default {
  async fetch(request, env) {
    if (request.method !== 'GET') return new Response('GET only', { status: 405 });
    if (!env.RELAY_TOKEN || request.headers.get('x-relay-token') !== env.RELAY_TOKEN) return new Response('no', { status: 401 });
    let target;
    try { target = new URL(new URL(request.url).searchParams.get('url')); } catch { return new Response('bad url', { status: 400 }); }
    if (target.protocol !== 'https:' || !HOSTS.has(target.hostname)) return new Response('host not allowed', { status: 403 });
    const upstream = await fetch(target, { headers: { 'user-agent': 'Mozilla/5.0 (relator.pt ingest)' }, redirect: 'follow' });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/octet-stream' }
    });
  }
};
