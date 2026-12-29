/* The email alerts, sending (worker/digest.mjs, dispatch.mjs, webhook.mjs, tools/dispatch.mjs; plan docs/ToDo/plano-seguir-email.md F5):
 * the plan's checks («dispatch twice → one email; burst of 30 votes → one line; empty day → no email») and the rest of what sending must
 * keep: the weekly day, retries after a failure, batches, the secret, bounces. Real migration on Node's SQLite; fake site files and Resend. */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import worker from '../../worker/index.mjs';
import { handle } from '../../worker/lib.mjs';
import { digestLines, subjectOf, euros, themeOfCommittee, THEME_LABEL } from '../../worker/digest.mjs';
import { dispatch, dispatchAll, BATCH } from '../../worker/dispatch.mjs';
import { svixSignature } from '../../worker/webhook.mjs';
import { sha256, tokenFor } from '../../worker/follow.mjs';
import { memoryD1 } from './lib/d1.mjs';
import { importTs } from './lib/ts.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const TUE = '2026-12-22', MON = '2026-12-28';
const HABIT = 'Comissão de Infraestruturas, Mobilidade e Habitação';

/* ---------- event files as tools/events.mjs writes them */
const item = (k, ini, o = {}) => ({ k, ini, ref: `PJL ${ini}`, title: o.title ?? `Lei ${ini}`, url: `https://parlamento.pt/${ini}`, groups: o.groups ?? [], by: '', com: o.com ?? null, stage: null, votes: o.votes ?? [], t: o.t ?? `${k} de ${ini}` });
const vote = id => ({ id, fase: 'Votação na generalidade', date: null, result: 'Aprovado', pos: null, unanime: false });
const partyRow = (code, triples) => {
  const r = { n: triples.length, votes: triples };
  for (const [, , c] of triples) r[c] = (r[c] ?? 0) + 1;
  return r;
};
const dayFile = (day, items, parties = {}) => ({ format: 1, day, generatedAt: `${day}T08:30:00.000Z`, legislature: 'XVII', order: [], rule: '', basis: {}, items, parties, unreadable: [] });

/** A world: database, clock, site files (served as ASSETS), emails sent. */
async function world({ days = [], entities = {} } = {}) {
  const db = await memoryD1();
  const w = { db, mails: [], fail: false, files: {} };
  const setDays = list => {
    w.files['data/events/index.json'] = { format: 1, generatedAt: '', keepDays: 90, days: list.map(d => ({ day: d.day, at: d.generatedAt, n: d.items.length })).sort((a, b) => (a.day < b.day ? 1 : -1)) };
    for (const d of list) w.files[`data/events/${d.day}.json`] = d;
  };
  setDays(days);
  w.setDays = setDays;
  for (const [nif, e] of Object.entries(entities)) w.files[`derived/entidades/${nif.slice(5, 8)}.json`] = { entities: { ...(w.files[`derived/entidades/${nif.slice(5, 8)}.json`]?.entities ?? {}), [nif]: e } };
  w.now = Date.parse(`${TUE}T09:00:00Z`);
  w.env = {
    DB: db, TOKEN_SECRET: 'tok', RESEND_API_KEY: 'k', DISPATCH_SECRET: 'Zq7-dispatch-secret', RESEND_WEBHOOK_SECRET: 'whsec_' + Buffer.from('webhook-key-0123456789').toString('base64'),
    NOW: () => w.now,
    ASSETS: { fetch: async req => { const p = new URL(req.url).pathname.slice(1); return w.files[p] ? Response.json(w.files[p]) : new Response('no', { status: 404 }); } }
  };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url) !== 'https://api.resend.com/emails') throw new Error('unexpected fetch ' + url);
    if (w.fail) return new Response('down', { status: 503 });
    const m = JSON.parse(init.body); w.mails.push(m); return Response.json({ id: `re_${w.mails.length}` });
  };
  w.restore = () => { globalThis.fetch = real; };
  /** An active subscriber, confirmed at `confirmed`, following `follows`. */
  w.add = async (email, follows, { frequency = 'daily', confirmed = '2026-12-20T10:00:00Z', status = 'active', last = null } = {}) => {
    const r = db.raw.prepare('INSERT INTO subscriber (email, status, frequency, token_hash, created_at, confirmed_at, last_sent_day) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(email, status, frequency, `h-${email}`, confirmed, confirmed, last);
    const id = Number(r.lastInsertRowid);
    db.raw.prepare('UPDATE subscriber SET token_hash = ? WHERE id = ?').run(await sha256(await tokenFor(w.env, id, 0)), id);
    for (const [kind, ref] of follows) db.raw.prepare('INSERT INTO follow (subscriber_id, kind, ref, created_at) VALUES (?, ?, ?, ?)').run(id, kind, ref, confirmed);
    return id;
  };
  return w;
}
const run = (opts, fn) => async () => { const w = await world(opts); try { await fn(w); } finally { w.restore(); } };

