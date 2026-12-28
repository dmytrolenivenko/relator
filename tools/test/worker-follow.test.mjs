/* The email alerts of «Seguir», server side (worker/follow.mjs; plan docs/ToDo/plano-seguir-email.md F3): double opt-in, a confirm that an
 * email scanner cannot trigger, tokens kept only as hashes, the day's limit, the political consent, «Apagar tudo», and answers that never
 * say whether an address is registered. The database is the real migration on Node's SQLite (lib/d1.mjs); Resend and Turnstile are fakes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/index.mjs';
import { cleanFollows, sha256, maskEmail, tokenFor, FOLLOW_MAX, WORDING, KINDS } from '../../worker/follow.mjs';
import { FROM } from '../../worker/mail.mjs';
import { memoryD1 } from './lib/d1.mjs';
import { importTs } from './lib/ts.mjs';

const DAY0 = Date.parse('2026-12-24T10:00:00Z');

/** A world: a fresh database, a clock, and the emails "sent" (Resend) with the token each one carries. */
async function world() {
  const db = await memoryD1();
  const w = { db, now: DAY0, mails: [], turnstileCalls: [], mailFails: false };
  w.env = { DB: db, TOKEN_SECRET: 'token-secret', TURNSTILE_SECRET: 'ts-secret', RESEND_API_KEY: 're-key', NOW: () => w.now, ASSETS: { fetch: () => new Response('page') } };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://challenges.cloudflare.com/')) {
      const p = new URLSearchParams(String(init.body));
      w.turnstileCalls.push(Object.fromEntries(p));
      return Response.json({ success: p.get('secret') === 'ts-secret' && p.get('response') === 'ok' });
    }
    if (String(url) === 'https://api.resend.com/emails') {
      if (w.mailFails) return new Response('no', { status: 500 });
      const m = JSON.parse(init.body);
      m.auth = init.headers.authorization;
      m.token = (m.text.match(/(?:confirmar\?t=|\/eu\/)([A-Za-z0-9_-]{43})/) ?? [])[1];
      m.kind = m.text.includes('/confirmar?t=') ? 'confirm' : 'link';
      w.mails.push(m);
      return Response.json({ id: `re_${w.mails.length}` });
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  w.restore = () => { globalThis.fetch = real; };
  w.post = async (path, body, { form } = {}) => {
    const res = await worker.fetch(new Request(`https://relator.pt${path}`, form
      ? { method: 'POST', body: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } }
      : { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }), w.env);
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  w.subscribe = (extra = {}) => w.post('/api/subscribe', {
    email: 'Ana.Teste@Exemplo.pt ', consent: true, turnstile: 'ok', frequency: 'daily',
    follows: [{ kind: 'iniciativa', ref: '377292' }, { kind: 'tema', ref: 'economia' }, { kind: 'partido', ref: 'PS' }], ...extra
  });
  w.last = () => w.mails.at(-1);
  w.sub = () => db.rows('subscriber')[0];
  return w;
}

const run = fn => async () => { const w = await world(); try { await fn(w); } finally { w.restore(); } };

test('double opt-in: one confirmation email, nothing active until the confirm, and the confirm is logged', run(async w => {
  const r = await w.subscribe({ political: true });
  assert.deepEqual(r, { status: 200, body: { ok: true, local: [] } });
  assert.equal(w.mails.length, 1);
  const m = w.last();
  assert.equal(m.kind, 'confirm');
  assert.deepEqual(m.to, ['ana.teste@exemplo.pt']);
  assert.equal(m.from, FROM);
  assert.match(m.from, /@avisos\.relator\.pt>$/);
  assert.equal(w.sub().status, 'pending');
  assert.equal(w.sub().confirmed_at, null);
  assert.deepEqual(w.db.rows('consent_log').map(l => [l.action, l.wording_version]), [['subscribe', WORDING], ['political_consent', WORDING]]);

  const c = await w.post('/api/confirm', { t: m.token });
  assert.equal(c.status, 200);
  assert.equal(c.body.status, 'active');
  assert.equal(w.sub().status, 'active');
  assert.deepEqual(c.body.follows.map(f => `${f.kind}:${f.ref}`).sort(), ['iniciativa:377292', 'partido:PS', 'tema:economia']);
  assert.equal(c.body.email, 'a••••••••@exemplo.pt');
  assert.ok(!JSON.stringify(c.body).includes('ana.teste'));
  assert.deepEqual(w.db.rows('consent_log').map(l => l.action), ['subscribe', 'political_consent', 'confirm']);
  // Confirming twice changes nothing.
  await w.post('/api/confirm', { t: m.token });
  assert.equal(w.db.rows('consent_log').length, 3);
  assert.equal(w.mails.length, 1, 'no email but the confirmation');
}));

