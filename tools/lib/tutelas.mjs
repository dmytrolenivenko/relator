/**
 * tutelas.mjs — relator.pt
 *
 * Who answers for the money: every public buyer joined to its ministry (or regional secretariat) by NIF, from SIOE's
 * «Ministério/Secretaria Regional» column, as the register writes it. Per ministry: what its bodies spent each year, how much
 * without a tender, how many of its tenders had one bidder, how many of its contracts got more expensive after signing and by how
 * much (B10's rule), on what (CPV divisions), through which bodies and with which suppliers (by amount only, R16).
 *
 * The reference beside every rate is the whole Government of the Republic (or the whole regional government): never a ranking of
 * ministries by a rate. Companies and bodies named only with a company or body NIF, none removed on request (R4, R19).
 */
import { CATEGORY_TOP, N_CELL } from './constants.mjs';
import { cents, isPageableNif, lastModifications, round2 } from './base.mjs';
import { isEnded, liveFirst } from './sioe.mjs';

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export const TUTELA_RULES = {
  join: 'Organismo → ministério: a coluna «Ministério/Secretaria Regional» do SIOE (DGAEP), pelo NIPC do organismo igual ao NIF do adjudicante no Portal BASE. Só organismos com ministério indicado no SIOE; os municípios e as entidades sem ministério ficam de fora, e também os organismos que o SIOE dá como extintos ou inativos («Situação atual»): já não respondem a nenhum ministério. Um NIPC listado para um organismo extinto e para outro ativo fica com o do ativo. O ministério é escrito como o SIOE o escreve.',
  totals: 'Contratos dos organismos de cada ministério por ano do ficheiro: número e soma do preço contratual (precoContratual); ajuste direto = tipoprocedimento contém «ajuste direto», sobre os contratos sem número de acordo-quadro (os contratos ao abrigo de acordo-quadro ficam fora do numerador e do denominador, como no Barómetro B2). Um idcontrato repetido conta uma vez.',
  single: 'Um procedimento é um idprocedimento sem ajuste direto, com pelo menos um NIF na lista concorrentes; conta no ministério do adjudicante. «Um só concorrente» = exatamente 1 NIF na união das listas dos seus contratos (como no Barómetro, B7).',
  rises: 'Contratos do ano com pelo menos uma modificação publicada e preço original positivo; «ficou mais caro» = o preço da última modificação (modifContratoPrecoAlterado) é estritamente maior que o precoContratual; o valor é a soma das diferenças (como no Barómetro, B10).',
  lists: 'Organismos, categorias (divisão CPV) e fornecedores pela soma do preço contratual no ano; com vários adjudicatários, o preço é dividido em partes iguais. Só se nomeiam empresas e organismos (NIF começado por 5, 6, 71, 72, 98 ou 99), por ordem de valor.'
};

/**
 * The governments a ministry belongs to: the regional secretariats carry "(RAA)" / "(RAM)" in SIOE's own text; the regional
 * presidencies ("Presidência do Governo Regional dos Açores / da Madeira") carry neither and are matched by name.
 */
export const regionOf = ministry => /\(RAA\)|Regional dos Açores/i.test(ministry) ? 'acores' : /\(RAM\)|Regional da Madeira/i.test(ministry) ? 'madeira' : 'republica';

/**
 * NIPC → ministry, for every live SIOE entity with a ministry and a valid 9-digit NIPC (the first spelling wins on a repeated NIPC).
 * An ended body (isEnded, «Situação atual») gives no ministry: its NIPC is joined only through a live row, if there is one.
 */
export function ministryByNif(entities) {
  const out = new Map();
  for (const e of liveFirst(entities)) {
    const m = String(e.ministry ?? '').trim();
    if (!m || isEnded(e.situation) || !/^\d{9}$/.test(e.nipc ?? '') || out.has(e.nipc)) continue;
    out.set(e.nipc, m);
  }
  return out;
}

/**
 * Price rises after signing, B10's rule, grouped by `keyOf(row)`: { withMod, exceeds, exceedsEuros, euros } where `euros` is the
 * original value of the contracts that have a modification. `rows`: the year's compact rows; `mods`: that year's modification rows.
 */
export function priceRises(rows, mods, keyOf) {
  const byId = new Map(rows.map(r => [r.id, r]));
  const out = new Map();
  for (const [id, { last: m }] of lastModifications(mods)) {
    const r = byId.get(id);
    if (!r || !(r.euros > 0) || typeof m.price !== 'number') continue;
    const k = keyOf(r);
    if (k === null || k === undefined) continue;
    const t = out.get(k) ?? out.set(k, { withMod: 0, exceeds: 0, exceedsEuros: 0 }).get(k);
    t.withMod++;
    const oc = cents(r.euros), mc = cents(m.price);
    if (mc > oc) { t.exceeds++; t.exceedsEuros += (mc - oc) / 100; }
  }
  for (const t of out.values()) t.exceedsEuros = round2(t.exceedsEuros);
  return out;
}

/**
 * @param {object} o
 * @param {Map<string,string>} o.ministryOf NIF → ministry (ministryByNif)
 * @param {Map<number, object[]>} o.rowsByYear compact rows of lib/base.mjs
 * @param {Map<number, object[]>} o.mods modification rows by contract year
 * @param {number[]} o.years the years whose totals are kept; `o.year` the one the rates and lists speak of
 * @param {(nif: string) => boolean} o.named a company or body that may be named (pageable, not removed)
 */
