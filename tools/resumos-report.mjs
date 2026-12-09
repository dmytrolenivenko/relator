/**
 * resumos-report.mjs — relator.pt
 *
 * Reads, never writes. Says in plain words what the register of law texts (resumos.mjs, inside the data step) did in this run, so the job
 * summary shows it as its own block. It has NO AI in it (since 2026-11-18): it downloads each new official text once and records it; the
 * Gemini explanation job (tools/explicacoes.mjs) then explains those texts. Always exits 0: it reports, it never holds the deploy back.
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
    ? `Updated today: the register of law texts was rebuilt in this run.`
    : `**Not updated today.** The register was last rebuilt on ${day || 'an unknown day'}; this run kept that copy (the step failed or was skipped: the reason is in «What happened to the data today»).`);
  const newToday = items.filter(x => !x.sentences && !x.tooLong && !x.failed && String(x.checkedAt ?? '').startsWith(today)).length;
  say(`Law texts on record: ${items.length}. New today: ${newToday}.`);
  say(`Old summaries kept as a fallback (written before 2026-11-18, no new ones are made): ${shown}.`);
  say(`Waiting for a later run (daily limit, time limit or a failed download): ${(f.waiting ?? []).length}.`);
  say(`Initiatives with no official text yet: ${(f.noText ?? []).length}.`);
} catch (e) {
  say(`Could not read the register (${file}): ${e.message}`);
}

console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Law texts register (no AI)\n\n${lines.map(l => `- ${l}`).join('\n')}\n`);
}
