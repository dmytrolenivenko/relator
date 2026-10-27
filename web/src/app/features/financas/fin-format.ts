import { dec, eurN, nf } from '../barometro/barometro.util';

/**
 * How Finanças writes money and names, the small pure helpers every screen of the section shares (the landing page, the lists, the
 * category pages, the Orçamento): one short form for an amount, one way to say «sem concurso», one short name per category, per
 * budget area and per company. Nothing here reads a file or knows a screen; what is specific to the category lists (markets, lenses,
 * findings) stays in `categoria.util.ts`.
 */

const NBSP = ' ';

/** 8727000000 → "8,7 mil M€", 3139664 → "3,1 M€", 585950 → "586 mil €": short enough for a list column. */
export const eurS = (e: number): string => Math.abs(e) >= 1e9 ? `${dec(e / 1e9)} mil M€`
  : Math.abs(e) >= 1e6 ? `${dec(e / 1e6)} M€` : Math.abs(e) >= 1e3 ? `${nf(e / 1e3)} mil${NBSP}€` : eurN(e);

/**
 * «Sem concurso» means one thing on every Finanças screen (R9): contracts by direct award over the contracts WITHOUT a framework
 * agreement, in number (`base`) or in value (`baseEuros`). Files built before R9 carry no `ofContracts`: then all contracts.
 */
export const base = (y: { contracts: number; ofContracts?: number }): number => y.ofContracts ?? y.contracts;
export const baseEuros = (y: { euros: number; ofEuros?: number }): number => y.ofEuros ?? y.euros;

/** "Serviços de arquitectura, construção, engenharia e inspecção" → "Serviços de arquitectura": the name up to its first comma or colon. */
export const short = (name: string): string => name.split(/[,:;(]/)[0].trim();

/**
 * A readable short name per CPV division. Cutting the official name at "," or ":" loses what it is about ("Serviços a empresas",
 * "Maquinaria", "Instrumentos musicais"), so every place that shortens a division (chart rows, tabs, flows, chips) names it in a
 * few words that still say what it buys. The full official name stays in the row that opens. Unknown codes fall back to the cut.
 */
const CAT_SHORT: Record<string, string> = {
  '03': 'Produtos agrícolas e pesca', '09': 'Combustíveis e energia', '14': 'Minas e metais', '15': 'Alimentação e bebidas',
  '16': 'Maquinaria agrícola', '18': 'Vestuário e calçado', '19': 'Têxteis, couro e plástico', '22': 'Material impresso',
  '24': 'Produtos químicos', '30': 'Computadores e material de escritório', '31': 'Material elétrico e iluminação',
  '32': 'Equipamento de telecomunicações', '33': 'Equipamento médico e medicamentos', '34': 'Veículos e equipamento de transporte',
  '35': 'Equipamento de segurança e defesa', '37': 'Desporto, música e brinquedos', '38': 'Equipamento de laboratório',
  '39': 'Mobiliário e limpeza', '42': 'Máquinas industriais', '43': 'Máquinas de construção e minas', '44': 'Materiais de construção',
  '45': 'Obras de construção', '48': 'Software', '50': 'Reparação e manutenção', '51': 'Serviços de instalação',
  '55': 'Hotelaria e restauração', '60': 'Transportes', '63': 'Logística e viagens', '64': 'Correios e telecomunicações',
  '65': 'Água, energia e gás', '66': 'Finanças e seguros', '70': 'Imobiliário', '71': 'Arquitetura e engenharia',
  '72': 'Serviços de informática', '73': 'Investigação e desenvolvimento', '75': 'Administração pública e defesa',
  '76': 'Serviços de gás e petróleo', '77': 'Jardinagem e silvicultura', '79': 'Consultoria, direito e segurança',
  '80': 'Ensino e formação', '85': 'Saúde e ação social', '90': 'Resíduos, limpeza e ambiente', '92': 'Cultura, desporto e lazer',
  '98': 'Outros serviços pessoais'
};
export const catShort = (code: string, name: string): string => CAT_SHORT[String(code).padStart(2, '0').slice(0, 2)] ?? short(name);

export const BASE_URL = (id: string): string => `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${encodeURIComponent(id)}`;

/** "SERVIÇOS GERAIS DAS ADMINISTRAÇÕES PÚBLICAS" → "Serviços gerais das administrações públicas". */
export const sentence = (s: string): string => { const t = s.trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
/** The budget's long official area names (COFOG division → short), cut to fit a card or a flow (the row they open on Orçamento keeps the whole name). */
export const AREA_SHORT: Record<string, string> = {
  '01': 'Serviços gerais do Estado', '02': 'Defesa', '03': 'Segurança', '04': 'Economia', '05': 'Ambiente',
  '06': 'Habitação', '07': 'Saúde', '08': 'Desporto e cultura', '09': 'Educação', '10': 'Proteção social'
};
/** A name for a card or a flow: without its subtitle after a dash, its legal form (S.A., Lda., E.P.E., I.P.) and the comma before it; "Unidade Local de Saúde" as ULS; capitals as a name. */
export const shortName = (n: string): string => {
  // The part before a dash is the name only when it is a name (AVAN Norte – Gestão…), not an acronym (CP - Comboios de Portugal).
  const head = n.split(/ [–-] /)[0];
  const t = (head.length >= 5 ? head : n).replace(/[,.\s]+$/, '').replace(/[,\s-]+(sociedade an[óo]nima|unipessoal,?\s*lda\.?|s\.?\s?a\.?|lda\.?|limitada|e\.?\s?p\.?\s?e\.?|i\.?\s?p\.?)$/i, '')
    .replace(/^Unidade Local de Saúde d[aeo]s? /i, 'ULS ').replace(/[,\s]+$/, '').trim();
  return t === t.toUpperCase() && t.length > 4 ? t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, s, c) => s + c.toUpperCase()) : t;
};
