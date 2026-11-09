/**
 * barometro.mjs — relator.pt
 *
 * The Barómetro figures (docs/build-spec-dinheiro.md §7 M1): market-wide counts and shares from the compact rows of
 * lib/base.mjs. Pure: rows in, figures out, so tools/test can check each one on invented rows. Every figure carries
 * the rule that reproduces it from the zip (R14); the caller adds the receipt of the zip each year came from.
 *
 * Nothing here ranks or orders a named body or company, and nothing states a cause.
 */
import {
  AWARD_CRITERIA, B11_LAG_DAYS, B12_FIRST_WITHIN_DAYS, B14_CLOSE_LATE_DAYS, B12_TERM_DOUBLE, B13_BUCKETS, B14_TERM_MAX_DAYS, B14_YEARS_SHOWN,
  B1_BAND_PERCENT, B1_LEVELS, B1_HEADLINE_LEVEL, B1_STABLE_RATIO, B2_CATEGORIES, B3_GIANT_EUROS, B3_SMALL_EUROS,
  B4_FACTOR, B4_MIN_CONTRACTS, B4_MIN_YEARS, B4_YEARS, B6_MATURE_FROM, B6_MATURE_LAG_DAYS, B6_MIN_EUROS,
  B6_SUCCESSOR_WINDOW_DAYS, B10_MODIFICATION_EXCEEDS_FACTOR, MIN_PROCEDURES_PERCENT, N_CELL, PAGE_YEARS, PROCEDURE_FAMILIES, TYPE_SERVICES
} from './constants.mjs';
import { cents, isPageableNif, isoDay, lastModifications, monthOfDay, parseDay, percentile, round2, successorOf, text, yearOfDay } from './base.mjs';

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const divisionName = (names, d) => names.divisions[d] ?? `Divisão CPV ${d}`;
/** A reference to one zip's figure: the page turns each into a receipt line. */
const ref = (year, field, rule) => ({ source: `base-${year}`, field, rule, year });
/** «de 2022 a 2026» / «de 2025»: the files a rule speaks of. */
const fromTo = years => (years.length > 1 ? `de ${years[0]} a ${years.at(-1)}` : `de ${years[0]}`);

/* ------------------------------------------------------------------ *
 * B1 — the wall at 20 mil euros
 * ------------------------------------------------------------------ */
export function b1(rowsByYear, years) {
  const rule = `Contratos com preço contratual (precoContratual) em [95%·L, L[ («abaixo») e em [L, 105%·L[ («acima») de cada valor L, por família de procedimento (ajuste direto = tipoprocedimento contém «ajuste direto»; consulta prévia = contém «consulta prévia»; concurso = começa por «concurso»), por ano do ficheiro. Contam todos os tipos de contrato e os contratos ao abrigo de acordo-quadro. Um idcontrato repetido conta uma vez.`;
  const lo = 100 - B1_BAND_PERCENT, hi = 100 + B1_BAND_PERCENT;
  const values = [];
  for (const year of years) {
    const cnt = new Map(); // `${family}|${level}` → [below, above]
    for (const r of rowsByYear.get(year) ?? []) {
      const c = cents(r.euros);
      for (const level of B1_LEVELS) {
        const L = level * 100;
        // cents against whole-number multiples of L: no float in the band edges
        const below = c * 100 >= lo * L && c * 100 < 100 * L, above = c * 100 >= 100 * L && c * 100 < hi * L;
        if (!below && !above) continue;
        for (const f of PROCEDURE_FAMILIES) {
          if (r.family !== f.key) continue;
          const k = `${f.key}|${level}`;
          const e = cnt.get(k) ?? [0, 0];
          e[below ? 0 : 1]++;
          cnt.set(k, e);
        }
      }
    }
    for (const f of PROCEDURE_FAMILIES) for (const level of B1_LEVELS) {
      const [below, above] = cnt.get(`${f.key}|${level}`) ?? [0, 0];
      values.push({ year, family: f.key, level, below, above });
    }
  }
  const head = values.filter(v => v.family === 'direct' && v.level === B1_HEADLINE_LEVEL);
  const ratios = head.map(v => (v.above ? v.below / v.above : Infinity));
  return {
    id: 'B1', rule, years, levels: B1_LEVELS, families: PROCEDURE_FAMILIES.map(f => ({ key: f.key, label: f.label })),
    values, headline: { level: B1_HEADLINE_LEVEL, family: 'direct', ratioMin: round2(Math.min(...ratios)), ratioMax: round2(Math.max(...ratios)), stable: ratios.every(r => r >= B1_STABLE_RATIO) },
    src: years.map(y => ref(y, 'precoContratual, tipoprocedimento', rule))
  };
}

/* ------------------------------------------------------------------ *
 * B2 — direct awards: contracts vs euros, frameworks left out (R9)
 * ------------------------------------------------------------------ */
