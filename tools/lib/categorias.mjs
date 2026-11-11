/**
 * categorias.mjs — relator.pt
 *
 * One page per market: a CPV division (the first two digits of the contract's CPV code, with its official name). What the State
 * spent there each year, how much of it without a tender, how much of it went to the few companies that received the most, how
 * much went to the same buyer and supplier again and again, the companies and bodies on each side by amount, and the biggest
 * contracts. Every rate sits beside the median of all divisions, so a reader sees whether a market is ordinary or not.
 *
 * Divisions may be ordered by a rate (they are markets, not named bodies); companies and bodies only ever by amount (R16), and
 * only those with a company or body NIF (R4) and not removed on request (R19): a person or a removed NIF is never named, their euros stay in the totals.
 */
import {
  B1_BAND_PERCENT, B1_HEADLINE_LEVEL, B3_SMALL_EUROS, CATEGORY_BIGGEST, CATEGORY_REPEAT_PAIR, CATEGORY_TOP, CATEGORY_TOP_SHARE_N,
  CATEGORY_YEAR, DISPLAY_YEARS, N_CELL
} from './constants.mjs';
import { byAmountThenId, cents, dayIso, isPageableNif, nameAfter, objectText, parseParties, percentile, round2 } from './base.mjs';

/** The flow: how many buyers of the year are named (enough that 30 of them depend on a ministry: Ministérios draws 10, 20 or 30), and how many sellers of each (2, then 3). */
const FLOW_BUYERS = 60, FLOW_SELLERS = 3;
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const lvl = B1_HEADLINE_LEVEL.toLocaleString('pt-PT');

export const CATEGORY_RULES = {
  totals: 'Contratos de cada ficheiro anual por divisão CPV (os 2 primeiros dígitos do código cpv; o nome é o da lista oficial de códigos CPV): número de contratos e soma do preço contratual (precoContratual). Um idcontrato repetido conta uma vez; um contrato sem código CPV não entra em nenhuma divisão.',
  direct: 'Contratos por ajuste direto (tipoprocedimento contém «ajuste direto») sobre os contratos da divisão sem número de acordo-quadro (numAcordoQuadro vazio), em número e em valor, como no Barómetro (B2): os contratos ao abrigo de acordo-quadro ficam fora do numerador e do denominador.',
  small: `Contratos com preço contratual inferior a ${B3_SMALL_EUROS.toLocaleString('pt-PT')} € sobre todos os contratos da divisão.`,
  wall: `Contratos por ajuste direto com preço em [${100 - B1_BAND_PERCENT}%·${lvl} €, ${lvl} €[ («logo abaixo») e em [${lvl} €, ${100 + B1_BAND_PERCENT}%·${lvl} €[ («logo acima»), como na parede dos 20 mil do Barómetro (B1).`,
  top: `Soma do preço contratual por NIF de adjudicatário (com vários adjudicatários, o preço é dividido em partes iguais) e por NIF de adjudicante, no ficheiro de ${CATEGORY_YEAR}. Só se nomeiam empresas e organismos (NIF começado por 5, 6, 71, 72, 98 ou 99), por ordem de valor; o valor de pessoas singulares e de adjudicatários sem NIF fica nos totais.`,
  topShare: `Parte do valor da divisão em ${CATEGORY_YEAR} recebida pelas ${CATEGORY_TOP_SHARE_N} empresas ou organismos que mais receberam nela. Só se mostra com pelo menos ${N_CELL} contratos.`,
  pairs: `Parte do valor da divisão em ${CATEGORY_YEAR} em contratos entre um adjudicante e um adjudicatário que celebraram entre si pelo menos ${CATEGORY_REPEAT_PAIR} contratos dessa divisão nesse ano (pares pelo NIF). Só se mostra com pelo menos ${N_CELL} contratos.`,
  flow: `Para onde vai o dinheiro dos contratos de ${CATEGORY_YEAR}: os ${FLOW_BUYERS} adjudicantes com mais valor (soma do preço contratual de todos os seus contratos do ano, com ou sem código CPV) e, de cada um, os ${FLOW_SELLERS} adjudicatários que mais receberam dele (preço dividido em partes iguais entre adjudicatários). O resto de cada adjudicante vai para «Outros fornecedores»; os restantes adjudicantes ficam fora do desenho, que diz quanto do total os adjudicantes nomeados somam. Só se nomeiam empresas e organismos (R4, R19), por ordem de valor.`,
  biggest: `Os ${CATEGORY_BIGGEST} contratos de maior preço contratual da divisão em ${CATEGORY_YEAR} (empate: idcontrato mais baixo) cujo adjudicante e todos os adjudicatários são empresas ou organismos com NIF; o objeto é o do contrato, omitido quando pode conter dados pessoais.`
};

