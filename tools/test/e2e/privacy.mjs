/**
 * Gate 8 (i), (ii) and (vi) in a real browser (docs/dinheiro/build-spec.md §10, §12): serves the production build with the site's
 * Content-Security-Policy (web/public/_headers), loads an entity page, the search and the feedback form in a clean headless Chrome/Edge,
 * and checks that there are no cookies, no localStorage/sessionStorage/IndexedDB entries, requests only to our own origin, no CSP
 * violation, and that what the page sent to /api/* holds nothing but the path, the event name and a NIF.
 * Manual (needs a browser and `npm --prefix web run build` with web/public/derived present):
 *   CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/test/e2e/privacy.mjs
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = path.join(ROOT, 'web', 'dist', 'relator-web', 'browser');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
const csp = (fs.readFileSync(path.join(DIST, '_headers'), 'utf8').match(/Content-Security-Policy:\s*(.+)/) ?? [])[1];
if (!csp) throw new Error('no Content-Security-Policy in the build\'s _headers');
if (!/script-src 'self'/.test(csp) || /unsafe-inline|unsafe-eval/.test(csp)) throw new Error(`CSP is not script-src 'self' only: ${csp}`);

/* ---- a static server with the SPA fallback of Cloudflare, the CSP, and a recorder for /api/* ---- */
const posts = [];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    let body = '';
    req.on('data', d => (body += d));
    req.on('end', () => { posts.push({ path: url.pathname, body, headers: req.headers }); res.writeHead(204).end(); });
    return;
  }
  let file = path.join(DIST, decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': csp });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

/* ---- a minimal Chrome DevTools Protocol client ---- */
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'relator-e2e-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9444', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--disable-background-networking', 'about:blank'], { stdio: 'ignore' });
const wsUrl = await (async () => {
  for (let i = 0; i < 50; i++) {
    try { return (await (await fetch('http://127.0.0.1:9444/json')).json()).find(t => t.type === 'page').webSocketDebuggerUrl; } catch { await new Promise(r => setTimeout(r, 200)); }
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
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const d of ['Network', 'Page', 'Runtime', 'Log']) await send(`${d}.enable`);

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}`); if (!ok) failures.push(what); };
const goto = async p => { await send('Page.navigate', { url: ORIGIN + p }); await wait(2500); };

const derived = JSON.parse(fs.readFileSync(path.join(DIST, 'derived', 'entidades-index.json'), 'utf8')).entities;
const [nif, name] = derived.find(e => /Município de Lagos/.test(e[1])) ?? derived[0];

await goto(`/entidade/${nif}`);
check((await evalJs(`document.querySelector('h1')?.textContent`))?.includes(name.split(' ')[0]), `entity page renders (${name})`);
check(Boolean(await evalJs(`getComputedStyle(document.documentElement).getPropertyValue('--green').trim()`)), 'the stylesheet applied under the CSP (no inline handler needed)');
await goto('/procurar?q=' + encodeURIComponent(name.split(' ').slice(0, 2).join(' ')));
await evalJs(`(() => { const t = document.querySelector('textarea'); return !!t })()`);
await goto(`/entidade/${nif}`);
// the feedback form: type a line with an e-mail and send it
await evalJs(`(() => { const t = document.querySelector('textarea'); if (!t) return false; t.value = 'Falta o preço. Contacto ana@exemplo.pt'; t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
await evalJs(`(() => { const b = [...document.querySelectorAll('button')].find(x => /enviar/i.test(x.textContent)); b?.click(); return !!b; })()`);
await wait(800);

const cookies = (await send('Network.getAllCookies')).result.cookies;
check(cookies.length === 0, `no cookies (${cookies.length})`);
check((await evalJs('localStorage.length')) === 0, 'localStorage is empty');
check((await evalJs('sessionStorage.length')) === 0, 'sessionStorage is empty');
check((await evalJs('indexedDB.databases().then(d => d.length)')) === 0, 'IndexedDB is empty');

const requested = events.filter(e => e.method === 'Network.requestWillBeSent').map(e => new URL(e.params.request.url));
const foreign = [...new Set(requested.filter(u => u.origin !== ORIGIN && u.protocol.startsWith('http')).map(u => u.origin))];
check(foreign.length === 0, `requests only to our own origin${foreign.length ? ': ' + foreign.join(', ') : ''}`);
const violations = events.filter(e => (e.method === 'Log.entryAdded' && /Content Security Policy/i.test(e.params.entry.text)) || (e.method === 'Runtime.consoleAPICalled' && /Content Security Policy/i.test(JSON.stringify(e.params.args))));
check(violations.length === 0, `no CSP violation (${violations.length})`);

// what the page sent: only paths, names and a NIF; nothing from the request headers that identifies the visitor
const sent = posts.map(p => ({ path: p.path, body: p.body }));
console.log('sent to /api:', JSON.stringify(sent));
check(sent.every(p => { try { const b = JSON.parse(p.body); return Object.keys(b).every(k => ['e', 'p', 'q', 't', 'g'].includes(k)); } catch { return false; } }), 'bodies hold only e, p, q, t, g');
check(posts.every(p => !p.headers.cookie && !p.headers.referer), 'no cookie and no referrer header on /api requests');

ws.close(); chrome.kill(); server.close();
await wait(1500);
try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* the browser still holds a file: the temp folder is cleaned by the OS */ }
console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll privacy checks passed.');
process.exit(failures.length ? 1 : 0);