export function b2(rowsByYear, years) {
  const rule = 'Por tipo de contrato (tipoContrato, partes separadas por vírgula; um contrato com duas partes conta em ambas): contratos sem número de acordo-quadro (numAcordoQuadro vazio) e, entre eles, os por ajuste direto (tipoprocedimento contém «ajuste direto»), em número e em preço contratual. Os contratos ao abrigo de acordo-quadro ficam de fora do numerador e do denominador. Um idcontrato repetido conta uma vez.';
  const values = [];
  for (const year of years) for (const cat of B2_CATEGORIES) {
    let n = 0, direct = 0, euros = 0, directEuros = 0;
    for (const r of rowsByYear.get(year) ?? []) {
      if (r.framework || !r.types.includes(cat.part)) continue;
      n++; euros += r.euros;
      if (r.direct) { direct++; directEuros += r.euros; }
    }
    values.push({ year, category: cat.key, label: cat.label, n, direct, euros: round2(euros), directEuros: round2(directEuros) });
  }
  return { id: 'B2', rule, years, values, src: years.map(y => ref(y, 'tipoContrato, tipoprocedimento, numAcordoQuadro, precoContratual', rule)) };
}

/* ------------------------------------------------------------------ *
 * B3 — long tail and giants
 * ------------------------------------------------------------------ */
export function b3(rowsByYear, years) {
  const rule = `Contratos com preço contratual (precoContratual) abaixo de ${B3_SMALL_EUROS.toLocaleString('pt-PT')} € e de ${B3_GIANT_EUROS.toLocaleString('pt-PT')} € ou mais, em número e em soma de preço, sobre todos os contratos do ficheiro do ano. Um idcontrato repetido conta uma vez.`;
  const values = years.map(year => {
    const v = { year, contracts: 0, euros: 0, small: 0, smallEuros: 0, giant: 0, giantEuros: 0 };
    for (const r of rowsByYear.get(year) ?? []) {
      v.contracts++; v.euros += r.euros;
      if (r.euros < B3_SMALL_EUROS) { v.small++; v.smallEuros += r.euros; }
      if (r.euros >= B3_GIANT_EUROS) { v.giant++; v.giantEuros += r.euros; }
    }
    return { ...v, euros: round2(v.euros), smallEuros: round2(v.smallEuros), giantEuros: round2(v.giantEuros) };
  });
  return { id: 'B3', rule, years, values, small: B3_SMALL_EUROS, giant: B3_GIANT_EUROS, src: years.map(y => ref(y, 'precoContratual', rule)) };
}

/* ------------------------------------------------------------------ *
 * B4 — seasonality by category
 * ------------------------------------------------------------------ */
export function b4(rowsByYear, names) {
  const years = B4_YEARS;
  const rule = `Mês da data de celebração (dataCelebracaoContrato) dos contratos cujo ano de celebração é o do ficheiro, por divisão CPV (2 primeiros dígitos do código CPV). Um ano conta se a divisão tem pelo menos ${B4_MIN_CONTRACTS.toLocaleString('pt-PT')} contratos nele. Mostra-se uma divisão e um mês quando esse mês tem pelo menos 1,5 vezes um mês médio (12,5% dos contratos do ano) em pelo menos ${B4_MIN_YEARS} dos ${years.length} anos completos ${years[0]}–${years.at(-1)}. Um idcontrato repetido conta uma vez.`;
  const perYear = new Map(); // year → division → [12 counts]
  for (const year of years) {
    const m = new Map();
    for (const r of rowsByYear.get(year) ?? []) {
      if (r.sign === null || yearOfDay(r.sign) !== year || !r.division) continue;
      const a = m.get(r.division) ?? Array(12).fill(0);
      a[monthOfDay(r.sign) - 1]++;
      m.set(r.division, a);
    }
    perYear.set(year, m);
  }
  const divisions = [...new Set(years.flatMap(y => [...perYear.get(y).keys()]))].sort(byKey);
  const rows = [];
  for (const d of divisions) for (let month = 1; month <= 12; month++) {
    const counted = [];
    for (const year of years) {
      const a = perYear.get(year).get(d);
      const total = a ? a.reduce((s, x) => s + x, 0) : 0;
      if (total >= B4_MIN_CONTRACTS) counted.push({ year, n: total, monthN: a[month - 1], hit: a[month - 1] * 12 * B4_FACTOR.den >= B4_FACTOR.num * total });
    }
    if (counted.filter(c => c.hit).length < B4_MIN_YEARS) continue;
    rows.push({
      division: d, name: divisionName(names, d), month,
      years: years.map(year => { const a = perYear.get(year).get(d); const total = a ? a.reduce((s, x) => s + x, 0) : 0; return { year, n: total, monthN: a ? a[month - 1] : 0, counted: total >= B4_MIN_CONTRACTS }; })
    });
  }
  return { id: 'B4', rule, years, rows, src: years.map(y => ref(y, 'dataCelebracaoContrato, cpv', rule)) };
}

/* ------------------------------------------------------------------ *
 * B6 — market openness: do services contracts get a successor?
 * ------------------------------------------------------------------ */