const newCell = () => ({ contracts: 0, euros: 0, direct: 0, directEuros: 0, ofContracts: 0, ofEuros: 0, small: 0 });

export class CategoryCollector {
  /** `years`: the files whose totals are kept (DISPLAY_YEARS); `year`: the one the lists speak of (CATEGORY_YEAR); `takedown`: NIFs removed on request (R19). */
  constructor({ years = DISPLAY_YEARS, year = CATEGORY_YEAR, takedown = new Set() } = {}) {
    this.years = years;
    this.year = year;
    this.named = nif => !!nif && isPageableNif(nif) && !takedown.has(nif);
    this.cells = new Map();   // `${year}|${division}` and `${year}|*` → totals
    this.divs = new Map();    // division → headline-year lists
    this.flowBuyers = new Map(); // headline year, every contract: buyer → { contracts, euros }
    this.flowPairs = new Map();  // buyer → seller → { contracts, euros }
  }

  div(d) {
    let x = this.divs.get(d);
    if (!x) this.divs.set(d, x = { suppliers: new Map(), allSuppliers: new Set(), buyers: new Map(), pairs: new Map(), wall: [0, 0], biggest: [] });
    return x;
  }

  /** Every deduplicated contract of every year read (raw object `c`, compact `row` of lib/base.mjs). */
  add(c, row) {
    if (!this.years.includes(row.year)) return;
    const e = Number(row.euros) || 0;
    for (const key of [`${row.year}|*`, ...(row.division ? [`${row.year}|${row.division}`] : [])]) {
      const t = this.cells.get(key) ?? this.cells.set(key, newCell()).get(key);
      t.contracts++; t.euros += e;
      // R9: contracts under a framework agreement leave both sides of the direct-award share.
      if (!row.framework) { t.ofContracts++; t.ofEuros += e; if (row.direct) { t.direct++; t.directEuros += e; } }
      if (e < B3_SMALL_EUROS) t.small++;
    }
    if (row.year !== this.year) return;
    const parties = parseParties(c.adjudicatarios);
    const share = parties.length ? e / parties.length : 0;
    if (row.buyer) {
      bump(this.flowBuyers, row.buyer, e);
      const m = this.flowPairs.get(row.buyer) ?? this.flowPairs.set(row.buyer, new Map()).get(row.buyer);
      for (const p of parties) if (p.nif) bump(m, p.nif, share);
    }
    if (!row.division) return;
    const x = this.div(row.division);
    if (row.direct) {
      const ec = cents(e), l = cents(B1_HEADLINE_LEVEL);
      if (ec >= l * (100 - B1_BAND_PERCENT) / 100 && ec < l) x.wall[0]++;
      else if (ec >= l && ec < l * (100 + B1_BAND_PERCENT) / 100) x.wall[1]++;
    }
    for (const p of parties) {
      if (!p.nif) continue;
      x.allSuppliers.add(p.nif);
      if (this.named(p.nif)) bump(x.suppliers, p.nif, share);
      if (row.buyer) bump(x.pairs, `${row.buyer}|${p.nif}`, share);
    }
    if (row.buyer) bump(x.buyers, row.buyer, e);
    // R4, R19: a listed contract names its buyer and every holder, so all of them must be companies or bodies, none removed.
    if (this.named(row.buyer) && parties.length && parties.every(p => this.named(p.nif))) {
      const key = { euros: e, id: row.id };
      if (x.biggest.length < CATEGORY_BIGGEST || byAmountThenId(key, x.biggest.at(-1)) < 0) {
        const o = objectText(c);
        x.biggest.push({ id: row.id, euros: e, buyer: row.buyer, buyerName: nameAfter(c.adjudicante), holders: parties.map(p => ({ nif: p.nif, name: p.name })),
          procedure: row.proc, date: row.sign === null ? null : dayIso(row.sign), object: o.text, objectOmitted: o.omitted });
        x.biggest.sort(byAmountThenId);
        if (x.biggest.length > CATEGORY_BIGGEST) x.biggest.pop();
      }
    }
  }

