/**
 * lib/deputies-shared.mjs — relator.pt
 *
 * What deputados/shared.json carries so a deputy page needs neither votes.json (4.7 MB) nor activity.json (1.8 MB): per initiative, the
 * competent committee and a brief of its vote. Values are copied from the files of the same run (votes.json, activity.json), never
 * recomputed; their receipts (`src`) are copied with them. Pure functions, covered by tools/test/deputies-shared.test.mjs.
 */

/** The part of a vote the deputy page shows under an initiative (the site's vp-vote-summary): result, dates, final result,
 *  unanimity and conflict, and each party's position. Same field names as votes.json, flattened. */
export function voteBrief(v) {
  return {
    id: v.id,
    result: v.result?.value ?? null,
    general: v.dates?.generalidade ?? null,
    finalResult: v.finalResult?.value ?? null,
    finalGlobal: v.dates?.finalGlobal ?? null,
    unanimous: !!v.unanimous,
    conflict: v.conflict ?? null,
    positions: v.vote?.positions ?? null
  };
}

/** One vote per initiative, as the page always chose it: the one with the latest generalidade date; on a tie the first in the file. */
export function voteBriefsByInitiative(votes) {
  const best = new Map();
  for (const v of votes) {
    const prev = best.get(v.iniId);
    if (!prev || (v.dates?.generalidade ?? '') > (prev.dates?.generalidade ?? '')) best.set(v.iniId, v);
  }
  return new Map([...best].map(([id, v]) => [id, voteBrief(v)]));
}

/** The competent committee of an initiative: the name of its themeId in activity.json (as the file writes it), else null. */
export function committeeOf(activityFile, iniId) {
  const themeId = activityFile.initiatives?.[iniId]?.themeId;
  if (!themeId) return null;
  return (activityFile.themes ?? []).find(t => t.id === themeId)?.name ?? null;
}

/** iniId → committee name for the given initiatives, each once; an initiative with none is left out (the page reads a missing id as "no committee named"). */
export function committeesOf(activityFile, iniIds) {
  const out = {};
  for (const id of new Set(iniIds.map(String))) {
    const c = committeeOf(activityFile, id);
    if (c) out[id] = c;
  }
  return out;
}

/** questionId → official document link, for the questions that have one (what used to be `file` in shared.json). */
export function questionFiles(questions) {
  return Object.fromEntries(Object.entries(questions).filter(([, q]) => q.file).map(([id, q]) => [id, q.file]));
}
