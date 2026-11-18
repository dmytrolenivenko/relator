import test from 'node:test';
import assert from 'node:assert/strict';
import { healthProblems, HEALTH } from '../lib/health.mjs';

const tenders = (over = {}) => ({
  years: [2026],
  counts: { notices: 26000, procedures: 22000, changes: 3400, attached: 3200, noWindow: 5, ...over.counts },
  rows: over.rows ?? Array.from({ length: 100 }, (_, i) => ({ documents: 'https://x', division: '45', id: String(i) }))
});

test('3 Nov 2026: the dates read again but the changes no longer join their procedure → kept', () => {
  const problems = healthProblems('concursos.json', tenders(), tenders({ counts: { changes: 3554, attached: 11 } }));
  assert.deepEqual(problems, ['concursos.json: changes joined to their procedure (share) fell from 94.1% to 0.3%']);
});

test('ordinary days pass: more notices, fewer open tenders, a share a little lower', () => {
  const fewer = Array.from({ length: 20 }, () => ({ documents: 'https://x', division: null }));
  fewer.push(...Array.from({ length: 60 }, () => ({ documents: 'https://x', division: '45' })));
  assert.deepEqual(healthProblems('concursos.json', tenders(), tenders({ counts: { notices: 26500, attached: 3000 }, rows: fewer })), []);
});

test('a new set of years or a new legislature starts the counts again: not compared', () => {
  assert.deepEqual(healthProblems('concursos.json', { ...tenders(), years: [2025, 2026] }, tenders({ counts: { notices: 100 } })), []);
  assert.deepEqual(healthProblems('influencia.json', { legislature: 'XVI', initiatives: { 1: {}, 2: {} } }, { legislature: 'XVII', initiatives: {} }), []);
  assert.deepEqual(healthProblems('influencia.json', { legislature: 'XVII', initiatives: { 1: {}, 2: {} } }, { legislature: 'XVII', initiatives: {} }),
    ['influencia.json: initiatives fell from 2 to 0']);
});

test('a number the old file does not have is skipped; one the new file lost is a problem; other files are not measured', () => {
  const old = tenders();
  delete old.counts.noWindow;
  assert.deepEqual(healthProblems('concursos.json', old, tenders()), []);
  assert.deepEqual(healthProblems('registo-ue.json', { total: 18000, rows: [1] }, { rows: [1] }), ['registo-ue.json: entries in the register was 18,000, now missing']);
  assert.deepEqual(healthProblems('concursos.json', tenders(), { years: [2026], counts: {} }).at(-1), 'concursos.json: open tenders with a category (share) could not be measured (the new file has another shape)');
  assert.deepEqual(healthProblems('deputies.json', { deputies: [1, 2, 3] }, { deputies: [] }), [], 'deputies.json has its own flags');
  assert.ok(!('deputies.json' in HEALTH));
});

test('18 Nov 2026: votes.json is measured only for text links (votes gone or changed have their own flags)', () => {
  const vote = text => ({ links: { text } });
  const before = { legislature: 'XVII', votes: Array.from({ length: 1237 }, () => vote('http://x')) };
  const lost = { legislature: 'XVII', votes: [...Array.from({ length: 750 }, () => vote('http://x')), ...Array.from({ length: 487 }, () => vote(null))] };
  assert.deepEqual(healthProblems('votes.json', before, lost), ['votes.json: votes with a text link fell from 1,237 to 750']);
  assert.deepEqual(healthProblems('votes.json', before, { legislature: 'XVII', votes: before.votes.slice(0, 1000) }), []); // fewer votes is a vote flag, not this
});

test('17 Nov 2026: Parliament published a cut Iniciativas file and the summaries fell from 2,360 to 198 → kept', () => {
  const items = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i), {}]));
  assert.deepEqual(healthProblems('resumos.json', { legislature: 'XVII', items: items(2360) }, { legislature: 'XVII', items: items(198) }),
    ['resumos.json: initiatives with an entry fell from 2,360 to 198']);
  assert.deepEqual(healthProblems('resumos.json', { legislature: 'XVII', items: items(2360) }, { legislature: 'XVII', items: items(2361) }), []);
});

test('a download much smaller than the copy the published data cites is refused', async () => {
  const { shrankTooMuch } = await import('../lib/official.mjs');
  assert.equal(shrankTooMuch(105_548_768, 3_891_899), true);
  assert.equal(shrankTooMuch(105_548_768, 90_000_000), false);
  assert.equal(shrankTooMuch(undefined, 10), false);
  assert.equal(shrankTooMuch(0, 10), false);
});