  /**
   * `nameFor(nif)` / `hasPage(nif)`: what the entity pages say (most frequent spelling, R3); `cpvNames.divisions`: the official names.
   * Returns { year, years, total, divisions, distribution }: divisions by code (a neutral order; the page sorts).
   */
  finish({ nameFor = () => null, hasPage = () => false, cpvNames = { divisions: {} } } = {}) {
    const party = (nif, fallback) => ({ nif, name: nameFor(nif) ?? fallback ?? nif, linked: hasPage(nif) });
    const totals = key => this.years.map(y => ({ year: y, ...rounded(this.cells.get(`${y}|${key}`) ?? newCell()) }));
    const codes = [...new Set([...this.cells.keys()].map(k => k.split('|')[1]).filter(d => d !== '*'))].sort(byKey);
    const divisions = codes.map(d => {
      const x = this.divs.get(d) ?? this.div(d);
      const head = this.cells.get(`${this.year}|${d}`) ?? newCell();
      const enough = head.contracts >= N_CELL;
      const sup = [...x.suppliers].sort(byValueThenNif);
      const topShare = enough && head.euros > 0 ? round2(100 * sup.slice(0, CATEGORY_TOP_SHARE_N).reduce((s, [, v]) => s + v.euros, 0) / head.euros) : null;
      const repeat = [...x.pairs.values()].filter(v => v.contracts >= CATEGORY_REPEAT_PAIR).reduce((s, v) => s + v.euros, 0);
      const listed = sup.slice(0, CATEGORY_TOP);
      const named = listed.reduce((s, [, v]) => s + v.euros, 0);
      return {
        division: d, name: cpvNames.divisions[d] ?? `Divisão CPV ${d}`,
        years: totals(d),
        suppliers: x.allSuppliers.size, buyers: x.buyers.size,
        topShare, pairsShare: enough && head.euros > 0 ? round2(100 * repeat / head.euros) : null,
        wall: { below: x.wall[0], above: x.wall[1] },
        topSuppliers: listed.map(([nif, v]) => ({ ...party(nif), contracts: v.contracts, euros: round2(v.euros) })),
        otherSuppliers: { count: Math.max(0, x.allSuppliers.size - listed.length), euros: round2(Math.max(0, head.euros - named)) },
        topBuyers: [...x.buyers].filter(([nif]) => this.named(nif)).sort(byValueThenNif).slice(0, CATEGORY_TOP).map(([nif, v]) => ({ ...party(nif), contracts: v.contracts, euros: round2(v.euros) })),
        biggest: x.biggest.map(b => ({
          id: b.id, euros: round2(b.euros), procedure: b.procedure, date: b.date, object: b.object, objectOmitted: b.objectOmitted,
          buyer: party(b.buyer, b.buyerName), holders: b.holders.map(h => party(h.nif, h.name))
        }))
      };
    });
    return { year: this.year, years: this.years, total: totals('*'), divisions, distribution: distributionOf(divisions, this.year), flow: this.flowOf(party) };
  }

