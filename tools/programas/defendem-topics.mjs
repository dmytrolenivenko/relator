// «O que defendem»: the topics inside each theme, and the two things a proposal's first words can say.
// A topic is a fixed list of word-stems (no AI, no judgement): a proposal belongs to a topic when its quote uses one of the stems.
// A proposal can sit in several topics, or in none (then it is only under «Outros assuntos»). The stems are matched on the quote
// with accents and case removed. tools/test/defendem-data.test.mjs pins the rules; the page prints them (RULE_ASSUNTOS).
export const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** theme key → [topic id, label, stems as a regex source, matched on the folded quote]. */
export const TOPICS = {
  saude: [
    ['sns', 'SNS: organização, financiamento e gestão', 'servico nacional de saude|\\bsns\\b|hospital|hospitalar|\\bulS\\b|unidades locais|gestao (publica|privada)|parceria|convencao|setor (privado|social)|sector (privado|social)'],
    ['medicos', 'Médicos, enfermeiros e carreiras', 'medico|enfermeir|profissionais de saude|carreira|dedicacao exclusiva|internato|tecnicos de saude|farmaceutic'],
    ['primarios', 'Médico de família e cuidados primários', 'medicos? de familia|cuidados (de saude )?primario|centros? de saude|utentes sem|usf\\b|saude familiar'],
    ['urgencias', 'Urgências, emergência e listas de espera', 'urgenc|emergencia|inem|lista[s]? de espera|tempos? de espera|cirurgi|\\bsigic\\b|consultas? de especialidade|vias verdes'],
    ['mental', 'Saúde mental', 'saude mental|psiquiatr|psicolog|suicid|bem-estar emocional|perturbacoes mentais'],
    ['medicamentos', 'Medicamentos e dispositivos médicos', 'medicament|farmac|genericos|comparticipac|dispositivos medicos|vacin|\\binfarmed\\b'],
    ['idosos', 'Cuidados continuados e envelhecimento', 'cuidados continuados|paliativ|cuidador|dependenc|lares?\\b|envelhec|\\bidosos?\\b'],
    ['reprodutiva', 'Saúde reprodutiva e materno-infantil', 'gravidez|parto|obstetric|maternidade|reproduc|aborto|interrupcao voluntaria|procriacao|fertilidade|contracecao|\\bpma\\b'],
    ['oral', 'Saúde oral, visão e audição', 'saude oral|dentista|medicina dentaria|oftalmolog|audicao|oculos|oral\\b|oculos|oftalmo'],
    ['prevencao', 'Prevenção, vícios e dependências', 'prevencao|rastreio|tabac|alcool|dependencias|toxicodepend|adic|obesidade|nutricao|alimentacao saudavel|sedentarismo']
  ],
  trabalho: [
    ['salarios', 'Salários e salário mínimo', 'salari|ordenado|remuneraco|retribuic|rendimento minimo|\\bsmn\\b|poder de compra|aumentos? (dos|de) (salarios|remuneracoes)'],
    ['pensoes', 'Pensões e reformas', 'pensao|pensoes|pensionist|reforma antecipada|idade de reforma|idade da reforma|complemento solidario|seguranca social|sustentabilidade da seguranca|fundo de estabilizacao|plafonamento'],
    ['contratos', 'Contratos, precariedade e despedimentos', 'precari|contrato (a termo|de trabalho|sem termo)|despedimento|falsos recibos|trabalho temporario|outsourcing|contratacao coletiva|contratacao colectiva|caducidade|codigo do trabalho|negociacao coletiva|negociacao colectiva'],
    ['horario', 'Horários, férias e conciliação', 'horario|semana de (4|quatro)|ferias|jornada|teletrabalho|conciliacao|banco de horas|trabalho por turnos|licenca|parentalidade|dias de descanso|feriado'],
    ['familia', 'Apoios às famílias, filhos e pobreza', 'abono|prestacao|rendimento social|pobreza|familias|natalidade|creche|licenca parental|crianca|infancia|exclusao social|apoio social'],
    ['desemprego', 'Desemprego e emprego jovem', 'desemprego|subsidio de desemprego|iefp|emprego jovem|primeiro emprego|jovens|inseguranca laboral|qualificacao de adultos|formacao profissional|estagio'],
    ['deficiencia', 'Pessoas com deficiência', 'deficiencia|incapacidade|acessibilidade|autismo|cuidador informal'],
    ['imigracao', 'Imigração e integração', 'imigra|migrante|estrangeir|refugiad|asilo|nacionalidade|aima|vistos?\\b|integracao de'],
    ['igualdade', 'Igualdade, discriminação e violência doméstica', 'igualdade|discrimin|violencia domestica|genero|mulheres|lgbt|racis|diferenca salarial|assedio|violencia contra']
  ],
  educacao: [
    ['professores', 'Professores e carreira docente', 'professor|docente|carreira|concursos? de (professores|docentes)|tempo de servico|escalao|horario dos professores|colocacao|burocracia'],
    ['escola', 'Escola, currículo e exames', 'curricul|exame|avaliacao|escola|aprendizag|sucesso escolar|abandono escolar|ensino basico|ensino secundario|disciplina|cidadania|ensino profissional|manuais|autonomia das escolas'],
    ['superior', 'Ensino superior, propinas e alojamento', 'ensino superior|universidad|politecnic|propina|bolseiro|acao social|alojamento estudantil|residencias de estudantes|acesso ao ensino superior|mestrado|doutoramento'],
    ['ciencia', 'Ciência, investigação e inovação', 'ciencia|investigacao|investigador|\\bfct\\b|bolsas de doutoramento|inovacao|i&d|id&i|laboratorios|\\bpesquisa\\b'],
    ['pre', 'Creches e pré-escolar', 'creche|pre-escolar|pre escolar|jardim de infancia|educacao de infancia|3 anos|ensino pre'],
    ['inclusiva', 'Educação inclusiva e necessidades especiais', 'inclusiv|necessidades (educativas|especiais)|educacao especial|dislexia|apoio educativo|terapeut|psicologos escolares'],
    ['digital', 'Escola digital e literacia', 'digital|literacia|tecnologia|computador|inteligencia artificial|ensino a distancia|competencias digitais|programacao'],
    ['aprendizagem', 'Formação ao longo da vida', 'ao longo da vida|formacao de adultos|qualifica|cursos profissionais|aprendizagem|reconhecimento de competencias|requalificacao'],
    ['refeicoes', 'Refeições, transportes e apoios escolares', 'refeic|cantina|transporte escolar|manuais escolares|acao social escolar|livros|material escolar|apoios sociais escolares|gratuit']
  ],
  cultura: [
    ['financiamento', 'Financiamento da cultura', 'financiamento|orcamento da cultura|1% do|apoio as artes|artes\\b|criadores|artistas|estatuto do artista|mecenato|direitos de autor|estatuto dos profissionais'],
    ['patrimonio', 'Património, museus e arquivos', 'patrimonio|museu|monumento|arquivo|biblioteca|arqueolog|bens culturais|palacios|castelos|restauro'],
    ['media', 'Comunicação social e serviço público', 'comunicacao social|rtp|lusa|jornalis|imprensa|media|audiovisual|servico publico de (radio|televisao)|radio|televisao|\\bcinema\\b|\\bicA\\b|cinema|publicidade institucional'],
    ['desporto', 'Desporto e atividade física', 'desporto|desportiv|atletas|atividade fisica|atividade fisica|clubes|futebol|federac|jogos olimpicos|olimpic|educacao fisica|equipamentos desportivos'],
    ['lingua', 'Língua e cultura portuguesa no mundo', 'lingua portuguesa|lusofon|cplp|camoes|diaspora|cultura portuguesa|ensino do portugues'],
    ['juventude', 'Juventude e associativismo', 'juventude|jovens|associativismo|cartao jovem|voluntariado|associacoes juvenis'],
    ['leitura', 'Livro, leitura e criação', 'livro|leitura|plano nacional de leitura|escritor|editor|literatura|teatro|musica|danca|espetaculos|festival']
  ],
  economia: [
    ['empresas', 'Empresas, PME e burocracia', 'pme|empresas|empresarial|burocracia|licenciamento|simplex|simplific|empreendedor|startup|start-up|tecido empresarial|micro'],
    ['impostos_emp', 'IRC e fiscalidade das empresas', 'irc|derrama|tributacao autonoma|incentivos fiscais|beneficios fiscais|fiscalidade das empresas|taxa de irc|imposto sobre as empresas'],
    ['inovacao', 'Inovação, indústria e exportações', 'inovacao|industria|industrial|exporta|internacionalizacao|tecnologia|digital|reindustrializ|cadeias de valor|competitividade|produtividade'],
    ['energia', 'Energia e preços', 'energia|eletricidade|electricidade|gas\\b|combustiveis|petroleo|refinaria|renovav|tarifa|precos da energia|sector energetico'],
    ['turismo', 'Turismo', 'turism|turista|hotelaria|restauracao|alojamento local|hoteleir|destino'],
    ['consumidores', 'Consumidores, preços e concorrência', 'consumidor|concorrencia|controlo de precos|inflacao|cartel|monopolio|cabaz|credito ao consumo|\bbancos?\b|seguradora|comissoes bancarias|livro de reclamacoes'],
    ['publico', 'Empresas públicas e privatizações', 'empresas publicas|privatiza|nacionaliz|sector empresarial do estado|setor empresarial do estado|tap\\b|ctt|participacoes|golden share|parcerias publico'],
    ['fundos', 'Fundos europeus e investimento', 'fundos europeus|prr|portugal 2030|investimento|capitalizacao|banco de fomento|financiamento|capital de risco|bolsa|mercado de capitais'],
    ['regional', 'Coesão territorial e interior', 'coesao|interior|baixa densidade|despovoamento|desertificacao|periferia|regioes|desenvolvimento regional|territorio']
  ],
  habitacao: [
    ['rendas', 'Rendas e arrendamento', 'arrend|\\brendas?\\b|inquilin|senhori|despejo|renda acessivel|contrato de arrendamento|nrau|lei das rendas'],
    ['compra', 'Comprar casa: crédito e garantias', 'credito|hipotec|prestacao|compra de (casa|habitacao)|1\\.a habitacao|primeira habitacao|garantia publica|\\bimt\\b|jovens|aquisicao|entrada inicial|taxas de juro|euribor|poupanca habitacao'],
    ['publica', 'Habitação pública e acessível', 'habitacao (publica|acessivel|a custos|social|cooperativ)|parque (habitacional|publico)|cooperativ|renda acessivel|programa de arrendamento acessivel|1\\.o direito|primeiro direito|bairros? (social|sociais)|\\bihru\\b|habitacao a precos|habitacao condigna|custos controlados'],
    ['alojamento', 'Alojamento local', 'alojamento local|\\bal\\b|plataformas digitais|airbnb|alojamento turistico'],
    ['solo', 'Solo, construção e licenciamento', 'licenciament|\\bsolo\\b|solos|construc|urbaniz|urbanismo|loteament|\\bpdm\\b|ordenamento|rural|terrenos|edificabilidade|gestao urbanistica|\\bcodigo da construcao'],
    ['reabilitacao', 'Reabilitação e imóveis devolutos', 'reabilit|devolut|degrad|patrimonio edificado|obras de conservacao|eficiencia energetica dos edificios|isolamento termico|prediais'],
    ['semabrigo', 'Sem-abrigo', 'sem-abrigo|sem abrigo|situacao de sem|pessoas em situacao de sem'],
    ['transportes', 'Transportes públicos e mobilidade', 'transporte|ferroviari|ferrovia|comboio|\\bcp\\b|metro\\b|metropolitano|autocarro|passe|tgv|alta velocidade|mobilidade|ciclovia|bicicleta|carris|transtejo|mobilidade eletrica|tarifario'],
    ['estradas', 'Estradas, portagens e segurança rodoviária', 'estrada|rodovia|rodoviar|portagem|scut|autoestrada|ip\\d|a\\d{1,2}\\b|ponte|seguranca rodoviaria|circulacao|\\bacidentes? de viacao'],
    ['aeroportos', 'Aeroportos e portos', 'aeroport|\\bana\\b|luis de camoes|montijo|alcochete|portuari|\\bporto de|portos|maritim|navegacao|terminal']
  ],
  agricultura: [
    ['rendimento', 'Rendimento dos agricultores e PAC', 'pac\\b|politica agricola|rendimento|agricultores|jovens agricultores|subsidios|ajudas|apoios a agricultura|pagamentos diretos|preco(s)? (dos|ao) produtor|margens|cadeia de valor'],
    ['agua', 'Água, regadio e seca', 'agua|regadio|seca|barragem|alqueva|rega|irrigac|escassez|dessaliniza|reutilizacao de aguas'],
    ['pescas', 'Pescas e aquicultura', 'pesca|pescad|aquicultura|frota|lota|mar\\b|oceano|economia azul|marisqueir|pescado|quotas'],
    ['florestas', 'Florestas e incêndios', 'floresta|florestal|incendio|fogos rurais|\\bsgifr\\b|cadastro|matos|eucalipto|sapadores|gestao florestal|prevencao de incendios|autoridade'],
    ['producao', 'Produção local, pequena agricultura e biológica', 'biologic|agroecolog|producao local|circuitos curtos|pequena agricultura|agricultura familiar|mercados locais|produtos locais|soberania alimentar|autossufici|agricultura sustentavel|baldios'],
    ['animais', 'Pecuária e bem-estar animal', 'pecuaria|animais|bem-estar animal|gado|veterinari|touradas|abate|matadouro|zoonoses'],
    ['terra', 'Terra, jovens e acesso', 'terra\\b|bolsa de terras|arrendamento rural|propriedade rural|minifundio|emparcelamento|rural|ruralidade|explorac']
  ],
  defesa: [
    ['orcamento', 'Orçamento da Defesa e NATO', 'nato|2% do pib|orcamento|despesa (com a )?defesa|lei de programacao|investimento (em|na) defesa|meta|compromissos'],
    ['forcas', 'Forças Armadas: pessoal e carreiras', 'forcas armadas|militar|militares|efetivos|recrutamento|carreira|vencimentos|saude militar|reservistas|servico militar|ex-combatentes|veteranos'],
    ['equipamento', 'Equipamento e indústria de defesa', 'equipamento|material|navios|aeronaves|meios|industria de defesa|modernizacao|aquisicao|cibers|drones|armamento|fragatas'],
    ['servico', 'Serviço militar e voluntariado', 'servico militar|servico civico|voluntari|conscricao|servico nacional|obrigatorio'],
    ['paz', 'Paz, desarmamento e nuclear', 'paz\\b|desarm|nuclear|armas|corrida ao armamento|neutralidade|guerra|conflito|negociac']
  ],
  justica: [
    ['tribunais', 'Tribunais, lentidão e magistratura', 'tribunal|tribunais|magistrad|ministerio publico|processos|morosidade|lentidao|justica|julgamento|juiz|juizes|\\bcsm\\b|\\bcsmp\\b|\\bcej\\b|acesso ao direito|apoio judiciario'],
    ['corrupcao', 'Corrupção e transparência', 'corrupcao|transparencia|conflito de interesses|lobby|enriquecimento|branqueamento|crime economico|mecanismo nacional anticorrupcao|denunciantes|whistleblow|financiamento partidario'],
    ['policia', 'Polícias e forças de segurança', 'policia|psp\\b|\\bgnr\\b|forcas de seguranca|agentes|esquadras|policiamento|videovigilancia|seguranca publica|carreiras? policiais|pj\\b|policia judiciaria|\\bsef\\b|policia municipal'],
    ['prisoes', 'Prisões e reinserção', 'prisao|prisoes|estabelecimento prisional|reclus|reinsercao|penas|pena\\b|sistema prisional|guardas prisionais|liberdade condicional|execucao de penas'],
    ['crime', 'Crime, penas e segurança', 'crime|criminal|criminalidade|penal|violacao|pena(s)? (mais|de)|prisao perpetua|reincidente|cadastro criminal|criminosos|crime violento|trafico|droga'],
    ['direitos', 'Direitos, liberdades e garantias', 'direitos|liberdades|garantias|constituicao|constitucional|protecao de dados|privacidade|igualdade|discrimin|liberdade de|direitos fundamentais'],
    ['familia', 'Família, menores e violência doméstica', 'violencia domestica|menores|tutelar|adocao|familia|guarda|divorcio|maus-tratos|protecao de criancas|cpcj|vitimas|apoio a vitimas|menor'],
    ['imigracao', 'Imigração, fronteiras e asilo', 'imigra|fronteira|asilo|refugiad|estrangeir|expulsao|nacionalidade|aima|vistos|legalizacao|migrante|fluxos migratorios'],
    ['protecao', 'Proteção civil e emergência', 'protecao civil|bombeiro|socorro|emergencia|catastrofe|sismo|inundac|calamidade|resgate|anepc']
  ],
  ambiente: [
    ['clima', 'Clima e emissões', 'clima|emissoes|co2|carbono|neutralidade carbonica|aquecimento|descarbonizacao|gases com efeito|\\bpnec\\b|transicao climatica|\\blei de bases do clima|adaptacao as alteracoes|alteracoes climaticas'],
    ['energia', 'Energias renováveis e eficiência', 'renovav|solar|eolica|fotovoltaic|hidrogenio|eficiencia energetica|autoconsumo|comunidades de energia|combustiveis fosseis|carvao|gas natural|petroleo|prospecao|nuclear|biomassa|geotermia'],
    ['agua', 'Água, saneamento e secas', 'agua|saneamento|aguas residuais|seca|barragem|rios|ribeira|recursos hidricos|litoral|erosao costeira|\\bsimulacao|bacias hidrograficas|fugas'],
    ['residuos', 'Resíduos e economia circular', 'residuo|reciclag|economia circular|plastico|lixo|aterro|deposito|reutiliz|embalagens|descartavel|compostagem|desperdicio|incineracao'],
    ['natureza', 'Natureza, biodiversidade e áreas protegidas', 'biodiversidade|natureza|areas protegidas|especies|habitats|natura 2000|\\bicnf\\b|parques naturais|conservacao da natureza|fauna|flora|zonas humidas|mar\\b|oceano'],
    ['animais', 'Bem-estar animal', 'animal|animais|touradas|tauromaq|canil|abandono|maus-tratos a animais|cacar|caca\\b|circos|companhia|estatuto juridico dos animais|veterinar'],
    ['mobilidade', 'Mobilidade sustentável', 'mobilidade|transportes publicos|veiculos eletricos|mobilidade eletrica|bicicleta|ciclovia|passe|carros|poluicao|zonas de baixas emissoes|trotinete'],
    ['agricultura', 'Agricultura, floresta e solo', 'agricultura|florest|incendio|pesticida|agroecolog|solo|desertificacao|biologic|glifosato|monocultura|eucalipto'],
    ['minas', 'Minas, lítio e licenças', 'minas?\\b|litio|mineracao|prospecao|extracao|licenciamento ambiental|avaliacao de impacto|aaeA|impacto ambiental|pedreiras|licenca ambiental'],
    ['poluicao', 'Poluição, ar e ruído', 'poluicao|qualidade do ar|ruido|contaminac|toxic|quimic|amianto|radao|saude ambiental|poluentes|emissoes de|atmosfera']
  ],
  financas: [
    ['irs', 'IRS e rendimentos das famílias', 'irs|escalao|escaloes|rendimentos? das familias|jovens|imposto sobre o rendimento|deducao|deducoes|mínimo de existencia|minimo de existencia|taxa de irs|retencao na fonte|tributacao dos rendimentos|englobamento'],
    ['iva', 'IVA e impostos sobre o consumo', '\\biva\\b|imposto sobre o valor|isv\\b|iec|imposto sobre produtos petroliferos|\\bispa|imposto do selo|consumo|taxa reduzida|cabaz alimentar|bens essenciais|tabaco|imposto automovel'],
    ['patrimonio', 'Imposto sobre o património: IMI, IMT, herança', '\\bimi\\b|\\bimt\\b|patrimonio|heranc|sucessao|mais-valias|imposto de selo|adicional|riqueza|grandes fortunas|imposto sobre grandes|contribuic?ao extraordinaria|taxa de mais-valias'],
    ['empresas', 'IRC e impostos sobre empresas', 'irc|derrama|empresas|tributacao autonoma|lucros|grandes empresas|multinacionais|banca|bancos|sobrelucros|contribuicao do sector bancario|energeticas|offshore|paraisos fiscais|evasao'],
    ['divida', 'Dívida pública, défice e contas certas', 'divida|defice|excedente|contas certas|equilibrio orcamental|saldo orcamental|juros|orcamento|despesa publica|sustentabilidade das financas|regra de ouro|tratado orcamental|regras orcamentais|consolidacao'],
    ['fiscalidade', 'Fraude, evasão e administração fiscal', 'evasao|fraude|fuga ao fisco|fuga fiscal|autoridade tributaria|contencioso|inspecao tributaria|beneficios fiscais|codigo tributario|estabilidade fiscal|obrigacoes declarativas|paraisos fiscais|justica tributaria|administracao fiscal'],
    ['funcionarios', 'Função pública: carreiras e salários', 'funcao publica|funcionarios publicos|trabalhadores da administracao|carreiras|\\bsiadap\\b|descongelamento|progressao|vencimentos|remuneracoes|administracao publica|tabela remuneratoria|trabalhadores em funcoes publicas'],
    ['seguranca', 'Segurança social: financiamento', 'seguranca social|contribuic|taxa social unica|\\btsu\\b|capitalizacao|fundo de estabilizacao|plafonamento|sustentabilidade'],
    ['europa', 'Fundos europeus e PRR', 'fundos europeus|\\bprr\\b|portugal 2030|execucao|fundos|bruxelas|uniao europeia|subvencoes|programa operacional']
  ],
  externos: [
    ['ue', 'União Europeia e orçamento europeu', 'uniao europeia|\\bue\\b|europeu|europeia|bruxelas|tratados|parlamento europeu|comissao europeia|quadro financeiro|zona euro|euro\\b|integracao europeia|federal|soberania|mercado unico|pacto de estabilidade'],
    ['nato', 'NATO e defesa europeia', 'nato|otan|defesa europeia|exercito europeu|seguranca europeia|atlantic|alianca atlantica|defesa comum'],
    ['comunidades', 'Comunidades portuguesas e emigrantes', 'comunidades portuguesas|emigrantes|emigracao|diaspora|consulados|rede consular|voto dos emigrantes|portugueses no estrangeiro|retorno|conselho das comunidades|lusodescendentes'],
    ['cplp', 'Lusofonia e CPLP', 'cplp|lusofon|lingua portuguesa|paises de lingua|africa|angola|mocambique|cabo verde|brasil|timor|guine|sao tome|lusofonia'],
    ['cooperacao', 'Cooperação e ajuda ao desenvolvimento', 'cooperacao|desenvolvimento|ajuda publica|ajuda humanitaria|ods\\b|objetivos de desenvolvimento|camoes|solidariedade internacional|ajuda ao desenvolvimento'],
    ['paz', 'Paz, guerra e direito internacional', 'paz|guerra|conflito|ucrania|russia|palestina|israel|gaza|direito internacional|onu\\b|naco|sancoes|armas|nuclear|desarmamento|medio oriente|china|estados unidos|diplomacia'],
    ['comercio', 'Comércio externo e acordos', 'comercio|acordo|mercosul|exportac|importac|tratado de comercio|ceta|tarifas|protecionismo|internacionalizacao|globalizacao|ttip'],
    ['migracoes', 'Migrações e asilo na Europa', 'migrac|asilo|refugiad|imigra|fronteira|frontex|pacto das migracoes|schengen|fluxos|acolhimento']
  ],
  reforma: [
    ['autarquias', 'Poder local, freguesias e municípios', 'autarquia|autarquias|municipio|freguesia|poder local|camaras?\\b|juntas|lei das financas locais|descentraliz|competencias|ccdr|comunidades intermunicipais|\\bcim\\b|areas metropolitanas'],
    ['regionalizacao', 'Regionalização', 'regionaliz|regioes administrativas|referendo|regioes autonomas|regioes|nuts|cidadania regional|governo regional'],
    ['administracao', 'Administração pública: serviços e digital', 'administracao publica|servicos publicos|digital|burocracia|simplex|simplific|balcao|loja do cidadao|interoperab|chave movel|cidadao|desmaterializacao|portal|atendimento|inteligencia artificial'],
    ['eleitoral', 'Sistema eleitoral e partidos', 'sistema eleitoral|circulos|circulo|votos|voto|eleitor|eleicoes|partidos|financiamento dos partidos|deputados|mandatos|assembleia da republica|lei eleitoral|abstencao|presidencial|voto eletronico|voto antecipado|assembleia'],
    ['transparencia', 'Transparência e ética pública', 'transparencia|etica|incompatibilidades|impedimentos|conflito de interesses|registo de interesses|lobby|declaracao de rendimentos|corrupcao|controlo|auditoria|tribunal de contas|integridade'],
    ['carreiras', 'Carreiras e gestão do Estado', 'carreiras|dirigentes|recrutamento|cargos dirigentes|gestao publica|avaliacao|\\bcresap\\b|administracao|meritocracia|nomeacoes|politicas publicas|politica publica|lideranca'],
    ['participacao', 'Participação dos cidadãos e democracia', 'participacao|consulta|referendo|orcamento participativo|peticao|iniciativa legislativa|iniciativa popular|democracia|cidadania|debate|audicao|assembleias de cidadaos|participativ'],
    ['constituicao', 'Constituição e instituições', 'constituicao|revisao constitucional|presidente da republica|tribunal constitucional|semipresidencialismo|forma de governo|republica|monarquia|senado|camara unica|dois mandatos|instituic']
  ]
};

