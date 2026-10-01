/**
 * run.mjs — votapatriota.pt
 *
 * Runs every data script into a staging folder, and replaces web/public/data only when all of
 * them passed. All or nothing: the site shows one complete run, or the previous one.
 * Never a half-written folder, never files from two different downloads mixed together.
 *
 *   1. empties .data-next/ and runs each script with VP_OUT_DIR pointing at it;
 *      later scripts read the earlier ones' output from there, never from an older run;
 *   2. any script fails → stops, web/public/data is untouched, .data-next/ is kept to inspect;
 *   3. all passed → moves raw/ across (fingerprint-named copies, kept from every run),
 *      then swaps the folders. Files of the old run that the new one no longer writes
 *      (a former deputy, a deregistered party's logo) go with the old folder.
 *
 * archive.mjs is not part of this: it runs after, on the published folder (`npm run data`).
 * Usage: node tools/run.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, LIVE_DIR } from './lib/official.mjs';

const STAGING = path.join(ROOT, '.data-next');
const PREVIOUS = path.join(ROOT, '.data-prev');
const BIG = ['--max-old-space-size=4096']; // the Iniciativas and Atividade files are ~100 MB of JSON

// Order matters: deputies-activity.mjs reads deputies.json (parties.mjs) and votes.json (votes.mjs).
const STEPS = [
  { script: 'parties.mjs', args: [] },
  { script: 'votes.mjs', args: BIG },
  { script: 'glossary.mjs', args: [] },
  { script: 'deputies-activity.mjs', args: BIG }
];

/* ------------------------------------------------------------------ *
 * 1–2. Build the whole run in staging
 * ------------------------------------------------------------------ */
fs.rmSync(STAGING, { recursive: true, force: true });
fs.mkdirSync(STAGING, { recursive: true });

for (const step of STEPS) {
  console.log(`\n── ${step.script}`);
  const res = spawnSync(process.execPath, [...step.args, path.join(ROOT, 'tools', step.script)], {
    stdio: 'inherit', env: { ...process.env, VP_OUT_DIR: STAGING }
  });
  if (res.status !== 0) {
    console.error(`\n${step.script} failed (exit ${res.status ?? res.signal}). web/public/data not changed; this run's partial output is in .data-next/.`);
    process.exit(1);
  }
}

/* ------------------------------------------------------------------ *
 * 3. Swap — each step undone if the next one fails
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

console.log('\nweb/public/data replaced: every script passed.');