export function b6(rowsByYear, names, asOfDay) {
  const rule = `Contratos de serviços (tipoContrato contém «Aquisição de serviços») de pelo menos ${B6_MIN_EUROS.toLocaleString('pt-PT')} €, com um adjudicatário com NIF de empresa ou entidade pública, código CPV de 8 dígitos específico (não só a divisão) e fim previsto (data de celebração + prazoExecucao) entre ${B6_MATURE_FROM} e ${B6_MATURE_LAG_DAYS} dias antes da data dos dados. Sucessor: outro contrato do mesmo adjudicante e do mesmo código CPV de 8 dígitos, de outro procedimento (idprocedimento), celebrado depois do fim previsto e até ${B6_SUCCESSOR_WINDOW_DAYS} dias depois dele (o mais antigo). «Mesmo fornecedor»: o sucessor tem pelo menos um adjudicatário com o mesmo NIF. Só se mostram categorias com pelo menos ${N_CELL} contratos. Um idcontrato repetido conta uma vez.`;
  const index = new Map(); // buyer|cpv8 → candidates
  const all = [...rowsByYear.keys()].sort();
  for (const y of all) for (const r of rowsByYear.get(y)) {
    if (!r.buyer || !r.cpv8 || r.sign === null) continue;
    const k = `${r.buyer}|${r.cpv8}`;
    let a = index.get(k); if (!a) index.set(k, a = []);
    a.push({ id: r.id, sign: r.sign, procId: r.procId, suppliers: r.supplierNifs, family: r.family });
  }
  const from = isoDay(B6_MATURE_FROM), until = asOfDay - B6_MATURE_LAG_DAYS;
  const cell = () => ({ leads: 0, withSuccessor: 0, sameSupplier: 0, firstOpenless: 0 });
  const byDivision = new Map(), byCode = new Map(); let total = cell();
  const bump = (c, lead, succ) => {
    c.leads++;
    if (lead.family === 'consulta' || lead.family === 'direct') c.firstOpenless++;
    if (succ) { c.withSuccessor++; if (succ.suppliers.some(s => lead.suppliers.includes(s))) c.sameSupplier++; }
  };
  for (const y of all) for (const r of rowsByYear.get(y)) {
    if (!r.types.includes(TYPE_SERVICES) || r.euros < B6_MIN_EUROS || !r.cpv8 || r.bare || !r.buyer || r.end === null || r.sign === null) continue;
    if (!r.supplierNifs.some(isPageableNif) || r.end < from || r.end > until) continue;
    const lead = { id: r.id, sign: r.sign, procId: r.procId, suppliers: r.supplierNifs, family: r.family };
    const succ = successorOf(lead, index.get(`${r.buyer}|${r.cpv8}`) ?? [], { after: r.end, until: r.end + B6_SUCCESSOR_WINDOW_DAYS });
    bump(total, lead, succ);
    for (const [map, key] of [[byDivision, r.division], [byCode, r.cpv8]]) { const c = map.get(key) ?? cell(); bump(c, lead, succ); map.set(key, c); }
  }
  const out = (map, label) => [...map].filter(([, c]) => c.leads >= N_CELL).sort((a, b) => byKey(a[0], b[0])).map(([key, c]) => ({ key, name: label(key), ...c }));
  return {
    id: 'B6', rule, asOf: undefined, years: all, total,
    divisions: out(byDivision, d => divisionName(names, d)), codes: out(byCode, c => names.codes[c] ?? `Código CPV ${c}`),
    src: all.map(y => ref(y, 'tipoContrato, precoContratual, cpv, adjudicante, adjudicatarios, dataCelebracaoContrato, prazoExecucao, idprocedimento, tipoprocedimento', rule))
  };
}

/* ------------------------------------------------------------------ *
 * B7 — procedures with exactly one bidder (R10)
 * ------------------------------------------------------------------ */
export function b7(rowsByYear, names, years) {
  const rule = `Um procedimento é um idprocedimento. Os concorrentes de um procedimento são a união dos NIF (9 dígitos) da lista concorrentes dos seus contratos sem ajuste direto; um procedimento sem nenhum NIF na lista não conta. «Um só concorrente» = a união tem exatamente 1 NIF. O procedimento conta no ano do ficheiro e na divisão CPV do seu contrato de maior preço (empate: o código mais baixo). Só se mostra a percentagem com pelo menos ${MIN_PROCEDURES_PERCENT} procedimentos.`;
  const procs = new Map();
  for (const y of [...rowsByYear.keys()].sort()) for (const r of rowsByYear.get(y)) {
    if (r.direct || !r.procId || !r.bidders.length) continue;
    const p = procs.get(r.procId) ?? { bidders: new Set(), euros: -1, division: null, year: y };
    for (const b of r.bidders) p.bidders.add(b);
    if (r.euros > p.euros || (r.euros === p.euros && r.division !== null && (p.division === null || r.division < p.division))) { p.euros = r.euros; p.division = r.division; p.year = y; }
    procs.set(r.procId, p);
  }
  const cells = new Map(); // `${year}|${division}` → [procedures, single]
  for (const p of procs.values()) {
    if (!years.includes(p.year)) continue;
    for (const key of [`${p.year}|*`, ...(p.division ? [`${p.year}|${p.division}`] : [])]) {
      const c = cells.get(key) ?? [0, 0];
      c[0]++; if (p.bidders.size === 1) c[1]++;
      cells.set(key, c);
    }
  }
  const values = [...cells].map(([k, [procedures, single]]) => { const [year, division] = k.split('|'); return { year: Number(year), division, name: division === '*' ? 'Todas as divisões' : divisionName(names, division), procedures, single }; })
    .sort((a, b) => a.year - b.year || byKey(a.division, b.division));
  return { id: 'B7', rule, years, minProcedures: MIN_PROCEDURES_PERCENT, values, src: years.map(y => ref(y, 'idprocedimento, concorrentes, tipoprocedimento, cpv, precoContratual', rule)) };
}

/* ------------------------------------------------------------------ *
 * B8 / B9 — time to decide and publish; framework, centralised, eco (by CPV division; the SIOE cut waits for D-1)
 * ------------------------------------------------------------------ */