/** Topic ids of a quote in a theme (empty = none: it is then only under «Outros assuntos»). */
const COMPILED = new Map();
const compiled = theme => {
  let c = COMPILED.get(theme);
  if (!c) { c = (TOPICS[theme] ?? []).map(([id, , re]) => [id, new RegExp(re.toLowerCase(), 'u')]); COMPILED.set(theme, c); }
  return c;
};
export function topicsOf(theme, quote) {
  const t = fold(quote);
  return compiled(theme).filter(([, re]) => re.test(t)).map(([id]) => id);
}

/**
 * What a proposal's first words say about it, by its opening verb only (nothing is read into the rest of the sentence):
 *  `mantem`: it opens by asking to keep or carry on what exists («Manter…», «Continuar…», «Preservar…»);
 *  `recusa`: it opens by saying no («Não…», «Rejeitar…», «Recusar…», «Opor-se…»);
 *  otherwise nothing (a measure to change or to create).
 * A programme that stays silent on something says nothing about wanting to keep it: silence is never a stance.
 */
const KEEP = /^(manter|manutencao|continuar|continuacao|preservar|preservacao|conservar|conservacao|salvaguardar|salvaguarda)\b/;
const REFUSE = /^(nao\s+\w+(ar|er|ir|or)\b|nem\b|rejeitar|rejeicao|recusar|recusa|opor-se|oposicao)/;
export function stanceOf(quote) {
  const t = fold(quote.replace(/^[\s«"'(–—-]+/, ''));
  if (KEEP.test(t)) return 'mantem';
  if (REFUSE.test(t)) return 'recusa';
  return null;
}
