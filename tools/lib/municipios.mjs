/**
 * municipios.mjs — relator.pt
 *
 * The Raio-X do município (docs/build-spec-dinheiro.md §7 M5): for each of the 308 municípios (the SIOE list, joined to BASE
 * by NIF only), what it bought in 2025 and 2026, placed beside the p10 / p50 / p90 of all municípios. No rank, no ordering by a
 * metric, no colour. Supplier concentration and single-bidder share are left out on purpose (accusation-prone, noisy).
 */
import { B3_SMALL_EUROS, MIN_CONTRACTS_FEW, PAGE_YEARS } from './constants.mjs';
import { percentile, round2 } from './base.mjs';

const RULE = {
  contracts: 'Contratos dos ficheiros de {years} em que o NIF do município é o adjudicante (o número de 9 dígitos antes de « - »). Um idcontrato repetido conta uma vez.',
  categories: 'Soma do preço contratual (precoContratual) por divisão CPV (2 primeiros dígitos do código CPV) dos contratos do município; as 5 divisões de maior valor, com o nome da lista oficial de códigos CPV.',
  small: `Contratos do município com preço contratual inferior a ${B3_SMALL_EUROS.toLocaleString('pt-PT')} € sobre todos os contratos do município.`,
  direct: 'Contratos do município por ajuste direto (tipoprocedimento contém «ajuste direto») sobre todos os contratos do município sem número de acordo-quadro (numAcordoQuadro vazio); os contratos ao abrigo de acordo-quadro ficam de fora do numerador e do denominador.',
  publish: 'Dias entre a celebração (dataCelebracaoContrato) e a publicação (dataPublicacao); só contratos com as duas datas e diferença não negativa; mediana pelo método do posto mais próximo.'
};
const years = () => PAGE_YEARS.join(' e ');
const ref = (field, rule) => PAGE_YEARS.map(y => ({ source: `base-${y}`, field, rule: rule.replace('{years}', years()), year: y }));

/**
 * @param {{nif: string, name: string}[]} municipalities from SIOE
 * @param {Map<number, object[]>} rowsByYear compact rows of lib/base.mjs
 * @param {{divisions: Record<string,string>}} cpvNames
 * @param {(nif: string) => string | null} nameFor the BASE spelling of a name (most frequent), when there is one
 */
export function buildMunicipios(municipalities, rowsByYear, cpvNames, nameFor = () => null) {
  const byNif = new Map(municipalities.map(m => [m.nif, { nif: m.nif, name: nameFor(m.nif) ?? m.name, contracts: 0, euros: 0, divisions: new Map(), small: 0, nonFramework: 0, direct: 0, lag: [] }]));
  for (const y of PAGE_YEARS) for (const r of rowsByYear.get(y) ?? []) {
    const m = r.buyer && byNif.get(r.buyer);
    if (!m) continue;
    m.contracts++; m.euros += r.euros;
    if (r.division) m.divisions.set(r.division, (m.divisions.get(r.division) ?? 0) + r.euros);
    if (r.euros < B3_SMALL_EUROS) m.small++;
    if (!r.framework) { m.nonFramework++; if (r.direct) m.direct++; }
    if (r.published !== null && r.sign !== null && r.published - r.sign >= 0) m.lag.push(r.published - r.sign);
  }
  const list = [...byNif.values()].sort((a, b) => (a.nif < b.nif ? -1 : 1));
  const pct = (a, b) => (b ? (100 * a) / b : null);
  const metrics = list.map(m => ({
    m, small: pct(m.small, m.contracts), direct: pct(m.direct, m.nonFramework),
    lag: (m.lag.sort((a, b) => a - b), percentile(m.lag, 0.5))
  }));
  const spread = key => {
    const v = metrics.map(x => x[key]).filter(x => x !== null).sort((a, b) => a - b);
    return { p10: percentile(v, 0.1), p50: percentile(v, 0.5), p90: percentile(v, 0.9) };
  };
  const dist = { smallShare: spread('small'), directShare: spread('direct'), publishDays: spread('lag') };
  const metric = (value, d) => ({ value: value === null ? null : round2(value), ...d });
  const municipios = metrics.map(({ m, small, direct, lag }) => ({
    nif: m.nif, name: m.name, contracts: m.contracts, euros: round2(m.euros), few: m.contracts < MIN_CONTRACTS_FEW,
    topCategories: [...m.divisions].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(([d, e]) => ({ division: d, name: cpvNames.divisions[d] ?? `Divisão CPV ${d}`, euros: round2(e) })),
    smallShare: metric(small, dist.smallShare),
    directShare: { ...metric(direct, dist.directShare), of: m.nonFramework },
    publishDays: metric(lag, dist.publishDays),
    src: [...ref('adjudicante', RULE.contracts), ...ref('cpv, precoContratual', RULE.categories), ...ref('precoContratual', RULE.small), ...ref('tipoprocedimento, numAcordoQuadro', RULE.direct), ...ref('dataCelebracaoContrato, dataPublicacao', RULE.publish)]
  }));
  return { municipios, distribution: dist };
}