  /**
   * The hub's "Para onde vai o dinheiro": the year's biggest named buyers by amount, each with its biggest named sellers; what they
   * do not hold stays as euros (the page draws it as grey "Todos os outros" nodes), so every node is a whole total.
   */
  flowOf(party) {
    const all = this.cells.get(`${this.year}|*`) ?? newCell();
    const top = [...this.flowBuyers].filter(([nif]) => this.named(nif)).sort(byValueThenNif).slice(0, FLOW_BUYERS);
    const buyers = top.map(([nif, v]) => {
      const pairs = this.flowPairs.get(nif) ?? new Map();
      const sellers = [...pairs].filter(([s]) => this.named(s)).sort(byValueThenNif).slice(0, FLOW_SELLERS);
      const named = sellers.reduce((t, [, x]) => t + x.euros, 0);
      return { ...party(nif), contracts: v.contracts, euros: round2(v.euros),
        sellers: sellers.map(([s, x]) => ({ ...party(s), contracts: x.contracts, euros: round2(x.euros) })),
        others: { count: Math.max(0, pairs.size - sellers.length), euros: round2(Math.max(0, v.euros - named)) } };
    });
    const held = top.reduce((t, [, v]) => t + v.euros, 0);
    return { year: this.year, contracts: all.contracts, euros: round2(all.euros), buyers,
      others: { count: Math.max(0, this.flowBuyers.size - top.length), euros: round2(Math.max(0, all.euros - held)) } };
  }
}

function bump(map, key, euros) {
  const v = map.get(key) ?? map.set(key, { contracts: 0, euros: 0 }).get(key);
  v.contracts++; v.euros += euros;
}
const byValueThenNif = (a, b) => b[1].euros - a[1].euros || byKey(a[0], b[0]);
const rounded = t => ({ ...t, euros: round2(t.euros), directEuros: round2(t.directEuros), ofEuros: round2(t.ofEuros) });

/** The p50 of each rate across the divisions that have enough contracts: the "mediana das categorias" beside each figure. */
export function distributionOf(divisions, year) {
  const of = f => {
    const v = divisions.map(f).filter(x => x !== null && Number.isFinite(x)).sort((a, b) => a - b);
    return { n: v.length, p50: v.length ? round2(percentile(v, 0.5)) : null };
  };
  const head = d => d.years.find(y => y.year === year);
  const prev = d => d.years.find(y => y.year === year - 1);
  return {
    directShare: of(d => { const h = head(d); return h && h.ofContracts >= N_CELL ? 100 * h.direct / h.ofContracts : null; }),
    topShare: of(d => d.topShare),
    pairsShare: of(d => d.pairsShare),
    growth: of(d => { const h = head(d), p = prev(d); return h && p && h.contracts >= N_CELL && p.contracts >= N_CELL && p.euros > 0 ? 100 * (h.euros / p.euros - 1) : null; })
  };
}

/**
 * One contract total per year across the Finanças screens: Categorias' national total of a year must equal the year total the
 * entity accounting closes on (derived/index.json `accounting[].total`, the figure of the hub and Concorrência B3), to the euro, and both
 * files must carry the same BASE data day (one run, one file). Returns the problems; derived.mjs stops on any.
 */
export function totalsDisagree(catTotal, accounting, catAsOf, indexAsOf) {
  const problems = [];
  if (catAsOf !== indexAsOf) problems.push(`categorias asOf ${catAsOf} ≠ index asOf ${indexAsOf}`);
  for (const a of accounting) {
    const c = catTotal.find(t => t.year === a.year);
    if (c && Math.abs(c.euros - a.total) > 1) problems.push(`categorias total ≠ accounting total for ${a.year}: ${c.euros.toFixed(2)} vs ${a.total.toFixed(2)}`);
  }
  return problems;
}
