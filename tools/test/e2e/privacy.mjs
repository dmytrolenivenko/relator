/**
 * Gate 8 (i), (ii) and (vi) in a real browser (docs/dinheiro/build-spec.md §10, §12): serves the production build with the site's
 * Content-Security-Policy (web/public/_headers), loads an entity page, the search and the feedback form in a clean headless Chrome/Edge,
 * and checks that there are no cookies, no localStorage/sessionStorage/IndexedDB entries, requests only to our own origin, no CSP
 * violation, and that what the page sent to /api/* holds nothing but the path, the event name and a NIF.
 * Manual (needs a browser and `npm --prefix web run build` with web/public/derived present):
 *   CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/test/e2e/privacy.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { DIST, browser, serve, wait } from './cdp.mjs';

const { origin: ORIGIN, posts, close: closeServer } = await serve();
const { send, evalJs, events, close: closeBrowser } = await browser();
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

// Edge sets its own cookies (msn, bing) at start-up: only the ones of our origin count.
const cookies = (await send('Network.getAllCookies')).result.cookies.filter(c => c.domain.replace(/^\./, '') === new URL(ORIGIN).hostname);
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

closeServer();
await closeBrowser();
console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll privacy checks passed.');
process.exit(failures.length ? 1 : 0);
