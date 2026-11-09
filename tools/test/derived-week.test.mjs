import test from 'node:test';
import assert from 'node:assert/strict';
import { derivedWeek } from '../lib/constants.mjs';

test('derived/ week: every day maps to its Monday (UTC), across month and year ends', () => {
  const at = iso => derivedWeek(new Date(iso));
  assert.equal(at('2026-11-09T00:00:00Z'), '2026-11-09'); // Monday, first second: a new week
  assert.equal(at('2026-11-10T05:00:00Z'), '2026-11-09'); // Tuesday
  assert.equal(at('2026-11-15T23:59:59Z'), '2026-11-09'); // Sunday, last second: still the same week
  assert.equal(at('2026-11-16T05:00:00Z'), '2026-11-16'); // next Monday
  assert.equal(at('2026-03-01T13:00:00Z'), '2026-02-23'); // Sunday: back across a month end
  assert.equal(at('2026-01-01T05:00:00Z'), '2025-12-29'); // Thursday: back across a year end
});
