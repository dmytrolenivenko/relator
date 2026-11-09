/**
 * entities.mjs — relator.pt
 *
 * The page of each company and public body (docs/dinheiro/build-spec.md §7 M2): from the contracts of 2025 and 2026,
 * what a NIF sold or bought, to whom, the ten biggest contracts, the share bought by direct award. Pure: rows in,
 * entities out. Rules R1–R5, R8b, R14–R16, R19 live here and in base.mjs; thresholds in constants.mjs.
 *
 * Who is shown (R4): a NIF is named or given a page only if valid and in a company/body range. A person-range or invalid NIF,
 * and a supplier with no NIF, appear only in counted closing lines, so every list still adds up to the total.
 */
import {
  AWARD_CRITERIA, B3_SMALL_EUROS, BASE_CONTRACT_URL, DAY_MS, PAGE_MIN_CONTRACTS, PAGE_MIN_EUROS, PAGE_TOP_CONTRACTS, PAGE_TOP_GROUNDS, PAGE_TOP_COUNTERPARTS,
  PAGE_TOP_TERMINATED, RECENT_CAP, RECENT_DAYS, STOP, TERMINATION_TERMS
} from './constants.mjs';
import { byAmountThenId, commonName, dayIso, documentsUrl, frameworkNameText, isPageableNif, nameAfter, objectText, parseParties, terminationOf, text } from './base.mjs';
import { ORG_MARKERS } from './constants.mjs';
import { normaliseName } from './base.mjs';

const r4 = v => Math.round(v * 10_000) / 10_000;
const byNif = (a, b) => (a.nif < b.nif ? -1 : a.nif > b.nif ? 1 : 0);

export const R14 = year => `Soma do preço contratual (precoContratual) dos contratos do ficheiro de ${year} em que o NIF consta em adjudicatarios (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma vez; com vários adjudicatários, o preço é dividido em partes iguais.`;
export const R14B = year => `Soma do preço contratual (precoContratual) dos contratos do ficheiro de ${year} em que o NIF é o adjudicante (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma vez.`;
const RULE_DIRECT = years => `Contratos dos ficheiros de ${years.join(' e ')} em que o NIF é o adjudicante e que não têm número de acordo-quadro (numAcordoQuadro vazio): os por ajuste direto (tipoprocedimento contém «ajuste direto») sobre todos eles, em número e em preço contratual. Os contratos ao abrigo de acordo-quadro ficam de fora do numerador e do denominador. Um idcontrato repetido conta uma vez.`;
const RULE_DIRECT_SUP = years => `Contratos dos ficheiros de ${years.join(' e ')} em que o NIF consta em adjudicatarios e que não têm número de acordo-quadro (numAcordoQuadro vazio): os por ajuste direto (tipoprocedimento contém «ajuste direto») sobre todos eles, em número e em preço contratual (com vários adjudicatários, a parte de cada um). Os contratos ao abrigo de acordo-quadro ficam de fora do numerador e do denominador. Um idcontrato repetido conta uma vez.`;
const RULE_GROUNDS = (years, top) => `Contratos por ajuste direto dos ficheiros de ${years.join(' e ')} em que o NIF é o adjudicante, sem número de acordo-quadro, agrupados pelo texto exato do campo fundamentacao (sem alterações; vazio = «Sem fundamento indicado»). Os ${top} textos com mais contratos (empate: mais euros, depois ordem alfabética); os restantes numa linha. A soma dá o total de contratos por ajuste direto.`;
const RULE_MOD = 'Modificações deste contrato no ficheiro de modificações contratuais (modcontrats) do ano do contrato. Preço após a última modificação = modifContratoPrecoAlterado da última (maior modifContratoData; empate: maior modifDataPublicacao, depois maior preço): o novo preço total, não a diferença. Fundamento = modifContratoFundamento da última, sem alterações.';
export const NO_GROUND = 'Sem fundamento indicado';
const priceOnly = AWARD_CRITERIA.find(c => c.key === 'price');
const RULE_CRITERION = years => `Contratos dos ficheiros de ${years.join(' e ')} em que o NIF é o adjudicante, adjudicados em concurso: sem «ajuste direto» no tipoprocedimento, sem número de acordo-quadro (numAcordoQuadro vazio) e sem ser «Contratação excluída», isenção dos setores especiais ou «Ao abrigo de acordo-quadro». Soma do preço contratual dos adjudicados só pelo preço ou custo (critério ${priceOnly.values.map(v => `«${v}»`).join(' ou ')}; em contratos por lotes, todos os lotes que indicam critério têm de o dar) sobre a dos que indicam um critério; os sem critério e os lotes com critérios diferentes ficam de fora. Um idcontrato repetido conta uma vez.`;
const RULE_TERMINATED = (years, side, top) => `Contratos dos ficheiros de ${years.join(' e ')} em que o NIF ${side === 'buyer' ? 'é o adjudicante' : 'consta em adjudicatarios'} e cujo tipo de fim (tipoFimContrato) é ${TERMINATION_TERMS.map(t => `«${t}»`).join(', ')}: contados por termo, como o ficheiro o escreve${side === 'buyer' ? '' : ' (com vários adjudicatários, o valor é a parte de cada um)'}. Listam-se os ${top} de maior preço contratual em que todas as partes são empresas ou organismos. Um idcontrato repetido conta uma vez.`;
const RULE_SMALL = (years, limit) => `Contratos dos ficheiros de ${years.join(' e ')} em que o NIF é o adjudicante e cujo preço contratual (precoContratual) é inferior a ${limit.toLocaleString('pt-PT')} €, sobre todos os contratos do adjudicante. Um idcontrato repetido conta uma vez.`;

