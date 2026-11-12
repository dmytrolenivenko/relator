/**
 * Browser smoke test of the production build (docs/notas/auditoria.md "How an audit is run", step 3). Not part of `npm test`: needs a browser
 * and a build. No dependency (the DevTools-protocol client of cdp.mjs).
 *   npm --prefix web run build
 *   CHROME="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run smoke
 * For every route, at 390x844 (phone) and 1280x900 (PC): no console error or CSP violation, no sideways scroll, nothing still loading, not the
 * not-found page, one h1 and a main, no duplicate ids, aria targets that exist, buttons/links with a name, images with alt. Then the counts
 * of four lists against their JSON, three flows (deep link past page one, back keeps the filter, keyboard) and a payload report.
 * SMOKE_FILES=1 lists the JSON files behind each payload budget (stderr).
 * SMOKE_ONLY=/votacoes runs one route; SMOKE_BUDGETS=fail turns the payload budgets into failures (default warn); exit 1 on any failure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DIST, ROOT, browser, serve, wait } from './cdp.mjs';

const read = (...p) => JSON.parse(fs.readFileSync(path.join(DIST, ...p), 'utf8'));
const exists = (...p) => fs.existsSync(path.join(DIST, ...p));
const BUDGETS_FAIL = process.env.SMOKE_BUDGETS === 'fail';
const ONLY = process.env.SMOKE_ONLY;

/* ---- the routes, from the data in the build ---- */
const sitemap = fs.readFileSync(path.join(ROOT, 'tools', 'sitemap.mjs'), 'utf8');
const statics = [...(sitemap.match(/\.\.\.\[([^\]]*)\]\.map\(p => \[p, null\]\)/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map(m => m[1]);
if (!statics.length) throw new Error('smoke.mjs: could not read the static routes from tools/sitemap.mjs');
const votes = read('data', 'votes.json').votes;
const influence = read('data', 'influencia.json');
const euRows = read('data', 'registo-ue.json').rows;
const dynamic = [
  `/votacao/${votes[0].id}`,
  `/iniciativa/${Object.keys(read('data', 'activity.json').initiatives)[0]}`,
  `/audicao/${influence.audicoes[0].id}`, `/audiencia/${influence.audiencias[0].id}`, `/organizacao/${euRows[0].id}`,
  `/deputado/${read('data', 'deputies.json').deputies[0].id}`, `/partido/${read('data', 'parties.json').parties[0].slug}`
];
if (exists('derived', 'entidades-index.json')) dynamic.push(`/entidade/${read('derived', 'entidades-index.json').entities[0][0]}`);
if (exists('derived', 'agenda', 'lisboa.json')) dynamic.push(`/contrato/${read('derived', 'agenda', 'lisboa.json').rows[0][0]}`);
dynamic.push('/orcamento/area/01', '/concorrencia/b1', '/tema/social', '/seguir', '/acompanhar', '/procurar?q=saude');
const routes = [...statics, ...dynamic].filter(r => !ONLY || r === ONLY || r.startsWith(ONLY + '?'));

/* ---- the page checks, run inside the page ---- */
const PAGE_CHECKS = `(() => {
  const out = [];
  const visible = e => e.getClientRects().length > 0;
  const name = e => (e.getAttribute('aria-label') || '').trim() || (e.textContent || '').trim()
    || (e.getAttribute('aria-labelledby') || '').split(/\\s+/).map(i => document.getElementById(i)?.textContent || '').join('').trim()
    || (e.getAttribute('title') || '').trim() || [...e.querySelectorAll('img[alt]')].map(i => i.alt).join('').trim();
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('sideways scroll (' + document.documentElement.scrollWidth + ' > ' + innerWidth + ')');
  if (document.querySelector('[data-loading]')) out.push('still loading ([data-loading])');
  if (document.querySelector('section.nf')) out.push('not-found page');
  if (/não está entre os que terminam sem contrato seguinte/.test(document.body.innerText)) out.push('contract not found');
  const h1 = [...document.querySelectorAll('h1')].filter(visible).length;
  if (h1 !== 1) out.push(h1 + ' h1');
  if (!document.querySelector('main')) out.push('no main');
  const ids = new Map();
  for (const e of document.querySelectorAll('[id]')) ids.set(e.id, (ids.get(e.id) || 0) + 1);
  const dup = [...ids].filter(([, n]) => n > 1).map(([i]) => i);
  if (dup.length) out.push('duplicate ids: ' + dup.slice(0, 5).join(', ') + (dup.length > 5 ? ' +' + (dup.length - 5) : ''));
  const bad = [];
  for (const e of document.querySelectorAll('[aria-controls],[aria-labelledby]')) {
    for (const attr of ['aria-controls', 'aria-labelledby']) {
      for (const t of (e.getAttribute(attr) || '').split(/\\s+/).filter(Boolean)) {
        // a collapsed disclosure may have no panel in the page yet
        if (!document.getElementById(t) && !(attr === 'aria-controls' && e.getAttribute('aria-expanded') === 'false')) bad.push(attr + '=' + t);
      }
    }
  }
  if (bad.length) out.push('missing aria target: ' + bad.slice(0, 4).join(', ') + (bad.length > 4 ? ' +' + (bad.length - 4) : ''));
  const unnamed = [...document.querySelectorAll('button, a[href]')].filter(e => visible(e) && !name(e)).map(e => e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]);
  if (unnamed.length) out.push(unnamed.length + ' without a name: ' + [...new Set(unnamed)].slice(0, 4).join(', '));
  const noAlt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length;
  if (noAlt) out.push(noAlt + ' img without alt');
  return out;
})()`;

/* ---- a run at one size ---- */
const failures = [];
const lines = [];
const budgets = [];
const { origin, close: closeServer } = await serve();

async function session(label, opts, port, work) {
  const b = await browser({ ...opts, port });
  const net = new Map(); // requestId -> { url, bytes }
  let inflight = 0, lastActivity = Date.now(), mark = 0;
  const pump = () => {
    for (; mark < b.events.length; mark++) {
      const e = b.events[mark];
      if (e.method === 'Network.requestWillBeSent') { net.set(e.params.requestId, { url: e.params.request.url, bytes: 0 }); inflight++; lastActivity = Date.now(); }
      else if (e.method === 'Network.loadingFinished') { const r = net.get(e.params.requestId); if (r) r.bytes = e.params.encodedDataLength; inflight--; lastActivity = Date.now(); }
      else if (e.method === 'Network.loadingFailed') { inflight--; lastActivity = Date.now(); }
    }
  };
  const settle = async () => {
    const t0 = Date.now();
    for (;;) {
      await wait(100); pump();
      if (inflight <= 0 && Date.now() - lastActivity > 800) return true;
      if (Date.now() - t0 > 15000) return false;
    }
  };
  const goto = async url => { pump(); net.clear(); inflight = 0; const from = b.events.length; await b.send('Page.navigate', { url: origin + url }); const idle = await settle(); return { idle, from }; };
  const errorsSince = from => b.events.slice(from).flatMap(e =>
    e.method === 'Runtime.exceptionThrown' ? [`exception: ${e.params.exceptionDetails.exception?.description?.split('\n')[0] ?? e.params.exceptionDetails.text}`]
    : e.method === 'Log.entryAdded' && e.params.entry.level === 'error' ? [`console: ${e.params.entry.text.slice(0, 140)}${e.params.entry.url ? ' ' + new URL(e.params.entry.url).pathname : ''}`]
    : e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error' ? [`console.error: ${JSON.stringify(e.params.args.map(a => a.value ?? a.description)).slice(0, 140)}`] : []);
  const jsonBytes = () => [...net.values()].filter(r => /\/(data|derived)\/.*\.json/.test(new URL(r.url).pathname)).reduce((n, r) => n + r.bytes, 0);
  const note = (what, bad) => { lines.push(`${bad.length ? 'FAIL' : 'ok  '} ${label} ${what}${bad.length ? ': ' + bad.join(' | ') : ''}`); if (bad.length) failures.push(`${label} ${what}`); };
  const key = async (k) => { for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: k === 'Tab' ? 9 : 13, ...(type === 'keyDown' && k === 'Enter' ? { text: '\r' } : {}) }); };
  try { await work({ b, goto, settle, errorsSince, jsonBytes, note, key, net }); } finally { await b.close(); }
}

const SIZES = [['phone', { width: 390, height: 844, mobile: true }, 9444], ['pc', { width: 1280, height: 900, mobile: false }, 9445]];
// The list's own count line (.hits, or p.count on Votações). Lists open on a default view («de N» = the whole file): the total is N when it says so.
const count = async b => {
  const t = String(await b.evalJs(`(document.querySelector('.hits') ?? document.querySelector('p.count'))?.innerText ?? ''`)).replace(/[\s  ]+(?=\d)/g, '');
  const m = t.match(/^(\d+)(?:[^\d]+?de(\d+))?/);
  return m ? Number(m[2] ?? m[1]) : null;
};

for (const [label, opts, port] of SIZES) {
  await session(label, opts, port, async ({ b, goto, settle, errorsSince, jsonBytes, note, key, net }) => {
    for (const route of routes) {
      const { idle, from } = await goto(route);
      const bad = [...errorsSince(from), ...(idle ? [] : ['network not idle after 15 s']), ...await b.evalJs(PAGE_CHECKS)];
      note(route, bad);
    }
    if (ONLY) return;

    /* counts against the JSON */
    const counts = [
      ['/registo-ue', euRows.length], ['/audicoes', influence.audicoes.length], ['/audiencias', influence.audiencias.length],
      ['/votacoes?tipo=todas&tema=none', votes.filter(v => !v.theme?.id).length]
    ];
    for (const [route, want] of counts) {
      await goto(route);
      const got = await count(b);
      const live = await b.evalJs(`(() => { const e = document.querySelector('.hits') ?? document.querySelector('p.count'); return !!e && (e.matches('[role=status],[aria-live]') || !!e.querySelector('[role=status],[aria-live]')) })()`);
      note(`count ${route}`, [...(got === want ? [] : [`page says ${got}, the file has ${want}`]), ...(live ? [] : ['the count line is not a live region (role=status)'])]);
    }

    /* flows */
    // (a) a deep link past page one
    {
      await goto('/votacoes');
      for (let i = 0; i < 80 && (await b.evalJs(`document.querySelectorAll('.lrow-chev').length`)) < 121; i++) {
        if (!await b.evalJs(`(() => { const m = document.querySelector('button.more'); m?.click(); return !!m })()`)) break;
        await wait(150);
      }
      const target = await b.evalJs(`(document.querySelectorAll('.lrow-chev')[119]?.getAttribute('aria-controls') ?? '').replace(/^lr-/, '')`);
      if (!target) note('flow deep link past page one', ['the list has no 120th row']);
      else {
        await goto(`/votacoes?abrir=${encodeURIComponent(target)}`);
        await wait(700);
        const r = await b.evalJs(`(() => { const c = document.querySelector('.lrow-chev[aria-controls="lr-${target}"]'); if (!c) return 'row missing'; const t = c.getBoundingClientRect().top;
          return c.getAttribute('aria-expanded') !== 'true' ? 'row not open' : (t < 0 || t > innerHeight ? 'row off screen (top ' + Math.round(t) + ')' : '') })()`);
        note('flow deep link past page one', r ? [r] : []);
      }
    }
    // (b) back keeps the filter
    {
      await goto('/registo-ue?q=a');
      await b.evalJs(`document.querySelector('a.ltitle')?.click()`);
      await settle();
      const there = await b.evalJs(`location.pathname`);
      await b.evalJs(`history.back()`);
      await settle(); await wait(300);
      const back = await b.evalJs(`location.pathname + location.search`);
      const input = await b.evalJs(`[...document.querySelectorAll('input')].some(i => i.value === 'a')`);
      note('flow back keeps the filter', [...(there.startsWith('/organizacao/') ? [] : [`the row did not open a page (${there})`]), ...(back === '/registo-ue?q=a' ? [] : [`back lands on ${back}`]), ...(input ? [] : ['the filter input is empty'])]);
    }
    // (c) keyboard
    {
      await goto('/votacoes');
      await key('Tab');
      const first = await b.evalJs(`(() => { const a = document.activeElement; return (a?.getAttribute('href') ?? '') + '|' + (a?.textContent ?? '').trim() })()`);
      const bad = /#conteudo|Saltar|conteúdo/i.test(first) ? [] : [`first Tab focuses «${first}»`];
      const before = await b.evalJs(`(() => { const c = document.querySelector('.lrow-chev'); c?.focus(); return c?.getAttribute('aria-expanded') })()`);
      await key('Enter');
      await wait(300);
      const after = await b.evalJs(`document.querySelector('.lrow-chev')?.getAttribute('aria-expanded')`);
      if (before === after) bad.push(`Enter on the first chevron left aria-expanded=${before}`);
      note('flow keyboard', bad);
    }

    /* payload budget report (PC only: same files at both sizes) */
    if (label === 'pc') {
      const items = [
        [`/deputado/${read('data', 'deputies.json').deputies[0].id}`, 3_000_000, 'deputado'], ['/sobre#fontes', 150_000, 'sobre fontes'],
        ['/procurar', 300_000, 'procurar before typing'], ['/entidades', 300_000, 'entidades before any filter'], [`/votacoes?abrir=${votes[0].id}`, 5_500_000, 'votacoes + one open row']
      ];
      for (const [route, max, what] of items) {
        await goto(route.startsWith('/sobre') ? '/sobre' : route);
        if (route === '/sobre#fontes') { await b.evalJs(`[...document.querySelectorAll('a,button,[role=tab]')].find(e => /fontes/i.test(e.textContent))?.click()`); await settle(); }
        budgets.push({ what, bytes: jsonBytes(), max });
        if (process.env.SMOKE_FILES) for (const r of net.values()) if (/\/(data|derived)\/.*\.json/.test(new URL(r.url).pathname)) console.error(`  ${what}: ${new URL(r.url).pathname} ${r.bytes}`);
      }
    }
  });
}
closeServer();

for (const l of lines) console.log(l);
console.log('\nJSON transferred (raw bytes, no compression on the test server):');
for (const x of budgets) {
  const over = x.bytes > x.max;
  console.log(`${over ? (BUDGETS_FAIL ? 'FAIL' : 'warn') : 'ok  '} ${x.what}: ${(x.bytes / 1e6).toFixed(2)} MB (budget ${(x.max / 1e6).toFixed(2)} MB)`);
  if (over && BUDGETS_FAIL) failures.push(`budget ${x.what}`);
}
console.log(failures.length ? `\n${failures.length} failure(s) in ${lines.length} checks.` : `\nAll ${lines.length} smoke checks passed.`);
process.exit(failures.length ? 1 : 0);
