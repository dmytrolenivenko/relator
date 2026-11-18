/**
 * health.mjs — relator.pt
 *
 * Numbers that only fall when a parser broke, not when the world changed: how many records a step read, which share of them it
 * could join or complete. tools/run.mjs measures each step's new output against the published one right after the step passes;
 * a number that fell by more than MAX_FALL keeps the published copy, exactly like a failed step (listed in .data-skipped.md, the
 * job turns red after the deploy, and tools/change-report.mjs says what changed in the official file). Covered by
 * tools/test/health.test.mjs.
 *
 * Why: on 3 Nov 2026 IMPIC's new notice export left 3,000 procedures without their documents address, and the changes that
 * extend deadlines stopped joining their procedure (11 of 3,554). Nothing crashed: only the dates did, and fixing those alone would
 * have published tenders as closed that were still open. The share of changes joined would have stopped it.
 *
 * Not here: parties, deputies, votes, glossary and the deputy pages have their own flags for a real-world change that looks too
 * big (a vote gone, seats moved): published with a note, VP_ACCEPT_DATA_DROP clears them. That same switch accepts a fall here.
 * summary.json is built from the others. resumos.json only grows (AI fills it a little each day), so a fall there is never real: on
 * 17 Nov 2026 Parliament published a cut IniciativasXVII file (3.9 MB of 105, 198 initiatives) and the summary step dropped 2,163
 * paid summaries, 490 of them with their card text, because their laws were missing from it.
 */
export const MAX_FALL = 0.3;

const share = (part, whole) => (whole > 0 ? part / whole : null);
const size = v => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : null);
const byLegislature = d => d.legislature ?? '';

/**
 * Per output file: `same` (two outputs are only compared when it gives the same key: a new legislature or a new set of years
 * starts the counts again) and `measures` (name → number, or null when the file does not say).
 */
export const HEALTH = {
  'concursos.json': {
    // From 1 July the previous year's notices are no longer read: every count halves, rightly.
    same: d => (d.years ?? []).join(','),
    measures: {
      'notices read': d => d.counts?.notices ?? null,
      'changes joined to their procedure (share)': d => share(d.counts?.attached, d.counts?.changes),
      'procedures with days for proposals (share)': d => (d.counts?.noWindow === undefined ? null : share(d.counts.procedures - d.counts.noWindow, d.counts.procedures)),
      'open tenders with a documents link (share)': d => share(d.rows.filter(r => r.documents).length, d.rows.length),
      'open tenders with a category (share)': d => share(d.rows.filter(r => r.division).length, d.rows.length)
    }
  },
  'activity.json': { same: byLegislature, measures: { initiatives: d => size(d.initiatives) } },
  'percurso.json': { same: byLegislature, measures: { initiatives: d => size(d.initiatives) } },
  'budget.json': { measures: { years: d => size(d.years), areas: d => size(d.areas) } },
  'orcamento-alteracoes.json': { same: byLegislature, measures: { budgets: d => size(d.budgets) } },
  'derived-sources.json': { measures: { 'files read': d => size(d.contents) } },
  'influencia.json': { same: byLegislature, measures: { initiatives: d => size(d.initiatives), 'initiatives counted': d => d.counts?.initiatives ?? null } },
  'registo-ue.json': { measures: { 'entries in the register': d => d.total ?? null, rows: d => size(d.rows) } },
  'resumos.json': { same: byLegislature, measures: { 'initiatives with an entry': d => size(d.items) } },
  // 18 Nov 2026: an export with IniLinkTexto empty for 1,011 initiatives took the official-text link off ~490 voted laws, and no check saw it.
  'votes.json': { same: byLegislature, measures: { 'votes with a text link': d => (d.votes ?? []).filter(v => v.links?.text).length } }
};

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const fmt = (name, v) => (name.endsWith('(share)') ? `${Math.round(v * 1000) / 10}%` : v.toLocaleString('en'));

/** One output's numbers that fell by more than MAX_FALL ("concursos.json: changes joined … 94.1% → 0.3%"). Empty = healthy. */
export function healthProblems(file, live, staged) {
  const h = HEALTH[file];
  if (!h || !live || !staged) return [];
  const key = h.same ?? (() => '');
  if (key(live) !== key(staged)) return [];
  const problems = [];
  for (const [name, get] of Object.entries(h.measures)) {
    let was, now;
    try { was = num(get(live)); } catch { continue; } // the published file has an older shape: nothing to compare with
    try { now = num(get(staged)); } catch { problems.push(`${file}: ${name} could not be measured (the new file has another shape)`); continue; }
    if (was === null || was <= 0) continue;
    if (now === null) problems.push(`${file}: ${name} was ${fmt(name, was)}, now missing`);
    else if (now < was * (1 - MAX_FALL)) problems.push(`${file}: ${name} fell from ${fmt(name, was)} to ${fmt(name, now)}`);
  }
  return problems;
}