/** Keeps the n biggest contracts in `list` (R16: amount, then id). */
function keepBiggest(list, d, n) {
  if (list.length >= n && byAmountThenId(d, list.at(-1)) >= 0) return;
  list.push(d); list.sort(byAmountThenId);
  if (list.length > n) list.pop();
}

/** A counterpart seen in a year (for the per-year count of distinct counterparts). */
const seen = (side, year, nif) => (side.cpYear.get(year) ?? side.cpYear.set(year, new Set()).get(year)).add(nif);
const newSide = () => ({ perYear: new Map(), cp: new Map(), cpYear: new Map(), tops: [], recent: [], nonFramework: 0, direct: 0, nonFrameworkEuros: 0, directEuros: 0, all: 0, small: 0, grounds: new Map(), cats: new Map(),
  criterion: { contracts: 0, euros: 0, price: 0, priceEuros: 0 }, terminated: new Map(), terminatedTop: [] });
const bump = (map, key, contracts, euros) => { const e = map.get(key) ?? { contracts: 0, euros: 0 }; e.contracts += contracts; e.euros += euros; map.set(key, e); };

export class EntityCollector {
  /**
   * @param {object} o
   * @param {Set<string>} o.takedown NIFs removed on request (R19)
   * @param {{codes: Record<string,string>}} o.cpvNames
   * @param {number[]} o.years the years the pages cover (2025, 2026)
   * @param {number} o.asOfDay day number of the newest file
   */
  constructor({ takedown = new Set(), cpvNames, years, asOfDay }) {
    this.takedown = takedown; this.cpvNames = cpvNames; this.years = years; this.asOfDay = asOfDay;
    this.recs = new Map();          // pageable NIF → { names, sup, buy, self }
    this.pageable = new Map();      // NIF → bool (cache of the check digit)
    this.yearTotal = new Map();     // year → euros of every deduplicated contract
    this.noBuyerNif = new Map();    // year → euros of contracts without a buyer NIF
    this.noSupplier = new Map();    // year → euros of contracts with no supplier at all
    this.buyerNonPage = new Map();  // year → euros bought by a NIF outside the page ranges (or invalid)
    this.supplierNonPage = new Map(); // year → supplier shares of NIFs outside the page ranges (or invalid)
    this.supplierNoNif = new Map(); // year → supplier shares of suppliers with no NIF
  }

