/**
 * history-backfill.mjs — relator.pt
 *
 * The day's numbers (lib/pulse.mjs) for the days before the history kept them: read from git, one commit at a time,
 * the same files history.mjs saves (lib/history-files.mjs). Writes a local file, never the bucket: the bucket's days
 * are what the job saved on the day, and a backfill is a reconstruction from the committed data.
 *
 *   [{ date, commit, pulse }, …]   one row per day the data changed, oldest first; the first commit of a day wins,
 *                                  as in the history. The Finanças totals from web/public/derived are not in git:
 *                                  their blocks are null on these rows, not zero.
 *
 * Usage: node tools/history-backfill.mjs [branch = origin/release] [out = .pulse-backfill.json]
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DATA_FILES, DATA_FOLDERS, REQUIRED, deputyIdsOf } from './lib/history-files.mjs';
import { pulse } from './lib/pulse.mjs';

const [branch = 'origin/release', out = '.pulse-backfill.json'] = process.argv.slice(2);
const DATA = 'web/public/data/';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 30 });

// Commits that changed the data, oldest first.
const commits = git('log', '--reverse', '--format=%H', branch, '--', DATA).split('\n').filter(Boolean);
// A file's content is read once, however many commits carry it (most deputy files do not change from one day to the next).
const blobs = new Map();
const parse = id => {
  if (!blobs.has(id)) {
    try { blobs.set(id, JSON.parse(git('cat-file', 'blob', id))); } catch { blobs.set(id, null); }
  }
  return blobs.get(id);
};

const days = new Map();
for (const commit of commits) {
  // Every file the history would keep, with the id of its content in this commit.
  const tree = new Map();
  for (const line of git('ls-tree', '-r', commit, DATA).split('\n')) {
    const m = line.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/);
    if (!m) continue;
    const rel = m[2].slice(DATA.length);
    if (DATA_FILES.includes(rel) || DATA_FOLDERS.some(d => rel.startsWith(`${d}/`) && rel.endsWith('.json'))) tree.set(rel, m[1]);
  }
  if (!REQUIRED.every(rel => tree.has(rel))) continue;
  const read = rel => (tree.has(rel) ? parse(tree.get(rel)) : null);
  const date = read('parties.json')?.generatedAt?.slice(0, 10);
  if (!date || days.has(date)) continue;
  days.set(date, { date, commit, pulse: pulse(read, { date, deputyIds: deputyIdsOf([...tree.keys()]) }) });
  console.log(`${date}  ${commit.slice(0, 7)}  ${tree.size} ficheiros`);
}

const rows = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(`${rows.length} ${rows.length === 1 ? 'dia' : 'dias'} em ${out} (${branch}).`);
