/**
 * entidades-top.mjs — relator.pt
 *
 * The head of derived/entidades-lista.json (60 000 rows, 1.1 MB compressed): derived/entidades-top.json. /entidades and the Finanças
 * landing page paint from it at once and the page loads the full list behind it, so the first view never waits for the 60 000 rows.
 * A pure function over the list's own rows, covered by tools/test/entidades-top.test.mjs.
 *
 *   T1  The head holds the biggest HEAD_ROWS by value and by contracts for every role the page offers (Todos, Compram, Vendem,
 *       Recebem fundos): any first view of the page is the same from the head as from the whole list. Ties fall to the NIF (R16).
 *   T2  The counts the page shows (rows per role, per ministry and kind of unit under each role, outside SIOE) and the share of the
 *       10 biggest are computed here from all rows with the page's own rules, so nothing changes when the full list arrives.
 */
export const HEAD_ROWS = 300;

/** Positions in a row, as in EntidadeRow (web/src/app/core/models/derived.models.ts). */
const BC = 2, BE = 3, SC = 4, SE = 5, TYPE = 8, MIN = 9, UNIT = 10, FP = 11;

const ROLES = {
  '': { keep: () => true, value: r => r[BE] + r[SE], count: r => r[BC] + r[SC] },
  compra: { keep: r => r[BC] > 0, value: r => r[BE], count: r => r[BC] },
  vende: { keep: r => r[SC] > 0, value: r => r[SE], count: r => r[SC] },
  fundos: { keep: r => (r[FP] ?? 0) > 0, value: r => r[FP] ?? 0, count: null }
};

const ranked = (list, f) => [...list].sort((a, b) => f(b) - f(a) || (a[0] < b[0] ? -1 : 1));

/** `lista` is the object written as entidades-lista.json; returns the object for entidades-top.json. */
export function entidadesTop(lista) {
  const { rows, ministries, units, types } = lista;
  const out = types.findIndex(t => t.key === 'out');
  const keep = new Set(), by = {}, conc = {};
  for (const [role, o] of Object.entries(ROLES)) {
    const list = rows.filter(o.keep);
    for (const f of [o.value, o.count]) if (f) for (const r of ranked(list, f).slice(0, HEAD_ROWS)) keep.add(r[0]);
    const b = by[role] = { n: list.length, min: ministries.map(() => 0), unit: units.map(() => 0), fora: 0 };
    for (const r of list) { if (r[MIN] >= 0) b.min[r[MIN]]++; if (r[UNIT] >= 0) b.unit[r[UNIT]]++; if (out >= 0 && r[TYPE] === out) b.fora++; }
    // «os 10 maiores têm X%»: one role at a time ordered by value, never «Todos» (a contract between two listed names would count twice).
    const total = list.reduce((t, r) => t + o.value(r), 0);
    conc[role] = role && total > 0 && list.length > 20 ? Math.round(100 * ranked(list, o.value).slice(0, 10).reduce((t, r) => t + o.value(r), 0) / total) : null;
  }
  const { generatedAt, asOf, years, min, withTypes, withFunds, sources } = lista;
  return { generatedAt, asOf, years, min, types, ministries, units, withTypes, withFunds, total: rows.length, by, conc, rows: rows.filter(r => keep.has(r[0])), sources };
}