export function buildTutelas({ ministryOf, rowsByYear, mods, years, year, cpvNames = { divisions: {} }, nameFor = () => null, hasPage = () => false, named = isPageableNif }) {
  const M = new Map();
  const get = name => M.get(name) ?? M.set(name, { name, region: regionOf(name), perYear: new Map(), bodies: new Map(), divisions: new Map(), suppliers: new Map(), procs: new Map() }).get(name);
  const bump = (map, key, e) => { const v = map.get(key) ?? map.set(key, { contracts: 0, euros: 0 }).get(key); v.contracts++; v.euros += e; };
  for (const y of years) for (const r of rowsByYear.get(y) ?? []) {
    const name = r.buyer && ministryOf.get(r.buyer);
    if (!name) continue;
    const m = get(name), e = Number(r.euros) || 0;
    const t = m.perYear.get(y) ?? m.perYear.set(y, { year: y, contracts: 0, euros: 0, direct: 0, directEuros: 0, ofContracts: 0, ofEuros: 0, bodies: new Set() }).get(y);
    t.contracts++; t.euros += e; t.bodies.add(r.buyer);
    // R9: contracts under a framework agreement leave both sides of the direct-award share (as B2, entities and municípios do).
    if (!r.framework) { t.ofContracts++; t.ofEuros += e; if (r.direct) { t.direct++; t.directEuros += e; } }
    if (y !== year) continue;
    bump(m.bodies, r.buyer, e);
    if (r.division) bump(m.divisions, r.division, e);
    const n = r.supplierNifs.length + r.noNifSuppliers;
    for (const s of r.supplierNifs) if (named(s)) bump(m.suppliers, s, n ? e / n : 0);
    if (!r.direct && r.procId && r.bidders.length) {
      const p = m.procs.get(r.procId) ?? m.procs.set(r.procId, new Set()).get(r.procId);
      for (const b of r.bidders) p.add(b);
    }
  }
  const rises = priceRises(rowsByYear.get(year) ?? [], mods.get(year) ?? [], r => (r.buyer && ministryOf.get(r.buyer)) || null);
  const party = nif => ({ nif, name: nameFor(nif) ?? nif, linked: hasPage(nif) });
  const top = (map, k, ok = () => true) => [...map].filter(([key]) => ok(key)).sort((a, b) => b[1].euros - a[1].euros || byKey(a[0], b[0])).slice(0, k);

  const ministries = [...M.values()].sort((a, b) => byKey(a.name, b.name)).map(m => {
    const head = m.perYear.get(year);
    const procs = [...m.procs.values()];
    const r = rises.get(m.name) ?? { withMod: 0, exceeds: 0, exceedsEuros: 0 };
    return {
      name: m.name, region: m.region,
      years: years.map(y => { const t = m.perYear.get(y); return { year: y, contracts: t?.contracts ?? 0, euros: round2(t?.euros ?? 0), direct: t?.direct ?? 0, directEuros: round2(t?.directEuros ?? 0), ofContracts: t?.ofContracts ?? 0, ofEuros: round2(t?.ofEuros ?? 0), bodies: t?.bodies.size ?? 0 }; }),
      enough: (head?.contracts ?? 0) >= N_CELL,
      single: { procedures: procs.length, single: procs.filter(p => p.size === 1).length },
      rises: r,
      bodies: top(m.bodies, CATEGORY_TOP, named).map(([nif, v]) => ({ ...party(nif), contracts: v.contracts, euros: round2(v.euros) })),
      divisions: top(m.divisions, 5).map(([d, v]) => ({ division: d, name: cpvNames.divisions[d] ?? `Divisão CPV ${d}`, contracts: v.contracts, euros: round2(v.euros) })),
      suppliers: top(m.suppliers, CATEGORY_TOP).map(([nif, v]) => ({ ...party(nif), contracts: v.contracts, euros: round2(v.euros) }))
    };
  });

  // The reference of each government: all its ministries together.
  const governments = ['republica', 'acores', 'madeira'].map(region => {
    const ms = ministries.filter(m => m.region === region);
    const h = ms.map(m => m.years.find(y => y.year === year));
    const sum = k => h.reduce((s, x) => s + (x?.[k] ?? 0), 0);
    return {
      region, ministries: ms.length, contracts: sum('contracts'), euros: round2(sum('euros')), direct: sum('direct'), directEuros: round2(sum('directEuros')),
      ofContracts: sum('ofContracts'), ofEuros: round2(sum('ofEuros')),
      years: years.map(y => ({ year: y, euros: round2(ms.reduce((s, m) => s + (m.years.find(x => x.year === y)?.euros ?? 0), 0)) })),
      single: { procedures: ms.reduce((s, m) => s + m.single.procedures, 0), single: ms.reduce((s, m) => s + m.single.single, 0) },
      rises: { withMod: ms.reduce((s, m) => s + m.rises.withMod, 0), exceeds: ms.reduce((s, m) => s + m.rises.exceeds, 0), exceedsEuros: round2(ms.reduce((s, m) => s + m.rises.exceedsEuros, 0)) }
    };
  }).filter(g => g.ministries);

  // NIF → ministry for every buyer seen with a contract, so any page that names a public buyer can say whose it is.
  const buyers = {};
  const index = new Map(ministries.map((m, i) => [m.name, i]));
  for (const y of years) for (const r of rowsByYear.get(y) ?? []) { const n = r.buyer && ministryOf.get(r.buyer); if (n && named(r.buyer)) buyers[r.buyer] = index.get(n); }
  return { year, years, ministries, governments, buyers };
}