/* ---------- the lines */

test('a burst becomes a count: 30 votes of a party are one line; one vote names the law', () => {
  const triples = Array.from({ length: 30 }, (_, i) => ['1', `v${i}`, i < 22 ? 'F' : i < 28 ? 'C' : 'A']);
  const lines = digestLines({ days: [dayFile(TUE, [item('voto', '1')], { PS: partyRow('PS', triples) })], follows: [{ kind: 'partido', ref: 'PS' }] });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, 'em 30 votações: 22 a favor, 6 contra, 2 abstenções');
  assert.deepEqual([lines[0].label, lines[0].role], ['PS', 'partido que segues']);
  const one = digestLines({ days: [dayFile(TUE, [item('voto', '7', { title: 'Lei das rendas' })], { PS: partyRow('PS', [['7', 'v', 'C']]) })], follows: [{ kind: 'partido', ref: 'PS' }] });
  assert.equal(one[0].text, 'votou contra: Lei das rendas');
  assert.equal(one[0].url, 'https://relator.pt/iniciativa/7');
  // Over a week, the days add up into the same one line.
  const week = digestLines({ days: [dayFile('2026-12-22', [], { PS: partyRow('PS', [['1', 'a', 'F'], ['1', 'b', 'F']]) }), dayFile('2026-12-23', [], { PS: partyRow('PS', [['2', 'c', 'C']]) })], follows: [{ kind: 'partido', ref: 'PS' }] });
  assert.equal(week[0].text, 'em 3 votações: 2 a favor, 1 contra');
});

