/**
 * Words the panel stopped on (round 15: «IMT», «IRC», «USF tipo C», «apátrida», «factoring», «reduflação», «dação em pagamento»: «I felt
 * stupid»), each with one plain line. On a card or a programme sentence the word gets a dotted underline; a tap shows the line, nothing
 * else changes on screen. Pure: works on text that is already HTML-escaped, and only on text, never inside a tag.
 * The official parliamentary glossary (glossary.json) stays the source for procedure words; this list is everyday policy vocabulary.
 */
export interface Jargon { term: string; re: RegExp; plain: string }

const W = (term: string, plain: string, flags = 'u'): Jargon => ({ term, plain, re: new RegExp(`(?<![\\p{L}\\d])(${term})(?![\\p{L}\\d])`, flags) });

export const JARGON: readonly Jargon[] = [
  W('IRS', 'Imposto sobre o rendimento das pessoas: salários, pensões, rendas.'),
  W('IRC', 'Imposto sobre os lucros das empresas.'),
  W('IMI', 'Imposto que se paga todos os anos por ter uma casa ou um terreno.'),
  W('IMT', 'Imposto que se paga ao comprar uma casa ou um terreno.'),
  W('IVA', 'Imposto que vem incluído no preço do que se compra.'),
  W('ISP', 'Imposto sobre os combustíveis.'),
  W('TSU', 'Taxa Social Única: os descontos para a Segurança Social sobre os salários.'),
  W('IAS', 'Indexante dos Apoios Sociais: o valor de referência para calcular apoios e pensões.'),
  W('USF', 'Unidade de Saúde Familiar: centro de saúde com uma equipa de médico de família.'),
  W('ULS', 'Unidade Local de Saúde: o hospital e os centros de saúde de uma região, com a mesma gestão.'),
  W('PRR', 'Plano de Recuperação e Resiliência: fundos europeus depois da pandemia.'),
  W('PPR', 'Plano Poupança Reforma: poupança para a reforma com desconto no IRS.'),
  W('AIMA', 'A agência pública que trata das autorizações de residência dos imigrantes.'),
  W('ap[áa]tridas?', 'Pessoa que não tem a nacionalidade de nenhum país.', 'iu'),
  W('factoring', 'A empresa vende as faturas a um banco para receber o dinheiro mais cedo.', 'iu'),
  W('redufla[çc][ãa]o', 'A embalagem passa a ter menos produto pelo mesmo preço.', 'iu'),
  W('da[çc][ãa]o em pagamento', 'Entregar a casa ao banco para pagar a dívida do crédito.', 'iu'),
  W('vistos? gold', 'Autorização de residência dada a quem investe muito dinheiro em Portugal.', 'iu'),
  W('alojamento local', 'Casas ou quartos arrendados a turistas por poucos dias.', 'iu'),
  // Final round (Magdalena, Jessica, Pedro): still read without help.
  W('indexante dos apoios sociais', 'O valor de referência (IAS) para calcular apoios e pensões.', 'iu'),
  W('CPLP', 'Comunidade dos Países de Língua Portuguesa: Portugal, Brasil, Angola, Moçambique e outros.'),
  W('CGA', 'Caixa Geral de Aposentações: o sistema de pensões dos funcionários públicos mais antigos.'),
  W('JMAI', 'Junta médica que avalia o grau de incapacidade de uma pessoa.'),
  W('juntas? m[ée]dicas?', 'Médicos que avaliam o grau de incapacidade de uma pessoa, para dar acesso a apoios.', 'iu'),
  W('plafonamento', 'Pôr um teto: acima de um certo salário, deixa-se de descontar (e de receber) mais na pensão.', 'iu'),
  W('fator de sustentabilidade', 'O corte na pensão de quem se reforma antes da idade legal, ligado à esperança de vida.', 'iu'),
  W('nascituro', 'O bebé antes de nascer.', 'iu'),
  W('coimas?', 'Multa paga ao Estado por não cumprir uma regra.', 'iu'),
  W('na generalidade', 'A primeira votação de uma lei no Parlamento, sobre a ideia geral.', 'iu'),
  // Round 19 (Magdalena, Jessica): still read without help.
  W('USF tipo C', 'Centro de saúde gerido por privados ou pelo setor social, pago pelo Estado.', 'u'),
  W('CIT', 'Contrato individual de trabalho: um contrato como no privado, em vez do vínculo de função pública.'),
  W('Lei dos Compromissos', 'A lei que proíbe os serviços públicos de gastar sem ter o dinheiro garantido.', 'iu'),
  W('tacitamente deferid[oa]s?', 'Aprovado automaticamente quando o Estado não responde a tempo.', 'iu')
];

const attr = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/**
 * The first time each word appears in this (escaped) text, wrapped so a tap explains it; text inside tags is left alone. Every term is
 * matched against the original text and overlapping matches are dropped, so one gloss is never wrapped inside another's line (round 19:
 * «IAS» then «indexante dos apoios sociais» matched inside the first tooltip and printed «pensões.">IAS)» on the card).
 */
export function explainHtml(html: string, list: readonly Jargon[] = JARGON): string {
  const done = new Set<string>();
  return html.split(/(<[^>]*>)/).map(part => {
    if (part.startsWith('<')) return part;
    const hits: { at: number; len: number; j: Jargon }[] = [];
    for (const j of [...list].sort((a, b) => b.term.length - a.term.length)) { // longer terms first: «USF tipo C» before «USF»
      if (done.has(j.term)) continue;
      const m = j.re.exec(part); if (!m) continue;
      const at = m.index, len = m[1].length;
      if (hits.some(h => at < h.at + h.len && h.at < at + len)) continue;
      done.add(j.term); hits.push({ at, len, j });
    }
    let out = '', k = 0;
    for (const h of hits.sort((a, b) => a.at - b.at)) { out += part.slice(k, h.at) + `<abbr class="jg" tabindex="0" data-d="${attr(h.j.plain)}">${part.slice(h.at, h.at + h.len)}</abbr>`; k = h.at + h.len; }
    return out + part.slice(k);
  }).join('');
}
