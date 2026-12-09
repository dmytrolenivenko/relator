/**
 * run.mjs — relator.pt
 *
 * Runs every data script into a staging folder, and replaces web/public/data only when all of
 * them passed. All or nothing: the site shows one complete run, or the previous one.
 * Never a half-written folder, never files from two different downloads mixed together.
 *
 *   1. empties .data-next/ and runs each script with VP_OUT_DIR pointing at it;
 *      later scripts read the earlier ones' output from there, never from an older run.
 *      VP_CACHE_DIR makes every script reuse the bytes of a URL already downloaded this run,
 *      so a file used by two scripts is one version, cited by one receipt;
 *   2. a script fails → its published outputs are kept as they were and the run goes on; listed in .data-skipped.md,
 *      so the job turns red after the deploy. A step that opens the raw copies of one that did not pass (`needs` in
 *      lib/steps.mjs) is not run, and kept the same way. Only a required step with no published copy (a first run) stops the run.
 *      A script that passes but whose numbers fell (lib/health.mjs: records read, share joined) is kept the same way.
 *      Either way tools/change-report.mjs writes what changed in the official files it reads to .data-changes.md.
 *      A source whose site cannot be reached is read from its last copy inside the scripts (lib/official.mjs
 *      fetchOrKept), so most outages never fail a step; they are listed in the same report.
 *      A file that reads fine but changed much more than usual does not fail: the scripts publish it
 *      with flags, gathered here into flags.json (the site's notice) and .data-flags.md (the job's issue);
 *   3. all passed → keeps a new copy of an official file only when the data we publish changed.
 *      A file whose fingerprint changed (the glossary page changes ids and a timestamp on every
 *      request) but whose JSON output is the same as the live one keeps the previous copy as
 *      its receipt: the data does not "change" (no commit, no history day) just because the bytes did;
 *   4. moves raw/ across, then swaps the folders. Files of the old run that the new one no longer
 *      writes (a former deputy, a deregistered party's logo) go with the old folder;
 *   5. deletes the raw copies no receipt points to any more;
 *   6. says whether the data changed (only check times moved = no); the daily job commits only then.
 *
 * history.mjs is not part of this: the daily job runs it after, on the published folder.
 * Usage: node tools/run.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { WEEKLY_GRACE_MS, ROOT, LIVE_DIR, RAW_DIR, UNREACHABLE, ACCEPT_DATA_DROP, localCopy, citedSources as cited, assertReceipts } from './lib/official.mjs';
import { flagLine } from './lib/flags.mjs';
import { healthProblems } from './lib/health.mjs';
import { errorTail } from './lib/shape.mjs';
import { BIG, STEPS, blockedBy, notRunWhy } from './lib/steps.mjs';
import { promoteMarks } from './lib/weekly.mjs';

const RUN_START = Date.now();
const STAGING = path.join(ROOT, '.data-next');
const PREVIOUS = path.join(ROOT, '.data-prev');
const CACHE = path.join(ROOT, '.data-cache');
// "Fetched this week" marks of the weekly sources (lib/weekly.mjs), held per step until the step passed and the swap is done.
const WEEKLY_PENDING = path.join(ROOT, '.weekly-pending');
const weeklyHeld = []; // pending folders of the steps that passed
const FLAGS_REPORT = '.data-flags.md'; // read by .github/workflows/deploy-prod.yml ("Report flagged data"); not published
// BIG and STEPS (the data steps, in order, with their outputs) live in lib/steps.mjs.
// Secrets only some steps need: removed from every other step's environment.
const STEP_SECRETS = new Set(STEPS.flatMap(s => s.keys ?? []));
const fmtSecs = ms => `${Math.round(ms / 1000)}s`;
// A step that exits with this code has nothing new to build (derived.mjs between its weekly refreshes):
// its published outputs are kept, without a warning.
const KEEP_PUBLISHED = 3;
// A last copy younger than this was downloaded by the same daily job (its first pass), so it is today's data.
const FRESH_COPY_MS = 2 * 60 * 60 * 1000;
const SKIPPED_REPORT = '.data-skipped.md'; // read by .github/workflows/deploy-prod.yml ("Report kept data"); not published
const CHANGES_REPORT = '.data-changes.md'; // written by tools/change-report.mjs; shown by deploy-prod.yml; not published

/** Replaces a failed or skipped step's outputs in staging with the published ones (nothing, if none were). */
function keepPublished(outputs) {
  for (const rel of outputs) {
    fs.rmSync(path.join(STAGING, rel), { recursive: true, force: true });
    if (fs.existsSync(path.join(LIVE_DIR, rel))) fs.cpSync(path.join(LIVE_DIR, rel), path.join(STAGING, rel), { recursive: true });
  }
}

