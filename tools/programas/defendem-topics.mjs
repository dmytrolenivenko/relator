// «O que defendem»: the topics inside each theme, and the two things a proposal's first words can say.
// A topic is a fixed list of word-stems (no AI, no judgement): a proposal belongs to a topic when its quote uses one of the stems.
// Each stem must start a word («agua» finds «água» and «águas», never «aguardar»); `\\b` closes a word where a stem must not grow
// («\\bal\\b» is «AL», not «alargar»). The quote is matched with accents and case removed. A proposal can sit in several topics, or in
// none (then it is only under «Outras propostas do tema»). Reviewed on 17 Nov 2026 against samples of every topic and of what fell in
// none. tools/test/defendem-data.test.mjs pins the rules; the page prints them (RULE_ASSUNTOS).
export const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** theme key → [topic id, label, stems (alternatives of a regex source, matched at the start of a word of the folded quote)]. */
export const TOPICS = {
  saude: [
    ['sns', 'SNS: organização, gestão e privados', 'servico nacional de saude|sns\\b|hospita|ulS\\b|unidades locais de saude|centros clinicos|gestao (publica|privada|clinica)|parcerias? publico|convencionad|setor (privado|social) (da|na) saude|sector (privado|social)|unidades privadas|licenciamento de unidades|plano nacional de saude|estatuto do sns|direcao executiva'],
    ['medicos', 'Médicos, enfermeiros e carreiras da saúde', 'medicos?\\b(?! de familia)|enfermeir|profissionais de saude|carreiras? (medica|de enfermagem|especial|dos profissionais)|dedicacao plena|dedicacao exclusiva|internato|tecnicos (superiores )?de (saude|diagnostico)|farmaceuticos|desgaste rapido|contratar profissionais|recursos humanos (da|na|do) (saude|sns)'],
    ['primarios', 'Médico de família e centros de saúde', 'medicos? de familia|cuidados (de saude )?primarios|centros? de saude|utentes sem|usf\\b|unidades de saude familiar|saude familiar|cuidados de proximidade|apoio domiciliario|equipas de apoio domiciliario'],
    ['urgencias', 'Urgências, listas de espera e cirurgias', 'urgenc|emergencia medica|pre-hospitalar|inem\\b|listas? de espera|tempos? (maximos )?de (resposta|espera)|cirurgi|sigic\\b|consultas? de especialidade|vias verdes|helicoptero'],
    ['mental', 'Saúde mental', 'saude mental|psiquiatr|psicolog|suicid|bem-estar emocional|perturbac(ao|oes) mental|perturbacoes mentais|solidao'],
    ['doencas', 'Doenças: cancro, crónicas, raras e VIH', 'doenca|doentes|cancro|oncolog|diabet|demencia|alzheimer|parkinson|esclerose|hiv\\b|vih\\b|sida\\b|hepatite|cronic|raras\\b|avc\\b|cardiovascul|profilaxia|tuberculose|endometriose'],
    ['medicamentos', 'Medicamentos e farmácias', 'medicament|farmac|genericos|biossimilares|comparticipa|dispositivos medicos|vacin|infarmed\\b|canabis|cannabis|autocultivo'],
    ['idosos', 'Cuidados continuados, paliativos e cuidadores', 'cuidados continuados|paliativ|cuidador|lares?\\b|estruturas residenciais para pessoas idosas|envelhec|idosos?\\b|longevidade|demencias'],
    ['reprodutiva', 'Gravidez, parto e saúde reprodutiva', 'gravidez|gravidas|parto\\b|partos\\b|obstetric|maternidade|reprodut|aborto|interrupcao voluntaria|ivg\\b|procriacao|fertilidade|contracec|pma\\b|planeamento familiar|primeiros 1.000 dias|saude materna|menstrua|mgf\\b|mutilacao genital'],
    ['oral', 'Saúde oral, visão e audição', 'saude oral|dentist|medicina dentaria|cheque-dentista|oftalmolog|optometr|audicao|auditiv|oculos'],
    ['prevencao', 'Prevenção, alimentação e dependências', 'prevencao|rastreio|tabac|alcool|bebidas alcoolicas|toxicodepend|comportamentos aditivos|adicoes|drogas|reducao de riscos|obesidade|nutric|alimentacao saudavel|alimentos prejudiciais|sedentarismo|literacia em saude|estilos de vida|suporte basico de vida|saude publica'],
    ['digital', 'Saúde digital e dados', 'digital|telemedicina|teleconsulta|telessaude|registo de saude|processo clinico|dados de saude|dados clinicos|receita eletronica|sns 24|linha sns|plataforma unica|inteligencia artificial|interoperab']
  ],
  trabalho: [
    ['salarios', 'Salários e salário mínimo', 'salari|ordenado|remuneraca|remuneracoes|retribuic|rmmg\\b|smn\\b|poder de compra|transparencia salarial|diferencas salariais'],
    ['pensoes', 'Pensões e reforma', 'pensao|pensoes|pensionist|reforma antecipada|reformas? antecipadas?|idade (legal )?(de|da) reforma|aposenta|complemento solidario|fator de sustentabilidade|regime de capitalizacao|modelo multipilar|plafonamento|caixa de 1927|anos de descontos'],
    ['contratos', 'Contratos, precariedade e despedimentos', 'precari|contratos? (a termo|de trabalho|sem termo|temporarios)|despedimento|falsos recibos|recibos verdes|trabalho temporario|outsourcing|contratacao colectiva|contratacao coletiva|negociacao colectiva|negociacao coletiva|caducidade|codigo do trabalho|aviso previo|sindica|greve|plataformas digitais|trabalho digno|direitos laborais'],
    ['horario', 'Horários, férias e conciliação', 'horario|semana de (4|quatro)|ferias|jornada|teletrabalho|conciliacao|banco de horas|turnos|trabalho noturno|dias de descanso|feriado|desligar|faltas'],
    ['parentalidade', 'Licenças, filhos e natalidade', 'licencas? (parenta|de (maternidade|paternidade))|parentalidade|natalidade|abono|filhos|creches?\\b|assistencia (a|aos) (filhos|membro)|familias numerosas|criancas'],
    ['pobreza', 'Pobreza e apoios sociais', 'pobreza|rendimento social|prestac(ao|oes) socia|apoios? socia|exclusao social|carencia|vulnerab|sem-abrigo|sem abrigo|tarifa social|banco alimentar|solidao|acao social|inclusao social|subsidio social|rsi\\b|ipss|instituicoes particulares de solidariedade|economia social'],
    ['desemprego', 'Desemprego, emprego e formação', 'desemprego|desempregad|subsidio de desemprego|iefp\\b|emprego jovem|primeiro emprego|jovens (desempregados|trabalhadores)|formacao profissional|requalificacao|reconversao|estagio|criacao de emprego|postos de trabalho|mercado de trabalho|empregabilidade'],
    ['deficiencia', 'Pessoas com deficiência', 'deficiencia|incapacidade|acessibilidade|autismo|lingua gestual|produtos de apoio|atestado multiuso|vida independente|cuidador informal|cuidadores informais'],
    ['idosos', 'Pessoas idosas e cuidadores', 'idosos?\\b|pessoas idosas|envelhec|lares?\\b|estruturas residenciais|terceira idade|seniores|cuidados continuados|servico nacional de cuidados|cuidadores'],
    ['seguranca', 'Segurança, saúde e inspeção no trabalho', 'acidentes? de trabalho|doencas profissionais|seguranca e saude no trabalho|saude no trabalho|act\\b|autoridade para as condicoes do trabalho|inspecao do trabalho|inspecoes|fiscalizacao (laboral|das condicoes)|assedio'],
    ['carreiras', 'Carreiras e profissões', 'carreiras?\\b|desgaste rapido|valorizacao (das|de) (profiss|carreiras)|profissao|profissoes|ordens profissionais|reconhecimento de qualificacoes|avaliacao (de|do) desempenho|estatuto profissional'],
    ['futuro', 'Tecnologia, IA e o futuro do trabalho', 'automac|inteligencia artificial|algoritm|robotiz|transicao digital|economia digital|competencias digitais'],
    ['imigracao', 'Trabalhadores imigrantes', 'imigra|migrante|estrangeir|refugiad|asilo|trabalhadores sazonais|aima\\b|vistos?\\b|integracao de'],
    ['igualdade', 'Igualdade e discriminação', 'igualdade|discrimin|genero|mulheres|lgbt|racis|minorias|ciganos|afrodescendentes|paridade|quotas']
  ],
  educacao: [
    ['professores', 'Professores e carreira docente', 'professor|docente|educadores de infancia|carreira docente|escal(ao|oes)|tempo de servico|colocac|concursos? de (professores|docentes)|quotas no acesso|reforma antecipada|formacao (inicial|continua) de professores'],
    ['escola', 'Escola, currículos e exames', 'curricul|exames?\\b|provas (de afericao|finais|nacionais)|avaliacao externa|programas escolares|ensino (basico|secundario)|ciclos? (de ensino|do ensino)|1\\.o ciclo|disciplinas?\\b|manuais|autonomia das escolas|agrupamentos|matriculas|turmas|alunos por turma|abandono escolar|sucesso escolar|insucesso|retencoes|escola publica|escolaridade obrigatoria|ensino hibrido|calendario escolar'],
    ['superior', 'Ensino superior e estudantes', 'ensino superior|universid|politecnic|propina|instituicoes de ensino superior|ies\\b|estudantes|erasmus|residencias (universitarias|de estudantes|estudantis)|alojamento (estudantil|para estudantes)|acao social (no ensino superior|escolar no superior)|bolsas? de estudo|mestrado|licenciatura|academic|acesso ao ensino superior|numerus clausus|estatutos especiais'],
    ['ciencia', 'Ciência e investigação', 'ciencia|cientific|investigac|investigador|fct\\b|bolsas? de (doutoramento|investigacao)|doutorad|doutoramento|laboratorios|i&d|inovacao|repositorios abertos|acesso aberto|biobanc|recursos geneticos'],
    ['pre', 'Creches e pré-escolar', 'creche|pre-escolar|pre escolar|jardins? de infancia|educacao de infancia|primeira infancia|0-6 anos|0 aos 6|3 anos'],
    ['inclusiva', 'Educação inclusiva e apoios', 'inclusiv|necessidades (educativas|especiais|especificas)|educacao especial|dislexia|apoio educativo|terapeut|psicologos (escolares|em todas)|psicologo|mediadores|imigrantes|portugues lingua nao materna|refugiados|lingua gestual'],
    ['digital', 'Escola digital e literacia', 'digital|literacia|tecnologi|computador|inteligencia artificial|ensino a distancia|competencias digitais|programacao|ecras|telemoveis'],
    ['adultos', 'Formação de adultos e ensino profissional', 'ao longo da vida|formacao de adultos|educacao e formacao de adultos|qualifica|ensino profissional|cursos profissionais|reconhecimento (de|e validacao de) competencias|requalificacao|oferta formativa|cursos tecnicos|ctesp\\b|transicao para o mercado de trabalho|ensino dual'],
    ['apoios', 'Refeições, manuais, transportes e ação social', 'refeic|cantina|transporte escolar|manuais escolares|acao social escolar|material escolar|materiais escolares|gratuit|leite escolar|fruta escolar|pequeno-almoco'],
    ['cidadania', 'Cidadania, bullying e educação sexual', 'cidadania|bullying|educacao sexual|sexualidade|consentimento|igualdade de genero|educacao para a saude|educacao emocional|violencia (escolar|no namoro)|lgbt|educacao ambiental|sustentabilidade'],
    ['escolha', 'Ensino público, privado e liberdade de escolha', 'cheque-ensino|cheque ensino|vales?\\b|liberdade de escolha|ensino (privado|particular|cooperativo)|particular e cooperativo|contratos de associacao|escolas privadas|financiamento por aluno'],
    ['artes', 'Artes e desporto na escola', 'ensino artistico|artes|musica|danca|teatro|cinema|educacao fisica|desporto escolar|enriquecimento curricular|atividade fisica']
  ],
  cultura: [
    ['financiamento', 'Financiamento da cultura e artistas', 'financiamento (da|para a|das|plurianual) (cultura|artes|estruturas)|orcamento (do estado )?(para a|da) cultura|1% |apoios? (as|a) artes|dgartes|artistas|criadores|estatuto (do|dos) (artista|profissionais da cultura)|profissionais da cultura|trabalhadores da cultura|mecenato|direitos de autor|autores|interpretes|fundo de fomento cultural|servico publico de cultura|instituicoes culturais|tecido cultural|apoio a criacao|concursos de apoio'],
    ['patrimonio', 'Património, museus e arquivos', 'patrimonio|museu|monumento|arquivo|biblioteca|arqueolog|bens culturais|palacios|castelos|restauro|cinemateca|unesco'],
    ['media', 'Comunicação social e jornalismo', 'comunicacao social|rtp\\b|lusa\\b|jornalis|imprensa|media\\b|meios de comunicacao|orgaos de comunicacao|audiovisual|servico publico de (radio|televisao)|radio|televisao|publicacoes periodicas|porte pago|verificadores de factos|desinformacao|liberdade de imprensa|erc\\b|regulador'],
    ['cinema', 'Cinema, música e espetáculos', 'cinema|filme|ica\\b|musica|teatro|danca|espetacul|espectacul|festiva|artes performativas|circo|salas de espetaculo|bilhet'],
    ['desporto', 'Desporto e atividade física', 'desporto|desportiv|atletas|atividade fisica|actividade fisica|clubes|futebol|federac|olimpic|paralimpic|educacao fisica|equipamentos desportivos|ginasio|alto rendimento|instalacoes desportivas|prid\\b|violencia no desporto|claques'],
    ['lingua', 'Língua portuguesa e línguas regionais', 'lingua portuguesa|lusofon|cplp\\b|camoes|diaspora|cultura portuguesa|ensino do portugues|linguas regionais|mirandes|lingua gestual|lingua e (a )?cultura'],
    ['juventude', 'Juventude e associativismo', 'juventude|jovens|associativismo|associacoes|cartao jovem|voluntariado|parlamento dos jovens|cheque-livro|coletividades|movimento associativo'],
    ['livro', 'Livro e leitura', 'livro|livrarias|leitura|plano nacional de leitura|escritor|editor|literatura|cheque-livro'],
    ['acesso', 'Acesso à cultura no território', 'acesso a cultura|democratizacao da cultura|descentraliz|territorio|rede (de|nacional de) (teatros|cineteatros|museus|bibliotecas)|equipamentos culturais|programacao cultural|gratuit|publicos|interior|municipios'],
    ['memoria', 'Memória, história e identidade', 'memoria|historia|historic|colonial|descobrimentos|25 de abril|identidade (nacional|cultural)|woke|ideologia de genero|tradic|cultura popular|tauromaquia|touradas']
  ],
  economia: [
    ['empresas', 'Empresas, PME e burocracia', 'pme\\b|pmes\\b|empresas|empresarial|empresarios|burocracia|licenciamento|simplex|simplific|empreendedor|startup|start-up|tecido empresarial|microempresas|custos de contexto|sandbox'],
    ['impostos_emp', 'Impostos e incentivos às empresas', 'irc\\b|derrama|tributacao autonoma|incentivos fiscais|beneficios fiscais|fiscalidade|taxa de irc|imposto sobre as empresas|majora|creditos? fisca'],
    ['inovacao', 'Inovação, indústria e exportações', 'inovacao|industria|industrial|exporta|internacionaliz|tecnologi|reindustrializ|cadeias de valor|competitividade|produtividade|inteligencia artificial|biotecnologia|software|incubadora|aceleradora|fab labs|living labs|videojogo|semicondutor|agendas mobilizadoras|clusters?\\b|polos'],
    ['energia', 'Energia, combustíveis e preços', 'energia|eletricidade|electricidade|gas\\b|combustiveis|petroleo|refinaria|renovav|tarifa|precos da energia|sector energetico|eletrointensiv|hidrogenio'],
    ['turismo', 'Turismo', 'turism|turista|hotelaria|hoteleir|restauracao|alojamento local|destino portugal'],
    ['consumidores', 'Consumidores, preços e concorrência', 'consumidor|concorrencia|controlo de precos|precos (dos|de) bens|inflacao|cartel|monopolio|cabaz|credito ao consumo|bancos?\\b|banca\\b|seguradora|comissoes bancarias|livro de reclamacoes|literacia financeira|arbitragem de consumo|obsolescencia|indice de reparacao|direito a reparacao|pagamento eletronico|margens'],
    ['publico', 'Empresas públicas e privatizações', 'empresas publicas|privatiza|nacionaliz|sector empresarial do estado|setor empresarial do estado|tap\\b|ctt\\b|cgd\\b|caixa geral|golden share|parcerias publico|estrutura acionista|banco publico'],
    ['fundos', 'Investimento e fundos europeus', 'fundos europeus|prr\\b|portugal 2030|pt2030|investimento|capitaliza|banco (portugues )?de fomento|bpf\\b|capital de risco|mercado de capitais|bolsa\\b|investidores|captacao de investimento'],
    ['regional', 'Interior e coesão territorial', 'coesao|interior|baixa densidade|despovoamento|desertificacao|periferia|regioes|desenvolvimento (regional|local)|territorio|economias locais|mundo rural'],
    ['mar', 'Economia do mar', 'economia do mar|economia azul|naval|construcao (e reparacao )?naval|portuari|pescado|recursos (vivos )?marinhos|maritim|mar\\b|oceano|atlantic|biotecnologia azul'],
    ['regulacao', 'Reguladores e ordens profissionais', 'regulador|entidades reguladoras|ordens profissionais|profissoes (reguladas|autorreguladas)|insolvenc|justica economica|recuperacao de empresas|autoridade da concorrencia'],
    ['circular', 'Economia circular e reparação', 'economia circular|reutiliz|reciclag|retoma|reparacao|recondicion|desperdicio'],
    ['jogo', 'Jogo e apostas', 'jogos? (de (azar|fortuna)|e apostas|online)|apostas|raspadinha|casino|euromilhoes|ludopatia']
  ],
  habitacao: [
    ['rendas', 'Rendas e arrendamento', 'arrend|rendas?\\b|inquilin|senhori|despejo|renda acessivel|contratos? de arrendamento|nrau\\b|lei das rendas|porta 65|subsidiacao aos arrendatarios|apoio (ao pagamento )?da renda|atualizacao de rendas'],
    ['compra', 'Comprar casa: crédito, impostos e jovens', 'credito (a|a habitacao|habitacao|bonificado)|hipotec|prestac(ao|oes) da casa|compra de (casa|habitacao|imoveis)|1\\.a habitacao|primeira habitacao|habitacao propria|garantia (publica|do estado)|imt\\b|imposto de selo|aquisicao de (casa|habitacao)|taxas de juro|euribor|poupanca|nao residentes|vistos gold|jovens'],
    ['publica', 'Habitação pública e acessível', 'habitacao (publica|acessivel|a custos|social|cooperativ|a precos)|parque (habitacional|publico)|cooperativas? de habitacao|programa de arrendamento acessivel|1\\.o direito|primeiro direito|bairros? (social|sociais|municipais)|ihru\\b|habitacao condigna|custos controlados|construcao publica|investimento publico (na|em) habitacao|bolsa (publica )?de (fogos|imoveis)|imoveis publicos|patrimonio publico|gabinetes de apoio a habitacao'],
    ['alojamento', 'Alojamento local e turismo', 'alojamento local|al\\b|plataformas digitais de alojamento|airbnb|alojamento turistico|pressao turistica|licencas de al'],
    ['solo', 'Solo, construção e licenciamento', 'licenciament|licen-ciamento|solo\\b|solos\\b|construc|urbaniz|urbanismo|urbanistic|loteament|pdm\\b|ordenamento do territorio|planos diretores|terrenos|edificabilidade|codigo da construcao|deferimento tacito|rjigt\\b|instrumentos de gestao territorial|cidades de 15 minutos|centralidades'],
    ['reabilitacao', 'Reabilitação, imóveis vazios e eficiência', 'reabilit|devolut|degrad|patrimonio edificado|obras|eficiencia energetica (dos edificios|na habitacao|das habitacoes)|isolamento termico|conforto termico|pobreza energetica|amianto|imi\\b|valor patrimonial|vpt\\b|casa, conforto e clima|edificios'],
    ['semabrigo', 'Sem-abrigo e emergência habitacional', 'sem-abrigo|sem abrigo|situacao de sem|housing first|housing-first|emergencia habitacional|alojamento temporario|alojamento de emergencia'],
    ['ferrovia', 'Comboio e ferrovia', 'ferroviar|ferrovia|comboio|cp\\b|alta velocidade|tgv\\b|linhas? (ferrea|do|da|de) |bitola|eletrificacao|terceira travessia|ip\\b|infraestruturas de portugal'],
    ['transportes', 'Transportes públicos e mobilidade', 'transportes? (publico|coletivo|de passageiros)|metro\\b|metropolitano|metro do|autocarro|passes?\\b|mobilidade|ciclovia|bicicleta|carris|transtejo|stcp|tarifario|tvde\\b|taxi|trotinete|carregamento|veiculos eletricos|faixas bus|estacionamento'],
    ['estradas', 'Estradas, portagens e segurança rodoviária', 'estrada|rodovia|rodoviar|portage|scut|ex-scut|autoestrada|auto-estrada|ic\\d|ip\\d|a\\d{1,2}\\b|pontes?\\b|seguranca rodoviaria|sinistralidade|acidentes? (de viacao|rodoviarios)|carta de conducao|velocidade'],
    ['aeroportos', 'Aeroportos, portos e aviação', 'aeroport|ana\\b|luis de camoes|montijo|alcochete|aviacao|voos|espaco aereo|companhias aereas|portuari|porto de|portos\\b|maritim|navegacao|terminal|cabotagem|ligacoes aereas|tap\\b'],
    ['redes', 'Telecomunicações, água e outras redes', 'telecomunica|rede movel|5g\\b|fibra|internet|cabos submarinos|banda larga|cobertura de rede|abastecimento de agua|saneamento|aguas pluviais|drenagem|infraestruturas (basicas|essenciais)']
  ],
  agricultura: [
    ['rendimento', 'Rendimento dos agricultores e PAC', 'pac\\b|politica agricola comum|rendimento|agricultores|jovens agricultores|subsidios|ajudas|apoios a agricultura|pagamentos diretos|precos? (dos|ao|justos? ao) produtor|margens|cadeia (de valor|agroalimentar)|organizacoes de produtores|seguro de colheitas|seguros agricolas|intermediacao|grande distribuicao|fileira'],
    ['agua', 'Água, regadio e seca', 'agua\\b|regadio|seca\\b|secas\\b|barragen|barragem|alqueva|rega\\b|perimetros de rega|irrigac|escassez|dessaliniza|reutilizacao de aguas|aquiferos|armazenamento de agua'],
    ['pescas', 'Pescas e aquicultura', 'pesca|pescad|aquicultura|frota|lota\\b|lotas\\b|marisqu|pescado|quotas de pesca|aparelhos de pesca|mar\\b|oceano|economia azul|espaco maritimo'],
    ['florestas', 'Florestas e incêndios', 'floresta|florestal|incendio|fogos? rura|fogo controlado|uso de fogo|sgifr\\b|cadastro|matos|eucalipt|sapadores|gestao florestal|montado|sobreiro|azinh|pinhal|madeira\\b|resina|baldios|condominios de aldeia'],
    ['producao', 'Biológico, local e soberania alimentar', 'biologic|agroecolog|producao local|circuitos curtos|pequena agricultura|agricultura familiar|pequenos agricultores|mercados locais|produtos locais|soberania alimentar|autossufici|autoabastecimento|agricultura (sustentavel|regenerativa)|pastoreio|racas autoctones|sementes|patentes|transgenic|ogm\\b'],
    ['animais', 'Pecuária e bem-estar animal', 'pecuar|animais|bem-estar animal|bem- -estar|gado|veterinari|sanidade animal|abate|matadouro|zoonoses|pintainhos|explorac(ao|oes) (de animais|pecuarias|intensivas)|producao intensiva|origem animal|cativeiro|leite'],
    ['terra', 'Terra, mundo rural e jovens', 'terras?\\b|bolsa de terras|arrendamento rural|propriedade rural|minifundio|emparcelamento|mundo rural|ruralidade|territorios rurais|aldeias|explorac(ao|oes) (agricola|familiar)|despovoamento'],
    ['inovacao', 'Inovação, digital e conhecimento agrícola', 'inovacao|digitaliz|investigacao|conhecimento|capacitacao|aconselhamento tecnico|extensao rural|agricultura de precisao|tecnologi|melhores praticas'],
    ['solo', 'Solo, pesticidas e fertilizantes', 'solo\\b|solos\\b|pesticida|fitofarmac|fitossanit|fertilizante|adubos|glifosato|qualidade do solo|aptidao|uso dos solos|erosao']
  ],
  defesa: [
    ['orcamento', 'Orçamento da Defesa e NATO', 'nato\\b|otan\\b|2% do pib|3,5%|orcamento|despesa (com a )?defesa|lei de programacao|investimento (em|na) defesa|compromissos|fundos|financiamento|redirecionad'],
    ['forcas', 'Militares: pessoal e carreiras', 'forcas armadas|militar|militares|efetivos|recrutamento|carreira|vencimentos|saude militar|reservistas|ex-combatentes|antigos? combatentes|veteranos|pracas\\b|quadros permanentes|associacoes profissionais|subsidio de insularidade|condicao militar'],
    ['equipamento', 'Equipamento e indústria de defesa', 'equipamento|material|navios|aeronaves|meios\\b|industria (de|da) defesa|base tecnologica|cluster|duplo uso|modernizacao|aquisicao|drones|armamento|fragatas|submarinos|idd\\b|consorcios'],
    ['ciber', 'Ciberdefesa e novas ameaças', 'ciber|espaco\\b|inteligencia artificial|sistemas autonomos|ameacas (hibridas|emergentes)|desinformacao|cabos submarinos|infraestruturas criticas|dimensoes complexas'],
    ['servico', 'Serviço militar e reserva', 'servico militar|servico civico|voluntari|conscricao|servico nacional|obrigatorio|reserva|mobilizacao|regime de contrato'],
    ['soberania', 'Mar, soberania e missões', 'mar\\b|maritim|soberania|missoes|missao|forcas nacionais destacadas|busca e salvamento|resgate|protecao civil|plataforma continental|atlantico|zona economica'],
    ['paz', 'Paz, desarmamento e Ucrânia', 'paz\\b|desarm|nuclear|armas\\b|corrida ao armamento|neutralidade|guerra|conflito|ucrania|russia'],
    ['lei', 'Leis e organização da Defesa', 'lei (da|de) defesa|lei organica|estrategia (da|de) defesa|conceito estrategico|estado-maior|chefia|organizacao|tutela|formacao e educacao estrategica|ministerio da defesa']
  ],
  justica: [
    ['tribunais', 'Tribunais e rapidez da justiça', 'tribuna|magistrad|ministerio publico|procuradoria|processos|megaprocessos|morosidade|lentidao|celeridade|julgamento|juiz|juizes|csm\\b|csmp\\b|cej\\b|oficiais de justica|organizacao judiciaria|justica administrativa|arbitra|meios alternativos|julgados de paz|mapa judiciario'],
    ['acesso', 'Acesso à justiça e advogados', 'acesso ao direito|acesso a justica|apoio judiciario|custas|taxas de justica|advogad|ordem dos advogados|solicitador|patrono|defensor publico|provedor'],
    ['corrupcao', 'Corrupção e transparência', 'corrupcao|transparencia|conflito de interesses|lobby|enriquecimento|branqueamento|crime economico|criminalidade economica|mecanismo nacional anticorrupcao|denunciante|whistleblow|financiamento partidario|contas dos partidos|magnitsky|titulares de cargos'],
    ['policia', 'Polícias e forças de segurança', 'policia|psp\\b|gnr\\b|forcas de seguranca|forcas e servicos de seguranca|agentes|esquadras|postos territoriais|policiamento|videovigilancia|bodycam|seguranca publica|seguranca interna|pj\\b|unef\\b|sef\\b|policia municipal'],
    ['prisoes', 'Prisões e reinserção', 'prisao|prisoes|prisiona|estabelecimentos? prisiona|reclus|reinsercao|reintegra|guardas prisionais|liberdade condicional|execucao de penas|pulseira'],
    ['crime', 'Crime e penas', 'crime|crimes|criminal|criminalidade|penal|penas?\\b|prisao perpetua|castracao|reincid|criminosos|trafico|droga|agravar|moldura|cadeia\\b|investigacao criminal|forense|ciberseguranca|cibercrime'],
    ['direitos', 'Direitos, liberdades e garantias', 'direitos (fundamentais|humanos|civis|das pessoas|lgbt)|liberdades?\\b|garantias|protecao de dados|privacidade|liberdade de (expressao|religiao|reuniao)|discrimin|registo civil|nome proprio|identidade de genero|autodeterminacao|eutanasia|morte medicamente assistida|testamento vital|mutilacao'],
    ['familia', 'Crianças, família e violência doméstica', 'violencia domestica|violencia (contra as mulheres|de genero|sexual|no namoro)|vitimas|casas-abrigo|menores|crianca|criancas|tutelar|adocao|acolhimento|guarda\\b|divorcio|responsabilidades parentais|maus-tratos|cpcj\\b|comissoes de protecao|provedor da crianca|gerac(ao|oes) futuras'],
    ['imigracao', 'Imigração, fronteiras e nacionalidade', 'imigra|fronteira|asilo|refugiad|estrangeir|expulsao|afastamento|nacionalidade|aima\\b|vistos?\\b|legalizacao|regulariz|migrante|fluxos migratorios|autorizac(ao|oes) de residencia|manifestac(ao|oes) de interesse'],
    ['protecao', 'Proteção civil, bombeiros e emergência', 'protecao civil|bombeir|socorro|emergencia|catastrofe|sism|inundac|calamidade|resgate|anepc\\b|salvamento|nadadores-salvadores|banhistas|riscos naturais'],
    ['armas', 'Armas, caça e segurança privada', 'armas?\\b|caca\\b|cacador|carta de cacador|seguranca privada|explosivos|pirotecnia'],
    ['eleicoes', 'Eleições, partidos e participação', 'voto|votar|eleic|eleitor|eleitoral|partidos|assinaturas|referendo|peticao|iniciativa (legislativa|popular)|deputados|assembleia da republica|recenseamento']
  ],
  ambiente: [
    ['clima', 'Clima e emissões', 'clima|emissoes|co2\\b|carbono|neutralidade carbonica|aquecimento global|descarboniz|gases (com|de) efeito de estufa|pnec\\b|transicao (climatica|justa|verde)|adaptacao|alteracoes climaticas|lei de bases do clima|eventos extremos|meteorolog'],
    ['energia', 'Energia renovável e eficiência', 'renovav|solar|eolic|fotovoltaic|paineis|hidrogenio|eficiencia energetica|autoconsumo|comunidades de energia|combustiveis fosseis|carvao|gas natural|petroleo|nuclear|biomassa|geotermi|isp\\b|centros de dados|consumo energetico|rede eletrica|transicao energetica|offshore'],
    ['agua', 'Água, rios e litoral', 'agua\\b|aguas\\b|saneamento|aguas residuais|etar\\b|rios\\b|ribeiras?\\b|recursos hidricos|lei da agua|litoral|erosao costeira|costa\\b|bacias hidrograficas|estuar|zonas humidas|aquiferos|seca\\b|secas\\b'],
    ['residuos', 'Resíduos e economia circular', 'residuo|reciclag|economia circular|plastico|lixo|aterro|reutiliz|embalagens|descartave|compostagem|desperdicio|incinera|recolha|pay as you throw|payt\\b|reparacao|depositos?\\b|tara\\b'],
    ['natureza', 'Natureza, biodiversidade e áreas protegidas', 'biodiversidade|natureza|areas? protegidas?|especies|habitats|natura 2000|icnf\\b|parques? naturais|conservacao|restauro|fauna|flora|ecossistemas|arvores|polinizadores|oceano|mar\\b|marinh|lei do restauro'],
    ['animais', 'Bem-estar animal', 'animais|animal|touradas|tauromaq|canis|gatis|abandono|maus-tratos|caca\\b|circos|companhia|veterinari|esterilizac|colonias|delfinario|zoologic|mamiferos marinhos|acumulacao de animais'],
    ['mobilidade', 'Mobilidade e transportes limpos', 'mobilidade|transportes? publicos?|veiculos (eletricos|electricos)|bicicleta|ciclovia|passe\\b|carros|automovel|zonas de baixas emissoes|trotinete|carregamento|aviacao'],
    ['agricultura', 'Agricultura, floresta e solo', 'agricultura|agricola|florest|incendio|pesticida|agroecolog|solo\\b|solos\\b|desertificacao|biologic|glifosato|monocultura|eucalipt|pastoreio|regadio'],
    ['minas', 'Minas, lítio e licenças ambientais', 'minas?\\b|mineir|litio|minera|prospec|extraca|licenciamento ambiental|avaliac(ao|oes) de impacte|avaliac(ao|oes) de impacto|impacte ambiental|impacto ambiental|pedreiras|licenca ambiental|aia\\b|compensacao dos territorios'],
    ['poluicao', 'Poluição, ar e ruído', 'poluic|poluente|qualidade do ar|ruido|contamina|toxic|quimic|amianto|radao|saude ambiental|particulas|atmosfer'],
    ['territorio', 'Ordenamento do território e cidades', 'ordenamento|gestao territorial|rjigt\\b|planos? (diretor|de ordenamento)|espacos verdes|cidades|urban|espaco maritimo|ran\\b|ren\\b|reserva (agricola|ecologica)'],
    ['governanca', 'Leis, impostos e organização ambiental', 'fiscalidade verde|taxa de carbono|isencoes fiscais|contratacao publica ecologica|compras publicas|apa\\b|agencia portuguesa do ambiente|fundo ambiental|ministerio do ambiente|crimes ambientais|tribunal internacional|provedor|direito ao ambiente']
  ],
  financas: [
    ['irs', 'IRS e impostos sobre o trabalho', 'irs\\b|escalao|escaloes|imposto sobre o rendimento|deduc|minimo de existencia|taxa de irs|retencao na fonte|tributacao dos rendimentos|englobamento|irs jovem|categoria a|rendimentos do trabalho|carga fiscal'],
    ['iva', 'IVA e impostos sobre o consumo', 'iva\\b|imposto sobre o valor|isv\\b|iuc\\b|iec\\b|isp\\b|imposto sobre produtos petroliferos|consumo|taxa reduzida|cabaz|bens essenciais|tabaco|imposto automovel|combustiveis|taxa de copia privada'],
    ['patrimonio', 'Património, herança e grandes fortunas', 'imi\\b|imt\\b|patrimonio|heranc|sucess|mais-valias|imposto de selo|aimi\\b|adicional|riqueza|grandes fortunas|solidariedade sobre|valor patrimonial|imobiliario'],
    ['empresas', 'Impostos sobre empresas e banca', 'irc\\b|derrama|tributacao autonoma|lucros|grandes empresas|multinacionais|banca\\b|bancos?\\b|sobrelucros|lucros extraordinarios|contribuic(ao|oes) (extraordinaria|do sector|sobre o sector)|energeticas|dividendos|empresas'],
    ['divida', 'Dívida, défice e despesa pública', 'divida|defice|excedente|contas certas|equilibrio orcamental|saldo|juros|despesa (publica|primaria)|sustentabilidade das financas|regras orcamentais|tratado orcamental|consolidac|norma-travao|orcamento|orcamental|cativac|conselho das financas publicas'],
    ['fiscalidade', 'Fraude, evasão e paraísos fiscais', 'evasao|fraude|fuga ao fisco|fuga fiscal|planeamento fiscal agressivo|offshore|paraisos fiscais|jurisdic(ao|oes) nao cooperant|branqueamento|autoridade tributaria|at\\b|inspecao tributaria|contencioso|codigo tributario|estabilidade fiscal|obrigacoes declarativas|justica tributaria|administracao fiscal|beneficios fiscais|simplificacao fiscal'],
    ['funcionarios', 'Função pública: carreiras e salários', 'funcao publica|funcionarios publicos|trabalhadores (da administracao|em funcoes publicas|do estado)|tecnicos superiores|carreiras|siadap\\b|descongel|progress|vencimentos|tabela remuneratoria|adse\\b|tempo de servico|mobilidade de funcionarios|formacao continua'],
    ['seguranca', 'Segurança Social: financiamento', 'seguranca social|contribuic(ao|oes) (para a|sociais)|taxa social unica|tsu\\b|capitalizacao|fundo de estabilizacao|plafonamento|sustentabilidade da seguranca'],
    ['europa', 'Fundos europeus e PRR', 'fundos europeus|prr\\b|portugal 2030|execucao dos fundos|bruxelas|uniao europeia|subvencoes|programa operacional|fundo soberano|portal da transparencia'],
    ['estado', 'Empresas públicas, compras e serviços do Estado', 'empresas publicas|privatiza|reversao|tap\\b|cgd\\b|caixa geral|compras publicas|contratacao publica|concursos publicos|ppp\\b|parcerias publico|setor empresarial|sector empresarial|banco de portugal|sistema financeiro|supervisao financeira|regulac|gestores publicos|centrais de compras|fornecedores do estado|cargos de nomeacao'],
    ['verde', 'Impostos verdes e sobre veículos', 'fiscalidade verde|taxa (de gestao de residuos|de carbono|sobre)|imposto (sobre veiculos|unico de circulacao)|subsidios aos combustiveis|combustiveis fosseis|clima na gestao financeira'],
    ['cripto', 'Criptoativos e mercados', 'cripto|ganhos de capital|mais-valias mobiliarias|mercados financeiros|bolsa de valores'],
    ['poupanca', 'Poupança e literacia financeira', 'poupanca|certificados de aforro|aforro|pe-de-meia|literacia financeira|contas? poupanca|ppr\\b|investimento (das familias|de retalho)|mercado de capitais']
  ],
  externos: [
    ['ue', 'União Europeia: instituições e orçamento', 'uniao europeia|ue\\b|europeu|europeia|bruxelas|tratados|parlamento europeu|comissao europeia|conselho europeu|quadro financeiro|zona euro|euro\\b|integracao europeia|federal|soberania|mercado (unico|interno)|pacto de estabilidade|uniao bancaria|unanimidade|alargamento|listas transnacionais|impostos europeus'],
    ['nato', 'NATO e defesa europeia', 'nato\\b|otan\\b|defesa europeia|exercito europeu|seguranca europeia|politica externa e de seguranca comum|pesc\\b|alianca atlantica|defesa comum|pilar europeu'],
    ['comunidades', 'Emigrantes e comunidades portuguesas', 'comunidades portuguesas|emigrantes|emigracao|diaspora|consula|rede consular|embaixadas|voto (dos emigrantes|no estrangeiro|por correspondencia|eletronico)|portugueses (no|residentes no) estrangeiro|regresso|programa regressar|conselho das comunidades|lusodescendentes|ensino portugues no estrangeiro|ensino do portugues|eleicoes'],
    ['cplp', 'Lusofonia e CPLP', 'cplp\\b|lusofon|lingua portuguesa|paises de lingua|africa|angola|mocambique|cabo verde|brasil|timor|guine|sao tome'],
    ['cooperacao', 'Cooperação e ajuda ao desenvolvimento', 'cooperac|ajuda publica|ajuda humanitaria|apd\\b|ods\\b|objetivos de desenvolvimento|instituto camoes|camoes|solidariedade internacional|ajuda ao desenvolvimento|paises em desenvolvimento|divida dos paises'],
    ['paz', 'Paz, guerra e conflitos', 'paz\\b|guerra|conflito|ucrania|russia|palestin|israel|gaza|medio oriente|sarau|sara ocidental|sancoes|armas|nuclear|desarmamento|genocid|ocupacao'],
    ['multilateral', 'ONU, direito internacional e direitos humanos', 'onu\\b|nacoes unidas|direito internacional|tribunal (penal )?internacional|direitos humanos|multilateral|candidaturas internacionais|conselho de seguranca|politica externa feminista|liberdade de imprensa|orgaos internacionais'],
    ['potencias', 'EUA, China e outras potências', 'china|chines|estados unidos|eua\\b|americano|asia|india|japao|reino unido|mediterraneo|magreb|marrocos|venezuela|america latina|mercosul'],
    ['comercio', 'Comércio externo e acordos', 'comercio|acordos? comercia|acordo de (livre )?comercio|exportac|importac|ceta\\b|tarifas|protecionismo|internacionalizacao|globalizacao|parcerias comerciais|diplomacia economica|aicep\\b'],
    ['migracoes', 'Migrações e asilo na Europa', 'migrac|asilo|refugiad|imigra|fronteiras? (externas|europeias)|frontex|pacto (em materia )?de migracao|pacto das migracoes|schengen|fluxos|acolhimento'],
    ['diplomacia', 'Diplomacia e serviço externo', 'diplomat|diplomacia|carreira diplomatica|servico externo|ministerio dos negocios estrangeiros|mne\\b|representac(ao|oes) (diplomatica|permanente)|missoes diplomaticas']
  ],
  reforma: [
    ['autarquias', 'Municípios e freguesias', 'autarqui|municipi|freguesia|poder local|camaras? municipa|juntas? de freguesia|lei das financas locais|financas locais|eleitos locais|orgaos autarquicos|provedor municipal|comunidades intermunicipais|cim\\b|areas metropolitanas|assembleias municipais'],
    ['descentralizacao', 'Descentralização e regionalização', 'descentraliz|regionaliz|regioes administrativas|transferencia de competencias|competencias para os municipios|ccdr|desconcentra|deslocaliza|regioes autonomas|acores|madeira|governo regional|financas das regioes|representante da republica|insularidade|ilhas'],
    ['administracao', 'Serviços públicos e digital', 'servicos publicos|digital|digitaliz|burocracia|simplex|simplific|balcao|loja do cidadao|interoperab|chave movel|desmaterializa|portal|atendimento|inteligencia artificial|dados abertos|cruzamento de dados|uma so vez|obrigacoes documentais|licenciamento|codigo aberto|software'],
    ['organizacao', 'Organização e gestão do Estado', 'orgânica|organica|estrutura organica|ministerio|reestrutura|fusao|extincao de|organismos|institutos publicos|entidades publicas|governacao|gestao publica|metas de servico|contratualiz|planeamento|avaliacao de politicas|politicas publicas|tutela|direcao-geral|direcoes-gerais'],
    ['carreiras', 'Dirigentes e trabalhadores do Estado', 'carreiras|dirigentes|cargos de direcao|recrutamento|cresap\\b|nomeac|comissoes de servico|meritocracia|recursos humanos|trabalhadores (da administracao|em funcoes publicas)|funcao publica|lideranca|formacao (dos|de) (dirigentes|trabalhadores)|avaliacao de desempenho'],
    ['eleitoral', 'Sistema eleitoral e partidos', 'sistema eleitoral|circulos?\\b|voto|votos|votacao|eleitor|eleic|partidos|deputados|mandatos|lei eleitoral|abstencao|recenseamento|limitacao de mandatos'],
    ['transparencia', 'Transparência e ética', 'transparencia|etica|integridade|incompatibilidades|impedimentos|conflitos? de interesses|registo de interesses|lobby|declarac(ao|oes) de (rendimentos|interesses)|corrupcao|auditoria|tribunal de contas|entidade para a transparencia|portal da transparencia'],
    ['participacao', 'Participação dos cidadãos', 'participac|consulta (publica|previa)|referendo|orcamento participativo|peticao|peticoes|iniciativa (legislativa|popular)|democracia|cidadania|audicao|assembleias de cidadaos|transmissao (online|das reunioes)|oposicao|provedor'],
    ['constituicao', 'Constituição e órgãos de soberania', 'constituic|revisao constitucional|presidente da republica|tribunal constitucional|semipresidencial|forma de governo|monarquia|senado|camara unica|assembleia da republica|governo\\b|procurador-geral|conselho economico e social|ces\\b|orgaos de soberania|parlamento'],
    ['territorio', 'Território, interior e coesão', 'territori|interior|coesao|baixa densidade|despovoamento|ordenamento|cidades|aldeias|mobilidade|transportes']
  ]
};

/** Topic ids of a quote in a theme (empty = none: it is then only under «Outras propostas do tema»). */
const COMPILED = new Map();
const compiled = theme => {
  let c = COMPILED.get(theme);
  if (!c) { c = (TOPICS[theme] ?? []).map(([id, , re]) => [id, new RegExp('(?<![a-z0-9])(?:' + fold(re) + ')', 'u')]); COMPILED.set(theme, c); }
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