export function b8(rowsByYear, names) {
  const years = PAGE_YEARS;
  const rule = `Dias entre a decisão de adjudicação (dataDecisaoAdjudicacao) e a celebração (dataCelebracaoContrato), e entre a celebração e a publicação (dataPublicacao), por divisão CPV. Só contratos com as duas datas e diferença não negativa; mediana e percentil 90 pelo método do posto mais próximo (valor na posição ⌈p·N⌉ da lista ordenada). Ficheiros de ${years.join(' e ')}. Só se mostram categorias com pelo menos ${N_CELL} contratos.`;
  const cells = new Map();
  const add = (key, d, p) => { const c = cells.get(key) ?? { decide: [], publish: [] }; if (d !== null) c.decide.push(d); if (p !== null) c.publish.push(p); cells.set(key, c); };
  for (const y of years) for (const r of rowsByYear.get(y) ?? []) {
    const d = r.decided !== null && r.sign !== null && r.sign - r.decided >= 0 ? r.sign - r.decided : null;
    const p = r.published !== null && r.sign !== null && r.published - r.sign >= 0 ? r.published - r.sign : null;
    add('*', d, p); if (r.division) add(r.division, d, p);
  }
  const sum = a => { a.sort((x, y) => x - y); return { n: a.length, median: percentile(a, 0.5), p90: percentile(a, 0.9) }; };
  const values = [...cells].map(([k, c]) => ({ division: k, name: k === '*' ? 'Todas as divisões' : divisionName(names, k), decide: sum(c.decide), publish: sum(c.publish) }))
    .filter(v => v.decide.n >= N_CELL || v.publish.n >= N_CELL).sort((a, b) => byKey(a.division, b.division));
  return { id: 'B8', rule, years, minN: N_CELL, values, src: years.map(y => ref(y, 'dataDecisaoAdjudicacao, dataCelebracaoContrato, dataPublicacao, cpv', rule)) };
}

export function b9(rowsByYear, names) {
  const years = PAGE_YEARS;
  const rule = `Parte dos contratos com número de acordo-quadro (numAcordoQuadro), com procedimento centralizado (ProcedimentoCentralizado = «Sim») e com critérios ecológicos (ContratEcologico = «Sim»), por divisão CPV. Ficheiros de ${years.join(' e ')}. Só se mostram categorias com pelo menos ${N_CELL} contratos. Um idcontrato repetido conta uma vez.`;
  const cells = new Map();
  for (const y of years) for (const r of rowsByYear.get(y) ?? []) {
    for (const k of ['*', ...(r.division ? [r.division] : [])]) {
      const c = cells.get(k) ?? { n: 0, framework: 0, centralised: 0, eco: 0 };
      c.n++; if (r.framework) c.framework++; if (r.centralised) c.centralised++; if (r.eco) c.eco++;
      cells.set(k, c);
    }
  }
  const values = [...cells].filter(([, c]) => c.n >= N_CELL).map(([k, c]) => ({ division: k, name: k === '*' ? 'Todas as divisões' : divisionName(names, k), ...c })).sort((a, b) => byKey(a.division, b.division));
  return { id: 'B9', rule, years, minN: N_CELL, values, src: years.map(y => ref(y, 'numAcordoQuadro, ProcedimentoCentralizado, ContratEcologico, cpv', rule)) };
}

/* ------------------------------------------------------------------ *
 * B10 — why contracts are modified
 * ------------------------------------------------------------------ */
/**
 * `mods`: Map(year → modification rows { id, ground, price, date, published }) by the contract's year; `originals`:
 * Map(year → Map(idcontrato → original precoContratual)).
 */
export function b10(mods, originals, years) {
  const rule = `Modificações dos ficheiros de modificações contratuais (modcontrats) ${fromTo(years)}, cada contrato pelo seu ano (o do ficheiro de contratos); os contratos mais antigos estão em regra terminados, os recentes ainda podem vir a ser modificados. Última modificação de um contrato = a de maior modifContratoData (empate: maior modifDataPublicacao, depois maior preço); modifContratoPrecoAlterado é o novo preço total, não a diferença. «Acima do original» = estritamente maior que o precoContratual do contrato; «acima de +50%» = estritamente maior que 1,5 vezes. Fundamento = o texto exato de modifContratoFundamento, contado por linha de modificação. Só contratos com preço original positivo no ficheiro de contratos.`;
  const values = [], grounds = [];
  for (const year of years) {
    const orig = originals.get(year) ?? new Map();
    const list = mods.get(year) ?? [];
    const g = new Map(); const rows = list.length;
    for (const m of list) { const t = text(m.ground) || 'Sem fundamento indicado'; g.set(t, (g.get(t) ?? 0) + 1); }
    let withMod = 0, exceeds = 0, exceedsEuros = 0, above50 = 0, atLeast50 = 0, exactly50 = 0;
    for (const [id, { last: m }] of lastModifications(list)) {
      const o = orig.get(id);
      if (o === undefined || !(o > 0) || typeof m.price !== 'number') continue;
      withMod++;
      const oc = cents(o), mc = cents(m.price);
      if (mc > oc) { exceeds++; exceedsEuros += (mc - oc) / 100; }
      if (mc * B10_MODIFICATION_EXCEEDS_FACTOR.den > oc * B10_MODIFICATION_EXCEEDS_FACTOR.num) above50++;
      if (mc * B10_MODIFICATION_EXCEEDS_FACTOR.den >= oc * B10_MODIFICATION_EXCEEDS_FACTOR.num) atLeast50++;
      if (mc * B10_MODIFICATION_EXCEEDS_FACTOR.den === oc * B10_MODIFICATION_EXCEEDS_FACTOR.num) exactly50++;
    }
    values.push({ year, rows, withMod, exceeds, exceedsEuros: round2(exceedsEuros), above50, atLeast50, exactly50 });
    grounds.push({ year, rows, grounds: [...g].sort((a, b) => b[1] - a[1] || byKey(a[0], b[0])).map(([text, n]) => ({ text, rows: n })) });
  }
  return { id: 'B10', rule, years, values, grounds, src: years.map(y => ({ source: `base-mod-${y}`, field: 'idcontrato, modifContratoFundamento, modifContratoData, modifContratoPrecoAlterado', rule, year: y })) };
}

