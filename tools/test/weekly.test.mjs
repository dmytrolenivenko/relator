import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { weeklyDue, weeklyMark } from '../lib/weekly.mjs';

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-'));
const at = iso => new Date(iso);

test('weekly sources: due until fetched, then not due for the rest of that week, due again on the next Monday', () => {
  const d = dir();
  assert.equal(weeklyDue('tc-registo', at('2026-11-16T05:00:00Z'), d, false), true); // never fetched
  weeklyMark('tc-registo', at('2026-11-16T05:00:00Z'), d);
  assert.equal(weeklyDue('tc-registo', at('2026-11-16T18:00:00Z'), d, false), false); // same day
  assert.equal(weeklyDue('tc-registo', at('2026-11-22T23:59:59Z'), d, false), false); // Sunday: same week
  assert.equal(weeklyDue('tc-registo', at('2026-11-23T05:00:00Z'), d, false), true);  // next Monday: due
});

test('weekly sources: a missed Monday stays due every day until a fetch succeeds (the job stays red)', () => {
  const d = dir();
  weeklyMark('glossary', at('2026-11-09T05:00:00Z'), d); // last week's fetch
  for (const day of ['16', '17', '18', '19']) assert.equal(weeklyDue('glossary', at(`2026-11-${day}T05:00:00Z`), d, false), true);
});

test('weekly sources: marks are per source; VP_WEEKLY_REFRESH asks everything', () => {
  const d = dir();
  weeklyMark('glossary', at('2026-11-16T05:00:00Z'), d);
  assert.equal(weeklyDue('primeira-vez', at('2026-11-17T05:00:00Z'), d, false), true);
  assert.equal(weeklyDue('glossary', at('2026-11-17T05:00:00Z'), d, true), true);
});

test('weekly sources: under run.mjs a mark is held, and only promoted marks count (a step that failed leaves the source due)', async () => {
  const live = dir(), held = dir(), failed = dir();
  const { promoteMarks } = await import('../lib/weekly.mjs');
  weeklyMark('tc-registo', at('2026-11-16T05:00:00Z'), held);   // parties.mjs passed
  weeklyMark('glossary', at('2026-11-16T05:00:00Z'), failed);   // glossary.mjs downloaded, then failed: never promoted
  assert.deepEqual(promoteMarks([held], live), ['tc-registo']);
  assert.equal(weeklyDue('tc-registo', at('2026-11-17T05:00:00Z'), live, false), false);
  assert.equal(weeklyDue('glossary', at('2026-11-17T05:00:00Z'), live, false), true);
  assert.deepEqual(promoteMarks([path.join(live, 'missing')], live), []);
});