test('the lines per kind, the strongest first, and the subject', () => {
  const days = [
    dayFile('2026-12-21', [item('fase', '10', { title: 'Lei das rendas', t: 'na comissão · etapa 2 de 7' })]),
    dayFile(TUE, [
      item('fim', '10', { title: 'Lei das rendas', t: 'publicada no Diário da República' }),
      item('nova', '20', { title: 'Mais casas', com: HABIT, groups: ['PS'], t: 'nova iniciativa · PS' }),
      item('nova', '21', { title: 'Rendas justas', com: HABIT, groups: ['CH'], t: 'nova iniciativa · CH' }),
      item('voto', '22', { title: 'Obras', com: HABIT, votes: [vote('x')], t: 'aprovada' }),
      item('nova', '23', { title: 'Escolas', com: 'Comissão de Educação e Ciência', t: 'nova iniciativa' })
    ])
  ];
  const follows = [{ kind: 'tema', ref: 'economia' }, { kind: 'iniciativa', ref: '10' }, { kind: 'partido', ref: 'PS' }, { kind: 'entidade', ref: '500000026' }, { kind: 'iniciativa', ref: '99' }];
  const entities = { 500000026: { name: 'Câmara de Lagos', recent: [{ published: '2026-12-21', euros: 900_000 }, { published: '2026-12-22', euros: 350_000 }, { published: '2026-12-01', euros: 5 }] } };
  const lines = digestLines({ days, follows, entities, sinceDay: '2026-12-20' });
  assert.deepEqual(lines.map(l => `${l.kind}:${l.label}: ${l.text}`), [
    'iniciativa:Lei das rendas: publicada no Diário da República',
    'partido:PS: nova iniciativa: Mais casas',
    'tema:Economia e infraestruturas: tem 2 iniciativas novas e 1 votada',
    'entidade:Câmara de Lagos: 2 contratos novos: 1,3 M€'
  ]);
  assert.equal(subjectOf(lines), 'Publicada no Diário da República: Lei das rendas · e mais 3 novidades');
  assert.equal(subjectOf(lines.slice(1, 2)), 'PS nova iniciativa: Mais casas');
  assert.equal(subjectOf(lines.slice(3)), 'Câmara de Lagos: 2 contratos novos: 1,3 M€');
  // A 300-character official title: the line names it in 90, the subject stays short and leads with the fact.
  const long = digestLines({ days: [dayFile(TUE, [item('fim', '9', { title: 'Recomenda ao Governo que garanta a estabilidade operacional '.repeat(5), t: 'publicada no Diário da Assembleia' })])], follows: [{ kind: 'iniciativa', ref: '9' }] });
  assert.equal(long[0].label.length, 90);
  assert.ok(long[0].label.endsWith('…') && !long[0].label.includes('  '));
  assert.match(subjectOf(long), /^Publicada no Diário da Assembleia: Recomenda ao Governo .{0,40}…$/);
  assert.ok(subjectOf(long).length <= 72);
  assert.equal(subjectOf([]), '');
  assert.deepEqual([euros(850), euros(12_400), euros(1_000_000), euros(2_345_678)], ['850 €', '12 mil €', '1 M€', '2,3 M€']);
});

test('the Worker\'s themes are the site\'s: every committee and every theme label', async () => {
  const T = await importTs('src/app/core/site/themes.ts');
  for (const [, name] of Object.entries(T.COMMITTEE_NAMES)) assert.equal(themeOfCommittee(name), T.committeeThemeByName(name)?.key ?? null, name);
  assert.equal(themeOfCommittee(HABIT.toUpperCase()), 'economia');
  assert.equal(themeOfCommittee('Comissão Eventual de Inquérito'), null);
  assert.deepEqual(THEME_LABEL, Object.fromEntries(T.THEMES.map(t => [t.key, t.label])));
});

/* ---------- the sending */

const lawDay = (day, ini = '10') => dayFile(day, [item('fim', ini, { title: 'Lei das rendas', t: 'publicada no Diário da República' })]);

