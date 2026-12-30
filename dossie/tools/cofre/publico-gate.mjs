/*
 * The gate before cofre.json is published (plano-cofre-tres-partes.md step 4: «verifica gates publishing»). Pure; tools/cofre.mjs and
 * publico.mjs call it, tools/test/cofre-gate.test.mjs covers it. Any problem throws, and the data run keeps the published copy.
 */
export const LINE_IDS = ['lado', 'promete', 'manda', 'cadeira', 'propostas', 'autor', 'dinheiro', 'escreve'];
/** Each line's allowed range for v. */
const RANGE = { lado: [-1, 1], promete: [0, 100], manda: [0, 5000], cadeira: [0, 500], propostas: [0, 100], autor: [0, 100], dinheiro: [0, 100000], escreve: [-100, 100] };
/** At least this many candidacies must have a number on every line (9 in XVII; one or two may have too few cases). */
export const MIN_WITH_VALUE = 6;

/** cofre.json → the list of problems (empty = fine). */
export function cofreProblems(file) {
  const out = [];
  if (!file || !Array.isArray(file.lines) || !Array.isArray(file.units)) return ['not a cofre file (lines/units missing)'];
  const ids = file.lines.map(l => l.id);
  if (ids.join() !== LINE_IDS.join()) out.push(`lines are [${ids}], expected [${LINE_IDS}]`);
  if (file.units.length < 8) out.push(`only ${file.units.length} candidacies`);
  for (const l of file.lines) {
    const [lo, hi] = RANGE[l.id] ?? [-Infinity, Infinity];
    let have = 0;
    for (const u of file.units) {
      const c = l.by?.[u];
      if (!c || typeof c.text !== 'string' || !c.text.trim()) { out.push(`${l.id}/${u}: no sentence`); continue; }
      if (/undefined|NaN|null|\[object/.test(c.text)) out.push(`${l.id}/${u}: broken sentence «${c.text}»`);
      if (c.v === null) continue;
      if (typeof c.v !== 'number' || !Number.isFinite(c.v) || c.v < lo || c.v > hi) out.push(`${l.id}/${u}: value ${c.v} outside ${lo}…${hi}`);
      else have++;
    }
    if (have < MIN_WITH_VALUE) out.push(`${l.id}: only ${have} candidacies with a number (at least ${MIN_WITH_VALUE})`);
    if (!l.src?.source || !l.rule) out.push(`${l.id}: no source or rule`);
  }
  if (!Array.isArray(file.axes) || file.axes.length !== 9) out.push(`${file.axes?.length ?? 0} topics, expected 9`);
  return out;
}

/** Throws with every problem at once. */
export function assertCofre(file) {
  const p = cofreProblems(file);
  if (p.length) throw new Error(`cofre.json not published — ${p.length} problem(s):\n  ${p.slice(0, 20).join('\n  ')}`);
  return file;
}
