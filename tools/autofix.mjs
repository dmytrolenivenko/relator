/**
 * autofix.mjs — relator.pt
 *
 * The autofix jobs' own steps (.github/workflows/deploy-prod.yml, jobs autofix-claude-*, autofix-rails-*, autofix-push), rules
 * A1–A6 in lib/autofix.mjs. They start when the daily job failed; it hands over its reports (.data-skipped.md, .data-changes.md)
 * as an artifact, in .autofix/in/. Claude's work leaves its machine only as a patch (a plain `git diff`), and every command below
 * that judges it runs on another machine, from a checkout Claude never touched: the checker cannot have been edited by the
 * thing it checks.
 *
 *   pick          which script to fix, or a bot fix to revert, or nothing (A1, A2, A6). Writes .autofix/prompt.md for Claude, and
 *                 action / script / base / revert / revert_master / issue to GITHUB_OUTPUT. Runs before Claude.
 *   settle        in the daily job: a fix under test whose script passed → "Autofix fixed"; on a run started by hand on release
 *                 (AUTOFIX_REARM=1), a stopped script that passed → "Autofix re-armed" (A6).
 *   rails <patch> on a clean checkout of `base`: the patch's files against A3, from the patch text, before anything is applied;
 *                 then applies it and runs the gate (A3–A5). Writes .autofix/gate.md; exit 0 only when all pass. No secret here.
 *   check-patch <patch>   the quick text look of rails alone (files named in the patch headers).
 *   check-staged  in the push job, after applying: git's own list of what is staged against HEAD, against A3 (paths and file
 *                 modes). Run from a pristine second checkout (AUTOFIX_WORKTREE = the one the patch was applied to).
 *   retry-prompt  .autofix/prompt.md + .autofix/gate.md → .autofix/prompt-2.md (the second and last round).
 *   subject       the commit subject from .autofix/summary.md (to stdout).
 *
 * Usage: node tools/autofix.mjs <command> [patch file]   (env AUTOFIX_SCRIPT, AUTOFIX_BASE)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, LIVE_DIR } from './lib/official.mjs';
import { STEPS } from './lib/steps.mjs';
import { healthProblems } from './lib/health.mjs';
import { errorTail } from './lib/shape.mjs';
import {
  eligibleScripts, failingScripts, blockingIssue, testingIssue, verifiedIssues, notRunIssues, fixCommits, fixedTitle, passedIssues, rearmedTitle, reportSection, pathViolations, patchChanges, rawChanges, addedLineViolations, testTitles, testChanges, commitSubject, buildPrompt, retryPrompt
} from './lib/autofix.mjs';

const DIR = path.join(ROOT, '.autofix');
const IN = path.join(DIR, 'in');
const read = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const out = (k, v) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); console.log(`${k}=${v}`); };
// AUTOFIX_WORKTREE: the checkout git looks at, when it is not the one this script was loaded from. The push job loads this script
// from a pristine second checkout (nothing of Claude's can be in it) and points it at the checkout the patch was applied to.
const WORKTREE = process.env.AUTOFIX_WORKTREE ? path.resolve(process.env.AUTOFIX_WORKTREE) : ROOT;
const git = (...args) => {
  const r = spawnSync('git', args, { cwd: WORKTREE, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`);
  return r.stdout;
};
/** Environment without any secret: the gate runs code Claude wrote. */
const noSecrets = () => {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/KEY|TOKEN|SECRET|PASSWORD|HC_PING/i.test(k)) delete env[k];
  return env;
};

// AUTOFIX_GH_SCRIPT: a node script standing in for `gh`, for the local simulation of the workflow (a Windows machine cannot run a
// script as `gh`). The workflow never sets it: there, the real gh is on the PATH.
const gh = args => (process.env.AUTOFIX_GH_SCRIPT
  ? spawnSync(process.execPath, [process.env.AUTOFIX_GH_SCRIPT, ...args], { encoding: 'utf8' })
  : spawnSync('gh', args, { encoding: 'utf8' }));

/**
 * Every "Autofix …" issue, open or closed ({ number, title, state, body }), or null when GitHub cannot be asked (no gh, no token,
 * no network). A plain list, not a search: GitHub's search index lags by minutes, and the bot's own re-run starts seconds after
 * the "Autofix testing" issue is opened. A search that missed it would let the bot try a second time.
 */
