/**
 * job-report.mjs — relator.pt
 *
 * Turns the notes of the daily data run into PLAIN WORDS on the run's summary page: for every step that kept yesterday's data, what it
 * is, what happened, why (the script's own message and what it means), what the site shows meanwhile, and what to do (often: nothing).
 * Reads, never writes data. Always exits 0: it explains, the red/green is decided elsewhere (deploy-prod.yml, «Fail if a data step kept…»).
 *
 * Input: reports/data-skipped.json (written by tools/run.mjs: one object per kept step) and reports/data-changes.md (what changed in the
 * official files, tools/change-report.mjs). Output: stdout and, in GitHub Actions, the job summary.
 *
 * Usage: node tools/job-report.mjs [reportsDir]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './lib/steps.mjs';

/** Known messages, in plain words. The script's exact message is always printed too. */
const MEANING = [
  [/refused as a broken upload|% smaller/i, 'The new download is much smaller than the last good copy, so it was refused as probably broken (a cut-off upload). Yesterday\'s copy stays published.'],
  [/left the text link .*empty|IniLinkTexto/i, 'Parliament\'s Iniciativas file lost the links to the law texts for initiatives that had one. The texts are still online, so the published register of texts is kept instead of being emptied.'],
  [/ENOTFOUND|ETIMEDOUT|ECONNRESET|ECONNREFUSED|fetch failed|HTTP (403|429|5\d\d)|refused/i, 'The official site did not answer this machine (it often refuses GitHub\'s servers for minutes at a time).'],
  [/JSON|Unexpected token|parse/i, 'A file came back in a shape the script could not read. The official site may have changed it.'],
];

const WHAT = Object.fromEntries(STEPS.map(s => [s.script, s]));
const stepOf = name => WHAT[name] ?? WHAT[`${name}.mjs`] ?? null;
const meaningOf = reason => (MEANING.find(([re]) => re.test(reason ?? '')) ?? [])[1] ?? null;

const KIND = {
  failed: {
    title: 'The script stopped with an error',
    next: 'Open the run → job «2 · Data» → step «official data» → the block named after this script: its own error is there. It is tried again tomorrow; nothing is lost meanwhile.'
  },
  unreachable: {
    title: 'The official site refused this run',
    next: 'Nothing to fix. The job already waited and asked a second time; it asks again tomorrow. If it stays red for days, look at the site by hand.'
  },
  'numbers-fell': {
    title: 'The new file had much less than yesterday',
    next: 'Check parlamento.pt by hand. If the official file really lost that data, run the job again with «accept_data_drop» ticked; otherwise wait: it is a download problem or a parser to fix.'
  },
  'not-run': {
    title: 'Not run, because an earlier step kept yesterday\'s data',
    next: 'Fix the step named below first; this one needs its fresh download and runs again by itself.'
  },
  'kept-source': {
    title: 'A source was read from its last copy',
    next: 'The official site refused this run. The data is the last good copy; it is asked again tomorrow.'
  },
  partial: {
    title: 'Built without one stage',
    next: 'The rest was published; open the «derived» block of the data step for the stage that failed.'
  }
};

/** The markdown of the report: `skipped` is the parsed data-skipped.json (or null), `changes` the text of data-changes.md. */
export function render(skipped, changes = '') {
  const steps = skipped?.steps ?? [];
  const out = [];
  if (!steps.length) {
    out.push('## What happened to the data today', '', 'Every data step ran and published fresh data. Nothing was kept from yesterday.');
    return out.join('\n') + '\n';
  }
  out.push('## What happened to the data today', '',
    `**${steps.length} thing${steps.length === 1 ? '' : 's'} did not update today.** The site was still deployed with today\'s code; for the items below it shows **yesterday\'s data** (the last good copy), so nothing is broken for readers. The run is red on purpose so you notice.`, '');
  steps.forEach((s, i) => {
    const k = KIND[s.kind] ?? KIND.failed, st = stepOf(s.script), what = st ? st.what : s.script;
    out.push(`### ${i + 1}. ${what}`, '');
    out.push(`- **Script:** \`${s.script}\``);
    out.push(`- **What happened:** ${k.title}.`);
    const plain = meaningOf(s.reason);
    if (plain) out.push(`- **Why, in plain words:** ${plain}`);
    if (s.reason) out.push(`- **The script's exact message:** \`${String(s.reason).replace(/`/g, "'").slice(0, 400)}\``);
    if (s.kind === 'not-run' && s.upstream) out.push(`- **Waiting on:** \`${s.upstream}\``);
    if (s.kind === 'kept-source' && s.days !== undefined) out.push(`- **How old the copy is:** ${s.days} day(s)`);
    out.push(`- **What the site shows meanwhile:** ${st ? `yesterday's copy of ${st.outputs.map(o => `\`${o}\``).join(', ')}` : 'yesterday\'s copy'}`);
    out.push(`- **What to do:** ${k.next}`, '');
  });
  if (changes.trim()) out.push('<details><summary>What changed in the official files (technical)</summary>', '', changes.trim(), '', '</details>', '');
  return out.join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dir = process.argv[2] ?? 'reports';
  const read = f => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
  let skipped = null;
  try { skipped = JSON.parse(read('data-skipped.json') || 'null'); } catch { /* unreadable: say nothing is known */ }
  // An older run wrote only the markdown list: still say something, in the same words.
  if (!skipped) { const md = read('data-skipped.md').split('\n').filter(Boolean).map(l => l.replace(/^- /, '')); if (md.length) skipped = { steps: md.map(line => ({ script: line.split(/[ (:]/)[0], kind: 'failed', reason: line })) }; }
  const text = render(skipped, read('data-changes.md'));
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
}
