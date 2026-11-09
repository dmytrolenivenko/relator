/**
 * agenda.mjs — relator.pt
 *
 * The Agenda de contratos (docs/dinheiro/build-spec.md §7 M3): services and leases of at least 5 000 € whose planned end
 * (signing date + prazoExecucao) falls in the coming year, split into "still open" and "already renewed" (R12).
 * Only contracts whose every holder is a company or body with a valid NIF (R4) and whose buyer is one too. Object text goes
 * through R15. Sharded by district; the browser filters by the viewer's own today (the shards hold ends up to the build date + 400 days).
 *
 * No contacts, no probabilities, no competitors chosen for the reader: a list of contracts that end, and whether the buyer has
 * since signed another of the same code.
 */
import { AGENDA_BUILD_HORIZON_DAYS, AGENDA_FROM_DAYS, AGENDA_MIN_EUROS, AGENDA_TO_DAYS, PROCEDURE_FAMILIES } from './constants.mjs';
import { byAmountThenId, cents, commonName, dayIso, fold, isLease, isPageableNif, isServices, nameAfter, objectText, parseParties, placesOf, successorOf, text } from './base.mjs';

export const AGENDA_FIELDS = ['id', 'buyer', 'holders', 'euros', 'end', 'kind', 'procedure', 'cpv8', 'bare', 'places', 'renewedBy', 'object'];
const KIND = { concurso: 0, consulta: 1, direct: 2, other: 3 };
export const PROCEDURE_KINDS = ['Concurso', 'Consulta prévia', 'Ajuste direto', 'Outro'];
export const NO_PLACE = { slug: 'sem-local', label: 'Sem local indicado' };
/** Districts that are not a place one sells in: out of the outlook's district lists (still in its national totals). */
const NOT_A_DISTRICT = new Set(['portugal', 'distrito-nao-determinado', NO_PLACE.slug]);
/** Outlook sizes: places per category and categories per district, biggest contracts. */
/** Contracts listed under a company's "a terminar". */
const ENTITY_ENDING_ROWS = 6;
/** Contracts kept one by one in painel.json. */
const PAINEL_CONTRACTS = 4000;
const OUTLOOK_TOP = 6, OUTLOOK_BIGGEST = 8, OUTLOOK_PARTIES = 8, OUTLOOK_PAIRS = 120;