function autofixIssues() {
  const r = gh(['issue', 'list', '--state', 'all', '--limit', '1000', '--json', 'number,title,state,body']);
  if (r.status !== 0) return null;
  try { return JSON.parse(r.stdout || '[]').filter(i => /^Autofix /.test(i.title)); } catch { return null; }
}

/**
 * In the daily job, after its data step (rule A6). Every script not named in .data-skipped.md passed today, so:
 *   - its "Autofix testing" issue (any run): the fix worked → "Autofix fixed", closed (left open if the fix is not on master);
 *   - its stop-sign issue, only on a run started by hand on release (AUTOFIX_REARM=1, set by the workflow) → "Autofix re-armed".
 * No report (the run stopped before writing it) settles nothing.
 */
function settle() {
  const file = path.join(ROOT, '.data-skipped.md');
  if (!fs.existsSync(file)) { console.log('No .data-skipped.md: nothing is settled.'); return; }
  const issues = autofixIssues();
  if (!issues) { console.log('Could not read the issues: nothing is settled.'); return; }
  const failing = failingScripts(read(file));
  const day = new Date().toISOString().slice(0, 10);
  const retitle = (i, title, comment, close) => {
    const n = String(i.number);
    if (gh(['issue', 'edit', n, '--title', title]).status !== 0) { console.log(`Could not retitle #${n}: ${i.title}`); return; }
    if (close && i.state === 'OPEN') gh(['issue', 'close', n, '--comment', comment]); else gh(['issue', 'comment', n, '--body', comment]);
    console.log(`#${n}: ${i.title} → ${title}`);
  };
  for (const i of verifiedIssues(issues, failing)) {
    const onMaster = Boolean(fixCommits(i.body).master);
    retitle(i, fixedTitle(i.title), `The script passed with the fix on ${day}: it worked.${onMaster ? ' Closed automatically.' : ' Left open: the fix is NOT on master, apply it there by hand.'}`, onMaster);
  }
  for (const i of notRunIssues(issues, failing)) {
    gh(['issue', 'close', String(i.number), '--comment', `The script passed on ${day}. Closed automatically.`]);
    console.log(`#${i.number}: ${i.title} → closed (the script passed)`);
  }
  if (process.env.AUTOFIX_REARM !== '1') return;
  for (const i of passedIssues(issues, failing)) {
    retitle(i, rearmedTitle(i.title), `The script passed in the run started by hand on release on ${day}: the bot is armed again, and tries once if it fails. Closed automatically.`, true);
  }
}

/* ---------------------------------------------------------------- pick */
function pick() {
  fs.mkdirSync(DIR, { recursive: true });
  const candidates = eligibleScripts(read(path.join(IN, '.data-skipped.md')), STEPS);
  if (!candidates.length) { out('action', 'none'); console.log('Nothing the bot may fix (outage, a secret-holding step, derived.mjs, or no data step failed).'); return; }
  const issues = autofixIssues();
  if (!issues) { out('action', 'none'); console.log('Could not read the issues, so not trying: not trying is the safe answer.'); return; }
  // A6: a script failing while its fix is under test ("Autofix testing") → the fix failed: revert exactly the commits that issue names.
  for (const { script } of candidates) {
    const t = testingIssue(issues, script);
    if (!t) continue;
    const { release, master } = fixCommits(t.body);
    out('script', script); out('action', 'revert'); out('revert', release); out('revert_master', master); out('issue', String(t.number));
    console.log(`${script} fails with the bot fix under test (issue #${t.number}): revert ${release.slice(0, 7) || '(no commit named!)'}${master ? ` and ${master.slice(0, 7)} on master` : ''}.`);
    return;
  }
  // A6: one attempt. A script the bot stopped on before (an issue, open or closed) gets no new try, until a run started by hand on
  // release passes (settle re-arms it); closing the issue by hand does not. Another failing script is its own attempt.
  for (const { script, why } of candidates) {
    const stop = blockingIssue(issues, script);
    if (stop) { console.log(`${script}: the bot already tried and stopped (issue #${stop.number}, ${stop.state ?? 'open'}: ${stop.title}). No new try until you have fixed it and run the daily job by hand on release and it passed.`); continue; }
    out('script', script);
    fs.writeFileSync(path.join(DIR, 'prompt.md'), buildPrompt({ script, why, section: reportSection(read(path.join(IN, '.data-changes.md')), script) }));
    out('base', git('rev-parse', 'HEAD').trim());
    out('action', 'fix');
    console.log(`Fix ${script} (${why}).`);
    return;
  }
  out('action', 'none');
  console.log('Every failing script the bot may fix already had its one attempt.');
}

