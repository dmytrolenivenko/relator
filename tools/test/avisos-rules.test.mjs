/* The email alerts on the device (web/src/app/core/reader/avisos-rules.ts; plan docs/ToDo/plano-seguir-email.md F4): the saved link, how
 * the server's list joins the browser's, and the guards around the private pages (no referrer, noindex, never counted, never listed). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';
import * as worker from '../../worker/follow.mjs';

const R = await importTs('src/app/core/reader/avisos-rules.ts');
const ROOT = path.resolve(import.meta.dirname, '../..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const TOKEN = 'A'.repeat(42) + 'b';

test('the saved link: a well-formed token only', () => {
  assert.deepEqual(R.readLink({ token: TOKEN, at: '2026-12-24T10:00:00Z' }), { token: TOKEN, at: '2026-12-24T10:00:00Z' });
  for (const bad of [null, 'x', {}, { token: 'short' }, { token: TOKEN + 'x' }, { token: TOKEN.slice(1) + '/' }]) assert.equal(R.readLink(bad), null);
  assert.equal(R.pageLink(TOKEN), `https://relator.pt/eu/${TOKEN}`);
  // The same shape the Worker makes.
  assert.match(worker.newToken(), R.TOKEN_RE);
});

test('the server list joins the browser\'s: nothing here is lost, the rest is named, unknown kinds wait on the server', () => {
  const local = [{ kind: 'partido', ref: 'PS', name: 'Partido Socialista' }, { kind: 'tema', ref: 'social', name: 'Saúde e social' }];
  const server = [{ kind: 'tema', ref: 'social' }, { kind: 'iniciativa', ref: '377292', at: '2026-12-20T00:00:00Z' }, { kind: 'deputado', ref: '123' }, { kind: 'entidade', ref: '501234567' }, { kind: 'outro', ref: '1' }];
  const names = (k, r) => k === 'iniciativa' ? 'Lei das rendas' : null;
  const joined = R.joinServer(local, server, names);
  assert.deepEqual(joined.map(f => `${f.kind}:${f.ref}:${f.name}`), ['partido:PS:Partido Socialista', 'tema:social:Saúde e social', 'iniciativa:377292:Lei das rendas', 'deputado:123:123', 'entidade:501234567:501234567']);
  assert.equal(joined[2].at, '2026-12-20T00:00:00Z');
  assert.deepEqual(R.missingHere(local, server), [server[1], server[2], server[3]]);
  assert.deepEqual([...R.onlyHere(local, server)], ['partido:PS']);
  assert.deepEqual(R.toServer(local), [{ kind: 'partido', ref: 'PS' }, { kind: 'tema', ref: 'social' }]);
  const many = Array.from({ length: 199 }, (_, i) => ({ kind: 'iniciativa', ref: String(i), name: 'x' }));
  assert.equal(R.joinServer(many, server, names).length, 200);
});

test('the consent words on the page are the ones the Worker logs; the political kinds are the same', () => {
  assert.equal(R.CONSENT_TEXT, worker.CONSENT_TEXT);
  assert.equal(R.POLITICAL_TEXT, worker.POLITICAL_TEXT);
  for (const k of worker.KINDS) assert.equal(R.isPolitical(k), k === 'partido' || k === 'deputado', k);
});

test('Turnstile: the real key on relator.pt only, the always-passing test key anywhere else', () => {
  assert.equal(R.turnstileKeyFor('relator.pt'), R.TURNSTILE_KEY);
  assert.equal(R.turnstileKeyFor('www.relator.pt'), R.TURNSTILE_KEY);
  for (const h of ['localhost', '127.0.0.1', 'master-relator.x.workers.dev']) assert.equal(R.turnstileKeyFor(h), R.TURNSTILE_TEST_KEY);
});

test('the private pages: no referrer and noindex in _headers, not in the sitemap, never counted; the CSP opens only Turnstile', () => {
  const h = read('web/public/_headers');
  for (const p of ['/eu/*', '/confirmar']) {
    const block = h.split(/\r?\n(?=\S)/).find(b => b.startsWith(p + '\n') || b.startsWith(p + '\r\n'));
    assert.ok(block, `no rule for ${p}`);
    assert.match(block, /! Referrer-Policy[\s\S]*Referrer-Policy: no-referrer/);
    assert.match(block, /X-Robots-Tag: noindex/);
  }
  const csp = h.match(/^\/\*\r?\n\s+Content-Security-Policy:\s*(.+)$/m)[1];
  const outside = [...new Set(csp.match(/https:\/\/[^\s;]+/g))];
  assert.deepEqual(outside, ['https://challenges.cloudflare.com']);
  assert.match(csp, /connect-src 'self';/);
  const sitemap = read('tools/sitemap.mjs');
  assert.ok(!/['"]\/(eu|confirmar)\b/.test(sitemap));
  // No page-view event names an /eu address (the token would reach the counts).
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.ts')) files.push(p); } };
  walk(path.join(ROOT, 'web/src/app/features/follow'));
  for (const f of files) assert.ok(!/AnalyticsService|analytics\.event\(/.test(fs.readFileSync(f, 'utf8')), path.basename(f));
  // The token travels in a POST body, never in an /api address.
  const svc = read('web/src/app/core/reader/avisos.service.ts');
  assert.ok(!/['"`]\/api\/[^'"`]*\$\{/.test(svc));
  assert.match(svc, /referrerPolicy: 'no-referrer'/);
  assert.match(svc, /credentials: 'omit'/);
});