/* ------------------------------------------------------------------ *
 * B11 — publication: how much arrives after the year closes, and after the planned end
 * (docs/build-spec-dinheiro-addendum-b11-b14.md)
 * ------------------------------------------------------------------ */
export function b11(rowsByYear, names, years, currentYear) {
  const rule = `Contratos do ficheiro do ano com data de publicação (dataPublicacao). «Publicado depois do fim do ano» = dataPublicacao posterior a 31 de dezembro do ano do ficheiro (não se calcula para o ano em curso). Dias de publicação = dataPublicacao − dataCelebracaoContrato, só com diferença não negativa; mediana, percentil 75 e percentil 90 pelo método do posto mais próximo; «depois de ${B11_LAG_DAYS} dias» = diferença estritamente maior. «Publicado depois do fim previsto» = dataPublicacao posterior ao fim previsto (data de celebração + prazoExecucao, só com prazo positivo). Preço = precoContratual completo. Só se mostram categorias com pelo menos ${N_CELL} contratos. Contratos que nunca foram publicados não constam do ficheiro. Um idcontrato repetido conta uma vez.`;
  const values = years.map(year => {
    const rows = rowsByYear.get(year) ?? [];
    const partYear = year === currentYear;
    const v = { year, partYear, contracts: 0, euros: 0, noPublished: 0, afterYear: { n: 0, euros: 0 }, afterEnd: { n: 0, euros: 0, of: 0 }, negative: 0 };
    const lags = [], div = new Map();
    for (const r of rows) {
      if (r.published === null) { v.noPublished++; continue; }
      v.contracts++; v.euros += r.euros;
      const late = !partYear && yearOfDay(r.published) > year;
      if (late) { v.afterYear.n++; v.afterYear.euros += r.euros; }
      if (r.division) {
        const d = div.get(r.division) ?? { contracts: 0, late: 0, lateEuros: 0 };
        d.contracts++; if (late) { d.late++; d.lateEuros += r.euros; }
        div.set(r.division, d);
      }
      if (r.sign !== null) { if (r.published - r.sign >= 0) lags.push(r.published - r.sign); else v.negative++; }
      if (r.end !== null) { v.afterEnd.of++; if (r.published > r.end) { v.afterEnd.n++; v.afterEnd.euros += r.euros; } }
    }
    lags.sort((a, b) => a - b);
    return {
      ...v, euros: round2(v.euros), afterYear: { ...v.afterYear, euros: round2(v.afterYear.euros) }, afterEnd: { ...v.afterEnd, euros: round2(v.afterEnd.euros) },
      lag: { n: lags.length, median: percentile(lags, 0.5), p75: percentile(lags, 0.75), p90: percentile(lags, 0.9), over: lags.filter(d => d > B11_LAG_DAYS).length },
      divisions: partYear ? [] : [...div].filter(([, d]) => d.contracts >= N_CELL).sort((a, b) => byKey(a[0], b[0]))
        .map(([division, d]) => ({ division, name: divisionName(names, division), contracts: d.contracts, late: d.late, lateEuros: round2(d.lateEuros) }))
    };
  });
  return { id: 'B11', rule, years, lagDays: B11_LAG_DAYS, minN: N_CELL, values, src: years.map(y => ref(y, 'dataPublicacao, dataCelebracaoContrato, prazoExecucao, precoContratual, cpv', rule)) };
}

/* ------------------------------------------------------------------ *
 * B12 — modifications over time: when the first one comes, and whether the term changed
 * ------------------------------------------------------------------ */