  ok(nif) { let v = this.pageable.get(nif); if (v === undefined) { v = isPageableNif(nif); this.pageable.set(nif, v); } return v; }
  rec(nif) { let r = this.recs.get(nif); if (!r) this.recs.set(nif, r = { names: new Map(), sup: null, buy: null, self: 0 }); return r; }
  nameOf(rec, name) { if (name) rec.names.set(name, (rec.names.get(name) ?? 0) + 1); }

  /** One deduplicated contract (raw object `c`, parsed `row`) of one of the page years. */
  add(c, row) {
    const year = row.year;
    this.yearTotal.set(year, (this.yearTotal.get(year) ?? 0) + row.euros);
    const parties = parseParties(c.adjudicatarios);
    const k = parties.length;
    const share = k ? row.euros / k : row.euros;
    const nifs = parties.filter(p => p.nif).map(p => p.nif);
    if (new Set(nifs).size !== nifs.length) throw new Error(`BASE ${year}: contract ${row.id} repeats a NIF among its suppliers`);
    if (!k) this.noSupplier.set(year, (this.noSupplier.get(year) ?? 0) + row.euros);
    const buyerNif = row.buyer;
    const buyerName = nameAfter(c.adjudicante) || null;
    if (!buyerNif) this.noBuyerNif.set(year, (this.noBuyerNif.get(year) ?? 0) + row.euros);
    else if (!this.ok(buyerNif)) this.buyerNonPage.set(year, (this.buyerNonPage.get(year) ?? 0) + row.euros);
    for (const p of parties) {
      if (!p.nif) this.supplierNoNif.set(year, (this.supplierNoNif.get(year) ?? 0) + share);
      else if (!this.ok(p.nif)) this.supplierNonPage.set(year, (this.supplierNonPage.get(year) ?? 0) + share);
    }

    // Eligible for a list of contracts (R4a): every supplier has a NIF, the NIFs are in company/body ranges, the buyer too.
    const listable = buyerNif && this.ok(buyerNif) && k > 0 && parties.every(p => p.nif && this.ok(p.nif));
    const obj = () => objectText(c);
    const ended = terminationOf(c.tipoFimContrato);
    const detail = (counterpartNif, co) => ({
      id: row.id, year, euros: row.euros, sign: row.sign, published: row.published, proc: row.proc, framework: row.framework ? text(c.numAcordoQuadro) : null,
      cpv8: row.cpv8, c, counterpartNif, co, ended
    });
    // Resolved, revoked, annulled or refused a visa: counted by its official term on every side, listed when the whole contract is listable.
    const terminate = (side, euros, d) => {
      if (!ended || ended === 'unknown') return;
      bump(side.terminated, ended, 1, euros);
      if (d) keepBiggest(side.terminatedTop, d, PAGE_TOP_TERMINATED);
    };

    if (buyerNif && this.ok(buyerNif)) {
      const rec = this.rec(buyerNif); this.nameOf(rec, buyerName);
      const side = rec.buy ?? (rec.buy = newSide());
      bump(side.perYear, year, 1, row.euros);
      side.all++;
      bump(side.cats, row.division ?? '', 1, row.euros);
      if (row.euros < B3_SMALL_EUROS) side.small++;
      if (!row.framework) {
        side.nonFramework++; side.nonFrameworkEuros += row.euros;
        if (row.direct) { side.direct++; side.directEuros += row.euros; bump(side.grounds, text(c.fundamentacao) || NO_GROUND, 1, row.euros); }
        else if (row.competitive && (row.criterion === 'price' || row.criterion === 'multi')) {
          side.criterion.contracts++; side.criterion.euros += row.euros;
          if (row.criterion === 'price') { side.criterion.price++; side.criterion.priceEuros += row.euros; }
        }
      }
      for (const p of k ? parties : [{ nif: null }]) { bump(side.cp, p.nif ?? '', 1, k ? share : row.euros); if (p.nif) seen(side, year, p.nif); }
      const first = listable ? detail([...nifs].sort()[0], k - 1) : null;
      if (first) this.keepTop(side, first, year);
      terminate(side, row.euros, first);
      if (nifs.includes(buyerNif)) rec.self++;
    }
    for (const p of parties) {
      if (!p.nif || !this.ok(p.nif)) continue;
      const rec = this.rec(p.nif); this.nameOf(rec, p.name);
      const side = rec.sup ?? (rec.sup = newSide());
      bump(side.perYear, year, 1, share);
      bump(side.cp, buyerNif ?? '', 1, share);
      if (buyerNif) seen(side, year, buyerNif);
      bump(side.cats, row.division ?? '', 1, share);
      if (!row.framework) { side.nonFramework++; side.nonFrameworkEuros += share; if (row.direct) { side.direct++; side.directEuros += share; } }
      const d = listable ? detail(buyerNif, k - 1) : null;
      if (d) this.keepTop(side, d, year);
      terminate(side, share, d);
    }
  }

