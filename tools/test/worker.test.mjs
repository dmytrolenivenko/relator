import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPath, handle, redact, REDACTED } from '../../worker/lib.mjs';
import worker from '../../worker/index.mjs';

const post = (path, body, headers = {}) => new Request(`https://relator.pt${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });
const env = () => { const points = []; return { points, EVENTS: { writeDataPoint: p => points.push(p) }, ASSETS: { fetch: () => new Response('asset') } }; };

test('events store the name, the path and the day, and nothing else', async () => {
  const e = env();
  const res = await worker.fetch(post('/api/event', { e: 'view', p: '/entidade/501234567?x=1#y', ip: '1.2.3.4', ua: 'x' }, { 'user-agent': 'Mozilla', referer: 'https://x.pt/a/b', 'cf-connecting-ip': '9.9.9.9' }), e);
  assert.equal(res.status, 204);
  assert.equal(e.points.length, 1);
  const [kind, name, path, q, day] = e.points[0].blobs;
  assert.deepEqual([kind, name, path, q], ['event', 'view', '/entidade/501234567', '']);
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
  const stored = JSON.stringify(e.points[0]);
  for (const leak of ['1.2.3.4', 'Mozilla', 'x.pt', '9.9.9.9']) assert.ok(!stored.includes(leak), leak); // no IP, user agent, referrer
});

test('a search is stored only as the NIF of the page found or "(sem resultado)", never the typed text', async () => {
  const e = env();
  await worker.fetch(post('/api/event', { e: 'search', p: '/procurar', q: '501234567' }), e);
  await worker.fetch(post('/api/event', { e: 'search', p: '/procurar', q: 'Maria Inventada Silva' }), e);
  await worker.fetch(post('/api/event', { e: 'search', p: '/procurar', q: '(sem resultado)' }), e);
  assert.deepEqual(e.points.map(p => p.blobs[3]), ['501234567', '(sem resultado)', '(sem resultado)']);
  assert.ok(!JSON.stringify(e.points).includes('Maria'));
});

test('feedback is redacted before storage: e-mail, phone, 9-digit number, id words, titles', async () => {
  const e = env();
  const text = 'Escrevam para ana.inventada@exemplo.pt ou 912 345 678 ou 912345678; NIF 123456789; cartão de cidadão; o Dr. Silva. Falta o preço por m2.';
  const res = await worker.fetch(post('/api/feedback', { p: '/entidade/501234567', t: text }), e);
  assert.equal(res.status, 204);
  const stored = e.points[0].blobs[3];
  for (const leak of ['ana.inventada', '912', '123456789', 'cartão de cidadão', 'Dr. Silva']) assert.ok(!stored.includes(leak), `${leak} in "${stored}"`);
  assert.ok(stored.includes(REDACTED) && stored.includes('Falta o preço por m2.'));
  assert.equal(redact('x'.repeat(900)).length, 500);
});

test('bad input is dropped silently: always 204, nothing stored, never an error', async () => {
  const e = env();
  for (const body of ['not json', '[]', '{"e":"hack"}', JSON.stringify({ e: 'view', p: 'javascript:alert(1)' }), 'x'.repeat(10_000)]) {
    const res = await worker.fetch(post('/api/event', body), e);
    assert.equal(res.status, 204);
  }
  assert.deepEqual(e.points.map(p => p.blobs[2]), ['/']); // the one valid event, its path replaced by "/"
  const broken = { EVENTS: { writeDataPoint() { throw new Error('quota'); } } };
  assert.equal((await worker.fetch(post('/api/event', { e: 'view', p: '/' }), broken)).status, 204);
  assert.equal((await worker.fetch(post('/api/event', { e: 'view', p: '/' }), {})).status, 204); // no binding at all
});

test('only POST on /api/*; any other path goes to the static assets', async () => {
  const e = env();
  assert.equal((await worker.fetch(new Request('https://relator.pt/api/event'), e)).status, 405);
  assert.equal((await worker.fetch(post('/api/other', {}), e)).status, 404);
  assert.equal(await (await worker.fetch(new Request('https://relator.pt/partidos'), e)).text(), 'asset');
  assert.equal(cleanPath('/a b'), '/');
});

test('game: a well-formed g is stored in the fourth blob', async () => {
  const e = env();
  await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g: 'start:percurso' }), e);
  assert.equal(e.points.length, 1);
  assert.equal(e.points[0].blobs[3], 'start:percurso');
});

test('game: the Diz e faz events are stored (start, finish, share, again)', async () => {
  const e = env();
  for (const g of ['start:diz', 'finish:diz', 'share:diz', 'again:diz']) await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu/diz-e-faz', g }), e);
  assert.deepEqual(e.points.map(x => x.blobs[3]), ['start:diz', 'finish:diz', 'share:diz', 'again:diz']);
});

test('game: a malformed g is dropped', async () => {
  const e = env();
  for (const g of ['start', 'start:PS', 'score:80', 'x'.repeat(40)]) await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g }), e);
  assert.equal(e.points.length, 0);
});

test('game: nothing but e, p, g reaches storage', async () => {
  const e = env();
  await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g: 'finish:funil', answer: 'F' }), e);
  assert.equal(e.points.length, 1);
  assert.ok(!e.points[0].blobs.includes('F'));
  assert.ok(!JSON.stringify(e.points[0]).includes('answer'));
});

test('game: «Posso votar?» (primeira) counts start, finish, share and again, and nothing else of its own', async () => {
  const e = env();
  for (const g of ['start:primeira', 'finish:primeira', 'share:primeira', 'again:primeira']) await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g }), e);
  assert.deepEqual(e.points.map(p => p.blobs[3]), ['start:primeira', 'finish:primeira', 'share:primeira', 'again:primeira']);
  // No score and no answer in the name: «Sabias 4 de 6» is never sent.
  for (const g of ['finish:primeira-4', 'score:primeira', 'step:primeira', 'finish:primeira:4', 'start:Primeira']) await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g }), e);
  assert.equal(e.points.length, 4);
});

test('game: «O teu percurso» counts its nine chapters by name, and nothing that could carry an answer', async () => {
  const e = env(), ok = ['temas', 'prometem', 'queres', 'cartas', 'linhas', 'dossie', 'final', 'boletim', 'dia'].map(c => 'step:p-' + c);
  for (const g of [...ok, 'start:percurso', 'finish:percurso-15', 'share:percurso', 'again:percurso']) await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g }), e);
  assert.equal(e.points.length, 13);
  for (const g of ['step:p-PS', 'step:p-boletim-PS', 'step:p-', 'step:p-x', 'finish:percurso-PS']) await worker.fetch(post('/api/event', { e: 'game', p: '/vota-tu', g }), e);
  assert.equal(e.points.length, 13);
});