/* ---------------------------------------------------------------- gate */
/** What changed against `base`, from git itself: everything not ignored is staged first, so a new file counts. */
function changedPaths(base) {
  git('add', '-A');
  return rawChanges(git('diff', '--cached', '--raw', '--no-abbrev', '-M', base, '--'));
}

function titlesAt(rev) {
  const files = rev
    ? git('ls-tree', '--name-only', rev, 'tools/test/').split('\n').filter(f => f.endsWith('.test.mjs'))
    : fs.readdirSync(path.join(ROOT, 'tools', 'test')).filter(f => f.endsWith('.test.mjs')).map(f => `tools/test/${f}`);
  return new Map(files.map(f => [f, testTitles(rev ? git('show', `${rev}:${f}`) : read(path.join(ROOT, f)))]));
}

/** The blocks of node --test's output that belong to a failing test ("not ok …" and its error, expected and actual). */
function failedTests(tap) {
  const lines = tap.split('\n'), keep = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*not ok \d+/.test(lines[i])) continue;
    for (let j = i; j < Math.min(lines.length, i + 25) && (j === i || !/^\s*(# Subtest|ok \d+|not ok \d+)/.test(lines[j])); j++) keep.push(lines[j]);
  }
  return keep.join('\n');
}

function gate() {
  const script = process.env.AUTOFIX_SCRIPT, base = process.env.AUTOFIX_BASE;
  if (!script || !base) throw new Error('gate needs AUTOFIX_SCRIPT and AUTOFIX_BASE');
  const step = STEPS.find(s => s.script === script);
  const lines = [];
  const pass = (ok, what, detail = '') => { lines.push(`- ${ok ? '✔' : '✘'} ${what}${detail ? `\n${detail.split('\n').map(l => `    ${l}`).join('\n')}` : ''}`); return ok; };
  const finish = ok => {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(path.join(DIR, 'gate.md'), `${ok ? 'All rails passed.' : 'A rail failed: nothing is pushed.'}\n\n${lines.join('\n')}\n`);
    console.log(read(path.join(DIR, 'gate.md')));
    process.exit(ok ? 0 : 1);
  };

  // A3
  const changes = changedPaths(base);
  if (!pass(changes.length > 0, 'Claude changed something')) finish(false);
  const bad = pathViolations(changes, script);
  if (!pass(!bad.length, `only allowed files changed (${changes.map(c => c.path).join(', ')})`, bad.join('\n'))) finish(false);
  // A7
  const risky = addedLineViolations(git('diff', '--cached', '-U0', base, '--'));
  if (!pass(!risky.length, 'the added lines reach for no process, network, environment or dynamic code, and the fix is small', risky.join('\n'))) finish(false);
  // A4
  const { missing, added } = testChanges(titlesAt(base), titlesAt(null));
  if (!pass(!missing.length, 'every existing test is still there', missing.join('\n'))) finish(false);
  if (!pass(added > 0, `at least one new test (${added} new)`)) finish(false);
  // A5: npm test, without secrets
  const t = spawnSync('npm', ['test'], { cwd: ROOT, env: noSecrets(), encoding: 'utf8', shell: process.platform === 'win32', timeout: 10 * 60e3, maxBuffer: 64 * 1024 * 1024 });
  const summary = (t.stdout ?? '').split('\n').filter(l => /^# (tests|pass|fail)\b/.test(l)).join('\n');
  if (!pass(t.status === 0, 'npm test passes', t.status === 0 ? summary : errorTail(`${failedTests(t.stdout ?? '')}\n${t.stderr ?? ''}\n${summary}`))) finish(false);
  // A5: the script on today's file, into a copy of the published data
  const stage = path.join(DIR, 'out'), cache = path.join(DIR, 'cache');
  fs.rmSync(stage, { recursive: true, force: true });
  fs.rmSync(cache, { recursive: true, force: true });
  fs.cpSync(LIVE_DIR, stage, { recursive: true, filter: src => path.basename(src) !== 'raw' });
  const r = spawnSync(process.execPath, [...step.args, path.join(ROOT, 'tools', script)], {
    cwd: ROOT, env: { ...noSecrets(), VP_OUT_DIR: stage, VP_CACHE_DIR: cache }, encoding: 'utf8', timeout: 20 * 60e3, maxBuffer: 256 * 1024 * 1024
  });
  if (!pass(r.status === 0, `${script} runs on today's official file (exit ${r.status ?? r.signal})`, errorTail(r.status === 0 ? (r.stdout ?? '').split('\n').slice(-3).join('\n') : `${r.stdout ?? ''}\n${r.stderr ?? ''}`))) finish(false);
  // A5: its numbers against the published copy
  const json = (dir, rel) => { try { return rel.endsWith('.json') && fs.existsSync(path.join(dir, rel)) ? JSON.parse(read(path.join(dir, rel))) : null; } catch { return null; } };
  const fell = step.outputs.flatMap(rel => healthProblems(rel, json(LIVE_DIR, rel), json(stage, rel)));
  finish(pass(!fell.length, 'its numbers are close to the published ones', fell.join('\n')));
}

/* ---------------------------------------------------------------- rails, check-patch */
/** A3 from the patch text alone, before a byte of it is applied. */
function checkPatch(file) {
  const changes = patchChanges(read(file));
  const bad = pathViolations(changes, process.env.AUTOFIX_SCRIPT);
  if (!changes.length) bad.push('the patch changes nothing');
  console.log(changes.map(c => `${c.status} ${c.path}`).join('\n'));
  if (bad.length) console.error(bad.join('\n'));
  return { ok: !bad.length, bad, changes };
}

/** In the push job, after `git apply --index`: git's own list of what is staged against HEAD, against A3 (paths and file modes). */
function checkStaged() {
  const changes = rawChanges(git('diff', '--cached', '--raw', '--no-abbrev', '-M', 'HEAD', '--'));
  const bad = pathViolations(changes, process.env.AUTOFIX_SCRIPT);
  if (!changes.length) bad.push('nothing is staged');
  bad.push(...addedLineViolations(git('diff', '--cached', '-U0', 'HEAD', '--')));
  console.log(changes.map(c => `${c.status} ${c.mode} ${c.path}`).join('\n'));
  if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
}

function rails() {
  const file = process.argv[3];
  const { ok, bad, changes } = checkPatch(file);
  if (!ok) {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(path.join(DIR, 'gate.md'), `A rail failed: nothing is pushed.\n\n- ✘ only allowed files changed (${changes.map(c => c.path).join(', ')})\n${bad.map(b => `    ${b}`).join('\n')}\n`);
    console.log(read(path.join(DIR, 'gate.md')));
    process.exit(1);
  }
  git('apply', '--index', path.resolve(file));
  gate();
}

/* ---------------------------------------------------------------- the rest */
const cmd = process.argv[2];
if (cmd === 'pick') pick();
else if (cmd === 'rails') rails();
else if (cmd === 'check-patch') { if (!checkPatch(process.argv[3]).ok) process.exit(1); }
else if (cmd === 'check-staged') checkStaged();
else if (cmd === 'settle') settle();
else if (cmd === 'retry-prompt') fs.writeFileSync(path.join(DIR, 'prompt-2.md'), retryPrompt(read(path.join(DIR, 'prompt.md')), read(path.join(DIR, 'gate.md'))));
else if (cmd === 'subject') process.stdout.write(commitSubject(process.env.AUTOFIX_SCRIPT, read(path.join(DIR, 'summary.md'))));
else { console.error('Usage: node tools/autofix.mjs pick | settle | rails <patch> | check-patch <patch> | check-staged | retry-prompt | subject'); process.exit(2); }