/** lib/health.mjs over a step's JSON outputs: the numbers that fell against the published copy. */
function fellNumbers(outputs) {
  const read = (dir, rel) => {
    const f = path.join(dir, rel);
    try { return rel.endsWith('.json') && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; } catch { return null; }
  };
  return outputs.flatMap(rel => healthProblems(rel, read(LIVE_DIR, rel), read(STAGING, rel)));
}

/**
 * What changed in the official files a step reads, and the step's own error (tools/change-report.mjs). `error` is what the script
 * wrote to stderr: only its cleaned last lines reach the report (lib/shape.mjs errorTail). Its own failure never touches the run.
 */
function changeReport(step, why, env, error = '') {
  const cleanEnv = { ...env, VP_STEP_ERROR: errorTail(error) };
  for (const k of STEP_SECRETS) delete cleanEnv[k];
  spawnSync(process.execPath, [...BIG, path.join(ROOT, 'tools', 'change-report.mjs'), step.script, why, ...step.outputs], { stdio: 'inherit', env: cleanEnv });
}

/**
 * Runs one step with its stderr in a file as well as in the log, so a failure's own message can go into the report. stdout stays
 * live in the log; stderr (the error, console.warn) shows when the step ends, at the end of its group.
 */
function runStep(step, env) {
  fs.mkdirSync(CACHE, { recursive: true });
  const errFile = path.join(CACHE, `stderr-${step.script}.txt`);
  const fd = fs.openSync(errFile, 'w');
  let res;
  try {
    res = spawnSync(process.execPath, [...step.args, path.join(ROOT, 'tools', step.script)], { stdio: ['inherit', 'inherit', fd], env });
  } finally {
    fs.closeSync(fd);
  }
  const stderr = fs.readFileSync(errFile, 'utf8');
  if (stderr) process.stderr.write(stderr);
  return { res, stderr };
}

/* ------------------------------------------------------------------ *
 * 1–2. Build the whole run in staging
 * ------------------------------------------------------------------ */
fs.rmSync(STAGING, { recursive: true, force: true });
fs.mkdirSync(STAGING, { recursive: true });
fs.rmSync(CACHE, { recursive: true, force: true });
fs.rmSync(WEEKLY_PENDING, { recursive: true, force: true });
fs.writeFileSync(path.join(ROOT, CHANGES_REPORT), '');

