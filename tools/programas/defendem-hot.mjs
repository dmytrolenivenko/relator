// «O que defendem»: the hot themes («Temas quentes»), the questions people argue about, cutting across the 13 themes of defendem-topics.mjs.
// Same rules as the 148 topics: a fixed list of word-stems, no AI, no judgement. A proposal is in a hot topic when its quote uses one of
// the topic's stems (word start, accents and case ignored) and none of its `not` words. It can be in several topics. A quote that uses a
// theme's `core` words but fits none of its topics is `theme.outros` («Outras propostas do tema»). A quote is never changed: only chosen.
// `acts` picks the Parliament bills of the theme by title (votes.json; step 4 of docs/ToDo/plano-defendem-quentes.md).
// Reviewed again on 2 Dec 2026 (every sentence a stem alone put in a topic: «cadeias de valor», «julgados de paz», «forçados»…).
// Reviewed on 17 Nov 2026 against the words each stem actually matched (a stem that mostly catches another subject was cut or fenced
// with `not`: «visto que», «serviço nacional de saúde», «neutralidade carbónica», «prescrição» of medicines…).
// tools/test/defendem-hot.test.mjs pins the rules; the page prints them.
import { fold } from './defendem-topics.mjs';

/** key → { label, topics: [id, label, stems, not?], core?, coreNot?, acts }. Order = the order of the cover tiles. */
export const HOT = {
  imigracao: {
    label: 'Imigração e nacionalidade',
    topics: [
      ['entrada', 'Entrada, vistos e AIMA', 'vistos?\\b|aima\\b|sef\\b|autorizac(ao|oes) de (residencia|trabalho)|manifestac(ao|oes) de interesse|regulariza\\w* (de |dos |extraordinaria de )?(imigrantes|migrantes|estrangeiros)|quotas? (de|para) (imigra|entrada|trabalhadores)|imigracao (ilegal|irregular|legal|regulada|controlada|em massa|descontrolada)|entrada (de|dos) (estrangeiros|imigrantes|migrantes)|controlo (da|de) imigracao|politica (de imigracao|migratoria)|lei (de estrangeiros|da imigracao)|imigrantes ilegais|migrantes irregulares|permanencia de estrangeiros|reagrupamento familiar|residencia ilegal', 'visto que|visto como|visto previo|tribunal de contas'],
      ['asilo', 'Asilo e refugiados', 'asilo|refugiad|protecao (internacional|temporaria)|requerentes? de (asilo|protecao)|pessoas deslocadas|deslocados (de guerra|ucranianos|internos)'],
      ['fronteiras', 'Fronteiras, Pacto europeu e retorno', 'fronteiras? (externas|europeias|portuguesas|nacionais|terrestres|maritimas|aereas)|controlos? (de|das|nas) fronteiras|controlo fronteirico|fiscalizacao (de|das|nas) fronteiras|(unidade|servico) de estrangeiros e fronteiras|frontex|schengen|pacto (europeu )?(de|sobre|para as|em materia de) migrac|retorno (voluntario|forcado|de (imigrantes|migrantes|estrangeiros))|regresso (voluntario|de (imigrantes|migrantes))|procedimento de regresso|expuls(?!ao da funcao)|deportac|afastamento (coercivo|de estrangeiros)|centros? de instalacao temporaria|detencao de (migrantes|estrangeiros|imigrantes)|migracoes irregulares|auxilio (a|a) imigracao'],
      ['nacionalidade', 'Nacionalidade e cidadania', 'nacionalidade (portuguesa|europeia)|lei (da )?nacionalidade|aquisicao da nacionalidade|atribuicao (da )?nacionalidade|perda da nacionalidade|retirar a nacionalidade|binacionais|dupla nacionalidade|naturalizac|tempo (minimo )?de residencia|cidadania portuguesa(?! residentes)|ius (soli|sanguinis)|nascidos em portugal|filhos de (imigrantes|estrangeiros)|vistos gold|venda de cidadania', 'residentes de nacionalidade portuguesa'],
      ['integracao', 'Integração, língua e direitos', 'integra\\w*.{0,50}\\b(imigrant|migrant|refugiad|estrangeir)|(imigrant|migrant|refugiad|(?<!no )estrangeir(?!os e fronteiras))\\w*.{0,50}\\bintegra|acolh\\w*.{0,40}\\b(imigrant|migrant|refugiad)|(direitos|acesso|apoio|alunos|criancas|saude|habitacao).{0,40}\\b(imigrant|migrant|refugiad)|(imigrant|migrant|refugiad)\\w*.{0,40}\\b(direitos|acesso|escola|saude|habitacao|lingua)|portugues (para|como lingua) (estrangeiros|imigrantes|nao materna)|lingua portuguesa (a|para) (imigrantes|estrangeiros)|mediadores? (interculturais|culturais)|interculturalidade(?! e integracao)|multiculturalismo|choque cultural|valores (portugueses|europeus|ocidentais)|comunidades imigrantes', 'investimento estrangeiro'],
      ['trabalho', 'Trabalhadores imigrantes e exploração', 'trabalhadores (imigrantes|estrangeiros|migrantes)|trabalho (imigrante|migrante)|mao.de.obra (imigrante|estrangeira)|exploracao (laboral )?(de|dos) (imigrantes|migrantes|trabalhadores estrangeiros)|trabalhadores sazonais|contratacao de (imigrantes|estrangeiros)|empregadores? de (imigrantes|estrangeiros)'],
      ['racismo', 'Racismo e discriminação', 'racism|xenofob|antirracis|discriminac(ao|oes) (racial|etnica|por (raca|origem|nacionalidade))|crimes? de odio|odio racial|origem (racial|etnica)|minorias etnicas|comunidade cigana|ciganos?\\b|afrodescendente|descendentes de (imigrantes|africanos)|igualdade racial']
    ],
    core: 'imigra|migrant|migracoes|migratori|refugiad|asilo|nacionalidade|aima\\b|xenofob|racism|estrangeiros\\b|cidadaos estrangeiros|nacionais de (paises|estados) terceiros',
    coreNot: 'negocios estrangeiros|investimentos? (direto )?estrangeiro|capital estrangeiro|empresas estrangeiras|linguas? estrangeiras?|politica externa|investidores estrangeiros|turistas estrangeiros|paises estrangeiros|ministerio dos negocios|servidores estrangeiros|do estrangeiro|no estrangeiro|ao estrangeiro|estudios estrangeiros|matricula estrangeira|simbolos estrangeiros',
    acts: 'nacionalidade|estrangeiros|imigra|asilo|aima\\b|migrant|refugiad|fronteira|regulamentos? \\(ue\\) 2024/13|procedimento de regresso|autorizacao de residencia|vistos?\\b',
    actsNot: 'tribunal de contas|caes|julgados'
  },
  seguranca: {
    label: 'Segurança e crime',
    topics: [
      ['policias', 'Polícias: meios, salários e carreira', 'policias?\\b(?! criminal)|psp\\b|gnr\\b|forcas de seguranca|agentes de seguranca|policiamento|esquadras?|policia judiciaria|\\bpj\\b|policia municipal|suplemento (de|por) risco|subsidio de risco|carreira policial|guardas? prisionais|bodycam|camaras? corporais'],
      ['penas', 'Penas, prisão e reincidência', 'penas? (de prisao|efetiva|suspensa|acessoria|maxima|minima|alternativa|perpetua)|agravamento (das|de) penas|aumentar as penas|penas mais (pesadas|duras|severas)|molduras? penais?|prisao|(?<!quarteis, )prisoes|cadeias?\\b(?! (de|em|curtas|logistica|agroalimentar|alimentar|hierarquica))|reclusos?|reincidencia|reincidentes|castracao quimica|liberdade condicional|sistema prisional|medidas de coacao|reinsercao (social|profissional)'],
      ['crimes', 'Crimes: violência, droga, burlas e ciber', 'criminalidade|crimes?\\b|criminos|violencia (urbana|armada|juvenil)|homicidio|violacao(?! (de|da|do|das|dos|desses) )|roubos?\\b|furtos?\\b|burlas?\\b|trafico de (droga|estupefacientes|armas)|narcotrafico|crime organizado|crime violento|cibercrime|crime informatico|branqueamento(?! politico)|terroris|radicalizacao|gangues?|delinquencia'],
      ['prevencao', 'Prevenção, videovigilância e proximidade', 'videovigilancia(?! nos matadouros)|cameras? de (vigilancia|seguranca)|(?<!policias? de )(?<!forcas de )(?<!relatorio anual de )(?<!nacional, )seguranca (publica|interna|urbana)|policiamento de proximidade|sentimento de inseguranca|prevencao (criminal|da criminalidade|da violencia(?! obstetrica))|bairros (sensiveis|criticos|vulneraveis)|contratos locais de seguranca|reconhecimento facial(?! no registo)|patrulhamento'],
      ['justica', 'Justiça: investigação e tribunais criminais', 'investigacao criminal|ministerio publico|policia judiciaria|(?<!de )(?<!um )(?<!os )inquerito(?! nacional)|acusacao|processo penal|codigo penal|codigo de processo penal|tribunais? criminais?|megaprocessos|prescricao (dos|de) crimes|prazos? de prescricao|escutas|juiz de instrucao|prova (digital|criminal)|justica penal|crimes? economicos?', 'morte medicamente assistida|artigo 142|contraordenacoes ambientais'],
      ['vitimas', 'Vítimas e violência doméstica', 'vitimas?\\b|violencia domestica|violencia (de genero|contra as mulheres|sexual)|maus.tratos(?! (a |e abandono de )?animais)|abuso sexual|crimes? sexuais|violencia no namoro|assedio sexual|trafico de seres'],
      ['armas', 'Armas e segurança privada', 'armas?\\b|(?<!alimentar e )armamento|porte de arma|licenca de uso e porte|armas de fogo|seguranca privada|vigilantes(?!, sapadores)|detencao de arma|armas brancas|legitima defesa', 'vigilantes da natureza|armas nucleares|armas de destruicao'],
      ['menores', 'Jovens e menores: justiça tutelar', 'delinquencia juvenil|jovens infratores|justica juvenil|lei tutelar educativa|centros educativos|inimputabilidade|imputabilidade|menores (infratores|delinquentes)|maioridade penal|idade de responsabilidade penal']
    ],
    acts: 'codigo penal|codigo de processo penal|crime|criminal|policia|seguranca (interna|publica|privada)|\\bpsp\\b|\\bgnr\\b|armas de fogo|prisional|prisao|penas? (acessorias|de prisao)|videovigilancia|violencia domestica|terroris|reincidencia|vitimas',
    actsNot: 'pensoes|pensao|reforma e de velhice|suplemento|zoofilia|imigra|estrangeiros|nacionalidade'
  },
  corrupcao: {
    label: 'Corrupção e transparência',
    topics: [
      ['corrupcao', 'Combate à corrupção', 'corrupc|corrupto|corrompe|suborno|peculato|trafico de influencias|participacao economica em negocio|prevaricacao|abuso de poder|enriquecimento (ilicito|injustificado)|ocultacao de patrimonio|mecanismo nacional anticorrupcao|anticorrupcao|branqueamento de capitais|crimes? economicos?|crimes? de responsabilidade'],
      ['lobby', 'Lobby, conflitos de interesses e portas giratórias', 'lobby|lobismo|lobistas?|representacao de interesses|conflitos? de interesses?|portas giratorias|incompatibilidades|impedimentos(?! a )|quarentena|regime de exclusividade dos|registo de interesses|declaracao de interesses|declaracao de rendimentos|pegada legislativa|ex.(governantes|ministros|politicos)|clientelismo|nepotismo'],
      ['transparencia', 'Transparência, acesso e dados abertos', 'transparencia (do|no|na|nas|nos|dos|das|e|da) (estado|administracao|publica|contratos|contratacao|financiamento|nomeacoes|atividade politica|lobbying|partidos|vida politica|parlamento)|entidade para a transparencia|portal da transparencia|lei da transparencia|dados abertos|acesso (a informacao|aos documentos) (publica|administrativa|do estado)|documentos administrativos|lei de acesso|escrutinio (publico|democratico)|ajustes? diretos?|transparencia na contratacao|registo central do beneficiario efetivo|beneficiario efetivo|portal base|base gov'],
      ['financiamento', 'Financiamento de partidos e eleições', 'financiamento (partidario|dos partidos|de partidos|politico|de campanhas|das campanhas)|donativos|doacoes (a|aos|de) (partidos|campanhas|candidaturas)|campanhas eleitorais|entidade das contas e financiamentos|\\becfp\\b|contas dos partidos|despesas eleitorais|limite de despesas'],
      ['fiscalizacao', 'Quem fiscaliza: tribunais e entidades', 'tribunal de contas|inspecao.geral|inspecoes.gerais|igf\\b|igas\\b|autoridade da concorrencia|provedor de justica|ministerio publico|policia judiciaria|autonomia do ministerio publico|conselho superior do ministerio publico|procurador.geral|denunciantes|whistleblow|protecao (do|dos|de) denunciante|canal de denuncia|canais de denuncia(?! de assedio)|auditorias independentes'],
      ['patrimonio', 'Património e rendimentos dos políticos', 'patrimonio (dos|de) (politicos|titulares|governantes|deputados)|titulares de cargos (politicos|publicos)|subvencao vitalicia|subvencoes vitalicias|reforma dos politicos|ajudas de custo(?! para compensar)|despesas de representacao|cartoes de credito|viagens oficiais|carros oficiais|salarios dos politicos|remuneracao dos (deputados|politicos|governantes)']
    ],
    acts: 'corrupc|lobby|representacao de interesses|registo de transparencia|enriquecimento|conflitos? de interesses|incompatibilidades|denunciantes|financiamento (dos )?partidos|titulares de cargos|subvenco(es)? (mensais )?vitalicias|branqueamento|beneficiario efetivo|entidade para a transparencia|anticorrupcao',
    actsNot: '^$'
  },
  guerra: {
    label: 'Guerra, NATO e Europa',
    topics: [
      ['nato', 'NATO e despesa com Defesa', 'nato(?! innovation)|otan|alianca atlantica|despesa (com|em|de) defesa|gastos (com|em|de) defesa|orcamento (da|de) defesa|investimento (em|na) defesa|2 ?% (do|da) (pib|riqueza)|3,5 ?% (do|da) pib|lei de programacao militar|artigo 5(?![0-9])|defesa coletiva|arco atlantico|base das lajes|lajes\\b|rearmamento|(?<!veiculos, )(?<!alimentar e )armamento', 'evacuacoes medicas'],
      ['ucrania', 'Ucrânia e Rússia', 'ucrania|ucraniano|russia|russo\\b|putin|zelensky|invasao (da|russa)|sancoes (a|contra|economicas|ocidentais|internacionais)\\b|paz (justa|duradoura)|refugiados ucranianos|crimeia|donbass'],
      ['medio', 'Gaza, Israel e Palestina', 'gaza|israel|palestin|hamas|medio oriente|cisjordania|estado palestiniano|dois estados|genocidio|colonatos|bds\\b|embargo (de|a) armas|libano|siria|iemen', 'uigure'],
      ['europa', 'União Europeia: mais ou menos poder', 'federalis|federacao europeia|(?<!orgaos de )(?<!sua )(?<!autodeterminacao, )(?<!garantir a )soberania(?! publica)|tratados? (da|de) (uniao|lisboa)|revisao dos tratados|(?<!direito de )veto\\b|unanimidade|maioria qualificada|bruxelas|uniao bancaria|uniao dos mercados de capitais|exercito europeu|defesa europeia|autonomia estrategica|alargamento (da|a) (ue|uniao)|alargamento a leste|brexit|portexit|saida da (ue|uniao)|eurocetic|moeda unica|(?<!medio na )(?<!paises da )zona euro|saida do euro|constituicao europeia', 'soberania (alimentar|energetica|digital|tecnologica)|fundos europeus'],
      ['defesa', 'Forças Armadas e serviço militar', 'forcas armadas|(?<!psp e )(?<!agentes e )militares\\b|servico militar|servico (civico|nacional) (obrigatorio|militar)|reservistas|conscricao|recrutamento (militar|nas forcas)|cadetes|exercito|marinha de guerra|marinha portuguesa|(da|a|na|pela) marinha\\b|forca aerea|estado.maior|ciberdefesa|industria de defesa|equipamentos? militares?|missoes (militares|internacionais|de paz)|forcas nacionais destacadas|veteranos|deficientes das forcas armadas', 'marinha mercante|marinha de comercio|evacuacoes medicas|resgate e salvamento|combate aos fogos'],
      ['paz', 'Paz, desarmamento e armas nucleares', 'desarmamento|armas nucleares|tratado de proibicao|(?<!julgados de )(?<!julgado de )paz\\b|nao.alinhamento|neutralidade (militar|portuguesa)|estatuto de neutralidade|comercio de armas|exportacao de armas|armas autonomas|bombas de fragmentacao|minas antipessoal|conflitos? armados?|guerras?\\b|carta das nacoes unidas|conselho de seguranca|operacoes de paz|forcas de paz']
    ],
    acts: 'nato|otan|defesa nacional|forcas armadas|ucrania|russia|palestin|israel|gaza|servico militar|programacao militar|tratado da uniao|tratado de lisboa|sancoes (a|contra) |conflito armado|guerra\\b|estatuto (dos|do) militar',
    actsNot: 'pensoes|pensao|armas de fogo|vigilancia|julgados de paz|terminais|estrangeiros residentes|chat control'
  },
  costumes: {
    label: 'Costumes e liberdades',
    topics: [
      ['fim_vida', 'Eutanásia e fim de vida', 'eutanasia|morte medicamente assistida|suicidio assistido|testamento vital|diretivas antecipadas|fim de vida(?! dos aterros| para armazenamento)|distanasia|obstinacao terapeutica|morrer com dignidade|direito a morrer'],
      ['aborto', 'Aborto e gravidez', 'aborto|interrupcao (voluntaria )?da gravidez|\\bivg\\b|objecao de consciencia|objetores? de consciencia|dez semanas|10 semanas|periodo de reflexao|nascituro|direito a vida|pro.vida|pro.escolha|(?<!pombais )contraceptiv|contracepcao|planeamento familiar|pilula'],
      ['gpa', 'Barrigas de aluguer e procriação', 'gestacao de substituicao|barrigas? de aluguer|maternidade de substituicao|procriacao medicamente assistida|\\bpma\\b|reproducao medicamente assistida|ovodoacao|doacao de (gametas|embrioes|ovocitos|esperma)|congelacao de ovocitos|fertilizacao in vitro|adocao por (casais|pessoas)|coadocao'],
      ['droga', 'Drogas, canábis e jogo', 'canabis|cannabis|marijuana|haxixe|drogas?\\b|descriminalizacao (do consumo|das drogas|da canabis)|consumo (de|das) (drogas|substancias)|substancias (ilicitas|psicoativas)|salas de consumo|reducao de (riscos|danos)|toxicodependencia|comportamentos aditivos|jogo (online|a dinheiro|ilegal|patologico|problematico)|apostas (desportivas|online|a dinheiro)|jogos? de (azar|fortuna)|casinos?|alcool|tabaco|vapes?\\b|cigarros? eletronicos?'],
      ['genero', 'Género, LGBT e família', 'identidade de genero|lgbt|transgenero|transgenerismo|pessoas trans\\b|transexual|orientacao sexual|ideologia de genero|casamento (entre|civil entre|homossexual|de pessoas)|uniao de facto|autodeterminacao (de|da) (genero|identidade)|lei da autodeterminacao|expressao de genero|caracteristicas sexuais|intersexo|homofob|transfob|bifob|terapias de conversao|familia tradicional|familia natural|(?<!te do )conceito de familia|quotas? de genero|paridade(?! da carreira)|igualdade de genero|feminis|educacao sexual'],
      ['religiao', 'Religião, Estado e símbolos', 'religia|igreja(?!s historicas)|laicidade|laico|laica\\b|estado laico|concordata|liberdade religiosa|liberdade de culto|crucifixo|simbolos religiosos|burca|niqab|veu islamico|islamismo|islamizacao|mesquitas?|muculmano|cristao|(?<!lei )cristas|antissemit|valores cristaos|raizes cristas|ensino da religiao|educacao moral|ecumenismo'],
      ['animais', 'Touradas, caça e animais', 'tourada|touradas|tauromaq|corridas? de touros|touros?\\b|toureiros?|caca\\b|cacadores|caca desportiva|zoos?\\b|circos? com animais|animais selvagens|direitos dos animais|bem.estar animal|maus.tratos a animais|crimes? contra animais|estatuto juridico dos animais|abate de animais|experimentacao animal|foie gras|corridas de galgos'],
      ['liberdades', 'Liberdade de expressão e censura', 'liberdade de expressao|liberdade de imprensa|(?<!mocao de )censura|politicamente correto|discurso de odio|crimes? de odio|desinformacao|fake news|liberdade academica|liberdade de ensino|liberdade de consciencia|direitos? de reuniao|direito de manifestacao|liberdade de associacao|vigilancia em massa|liberdades civis|liberdades? individuais|liberdades? fundamentais|liberdade individual']
    ],
    acts: 'eutanasia|morte medicamente assistida|gestacao de substituicao|barrigas|procriacao medicamente assistida|interrupcao (voluntaria )?da gravidez|aborto|canabis|cannabis|identidade de genero|autodeterminacao (de|da) (genero|identidade)|lgbt|tauromaq|touradas|religia|liberdade de expressao|discurso de odio|jogos e apostas|apostas (online|desportivas|hipicas)|jogos? de (azar|fortuna)',
    actsNot: 'tributacao|imposto sobre'
  }
};