  keepTop(side, d, year) {
    const key = { euros: d.euros, id: d.id };
    if (side.tops.length < PAGE_TOP_CONTRACTS || byAmountThenId(key, side.tops.at(-1)) < 0) {
      side.tops.push(d); side.tops.sort(byAmountThenId);
      if (side.tops.length > PAGE_TOP_CONTRACTS) side.tops.pop();
    }
    if (d.published !== null && d.published <= this.asOfDay && d.published >= this.asOfDay - RECENT_DAYS) side.recent.push(d);
  }

  /** The markets (CPV divisions) a side has most euros in: up to 5, by amount (R16: then the code), with the rest counted. */
  topCategories(side) {
    const all = [...side.cats].filter(([d]) => d !== '').sort((a, b) => b[1].euros - a[1].euros || (a[0] < b[0] ? -1 : 1));
    return {
      count: all.length,
      rows: all.slice(0, 5).map(([division, c]) => ({ division, name: this.cpvNames.divisions?.[division] ?? division, contracts: c.contracts, euros: r4(c.euros) }))
    };
  }

  /** The names of every pageable NIF seen (for counterpart lists): most frequent spelling, R3. */
  nameFor(nif) { const r = this.recs.get(nif); return r ? commonName(r.names) : null; }

  /** The ids of NIFs that get a page: pageable, not removed, and at least PAGE_MIN_CONTRACTS contracts (one counted once)
   *  or PAGE_MIN_EUROS on one side (the larger side, so a contract with itself is not counted twice). */
  pageSet() {
    const set = new Set();
    for (const [nif, r] of this.recs) {
      if (this.takedown.has(nif)) continue;
      const n = (r.sup ? [...r.sup.perYear.values()].reduce((s, x) => s + x.contracts, 0) : 0) + (r.buy ? [...r.buy.perYear.values()].reduce((s, x) => s + x.contracts, 0) : 0) - r.self;
      const euros = Math.max(...[r.sup, r.buy].map(side => side ? [...side.perYear.values()].reduce((s, x) => s + x.euros, 0) : 0));
      if (n >= PAGE_MIN_CONTRACTS || euros >= PAGE_MIN_EUROS) set.add(nif);
    }
    return set;
  }