/** `mods`: Map(year → rows { id, date, term, published, price, ground }) by the contract's year. */
export function b12(mods, rowsByYear, years) {
  const rule = `Contratos com modificação nos ficheiros de modificações contratuais (modcontrats) ${fromTo(years)}, cada um pelo ano do contrato, ligados ao ficheiro de contratos desse ano pelo idcontrato; os contratos mais antigos estão em regra terminados, os recentes ainda podem vir a ser modificados. Primeira modificação = a de menor modifContratoData; dias = essa data − dataCelebracaoContrato (diferença negativa conta à parte). «Até ${B12_FIRST_WITHIN_DAYS} dias» = diferença entre 0 e ${B12_FIRST_WITHIN_DAYS}. Prazo: modifPrazoExecucao é o novo prazo total, em dias; compara-se o da última modificação (maior modifContratoData; empate: maior modifDataPublicacao, depois maior preço) com o prazoExecucao do contrato, só com prazo inicial positivo: «superior» = estritamente maior, «mais do dobro» = estritamente maior que ${B12_TERM_DOUBLE.num} vezes o inicial. Por família de procedimento e por tipo de contrato; só se mostram cortes com pelo menos ${N_CELL} contratos.`;
  const cells = (r) => ['*', `family:${r.family}`, ...B2_CATEGORIES.filter(c => r.types.includes(c.part)).map(c => `type:${c.key}`)];
  const labelOf = key => key === '*' ? 'Todos os contratos' : key.startsWith('family:') ? (PROCEDURE_FAMILIES.find(f => f.key === key.slice(7))?.label ?? 'Outros procedimentos') : B2_CATEGORIES.find(c => c.key === key.slice(5))?.label ?? key;
  const values = years.map(year => {
    const byId = new Map((rowsByYear.get(year) ?? []).map(r => [r.id, r]));
    const list = mods.get(year) ?? [];
    const first = new Map();
    let unmatched = 0;
    for (const m of list) {
      if (m.date === null) continue;
      const cur = first.get(m.id);
      if (cur === undefined || m.date < cur) first.set(m.id, m.date);
    }
    const last = lastModifications(list);
    const cs = new Map(); let negative = 0, noDate = 0;
    for (const [id, { last: l }] of last) {
      const r = byId.get(id);
      if (!r) { unmatched++; continue; }
      const f = first.get(id);
      const timed = r.sign !== null && f !== undefined;
      if (!timed) noDate++;
      const days = timed ? f - r.sign : null;
      if (days !== null && days < 0) negative++;
      const termOk = r.term !== null && typeof l.term === 'number' && l.term > 0;
      for (const k of cells(r)) {
        const c = cs.get(k) ?? { contracts: 0, days: [], within: 0, termWith: 0, termLonger: 0, termDouble: 0 };
        c.contracts++;
        if (days !== null && days >= 0) { c.days.push(days); if (days <= B12_FIRST_WITHIN_DAYS) c.within++; }
        if (termOk) { c.termWith++; if (l.term > r.term) c.termLonger++; if (l.term * B12_TERM_DOUBLE.den > r.term * B12_TERM_DOUBLE.num) c.termDouble++; }
        cs.set(k, c);
      }
    }
    const out = [...cs].filter(([k, c]) => k === '*' || c.contracts >= N_CELL).sort((a, b) => (a[0] === '*' ? -1 : b[0] === '*' ? 1 : byKey(a[0], b[0])))
      .map(([key, c]) => { c.days.sort((a, b) => a - b); return { key, label: labelOf(key), contracts: c.contracts, timed: c.days.length, within: c.within, median: percentile(c.days, 0.5), p75: percentile(c.days, 0.75), termWith: c.termWith, termLonger: c.termLonger, termDouble: c.termDouble }; });
    return { year, withMod: last.size, unmatched, negative, noDate, cells: out };
  });
  return { id: 'B12', rule, years, within: B12_FIRST_WITHIN_DAYS, minN: N_CELL, values, src: years.map(y => ({ source: `base-mod-${y}`, field: 'idcontrato, modifContratoData, modifPrazoExecucao, modifDataPublicacao, modifContratoPrecoAlterado', rule, year: y })) };
}

/* ------------------------------------------------------------------ *
 * B13 — price against the base price, by number of listed bidders
 * ------------------------------------------------------------------ */
export function b13(rowsByYear, names, years) {
  const rule = `Procedimentos (idprocedimento) com exatamente um contrato nos ficheiros lidos, que não são ajuste direto, sem número de acordo-quadro, sem texto em Lotes, com preço base do procedimento (precoBaseProcedimento) positivo e com pelo menos um NIF na lista de concorrentes. Concorrentes = NIF distintos (9 dígitos) da lista concorrentes. Desconto = (precoBaseProcedimento − precoContratual) ÷ precoBaseProcedimento; mediana e percentis 25 e 75 pelo método do posto mais próximo. «Pelo preço base» = preços iguais ao cêntimo; contratos com preço acima do preço base contam à parte e não entram no desconto. Só se mostram cortes por divisão CPV com pelo menos ${N_CELL} procedimentos.`;
  const procCount = new Map();
  for (const rows of rowsByYear.values()) for (const r of rows) if (r.procId) procCount.set(r.procId, (procCount.get(r.procId) ?? 0) + 1);
  const bucketOf = n => B13_BUCKETS.find(b => n >= b.min && n <= b.max).key;
  const cells = new Map(); // `${year}|${division}|${bucket}`
  const pop = new Map(years.map(y => [y, { singleProcedures: 0, withBase: 0, used: 0 }]));
  for (const year of years) for (const r of rowsByYear.get(year) ?? []) {
    if (r.direct || r.framework || r.lots || !r.procId || procCount.get(r.procId) !== 1) continue;
    const p = pop.get(year); p.singleProcedures++;
    if (r.base === null) continue;
    p.withBase++;
    if (!r.bidders.length) continue;
    p.used++;
    const bc = cents(r.base), pc = cents(r.euros), b = bucketOf(r.bidders.length);
    for (const d of ['*', ...(r.division ? [r.division] : [])]) {
      const k = `${year}|${d}|${b}`;
      const c = cells.get(k) ?? { n: 0, atBase: 0, above: 0, discounts: [] };
      if (pc > bc) c.above++; else { c.n++; if (pc === bc) c.atBase++; c.discounts.push((bc - pc) / bc); }
      cells.set(k, c);
    }
  }
  const r4 = v => (v === null ? null : Math.round(v * 10000) / 10000);
  const values = [...cells].map(([k, c]) => {
    const [year, division, bucket] = k.split('|');
    c.discounts.sort((a, b) => a - b);
    return { year: Number(year), division, bucket, n: c.n, atBase: c.atBase, above: c.above, median: r4(percentile(c.discounts, 0.5)), p25: r4(percentile(c.discounts, 0.25)), p75: r4(percentile(c.discounts, 0.75)) };
  }).filter(v => v.division === '*' || v.n >= N_CELL).sort((a, b) => a.year - b.year || byKey(a.division, b.division) || byKey(a.bucket, b.bucket));
  const divisions = Object.fromEntries([...new Set(values.map(v => v.division))].filter(d => d !== '*').map(d => [d, divisionName(names, d)]));
  return { id: 'B13', rule, years, minN: N_CELL, buckets: B13_BUCKETS.map(({ key, label }) => ({ key, label })), population: years.map(y => ({ year: y, ...pop.get(y) })), divisions, values,
    src: years.map(y => ref(y, 'precoBaseProcedimento, precoContratual, concorrentes, idprocedimento, tipoprocedimento, numAcordoQuadro, Lotes', rule)) };
}

