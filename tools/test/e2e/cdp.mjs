/**
 * Shared by the browser checks (privacy.mjs, smoke.mjs): a static server for the production build with the site's Content-Security-Policy
 * and the SPA fallback of Cloudflare, and a minimal Chrome DevTools Protocol client over a headless Chrome/Edge. No dependency.
 * CHROME = path of the browser (default: system Chrome).
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const DIST = path.join(ROOT, 'web', 'dist', 'relator-web', 'browser');
export const wait = ms => new Promise(r => setTimeout(r, ms));
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

/** Serves `dist` (the CSP of its _headers on every answer, index.html for any unknown path); everything under /api/ is recorded in `posts` and answered 204. */
export async function serve(dist = DIST) {
  const csp = (fs.readFileSync(path.join(dist, '_headers'), 'utf8').match(/Content-Security-Policy:\s*(.+)/) ?? [])[1];
  if (!csp) throw new Error('no Content-Security-Policy in the build\'s _headers');
  const scriptSrc = (csp.match(/script-src([^;]*)/) ?? [])[1] ?? '';
  // 'self', and Turnstile for the email alerts' form (loaded only when that form opens): nothing else may ever run scripts here.
  if (scriptSrc.trim() !== "'self' https://challenges.cloudflare.com") throw new Error(`CSP script-src is not 'self' + Turnstile only: ${csp}`);
  const posts = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      let body = '';
      req.on('data', d => (body += d));
      req.on('end', () => { posts.push({ path: url.pathname, body, headers: req.headers }); res.writeHead(204).end(); });
      return;
    }
    let file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': csp });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${server.address().port}`, posts, csp, close: () => server.close() };
}

/** A headless browser. `mobile` emulates a phone (touch, mobile viewport). `events` collects every protocol event. */
export async function browser({ width = 1280, height = 900, mobile = false, port = 9444 } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'relator-e2e-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--disable-background-networking', 'about:blank'], { stdio: 'ignore' });
  const wsUrl = await (async () => {
    for (let i = 0; i < 50; i++) {
      try { return (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page').webSocketDebuggerUrl; } catch { await wait(200); }
    }
    throw new Error('the browser did not start');
  })();
  const ws = new WebSocket(wsUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const pending = new Map(), events = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { pending.get(d.id)?.(d); pending.delete(d.id); } else events.push(d); };
  const send = (method, params = {}) => new Promise(r => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const evalJs = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  for (const d of ['Network', 'Page', 'Runtime', 'Log']) await send(`${d}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const close = async () => {
    ws.close(); chrome.kill();
    await wait(1500);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* the browser still holds a file: the temp folder is cleaned by the OS */ }
  };
  return { send, evalJs, events, ws, close };
}