  /**
   * Builds every page. `sourceKeys`: { [year]: keyed receipt id }. `modifications`: { byId: lastModifications() of the page years,
   * keys: { [year]: keyed receipt id of that year's modifications file } }. Throws when a list does not add up (a builder bug).
   */
  finish(sourceKeys, modifications = { byId: new Map(), keys: {} }) {
    this.modifications = modifications;
    const pages = this.pageSet();
    const years = this.years;
    const view = (rec, side, kind) => {
      const total = { contracts: 0, euros: 0 };
      const perYear = years.filter(y => side.perYear.has(y)).map(y => {
        const e = side.perYear.get(y); total.contracts += e.contracts; total.euros += e.euros;
        return { year: y, contracts: e.contracts, euros: r4(e.euros), counterparts: 0, src: { source: `base-${y}`, field: kind === 'supplier' ? 'adjudicatarios, precoContratual' : 'adjudicante, precoContratual', rule: kind === 'supplier' ? R14(y) : R14B(y) } };
      });
      // Counterparts: pageable and not removed → the list; everything else only in the closing lines.
      const listed = [], closing = { belowMinimum: { entities: 0, contracts: 0, euros: 0 }, more: { entities: 0, contracts: 0, euros: 0 }, nonPageRange: { contracts: 0, euros: 0 }, noNifSupplier: { contracts: 0, euros: 0 }, removed: { contracts: 0, euros: 0 } };
      const candidates = [];
      for (const [nif, e] of side.cp) {
        if (nif === '') { const t = kind === 'buyer' ? closing.noNifSupplier : closing.nonPageRange; t.contracts += e.contracts; t.euros += e.euros; }
        else if (this.takedown.has(nif)) { closing.removed.contracts += e.contracts; closing.removed.euros += e.euros; }
        else if (!this.ok(nif)) { closing.nonPageRange.contracts += e.contracts; closing.nonPageRange.euros += e.euros; }
        else candidates.push({ nif, ...e });
      }
      candidates.sort((a, b) => b.euros - a.euros || (a.nif < b.nif ? -1 : 1));
      candidates.forEach((cd, i) => {
        if (i < PAGE_TOP_COUNTERPARTS) listed.push({ nif: cd.nif, name: this.nameFor(cd.nif), linked: pages.has(cd.nif), contracts: cd.contracts, euros: r4(cd.euros) });
        else { const t = pages.has(cd.nif) ? closing.more : closing.belowMinimum; t.entities++; t.contracts += cd.contracts; t.euros += cd.euros; }
      });
      // Distinct counterparts of each year, by the same rule as the list (pageable, not removed).
      for (const y of perYear) y.counterparts = [...(side.cpYear.get(y.year) ?? [])].filter(n => this.ok(n) && !this.takedown.has(n)).length;
      // The list and the closing lines must add up to the side's total.
      const sum = listed.reduce((s, x) => s + x.euros, 0) + closing.belowMinimum.euros + closing.more.euros + closing.nonPageRange.euros + closing.noNifSupplier.euros + closing.removed.euros;
      if (Math.abs(sum - total.euros) > 0.05) throw new Error(`entity ${rec.nif} (${kind}): counterparts add up to ${sum.toFixed(2)}, the total is ${total.euros.toFixed(2)}`);
      const roundLine = l => ({ ...l, euros: r4(l.euros) });
      const out = {
        perYear, counterpartsCount: candidates.length, counterparts: listed,
        closing: { belowMinimum: roundLine(closing.belowMinimum), more: roundLine(closing.more), nonPageRange: roundLine(closing.nonPageRange), noNifSupplier: roundLine(closing.noNifSupplier), removed: roundLine(closing.removed) },
        biggest: side.tops.map(d => this.contractRow(d, pages)),
        directAward: directAward(side, perYear.map(p => p.year), kind),
        topCategories: this.topCategories(side),
        recent: side.recent.sort((a, b) => b.published - a.published || (a.id < b.id ? -1 : 1)).slice(0, RECENT_CAP)
          .map(d => ({ id: d.id, euros: d.euros, published: dayIso(d.published), counterpartNif: d.counterpartNif }))
      };
      const lastYears = perYear.map(p => p.year);
      if (kind === 'buyer') {
        out.noTenderGrounds = groundsOf(side, lastYears);
        out.small = { contracts: side.small, ofContracts: side.all, limit: B3_SMALL_EUROS, src: { source: `base-${lastYears[0]}`, field: 'adjudicante, precoContratual', rule: RULE_SMALL(lastYears, B3_SMALL_EUROS) } };
        const cr = side.criterion;
        if (cr.contracts) out.priceOnly = { contracts: cr.price, ofContracts: cr.contracts, euros: r4(cr.priceEuros), ofEuros: r4(cr.euros), src: { source: `base-${lastYears[0]}`, field: 'adjudicante, tipoprocedimento, numAcordoQuadro, TipoCriterioAdjudicacao, precoContratual', rule: RULE_CRITERION(lastYears) } };
      }
      if (side.terminated.size) {
        const terms = [...side.terminated].map(([term, e]) => ({ term, contracts: e.contracts, euros: r4(e.euros) }))
          .sort((a, b) => b.contracts - a.contracts || b.euros - a.euros || (a.term < b.term ? -1 : 1));
        out.terminated = {
          contracts: terms.reduce((s, t) => s + t.contracts, 0), terms, rows: side.terminatedTop.map(d => this.contractRow(d, pages)),
          src: { source: `base-${lastYears[0]}`, field: `${kind === 'buyer' ? 'adjudicante' : 'adjudicatarios'}, tipoFimContrato, precoContratual`, rule: RULE_TERMINATED(lastYears, kind, PAGE_TOP_TERMINATED) }
        };
      }
      return out;
    };

    const entities = new Map();
    for (const nif of pages) {
      const rec = this.recs.get(nif);
      rec.nif = nif;
      const e = { nif, name: commonName(rec.names) ?? nif, sources: years.map(y => sourceKeys[y]) };
      if (rec.sup) e.supplier = view(rec, rec.sup, 'supplier');
      if (rec.buy) e.buyer = view(rec, rec.buy, 'buyer');
      // The modifications files a page cites, for its JSON download.
      const modYears = new Set([e.supplier, e.buyer].flatMap(v => [...(v?.biggest ?? []), ...(v?.terminated?.rows ?? [])]).filter(r => r.modifications).map(r => r.modifications.year));
      for (const y of [...modYears].sort()) e.sources.push(modifications.keys[y]);
      entities.set(nif, e);
    }
    return { pages: entities, closing: this.accounting(pages) };
  }

