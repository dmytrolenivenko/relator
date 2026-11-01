/**
 * perfis.mjs — relator.pt
 *
 * What a bidder weighs up beside each contract of the Agenda (agenda/perfis.json), for every buyer and holder that appears in it:
 *  - the buyer's TYPE, from the SIOE subsector CODE (never its text) and, for health, the ministry SIOE writes;
 *  - the buyer's HISTORY: how its contracts of the display years were awarded (tender, invitation, direct award, other);
 *  - the holder's VOLUME: how many public contracts it holds in those years and their value (a joint contract's price split
 *    equally, as on the entity pages). This is volume of public contracts, not company size: BASE and SIOE carry no size.
 * Facts only, counted from the same rows as everything else (an idcontrato counts once a year); no score, no label of good or bad.
 * A NIF removed on request (R19) has no profile.
 */
import { cents } from './base.mjs';
import { isEnded, liveFirst } from './sioe.mjs';

/** The filter's buckets, in the order shown. */
export const BUYER_TYPES = [
  { key: 'mun', label: 'Administração local (SIOE)' },
  { key: 'fre', label: 'Freguesia' },
  { key: 'saude', label: 'Saúde (Ministério da Saúde)' },
  { key: 'est', label: 'Administração central e regional (SIOE)' },
  { key: 'emp', label: 'Setor empresarial público (SIOE)' },
  { key: 'out', label: 'Fora do SIOE' }
];

/** Subsector code prefixes (the part of «S131322 - Administração Local / Municipios» before « - »), first match wins. */
const BY_CODE = [
  ['S11001', 'emp'], ['S1212', 'emp'], ['S12345', 'emp'],
  ['S131323', 'fre'],
  ['S131322', 'mun'], ['S131324', 'mun'], ['S131325', 'mun'],
  ['S13111', 'est'], ['S13112', 'est'], ['S13113', 'est'], ['S1314', 'est'],
  // The autonomous regions' own government bodies and autonomous funds (S131311RAA/RAM, S131312RAA/RAM in the SIOE export).
  ['S131311', 'est'], ['S131312', 'est']
];
const HEALTH = /^Ministério da Saúde/i;
/** procedureFamily → position in a buyer's counts (the Agenda's kinds, shifted by one: 0 is the total). */
const FAMILY = { concurso: 1, consulta: 2, direct: 3 };

export const PROFILE_RULES = {
  type: 'Tipo do comprador, como o SIOE (DGAEP) o classifica: o código do «Subsetor Contas Nacionais», pelo NIPC igual ao NIF do adjudicante. Administração local: municípios, serviços autónomos autárquicos e instituições sem fim lucrativo da administração autárquica (entre elas as associações e comunidades intermunicipais); Freguesia; Administração central e regional: Estado, institutos, fundos e regiões autónomas; Setor empresarial público: sociedades não financeiras do setor público, incluindo as empresas municipais; Saúde: quando o SIOE indica o Ministério da Saúde. Sem correspondência no SIOE (empresas e escolas privadas, cooperativas, misericórdias, associações, centros de investigação, ordens profissionais, entre outros): Fora do SIOE.',
  history: 'Como o comprador atribuiu todos os seus contratos, de qualquer tipo e valor, nos ficheiros de {years}, por número: concurso, ajuste direto e outros (consulta prévia, acordos-quadro e outros procedimentos), pelo tipo de procedimento. O mesmo contrato conta uma vez. Só se mostra a percentagem com pelo menos {min} contratos.',
  volume: 'Contratos de que o fornecedor é adjudicatário nos ficheiros de {years}, de qualquer tipo, e a soma do preço contratual, repartido por igual quando há vários adjudicatários. É volume de contratos públicos, não a dimensão da empresa: nenhum ficheiro oficial aberto a indica.'
};

/** SIOE entities → NIPC → { ministry, unit } as SIOE writes them (the first spelling of a repeated NIPC wins; empty fields left out). */
// A live body's row comes first (liveFirst); an ended body (isEnded, «Situação atual») keeps its kind of unit but no ministry, as in tutelas.mjs.
export function sioeUnits(entities) {
  const out = new Map();
  for (const e of liveFirst(entities)) {
    if (!/^\d{9}$/.test(e.nipc ?? '') || out.has(e.nipc)) continue;
    const ministry = isEnded(e.situation) ? '' : String(e.ministry ?? '').trim(), unit = String(e.type ?? '').trim();
    if (ministry || unit) out.set(e.nipc, { ministry, unit });
  }
  return out;
}

/** SIOE entities → NIPC → bucket key. A live body's row first, then the first spelling of a repeated NIPC. */
export function buyerTypes(entities) {
  const out = new Map();
  for (const e of liveFirst(entities)) {
    if (!/^\d{9}$/.test(e.nipc ?? '') || out.has(e.nipc)) continue;
    const code = String(e.subsector ?? '').split(' - ')[0].trim();
    const hit = BY_CODE.find(([p]) => code.startsWith(p));
    const type = HEALTH.test(String(e.ministry ?? '').trim()) && !code.startsWith('S131322') && !code.startsWith('S131323') ? 'saude' : hit?.[1];
    if (type) out.set(e.nipc, type);
  }
  return out;
}

/**
 * `nifs`: every buyer and holder in the Agenda; `buyerNifs`: the buyers among them; `typeOf`: from buyerTypes; `withTypes`: false when
 * SIOE is off (no type at all, not even "outras"); `rowsByYear`: compact rows.
 * Returns { buyers: { nif: [typeIndex|-1, contracts, tender, invitation, direct, other] }, holders: { nif: [contracts, euros] } }.
 */
export function buildProfiles({ nifs, buyerNifs = nifs, typeOf, withTypes = true, rowsByYear, years, takedown = new Set() }) {
  const keys = BUYER_TYPES.map(t => t.key);
  const b = new Map(), h = new Map();
  for (const y of years) for (const r of rowsByYear.get(y) ?? []) {
    if (r.buyer && buyerNifs.has(r.buyer) && !takedown.has(r.buyer)) {
      const c = b.get(r.buyer) ?? [0, 0, 0, 0, 0];   // total, tender, invitation, direct, other
      c[0]++; c[FAMILY[r.family] ?? 4]++;
      b.set(r.buyer, c);
    }
    const share = r.supplierNifs.length ? cents(r.euros / r.supplierNifs.length) : 0;
    for (const s of r.supplierNifs) {
      if (!nifs.has(s) || takedown.has(s)) continue;
      const c = h.get(s) ?? [0, 0]; c[0]++; c[1] += share; h.set(s, c);
    }
  }
  const typeIx = nif => keys.indexOf(typeOf.get(nif) ?? (withTypes ? 'out' : ''));
  const buyers = {};
  for (const [nif, c] of [...b].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    const ix = typeIx(nif);
    buyers[nif] = [ix, c[0], c[1], c[2], c[3], c[4]];
  }
  // Buyers with no contract in the years (their only contract is in the Agenda window) still get a type.
  for (const nif of [...buyerNifs].sort()) if (!(nif in buyers) && !takedown.has(nif)) buyers[nif] = [typeIx(nif), 0, 0, 0, 0, 0];
  const holders = {};
  for (const [nif, c] of [...h].sort((x, y) => (x[0] < y[0] ? -1 : 1))) holders[nif] = [c[0], c[1] / 100];
  return { buyers, holders };
}