const timings = []; // for the table printed at the end (and on the failure path)
const printTimings = () => console.log(`\nSteps of this run:\n${timings.map(t => `  ${t.result.padEnd(24)} ${t.script.padEnd(24)} ${t.took}`).join('\n')}`);
const failedOptional = []; // lines for the job report (.data-skipped.md)
const skippedDetail = []; // the same, one object each, for tools/job-report.mjs (.data-skipped.json): what, why in the script's own words
/** The script's own message: its first «Error: …» line, else the last line that is not a stack frame. Never more than 400 characters. */
const reasonOf = stderr => { const ls = String(stderr ?? '').split('\n').map(l => l.trim()).filter(l => l && !/^at /.test(l)); return (ls.find(l => /^[A-Za-z]*Error\b/.test(l)) ?? ls[ls.length - 1] ?? '').slice(0, 400); };
/** One kept step: the line for the red check (.data-skipped.md, its wording is read by deploy-prod.yml) and the detail for the plain report. */
const skip = (script, kind, line, extra = {}) => { failedOptional.push(line); skippedDetail.push({ script, kind, line, ...extra }); };
const passed = new Set(); // scripts that built fresh outputs in this run (`needs` in lib/steps.mjs)
for (const [i, step] of STEPS.entries()) {
  const tag = `[${i + 1}/${STEPS.length}] ${step.script}`;
  // A step that opens the raw copies of an earlier one that did not pass would read yesterday's copy, which this machine may
  // not have: ENOENT, reported as a parse failure, which it is not. Not run:
  // its published outputs are kept. A required one with no published copy runs anyway and stops the run as before.
  const upstream = blockedBy(step, passed);
  if (upstream && (!step.required || step.outputs.every(rel => fs.existsSync(path.join(LIVE_DIR, rel))))) {
    keepPublished(step.outputs);
    skip(step.script, 'not-run', `${step.script} (${notRunWhy(upstream)})`, { upstream });
    console.log(`\n::warning title=Step not run: ${tag}::${upstream} kept yesterday's data and ${step.script} reads its raw copies: the published ${step.outputs.join(', ')} is kept. It runs again in the next run in which ${upstream} passes.`);
    timings.push({ script: step.script, result: 'NOT RUN (kept)', took: '0s' });
    continue;
  }
  // ::group:: makes each script a collapsible block in the GitHub log, with the title always visible.
  console.log(`\n::group::── ${tag} — ${step.what} (a failure keeps the published copy)`);
  const t0 = Date.now();
  const pending = path.join(WEEKLY_PENDING, step.script);
  const env = { ...process.env, VP_OUT_DIR: STAGING, VP_CACHE_DIR: CACHE, VP_WEEKLY_PENDING: pending };
  for (const k of STEP_SECRETS) if (!step.keys?.includes(k)) delete env[k];
  const { res, stderr } = runStep(step, env);
  const took = fmtSecs(Date.now() - t0);
  const code = res.status ?? res.signal;
  // A failed script's own error is inside the group; leave the group open on failure so it is not hidden.
  if (res.status === 0) {
    console.log('::endgroup::');
    const fell = fellNumbers(step.outputs);
    if (fell.length && ACCEPT_DATA_DROP) for (const f of fell) console.log(`::warning::VP_ACCEPT_DATA_DROP=1 accepted: ${f}`);
    else if (fell.length) {
      keepPublished(step.outputs);
      skip(step.script, 'numbers-fell', `${step.script} (numbers fell: ${fell.join('; ')})`, { reason: fell.join('; ') });
      console.log(`::warning title=Numbers fell: ${tag}::${fell.join('; ')}. A parser may have broken on a changed official file: the published ${step.outputs.join(', ')} is kept, and the job turns red after the deploy. If the change is real, run the job with accept_data_drop.`);
      changeReport(step, `numbers fell: ${fell.join('; ')}`, env);
      timings.push({ script: step.script, result: 'NUMBERS FELL (kept)', took });
      continue;
    }
    console.log(`✔ ${tag} done in ${took}`);
    passed.add(step.script);
    weeklyHeld.push(pending);
    timings.push({ script: step.script, result: 'ok', took });
    continue;
  }
  if (res.status === KEEP_PUBLISHED) {
    console.log('::endgroup::');
    keepPublished(step.outputs);
    console.log(`↷ ${tag}: nothing new to build, keeps the published ${step.outputs.join(', ')} (${took}).`);
    timings.push({ script: step.script, result: 'nothing new (kept)', took });
    continue;
  }
  if (!step.required || step.outputs.every(rel => fs.existsSync(path.join(LIVE_DIR, rel)))) {
    const why = res.status === UNREACHABLE ? 'site unreachable, no last copy' : `exit ${code}`;
    console.log('::endgroup::');
    keepPublished(step.outputs);
    skip(step.script, res.status === UNREACHABLE ? 'unreachable' : 'failed', `${step.script} (${why})`, { reason: reasonOf(stderr) });
    console.log(`::warning title=Step failed: ${tag}::${step.what} failed (${why}) after ${took}. The published ${step.outputs.join(', ')} is kept as it was; the rest of the run goes on, and the job turns red after the deploy.`);
    // An outage changed nothing in the files: no report.
    if (res.status !== UNREACHABLE) changeReport(step, `failed (${why})`, env, stderr);
    timings.push({ script: step.script, result: 'FAILED (kept published)', took });
    continue;
  }
  console.log('::endgroup::');
  fs.rmSync(CACHE, { recursive: true, force: true });
  timings.push({ script: step.script, result: 'FAILED (run stopped)', took });
  printTimings();
  console.log(`::error title=Data step failed: ${step.script}::${step.what} failed (exit ${code}) after ${took}, and there is no published copy to keep. Scroll up to the "${tag}" block for the script's own error. web/public/data is unchanged.`);
  console.error(`\n${step.script} failed (exit ${code}). web/public/data not changed; this run's partial output is in .data-next/.`);
  process.exit(1);
}
// Sources read from their last copy (lib/official.mjs fetchOrKept leaves a mark per source): the data is published, but it was NOT
// updated today, so the job turns red after the deploy, however recent the copy. Red = "something did not update": never a warning.
for (const f of fs.existsSync(CACHE) ? fs.readdirSync(CACHE).filter(f => /^kept-.+\.json$/.test(f)) : []) {
  const m = JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8'));
  const days = Math.floor((Date.now() - Date.parse(m.copyOf)) / 86_400_000);
  // A copy downloaded by this same job (the first pass, when the job asks again after a refusal: deploy-prod.yml step 4b) is today's
  // data, not stale: logged, never red.
  if (Date.now() - Date.parse(m.copyOf) < FRESH_COPY_MS) { console.log(`${m.id}: site refused, read from the copy this job downloaded at ${m.copyOf}.`); continue; }
  // A weekly source (the party register changes a few times a year): the site refusing for a while, with a copy under four weeks old,
  // leaves nothing stale. A warning, not red; past four weeks it turns the job red like any other source.
  if (m.weekly && Date.now() - Date.parse(m.copyOf) < WEEKLY_GRACE_MS) {
    console.log(`::warning title=Weekly source refused: ${m.id}::site refused; published from its copy of ${m.copyOf.slice(0, 10)} (${days} day(s) old, red after 28). Asked again tomorrow.`);
    continue;
  }
  skip(m.scripts[0] ?? m.id, 'kept-source', `${m.id}: site unreachable, read from its copy of ${m.copyOf.slice(0, 10)}, ${days} day(s) old (${m.scripts.join(', ')})`, { days, reason: `${m.id}: the site refused; read from its copy of ${m.copyOf.slice(0, 10)}` });
}
printTimings();
fs.rmSync(CACHE, { recursive: true, force: true });
// derived.mjs builds without a stage that failed (the EU funds) rather than failing whole, and lists it in its index.json: only an
// index written by this run counts (a derived/ restored from the cache was built by a run that passed).
{
  const dir = process.env.VP_DERIVED_DIR ? path.resolve(process.env.VP_DERIVED_DIR) : path.join(ROOT, 'web', 'public', 'derived');
  const idx = path.join(dir, 'index.json');
  const built = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : null;
  if (built && Date.parse(built.builtAt) >= RUN_START && built.partial?.length) {
    for (const p of built.partial) { skip('derived.mjs', 'partial', `derived.mjs: ${p}`, { reason: String(p) }); console.log(`::warning::derived.mjs built without a stage: ${p}`); }
  }
}
// Empty when every optional step ran: the job turns red after deploying when it is not.
fs.writeFileSync(path.join(ROOT, SKIPPED_REPORT), failedOptional.map(s => `- ${s}`).join('\n') + (failedOptional.length ? '\n' : ''));
fs.writeFileSync(path.join(ROOT, '.data-skipped.json'), JSON.stringify({ steps: skippedDetail }, null, 1)); // read by tools/job-report.mjs; not published