  /**
   * Check 7, per year and side: entities + below the minimum + outside the page ranges + no NIF + removed = the year's total
   * (within 1 euro). Throws when it does not: some money is on no list. Returns the figures for derived/index.json.
   */
  accounting(pages) {
    const out = [];
    for (const year of this.years) {
      const total = this.yearTotal.get(year) ?? 0;
      const buyer = { page: 0, belowMinimum: 0, removed: 0, nonPageRange: this.buyerNonPage.get(year) ?? 0, noBuyerNif: this.noBuyerNif.get(year) ?? 0 };
      const supplier = { page: 0, belowMinimum: 0, removed: 0, nonPageRange: this.supplierNonPage.get(year) ?? 0, noNifSupplier: this.supplierNoNif.get(year) ?? 0, noSupplier: this.noSupplier.get(year) ?? 0 };
      for (const [nif, r] of this.recs) {
        const bucket = this.takedown.has(nif) ? 'removed' : pages.has(nif) ? 'page' : 'belowMinimum';
        if (r.buy?.perYear.has(year)) buyer[bucket] += r.buy.perYear.get(year).euros;
        if (r.sup?.perYear.has(year)) supplier[bucket] += r.sup.perYear.get(year).euros;
      }
      for (const [side, v] of [['buyer', buyer], ['supplier', supplier]]) {
        const sum = Object.values(v).reduce((s, x) => s + x, 0);
        if (Math.abs(sum - total) > 1) throw new Error(`BASE ${year}, ${side} side: pages and closing lines add up to ${sum.toFixed(2)}, the year's total is ${total.toFixed(2)}`);
      }
      const round = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, r4(x)]));
      out.push({ year, total: r4(total), buyer: round(buyer), supplier: round(supplier) });
    }
    return out;
  }

  contractRow(d, pages) {
    const o = objectText(d.c);
    const removed = this.takedown.has(d.counterpartNif);
    const row = {
      id: d.id, euros: d.euros, date: d.sign === null ? null : dayIso(d.sign), procedure: d.proc, framework: d.framework,
      cpv8: d.cpv8, cpvName: d.cpv8 ? this.cpvNames.codes[d.cpv8] ?? null : null,
      object: removed ? null : o.text, objectOmitted: removed ? false : o.omitted,
      counterpart: removed
        ? { nif: null, name: null, linked: false, contracts: 1, euros: d.euros, removed: true }
        : { nif: d.counterpartNif, name: this.nameFor(d.counterpartNif), linked: pages.has(d.counterpartNif), contracts: 1, euros: d.euros },
      url: BASE_CONTRACT_URL + d.id
    };
    if (d.co > 0) row.coSuppliers = d.co;
    // The framework's own name (DescrAcordoQuadro, beside its number, dropped when it may name a person) and the tender documents
    // (linkPecasProc): both belong to the contract, so neither stays when the counterpart was removed on request (R19).
    if (!removed) {
      const fw = d.framework ? frameworkNameText(d.c.DescrAcordoQuadro) : null;
      if (fw) row.frameworkName = fw;
      const docs = documentsUrl(d.c.linkPecasProc);
      if (docs) row.documents = docs;
    }
    if (d.ended && d.ended !== 'unknown') row.ended = d.ended;
    const m = this.modifications.byId.get(d.id);
    if (m) {
      row.modifications = {
        count: m.count, initial: d.euros, price: m.last.price, date: m.last.date === null ? null : dayIso(m.last.date),
        ground: text(m.last.ground) || null, year: d.year,
        src: { source: `base-mod-${d.year}`, field: 'idcontrato, modifContratoData, modifDataPublicacao, modifContratoPrecoAlterado, modifContratoFundamento', rule: RULE_MOD }
      };
    }
    return row;
  }
}

