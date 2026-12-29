/**
 * events.mjs — relator.pt
 *
 * The day's events for «Seguir» (docs/ToDo/plano-seguir-email.md §4): what changed in the official Parliament data since
 * the copy committed in git. The rules and every word: lib/events.mjs.
 *
 *   web/public/data/events/<day>.json   { format, day, generatedAt, legislature, order, rule, basis, items, parties, deputies, unreadable }
 *   web/public/data/events/index.json   { format, generatedAt, keepDays, days: [{ day, at, n }] }  (the last 90 days, newest first)
 *
 * A day file is written only on a day with a change; older than 90 days it is deleted. No personal data: initiatives,
 * parties and votes, and the deputies who signed a new initiative (public officials, official id and name: lib/events.mjs). The daily job (deploy-prod.yml, data job) runs it after `npm run data` and commits the folder
 * with the data.
 *
 * run.mjs replaces web/public/data whole, so the folder is gone after a data run: it is put back from git first (only the
 * files that are missing), as history.mjs does for its list.
 *
 * Run again the same day, it adds only what it had not reported yet (the day file is merged, never emptied).
 *
 * Usage:
 *   node tools/events.mjs                       yesterday = git HEAD, today = web/public/data, day = today (UTC)
 *   node tools/events.mjs --prev <rev> --today <rev> --day YYYY-MM-DD --out <dir>
 *                                               a replay of two committed days (--today accepts a folder too)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { EVENTS_FORMAT, EVENTS_RULE, KEEP_DAYS, deputiesOf, diffEvents, indexOf, itemText, partiesOf, seenKeys } from './lib/events.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'web', 'public', 'data');
const REL_DATA = 'web/public/data';
const FILES = ['activity.json', 'percurso.json'];

const arg = name => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const prevRev = arg('prev') ?? 'HEAD';
const todayArg = arg('today') ?? DATA;
const day = arg('day') ?? new Date().toISOString().slice(0, 10);
const OUT = path.resolve(arg('out') ?? path.join(DATA, 'events'));
const replay = !!arg('out');
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`--day ${day}: expected YYYY-MM-DD`);

const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const fromGit = (rev, rel) => { const r = git('show', `${rev}:${rel}`); return r.status === 0 ? JSON.parse(r.stdout) : null; };
const readDay = where => Object.fromEntries(FILES.map(f => [f.replace('.json', ''),
  fs.existsSync(where) && fs.statSync(where).isDirectory()
    ? (fs.existsSync(path.join(where, f)) ? JSON.parse(fs.readFileSync(path.join(where, f), 'utf8')) : null)
    : fromGit(where, `${REL_DATA}/${f}`)]));

// 1. The folder as committed: run.mjs's swap removed it. Only missing files come back; nothing on disk is overwritten.
if (!replay) {
  const listed = git('ls-tree', '-r', '--name-only', 'HEAD', `${REL_DATA}/events`);
  let back = 0;
  for (const rel of (listed.status === 0 ? listed.stdout.split('\n').filter(Boolean) : [])) {
    const file = path.join(ROOT, rel);
    if (fs.existsSync(file)) continue;
    const r = git('show', `HEAD:${rel}`);
    if (r.status !== 0) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, r.stdout);
    back++;
  }
  if (back) console.log(`events: ${back} ${back === 1 ? 'file' : 'files'} put back from git (the data run replaced the folder).`);
}
fs.mkdirSync(OUT, { recursive: true });

// 2. What was already reported, in the files of the window.
const dayFile = d => path.join(OUT, `${d}.json`);
const existing = fs.readdirSync(OUT).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')));
const seen = seenKeys(existing);

// 3. Yesterday × today.
const prev = readDay(prevRev);
const today = readDay(todayArg);
if (!today.activity || !today.percurso) throw new Error(`events: no activity.json / percurso.json in ${todayArg}`);
const { items, unreadable, note } = diffEvents(prev, today, { seen });
if (note) console.log(`events: ${note}.`);
for (const u of unreadable) console.log(`::warning title=events: unreadable::iniciativa ${u.ini}: ${u.why} («${u.fase}», ${u.date ?? 'sem data'}): sem novidade.`);

// 4. The day file, merged with what an earlier run of the same day wrote.
const old = existing.find(f => f.day === day);
const allItems = [...(old?.items ?? []), ...items];
const allUnreadable = [...(old?.unreadable ?? []), ...unreadable.filter(u => !(old?.unreadable ?? []).some(o => o.ini === u.ini && o.fase === u.fase))];
const receipt = (today.percurso.sources ?? [])[0] ?? null;
if (allItems.length || allUnreadable.length) {
  const order = today.percurso.parties ?? [];
  const file = {
    format: EVENTS_FORMAT,
    day,
    generatedAt: items.length || unreadable.length || !old ? new Date().toISOString() : old.generatedAt,
    legislature: today.activity.legislature,
    order,
    rule: EVENTS_RULE,
    // What was compared: plain fields, not `sources` (run.mjs keeps only the raw copies the published files cite).
    basis: {
      today: { file: 'percurso.json, activity.json', generatedAt: today.percurso.generatedAt, source: receipt?.id ?? null, sha256: receipt?.sha256 ?? null, url: receipt?.url ?? null },
      before: old?.basis?.before ?? { rev: prevRev === 'HEAD' ? git('rev-parse', '--short', 'HEAD').stdout.trim() : prevRev, generatedAt: prev.percurso?.generatedAt ?? null }
    },
    items: allItems.map(it => ({ ...it, t: itemText(it) })),
    parties: partiesOf(allItems, order),
    deputies: { ...(old?.deputies ?? {}), ...deputiesOf(allItems, today.activity.deputyNames ?? {}) },
    unreadable: allUnreadable
  };
  fs.writeFileSync(dayFile(day), JSON.stringify(file));
}

// 5. The index of the window; older day files go.
const days = fs.readdirSync(OUT).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f => {
  const d = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
  return { day: d.day, at: d.generatedAt, n: d.items.length };
});
const { keep, drop } = indexOf(days, day);
for (const d of drop) fs.rmSync(dayFile(d));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ format: EVENTS_FORMAT, generatedAt: new Date().toISOString(), keepDays: KEEP_DAYS, days: keep }));

const byKind = items.reduce((m, it) => (m[it.k] = (m[it.k] ?? 0) + 1, m), {});
console.log(`events ${day}: ${items.length ? Object.entries(byKind).map(([k, n]) => `${n} ${k}`).join(' · ') : 'nada de novo'}` +
  `${unreadable.length ? ` · ${unreadable.length} sem novidade (fase que a regra não lê)` : ''} · ${keep.length} ${keep.length === 1 ? 'dia' : 'dias'} no índice${drop.length ? ` · ${drop.length} apagados (mais de ${KEEP_DAYS} dias)` : ''}.`);
