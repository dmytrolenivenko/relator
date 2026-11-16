/**
 * weekly.mjs — relator.pt
 *
 * Sources that change a few times a year (the Tribunal Constitucional's party register, the CNE and Portal do Eleitor pages
 * of Primeira vez, the parlamento.pt glossary) are asked once a week, not every day, like derived/ (lib/constants.mjs
 * derivedWeek: the week is its Monday).
 *
 * The rule is the same as for the daily sources, with a week as the window:
 *   - a source not yet fetched this week is DUE: the run asks the site; a site that refuses leaves the job red (the last copy is read,
 *     and a read from a last copy is never "updated"), and the next day asks again, until it succeeds;
 *   - a source fetched this week is not asked again: the published data stays, and that is not a failure.
 * "Fetched this week" is one small file per source in `.weekly/` ({ week }), written only after a real download. Under tools/run.mjs a
 * script writes its marks to a holding folder (VP_WEEKLY_PENDING), and run.mjs moves them to `.weekly/` only for a step that passed,
 * and only once the new data folder is in place: a page that downloaded but did not parse (an empty 200), a step whose numbers fell,
 * or a run that stopped before the swap leaves no mark, so the source stays due and the job stays red until it really updates.
 * CI keeps `.weekly/` between runs in the Actions cache (deploy-prod.yml, steps 3b and 4d). VP_WEEKLY_REFRESH=1 asks every source now.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { derivedWeek } from './constants.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WEEKLY_DIR = process.env.VP_WEEKLY_DIR ? path.resolve(process.env.VP_WEEKLY_DIR) : path.join(ROOT, '.weekly');
export const KEEP_PUBLISHED_EXIT = 3; // the same exit code as derived.mjs: tools/run.mjs keeps the published outputs, nothing failed

const markFile = (id, dir) => path.join(dir, `${id}.json`);

/** True when `id` has not been fetched in the week of `now` (or VP_WEEKLY_REFRESH=1, or no mark can be read). */
export function weeklyDue(id, now = new Date(), dir = WEEKLY_DIR, refresh = process.env.VP_WEEKLY_REFRESH === '1') {
  if (refresh) return true;
  try { return JSON.parse(fs.readFileSync(markFile(id, dir), 'utf8')).week !== derivedWeek(now); } catch { return true; }
}

/** Records that `id` was really downloaded in the week of `now` (under run.mjs: in the holding folder, see above). */
export function weeklyMark(id, now = new Date(), dir = process.env.VP_WEEKLY_PENDING ? path.resolve(process.env.VP_WEEKLY_PENDING) : WEEKLY_DIR) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(markFile(id, dir), JSON.stringify({ week: derivedWeek(now), at: now.toISOString() }));
}

/** tools/run.mjs, after the swap: the held marks of the steps that passed become real. */
export function promoteMarks(pendingDirs, dir = WEEKLY_DIR) {
  const moved = [];
  for (const from of pendingDirs) {
    if (!fs.existsSync(from)) continue;
    for (const f of fs.readdirSync(from).filter(f => f.endsWith('.json'))) {
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(path.join(from, f), path.join(dir, f));
      moved.push(f.replace(/\.json$/, ''));
    }
  }
  return moved;
}

/**
 * Top of a whole-script weekly source: when it was already fetched this week and its published outputs exist, exit 3 (the run keeps
 * the published files and says "nothing new"). With no published copy (a first run) it goes on and fetches, due or not.
 */
export function skipUnlessDue(id, outputs, liveDir) {
  if (weeklyDue(id) || !outputs.every(f => fs.existsSync(path.join(liveDir, f)))) return;
  console.log(`${id}: a weekly source, already fetched in the week of ${derivedWeek()}: nothing to ask the site today (VP_WEEKLY_REFRESH=1 asks now).`);
  process.exit(KEEP_PUBLISHED_EXIT);
}