test('scanner-safe: opening the link (a GET) confirms nothing; only the page\'s POST does', run(async w => {
  await w.subscribe();
  const t = w.last().token;
  const get = await worker.fetch(new Request(`https://relator.pt/api/confirm?t=${t}`), w.env);
  assert.equal(get.status, 405);
  const page = await worker.fetch(new Request(`https://relator.pt/confirmar?t=${t}`), w.env);
  assert.equal(await page.text(), 'page'); // the Angular page, which asks for one more tap
  const head = await worker.fetch(new Request(`https://relator.pt/api/confirm?t=${t}`, { method: 'HEAD' }), w.env);
  assert.equal(head.status, 405);
  assert.equal(w.sub().status, 'pending');
  assert.equal((await w.post('/api/confirm', { t: 'x'.repeat(43) })).status, 404);
  assert.equal((await w.post('/api/confirm', { t: '../../etc' })).status, 404);
  assert.equal(w.sub().status, 'pending');
}));

test('only the token\'s SHA-256 is stored: the token itself is nowhere in the database', run(async w => {
  await w.subscribe();
  const t = w.last().token;
  assert.match(t, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(w.sub().token_hash, await sha256(t));
  const dump = JSON.stringify(['subscriber', 'follow', 'consent_log', 'delivery'].map(x => w.db.rows(x)));
  assert.ok(!dump.includes(t));
  // Two subscribers never share a token; the token is the secret's HMAC of the id and the link number, so without TOKEN_SECRET a copy of
  // the database cannot make one.
  await w.subscribe({ email: 'outra@exemplo.pt' });
  assert.notEqual(w.last().token, t);
  assert.equal(t, await tokenFor(w.env, 1, 0));
  assert.notEqual(t, await tokenFor({ TOKEN_SECRET: 'another' }, 1, 0));
  // Without the secret: nothing is stored, nothing is sent.
  delete w.env.TOKEN_SECRET;
  assert.deepEqual(await w.subscribe({ email: 'terceira@exemplo.pt' }), { status: 503, body: { error: 'indisponivel' } });
  assert.equal(w.db.rows('subscriber').length, 2);
}));

test('parties are stored only with the separate political consent; without it they stay in the browser', run(async w => {
  const r = await w.subscribe();
  assert.deepEqual(r.body.local, [{ kind: 'partido', ref: 'PS' }]);
  assert.deepEqual(w.db.rows('follow').map(f => f.kind).sort(), ['iniciativa', 'tema']);
  assert.ok(!w.db.rows('consent_log').some(l => l.action === 'political_consent'));
  const t = w.last().token;
  await w.post('/api/confirm', { t });
  // Adding a party later without the consent: answered back as local, not stored.
  let m = await w.post('/api/follow', { t, add: [{ kind: 'partido', ref: 'CH' }, { kind: 'entidade', ref: '501234567' }] });
  assert.deepEqual(m.body.local, [{ kind: 'partido', ref: 'CH' }]);
  assert.ok(!m.body.follows.some(f => f.kind === 'partido'));
  // With the consent given on the page: stored, logged.
  m = await w.post('/api/follow', { t, political: true, add: [{ kind: 'partido', ref: 'CH' }] });
  assert.deepEqual(m.body.local, []);
  assert.ok(m.body.follows.some(f => f.kind === 'partido' && f.ref === 'CH'));
  assert.equal(m.body.political, true);
  // Withdrawn: every party and deputy goes at once, the rest stays.
  m = await w.post('/api/follow', { t, political: false });
  assert.ok(!m.body.follows.some(f => f.kind === 'partido' || f.kind === 'deputado'));
  assert.equal(m.body.follows.length, 3);
  assert.deepEqual(w.db.rows('consent_log').map(l => l.action), ['subscribe', 'confirm', 'political_consent', 'political_withdraw']);
}));

test('the answers never say whether an address is registered (new, pending, confirmed, bounced, over the limit)', run(async w => {
  const answers = [];
  answers.push(await w.subscribe({ follows: [] }));                       // new
  answers.push(await w.subscribe({ follows: [] }));                       // pending
  await w.post('/api/confirm', { t: w.last().token });
  answers.push(await w.subscribe({ follows: [] }));                       // confirmed
  w.db.raw.prepare("UPDATE subscriber SET status = 'bounced'").run();
  answers.push(await w.subscribe({ follows: [] }));                       // bounced
  answers.push(await w.subscribe({ email: 'outra@exemplo.pt', follows: [] }));
  for (let i = 0; i < 4; i++) answers.push(await w.subscribe({ email: 'outra@exemplo.pt', follows: [] })); // over the limit
  w.mailFails = true;
  answers.push(await w.subscribe({ email: 'terceira@exemplo.pt', follows: [] })); // the provider refuses
  for (const a of answers) assert.deepEqual(a, { status: 200, body: { ok: true, local: [] } });
  const rl = [];
  for (const email of ['ana.teste@exemplo.pt', 'ninguem@exemplo.pt']) rl.push(await w.post('/api/resend-link', { email, turnstile: 'ok' }));
  assert.deepEqual(rl[0], rl[1]);
}));

test('at most 3 confirmation or link emails per address per day; every one carries the same working link', run(async w => {
  for (let i = 0; i < 5; i++) await w.subscribe();
  assert.equal(w.mails.length, 3);
  const t3 = w.last().token;
  assert.equal(new Set(w.mails.map(m => m.token)).size, 1);
  assert.equal((await w.post('/api/resend-link', { email: 'ana.teste@exemplo.pt', turnstile: 'ok' })).status, 200);
  assert.equal(w.mails.length, 3);
  assert.equal(w.sub().token_hash, await sha256(t3), 'the requests over the limit changed nothing');
  // The next day: one more.
  w.now = DAY0 + 24 * 3600_000;
  await w.post('/api/resend-link', { email: 'ana.teste@exemplo.pt', turnstile: 'ok' });
  assert.equal(w.mails.length, 4);
  assert.equal(w.last().kind, 'confirm');
}));

test('the link sent again is the same link (nobody can lock the owner out); «Gerar novo link» stops every older one', run(async w => {
  await w.subscribe();
  const t1 = w.last().token;
  await w.post('/api/confirm', { t: t1 });
  await w.post('/api/resend-link', { email: 'ana.teste@exemplo.pt', turnstile: 'ok' });
  const t2 = w.last().token;
  assert.equal(w.last().kind, 'link');
  assert.match(w.last().text, /https:\/\/relator\.pt\/eu\/[A-Za-z0-9_-]{43}/);
  assert.equal(t2, t1);
  assert.equal((await w.post('/api/eu', { t: t1 })).status, 200);
  const n = await w.post('/api/follow', { t: t1, newLink: true });
  assert.match(n.body.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal((await w.post('/api/eu', { t: t1 })).status, 404);
  assert.equal((await w.post('/api/eu', { t: n.body.token })).status, 200);
  assert.equal(w.sub().token_gen, 1);
  // The link sent after that is the new one.
  w.now += 24 * 3600_000;
  await w.post('/api/resend-link', { email: 'ana.teste@exemplo.pt', turnstile: 'ok' });
  assert.equal(w.last().token, n.body.token);
  // A subscribe form with a confirmed address changes nothing in the list: it only sends the link.
  const before = w.db.rows('follow').length;
  await w.subscribe({ follows: [{ kind: 'entidade', ref: '500000000' }] });
  assert.equal(w.db.rows('follow').length, before);
  assert.equal(w.last().kind, 'link');
}));

test('Turnstile: without a valid answer nothing is stored and nothing is sent; the visitor\'s IP is never passed on', run(async w => {
  for (const turnstile of [undefined, '', 'bad', 'x'.repeat(3000)]) {
    const r = await w.subscribe({ turnstile });
    assert.deepEqual(r, { status: 403, body: { error: 'turnstile' } });
  }
  assert.equal((await w.post('/api/resend-link', { email: 'ana.teste@exemplo.pt', turnstile: 'bad' })).status, 403);
  delete w.env.TURNSTILE_SECRET;
  assert.equal((await w.subscribe()).status, 403, 'no secret configured: refused, not waved through');
  assert.equal(w.db.rows('subscriber').length, 0);
  assert.equal(w.mails.length, 0);
  assert.ok(w.turnstileCalls.every(c => !('remoteip' in c)));
  // The form's own checks.
  w.env.TURNSTILE_SECRET = 'ts-secret';
  assert.deepEqual(await w.subscribe({ consent: false }), { status: 400, body: { error: 'consent' } });
  for (const email of ['', 'ana', 'ana@', 'a b@x.pt', '<a>@x.pt', `${'a'.repeat(250)}@x.pt`]) assert.equal((await w.subscribe({ email })).status, 400, email);
}));

test('«Apagar tudo» removes the address, the list, the sending log and the consent lines; one line with the email\'s hash stays', run(async w => {
  await w.subscribe({ political: true });
  const t = w.last().token;
  await w.post('/api/confirm', { t });
  w.db.raw.prepare("INSERT INTO delivery (subscriber_id, day, status) VALUES (1, '2026-12-24', 'sent')").run();
  const r = await w.post('/api/delete', { t });
  assert.deepEqual(r, { status: 200, body: { ok: true, deleted: true } });
  assert.equal(w.db.rows('subscriber').length, 0);
  assert.equal(w.db.rows('follow').length, 0);
  assert.equal(w.db.rows('delivery').length, 0);
  const left = w.db.rows('consent_log');
  assert.equal(left.length, 1);
  assert.deepEqual([left[0].action, left[0].subscriber_id, left[0].email_hash], ['delete', null, await sha256('ana.teste@exemplo.pt')]);
  assert.ok(!JSON.stringify(left).includes('ana'));
  assert.equal((await w.post('/api/eu', { t })).status, 404);
  // The address can start again from zero.
  await w.subscribe();
  assert.equal(w.sub().status, 'pending');
}));

test('one-click unsubscribe from the mail app (RFC 8058 form POST to ?t=…), and back on from the page', run(async w => {
  await w.subscribe();
  const t = w.last().token;
  await w.post('/api/confirm', { t });
  const get = await worker.fetch(new Request(`https://relator.pt/api/unsubscribe?t=${t}`), w.env);
  assert.equal(get.status, 405);
  assert.equal(w.sub().status, 'active');
  const r = await w.post(`/api/unsubscribe?t=${t}`, null, { form: 'List-Unsubscribe=One-Click' });
  assert.deepEqual(r, { status: 200, body: { ok: true, status: 'unsubscribed' } });
  assert.equal(w.sub().status, 'unsubscribed');
  // The page still opens (to turn the emails back on, or delete everything).
  const back = await w.post('/api/follow', { t, receive: true });
  assert.equal(back.body.status, 'active');
  assert.deepEqual(w.db.rows('consent_log').map(l => l.action), ['subscribe', 'confirm', 'unsubscribe', 'subscribe']);
  assert.equal((await w.post('/api/unsubscribe', { t })).body.status, 'unsubscribed');
}));

test('stopping a request never confirmed changes nothing: it stays pending, so it is still deleted after 48 hours', run(async w => {
  await w.subscribe();
  const t = w.last().token;
  assert.equal((await w.post(`/api/unsubscribe?t=${t}`, null, { form: 'List-Unsubscribe=One-Click' })).status, 200);
  assert.equal(w.sub().status, 'pending');
  assert.deepEqual(w.db.rows('consent_log').map(l => l.action), ['subscribe']);
  // And no way round the confirmation: «Voltar a receber» is refused while pending.
  assert.equal((await w.post('/api/follow', { t, receive: true })).status, 409);
}));

test('a link of a deleted row never opens the next one (an id is never given twice: AUTOINCREMENT)', run(async w => {
  // The newest row goes («Apagar tudo», or 48 h unconfirmed); the next sign-up must not take its id, or the old link opens it.
  await w.subscribe({ email: 'primeira@exemplo.pt' });
  await w.subscribe({ email: 'segunda@exemplo.pt' });
  const old = w.last().token;
  await w.post('/api/confirm', { t: old });
  assert.equal((await w.post('/api/delete', { t: old })).status, 200);
  await w.subscribe({ email: 'terceira@exemplo.pt' });
  const fresh = w.last().token;
  assert.notEqual(fresh, old);
  assert.equal((await w.post('/api/confirm', { t: old })).status, 404);
  assert.equal((await w.post('/api/eu', { t: old })).status, 404);
  assert.equal((await w.post('/api/delete', { t: old })).status, 404);
  assert.equal(w.db.rows('subscriber').length, 2);
  // The same person, starting again after «Apagar tudo»: the old link stays dead too.
  await w.subscribe({ email: 'terceira@exemplo.pt' });
  await w.post('/api/confirm', { t: fresh });
  await w.post('/api/delete', { t: fresh });
  await w.subscribe({ email: 'terceira@exemplo.pt' });
  assert.equal((await w.post('/api/confirm', { t: fresh })).status, 404);
  // 48 hours unconfirmed, the newest row: the same.
  const pend = w.last().token;
  w.now = DAY0 + 49 * 3600_000;
  await w.subscribe({ email: 'quarta@exemplo.pt' });
  assert.equal((await w.post('/api/confirm', { t: pend })).status, 404);
}));

test('a request never confirmed is gone after 48 hours, with its list and its consent lines', run(async w => {
  await w.subscribe();
  const t = w.last().token;
  w.now = DAY0 + 47 * 3600_000;
  await w.subscribe({ email: 'outra@exemplo.pt' });
  assert.equal(w.db.rows('subscriber').length, 2);
  w.now = DAY0 + 49 * 3600_000;
  await w.subscribe({ email: 'terceira@exemplo.pt' });
  assert.deepEqual(w.db.rows('subscriber').map(s => s.email).sort(), ['outra@exemplo.pt', 'terceira@exemplo.pt']);
  assert.ok(!w.db.rows('consent_log').some(l => l.subscriber_id === 1));
  assert.ok(!w.db.rows('follow').some(f => f.subscriber_id === 1));
  assert.equal((await w.post('/api/confirm', { t })).status, 404);
  // A pending address cannot be managed: first the confirmation.
  assert.equal((await w.post('/api/follow', { t: w.last().token, add: [] })).status, 409);
}));

test('the list: known kinds and refs only, no doubles, at most 200, kept within 200 when adding', run(async w => {
  assert.deepEqual(cleanFollows([{ kind: 'partido', ref: 'PS' }, { kind: 'partido', ref: 'PS' }, { kind: 'partido', ref: 'ps;drop' },
    { kind: 'entidade', ref: '12345678' }, { kind: 'pessoa', ref: '1' }, { kind: 'deputado', ref: '1234' }, null, 'x',
    { kind: '__proto__', ref: 'x' }, { kind: 'toString', ref: 'x' }, { kind: 'constructor', ref: 'x' }]),
  [{ kind: 'partido', ref: 'PS' }, { kind: 'deputado', ref: '1234' }]);
  const many = Array.from({ length: 250 }, (_, i) => ({ kind: 'iniciativa', ref: String(1000 + i) }));
  assert.equal(cleanFollows(many).length, FOLLOW_MAX);
  await w.subscribe({ follows: many.slice(0, 199) });
  const t = w.last().token;
  await w.post('/api/confirm', { t });
  const r = await w.post('/api/follow', { t, add: [{ kind: 'tema', ref: 'social' }, { kind: 'tema', ref: 'educacao' }], remove: [] });
  assert.equal(r.body.follows.length, FOLLOW_MAX);
  assert.deepEqual(r.body.full, [{ kind: 'tema', ref: 'educacao' }]);
  const rm = await w.post('/api/follow', { t, remove: [{ kind: 'iniciativa', ref: '1000' }] });
  assert.equal(rm.body.follows.length, FOLLOW_MAX - 1);
  assert.equal(maskEmail('a@x.pt'), 'a•••@x.pt');
}));

test('the server accepts every ref the site\'s own follow list writes (themes, parties)', async () => {
  const { THEMES } = await importTs('src/app/core/site/themes.ts');
  const back = cleanFollows(THEMES.map(t => ({ kind: 'tema', ref: t.key })));
  assert.equal(back.length, THEMES.length);
  const parties = ['PS', 'PSD', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP', 'CDS-PP'];
  assert.equal(cleanFollows(parties.map(ref => ({ kind: 'partido', ref }))).length, parties.length);
  assert.deepEqual(KINDS, ['partido', 'deputado', 'iniciativa', 'tema', 'entidade']);
});

test('the emails: HTML and plain text, only relator.pt links, no pixel, no tracking parameters', run(async w => {
  await w.subscribe();
  await w.post('/api/confirm', { t: w.last().token });
  await w.post('/api/resend-link', { email: 'ana.teste@exemplo.pt', turnstile: 'ok' });
  for (const m of w.mails) {
    assert.ok(m.html.startsWith('<!doctype html>') && m.text.length > 50);
    assert.equal(m.auth, 'Bearer re-key');
    const links = [...m.html.matchAll(/href="([^"]+)"/g)].map(x => x[1]);
    assert.equal(links.length, 1);
    assert.ok(links.every(h => h.startsWith('https://relator.pt/')), links.join());
    assert.ok(!/<img|utm_|track/i.test(m.html + m.text));
    assert.ok(m.text.includes(links[0]));
  }
  assert.deepEqual(w.mails.map(m => m.subject), ['Confirma o teu email · Relator', 'O link da tua página · Relator']);
}));

test('without the database, or when it fails, the endpoints answer 503 and the counts keep working', run(async w => {
  const noDb = { ...w.env, DB: undefined };
  const r = await worker.fetch(new Request('https://relator.pt/api/eu', { method: 'POST', body: '{}' }), noDb);
  assert.equal(r.status, 503);
  const broken = { ...w.env, DB: { prepare() { throw new Error('D1 down'); }, batch() { throw new Error('D1 down'); } } };
  const b = await worker.fetch(new Request('https://relator.pt/api/subscribe', { method: 'POST', body: JSON.stringify({ email: 'a@b.pt', consent: true, turnstile: 'ok' }) }), broken);
  assert.deepEqual([b.status, await b.json()], [503, { error: 'indisponivel' }]);
  const points = [];
  const ev = await worker.fetch(new Request('https://relator.pt/api/event', { method: 'POST', body: JSON.stringify({ e: 'view', p: '/' }) }), { EVENTS: { writeDataPoint: p => points.push(p) } });
  assert.equal(ev.status, 204);
  assert.equal(points.length, 1);
  for (const body of ['not json', '[]', 'x'.repeat(20_000)]) {
    const x = await worker.fetch(new Request('https://relator.pt/api/subscribe', { method: 'POST', body }), w.env);
    assert.equal(x.status, 400);
  }
}));