test('dispatch twice, then the cron: one email; it carries the private link and the one-click unsubscribe', run({ days: [lawDay(TUE)] }, async w => {
  const id = await w.add('ana@exemplo.pt', [['iniciativa', '10']]);
  const r1 = await dispatch(w.env, { day: TUE });
  assert.deepEqual([r1.sent, r1.empty, r1.next], [1, 0, null]);
  await dispatch(w.env, { day: TUE });
  await dispatchAll(w.env, { day: TUE });
  assert.equal(w.mails.length, 1);
  const m = w.mails[0], token = await tokenFor(w.env, id, 0);
  assert.deepEqual(m.to, ['ana@exemplo.pt']);
  assert.equal(m.subject, 'Publicada no Diário da República: Lei das rendas');
  assert.ok(m.text.includes(`https://relator.pt/eu/${token}`));
  assert.ok(m.html.includes('Relator · 1 novidade no teu feed'));
  assert.ok(m.html.includes('<b>Lei das rendas</b> <span style="color:#6b706c">(iniciativa que segues)</span> publicada no Diário da República'));
  assert.deepEqual(m.headers, { 'List-Unsubscribe': `<https://relator.pt/api/unsubscribe?t=${token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
  const links = [...m.html.matchAll(/href="([^"]+)"/g)].map(x => x[1]);
  assert.ok(links.length >= 3 && links.every(h => h.startsWith(`https://relator.pt/eu/${token}`)), links.join());
  assert.ok(!/<img|utm_/.test(m.html));
  assert.deepEqual(w.db.rows('delivery').map(d => [d.day, d.status, d.provider_id]), [[TUE, 'sent', 're_1']]);
  assert.equal(w.db.rows('subscriber')[0].last_sent_day, TUE);
  // The header's link really unsubscribes (RFC 8058 form POST).
  const u = await worker.fetch(new Request(`https://relator.pt/api/unsubscribe?t=${token}`, { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), w.env);
  assert.equal(u.status, 200);
  assert.equal(w.db.rows('subscriber')[0].status, 'unsubscribed');
}));

test('an empty day sends nothing and leaves no row; the next day reports only what is new since the last email', run({ days: [lawDay('2026-12-21')] }, async w => {
  await w.add('ana@exemplo.pt', [['iniciativa', '10'], ['partido', 'PS']], { last: '2026-12-21' });
  await w.add('bia@exemplo.pt', [['tema', 'ambiente']]);
  await w.add('caio@exemplo.pt', []);
  const r = await dispatch(w.env, { day: TUE });
  assert.deepEqual([r.sent, r.empty], [0, 3]);
  assert.equal(w.mails.length, 0);
  assert.equal(w.db.rows('delivery').length, 0);
  // Before the confirmation: nothing old is sent to a new subscriber.
  await w.add('dani@exemplo.pt', [['iniciativa', '10']], { confirmed: '2026-12-21T12:00:00Z' });
  await dispatch(w.env, { day: TUE });
  assert.equal(w.mails.length, 0);
  // A new day with news for Ana only.
  w.setDays([lawDay('2026-12-21'), dayFile('2026-12-23', [], { PS: partyRow('PS', [['5', 'v', 'F']]) })]);
  await dispatch(w.env, { day: '2026-12-23' });
  assert.deepEqual(w.mails.map(m => m.to[0]), ['ana@exemplo.pt']);
  assert.ok(!w.mails[0].text.includes('Diário'), 'what the last email had is not sent again');
}));

test('only active subscribers; weekly ones on Mondays only, with the week', run({ days: [lawDay('2026-12-22'), lawDay('2026-12-24', '11')] }, async w => {
  for (const status of ['pending', 'unsubscribed', 'bounced']) await w.add(`${status}@exemplo.pt`, [['iniciativa', '10']], { status });
  await w.add('semana@exemplo.pt', [['iniciativa', '10'], ['iniciativa', '11']], { frequency: 'weekly' });
  await dispatch(w.env, { day: '2026-12-24' });
  assert.equal(w.mails.length, 0, 'Thursday: no weekly, nobody inactive');
  await dispatch(w.env, { day: MON });
  assert.deepEqual(w.mails.map(m => m.to[0]), ['semana@exemplo.pt']);
  assert.ok(w.mails[0].html.includes('2 novidades no teu feed esta semana'));
}));

test('a failed send is tried again by the next run, and still only one email arrives', run({ days: [lawDay(TUE)] }, async w => {
  await w.add('ana@exemplo.pt', [['iniciativa', '10']]);
  w.fail = true;
  const r = await dispatch(w.env, { day: TUE });
  assert.equal(r.failed, 1);
  assert.deepEqual(w.db.rows('delivery').map(d => [d.status, d.error]), [['failed', 'mail: 503']]);
  assert.equal(w.db.rows('subscriber')[0].last_sent_day, null);
  w.fail = false;
  await worker.scheduled({}, w.env, { waitUntil: p => (w.cron = p) });
  await w.cron;
  await dispatch(w.env, { day: TUE });
  assert.equal(w.mails.length, 1);
  assert.equal(w.db.rows('delivery')[0].status, 'sent');
  // A send stuck half-way («sending») is never sent again.
  await w.add('bia@exemplo.pt', [['iniciativa', '10']]);
  w.db.raw.prepare("INSERT INTO delivery (subscriber_id, day, status) VALUES (2, ?, 'sending')").run(TUE);
  await dispatch(w.env, { day: TUE });
  assert.equal(w.mails.length, 1);
}));

test('batches: the cursor goes through everyone once, each call stays small', run({ days: [lawDay(TUE)] }, async w => {
  for (let i = 0; i < 25; i++) await w.add(`p${i}@exemplo.pt`, [['iniciativa', '10']]);
  let after = 0, calls = 0;
  do { const r = await dispatch(w.env, { day: TUE, after }); assert.ok(r.sent <= BATCH); after = r.next; calls++; } while (after);
  assert.equal(calls, 3);
  assert.equal(w.mails.length, 25);
  assert.equal(new Set(w.mails.map(m => m.to[0])).size, 25);
}));

test('after «Gerar novo link», the alert carries the new link; the old one opens nothing', run({ days: [lawDay(TUE)] }, async w => {
  const id = await w.add('ana@exemplo.pt', [['iniciativa', '10']]);
  const old = await tokenFor(w.env, id, 0);
  const n = await (await worker.fetch(new Request('https://relator.pt/api/follow', { method: 'POST', body: JSON.stringify({ t: old, newLink: true }) }), w.env)).json();
  await dispatch(w.env, { day: TUE });
  assert.ok(w.mails[0].text.includes(`/eu/${n.token}`));
  assert.ok(!w.mails[0].text.includes(old));
}));

test('POST /api/dispatch: only with the secret; without the secrets configured it does nothing', run({ days: [lawDay(TUE)] }, async w => {
  await w.add('ana@exemplo.pt', [['iniciativa', '10']]);
  const call = (auth, body = '{}', env = w.env, method = 'POST') => worker.fetch(new Request('https://relator.pt/api/dispatch', { method, body: method === 'POST' ? body : undefined, headers: auth ? { authorization: auth } : {} }), env);
  assert.equal((await call(null)).status, 401);
  assert.equal((await call('Bearer nope')).status, 401);
  assert.equal((await call('Bearer Zq7-dispatch-secret', '{}', w.env, 'GET')).status, 405);
  assert.equal((await call('Bearer Zq7-dispatch-secret', '{"day":"ontem"}')).status, 400);
  assert.equal((await call('Bearer Zq7-dispatch-secret', '{"day":"2026-13-99"}')).status, 400);
  assert.equal((await call('Bearer Zq7-dispatch-secret', '{"day":"2026-02-30"}')).status, 400);
  assert.equal((await call('Bearer Zq7-dispatch-secret', '{}', { ...w.env, DISPATCH_SECRET: undefined })).status, 503);
  assert.equal(w.mails.length, 0);
  const ok = await call('Bearer Zq7-dispatch-secret', JSON.stringify({ day: TUE }));
  assert.deepEqual(await ok.json(), { day: TUE, sent: 1, empty: 0, taken: 0, failed: 0, next: null });
  // The cron without the secrets: nothing.
  let waited = false;
  worker.scheduled({}, { ...w.env, TOKEN_SECRET: undefined }, { waitUntil: () => { waited = true; } });
  assert.equal(waited, false);
}));

/* ---------- bounces */

async function signed(w, payload, { ts = Math.floor(w.now / 1000), secret = w.env.RESEND_WEBHOOK_SECRET } = {}) {
  const body = JSON.stringify(payload), id = 'msg_1';
  const sig = await svixSignature(secret, id, String(ts), body);
  return worker.fetch(new Request('https://relator.pt/api/email-events', { method: 'POST', body, headers: { 'svix-id': id, 'svix-timestamp': String(ts), 'svix-signature': `v1,${sig}` } }), w.env);
}

test('bounces: a signed hard bounce or complaint stops the address; a soft one, a bad signature or an old call change nothing', run({ days: [lawDay(TUE)] }, async w => {
  await w.add('ana@exemplo.pt', [['iniciativa', '10']]);
  await w.add('bia@exemplo.pt', [['iniciativa', '10']]);
  await dispatch(w.env, { day: TUE });
  assert.equal((await signed(w, { type: 'email.bounced', data: { email_id: 're_1', to: ['ana@exemplo.pt'], bounce: { type: 'Transient' } } })).status, 200);
  assert.equal(w.db.rows('subscriber')[0].status, 'active');
  assert.equal((await signed(w, { type: 'email.bounced', data: { email_id: 're_1', to: ['ana@exemplo.pt'] } }, { secret: 'whsec_' + Buffer.from('other').toString('base64') })).status, 401);
  assert.equal((await signed(w, { type: 'email.bounced', data: { email_id: 're_1', to: ['ana@exemplo.pt'] } }, { ts: Math.floor(w.now / 1000) - 600 })).status, 401);
  const unsigned = await worker.fetch(new Request('https://relator.pt/api/email-events', { method: 'POST', body: '{"type":"email.bounced"}' }), w.env);
  assert.equal(unsigned.status, 401);
  assert.equal(w.db.rows('subscriber')[0].status, 'active');
  assert.equal((await signed(w, { type: 'email.bounced', data: { email_id: 're_1', to: ['Ana@Exemplo.pt'], bounce: { type: 'Permanent' } } })).status, 200);
  assert.equal((await signed(w, { type: 'email.complained', data: { email_id: 're_2', to: ['bia@exemplo.pt'] } })).status, 200);
  assert.deepEqual(w.db.rows('subscriber').map(s => s.status), ['bounced', 'bounced']);
  assert.deepEqual(w.db.rows('delivery').map(d => d.status), ['bounced', 'bounced']);
  // Nothing more goes there.
  w.setDays([lawDay(TUE), lawDay('2026-12-23', '11')]);
  w.db.raw.prepare("INSERT INTO follow (subscriber_id, kind, ref, created_at) VALUES (1, 'iniciativa', '11', 'x')").run();
  await dispatch(w.env, { day: '2026-12-23' });
  assert.equal(w.mails.length, 2);
}));

test('12 months after the emails stop (unsubscribed or bounced), the address and its list go, as «Apagar tudo» does', run({ days: [lawDay(TUE)] }, async w => {
  const post = (p, body) => worker.fetch(new Request(`https://relator.pt${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), w.env);
  const ana = await w.add('ana@exemplo.pt', [['iniciativa', '10']]);
  const bia = await w.add('bia@exemplo.pt', [['iniciativa', '10']]);
  const rui = await w.add('rui@exemplo.pt', [['iniciativa', '10']]);
  await w.add('eva@exemplo.pt', [['iniciativa', '10']], { confirmed: '2024-01-01T10:00:00Z' });
  await dispatch(w.env, { day: TUE });
  // Stopping dates the row; a bounce too; coming back clears it.
  const t = async id => (await tokenFor(w.env, id, 0));
  assert.equal((await post('/api/unsubscribe', { t: await t(ana) })).status, 200);
  assert.equal((await post('/api/follow', { t: await t(rui), receive: false })).status, 200);
  assert.equal((await signed(w, { type: 'email.bounced', data: { email_id: 're_2', to: ['bia@exemplo.pt'] } })).status, 200);
  const at = id => w.db.raw.prepare('SELECT stopped_at FROM subscriber WHERE id = ?').get(id).stopped_at;
  for (const id of [ana, bia, rui]) assert.equal(at(id), new Date(w.now).toISOString());
  assert.equal((await post('/api/follow', { t: await t(rui), receive: true })).status, 200);
  assert.equal(at(rui), null);
  // A year later, a day short: everyone stays. Then the day comes: the two stopped rows go, leaving one 'delete' line each.
  w.now += 364 * 864e5;
  await dispatch(w.env, { day: new Date(w.now).toISOString().slice(0, 10) });
  assert.equal(w.db.rows('subscriber').length, 4);
  w.now += 2 * 864e5;
  const r = await dispatch(w.env, { day: new Date(w.now).toISOString().slice(0, 10) });
  assert.deepEqual(w.db.rows('subscriber').map(s => s.email).sort(), ['eva@exemplo.pt', 'rui@exemplo.pt']);
  assert.ok(!w.db.rows('follow').some(f => f.subscriber_id === ana || f.subscriber_id === bia));
  assert.ok(!w.db.rows('delivery').some(d => d.subscriber_id === ana || d.subscriber_id === bia));
  const gone = w.db.rows('consent_log').filter(l => l.action === 'delete');
  assert.deepEqual(gone.map(l => l.email_hash).sort(), [await sha256('ana@exemplo.pt'), await sha256('bia@exemplo.pt')].sort());
  assert.ok(gone.every(l => l.subscriber_id === null));
  assert.ok(!w.db.rows('consent_log').some(l => l.subscriber_id === ana || l.subscriber_id === bia));
  // Only the first batch cleans; the send itself goes on as usual.
  assert.equal(r.next, null);
}));

/* ---------- the data run's step */

test('tools/dispatch.mjs loops the batches with the secret; without it, it does nothing and succeeds', run({ days: [lawDay(TUE)] }, async w => {
  for (let i = 0; i < 12; i++) await w.add(`p${i}@exemplo.pt`, [['iniciativa', '10']]);
  const seen = [];
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const d of req) body += d;
    seen.push({ auth: req.headers.authorization, body });
    const r = await handle(new Request('https://relator.pt' + req.url, { method: req.method, body, headers: { authorization: req.headers.authorization ?? '' } }), w.env);
    res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(await r.text());
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const cli = env => new Promise(r => {
    const p = spawn(process.execPath, [path.join(ROOT, 'tools/dispatch.mjs'), '--url', url, '--day', TUE], { env: { ...process.env, ...env } });
    let out = ''; p.stdout.on('data', d => (out += d)); p.on('close', code => r({ code, out }));
  });
  try {
    const none = await cli({ DISPATCH_SECRET: '' });
    assert.equal(none.code, 0);
    assert.match(none.out, /no DISPATCH_SECRET/);
    assert.equal(seen.length, 0);
    const ok = await cli({ DISPATCH_SECRET: 'Zq7-dispatch-secret' });
    assert.equal(ok.code, 0);
    assert.match(ok.out, /2 batch\(es\): 12 sent/);
    assert.ok(!ok.out.includes('Zq7'), 'the secret is never printed');
    assert.equal(w.mails.length, 12);
    const bad = await cli({ DISPATCH_SECRET: 'wrong' });
    assert.equal(bad.code, 0);
    assert.match(bad.out, /::warning::.*401/);
  } finally { server.close(); }
}));

// Owner, 29-12-2026 (plano-cofre-tres-partes.md 1b): the email names a followed deputy by the day file's official name.
test('digest: a followed deputy, one new initiative or several, named from the day file', () => {
  const sign = (ini, deps) => ({ ...item('nova', ini), deps });
  const day = (d, items) => ({ ...dayFile(d, items), deputies: { 1517: 'Um Deputado' } });
  const one = digestLines({ days: [day(TUE, [sign('4', ['1517']), sign('5', ['22'])])], follows: [{ kind: 'deputado', ref: '1517' }] });
  assert.deepEqual(one.map(l => [l.kind, l.label, l.text, l.url]), [['deputado', 'Um Deputado', 'assinou uma iniciativa nova: Lei 4', 'https://relator.pt/iniciativa/4']]);
  const two = digestLines({ days: [day(TUE, [sign('4', ['1517'])]), day(MON, [sign('8', ['1517'])])], follows: [{ kind: 'deputado', ref: '1517' }] });
  assert.deepEqual(two.map(l => [l.text, l.url]), [['assinou 2 iniciativas novas', 'https://relator.pt/deputado/1517']]);
  assert.deepEqual(digestLines({ days: [dayFile(TUE, [item('voto', '9')])], follows: [{ kind: 'deputado', ref: '1517' }] }), []);
});