/** The direct-award share of one side (buyer: v1; supplier: back with v1.1). */
function directAward(side, years, kind) {
  return {
    contracts: side.direct, ofContracts: side.nonFramework, euros: r4(side.directEuros), ofEuros: r4(side.nonFrameworkEuros),
    share: side.nonFramework ? side.direct / side.nonFramework : 0,
    src: kind === 'buyer'
      ? { source: `base-${years[0]}`, field: 'adjudicante, tipoprocedimento, numAcordoQuadro, precoContratual', rule: RULE_DIRECT(years) }
      : { source: `base-${years[0]}`, field: 'adjudicatarios, tipoprocedimento, numAcordoQuadro, precoContratual', rule: RULE_DIRECT_SUP(years) }
  };
}

/** D3.4 «Porque sem concurso»: a buyer's direct awards by the exact text of their legal ground. Throws if they do not add up. */
export function groundsOf(side, years) {
  const all = [...side.grounds].map(([t, e]) => ({ text: t, contracts: e.contracts, euros: e.euros }))
    .sort((a, b) => b.contracts - a.contracts || b.euros - a.euros || (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));
  const rows = all.slice(0, PAGE_TOP_GROUNDS).map(g => ({ ...g, euros: r4(g.euros) }));
  const rest = all.slice(PAGE_TOP_GROUNDS);
  const others = { kinds: rest.length, contracts: rest.reduce((s, g) => s + g.contracts, 0), euros: r4(rest.reduce((s, g) => s + g.euros, 0)) };
  const n = rows.reduce((s, g) => s + g.contracts, 0) + others.contracts;
  if (n !== side.direct) throw new Error(`grounds add up to ${n} contracts, the direct awards are ${side.direct}`);
  return { rows, others, src: { source: `base-${years[0]}`, field: 'adjudicante, tipoprocedimento, numAcordoQuadro, fundamentacao, precoContratual', rule: RULE_GROUNDS(years, PAGE_TOP_GROUNDS) } };
}

/** Stop check 4: a page whose most frequent name looks like a person's (2–5 capitalised words, no organisation marker). */
export function personShaped(name) {
  const stripped = text(name).replace(/\b(lda|s\.?a\.?|unipessoal|crl|eip|epe?|sgps)\b\.?/gi, ' ').replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = stripped.split(' ').filter(Boolean);
  if (words.length < 2 || words.length > 5) return false;
  const particle = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
  if (!words.every(w => particle.has(w) || /^[A-ZÀ-Ú][a-zà-ú]+$/.test(w))) return false;
  // "contains none of" the markers: a substring, so "Construções" or "Casas" are organisations too.
  const lower = text(name).toLowerCase(); // the markers include the legal forms themselves: "Almeida Ferrão, Lda" is a company
  return !ORG_MARKERS.some(m => lower.includes(m));
}

export { normaliseName, STOP, DAY_MS };
