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
 *   2. any script fails → stops, web/public/data is untouched, .data-next/ is kept to inspect.
 *      Except an optional step (budget, contracts: sources outside Parliament): its published outputs are
 *      kept as they were and the run goes on; listed in .data-skipped.md, so the job still turns red.
 *      Same for a required step that failed (`keeps`), when there is a published copy to keep. Either kind is run
 *      again after the last step ("Second try"), with every step that read its outputs;
 *      A file that reads fine but changed much more than usual does not fail: the scripts publish it
 *      with flags, gathered here into flags.json (the site's notice) and .data-flags.md (the job's issue);
 *   3. all passed → keeps a new copy of an official file only when the data we publish changed.
 *      A file whose fingerprint changed (the glossary page changes ids and a timestamp on every
 *      request) but whose JSON output is the same as the live one keeps the previous copy as
 *      its receipt: nothing new to archive, and the archive (locked forever) stays small;
 *   4. moves raw/ across, then swaps the folders. Files of the old run that the new one no longer
 *      writes (a former deputy, a deregistered party's logo) go with the old folder;
 *   5. deletes the raw copies no receipt points to any more;
 *   6. says whether the data changed (only check times moved = no); the daily job commits only then.
 *
 * archive.mjs is not part of this: it runs after, on the published folder (`npm run data`).
 * Usage: node tools/run.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, LIVE_DIR, RAW_DIR, UNREACHABLE, localCopy, citedSources as cited, assertReceipts } from './lib/official.mjs';
import { flagLine } from './lib/flags.mjs';

const RUN_START = Date.now();
const STAGING = path.join(ROOT, '.data-next');
const PREVIOUS = path.join(ROOT, '.data-prev');
const CACHE = path.join(ROOT, '.data-cache');
const FLAGS_REPORT = '.data-flags.md'; // read by .github/workflows/deploy-prod.yml ("Report flagged data"); not published
const BIG = ['--max-old-space-size=4096']; // the Iniciativas and Atividade files are ~100 MB of JSON

// Order matters: budget.mjs reads parties.json and votes.json (its Iniciativas copy);
// deputies-activity.mjs reads deputies.json (parties.mjs) and votes.json (votes.mjs);
// summary.mjs reads parties.json, votes.json and activity.json (no download).
// `optional`: what the step writes (files or folders under the data folder). Its sources (dados.gov.pt, Eurostat)
// are not Parliament's: if it fails, the published copy of those outputs is kept and the rest of the run goes on.
// No later step reads them, so keeping yesterday's copy changes nothing else.
// `what` is only for the log: it says, in the job output, what the step is doing and where its data comes from.
// `keeps`: what a required step writes. A site that cannot be reached is mostly absorbed inside the scripts (each source
// falls back to its last copy, lib/official.mjs fetchOrKept). If the step still fails — an outage with no copy, a file
// that changed shape, a check of ours that refuses its inputs — the published copy of those outputs is used and the run
// goes on, the same way as an optional step: listed in .data-skipped.md, the job turns red after the deploy, and the
// step is tried again after the last one. Their receipts point at raw/ copies already in place. What still stops the
// run: no published copy to fall back on (a first run), and the checks after the steps (one legislature, receipts).
// `reads`: the files of earlier steps a step builds on. A step that failed is tried once more after the last one (see
// "Second try"); when that works, every step that read its outputs is run again, so the run is still one download.
const STEPS = [
  { script: 'parties.mjs', args: [], keeps: ['parties.json', 'deputies.json', 'logos'], what: 'parties, deputies and seats (parlamento.pt: Informação Base + Composição de Órgãos)' },
  { script: 'votes.mjs', args: BIG, keeps: ['votes.json', 'activity.json', 'percurso.json'], what: 'initiatives and their votes (parlamento.pt: Iniciativas)' },
  { script: 'budget.mjs', args: BIG, optional: ['budget.json'], reads: ['parties.json', 'votes.json'], what: 'State Budget figures (Parliament votes + Eurostat/dados.gov.pt)' },
  // Budget amendments by party (D1.1): reads parties.json. Parliament's file, but a step of its own: a state it does not know
  // stops it, and the published copy is kept rather than the whole run.
  { script: 'amendments.mjs', args: [], optional: ['orcamento-alteracoes.json'], reads: ['parties.json'], what: 'budget amendments by party (parlamento.pt)' },
  { script: 'contracts.mjs', args: BIG, optional: ['contratos'], what: 'public contracts (Portal BASE zips, monthly refresh)' },
  // The pages and figures built from the same zips (same VP_CACHE_DIR, same bytes). Writes web/public/derived (outside this folder swap);
  // only the receipts of its zips come here, so their raw copies are kept and archived.
  { script: 'derived.mjs', args: BIG, optional: ['derived-sources.json'], what: 'company pages, Agenda, Barómetro (built from the contracts zips)' },
  // Open tenders (D8, Oportunidades): daily, since deadlines are days away. IMPIC's notice files, not Parliament's: optional.
  { script: 'concursos.mjs', args: BIG, optional: ['concursos.json'], what: 'open tenders (IMPIC notices)' },
  { script: 'summary.mjs', args: [], keeps: ['summary.json'], reads: ['parties.json', 'votes.json', 'activity.json'], what: 'site summary (no download: reads the files above)' },
  { script: 'glossary.mjs', args: [], keeps: ['glossary.json'], what: 'glossary (parlamento.pt glossary page)' },
  { script: 'deputies-activity.mjs', args: BIG, keeps: ['deputados'], reads: ['deputies.json', 'votes.json', 'activity.json'], what: 'each deputy\'s activity (parlamento.pt: Atividade)' },
  // Influência (hearings, audiences, opinions, consultations; the EU register). New screens that nothing else reads:
  // a file they cannot read keeps their published copy rather than stopping the whole run.
  { script: 'influence.mjs', args: BIG, optional: ['influencia.json'], reads: ['parties.json'], what: 'Influência: hearings, audiences, opinions, consultations' },
  { script: 'eu-register.mjs', args: BIG, optional: ['registo-ue.json'], what: 'EU transparency register' },
  // Plain-language summaries of law texts (E3), made by AI and checked in code. Last: nothing reads them, and a first fill
  // waits for a Message Batch. The only step that gets the API key (`keys`); every other step runs without it.
  { script: 'resumos.mjs', args: BIG, optional: ['resumos.json'], keys: ['ANTHROPIC_RELATOR_API_KEY'], what: 'AI summaries of law texts (Anthropic API over the official PDFs)' }
];
// Secrets only some steps need: removed from every other step's environment.
const STEP_SECRETS = new Set(STEPS.flatMap(s => s.keys ?? []));
const fmtSecs = ms => `${Math.round(ms / 1000)}s`;
// An optional step that exits with this code has nothing new to build (contracts.mjs between monthly refreshes):
// its published outputs are kept, without a warning.
const KEEP_PUBLISHED = 3;
const SKIPPED_REPORT = '.data-skipped.md'; // read by .github/workflows/deploy-prod.yml ("Report kept data"); not published