/* ------------------------------------------------------------------ *
 * B14 — already contracted: planned ends by year
 * ------------------------------------------------------------------ */
export function b14(rowsByYear, names, asOfDay) {
  const rule = `Contratos dos ficheiros de ${[...rowsByYear.keys()].sort()[0]} a ${[...rowsByYear.keys()].sort().at(-1)} (os celebrados antes não são lidos). Fim previsto = data de celebração + prazoExecucao em dias, só com prazo positivo. Ano do fim previsto = ano dessa data, para fins posteriores à data dos dados. Soma do preço contratual (precoContratual) completo de cada contrato; é o preço total do contrato, não o que será gasto nesse ano. Contratos sem prazo positivo ou sem data de celebração, com fim previsto já passado ou com prazo superior a ${B14_TERM_MAX_DAYS.toLocaleString('pt-PT')} dias contam em linhas à parte. Só se mostram categorias com pelo menos ${N_CELL} contratos com fim previsto futuro. Um idcontrato repetido conta uma vez.`;
  const asOfYear = yearOfDay(asOfDay);
  const last = asOfYear + B14_YEARS_SHOWN;
  const yearsList = Array.from({ length: B14_YEARS_SHOWN + 1 }, (_, i) => asOfYear + i);
  const mk = () => ({ contracts: 0, euros: 0, ended: { n: 0, euros: 0 }, noTerm: { n: 0, euros: 0 }, implausible: { n: 0, euros: 0 }, future: { n: 0, euros: 0 }, byYear: new Map(), later: { n: 0, euros: 0 } });
  const cells = new Map();
  const bump = (o, e) => { o.n++; o.euros += e; };
  for (const rows of rowsByYear.values()) for (const r of rows) {
    const keys = ['*', ...(r.division ? [`div:${r.division}`] : []), ...B2_CATEGORIES.filter(c => r.types.includes(c.part)).map(c => `type:${c.key}`)];
    for (const k of keys) {
      const c = cells.get(k) ?? cells.set(k, mk()).get(k);
      c.contracts++; c.euros += r.euros;
      if (r.sign === null || r.term === null) bump(c.noTerm, r.euros);
      else if (r.term > B14_TERM_MAX_DAYS) bump(c.implausible, r.euros);
      else if (r.sign + r.term < asOfDay) bump(c.ended, r.euros);
      else {
        bump(c.future, r.euros);
        const y = yearOfDay(r.sign + r.term);
        if (y > last) bump(c.later, r.euros);
        else { const e = c.byYear.get(y) ?? { n: 0, euros: 0 }; bump(e, r.euros); c.byYear.set(y, e); }
      }
    }
  }
  const r2 = o => ({ n: o.n, euros: round2(o.euros) });
  const shape = (key, label, c) => ({ key, label, contracts: c.contracts, euros: round2(c.euros), ended: r2(c.ended), noTerm: r2(c.noTerm), implausible: r2(c.implausible), future: r2(c.future), later: r2(c.later),
    byYear: yearsList.map(y => ({ year: y, ...r2(c.byYear.get(y) ?? { n: 0, euros: 0 }) })) });
  const cellList = [...cells].filter(([k, c]) => k === '*' || c.future.n >= N_CELL).sort((a, b) => (a[0] === '*' ? -1 : b[0] === '*' ? 1 : byKey(a[0], b[0])))
    .map(([k, c]) => shape(k, k === '*' ? 'Todos os contratos' : k.startsWith('div:') ? divisionName(names, k.slice(4)) : B2_CATEGORIES.find(x => x.key === k.slice(5))?.label ?? k, c));
  const closes = b14Closes(rowsByYear, asOfDay);
  return { id: 'B14', rule, years: [...rowsByYear.keys()].sort(), asOfYear, termMaxDays: B14_TERM_MAX_DAYS, minN: N_CELL, cells: cellList, closes,
    src: [...rowsByYear.keys()].sort().map(y => ref(y, 'precoContratual, dataCelebracaoContrato, prazoExecucao, cpv, tipoContrato', rule)) };
}

/**
 * B14, the other side of a planned end: the close a contract reports (dataFechoContrato) against its planned end (R7), per file year.
 * Most contracts report none, so the share that do is part of the figure. Every contract with a planned end is in exactly one line:
 * no close, a close before signing or after the data's date (counted apart), before the planned end, within 30 days after it, later.
 */