const COMPILED = new Map();
const compiled = key => {
  let c = COMPILED.get(key);
  if (!c) {
    c = (HOT[key]?.topics ?? []).map(([id, , re, not]) => [id, new RegExp('(?<![a-z0-9])(?:' + fold(re) + ')', 'u'), not ? new RegExp('(?<![a-z0-9])(?:' + fold(not) + ')', 'u') : null]);
    COMPILED.set(key, c);
  }
  return c;
};

/** Id of the catch-all of a hot theme: its quotes that fit none of its topics (shown as «Outras propostas do tema»). */
export const HOT_OTHER = 'outros';
const coreOf = key => {
  const k = key + ':core';
  let c = COMPILED.get(k);
  if (c === undefined) {
    const h = HOT[key], rx = x => new RegExp('(?<![a-z0-9])(?:' + fold(x) + ')', 'u');
    c = h.core ? [rx(h.core), h.coreNot ? rx(h.coreNot) : null] : null;
    COMPILED.set(k, c);
  }
  return c;
};

/**
 * Hot topic ids (`theme.topic`) of a quote, over every hot theme. A quote in a theme's `core` words that fits none of its topics is
 * `theme.outros`. Empty = the quote is in no hot theme.
 */
export function hotOf(quote) {
  const t = fold(quote), out = [];
  for (const key of Object.keys(HOT)) {
    const mine = [];
    for (const [id, re, not] of compiled(key)) if (re.test(t) && !(not && not.test(t))) mine.push(`${key}.${id}`);
    if (!mine.length) { const c = coreOf(key); if (c && c[0].test(t) && !(c[1] && c[1].test(t))) mine.push(`${key}.${HOT_OTHER}`); }
    out.push(...mine);
  }
  return out;
}

/** The stems of a theme's bills, compiled once; the title is matched with accents and case removed. */
export function hotActTest(key) {
  const h = HOT[key], rx = x => new RegExp('(?<![a-z0-9])(?:' + fold(x) + ')', 'u');
  const yes = rx(h.acts), no = h.actsNot ? rx(h.actsNot) : null;
  return title => { const t = fold(title); return yes.test(t) && !(no && no.test(t)); };
}