/** Replaces a failed or skipped optional step's outputs in staging with the published ones (nothing, if none were). */
function keepPublished(outputs) {
  for (const rel of outputs) {
    fs.rmSync(path.join(STAGING, rel), { recursive: true, force: true });
    if (fs.existsSync(path.join(LIVE_DIR, rel))) fs.cpSync(path.join(LIVE_DIR, rel), path.join(STAGING, rel), { recursive: true });
  }
}

/* ------------------------------------------------------------------ *
 * 1–2. Build the whole run in staging
 * ------------------------------------------------------------------ */
fs.rmSync(STAGING, { recursive: true, force: true });
fs.mkdirSync(STAGING, { recursive: true });
fs.rmSync(CACHE, { recursive: true, force: true });

const timings = []; // for the table printed at the end (and on the failure path)
const printTimings = () => console.log(`\nSteps of this run:\n${timings.map(t => `  ${t.result.padEnd(24)} ${t.script.padEnd(24)} ${t.took}`).join('\n')}`);
const outputsOf = step => step.optional ?? step.keeps ?? [];

/**
 * Runs one script into staging. Returns 'ok' (fresh outputs), 'nothing-new' (published outputs kept, no warning),
 * or { kept } (it failed, its published outputs are in staging; `kept` is the line for the job report).
 * A required step with no published copy to keep (a first run) stops the run here.
 * `soft` (a re-run of a step that already built once this run): any failure returns { kept } and touches nothing;
 * the caller puts the first build back.
 */
