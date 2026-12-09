import test from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../job-report.mjs';

/* The daily job's plain-words report (tools/job-report.mjs): every kept step says what, what happened, why, what the site shows and what to do. */
const sample = { steps: [
  { script: 'resumos.mjs', kind: 'failed', line: 'resumos.mjs (exit 1)', reason: "Error: Iniciativas: Parliament's file left the text link (IniLinkTexto) empty for 522 initiatives that had one" },
  { script: 'influence.mjs', kind: 'failed', line: 'influence.mjs (exit 1)', reason: 'Error: ar-atividades: the new download is 1.4 MB, the copy of 2026-12-04 was 2.1 MB (32% smaller). Refused as a broken upload' },
  { script: 'budget.mjs', kind: 'not-run', line: 'budget.mjs (not run: votes.mjs kept yesterday\'s data)', upstream: 'votes.mjs' },
  { script: 'votes.mjs', kind: 'unreachable', line: 'votes.mjs (site unreachable, no last copy)', reason: 'Error: fetch failed ETIMEDOUT' }
] };

test('a green day says so and nothing else', () => {
  const t = render({ steps: [] });
  assert.match(t, /fresh data/);
  assert.ok(!/What to do/.test(t));
});

test('each kept step has the five answers, in plain words', () => {
  const t = render(sample);
  assert.equal((t.match(/\*\*Script:\*\*/g) ?? []).length, 4);
  for (const h of ['What happened', 'What the site shows meanwhile', 'What to do']) assert.equal(t.split('**' + h + ':**').length - 1, 4, h);
  assert.match(t, /yesterday's data/);
});

test('the two known failures are explained, the script\'s own message is still shown', () => {
  const t = render(sample);
  assert.match(t, /lost the links to the law texts/);
  assert.match(t, /refused as probably broken/);
  assert.match(t, /IniLinkTexto/);
  assert.match(t, /accept_data_drop|Waiting on:\*\* `votes.mjs`/);
});

test('an unreachable site says there is nothing to fix; no Haiku, no jargon title', () => {
  const t = render(sample);
  assert.match(t, /Nothing to fix/);
  assert.ok(!/Haiku/i.test(t));
});

test('what changed in the official files is folded away, not dumped', () => {
  const t = render(sample, 'ar-atividades changed');
  assert.match(t, /<details><summary>What changed in the official files/);
});