/* ------------------------------------------------------------------ *
 * 2b. Flags: values published as the files give them but changed much more than usual
 * ------------------------------------------------------------------ */
// Each script keeps its flags in its own output (parties.json, votes.json, deputados/<id>.json).
// Gathered here into flags.json (the site's notice) and FLAGS_REPORT (the daily job's GitHub issue).
const readStaged = rel => JSON.parse(fs.readFileSync(path.join(STAGING, rel), 'utf8'));
const flagItems = [
  ...(readStaged('parties.json').flags ?? []),
  ...(readStaged('votes.json').flags ?? []),
  ...(readStaged('deputies.json').flags ?? []),
  ...(readStaged('glossary.json').flags ?? []),
  ...(readStaged(path.join('deputados', 'shared.json')).flags ?? []),
  ...fs.readdirSync(path.join(STAGING, 'deputados')).filter(f => /^\d+\.json$/.test(f)).flatMap(f => {
    const page = readStaged(path.join('deputados', f));
    return (page.flags ?? []).map(x => ({ kind: 'deputy', id: page.id, name: page.name, ...x }));
  })
];
if (flagItems.length) {
  fs.writeFileSync(path.join(STAGING, 'flags.json'), JSON.stringify({ generatedAt: new Date().toISOString(), items: flagItems }, null, 2));
  console.warn(`\n${flagItems.length} value(s) published with a flag (the official files may be wrong):\n  ${flagItems.map(flagLine).join('\n  ')}`);
}
// Sorted, so the same flags give the same report and the job only updates its issue when the list changes.
fs.writeFileSync(path.join(ROOT, FLAGS_REPORT), flagItems.map(f => `- ${flagLine(f)}`).sort().join('\n') + (flagItems.length ? '\n' : ''));