export function b14Closes(rowsByYear, asOfDay) {
  const years = [...rowsByYear.keys()].sort();
  const rule = `Contratos dos ficheiros ${fromTo(years)} com fim previsto (data de celebração + prazoExecucao em dias, prazo positivo até ${B14_TERM_MAX_DAYS.toLocaleString('pt-PT')} dias), por ano do ficheiro. Fecho indicado = data de fecho do contrato (dataFechoContrato), quando o ficheiro a traz. Diferença = data de fecho − fim previsto, em dias: «antes do fim previsto» = negativa; «até ${B14_CLOSE_LATE_DAYS} dias depois» = entre 0 e ${B14_CLOSE_LATE_DAYS}; «mais de ${B14_CLOSE_LATE_DAYS} dias depois» = maior; mediana pelo método do posto mais próximo. Datas de fecho anteriores à celebração ou posteriores à data dos dados contam à parte. A maioria dos contratos não indica data de fecho: as contas descrevem só os que a indicam. Um idcontrato repetido conta uma vez.`;
  const values = years.map(year => {
    const v = { year, withEnd: 0, reported: 0, apart: 0, before: 0, within: 0, after: 0 };
    const diffs = [];
    for (const r of rowsByYear.get(year)) {
      if (r.sign === null || r.term === null || r.term > B14_TERM_MAX_DAYS) continue;
      v.withEnd++;
      if (r.closed === null) continue;
      v.reported++;
      if (r.closed < r.sign || r.closed > asOfDay) { v.apart++; continue; }
      const d = r.closed - (r.sign + r.term);
      diffs.push(d);
      if (d < 0) v.before++; else if (d <= B14_CLOSE_LATE_DAYS) v.within++; else v.after++;
    }
    diffs.sort((a, b) => a - b);
    return { ...v, median: percentile(diffs, 0.5) };
  });
  return { rule, lateDays: B14_CLOSE_LATE_DAYS, values, src: years.map(y => ref(y, 'dataFechoContrato, dataCelebracaoContrato, prazoExecucao', rule)) };
}

/* ------------------------------------------------------------------ *
 * B16 — how the winner was chosen: price alone or several factors
 * ------------------------------------------------------------------ */
export function b16(rowsByYear, names, years) {
  const label = k => AWARD_CRITERIA.find(c => c.key === k);
  const rule = `Contratos adjudicados em concurso: sem «ajuste direto» no tipoprocedimento, sem número de acordo-quadro (numAcordoQuadro vazio) e sem ser «Contratação excluída», isenção dos setores especiais ou «Ao abrigo de acordo-quadro» (não são concursos); pelo critério de adjudicação (TipoCriterioAdjudicacao, ou, nos ficheiros de novembro de 2026 em diante, o critério de cada lote), as duas modalidades do art. 74.º do Código dos Contratos Públicos: «${label('price').label}» = ${label('price').values.map(v => `«${v}»`).join(' ou ')}; «${label('multi').label}» = ${label('multi').values.map(v => `«${v}»`).join(' ou ')}. Em número e em soma do preço contratual (precoContratual), por ano do ficheiro e por divisão CPV (2 primeiros dígitos do código CPV); um contrato por lotes conta numa modalidade se todos os lotes que indicam critério a dão; se os lotes divergem, conta à parte («lotes com critérios diferentes»), como os contratos sem critério indicado. Só se mostram categorias com pelo menos ${N_CELL} contratos. Um idcontrato repetido conta uma vez.`;
  const cells = new Map(); // `${year}|${division}` → counts
  const mk = () => ({ contracts: 0, euros: 0, price: { n: 0, euros: 0 }, multi: { n: 0, euros: 0 }, none: { n: 0, euros: 0 }, mixed: { n: 0, euros: 0 } });
  for (const year of years) for (const r of rowsByYear.get(year) ?? []) {
    if (!r.competitive) continue;
    for (const d of ['*', ...(r.division ? [r.division] : [])]) {
      const k = `${year}|${d}`;
      const c = cells.get(k) ?? cells.set(k, mk()).get(k);
      c.contracts++; c.euros += r.euros;
      const line = r.criterion === 'price' || r.criterion === 'multi' ? c[r.criterion] : r.criterion === 'mixed' ? c.mixed : c.none;
      line.n++; line.euros += r.euros;
    }
  }
  const r2 = o => ({ n: o.n, euros: round2(o.euros) });
  const values = [...cells].filter(([k, c]) => k.endsWith('|*') || c.contracts >= N_CELL).map(([k, c]) => {
    const [year, division] = k.split('|');
    return { year: Number(year), division, name: division === '*' ? 'Todas as divisões' : divisionName(names, division), contracts: c.contracts, euros: round2(c.euros), price: r2(c.price), multi: r2(c.multi), none: r2(c.none), mixed: r2(c.mixed) };
  }).sort((a, b) => a.year - b.year || byKey(a.division, b.division));
  return { id: 'B16', rule, years, minN: N_CELL, criteria: AWARD_CRITERIA.map(({ key, label }) => ({ key, label })), values,
    src: years.map(y => ref(y, 'TipoCriterioAdjudicacao (Lotes[].criterioAdjudicacaoTipo), tipoprocedimento, numAcordoQuadro, precoContratual, cpv', rule)) };
}

export { parseDay };