function runStep(step, i, pass = '', { soft = false } = {}) {
  const tag = `[${i + 1}/${STEPS.length}${pass}] ${step.script}`;
  // ::group:: makes each script a collapsible block in the GitHub log, with the title always visible.
  console.log(`\n::group::── ${tag} — ${step.what}${step.optional ? ' (optional: a failure keeps the published copy)' : ' (required: a failure keeps the published copy and is tried again)'}`);
  const t0 = Date.now();
  const env = { ...process.env, VP_OUT_DIR: STAGING, VP_CACHE_DIR: CACHE };
  for (const k of STEP_SECRETS) if (!step.keys?.includes(k)) delete env[k];
  const res = spawnSync(process.execPath, [...step.args, path.join(ROOT, 'tools', step.script)], { stdio: 'inherit', env });
  const took = fmtSecs(Date.now() - t0);
  const code = res.status ?? res.signal;
  const script = step.script + pass;
  // A failed script's own error is inside the group; leave the group open on failure so it is not hidden.
  if (res.status === 0) {
    console.log('::endgroup::');
    console.log(`✔ ${tag} done in ${took}`);
    timings.push({ script, result: 'ok', took });
    return 'ok';
  }
  if (step.optional && res.status === KEEP_PUBLISHED) {
    console.log('::endgroup::');
    keepPublished(step.optional);
    console.log(`↷ ${tag}: nothing new to build, keeps the published ${step.optional.join(', ')} (${took}).`);
    timings.push({ script, result: 'nothing new (kept)', took });
    return 'nothing-new';
  }
  if (soft) {
    console.log('::endgroup::');
    console.log(`::warning title=Re-run failed: ${tag}::${step.what} failed (exit ${code}) after ${took}. This run's first build of it is kept.`);
    timings.push({ script, result: 'FAILED (first build kept)', took });
    return { kept: `${step.script}: re-run failed (exit ${code}), keeps this run's first build` };
  }
  if (step.optional) {
    console.log('::endgroup::');
    keepPublished(step.optional);
    console.log(`::warning title=Optional step failed: ${tag}::${step.what} failed (exit ${code}) after ${took}. The published ${step.optional.join(', ')} is kept as it was; the rest of the run goes on, and the job turns red after the deploy.`);
    timings.push({ script, result: 'FAILED (kept published)', took });
    return { kept: `${step.script} (exit ${code})` };
  }
  if (step.keeps?.every(rel => fs.existsSync(path.join(LIVE_DIR, rel)))) {
    const why = res.status === UNREACHABLE ? 'site unreachable, no last copy' : `exit ${code}`;
    console.log('::endgroup::');
    keepPublished(step.keeps);
    console.log(`::warning title=Required step failed: ${tag}::${step.what} failed (${why}) after ${took}. The published ${step.keeps.join(', ')} is kept as it was; the rest of the run goes on, it is tried again after the last step, and the job turns red after the deploy.`);
    timings.push({ script, result: res.status === UNREACHABLE ? 'UNREACHABLE (kept)' : 'FAILED (kept published)', took });
    return { kept: `${step.script} (${why}; published data kept)` };
  }
  console.log('::endgroup::');
  fs.rmSync(CACHE, { recursive: true, force: true });
  timings.push({ script, result: 'FAILED (run stopped)', took });
  printTimings();
  console.log(`::error title=Data step failed: ${step.script}::${step.what} failed (exit ${code}) after ${took}. Scroll up to the "${tag}" block for the script's own error. web/public/data is unchanged; the site keeps yesterday's data.`);
  console.error(`\n${step.script} failed (exit ${code}). web/public/data not changed; this run's partial output is in .data-next/.`);
  process.exit(1);
}

const kept = new Map(); // script → why its published outputs are in this run (the job report)
let lastFailureAt = 0;
for (const [i, step] of STEPS.entries()) {
  const r = runStep(step, i);
  if (r.kept) { kept.set(step.script, r.kept); lastFailureAt = Date.now(); }
}

/* ------------------------------------------------------------------ *
 * 2a. Second try: what failed or read a last copy is run once more, after the last step
 * ------------------------------------------------------------------ */
