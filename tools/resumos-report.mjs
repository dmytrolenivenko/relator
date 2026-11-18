/**
 * resumos-report.mjs — relator.pt
 *
 * Reads, never writes. Prints in plain words what the register of law texts (resumos.mjs, inside "4/10 · Download official data")
 * did in this run, so the job's step list shows it as its own line. No AI call since 2026-11-18: new texts are registered for Gemini (step 8b). Always exits 0: it reports, it never holds the deploy back.
 *
 * Usage: node tools/resumos-report.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const file = path.join('web', 'public', 'data', 'resumos.json');
const lines = [];
const say = s => lines.push(s);

try {
  const f = JSON.parse(fs.readFileSync(file, 'utf8'));
  const items = Object.values(f.items ?? {});
  const shown = items.filter(x => x.sentences).length;
  const today = new Date().toISOString().slice(0, 10);
  const day = String(f.generatedAt ?? '').slice(0, 10);
  const ranToday = day === today;

  say(ranToday
    ? `File written TODAY (${f.generatedAt}): the step ran and published.`
    : `File last written ${f.generatedAt ?? 'never'} — NOT today. The step did not publish in this run (it failed or was skipped: the published copy was kept).`);
  const today_ = items.filter(x => !x.sentences && !x.tooLong && !x.failed && String(x.checkedAt ?? '').startsWith(today)).length;
  say(`Texts registered: ${items.length} (old summaries kept: ${shown}; new texts registered today: ${today_})`);
  say(`Waiting for a later run (cap, deadline, download failed): ${(f.waiting ?? []).length}`);
  say(`Initiatives with no text yet: ${(f.noText ?? []).length}`);
  if (!ranToday) process.exitCode = 0;
} catch (e) {
  say(`Could not read ${file}: ${e.message}`);
}

// Why the step was kept, if it was: run.mjs lists every failed or skipped step here.
try {
  const skipped = fs.readFileSync('.data-skipped.md', 'utf8').split('\n').filter(l => /resumos/i.test(l));
  say(skipped.length ? `Reported by run.mjs:\n  ${skipped.join('\n  ')}` : 'run.mjs: resumos.mjs was not reported as failed or skipped.');
} catch { say('run.mjs: no .data-skipped.md (nothing failed or skipped).'); }

say('The line with today\'s counts and cost ("resumos: N publicados …") is in the 4/10 log, in the last block of the 4/10 log, "resumos.mjs".');

console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Summaries with Haiku\n\n${lines.map(l => `- ${l.replace(/\n/g, ' ')}`).join('\n')}\n`);
}