/** "Região Autónoma dos Açores" → "regiao-autonoma-dos-acores". */
export const slugOf = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export class AgendaCollector {
  /** `takedown`: NIFs removed on request (R19): no contract of theirs is listed, as buyer or as holder. */
  constructor({ asOfDay, takedown = new Set() }) {
    this.takedown = takedown;
    this.from = asOfDay + AGENDA_FROM_DAYS;
    this.to = asOfDay + AGENDA_BUILD_HORIZON_DAYS;
    this.until = asOfDay + AGENDA_TO_DAYS;
    this.rows = [];
    this.names = new Map();   // NIF → Map(spelling → count)
  }

  /** Every deduplicated contract of every year read (raw object `c`, parsed `row`). */
  add(c, row) {
    if (row.end === null || row.end < this.from || row.end > this.to || row.euros < AGENDA_MIN_EUROS) return;
    const types = row.types;
    if (!isServices(types) && !isLease(types)) return;
    if (this.takedown.has(row.buyer) || row.supplierNifs.some(n => this.takedown.has(n))) return;
    // Every holder named (R4): none without a NIF, none outside the company/body ranges, and the buyer too.
    if (!row.supplierNifs.length || row.noNifSuppliers || !row.supplierNifs.every(isPageableNif) || !row.buyer || !isPageableNif(row.buyer)) return;
    const o = objectText(c);
    const parties = parseParties(c.adjudicatarios);
    this.tally(row.buyer, nameAfter(c.adjudicante));
    for (const p of parties) this.tally(p.nif, p.name);
    this.rows.push({
      id: row.id, buyer: row.buyer, holders: [...row.supplierNifs].sort(), euros: row.euros, end: row.end, family: row.family,
      proc: row.proc, cpv8: row.cpv8, bare: row.bare, places: placesOf(c.localExecucao).sort(), sign: row.sign, procId: row.procId,
      object: o.omitted ? 0 : o.text
    });
  }

  tally(nif, name) {
    if (!nif || !name) return;
    const m = this.names.get(nif) ?? new Map();
    m.set(name, (m.get(name) ?? 0) + 1);
    this.names.set(nif, m);
  }

  /**
   * `rowsByYear`: every compact row (for the successor index); `nameFor(nif)` / `hasPage(nif)`: what the entity pages say;
   * `cpvNames`: { divisions, codes } from the official CPV list.
   */
  finish({ rowsByYear, nameFor, hasPage, cpvNames }) {
    // R12 candidates: only for the (buyer, 8-digit code) pairs that have a row here; a bare division code is never matched (R11).
    const keys = new Set(this.rows.filter(r => !r.bare && r.cpv8).map(r => `${r.buyer}|${r.cpv8}`));
    const index = new Map();
    for (const rows of rowsByYear.values()) for (const r of rows) {
      if (!r.buyer || !r.cpv8 || r.sign === null) continue;
      const k = `${r.buyer}|${r.cpv8}`;
      if (!keys.has(k)) continue;
      let a = index.get(k); if (!a) index.set(k, a = []);
      a.push({ id: r.id, sign: r.sign, procId: r.procId });
    }
    const out = [];
    for (const r of this.rows) {
      const succ = !r.bare && r.cpv8 && r.sign !== null ? successorOf({ id: r.id, sign: r.sign, procId: r.procId }, index.get(`${r.buyer}|${r.cpv8}`) ?? []) : null;
      out.push({ ...r, renewedBy: succ ? dayIso(succ.sign) : null });
    }
    out.sort((a, b) => a.end - b.end || (a.id < b.id ? -1 : 1));

    const shards = new Map(); // slug → { label, rows, nifs:Set }
    const place = (slug, label, r) => { const s = shards.get(slug) ?? { label, rows: [], nifs: new Set() }; s.rows.push(r); s.nifs.add(r.buyer); r.holders.forEach(h => s.nifs.add(h)); shards.set(slug, s); };
    for (const r of out) {
      const districts = [...new Set(r.places.map(p => p.split('|')[0]))];
      if (!districts.length) place(NO_PLACE.slug, NO_PLACE.label, r);
      for (const d of districts) place(slugOf(d), d, r);
    }
    // Procedure labels and places repeat on every row: rows carry their position in these two lists (agenda/index.json).
    const procedures = [...new Set(out.map(r => r.proc))].sort(), places = [...new Set(out.flatMap(r => r.places))].sort();
    const procIx = new Map(procedures.map((p, i) => [p, i])), placeIx = new Map(places.map((p, i) => [p, i]));
    const nameOf = nif => nameFor(nif) ?? commonName(this.names.get(nif) ?? new Map()) ?? nif;
    const files = [...shards].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([slug, s]) => ({
      slug, label: s.label,
      names: Object.fromEntries([...s.nifs].sort().map(n => [n, [nameOf(n), hasPage(n) ? 1 : 0]])),
      rows: s.rows.map(r => [r.id, r.buyer, r.holders, r.euros, dayIso(r.end), KIND[r.family] ?? 3, procIx.get(r.proc), r.cpv8 ?? '', r.bare ? 1 : 0, r.places.map(p => placeIx.get(p)), r.renewedBy, r.object])
    }));
    const present = new Set(out.map(r => r.cpv8).filter(Boolean));
    const groups = {};
    for (const [code, name] of Object.entries(cpvNames.codes)) if (/^\d{4}0000$/.test(code) && [...present].some(p => p.startsWith(code.slice(0, 4)))) groups[code.slice(0, 4)] = name;
    return {
      files,
      byEntity: this.byEntity(out, nameOf, hasPage),
      index: {
        rowFields: AGENDA_FIELDS,
        districts: files.map(f => ({ slug: f.slug, label: f.label, rows: f.rows.length })),
        cpv: { divisions: cpvNames.divisions, groups },
        places, procedures,
        procedureKinds: PROCEDURE_KINDS,
        outlook: this.outlook(out, nameOf, hasPage, cpvNames)
      },
      painel: this.painel(out, nameOf, hasPage, cpvNames),
      rows: out.length
    };
  }

  /**
   * What each company or body with a page has ending (the shown window, not renewed yet), as buyer and as holder: how many, the
   * value of the whole contracts, and the next ENTITY_ENDING_ROWS to end. A holder's row names the buyer; a buyer's row, the first
   * holder (the count says how many hold it). Amounts are the whole contract price.
   */
  byEntity(out, nameOf, hasPage) {
    const open = out.filter(r => !r.renewedBy && r.end <= this.until);
    const party = nif => [nif, nameOf(nif), hasPage(nif) ? 1 : 0];
    const map = new Map();
    const add = (nif, role, r, other) => {
      if (!hasPage(nif)) return;
      const e = map.get(nif) ?? {}, s = e[role] ?? (e[role] = { contracts: 0, euros: 0, cents: 0, rows: [] });
      s.contracts++; s.cents += cents(r.euros); s.rows.push({ r, other });
      map.set(nif, e);
    };
    for (const r of open) {
      add(r.buyer, 'buyer', r, r.holders[0]);
      for (const h of r.holders) add(h, 'supplier', r, r.buyer);
    }
    for (const e of map.values()) for (const role of ['buyer', 'supplier']) {
      const s = e[role];
      if (!s) continue;
      s.euros = s.cents / 100; delete s.cents;
      s.rows = s.rows.sort((a, b) => a.r.end - b.r.end || (a.r.id < b.r.id ? -1 : 1)).slice(0, ENTITY_ENDING_ROWS).map(({ r, other }) => ({
        id: r.id, euros: r.euros, end: dayIso(r.end), kind: KIND[r.family] ?? 3, holders: r.holders.length, other: party(other), object: r.object
      }));
    }
    return map;
  }

  /**
   * The national picture /mercado shows before the reader picks anything: the contracts of the shown window (build date + 30
   * to + 365 days) not renewed yet, each counted once nationally, per CPV division (how they were awarded, top districts) and
   * per district (top divisions), plus the biggest. A contract in several districts counts in each, as in the shards.
   * Ordered by amount only (R16): euros, then code or slug.
   */
  outlook(out, nameOf, hasPage, cpvNames) {
    const open = out.filter(r => !r.renewedBy && r.end <= this.until && r.cpv8);
    // Summed in cents, published in euros.
    const cell = () => ({ contracts: 0, euros: 0 });
    const bump = (c, r) => { c.contracts++; c.euros += cents(r.euros); };
    const eur = c => ({ contracts: c.contracts, euros: c.euros / 100 });
    const byEuros = (a, b) => b[1].euros - a[1].euros || (a[0] < b[0] ? -1 : 1);
    const total = cell(), kinds = [cell(), cell(), cell(), cell()];
    const divs = new Map(), dists = new Map();
    for (const r of open) {
      const k = KIND[r.family] ?? 3, div = r.cpv8.slice(0, 2);
      bump(total, r); bump(kinds[k], r);
      const d = divs.get(div) ?? { ...cell(), kinds: [0, 0, 0, 0], places: new Map() };
      bump(d, r); d.kinds[k]++; divs.set(div, d);
      for (const slug of new Set(r.places.map(p => slugOf(p.split('|')[0])))) {
        if (NOT_A_DISTRICT.has(slug)) continue;
        const p = d.places.get(slug) ?? cell(); bump(p, r); d.places.set(slug, p);
        const t = dists.get(slug) ?? { ...cell(), kinds: [0, 0, 0, 0], divs: new Map() }; bump(t, r); t.kinds[k]++; dists.set(slug, t);
        const td = t.divs.get(div) ?? cell(); bump(td, r); t.divs.set(div, td);
      }
    }
    const top = m => [...m].sort(byEuros).slice(0, OUTLOOK_TOP).map(([code, c]) => [code, c.contracts, c.euros / 100]);
    const party = nif => [nif, nameOf(nif), hasPage(nif) ? 1 : 0];
    // Companies and bodies by amount only (R16): a holder's share is the contract price split equally (as on the entity pages).
    const buyers = new Map(), holders = new Map(), pairs = new Map(), months = new Map();
    for (const r of open) {
      // When the contract ends, by how it was awarded: the calendar of /mercado (each contract once, whole price).
      const mo = dayIso(r.end).slice(0, 7), m = months.get(mo) ?? { contracts: [0, 0, 0, 0], cents: [0, 0, 0, 0] };
      m.contracts[KIND[r.family] ?? 3]++; m.cents[KIND[r.family] ?? 3] += cents(r.euros); months.set(mo, m);
      const b = buyers.get(r.buyer) ?? cell(); bump(b, r); buyers.set(r.buyer, b);
      const share = cents(r.euros / r.holders.length);
      for (const h of r.holders) {
        const c = holders.get(h) ?? cell(); c.contracts++; c.euros += share; holders.set(h, c);
        const key = r.buyer + '>' + h, pr = pairs.get(key) ?? { buyer: r.buyer, holder: h, contracts: 0, euros: 0, kinds: [0, 0, 0, 0] };
        pr.contracts++; pr.euros += share; pr.kinds[KIND[r.family] ?? 3]++; pairs.set(key, pr);
      }
    }
    const topParties = m => [...m].sort(byEuros).slice(0, OUTLOOK_PARTIES).map(([nif, c]) => [...party(nif), c.contracts, c.euros / 100]);
    return {
      from: dayIso(this.from), to: dayIso(this.until), total: eur(total), kinds: kinds.map(eur),
      divisions: [...divs].sort(byEuros).map(([code, d]) => ({ code, name: cpvNames.divisions[code] ?? code, ...eur(d), kinds: d.kinds, districts: top(d.places) })),
      districts: [...dists].sort(byEuros).map(([slug, t]) => ({ slug, ...eur(t), kinds: t.kinds, divisions: top(t.divs) })),
      buyers: topParties(buyers), holders: topParties(holders),
      // Who buys from whom: the biggest buyer-holder pairs by amount (R16: euros, then the two NIFs); a pair's amount is the holder's equal share.
      pairs: [...pairs.values()].sort((a, b) => b.euros - a.euros || (a.buyer + a.holder < b.buyer + b.holder ? -1 : 1)).slice(0, OUTLOOK_PAIRS)
        .map(x => ({ buyer: party(x.buyer), holder: party(x.holder), contracts: x.contracts, euros: x.euros / 100, kinds: x.kinds })),
      months: [...months].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([month, m]) => ({ month, contracts: m.contracts, euros: m.cents.map(c => c / 100) })),
      biggest: [...open].sort(byAmountThenId).slice(0, OUTLOOK_BIGGEST).map(r => ({
        id: r.id, euros: r.euros, end: dayIso(r.end), kind: KIND[r.family] ?? 3, cpv: r.cpv8,
        districts: [...new Set(r.places.map(p => slugOf(p.split('|')[0])))].filter(s => !NOT_A_DISTRICT.has(s)),
        object: r.object, buyer: party(r.buyer), holders: r.holders.map(party)
      }))
    };
  }

  /**
   * The cross-filter table behind /mercado's panel (agenda/painel.json): same contracts as outlook() (not renewed, ending by
   * `until`, 8-digit code). `cells` = [district, division, kind, month, contracts, euros] over index lists; a contract in several
   * districts counts in each (whole price), one with no real district sits under -1. `national` = the same without the district: each contract once. `contracts` = the PAINEL_CONTRACTS biggest, one
   * record per holder at an equal share of the price. Cents summed, euros published; ordered by amount then id/NIF (R16).
   */
  painel(out, nameOf, hasPage, cpvNames) {
    const open = out.filter(r => !r.renewedBy && r.end <= this.until && r.cpv8);
    const distsOf = r => {
      const seen = new Map();
      for (const p of r.places) { const label = p.split('|')[0], slug = slugOf(label); if (!NOT_A_DISTRICT.has(slug) && !seen.has(slug)) seen.set(slug, label); }
      return seen;
    };
    const labels = new Map();
    for (const r of open) for (const [slug, label] of distsOf(r)) if (!labels.has(slug)) labels.set(slug, label);
    const districts = [...labels].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([slug, label]) => ({ slug, label }));
    const dIx = new Map(districts.map((d, i) => [d.slug, i]));
    const divCodes = [...new Set(open.map(r => r.cpv8.slice(0, 2)))].sort();
    const divisions = divCodes.map(code => ({ code, name: cpvNames.divisions[code] ?? code }));
    const vIx = new Map(divCodes.map((c, i) => [c, i]));
    const months = [...new Set(open.map(r => dayIso(r.end).slice(0, 7)))].sort(), mIx = new Map(months.map((x, i) => [x, i]));
    const cells = new Map(), national = new Map();
    for (const r of open) {
      const v = vIx.get(r.cpv8.slice(0, 2)), k = KIND[r.family] ?? 3, mo = mIx.get(dayIso(r.end).slice(0, 7));
      const nk = v + ',' + k + ',' + mo, nc = national.get(nk) ?? { at: [v, k, mo], contracts: 0, cents: 0 };
      nc.contracts++; nc.cents += cents(r.euros); national.set(nk, nc);
      const ds = [...distsOf(r).keys()].map(s => dIx.get(s));
      for (const d of ds.length ? ds : [-1]) {
        const key = d + ',' + v + ',' + k + ',' + mo, c = cells.get(key) ?? { at: [d, v, k, mo], contracts: 0, cents: 0 };
        c.contracts++; c.cents += cents(r.euros); cells.set(key, c);
      }
    }
    const cellRows = [...cells.values()].sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1] || a.at[2] - b.at[2] || a.at[3] - b.at[3])
      .map(c => [...c.at, c.contracts, c.cents / 100]);
    const nationalRows = [...national.values()].sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1] || a.at[2] - b.at[2]).map(c => [...c.at, c.contracts, c.cents / 100]);
    const nifs = new Set(), top = [...open].sort(byAmountThenId).slice(0, PAINEL_CONTRACTS);
    for (const r of top) { nifs.add(r.buyer); r.holders.forEach(h => nifs.add(h)); }
    const parties = [...nifs].sort(), pIx = new Map(parties.map((n, i) => [n, i]));
    const contracts = [];
    for (const r of top) {
      const share = cents(r.euros / r.holders.length) / 100, first = [...distsOf(r).keys()][0];
      for (const h of r.holders) contracts.push([r.id, pIx.get(r.buyer), pIx.get(h), share, first === undefined ? -1 : dIx.get(first), vIx.get(r.cpv8.slice(0, 2)), KIND[r.family] ?? 3, mIx.get(dayIso(r.end).slice(0, 7))]);
    }
    return {
      from: dayIso(this.from), to: dayIso(this.until), kinds: PROCEDURE_KINDS, districts, divisions, months,
      cellFields: ['district', 'division', 'kind', 'month', 'contracts', 'euros'],
      cells: cellRows,
      nationalFields: ['division', 'kind', 'month', 'contracts', 'euros'],
      national: nationalRows,
      contractFields: ['id', 'buyer', 'holder', 'euros', 'district', 'division', 'kind', 'month'],
      contracts,
      parties: parties.map(n => [n, nameOf(n), hasPage(n) ? 1 : 0])
    };
  }
}

export { PROCEDURE_FAMILIES, text };
