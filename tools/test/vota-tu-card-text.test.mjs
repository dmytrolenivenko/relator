import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * The short text of a Vota tu card (resumos.json `cardText`) and which laws the games show: every law that follows the pool rule. No person
 * reviews anything first (user decision, 14 Nov 2026). A law with no short text leads with its plain title or the first sentence of its summary.
 * The files under web/public/data are the real ones.
 */
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const DATA = path.resolve(import.meta.dirname, '../../web/public/data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const votes = read('votes.json'), parties = read('parties.json'), resumos = read('resumos.json');
const pool = D.buildVotaTuData(votes, parties, () => null).all;

test('the games show every law that follows the pool rule, and nothing else', () => {
  const rule = votes.votes.filter(D.isPoolLaw).map(v => String(v.iniId)).sort();
  assert.deepEqual([...new Set(pool.map(l => String(l.iniId)))].sort(), [...new Set(rule)].sort());
  assert.equal(D.REVIEWED_LAWS, undefined, 'no review list');
});

test('a card text is plain prose and says nothing about how it was made', () => {
  for (const [id, e] of Object.entries(resumos.items)) {
    if (e.cardText === undefined) continue;
    const t = e.cardText;
    assert.equal(typeof t, 'string');
    assert.ok(t.trim().length >= 20, `${id}: card text too short`);
    assert.equal(t, t.trim(), `${id}: card text has spaces around it`);
    assert.ok(!/[\r\n*_#`]/.test(t), `${id}: card text must be one plain paragraph`);
    assert.ok(!/\b(Sonnet|Haiku|Opus|Claude|Anthropic)\b/i.test(t), `${id}: card text mentions how it was made`);
    assert.ok(!/\b(o resumo|do resumo|resumo antigo)\b/i.test(t), `${id}: card text talks about the summary instead of the law`);
  }
});

test('nothing stored in resumos.json calls a summary «manual»', () => {
  const bad = [];
  for (const [id, e] of Object.entries(resumos.items)) {
    for (const k of ['modelLabel', 'promptVersion', 'instruction']) if (/manual/i.test(e[k] ?? '')) bad.push(`${id}.${k}`);
  }
  for (const k of Object.keys(resumos.prompts)) if (/manual/i.test(k)) bad.push('prompts.' + k);
  assert.deepEqual(bad, []);
  // Every prompt version an entry points at is published word for word: the Acompanhar page shows it.
  for (const [id, e] of Object.entries(resumos.items)) if (e.promptVersion) assert.ok(resumos.prompts[e.promptVersion], `${id}: prompt ${e.promptVersion} is not in prompts`);
});

test('the short texts are there: at least 500 laws carry a cardText (the field cannot vanish unnoticed again)', () => {
  const n = Object.values(resumos.items).filter(e => typeof e.cardText === 'string' && e.cardText.trim()).length;
  assert.ok(n >= 500, `only ${n} items carry a cardText (525 expected): a merge or a refresh dropped them`);
});