/* ------------------------------------------------------------------ *
 * 3. Same data → keep the previous copy as the receipt
 * ------------------------------------------------------------------ */
/** Every data JSON under a folder, as paths relative to it ("votes.json", "deputados/1132.json"). */
function jsonFiles(dir, sub = '') {
  if (!fs.existsSync(path.join(dir, sub))) return [];
  return fs.readdirSync(path.join(dir, sub), { withFileTypes: true }).flatMap(e => {
    const rel = path.join(sub, e.name);
    if (e.isDirectory()) return e.name === 'raw' || e.name === 'logos' ? [] : jsonFiles(dir, rel);
    return e.name.endsWith('.json') && rel !== 'history.json' ? [rel] : [];
  });
}
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const baseId = key => key.split(':')[0];

/** What the reader sees: no run times, no receipts, no fingerprint in the source references. */
function normalise(v) {
  if (Array.isArray(v)) return v.map(normalise);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === 'generatedAt' || k === 'sources') continue;
      out[k] = k === 'source' && typeof x === 'string' ? baseId(x) : normalise(x);
    }
    return out;
  }
  return v;
}

const staged = new Map(jsonFiles(STAGING).map(rel => [rel, { text: fs.readFileSync(path.join(STAGING, rel), 'utf8') }]));
for (const f of staged.values()) f.data = JSON.parse(f.text);

// Every value backed by a receipt in its own file, and the whole run from one legislature.
// Stops before the swap: the site keeps the previous, consistent data.
for (const [rel, f] of staged) assertReceipts(rel, f.data);
const legislatures = new Map(); // legislature → files that carry it
for (const [rel, f] of staged) {
  for (const l of new Set([f.data.legislature, ...(f.data.sources ?? []).map(s => s.legislature)].filter(Boolean))) {
    legislatures.set(l, [...(legislatures.get(l) ?? []), rel]);
  }
}
if (legislatures.size > 1) {
  const list = [...legislatures].map(([l, files]) => `${l} (${files.slice(0, 3).join(', ')}${files.length > 3 ? ', …' : ''})`);
  throw new Error(`This run mixes legislatures: ${list.join(' vs ')}. The official pages may still be updating after an election. web/public/data not changed.`);
}
const unchanged = new Set();
const live = new Map();
for (const [rel, f] of staged) {
  const liveFile = path.join(LIVE_DIR, rel);
  if (!fs.existsSync(liveFile)) continue;
  const data = readJson(liveFile);
  live.set(rel, data);
  if (JSON.stringify(normalise(data)) === JSON.stringify(normalise(f.data))) unchanged.add(rel);
}
// A file the new run no longer writes is a change in what the site shows: its sources stay new.
const removed = jsonFiles(LIVE_DIR).filter(rel => !staged.has(rel));
const touchedByRemoval = new Set(removed.flatMap(rel => (readJson(path.join(LIVE_DIR, rel)).sources ?? []).map(s => baseId(s.id))));

// Staged receipt key → the files that carry or cite it.
const users = new Map();
for (const [rel, f] of staged) {
  for (const key of new Set([...(f.data.sources ?? []).map(s => s.id), ...cited(f.data)])) {
    if (!users.has(key)) users.set(key, []);
    users.get(key).push(rel);
  }
}

const reverts = new Map(); // new key → live receipt
let newCopies = 0;
for (const [key, files] of users) {
  const label = `${key.padEnd(30)} (${files.length} ${files.length === 1 ? 'ficheiro' : 'ficheiros'})`;
  const fresh = staged.get(files[0]).data.sources?.find(s => s.id === key);
  const old = files.map(rel => live.get(rel)?.sources?.find(s => baseId(s.id) === baseId(key)));
  if (fresh && old.some(o => o?.sha256 === fresh.sha256)) { console.log(`same      ${label}`); continue; }
  const why =
    touchedByRemoval.has(baseId(key)) ? 'a file citing it was removed' :
    !files.every(rel => unchanged.has(rel)) ? 'data changed' :
    !old.every(o => o && o.sha256 === old[0].sha256) ? 'the live files cite different versions' :
    null;
  if (why) { console.log(`new       ${label} — ${why}`); newCopies++; continue; }
  reverts.set(key, old[0]);
  console.log(`reverted  ${label} — content unchanged, keeps ${old[0].id}`);
}