// Sites refuse GitHub's runners for minutes, then answer again: the rest of the run is the wait, topped up to RETRY_GAP_MS
// (longer than DOWN_FOR_MS, so every site is asked again). Two kinds of step run again:
//   - failed: its published outputs are in staging; a pass replaces them;
//   - on a copy: it built fine, but a source came from its last copy (fetchOrKept's marks in VP_CACHE_DIR). The marks are
//     cleared first, so the first of them to run asks the site again and the others share what it got (one version per run).
// A step that now has fresh outputs makes every later step that read them run again (`reads`), on the same downloads.
// A re-run that fails puts that step's first build back.
const RETRY_GAP_MS = 5 * 60 * 1000;
const RETRY_STASH = path.join(ROOT, '.data-retry');
/** fetchOrKept's marks: { id, copyOf, at, scripts } for each source read from its last copy this run. */
const copyMarks = () => fs.existsSync(CACHE)
  ? fs.readdirSync(CACHE).filter(f => /^kept-.+\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8')))
  : [];
const onCopy = marks => {
  const by = new Map(); // script → source ids it read from their last copy
  for (const m of marks) for (const s of m.scripts) by.set(s, [...(by.get(s) ?? []), m.id]);
  return by;
};
const firstCopies = copyMarks();
const usedCopy = onCopy(firstCopies);
for (const m of firstCopies) lastFailureAt = Math.max(lastFailureAt, m.at);
if (kept.size || usedCopy.size) {
  const wait = lastFailureAt + RETRY_GAP_MS - Date.now();
  console.log(`\n── Second try of ${[...new Set([...kept.keys(), ...usedCopy.keys()])].join(', ')}${wait > 0 ? `, in ${fmtSecs(wait)}` : ''}`);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  for (const f of fs.readdirSync(CACHE).filter(f => /^(kept|down)-/.test(f))) fs.rmSync(path.join(CACHE, f));
  const fresh = new Set(); // outputs rebuilt from today's files by this pass
  const recovered = [];
  for (const [i, step] of STEPS.entries()) {
    const failed = kept.has(step.script);
    const rebuild = !failed && (usedCopy.has(step.script) || step.reads?.some(rel => fresh.has(rel)));
    if (!failed && !rebuild) continue;
    fs.rmSync(RETRY_STASH, { recursive: true, force: true });
    for (const rel of rebuild ? outputsOf(step) : []) {
      if (fs.existsSync(path.join(STAGING, rel))) fs.cpSync(path.join(STAGING, rel), path.join(RETRY_STASH, rel), { recursive: true });
    }
    const r = runStep(step, i, failed ? ' (retry)' : ' (re-run)', { soft: rebuild });
    const stillOnCopy = copyMarks().some(m => m.scripts.includes(step.script));
    if (r === 'ok' && !stillOnCopy) outputsOf(step).forEach(rel => fresh.add(rel));
    if (failed && !r.kept) { kept.delete(step.script); recovered.push(step.script); }
    else if (failed) kept.set(step.script, `${r.kept}, twice`);
    else if (r === 'ok') { if (usedCopy.has(step.script) && !stillOnCopy) recovered.push(step.script); }
    else {
      for (const rel of outputsOf(step)) {
        fs.rmSync(path.join(STAGING, rel), { recursive: true, force: true });
        if (fs.existsSync(path.join(RETRY_STASH, rel))) fs.cpSync(path.join(RETRY_STASH, rel), path.join(STAGING, rel), { recursive: true });
      }
      kept.set(step.script, usedCopy.has(step.script)
        ? `${step.script}: re-run failed; keeps this run's first build, made on the last copy of ${usedCopy.get(step.script).join(', ')}`
        : r.kept);
    }
  }
  fs.rmSync(RETRY_STASH, { recursive: true, force: true });
  // Still on a copy after the second try: published, and reported.
  for (const [script, ids] of onCopy(copyMarks())) {
    if (!kept.has(script)) kept.set(script, `${script}: ${ids.join(', ')} read from the last copy (site unreachable on both tries)`);
  }
  console.log(recovered.length ? `Second try recovered ${recovered.join(', ')}.` : 'Second try recovered nothing.');
}
const failedOptional = [...kept.values()];
printTimings();
fs.rmSync(CACHE, { recursive: true, force: true });
// derived.mjs builds without a stage that failed (the EU funds) rather than failing whole, and lists it in its index.json: only an
// index written by this run counts (a derived/ restored from the cache was built by a run that passed).
{
  const dir = process.env.VP_DERIVED_DIR ? path.resolve(process.env.VP_DERIVED_DIR) : path.join(ROOT, 'web', 'public', 'derived');
  const idx = path.join(dir, 'index.json');
  const built = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : null;
  if (built && Date.parse(built.builtAt) >= RUN_START && built.partial?.length) {
    for (const p of built.partial) { failedOptional.push(`derived.mjs: ${p}`); console.log(`::warning::derived.mjs built without a stage: ${p}`); }
  }
}
// Empty when every optional step ran: the job turns red after deploying when it is not.
fs.writeFileSync(path.join(ROOT, SKIPPED_REPORT), failedOptional.map(s => `- ${s}`).join('\n') + (failedOptional.length ? '\n' : ''));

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
    return e.name.endsWith('.json') && rel !== 'archive.json' && rel !== 'history.json' ? [rel] : [];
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
// VP_REBUILD_ARCHIVE=1 (the "rebuild_archive" run of deploy-prod.yml): the bucket was emptied, so archive.json no longer says what is
// stored. Without it a download whose content is unchanged would keep its old receipt "because the archive has it", and archive.mjs
// would then find neither the old copy nor a bucket holding it. With it, every source of the run keeps its fresh copy and is uploaded again.
const liveArchive = process.env.VP_REBUILD_ARCHIVE !== '1' && fs.existsSync(path.join(LIVE_DIR, 'archive.json')) ? readJson(path.join(LIVE_DIR, 'archive.json')) : null;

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
    !fs.existsSync(localCopy(old[0].copy)) && !liveArchive?.files?.[old[0].sha256] ? 'previous copy not in raw/ nor in the archive' :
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