for (const [rel, f] of staged) {
  if (!(f.data.sources ?? []).some(s => reverts.has(s.id)) && ![...cited(f.data)].some(k => reverts.has(k))) continue;
  const walk = v => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = k === 'source' && reverts.has(x) ? reverts.get(x).id : walk(x);
      return out;
    }
    return v;
  };
  const sources = (f.data.sources ?? []).map(s => {
    const old = reverts.get(s.id);
    if (!old) return s;
    // The copy we already have is the receipt; fetchedAt says when it was last checked against the source.
    return {
      ...s, id: old.id, fileName: old.fileName, copy: old.copy, bytes: old.bytes, sha256: old.sha256, url: old.url,
      copiedAt: old.copiedAt ?? old.fetchedAt, fetchedAt: s.fetchedAt
    };
  });
  const out = { ...walk(f.data), sources };
  assertReceipts(rel, out);
  const indented = /^\{\r?\n/.test(f.text);
  fs.writeFileSync(path.join(STAGING, rel), indented ? JSON.stringify(out, null, 2) : JSON.stringify(out));
}

/* ------------------------------------------------------------------ *
 * 4. Swap — each step undone if the next one fails
 * ------------------------------------------------------------------ */
// Windows may briefly lock a folder (an editor, the dev server, an antivirus scan): retry a few times.
async function move(from, to) {
  for (let attempt = 1; ; attempt++) {
    try { return fs.renameSync(from, to); } catch (err) {
      if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
}

const liveRaw = path.join(LIVE_DIR, 'raw');
const stagedRaw = path.join(STAGING, 'raw');
const hadLive = fs.existsSync(LIVE_DIR);
fs.rmSync(PREVIOUS, { recursive: true, force: true });

if (fs.existsSync(liveRaw)) await move(liveRaw, stagedRaw);
try {
  if (hadLive) await move(LIVE_DIR, PREVIOUS);
  try {
    await move(STAGING, LIVE_DIR);
  } catch (err) {
    if (hadLive) await move(PREVIOUS, LIVE_DIR);
    throw err;
  }
} catch (err) {
  if (fs.existsSync(stagedRaw)) await move(stagedRaw, liveRaw);
  console.error('\nCould not swap the data folder; web/public/data is as it was before this run.');
  throw err;
}
fs.rmSync(PREVIOUS, { recursive: true, force: true });
// The new data is live: the weekly sources downloaded by steps that passed count as fetched this week (lib/weekly.mjs).
{
  const marked = promoteMarks(weeklyHeld);
  if (marked.length) console.log(`Weekly sources fetched this week, not asked again until next Monday: ${marked.join(', ')}.`);
  fs.rmSync(WEEKLY_PENDING, { recursive: true, force: true });
}

/* ------------------------------------------------------------------ *
 * 5. Raw copies no receipt points to (a reverted download, an older version)
 * ------------------------------------------------------------------ */
const inUse = new Set(jsonFiles(LIVE_DIR).flatMap(rel => (readJson(path.join(LIVE_DIR, rel)).sources ?? []).map(s => localCopy(s.copy))));
const unused = fs.existsSync(RAW_DIR) ? fs.readdirSync(RAW_DIR).map(f => path.join(RAW_DIR, f)).filter(f => !inUse.has(f)) : [];
for (const f of unused) fs.rmSync(f);

console.log(`\nweb/public/data replaced: ${failedOptional.length ? `every required script passed (kept the published data of ${failedOptional.join(', ')})` : 'every script passed'}.${unused.length ? ` ${unused.length} unused raw ${unused.length === 1 ? 'copy' : 'copies'} deleted.` : ''}`);

/* ------------------------------------------------------------------ *
 * 6. Anything real to commit? Only times (generatedAt, fetchedAt) moved → no.
 * ------------------------------------------------------------------ */
const changed = newCopies > 0 || removed.length > 0 || [...staged.keys()].some(rel => !unchanged.has(rel));
console.log(changed ? 'Data changed: worth a commit.' : 'Same data as before (only the check times moved): nothing to commit.');
// The daily job (.github/workflows/deploy-prod.yml) commits only when this says so.
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
