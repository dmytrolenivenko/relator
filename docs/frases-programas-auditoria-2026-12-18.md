# Frases dos programas: auditoria de limpeza (18 dez 2026)

> **Só auditoria.** Nada foi aplicado: nenhum ficheiro de dados nem do jogo mudou. As regras abaixo são uma proposta para o dono decidir.
> Todos os números saem de `node tools/programas/audit-frases.mjs --pairs --exemplos --md` (ver [Como reproduzir](#como-reproduzir)).

## Em resumo

- **Hoje:** 9 partidos e 9 035 frases em `web/public/programas/defendem.json`. Os jogos usam 7 506 (`ideias-frases.json`, sem o ADN), e 4 079 destas podem sair num duelo.
- **Duplicados:** 7 frases repetidas palavra por palavra e 117 grupos de quase-duplicados (a mesma promessa dita de outra forma), que tiram 124 frases. Há ainda 6 contradições: o mesmo partido dá números diferentes para a mesma medida. Ficam todas; o dono decide.
- **Recomendação (nível suave):** ficam **8 044 de 9 035 (89 %)**. Saem 991 frases, quase todas fragmentos que não se percebem sozinhos (680) e duplicados (131). **423 frases ficam porque se reparam:** junta-se a palavra que o PDF partiu, ou repõe-se a frase completa da fonte. Nenhuma célula partido × tema fica fina.
- **Nível estrito** (o de um cartão de jogo): ficam 6 202 (69 %). O L desce para 55 % e fica com 4 frases em Defesa: é demasiado para a lista de propostas, mas serve como filtro extra para os duelos.
- **O que o nível suave não faz:** não corta frases boas só por serem longas, por terem uma sigla do setor ou por prometerem «avaliar». Etiqueta-as, para que cada jogo escolha.

| Partido | Frases hoje | No jogo hoje | Duplicados exatos | Quase-duplicados | Saem (suave) | Reparadas (suave) | **Ficam (suave)** | % | Ficam (estrito) | % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 1217 | 1087 | 2 | 28 | 99 | 29 | **1118** | 92 % | 936 | 77 % |
| PS | 1392 | 1265 | 1 | 15 | 83 | 13 | **1309** | 94 % | 1087 | 78 % |
| CH | 991 | 736 | 4 | 16 | 101 | 170 | **890** | 90 % | 636 | 64 % |
| IL | 629 | 481 | 0 | 1 | 104 | 0 | **525** | 83 % | 392 | 62 % |
| L | 1712 | 1564 | 0 | 10 | 228 | 54 | **1484** | 87 % | 940 | 55 % |
| PCP | 605 | 525 | 0 | 24 | 113 | 44 | **492** | 81 % | 373 | 62 % |
| BE | 884 | 742 | 0 | 7 | 88 | 34 | **796** | 90 % | 649 | 73 % |
| PAN | 1303 | 1106 | 0 | 19 | 150 | 69 | **1153** | 88 % | 955 | 73 % |
| ADN | 302 | 0 | 0 | 4 | 25 | 10 | **277** | 92 % | 234 | 77 % |
| **Total** | **9035** | **7506** | **7** | **124** | **991** | **423** | **8044** | **89 %** | **6202** | **69 %** |

*Saem* = excluídas pelas regras R1–R9. *Reparadas* = ficam com o texto da fonte reposto (palavra junta ou frase inteira), sempre palavra por palavra. ADN: está no `defendem.json`, mas não nos jogos.

## Como foi feito

1. **Leitura.** Foram lidas amostras de todos os partidos e tópicos, as frases de cada regra (10 que ficam e 10 que saem; ver abaixo) e todos os 367 pares candidatos a duplicado.
2. **Regras por código.** Cada regra é uma função em `tools/programas/audit-frases.mjs`. Reaproveita as funções do jogo (`game-cards.mjs`: `playBlock`, `listItemOpens`, `needsParagraph`, `danglingEnd`, `brokenWord`…) e acrescenta regras novas.
3. **Dois níveis por regra.** O **estrito** é o que se pediria a um cartão de jogo. O **suave** (recomendado) só tira o que não se percebe e repara o que se pode reparar.
4. **Ordem.** As regras correm por ordem (R1 → R9). A tabela «cascata» diz quantas frases ficam depois de cada uma. A tabela «cada regra sozinha» diz quantas cada regra apanharia sem as outras.
5. **Duplicados.** O código propõe pares; a leitura confirma os grupos (ficheiro `tools/programas/audit-frases-duplicados.json`); o código escolhe a frase que fica.

## As regras

Cada regra é verificável por código. Para cada uma: o que apanha, porquê, o limiar estrito e o suave, e o que fazer.

### R1 · Texto partido pelo PDF
- **O que apanha:** uma palavra partida pela extração («incita-mento», «espe- cializado»), um parêntese ou aspas por fechar, ou duas medidas coladas («… Guerra. 274. Incentivar…»). Já é regra do jogo.
- **Porquê:** a frase não se lê, e o leitor culpa o site.
- **Estrito:** sai (496). **Suave:** junta-se a palavra quando a palavra junta aparece noutras frases dos programas. Um hífen entre duas palavras reais («regulamentando-as», «Eco-Escolas», «Cávado-Ave») não conta como quebra, e «i) … ii)» não conta como parêntese aberto. Ficam 349: **266 com a palavra junta** (143 delas do CH, cujo PDF parte muitas palavras) e **83 sem nenhuma mudança**, porque o hífen era de um composto que a regra do jogo tomava por quebra («colocá-los», «co-living»). Saem 105 que não se reparam («…no Código Pe-»).
- **Nota:** juntar a palavra não muda nenhuma palavra; desfaz a quebra de linha. O texto guardado muda alguns caracteres, por isso o teste de `defendem-data` («a citação é a congelada») teria de aceitar essa diferença.


**Saem** (10):

| Partido | Frase | Nota |
|---|---|---|
| AD | Criar programa de recuperação e valorização de áreas classificadas como Monu-mento Natural, bem como dos geossitios e rede de geoparques |  |
| PS | Promover o reconhecimento automático pela Startup Portugal, com selo ID e como “start-up”, das empresas geradas (spin-off) a partir de projetos de ENESII, desde o momento da sua constituição |  |
| CH | Tornar obrigatória a publicação anual da lista das entidades públicas reclassifi ca-das, fundações, observatórios, associações, IPSS, institutos públicos, semipúblicos e privados a quem foram atribuídos subsídios no ano anterior, detalhando os montantes envolvidos, o motivo de sustentação do subsídio atribuído e o fim para o qual se destina. |  |
| CH | Clarificar a lei de maus- -tratos a animais para tornar inequívoco que a zoofilia se integra naquele conceito |  |
| IL | entendemos que devem ser procuradas todas as vias nacionais e intergovernamentais para incluir os países NATO não- UE, através da participação em fóruns internacionais como a Comunidade Política Europeia |  |
| IL | Defendemos a implementação eficaz das medidas já identificadas no Sistema de Gestão Integrada de Fogos Rurais (SGIFR) e no Programa Nacional de Ação (PNA) desenvolvido pela Agência para a Gestão Integrada de Fogos Rurais (AGIF |  |
| BE | assenta num programa de investimentos públicos ao longo de duas décadas para: 1) requalificação integral da Rede Ferroviária Nacional |  |
| PAN | Ajustar a distribuição da receita do Imposto sobre os Produtos Petrolíferos por forma a garantir a maioria da verba é alo- |  |
| PAN | Promover a colaboração com proprietários rurais para promover práticas de gestão que favoreçam a coexistência entre as suas atividades e a conservação das espécies de ani- |  |
| PAN | Reforçar o investimento na tecnologia de informação afeta ao combate à corrupção, fraude e criminalidade económico- -financeira |  |

**Ficam** (10):

| Partido | Frase | Texto reparado (palavra junta) |
|---|---|---|
| AD | Apoiar a implementação das estratégias culturais de desenvolvimento a nível local e sub-regional, promotoras de coesão social e territorial | Apoiar a implementação das estratégias culturais de desenvolvimento a nível local e sub-regional, promotoras de coesão social e territorial |
| PS | Constituir um Fundo de Fundos e um fundo de coinvestimento, para investir em Fundos de Capital de Risco destinados a PME e start-ups | Constituir um Fundo de Fundos e um fundo de coinvestimento, para investir em Fundos de Capital de Risco destinados a PME e startups |
| CH | asse-gurar que apenas têm direito a qualquer tipo de apoio as pessoas a quem o pedido de asilo foi deferido | assegurar que apenas têm direito a qualquer tipo de apoio as pessoas a quem o pedido de asilo foi deferido |
| CH | Rever o SIADAP, minimizando a possibilidade de ‘politização’ nos atos avaliati-vos e garantindo uma avaliação de desempenho e incentivos baseada em resultados. | Rever o SIADAP, minimizando a possibilidade de ‘politização’ nos atos avaliati-vos e garantindo uma avaliação de desempenho e incentivos baseada em resultados. |
| CH | Modificar o regime do horário flexível de trabalha-dor com responsabilidades familiares quando ambos os progenitores tenham a mesma entidade empregadora, de forma que pelo menos um deles possa ter acesso ao horário flexível | Modificar o regime do horário flexível de trabalhador com responsabilidades familiares quando ambos os progenitores tenham a mesma entidade empregadora, de forma que pelo menos um deles possa ter acesso ao horário flexível |
| CH | Desenvolver o Programa Nacional de Modernização e Digitalização da Comunica-ção Social Regional e Local | Desenvolver o Programa Nacional de Modernização e Digitalização da Comunicação Social Regional e Local |
| IL | a Iniciativa Liberal irá empenhar-se na sua rápida implementação, evitando uma sobrecarga burocrática | a Iniciativa Liberal irá empenhar-se na sua rápida implementação, evitando uma sobrecarga burocrática |
| PCP | procedendo à re-visão das tabelas salariais e do regime de incentivos | procedendo à revisão das tabelas salariais e do regime de incentivos |
| PAN | Descontaminação dos solos da ilha Terceira devido à ativida-de na Base das Lajes | Descontaminação dos solos da ilha Terceira devido à atividade na Base das Lajes |
| PAN | Eliminar as comissões por amortização antecipada no regi-me de taxa variável e reduzir o seu valor para 0,5% no regime de taxa fixa | Eliminar as comissões por amortização antecipada no regime de taxa variável e reduzir o seu valor para 0,5% no regime de taxa fixa |


### R2 · Duplicado exato
- **O que apanha:** a mesma frase duas vezes no mesmo partido (as mesmas letras, ignorando acentos, maiúsculas, pontuação e hífens do PDF).
- **Qual fica:** a cópia mais limpa (sem palavra partida e com maiúscula inicial); em caso de empate, a primeira no programa.
- **Números:** 7 (AD 2, PS 1, CH 4). Iguais nos dois níveis.


**Saem** (7):

| Partido | Frase | Igual a |
|---|---|---|
| AD | criar o Gestor do Doente Crónico | igual a AD-p121-12 |
| AD | Inclusão do Património das Forças armadas (militar, museológico, histórico, religioso e cultural) numa Rede Nacional integrada de Turismo Militar aberta ao público | igual a AD-p187-7 |
| PS | generalizar os rastreios visuais e auditivos na infância | igual a PS-p088-6 |
| CH | Aumentar o número de casas-abrigo e assegurar a existência de uma rede nacional com implementa- ção em todo o território | igual a CH-p050-9 |
| CH | Assegurar a criação de um canal permanente de de-núncia de abusos sexuais em diversas instituições. | igual a CH-p050-21 |
| CH | Impedir o avanço do fundamentalismo islâmico e garantir que as novas comunidades respeitam a lei da liberdade religiosa, os direitos humanos, nomeadamente os direitos das mulheres e crianças. | igual a CH-p061-13 |
| CH | Reforçar a política de transparência disponibilizando online de forma imediata informações relativas a concursos públicos, processos decisórios, projetos em andamento e despesas | igual a CH-p129-10 |

**Ficam** (7):

| Partido | Frase | Nota |
|---|---|---|
| AD | Criar o Gestor do Doente Crónico |  |
| AD | Inclusão do Património das Forças Armadas (militar, museológico, histórico, religioso e cultural) numa Rede Nacional integrada de Turismo Militar aberta ao público |  |
| PS | Generalizar os rastreios visuais e auditivos na infância |  |
| CH | Aumentar o número de casas-abrigo e assegurar a existência de uma rede nacional com implementa-ção em todo o território |  |
| CH | Assegurar a criação de um canal permanente de denúncia de abusos sexuais em diversas instituições |  |
| CH | Impedir o avanço do fundamentalismo islâmico e garantir que as novas comunidades respeitam a lei da liberdade religiosa, os direitos humanos, nomeadamente os direitos das mulheres e crianças |  |
| CH | Reforçar a política de transparência, disponibilizando online de forma imediata informações relativas a concursos públicos, processos decisórios, projetos em andamento e despesas |  |


### R3 · Fragmento (não se aguenta sozinha)
É a regra que mais pesa e a que precisava de mais cuidado. Uma frase é fragmento quando:
- começa a meio de uma lista e o início não a deixa ler-se sozinha («com o aumento geral dos salários…», «da retoma do porte pago…»);
- aponta para o parágrafo anterior («Esta medida…», «Para isso…», «Adicionalmente…», um gerúndio solto, um ano no início);
- ou acaba cortada («…para as ne-», «…com prazo de»).

- **Estrito:** a regra do duelo de hoje (`listItemOpens` + `needsParagraph` + `danglingEnd`). Exclui 1 434, 618 delas do L, que escreve em listas de gerúndios. É isto que deixa o L com 4 frases em Defesa.
- **Suave:** antes de excluir, tenta pela ordem:
  1. **Frase inteira da fonte** (134): o texto do PDF (`.tmp-programas/work/<P>/segments.json`) tem a frase completa que contém o fragmento; propõe-se essa frase, palavra por palavra. É o caso do exemplo dos testadores do PCP («com o aumento geral dos salários, do salário mínimo nacional…»).
  2. **Introdução + item** (23): a lista abre com «Aumentar o rendimento disponível das famílias:» e o item junta-se a essa introdução.
  3. **Gerúndio de ação ou «propõe…»** (531): «criando o Fundo de Apoio ao Estudante…», «assegurando a proibição de embalagens não recicláveis até 2030», «propõe a revisão e reforço do programa Cheque-Psicólogo» leem-se como uma medida.
  4. **Item de lista** (154): começa por um nome de ação que a regra do jogo não reconhece («revisão…», «conversão…», «apoio…», «fim da taxa da cópia privada»), ou tem um possessivo depois da 3.ª palavra, que aponta para dentro da própria frase («taxar o lucro das empresas e não os seus trabalhadores»). O possessivo continua a excluir quando aparece logo no início («melhorar o seu modelo de financiamento»: de quem?).
  5. **Fim de item** (45): acaba em «;» ou em «… do Estado», o que não é corte.
- **Suave, saem 680:** começam por preposição ou conector («da», «com», «através de», «bem como»), apontam para trás logo no início, ou estão mesmo cortadas.
- **IL:** não tem texto da fonte guardado (`.tmp-programas/work/IL` não existe), por isso nenhuma frase do IL se repara pela fonte. É o partido que mais perde no suave (83 %). Voltar a correr `segment.mjs` para o IL recuperaria parte das 87.


**Saem** (10):

| Partido | Frase | Porquê |
|---|---|---|
| AD | nenhum pensionista com rendimento abaixo de 870€ | meio-de-lista |
| PS | para o PEPAC, criando a vertente agroambiental de apoio à gestão florestal | meio-de-lista |
| IL | Adicionalmente, exige-se o cumprimento do prazo legal para definição das verbas | precisa-do-paragrafo |
| IL | mais liberdade competitiva para as autarquias, conforme a nossa proposta de retirada do limite mínimo de IMI | meio-de-lista |
| L | do estabelecimento de um regime de apoio à parentalidade de trabalhadores precários tendencialmente equiparado ao de trabalhadores por conta de outrem | meio-de-lista |
| L | aplicação de coimas e penalizações aos proprietários e gestores de Alojamento Local a operar ilegalmente, incluindo a perda de licenças àqueles que ao mesmo tempo detenham ou façam a gestão de Alojamentos Locais a funcionar sem licença | meio-de-lista |
| L | apoiando ações de ajuda humanitária, incluindo as promovidas pela Agência das Nações Unidas de Assistência aos Refugiados da Palestina (UNRWA), através de apoio a nível financeiro e das suas atividades | meio-de-lista |
| PCP | da retoma do porte pago da imprensa regional | meio-de-lista |
| BE | é necessária a imposição de mais instrumentos de combate à precariedade nas grandes instituições culturais públicas ou com financiamento público | meio-de-lista |
| PAN | Da equiparação entre todas as forças do valor de suplemento de missão | precisa-do-paragrafo |

**Ficam** (10):

| Partido | Frase | Como fica |
|---|---|---|
| AD | e que há isenção total na compra de medicamentos | frase-inteira: Aumentar o Complemento Solidário para Idosos para garantir que nenhum pensionista tem rendimento abaixo de 870€, e que há isenção total na compra de medicamentos. |
| PS | Reforçando a comparticipação dos custos de expedição de publicações periódicas de informação geral de âmbito regional ou destinadas às comunidades portuguesas no estrangeiro | gerundio/propõe |
| IL | revendo a eventual atribuição de competências específicas a enfermeiros especialistas de prescrição de métodos complementares de diagnósticos e prescrição terapêutica | gerundio/propõe |
| L | criminalizando a ciberviolência, nomeadamente a ciberperseguição, o ciberassédio e o ciberincitamento à violência ou ao ódio | gerundio/propõe |
| L | integrando no quadro os docentes que tenham pelo menos três anos de serviço completo | gerundio/propõe |
| L | conclusão das obras da Linha Rosa e da Linha Rubi | item-de-lista |
| L | eliminando o efeito suspensivo nos recursos para o Tribunal Constitucional, a não ser em processos de extradição ou noutras situações excepcionais | gerundio/propõe |
| L | exigindo a identificação do Beneficiário Efetivo aquando da aquisição de imóveis | gerundio/propõe |
| PCP | e que promova o englobamento obrigatório de todos os rendimentos acima de 80 mil euros | frase-inteira: O PCP exige uma política fiscal justa, que aprofunde a progressividade do IRS, revogando as medidas regressivas aprovadas pelo Governo PSD/CDS, pela restante direita e pelo PS e que promova o englobamento obrigatório de todos os rendimentos acima de 80 mil euros. |
| BE | retomando o salário mínimo nacional como referência do valor mínimo do subsídio de desemprego contributivo | gerundio/propõe |


### R4 · Comprimento
- **Porquê:** com menos de 5 palavras raramente há uma promessa; com mais de 45, a frase não cabe num ecrã de telemóvel e quase sempre junta várias medidas.
- **Estrito:** 8 a 35 palavras (a regra atual dos cartões). Exclui 753, e perde frases curtas e boas («Modernizar a Defesa Antiaérea», «Concluir revisão de carreiras até 2027»).
- **Suave:** 5 a 45 palavras. Exclui 80.
- **Nota:** para o duelo, o limite de 22 palavras de `PLAY_MAX_WORDS` continua a ser a regra do jogo. Esta auditoria não lhe mexe.


**Saem** (10):

| Partido | Frase | Nota |
|---|---|---|
| AD | Continuar o processo de convergência dos direitos à proteção social dos trabalhadores independentes, cuidadores informais e ainda novas formas de emprego (trabalhadores nas plataformas digitais e em trabalho remoto para empresas externas) com regime dos trabalhadores por conta de outrem, no que diz respeito à proteção no desemprego, doença, parentalidade ou reforma. | 52 palavras |
| PS | Criar um "Ano Zero" no IRS Jovem, permitindo aos jovens que ingressam no mercado de trabalho, no segundo semestre de um determinado ano, beneficiar imediatamente do regime sem perda do 1.º ano de isenção, bem como não os prejudicando por trabalharem enquanto estudam até um rendimento anual de até ao valor anual de 14 salários mínimos | 56 palavras |
| PS | Definir um plano estratégico plurianual de desenvolvimento desportivo, assente, entre outros eixos, na defesa da integridade e na promoção da igualdade de género e do desporto adaptado e que tenha a ambição de atingir a meta de 1 milhão de praticantes desportivos federados, correspondente a 10% da população, até 2030 | 50 palavras |
| CH | Reformar o sistema de apreensão, confisco e devolução ao Estado (e aos eventuais lesados) do património e produto do crime económico-financeiro, garantindo, tal como ocorre nos sistemas anglo-saxónicos uma eficaz apreensão de bens mesmo antes da condenação final e a celeridade conexa do processo em referência. | 46 palavras |
| CH | Criar um sistema fiscal próprio na Região Autónoma da Madeira que estabeleça, entre outras condições a serem definidas em diploma próprio, a redução máxima de 30% no IRS, IVA e impostos especiais de consumo, assim como uma taxa de IRC de 15% para todas as empresas | 46 palavras |
| L | formar profissionais de setores prioritários, como saúde, educação, justiça, administração local, forças e serviços de segurança e Segurança Social para a prevenção, a identificação de sinais de exposição individual e coletiva a eventos potencialmente traumáticos e para o correto encaminhamento de vítimas para serviços de apoio especializados | 47 palavras |
| L | Rever a lei do Banco de Terras e do Fundo de Mobilização de Terras de modo a que os terrenos devolutos e sem proprietário conhecido possam ser arrendados a entidades públicas e privadas legalmente constituídas que tenham como finalidade a proteção, restauro e regeneração da Natureza | 46 palavras |
| BE | Registo nacional de profissionais de saúde, por setor e instituição, que permita mapear necessidades de formação (inicial e de aperfeiçoamento ou especialização) e de contratação de recursos humanos, para a definição de um quadro de investimento plurianual baseado nas necessidades reais do SNS e do país. | 46 palavras |
| PAN | Garantir, em parceria com a academia e as ONGA, a elaboração de um estudo sobre a capacidade de carga do país relativamente ao turismo de cruzeiro, avaliando em função dos resultados a possibilidade de implementar limites à entrada de grandes navios de cruzeiro em portos nacionais | 46 palavras |
| ADN | As IVG que são realizadas sem ser por motivos clínicos ou de saúde, ou seja, que acontecem por mera opção da mulher grávida e não ao abrigo do previsto nas alíneas a) a d) do artigo 142.º do Código Penal, deixem de ser suportadas ou apoiadas financeiramente pelo SNS - Sistema Nacional de Saúde | 54 palavras |

**Ficam** (10):

| Partido | Frase | Palavras |
|---|---|---|
| AD | Concluir revisão de carreiras até 2027 | 6 palavras |
| AD | Revisitar os procedimentos da distribuição de processos com vista à maior transparência e celeridade dos procedimentos, através da eliminação do atual mecanismo presencial de controlo das operações, do aprofundamento da automatização e aleatoriedade daquelas, da recuperação da figura do juiz de turno | 42 palavras |
| PS | Prosseguir a estratégia de hospitalização domiciliária, através do reforço de meios e da formação específica de profissionais e equipas de apoio aos utentes e às famílias, a par da criação de incentivos de melhoria dos processos e procedimentos, generalizando a resposta a todo o território | 45 palavras |
| CH | Ajustar os salários às funções desempenhadas | 6 palavras |
| IL | Proteger contra represálias quem apresenta queixas | 6 palavras |
| L | valorizando a carreira de docentes que investem na sua formação pedagógica e promovendo ações de formação parcialmente ou totalmente financiadas | 45 palavras |
| L | implementar campanhas de prevenção da corrupção | 6 palavras |
| BE | Estatuto de risco e penosidade com medidas como suplemento remuneratório, mecanismos para uma mais rápida progressão de carreira, majoração de dias de descanso por anos de trabalho, redução da carga horária semanal por anos de trabalho e a antecipação da idade de reforma sem penalização. | 45 palavras |
| BE | fim da taxa da cópia privada | 6 palavras |
| PAN | Reduzir os desequilíbrios nos níveis de proteção entre os primeiros 6 anos de vida das crianças e os seguintes, por via do aumento faseado do abono de família das crianças até aos seis anos de 30% em 2026 e de 30% em 2028 | 43 palavras |


### R5 · Referência legal numerada
- **O que apanha:** «Decreto-Lei n.º 163/2006», «Lei n.º 55/2023», «artigo 13.º», «alínea b)», «Diretiva 2024/1712».
- **Porquê:** o leitor não sabe o que diz o diploma; a frase só se percebe se disser o que muda.
- **Estrito:** sai sempre (51). **Suave:** sai só quando, tirando a citação e a data, sobram menos de 10 palavras, ou seja, quando a frase não diz o que muda (3). «Revogar a Lei n.º 22/2023, de 25 de maio, que regula as condições em que a morte medicamente assistida não é punível» fica, porque diz o que é.


**Saem** (10):

| Partido | Frase | Citação |
|---|---|---|
| CH | Reverter a Lei n.º 55/2023, de 8 de setembro que clarifica o regime sancio- | Lei n.º 55/2023 |
| PS | Rever o Estatuto de Titulares de Cargos Políticos e altos cargos públicos, atualizando a Lei n.º 52/2019, nos termos da avaliação dos seus anos iniciais de vigência | (sai só no estrito) |
| IL | o artigo 7.º, n.º 3 da Lei n.º 34/2004, de 29 de julho, exclui do apoio judiciário todas as pessoas coletivas com fins lucrativos e os empresários em nome individual de responsabilidade limitada, independentemente da sua dimensão ou situação financeira. Esta norma deve ser eliminada | (sai só no estrito) |
| L | rever o Decreto-Lei n.º 163/2006, de 8 de agosto, atualizando as especificidades técnicas promotoras de acessibilidade para incluir todas as necessidades de acessibilidade e não apenas a acessibilidade física | (sai só no estrito) |
| L | reforçando a regulamentação do mecanismo extraordinário de regularização de dívidas por não pagamento de propinas, taxas e emolumentos nas instituições de ensino superior públicas previsto na Lei n.º 75/2019 | (sai só no estrito) |
| L | Garantir a recolha seletiva de biorresíduos em todos os municípios, fiscalizando a aplicação do Decreto-Lei 102-D/2020 | (sai só no estrito) |
| L | garantindo que a legislação nacional está alinhada com o princípio da liberdade religiosa, nomeadamente revendo os Estatutos da Comissão para a Liberdade Religiosa | texto mostrado: «○ garantindo que a legislação nacional está alinhada com o princípio da liberdade religiosa, nomeadamente revendo os Estatutos da Comissão para a Liberdade Religiosa, o Decreto-Lei 134/2003, de 22 de junho, que aprova o Registo das Pessoas Coletivas» (sai só no estrito) |
| PAN | Alterar o regime da taxa de recursos hídricos previsto no Decreto-Lei n.º 97/2008, de 11 de Junho, por forma a refletir na taxa o custo real da utilização de recursos hídricos | (sai só no estrito) |
| PAN | Realizar um levantamento dos recursos humanos e meios técnicos necessários a assegurar o cumprimento das competências de fiscalização previstas no Decreto-Lei n.º 163/2006, de 08 de agosto | (sai só no estrito) |
| ADN | Revogar a Lei 22/2023 de 25 de Maio, que regula as condições em que a morte medicamente assistida não é punível e altera o Código Penal. | (sai só no estrito) |

**Ficam** (10):

| Partido | Frase | Citação |
|---|---|---|
| AD | Criar uma “lista negra” dos fornecedores do Estado | texto mostrado: «Criar uma “lista negra” dos fornecedores do Estado - o objetivo é dar mais efetividade ao regime de impedimentos constante do artigo 55.º do Código dos Contratos Públicos.» artigo 55 |
| CH | Revogar a Lei n.º 22/2023, de 25 de maio, que regula as condições em que a morte medicamente assistida não é punível e altera o Código Penal | Lei n.º 22/2023 |
| IL | A Iniciativa Liberal propõe alterar a legislação sobre o salário mínimo nacional, transpondo imediatamente a Diretiva Europeia n.º 2022/2041, no sentido de estabelecer indicadores que determinem os limites do salário mínimo nacional | n.º 2022/2041 |
| L | pressupondo uma revisão constitucional do Artigo 66.º da CRP, atribuindo força subjetiva plena a estes direitos, enquanto Direitos Fundamentais | Artigo 66 |
| L | Elaborar e aprovar o regime jurídico das Organizações de Moradores, como previsto nos artigos 263º, 264º e 265º da Constituição e artigo 56º da Lei de Bases da Habitação. | artigo 56 |
| L | Rever o Regime Jurídico da Conservação da Natureza e Biodiversidade (Decreto-Lei nº 142/2008, de 24 de julho) | Decreto-Lei nº 142/2008 |
| L | garantindo que a legislação nacional está alinhada com o princípio da liberdade religiosa, nomeadamente revendo os Estatutos da Comissão para a Liberdade Religiosa | texto mostrado: «○ garantindo que a legislação nacional está alinhada com o princípio da liberdade religiosa, nomeadamente revendo os Estatutos da Comissão para a Liberdade Religiosa, o Decreto-Lei 134/2003, de 22 de junho, que aprova o Registo das Pessoas Coletivas» Decreto-Lei 134/2003 |
| PAN | Alterar o regime da taxa de recursos hídricos previsto no Decreto-Lei n.º 97/2008, de 11 de Junho, por forma a refletir na taxa o custo real da utilização de recursos hídricos | Decreto-Lei n.º 97/2008 |
| PAN | Realizar um levantamento dos recursos humanos e meios técnicos necessários a assegurar o cumprimento das competências de fiscalização previstas no Decreto-Lei n.º 163/2006, de 08 de agosto | Decreto-Lei n.º 163/2006 |
| ADN | Fazer cumprir o artigo 65.º da CRP, concretizando a construção de habitação económica e social, como forma de regular o mercado de arrendamento, via concorrência, principalmente para a classe média. | artigo 65 |


### R6 · Sigla sem explicação
- **O que apanha:** uma sigla que não está explicada na própria frase («… da Paisagem (AIGP)» está explicada) e que não está na lista das conhecidas do público (SNS, IRS, IVA, IMI, PSP, GNR, RTP, NATO, PRR, IEFP…).
- **Porquê:** «Migrar os processos do SITAF para o CITIUS» não diz nada a quem joga.
- **Estrito:** basta uma sigla desconhecida (201). **Suave:** junta-se uma lista de siglas do setor (AIMA, USF, ULS, IAS, SMN, FCT, ICNF, IHRU…). Sai com 2 ou mais siglas desconhecidas, ou com 1 numa frase de menos de 10 palavras, em que a sigla é o assunto (27). Nas outras 146, a sigla fica e entra num **glossário**: no ecrã, a sigla mostra o nome por extenso sem mudar a citação. Isto segue a regra da casa de corrigir com sinais, não com mais texto.
- Palavras de títulos em maiúsculas («MAIS EMPREGO»), numeração romana, estradas (A25) e unidades (MW, kVA) não contam como siglas.


**Saem** (10):

| Partido | Frase | Siglas |
|---|---|---|
| AD | Desburocratizar as relações institucionais entre o Ministério da tutela, a DGES, a FCT, a A3ES, demais organismos da Administração Pública e as Instituições de Ensino Superior | DGES A3ES |
| AD | implementação efetiva dos planos sectoriais para o horizonte 2025-2030 (PNGR, PERSU, PERNU e PAEC) | PERSU PERNU PAEC |
| AD | Transformar a SPMS na Agência Nacional Digital na Saúde | SPMS |
| AD | Migrar os processos do SITAF para o CITIUS | SITAF |
| AD | A SIRESP, SA será integrada num instituto público, por forma a assegurar que as competências tecnológicas críticas estão internalizadas no Estado | SIRESP SA |
| PS | avançar com o lançamento da LAV Porto – Valença | LAV |
| PCP | criar um IEC sobre bens e serviços de luxo | IEC |
| PCP | O PCP defende a refundação de um novo Sistema de Informa ções, respeitador e em conformidade com a Constituição, que separe o SIS e o SIED e a sua dependência funcional | SIS SIED |
| BE | Garantia dos meios necessários com a fiscalização da ZEE | ZEE |
| PAN | Aumentar a capacidade da Rede SIRESP | SIRESP |

**Ficam** (10):

| Partido | Frase | Nota |
|---|---|---|
| AD | Possibilidade de análise e avaliação das carreiras da AP, durante o ano de 2026, em sede do processo negocial, com vista a analisar e ponderar conteúdos funcionais com especificidades que justifiquem densificação e/ou especialização. | glossário: AP |
| AD | Capacitar as universidades e politécnicos dos territórios de baixa densidade, através do PRR e do PT20-30, criando polos de inovação e fixação de populações | glossário: PT20 |
| AD | Ampliação de competências e do âmbito de atuação dos reguladores às recentes exigências da regulação digital, inteligência artificial, cripto-ativos e ESG. | glossário: ESG |
| PS | investir em campanhas nacionais de promoção da literacia para o uso mais racional dos SU | glossário: SU |
| PS | Envolver o tecido empresarial que compõe a BTID no processo de reequipamento das forças armadas, procurando reforçar a autonomia estratégica do país | glossário: BTID |
| CH | Assegurar que a RTP, RDS e Agência Lusa desfrutam de uma verdadeira independência editorial livre de pressões político-partidárias, nomeadamente através da utilização de um modelo de governação focado numa gestão mais profissional. | glossário: RDS |
| IL | A implementação de um sistema de coleta e atualização de dados sobre os animais em situação de risco e sobre as condições nos CROs e Associações Zoófilas | glossário: CROs |
| L | Criar uma Plataforma Temática Interdisciplinar (PTI) Mar – Atmosfera de suporte à investigação e desenvolvimento e alinhada com prioridades nacionais e metas globais (ONU, IPCC, EU) | glossário: IPCC |
| PCP | revisão das condições das contribuições sociais, consagrando o desconto em 12 meses e no valor de 3% para a ADM | glossário: ADM |
| PAN | Reforço do papel da ERSAR na regulação das tarifas para as entidades em baixa, bem como reforçar a sua capacidade de intervenção com a atribuição de poderes sancionatórios | glossário: ERSAR |


### R7 · Jargão jurídico ou burocrático
- **O que apanha:** 3 ou mais termos da máquina do Estado na mesma frase: «regulamentação», «efetivar», «operacionalizar», «implementação», «quadro normativo», «enquadramento legal», «regime jurídico», «tutela», «articulação», «densificar», «transposição», «mecanismos», «instrumentos», «diplomas», «competências», «procedimentos», «interoperabilidade», «governação», «plataforma», «plano nacional», «entidades»… (lista completa em `JARGON`).
- **Porquê:** descreve o processo e não o que muda na vida de alguém. Exemplo dos testadores: «Regulamentação das alterações na tutela do património e efetivar a aplicação da Lei da Autonomia e Monumentos» (3 termos: sai).
- **Limiar:** 3 nos dois níveis (31 frases). Com 4 ficava só 1, e o exemplo dos testadores passava; com 2 saíam muitas frases concretas («Aumentar a adesão das empresas públicas a instrumentos de regulamentação coletiva de trabalho»).


**Saem** (10):

| Partido | Frase | Termos |
|---|---|---|
| AD | Atualizar, investir e monitorizar os instrumentos e mecanismos de proteção do Litoral, com o objetivo de rever e atualizar a Estratégia Nacional para a Gestão Integrada da Zona Costeira, concluir os Programas da Orla Costeira (POC) | 3 termos |
| AD | Implementar um Plano Nacional de Contingência face a situações de crise migratória, envolvendo a AIMA, I.P., o SSI, as FSS, as Forças Armadas, a Cruz Vermelha, a ANEPC, os Municípios e entidades da sociedade civil | 3 termos |
| AD | Introduzir um novo paradigma de interoperabilidade que permita o cruzamento de dados e o aperfeiçoamento de instrumentos já existentes, nomeadamente ao nível da interligação direta entre o sistema de informação dos agentes económicos, das áreas governamentais da Administrações Públicas (dando prioridade às áreas das Finanças, Justiça e Saúde) e o sistema de informação da Segurança Social | 3 termos |
| AD | Atualizar o enquadramento normativo do sistema de informação criminal, do combate à criminalidade e ao terrorismo | 3 termos |
| AD | Densificar as competências do enquadramento legal das polícias municipais, e revisitar o seu quadro legal e o seu modelo formativo | 4 termos |
| AD | Rever a governação e os instrumentos de gestão, reforçando a accountability setor público, com clara separação das competências de propriedade, gestão e regulação | 3 termos |
| PS | Aprovar a Lei da Programação do Investimento em Ciência, em articulação com as instituições de ensino superior e entidades do sistema científico e tecnológico, assegurando previsibilidade e estabilidade aos mecanismos de financiamento e, entre outras condições, a programação do investimento público em ciência num quadro plurianual a pelo menos 10 anos | 3 termos |
| PS | Prosseguir o reforço do combate à atribuição indevida e à fraude nas prestações sociais, nomeadamente num quadro de reforço dos sistemas de informação e dos mecanismos de interoperabilidade | 3 termos |
| PS | Implementar o Plano Estratégico dos Museus e a estratégia nacional de promoção de acessibilidade e inclusão aos museus | 3 termos |
| PS | Robustecer o modelo de funcionamento da PARCA – Plataforma de Acompanhamento das Relações na Cadeia Agroalimentar, permitindo a operacionalização das suas competências e atribuições | 3 termos |

**Ficam** (10):

| Partido | Frase | Termos |
|---|---|---|
| AD | Criar uma plataforma integrada de sistemas de informação de todos os serviços do Ministério da Educação, Ciência e Inovação | 2 termos |
| AD | Clarificar competências e potenciar sinergias entre a educação física, o desporto na escola (todos os níveis de ensino), o desporto no clube | 2 termos |
| AD | Reforçar o aumento da flexibilidade gestionária dos organismos e entidades operativas, assegurando, assim, uma maior responsabilização dessas entidades e dos ministérios setoriais, dando-lhes uma maior autonomia financeira | 2 termos |
| PS | Aumentar a adesão das empresas públicas a instrumentos de regulamentação coletiva de trabalho | 2 termos |
| PS | Avaliar as necessidades de regulamentação administrativa das matérias de bem-estar animal, habilitando a intervenção municipal e criando mecanismos de partilha de boas práticas | 2 termos |
| PS | Prosseguir, em articulação com as autarquias locais, a estratégia de desenvolvimento e implementação de uma nova geração de Contratos Locais de Segurança focados na prevenção da delinquência juvenil, redução de vulnerabilidades sociais e na promoção da cidadania | 2 termos |
| IL | A implementação de mecanismos ex ante de verificação da idoneidade de potenciais membros do Governo | 2 termos |
| L | Rever o estatuto do Provedor do Estudante nas Instituições de Ensino Superior, reforçando competências de supervisão e resolução de litígios | 2 termos |
| L | implementar um programa de simplificação administrativa que vise reduzir a burocracia e harmonizar procedimentos entre diferentes postos consulares | 2 termos |
| PAN | Publicação da regulamentação e implementação a curto prazo do Cadastro Nacional dos Valores Naturais Classificados | 2 termos |


### R8 · Só promete estudar, avaliar, ponderar ou debater
- **O que apanha:** abre por «Avaliar…», «Estudar…», «Ponderar…», «Equacionar…», «Repensar…», «Promover o debate…», «Empreender uma reflexão…», ou contém «deve estudar-se», «avaliar a possibilidade/viabilidade».
- **Porquê:** num jogo de promessas é uma promessa fraca. Ainda assim, é o que o partido diz, e às vezes é notícia («Estudar a viabilidade da criação de um sistema ferroviário regional no Algarve»).
- **Estrito:** sai (141). **Suave:** fica com a etiqueta `s: estuda` (133), tal como já existem `mantem` e `recusa`. Cada jogo decide se as usa.
- «Rever…» não conta: rever uma lei é uma medida.


**Saem** (10):

| Partido | Frase | Nota |
|---|---|---|
| AD | Avaliar e atualizar o Regime Jurídico da Educação Inclusiva | sai no estrito; no suave fica com etiqueta «estuda» |
| AD | Ponderar a sua articulação por substituição dos mecanismos de fiadores e rendas antecipadas. | sai no estrito; no suave fica com etiqueta «estuda» |
| AD | Estudar a reorganização do atual modelo de agendamento de atos consulares, ao mesmo tempo que se procurará aproveitar as potencialidades do Consulado Virtual, da Chave Móvel Digital e das Permanências Consulares | sai no estrito; no suave fica com etiqueta «estuda» |
| PS | Avaliar aperfeiçoamentos no modelo de atualização das pensões, incluindo a ponderação, na indexação da atualização das pensões, de outras variáveis macroeconómicas, como a variação da massa salarial | sai no estrito; no suave fica com etiqueta «estuda» |
| PS | Avaliar o aumento da comparticipação do Vale Eficiência | sai no estrito; no suave fica com etiqueta «estuda» |
| PS | Avaliar formas de assegurar a função própria de cada fase processual, não desvirtuando a sua função nem prolongando a sua duração de forma ineficiente, em particular no que respeita à fase de instrução | sai no estrito; no suave fica com etiqueta «estuda» |
| CH | Estudar a viabilidade da criação de um sistema ferroviário regional no Algarve, ligando os principais polos urbanos e turísticos ao aeroporto. | sai no estrito; no suave fica com etiqueta «estuda» |
| L | promover o debate sobre o Programa da Conciliação entre a vida profissional, familiar e pessoal em sede de concertação social | sai no estrito; no suave fica com etiqueta «estuda» |
| L | Avaliar, caso a caso, as restantes situações de territórios abrangidos por instrumentos de direito internacional | sai no estrito; no suave fica com etiqueta «estuda» |
| PAN | Repensar o modelo de financiamento do desporto nacional, procurando aumentar o nível de financiamento canalizado para o setor e mitigar a dependência das receitas de jogos sociais | sai no estrito; no suave fica com etiqueta «estuda» |

**Ficam** (10):

| Partido | Frase | Nota |
|---|---|---|
| AD | Rever a partir de 2027, quando terminada a recuperação do tempo de serviço, o Estatuto da Carreira Docente |  |
| AD | Rever a atribuição do subsídio de educação especial, para garantir que este apoio chega atempadamente a quem precisa |  |
| PS | Rever o modelo de financiamento da rede rodoviária de forma a que continue a corresponder às necessidades para a construção de novas estradas, em particular |  |
| PS | Rever a Lei da Água no sentido de prever uma vertente de combate à desertificação, incluindo garantias de uso sustentável do solo e da água |  |
| PS | Rever o Estatuto Social dos Bombeiros com o objetivo de criar mais incentivos ao voluntariado e maior conciliação com a vida profissional, pessoal e académica |  |
| CH | Rever os planos de prevenção do suicídio e adotar outras boas práticas na saúde |  |
| CH | Rever os acordos internacionais que desafiem o interesse nacional e aumentem a dependência externa ao nível da energia |  |
| L | Rever a legislação que regula a atividade de mediação imobiliária e da atividade de gestão e administração de condomínios. |  |
| PAN | Rever a Lei de Enquadramento Orçamental por forma a assegurar a sua adaptação aos princípios de orçamentação verde previstos na Lei de Bases do Clima |  |
| PAN | Rever as regras de atualização das pensões em pagamento através da criação de um novo escalão (entre 2 e 2,5 IAS) |  |


### R9 · Quase-duplicado (a mesma promessa dita de outra forma)
Ver [Duplicados](#duplicados).

### Regras que foram testadas e postas de parte
- **«Lema» sem medida** («Mais…», «Por um…», «Um país…»): só apanhava 5 frases, e a mais clara era concreta («Mais polícias nas ruas e videovigilância nas áreas sensíveis.»). Não fica.
- **O campo `kind: objetivo`** do congelado (194 frases): mistura metas com números («Salário Mínimo de 1.100€…») e frases vagas. Não serve como regra.

## Duplicados

**Método.**
1. O código propõe pares do mesmo partido por dois critérios: (1) palavras de conteúdo muito parecidas (Jaccard ≥ 0,45, ou ≥ 75 % das palavras da frase mais curta); (2) o mesmo tópico (`a`) e Jaccard ≥ 0,30 (apanha paráfrases).
2. Os 367 pares foram lidos um a um (169 do 1.º critério, 198 do 2.º). Um grupo só é confirmado quando é **a mesma promessa**. Ficaram de fora:
   - frases parecidas com conteúdo diferente («Contratar psicólogos… um por 5 mil habitantes» e «Contratar nutricionistas… um por 12 mil»);
   - etapas diferentes (30 h e 35 h no L);
   - o mesmo instrumento para públicos diferentes.
3. Uma frase que contém outra inteira conta como a mesma promessa. Exemplo do PCP: «Proibição de relações comerciais com paraísos fiscais… e criar a obrigatoriedade de registo e taxação…» contém duas frases que aparecem soltas noutras páginas.
4. **Qual fica (por código):** a mais concreta entre as que passam as regras R1–R8 nesse nível. Contam os valores com unidade (3 pontos cada: «15 %», «1.100 €», «2029»), os outros números (1 cada) e as palavras de conteúdo (0,2 cada); a frase inteira, com maiúscula, vale mais 1 ponto. Se uma das frases foi reparada pela fonte, conta o texto reparado. Num empate fica a primeira no programa.

| Partido | frases | duplicados exatos (sai) | pares candidatos (código) | grupos confirmados (leitura) | quase-duplicados (sai) | contradições (fica, o dono decide) |
|---|---:|---:|---:|---:|---:|---:|
| AD | 1217 | 2 | 58 | 25 | 28 | 3 |
| PS | 1392 | 1 | 28 | 14 | 15 | 0 |
| CH | 991 | 4 | 54 | 15 | 16 | 2 |
| IL | 629 | 0 | 4 | 1 | 1 | 0 |
| L | 1712 | 0 | 42 | 10 | 10 | 0 |
| PCP | 605 | 0 | 68 | 23 | 24 | 1 |
| BE | 884 | 0 | 38 | 6 | 7 | 0 |
| PAN | 1303 | 0 | 71 | 19 | 19 | 0 |
| ADN | 302 | 0 | 4 | 4 | 4 | 0 |

**Contradições** (o mesmo partido, a mesma medida, números diferentes). Não se tira nenhuma; o dono decide:

- **AD**: Desemprego estrutural «próximo de 5%» em 2028 numa página e em 2029 noutra. `AD-p203-4` «Mais emprego: desemprego estrutural próximo de 5% em 2028» / `AD-p208-1` «MAIS EMPREGO: Desemprego estrutural próximo de 5% em 2029»
- **CH**: Isenção de IRS para mulheres com «três ou mais filhos» numa página e «quatro ou mais» noutra. `CH-p011-9` «Isentar de IRS as mulheres que tenham três ou mais filhos, enquanto estes forem dependentes.» / `CH-p083-6` «Isentar de IRS as mulheres que tenham quatro ou mais filhos, enquanto estes forem dependentes.»
- **CH**: Isenção de IMI até 350.000 € numa página e até 400 mil € noutra. `CH-p139-4` «isentar de IMI e de IMT a compra de habitação própria e permanente, até ao valor patrimonial tributário de 350.000 euros» / `CH-p171-4` «Isenção de IMI para a habitação própria e permanen-te de imóveis cujo valor patrimonial não exceda os 400 mil euros.»
- **AD**: Salário mínimo de 1.100 € «em 2029» numa página e «até 2028» noutra. `AD-p134-1` «Aumentar o salário mínimo nacional para cerca de 1.100 euros, em 2029» / `AD-p203-2` «aumento do salário mínimo para 1.100€ até 2028»
- **AD**: Salário médio de 2.000 € numa página e de 2.200 € noutra. `AD-p017-2` «Salário Mínimo de 1.100€ e salário médio 2.000€» / `AD-p208-2` «salário mínimo de cerca de 1.100 euros em 2029, e evolução do salário médio para 2.200 euros»
- **PCP**: Salário mínimo de 1000 € «já em Julho de 2025» numa página e «em 2024» noutra. `PCP-p013-1` «o aumento do salário mínimo para 1000€, já em Julho de 2025» / `PCP-p053-5` «avançar para o Salário Mínimo Nacional de 1000 euros em 2024»

**Linhas de tabela que nenhuma regra apanha:** BE, pág. 111 (`BE-p111-3` a `BE-p111-6`): «Entre 2500 e 4000 salários mínimos nacionais, 0,8%». São escalões de um imposto, soltos da tabela, e nenhum se percebe sozinho. Proposta: juntá-los numa só frase da fonte ou tirá-los à mão.

**Exemplos** (10 dos 117 grupos; a lista completa está no [Anexo](#anexo-todos-os-grupos-de-duplicados)):

| Partido | Fica | Sai |
|---|---|---|
| AD | **fica:** Aumentar o Complemento Solidário para Idosos para garantir que nenhum pensionista tem rendimento abaixo de 870€ | **sai:** nenhum pensionista com rendimento abaixo de 870€ |
| AD | **fica:** Criação de um programa de Parcerias Público-Privadas para a construção e reabilitação em larga escala, de habitação acessível e para alojamento para estudantes, com aproveitamento de linhas de financiamento do BEI | **sai:** Aposta num programa de PPP para a construção e reabilitação em larga escala |
| PS | **fica:** Reduzir de forma gradual a propina de licenciatura, até à sua extinção no prazo de uma década | **sai:** Reduzir a propina das licenciaturas de forma progressiva até à sua gratuitidade no prazo de uma década |
| CH | **fica:** Reforçar as medidas de combate à corrupção, criando mecanismos simplificados de prevenção, deteção e denúncia da corrupção, designadamente com a criação de órgãos autónomos internos de fiscalização e combate a estas práticas. | **sai:** Reforçar as medidas de combate à corrupção, criando mecanismos simplificados de prevenção, deteção e denúncia da corrupção. |
| PCP | **fica:** Impõe-se o aumento geral dos salários de 15% (mínimo de 150 euros) no imediato | **sai:** o aumento geral dos salários, num mínimo de 15%, e não inferior a 150 euros |
| PCP | **fica:** Proibição de relações comerciais com paraísos fiscais em jurisdições não cooperantes e criar a obrigatoriedade de registo e taxação das transferências para outros paraísos fiscais | **sai:** a proibição de relações comerciais com paraísos fiscais em jurisdições não cooperantes ‖ a criação da obrigatoriedade de registo e taxação das transferências para outros paraísos fiscais |
| PAN | **fica:** Garantir o aumento do financiamento do protocolo de formação entre o INEM e a Escola Nacional de Bombeiros na formação de Tripulantes de Ambulância de Socorro | **sai:** Garantir o aumento de financiamento para a formação dos bombeiros, em parceria com o INEM |
| AD | **fica:** Criar instrumentos económicos para a conservação da biodiversidade e remuneração dos serviços dos ecossistemas | **sai:** remunerar os serviços dos ecossistemas através de um sistema transparente de créditos de biodiversidade |
| CH | **fica:** Criação de uma linha de crédito bonificado para a construção de habitação própria, destinada a jovens e famílias com baixos rendimentos. | **sai:** Reforçar o crédito bonificado para habitação própria, em especial para jovens casais e famílias com filhos. |
| PCP | **fica:** Desenvolver o SNS como serviço universal, geral e gratuito, garantindo a gestão pública de todas as suas unidades | **sai:** melhoria e reforço do Serviço Nacional de Saúde, geral universal e gratuito |

## Por partido e por tema

O nível suave não deixa nenhuma célula partido × tema fina. Uma célula é fina quando tem 5 ou mais frases e fica com menos de 6, ou perde mais de metade.

No **nível estrito** há 9 células finas, e todas se devem ao R3 (fragmentos):
- **L · defesa** passa de 22 para 4 frases (17 saem por R3).
- **L · justiça, finanças, economia e trabalho** perdem cerca de metade.
- **IL · saúde** passa de 39 para 17; **PCP · defesa** fica com 6.

Isto mostra que a regra estrita do duelo não serve como regra para a lista de propostas: castiga a forma como um partido escreve (listas), não a qualidade do que promete.

Ao nível dos **tópicos** (1 160 células partido × tópico), o estrito deixa 95 tópicos finos e o suave deixa 5.

### Nível estrito

**Cascata** (frases que ficam depois de cada regra, por esta ordem):

| Partido | total | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 | % fica |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 1217 | 1179 | 1177 | 1109 | 1027 | 1026 | 983 | 980 | 951 | 936 | 77 |
| PS | 1392 | 1370 | 1369 | 1268 | 1170 | 1168 | 1141 | 1134 | 1097 | 1087 | 78 |
| CH | 991 | 792 | 790 | 732 | 681 | 677 | 665 | 665 | 647 | 636 | 64 |
| IL | 629 | 600 | 600 | 444 | 410 | 408 | 395 | 395 | 393 | 392 | 62 |
| L | 1712 | 1693 | 1693 | 1084 | 983 | 974 | 963 | 959 | 944 | 940 | 55 |
| PCP | 605 | 568 | 568 | 432 | 401 | 401 | 389 | 388 | 386 | 373 | 62 |
| BE | 884 | 845 | 845 | 747 | 669 | 667 | 655 | 654 | 651 | 649 | 73 |
| PAN | 1303 | 1197 | 1197 | 1081 | 1002 | 996 | 980 | 978 | 964 | 955 | 73 |
| ADN | 302 | 295 | 295 | 286 | 247 | 240 | 238 | 237 | 236 | 234 | 77 |
| TOTAL | 9035 | 8539 | 8534 | 7183 | 6590 | 6557 | 6409 | 6390 | 6269 | 6202 | 69 |

**Cada regra sozinha** (quantas exclui, sem contar a ordem):

| Partido | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 38 | 2 | 69 | 99 | 1 | 51 | 6 | 35 | 28 |
| PS | 22 | 1 | 102 | 106 | 2 | 31 | 10 | 40 | 15 |
| CH | 199 | 4 | 81 | 75 | 5 | 19 | 1 | 20 | 16 |
| IL | 29 | 0 | 166 | 45 | 3 | 19 | 0 | 3 | 1 |
| L | 19 | 0 | 618 | 153 | 20 | 19 | 7 | 19 | 10 |
| PCP | 37 | 0 | 147 | 39 | 0 | 18 | 1 | 3 | 24 |
| BE | 39 | 0 | 104 | 96 | 2 | 19 | 1 | 3 | 7 |
| PAN | 106 | 0 | 138 | 98 | 9 | 22 | 4 | 17 | 19 |
| ADN | 7 | 0 | 9 | 42 | 9 | 3 | 1 | 1 | 4 |
| TOTAL | 496 | 7 | 1434 | 753 | 51 | 201 | 31 | 141 | 124 |

**Reparadas ou etiquetadas** (ficam):

| Partido | R1 palavra junta | R3 frase inteira | R3 introdução+item | R3 gerúndio/propõe | R3 fim de item | R3 item de lista | R6 glossário | R8 etiqueta |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 0 | 4 | 3 | 0 | 0 | 0 | 0 | 0 |
| PS | 0 | 3 | 1 | 0 | 0 | 0 | 0 | 0 |
| CH | 0 | 12 | 5 | 0 | 0 | 0 | 0 | 0 |
| IL | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| L | 0 | 29 | 0 | 0 | 0 | 0 | 0 | 0 |
| PCP | 0 | 6 | 3 | 0 | 0 | 0 | 0 | 0 |
| BE | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| PAN | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| ADN | 0 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| TOTAL | 0 | 69 | 14 | 0 | 0 | 0 | 0 | 0 |

**Jogos** (ideias-frases.json):

| Partido | no jogo hoje | jogáveis hoje | no jogo e ficam | jogáveis e ficam | ficam (todas) |
|---|---:|---:|---:|---:|---:|
| AD | 1087 | 736 | 934 | 671 | 936 |
| PS | 1265 | 658 | 1079 | 608 | 1087 |
| CH | 736 | 460 | 626 | 430 | 636 |
| IL | 481 | 261 | 328 | 253 | 392 |
| L | 1564 | 579 | 938 | 556 | 940 |
| PCP | 525 | 270 | 358 | 249 | 373 |
| BE | 742 | 444 | 636 | 430 | 649 |
| PAN | 1106 | 671 | 953 | 643 | 955 |
| ADN | 0 | 0 | 0 | 0 | 234 |
| TOTAL | 7506 | 4079 | 5852 | 3840 | 6202 |

**Por tema** (total → final):

| Tema | AD | PS | CH | IL | L | PCP | BE | PAN | ADN |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| saude | 96→82 | 112→83 | 85→54 | 39→17 | 252→186 | 44→29 | 107→75 | 151→122 | 27→18 |
| trabalho | 184→140 | 231→176 | 156→87 | 62→34 | 280→138 | 170→108 | 194→139 | 254→180 | 24→17 |
| educacao | 178→136 | 168→134 | 94→65 | 71→60 | 215→110 | 68→45 | 132→95 | 183→143 | 28→23 |
| cultura | 54→47 | 103→79 | 70→50 | 44→27 | 144→92 | 51→36 | 91→67 | 77→57 | 19→16 |
| economia | 146→112 | 167→142 | 47→31 | 63→43 | 124→58 | 35→22 | 22→19 | 62→46 | 16→15 |
| habitacao | 94→69 | 160→109 | 107→73 | 99→62 | 217→124 | 65→42 | 108→76 | 145→108 | 39→29 |
| agricultura | 103→76 | 107→90 | 32→23 | 39→25 | 95→66 | 14→8 | 53→43 | 85→66 | 24→20 |
| defesa | 49→34 | 38→34 | 37→29 | 22→9 | 22→4 | 16→6 | 6→5 | 16→11 | 10→9 |
| justica | 241→194 | 216→159 | 294→193 | 94→55 | 283→128 | 85→46 | 133→102 | 327→224 | 77→52 |
| ambiente | 139→109 | 165→135 | 95→52 | 94→52 | 279→172 | 20→13 | 97→78 | 368→274 | 20→14 |
| financas | 139→86 | 134→99 | 148→95 | 117→76 | 179→80 | 86→46 | 128→92 | 168→113 | 57→45 |
| externos | 100→82 | 133→110 | 62→34 | 28→16 | 115→64 | 56→30 | 37→23 | 73→52 | 25→20 |
| reforma | 119→89 | 126→100 | 65→40 | 92→65 | 90→54 | 7→6 | 24→22 | 87→59 | 19→17 |

**Células finas** (tema com ≥ 5 frases que fica com < 6 ou perde mais de metade): 

- IL · saude: 39 → 17 (R3 18, R4 2, R6 1, R1 1)
- L · trabalho: 280 → 138 (R3 116, R4 14, R1 4, R8 3, R5 2, R6 2, R9 1)
- L · economia: 124 → 58 (R3 51, R4 12, R6 1, R8 1, R5 1)
- IL · defesa: 22 → 9 (R3 6, R1 3, R4 3, R8 1)
- L · defesa: 22 → 4 (R3 17, R4 1)
- PCP · defesa: 16 → 6 (R3 7, R1 3)
- BE · defesa: 6 → 5 (R3 1)
- L · justica: 283 → 128 (R3 130, R4 16, R6 2, R5 2, R8 2, R1 2, R7 1)
- L · financas: 179 → 80 (R3 86, R4 9, R5 2, R1 1, R9 1)

**Tópicos finos** (≥ 4 frases, ficam < 50 %): 95 de 1160.

### Nível suave

**Cascata** (frases que ficam depois de cada regra, por esta ordem):

| Partido | total | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 | % fica |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 1217 | 1209 | 1207 | 1165 | 1157 | 1157 | 1144 | 1140 | 1140 | 1118 | 92 |
| PS | 1392 | 1385 | 1384 | 1348 | 1334 | 1334 | 1333 | 1324 | 1324 | 1309 | 94 |
| CH | 991 | 970 | 966 | 916 | 907 | 907 | 907 | 906 | 906 | 890 | 90 |
| IL | 629 | 612 | 612 | 529 | 527 | 527 | 526 | 526 | 526 | 525 | 83 |
| L | 1712 | 1706 | 1706 | 1508 | 1498 | 1498 | 1498 | 1493 | 1493 | 1484 | 87 |
| PCP | 605 | 602 | 602 | 520 | 515 | 515 | 512 | 511 | 511 | 492 | 81 |
| BE | 884 | 873 | 873 | 814 | 806 | 806 | 803 | 802 | 802 | 796 | 90 |
| PAN | 1303 | 1274 | 1274 | 1182 | 1175 | 1174 | 1172 | 1168 | 1168 | 1153 | 88 |
| ADN | 302 | 299 | 299 | 292 | 284 | 283 | 281 | 280 | 280 | 277 | 92 |
| TOTAL | 9035 | 8930 | 8923 | 8274 | 8203 | 8201 | 8176 | 8150 | 8150 | 8044 | 89 |

**Cada regra sozinha** (quantas exclui, sem contar a ordem):

| Partido | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 | R9 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 8 | 2 | 42 | 8 | 0 | 13 | 6 | 0 | 28 |
| PS | 7 | 1 | 36 | 14 | 0 | 1 | 10 | 0 | 15 |
| CH | 21 | 4 | 54 | 11 | 1 | 0 | 1 | 0 | 16 |
| IL | 17 | 0 | 87 | 4 | 0 | 2 | 0 | 0 | 1 |
| L | 6 | 0 | 200 | 13 | 0 | 0 | 7 | 0 | 10 |
| PCP | 3 | 0 | 82 | 5 | 0 | 3 | 1 | 0 | 24 |
| BE | 11 | 0 | 61 | 8 | 0 | 4 | 1 | 0 | 7 |
| PAN | 29 | 0 | 111 | 8 | 1 | 2 | 4 | 0 | 19 |
| ADN | 3 | 0 | 7 | 9 | 1 | 2 | 1 | 0 | 4 |
| TOTAL | 105 | 7 | 680 | 80 | 3 | 27 | 31 | 0 | 124 |

**Reparadas ou etiquetadas** (ficam):

| Partido | R1 palavra junta | R3 frase inteira | R3 introdução+item | R3 gerúndio/propõe | R3 fim de item | R3 item de lista | R6 glossário | R8 etiqueta |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| AD | 29 | 11 | 3 | 14 | 4 | 5 | 36 | 32 |
| PS | 14 | 6 | 5 | 49 | 6 | 9 | 23 | 40 |
| CH | 158 | 20 | 7 | 16 | 3 | 5 | 16 | 18 |
| IL | 9 | 0 | 0 | 55 | 5 | 17 | 14 | 2 |
| L | 10 | 54 | 0 | 343 | 6 | 62 | 17 | 19 |
| PCP | 27 | 17 | 5 | 27 | 4 | 32 | 11 | 3 |
| BE | 26 | 13 | 0 | 14 | 10 | 17 | 10 | 3 |
| PAN | 73 | 3 | 3 | 13 | 6 | 6 | 18 | 15 |
| ADN | 3 | 10 | 0 | 0 | 1 | 1 | 1 | 1 |
| TOTAL | 349 | 134 | 23 | 531 | 45 | 154 | 146 | 133 |

**Jogos** (ideias-frases.json):

| Partido | no jogo hoje | jogáveis hoje | no jogo e ficam | jogáveis e ficam | ficam (todas) |
|---|---:|---:|---:|---:|---:|
| AD | 1087 | 736 | 1017 | 710 | 1118 |
| PS | 1265 | 658 | 1207 | 643 | 1309 |
| CH | 736 | 460 | 684 | 447 | 890 |
| IL | 481 | 261 | 405 | 260 | 525 |
| L | 1564 | 579 | 1368 | 573 | 1484 |
| PCP | 525 | 270 | 433 | 254 | 492 |
| BE | 742 | 444 | 686 | 438 | 796 |
| PAN | 1106 | 671 | 1010 | 657 | 1153 |
| ADN | 0 | 0 | 0 | 0 | 277 |
| TOTAL | 7506 | 4079 | 6810 | 3982 | 8044 |

**Por tema** (total → final):

| Tema | AD | PS | CH | IL | L | PCP | BE | PAN | ADN |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| saude | 96→91 | 112→103 | 85→76 | 39→33 | 252→230 | 44→37 | 107→94 | 151→137 | 27→24 |
| trabalho | 184→162 | 231→218 | 156→137 | 62→46 | 280→221 | 170→136 | 194→168 | 254→223 | 24→23 |
| educacao | 178→161 | 168→160 | 94→84 | 71→65 | 215→185 | 68→59 | 132→115 | 183→173 | 28→25 |
| cultura | 54→52 | 103→98 | 70→66 | 44→37 | 144→128 | 51→44 | 91→85 | 77→71 | 19→18 |
| economia | 146→138 | 167→161 | 47→43 | 63→55 | 124→101 | 35→27 | 22→20 | 62→52 | 16→16 |
| habitacao | 94→86 | 160→146 | 107→94 | 99→84 | 217→184 | 65→51 | 108→98 | 145→130 | 39→36 |
| agricultura | 103→96 | 107→100 | 32→28 | 39→33 | 95→86 | 14→10 | 53→49 | 85→74 | 24→21 |
| defesa | 49→45 | 38→38 | 37→33 | 22→15 | 22→20 | 16→12 | 6→6 | 16→14 | 10→9 |
| justica | 241→225 | 216→203 | 294→268 | 94→75 | 283→250 | 85→68 | 133→123 | 327→283 | 77→68 |
| ambiente | 139→131 | 165→154 | 95→86 | 94→79 | 279→257 | 20→16 | 97→91 | 368→320 | 20→16 |
| financas | 139→117 | 134→125 | 148→130 | 117→98 | 179→136 | 86→72 | 128→115 | 168→145 | 57→54 |
| externos | 100→96 | 133→127 | 62→52 | 28→23 | 115→102 | 56→44 | 37→32 | 73→66 | 25→24 |
| reforma | 119→107 | 126→119 | 65→61 | 92→80 | 90→78 | 7→6 | 24→24 | 87→77 | 19→18 |

**Células finas** (tema com ≥ 5 frases que fica com < 6 ou perde mais de metade): nenhuma.

**Tópicos finos** (≥ 4 frases, ficam < 50 %): 5 de 1160: IL · defesa.orcamento 4 → 1; L · trabalho.parentalidade 14 → 5; PAN · saude.digital 5 → 2; L · financas.empresas 9 → 4; L · financas.estado 11 → 5.

## Recomendação

**Conjunto final proposto (nível suave), por esta ordem:**

| Regra | O que faz | Limiar | Saem | Ficam reparadas ou etiquetadas |
|---|---|---|---:|---:|
| R1 Texto partido | repara a palavra partida; sai o que não se repara | palavra junta presente nas frases dos programas | 105 | 266 reparadas + 83 aceites |
| R2 Duplicado exato | sai a cópia | as mesmas letras | 7 | – |
| R3 Fragmento | repara pela fonte; aceita gerúndio, «propõe» e itens de lista que se leem sozinhos | passos 1 a 5 acima | 680 | 887 |
| R4 Comprimento | sai | < 5 ou > 45 palavras | 80 | – |
| R5 Referência legal | sai se não diz o que muda | < 10 palavras sem a citação | 3 | – |
| R6 Sigla | glossário; sai se a sigla é o assunto | ≥ 2 siglas desconhecidas, ou 1 em < 10 palavras | 27 | 146 com glossário |
| R7 Jargão | sai | ≥ 3 termos | 31 | – |
| R8 Só estudar | etiqueta `s: estuda` | abre por avaliar/estudar/ponderar… | 0 | 133 etiquetadas |
| R9 Quase-duplicado | sai, fica a mais concreta | grupos lidos | 124 | – |
| **Total** | | | **991** | **9 035 → 8 044 (89 %)** |

(Os números de «saem» são de cada regra sozinha. Na cascata, 8 044 é o total exato.)

**Para os duelos** (cartões de 8 a 22 palavras), aplicar por cima as regras do jogo que já existem (`playBlock`), mais R5 e R6 no nível estrito. Os duelos podem ser exigentes porque cada tema só precisa de 6 frases por candidatura.

**Antes de aplicar:**
1. **Reparações.** As 423 frases com texto reparado (266 pelo R1, 162 pelo R3 com texto novo; 5 têm as duas) mudam a citação guardada. Para a regra «palavra por palavra» continuar verificada por código, a reparação deve correr no congelado (`freeze.mjs`/`verify.mjs`: a citação reparada tem de ser parte do segmento), e não no `defendem.json`.
2. **IL.** Gerar `segments.json` para recuperar fragmentos pela fonte.
3. **Contradições e linhas de tabela.** Decisão à mão (6 contradições e 4 linhas).
4. **Testes.** `tools/test/defendem-data.test.mjs` e `game-cards.test.mjs` fixam o que existe hoje. As regras novas precisam de testes com os exemplos deste relatório.

## Limitações

- **Duplicados por ler.** Uma paráfrase com menos de 30 % de palavras em comum, ou sem tópico em comum, não é proposta pelo código. Os 2 critérios apanharam 367 pares, mas pode haver mais.
- **Jargão.** A lista é fechada e foi feita a partir destes programas. Um termo burocrático que não esteja na lista não conta.
- **Possessivo depois da 3.ª palavra.** No suave, aceita-se que aponta para dentro da frase. Na leitura de ~25 exemplos acertou na maior parte, mas não em todos («garantir que este organismo tem meios…» passa).
- **Reparação pela fonte.** Pode criar um novo duplicado: a frase inteira reposta pode ser igual a outra entrada. O R9 corre depois e apanha os grupos lidos, mas não os novos.
- **Partidos nomeados.** 142 das frases que ficam no suave nomeiam um partido («A Iniciativa Liberal propõe…»). A lista de propostas pode mostrá-las; os jogos já as tiram (regra do nome de `game-cards.mjs`).

## Como reproduzir

```bash
node tools/programas/audit-frases.mjs --pairs --exemplos --md
```

- Mostra todas as tabelas no terminal. Escreve em `.tmp-programas/audit/` (pasta ignorada pelo git):
  - `resultados.json`: cada frase, com o que cada regra disse nos dois níveis e o texto mostrado;
  - `tabelas.json` e `tabelas.md`: as tabelas deste relatório;
  - `exemplos.json`: os exemplos;
  - `pares-candidatos.json`: os 367 pares para ler.
- `tools/programas/audit-frases-duplicados.json`: a leitura dos duplicados (grupos, contradições, linhas de tabela). É o único passo que não é só código; o resto deriva dele e dos ficheiros de dados.
- O script não escreve em nenhum ficheiro de dados nem do jogo. Lê `defendem.json`, `ideias-frases.json`, `tools/frozen/programas/*.json` e `.tmp-programas/work/*/segments.json`.

## Anexo: todos os grupos de duplicados

A frase que fica no nível suave está em **negrito**; as outras saem.

| Partido | Fica | Sai |
|---|---|---|
| AD | **Aumentar o Complemento Solidário para Idosos para garantir que nenhum pensionista tem rendimento abaixo de 870€** `AD-p017-4` | nenhum pensionista com rendimento abaixo de 870€ `AD-p017-3` |
| AD | **Criação da Unidade Nacional de Estrangeiros e Fronteiras (UNEF) no seio da Polícia de Segurança Pública para garantir que Portugal tem uma unidade de polícia especializada no controlo de fronteiras, fiscalização de permanência em território nacional e retorno** `AD-p140-3` | Criação da Unidade de Estrangeiros e Fronteiras na PSP. `AD-p018-11`<br>Implementar a Unidade Nacional de Estrangeiros e Fronteiras (UNEF) da Polícia de Segurança Pública como garante da eficácia e humanismo da política de retorno e asilo `AD-p179-2` |
| AD | **Alcançar de pelo menos 2% do PIB, antecipando a meta de 2029 e desenvolvendo a capacidade industrial nacional gerando emprego e valor acrescentado, com 20% em bens, infraestruturas e equipamentos** `AD-p186-2` | Alcançar despesa de, pelo menos, 2% do PIB, antecipando a meta de 2029 `AD-p019-1` |
| AD | **Criar um Programa nacional de sensibilização para a importância do ensino profissional** `AD-p269-2` | Implementar um programa de sensibilização para o valor do ensino profissional `AD-p077-8` |
| AD | **Incentivar a cooperação e parcerias entre o Sistema Científico e tecnológico, as empresas, instituições sociais e autarquias** `AD-p084-1` | Incentivar colaboração do sistema científico e tecnológico com as empresas `AD-p206-3` |
| AD | **Fomentar a renovação geracional das explorações agrícolas, valorizando os projetos de jovens que integrem empresas agrícolas já existentes** `AD-p105-1` | Aumento o peso de jovens na agricultura valorizando os projetos de jovens que integrem empresas agrícolas já existentes `AD-p100-1` |
| AD | **Promover a comercialização de produtos locais e valorizar a produção nacional, através da criação de um selo CCA (Circuitos Curtos Agroalimentares)** `AD-p106-1` | Reforçar a comercialização de produtos locais e valorizar a produção nacional, através da criação de um selo CCA `AD-p100-7` |
| AD | **Aumentar o número de produtos IGP, DOP e ETG** `AD-p100-8` | Promover o aumento do número de produtos IGP, DOP e ETG `AD-p105-12` |
| AD | **Implementação de Apoios e incentivos à gestão florestal e estímulo ao aumento da produtividade e da rentabilidade da floresta** `AD-p101-5` | incentivo à gestão florestal sustentável e ao aumento da eficiência produtiva `AD-p100-12` |
| AD | **Promoção da partilha e integração de serviços entre municípios, multilaterais e ao nível das entidades intermunicipais, com vista a racionalizar e otimizar a escala da organização, de contratação e de prestação dos mesmos** `AD-p259-3` | Estimular a integração e partilha de serviços entre municípios `AD-p112-4` |
| AD | **Retomar mecanismos de comparabilidade entre os desempenhos da gestão dos diferentes municípios como ferramentas de transparência e de estímulo às melhores práticas** `AD-p259-4` | Estimular a partilha de boas práticas entre municípios e a transparência comparativa dos desempenhos da gestão e desempenho dos vários municípios `AD-p112-6` |
| AD | **Criação de um programa de Parcerias Público-Privadas para a construção e reabilitação em larga escala, de habitação acessível e para alojamento para estudantes, com aproveitamento de linhas de financiamento do BEI** `AD-p131-4` | Aposta num programa de PPP para a construção e reabilitação em larga escala `AD-p206-5` |
| AD | **Aumentar o salário mínimo nacional para cerca de 1.100 euros, em 2029** `AD-p134-1` | salário mínimo de cerca de 1.100 euros em 2029, e evolução do salário médio para 2.200 euros `AD-p208-2` |
| AD | **Substituir um conjunto alargado de apoios sociais, sem perdas para ninguém, por um Suplemento Remunerativo Solidário - sistema de subsídio ao trabalho, com a possibilidade de acumulação de rendimentos do trabalho com RSI, pensão social, ou outros apoios sociais dirigidos a situações sociais limite** `AD-p134-3` | Substituição de um conjunto alargado de apoios sociais por um Suplemento Remunerativo Solidário `AD-p267-6`<br>Criação de um imposto negativo para beneficiar as famílias de menores rendimentos, consagrado num designado Suplemento Remunerativo Solidário `AD-p220-5`<br>a criação do Suplemento Remunerativo Solidário `AD-p223-5` |
| AD | **Reforçar a convergência de direitos à proteção social dos trabalhadores independentes, eventualmente os cuidadores informais e ainda em novas formas de emprego (trabalhadores nas plataformas digitais e em trabalho remoto para empresas externas) com o regime dos trabalhadores por conta de outrem** `AD-p267-5` | Continuar o processo de convergência dos direitos à proteção social dos trabalhadores independentes, cuidadores informais e ainda novas formas de emprego (trabalhadores nas plataformas digitais e em trabalho remoto para empresas externas) com regime dos trabalhadores por conta de outrem, no que diz respeito à proteção no desemprego, doença, parentalidade ou reforma. `AD-p135-1` |
| AD | **Criar condições para que o salário médio na economia portuguesa atinja pelo menos 2.000€ até 2029, com uma evolução baseada na soma da inflação à totalidade dos ganhos de produtividade** `AD-p135-2` | evolução do salário médio para 2.000€ nesta década, baseada na soma da inflação à totalidade dos ganhos de produtividade `AD-p203-3` |
| AD | **Desenvolver, com o apoio dos Centros Tecnológicos Sectoriais, programas de formação, qualificação e certificação de quadros técnicos intermédios** `AD-p270-6` | Desenvolver, programas de formação, qualificação e certificação de quadros técnicos intermédios `AD-p135-10` |
| PS | **Prosseguir a política de alargamento da gratuitidade das creches** `PS-p015-1` | é crucial prosseguir a política de alargamento da gratuitidade das creches e das respostas para a primeira infância `PS-p080-5` |
| PS | **Concretizar a gratuitidade da educação pré-escolar para as crianças a partir dos 3 anos, não só investindo na rede pública, mas recorrendo também ao setor solidário e à rede privada** `PS-p100-3` | concretizar a gratuitidade da educação pré-escolar `PS-p015-2` |
| PS | **Fixar os preços do gás engarrafado com base numa proposta da ERSE, que reavaliará periodicamente o limite de preço** `PS-p015-4` | Fixar o preço do gás engarrafado com base numa proposta da ERSE, que reavaliará periodicamente o limite de preço `PS-p140-2` |
| PS | **Criar o Programa “Pé-de-Meia”, em que o Estado atribui €500 em certificados de aforro a cada criança nascida, valor que pode ser reforçado e resgatado aos 18 anos de idade** `PS-p015-6` | Criar o Programa “Pé-de-Meia”, no qual o Estado atribui €500 em certificados de aforro a cada criança nascida a partir de 1 de janeiro de 2025 `PS-p081-1` |
| PS | **Simplificar e uniformizar o acesso aos apoios ao arrendamento e alargando a base de incidência dos atuais apoios, assegurando que todas as famílias com taxa de esforço elevada, incluindo as da classe média, têm acesso a um apoio ao pagamento da renda** `PS-p112-2` | Assegurar que todas as famílias com taxa de esforço elevada, incluindo as da classe média, têm acesso a um apoio ao pagamento da renda `PS-p015-9` |
| PS | **Integrar a medicina dentária e a saúde mental no pacote de cuidados básicos do SNS** `PS-p015-11` | Integrar a saúde mental no pacote de cuidados básicos do SNS `PS-p088-4`<br>Garantir Saúde Oral para todos, incluindo a saúde oral no pacote de cuidados básicos do SNS `PS-p088-1` |
| PS | **Reduzir de forma gradual a propina de licenciatura, até à sua extinção no prazo de uma década** `PS-p016-1` | Reduzir a propina das licenciaturas de forma progressiva até à sua gratuitidade no prazo de uma década `PS-p108-3` |
| PS | **Aplicar a taxa reduzida de 6% do IVA a toda a fatura da eletricidade para as famílias com potência contratada até 6,9 kVA** `PS-p029-2` | Aplicar o IVA de 6% a toda a fatura da energia elétrica para as famílias com potência contratada até 6,9 kVa `PS-p140-1` |
| PS | **Desenvolver um Plano de Ação de Combate à Violência em Contexto Escolar, incluindo o combate a todas as formas de discriminação, bullying fomento do discurso do ódio** `PS-p104-8` | Garantir o combate a todas as formas de bullying, discriminação e discurso de ódio nas escolas `PS-p105-1` |
| PS | **O apoio público à captação de eventos desportivos internacionais deve, portanto, evoluir para uma ação coordenada entre o IPDJ e o Turismo de Portugal** `PS-p121-1` | Reforçar as linhas do IPDJ e do Turismo de Portugal no apoio aos eventos desportivos internacionais `PS-p122-9` |
| PS | **Classificar, até 2026, Áreas Marinhas Protegidas em 30% do espaço marítimo nacional e aprovar, até 2030, os respetivos planos de gestão** `PS-p157-8` | Garantir a classificação, até ao fim de 2026, de 30% do território terrestre e do espaço marítimo nacional, aprovando, até 2030, planos de gestão efetivos e eficaz `PS-p148-3` |
| CH | **Reforçar a proteção da mulher grávida nos cuidados de saúde, incluindo na prestação de cuidados de saúde perinatais e pós-parto com ações de preparação para o parto e ações formativas pós-parto que assegurem a continuidade de cuidados como a fisioterapia da cintura pélvica.** `CH-p084-2` | Reforçar a proteção da mulher grávida nos cuidados de saúde, incluindo na prestação de cuidados de saúde perinatais e pós-parto com ações de preparação para o parto `CH-p011-2` |
| CH | **Reforçar a proteção da mulher grávida no trabalho, promovendo ações de sensibilização das entidades patronais por forma a combater a discriminação laboral destas mulheres.** `CH-p083-2` | Reforçar a proteção da mulher grávida no trabalho, combater o despedimento e/ou discriminação laboral destas mulheres `CH-p011-4` |
| CH | **Garantir condições de segurança para que os alunos possam frequentar as casas-de-banho das escolas, nomeadamente, que nenhuma menina seja obrigada a partilhar uma casa-de-banho com pessoas do sexo oposto.** `CH-p084-8` | Garantir condições de segurança para que os alu-nos possam frequentar as casas-de-banho das escolas, nomeadamente, que nenhuma menina seja obrigada a ter que frequentar uma casa-de-banho com pessoas do sexo oposto `CH-p012-3` |
| CH | **Garantir uma rede de ensino gratuito do português como língua materna, assim como da História de Portugal, destinada às crianças e jovens portugueses e lusodescendentes residentes no estrangeiro.** `CH-p104-2` | Incluir o ensino de História de Portugal gratuito no estrangeiro para crianças e jovens Portugueses e Lusodescendentes `CH-p023-8`<br>Promover e divulgar a língua portuguesa, através da implementação de um programa gratuito para o ensino de Português para crianças, jovens e adultos portugueses e lusodescendentes no estrangeiro. `CH-p105-8` |
| CH | **Desenvolver ainda, tanto para o ensino da língua portuguesa como para o da História de Portugal, programas online e gratuitos que, através do Camões I.P., estabeleçam uma sólida ponte digital entre Portugal e os jovens portugueses no estrangeiro.** `CH-p104-3` | criar um programa online de aprendizagem de Português no estrangeiro `CH-p023-9` |
| CH | **Proceder à revisão e endurecimento das penas relativamente a crimes como violência doméstica, crimes de natureza sexual, contra crianças e idosos, entre outros** `CH-p049-14` | Proceder à revisão e endurecimento das penas relativamente a crimes como violência doméstica, crimes de natureza sexual, contra crianças, entre outros. `CH-p082-4` |
| CH | **Melhorar o modelo de financiamento das entidades que prestam apoio às vítimas** `CH-p050-10` | Melhorar o financiamento das entidades que prestam apoio às vítimas `CH-p082-3` |
| CH | **Reforçar as medidas de combate à corrupção, criando mecanismos simplificados de prevenção, deteção e denúncia da corrupção, designadamente com a criação de órgãos autónomos internos de fiscalização e combate a estas práticas.** `CH-p294-6` | Reforçar as medidas de combate à corrupção, criando mecanismos simplificados de prevenção, deteção e denúncia da corrupção. `CH-p129-11` |
| CH | **Aumentar o salário mínimo nacional para 1.000 euros até 2026 e 1150 euros até 2029** `CH-p202-1` | Aumentar o salário mínimo para 1000 euros até 2026 e 1150 euros até 2029. `CH-p130-11` |
| CH | **Eliminar o adicional ao IMI e isentar de IMI e de IMT a compra de habitação própria e permanente, até ao valor patrimonial tributário de 350.000 euros.** `CH-p139-3` | isentar de IMI e de IMT a compra de habitação própria e permanente, até ao valor patrimonial tributário de 350.000 euros `CH-p139-4` |
| CH | **Criar a Plataforma de Registo de Arrendatários Municipais (PRAM) para permitir o cruzamento de dados entre autarquias e evitar a duplicação de arrendamentos em diferentes municípios.** `CH-p294-9` | Criar a Plataforma de Registo de Arrendatários Muni-cipais (PRAM) `CH-p171-7` |
| L | **Separar a banca comercial da banca de investimento, para que o risco da atividade especulativa não recaia sobre o Estado nem sobre depositantes** `L-p007-12` | a separação entre banca comercial e banca de investimento `L-p192-2` |
| L | **Rever a legislação relativa à instalação de alojamento temporário para trabalhadores disponibilizado por entidades empregadoras e promover a fiscalização das condições de habitabilidade dos espaços destinados à habitação** `L-p111-3` | fiscalizar as condições de habitabilidade de instalações para o alojamento temporário destinado a trabalhadores quando garantido pela entidade empregadora `L-p030-2` |
| L | **○ concretizando a rede pedonal e ciclável nacional, regional, intermunicipal e urbana interligada, permitindo a deslocação útil nas atividades diárias para o trabalho, família e lazer dentro de e entre os municípios.** `L-p119-6` | a criação de uma rede ciclável interligada, com infraestruturas a nível nacional, regional, intermunicipal e urbano `L-p099-4` |
| L | **alocando verbas aos serviços de apoio social, garantindo a capacidade para encontrar soluções alternativas em situações de despejo** `L-p102-8` | garantindo uma alternativa habitacional em situações de despejos `L-p107-4` |
| L | **Revogar as alterações ao Regime Jurídico dos Instrumentos de Gestão Territorial (RJIGT)** `L-p103-6` | Reverter as alterações ao Regime Jurídico dos Instrumentos de Gestão Territorial (RJIGT) `L-p141-10` |
| L | **Rever a lei do Banco de Terras e do Fundo de Mobilização de Terras de modo a que os terrenos devolutos e sem proprietário conhecido possam ser arrendados a entidades públicas e privadas legalmente constituídas ou a novos agricultores** `L-p142-3` | Rever a lei do Banco de Terras e do Fundo de Mobilização de Terras de modo a que os terrenos devolutos e sem proprietário conhecido possam ser arrendados a entidades públicas e privadas legalmente constituídas que tenham como finalidade a proteção, restauro e regeneração da Natureza `L-p148-4` |
| L | **apoiando todas as diligências da justiça internacional para investigação de crimes de guerra, crimes contra a humanidade e de genocídio, em particular os processos em curso no Tribunal Penal Internacional e no Tribunal Internacional de Justiça** `L-p190-1` | apoiando os esforços de investigação e de responsabilização por crimes de guerra e crimes contra a humanidade, nomeadamente no âmbito do Tribunal Penal Internacional `L-p189-5` |
| PCP | **Impõe-se o aumento geral dos salários de 15% (mínimo de 150 euros) no imediato** `PCP-p013-2` | o aumento geral dos salários, num mínimo de 15%, e não inferior a 150 euros `PCP-p053-1` |
| PCP | **O PCP defende a redução do horário normal de trabalho para as 35 horas semanais e 7 horas diárias, sem diminuição do salário ou outros direitos e remunerações.** `PCP-p013-3` | redução do horário de trabalho semanal `PCP-p091-1` |
| PCP | **O PCP propõe a reposição da idade da reforma nos 65 anos** `PCP-p013-6` | reposição da idade legal da reforma nos 65 anos `PCP-p067-8` |
| PCP | **a redução para 6% do IVA da electricidade, do gás e das telecomunicações** `PCP-p014-4` | a redução da taxa do IVA para 6% (electricidade, GN e GPL) `PCP-p043-2` |
| PCP | **a promoção da dedicação exclusiva para médicos e enfermeiros – com a majoração de 50% da sua remuneração base e o acréscimo de 25% na contagem do tempo de serviço** `PCP-p014-5` | fermeiros – com a majoração de 50% da sua remuneração base e o acréscimo de 25% na contagem do tempo de serviço `PCP-p064-1` |
| PCP | **Reduzir os custos da saúde para a população, em particular com os medicamentos, garantindo a sua gratuitidade para maiores de 65 anos, doentes crónicos ou em situações de insuficiência económica.** `PCP-p014-6` | Garantir a disponibilidade dos medicamentos necessários, diminuindo os custos para a população, garantindo a gratuitidade para os doentes crónicos, para os maiores de 65 anos e as famílias com carências económicas `PCP-p065-11` |
| PCP | **Promover o investimento numa Rede Pública de Lares que assegure a criação de 80 mil vagas até ao final da legislatura** `PCP-p072-4` | a criação de uma rede pública de lares `PCP-p015-3` |
| PCP | **Consolidar a gratuitidade para os jovens e estudantes, alargar a gratuitidade para os maiores de 65 anos** `PCP-p047-3` | alargar a gratuitidade para os maiores de 65 anos `PCP-p016-1` |
| PCP | **estender a todos os utentes e modos de transporte a aplicação do preço máximo do passe mensal intermodal, incluindo nas ligações inter-regionais, colocando o objectivo para a legislatura nos 20 euros (metropolitano/regional) e 40 euros(inter-regional)** `PCP-p047-4` | colocando o objectivo para a legislatura de redução para um preço mensal máximo de 20 euros (metropolitano/regional) e 40 euros (inter-regional) `PCP-p016-2` |
| PCP | **O PCP propõe a criação de um Instituto Nacional para a Computação Avançada, com competências na área da promoção, condução, regulação e fiscalização do desenvolvimento e aplicação das tecnologias digitais, e em particular da IA.** `PCP-p017-4` | criação de um instituto público, que em coordenação com as Universidades e com outras entidades de regulação, assuma a promoção, condução, regulação e fiscalização do desenvolvimento e aplicação das tecnologias digitais, e em particular da IA `PCP-p045-2` |
| PCP | **a exigência de revogação do Pacto de Estabilidade e da legislação relativa à Governação Económica e ao Semestre Europeu, com a sua substituição por um Pacto pelo Progresso Social e pelo Emprego** `PCP-p103-2` | a defesa da revogação do Pacto de Estabilidade, da legislação relativa à Governação Económica e ao Semestre Europeu `PCP-p026-3` |
| PCP | **uma profunda modificação das políticas comuns – agrícola, das pescas e comercial** `PCP-p026-4` | a defesa de uma profunda modificação da Política Agrícola Co mum e da Política Comum das Pescas `PCP-p103-7` |
| PCP | **Proibição de relações comerciais com paraísos fiscais em jurisdições não cooperantes e criar a obrigatoriedade de registo e taxação das transferências para outros paraísos fiscais** `PCP-p037-1` | a proibição de relações comerciais com paraísos fiscais em jurisdições não cooperantes `PCP-p096-2`<br>a criação da obrigatoriedade de registo e taxação das transferências para outros paraísos fiscais `PCP-p096-3` |
| PCP | **O PCP estabelece como prioridades, no âmbito do regime previdencial: melhoria das condições de atribuição do subsídio de desemprego e do subsídio social de desemprego, pois a pobreza atinge 46,5% dos desempregados (INE, 27.11.2023);** `PCP-p067-9` | a melhoria das condições de atribuição e dos montantes do subsí dio de desemprego e do subsídio social de desemprego `PCP-p052-6` |
| PCP | **O PCP propõe um novo paradigma para as creches: uma rede pública, universal, gratuita, integrada no sistema educativo, reconhecendo o direito à educação desde o nascimento** `PCP-p079-1` | integração das creches no sistema educativo, concebendo a educação como um direito desde o nascimento `PCP-p077-1` |
| BE | **Facilitar o acesso à PrEP, Profilaxia Pré-Exposição** `BE-p042-6` | Promover o acesso às profilaxias pré e pós-exposição ao HIV (PEP e PrEP) `BE-p251-1` |
| BE | **Garantir um serviço de intervenção precoce para a infância inclusivo e com cobertura universal, reforçando e capacitando as equipas multidisciplinares dedicadas.** `BE-p165-2` | o reforço do Sistema de Intervenção Precoce na Infância `BE-p164-3` |
| PAN | **Rever a Lei de Enquadramento Orçamental por forma a assegurar a sua adaptação aos princípios de orçamentação verde previstos na Lei de Bases do Clima** `PAN-p013-5` | Assegurar a sua adaptação aos princípios de orçamentação verde previstos na Lei de Bases do Clima `PAN-p095-1` |
| PAN | **Garantir que as verbas do Orçamento do Estado para Política Climática sejam sempre superiores às previstas no ano anterior** `PAN-p095-2` | a prever uma norma-travão que impeça que as verbas do Orçamento do Estado para Política Climática fossem inferiores às previstas no ano anterior `PAN-p013-6` |
| PAN | **Impulsionar o investimento nacional em acção climática e reforçar as verbas públicas para a política climática, assegurando que o Estado Português procede à emissão de Green Bonds e de Blue Bonds** `PAN-p013-7` | assegurando que o Estado Português procede à emissão de Green Bonds e de Blue Bonds para impulsionar o investimento nacio-nal na política climática `PAN-p095-4` |
| PAN | **Incluir os Objetivos de Desenvolvimento Sustentável da Agenda 2030 e os princípios de orçamentação verde fixados na Lei de Bases do Clima nos documentos orientadores das políticas públicas e nos documentos do processo orçamental** `PAN-p020-3` | A inclusão dos Objetivos de Desenvolvimento Sustentável da Agenda 2030 e dos princípios orçamentação verde fixados na Lei de Bases do Clima `PAN-p095-5` |
| PAN | **Assegurar a gratuitidade dos passes mensais de transportes público até 2029, implementando, progressivamente, uma redução em 50% do valor da sua tarifa inteira e do preço do passe ferroviário nacional, até 2027** `PAN-p027-5` | Garantir o acesso aos passes gratuitos dos transportes públicos `PAN-p109-8` |
| PAN | **Colocar fim à discriminação no acesso ao arrendamento a detentores de animais de companhia** `PAN-p066-2` | Criar um regime de não discriminação no acesso ao arrendamento por famílias com animais de companhia `PAN-p181-4` |
| PAN | **Alargamento da licença parental inicial para 180 dias obrigatórios e intransmissíveis para cada progenitor, remunerados a 100%** `PAN-p104-3` | alargando a licença parental inicial para 6 meses obrigatórios e intransmissíveis para cada progenitor, remunerados a 100% `PAN-p085-3` |
| PAN | **Garantir o aumento do financiamento do protocolo de formação entre o INEM e a Escola Nacional de Bombeiros na formação de Tripulantes de Ambulância de Socorro** `PAN-p118-5` | Garantir o aumento de financiamento para a formação dos bombeiros, em parceria com o INEM `PAN-p111-4` |
| PAN | **Atribuir o estatuto de profissão de risco e de desgaste rápido para os profissionais de saúde que trabalham no e garantir aos mesmos o acesso à aposentação sem penalização após os 60 anos de idade ou 35 anos de serviço** `PAN-p124-3` | Atribuir o estatuto de profissão de risco e de desgaste rápido para os profissionais de saúde que trabalham no SNS, com garantia do direito à reforma antecipada aos 36 anos de serviço ou aos 62 anos de idade `PAN-p114-1` |
| PAN | **Garantir que as mulheres grávidas têm acesso gratuito à suplementação alimentar (ácido fólico e suporte vitamínico) nos centros de saúde** `PAN-p115-2` | Promoção da suplementação alimentar das mulheres grávidas, designadamente ácido fólico e suporte vitamínico `PAN-p145-6` |
| PAN | **Reduzir os desequilíbrios nos níveis de proteção entre os primeiros 6 anos de vida das crianças e os seguintes, por via do aumento faseado do abono de família das crianças até aos seis anos de 30% em 2026 e de 30% em 2028** `PAN-p155-2` | Aumentar o abono de família para as crianças até aos 6 anos `PAN-p129-1` |
| PAN | **Alargar em 2029 a base de beneficiários do abono de família a todos os escalões de rendimento** `PAN-p155-3` | alargar a base de beneficiários do abono de família a todos os escalões de rendimento `PAN-p129-2` |
| PAN | **Criação de um novo capítulo no Código Penal dedicado aos crimes contra vítimas especialmente vulneráveis (que, em primeira linha, inclui as pessoas idosas)** `PAN-p159-3` | Criação de um novo capítulo no Código Penal dedicado aos crimes contra vítimas especialmente vulneráveis `PAN-p130-2` |
| PAN | **Criminalizar a esterilização forçada/sem consentimento informado de pessoas com deficiência e/ou incapazes** `PAN-p138-4` | Criminalizar a esterilização forçada das pessoas com deficiência/sem consentimento informado `PAN-p164-6` |
| PAN | **Introduzir melhorias ao processo eleitoral nos círculos da emigração no âmbito das eleições para a Assembleia da República, designadamente modernizando o voto postal dos eleitores residentes no estrangeiro e adequando-o às especificidades de cada país** `PAN-p223-3` | Modernizar o voto postal dos eleitores residentes no estrangeiro e adequá-lo às especificidades de cada país `PAN-p254-3` |
| PAN | **Desenvolver um programa para incentivar o intercâmbio cultural, para fomentar projetos artísticos, literários e musicais** `PAN-p237-4` | Desenvolver um programa de incentivo ao intercâmbio cultural, com o objetivo de divulgar e fomentar projetos artísticos, `PAN-p255-6` |
| ADN | **Reforçar os apoios às economias circulares e Impedir a privatização da água.** `ADN-p022-8` | Reforçar os apoios às economias circulares `ADN-p022-7` |
| AD | **Continuar a assegurar saldos orçamentais ligeiramente positivos e redução do peso da divida pública, de forma saudável e equilibrada** `AD-p017-8` | Equilíbrio orçamental, com saldos positivos durante a legislatura, assumindo a contenção da despesa pública `AD-p203-5` |
| AD | **Criar instrumentos económicos para a conservação da biodiversidade e remuneração dos serviços dos ecossistemas** `AD-p104-10` | remunerar os serviços dos ecossistemas através de um sistema transparente de créditos de biodiversidade `AD-p091-1` |
| AD | **Implementar o Plano de Ação para a Reabilitação e o Restauro de Rios e Ribeiras (PRO~RIOS), incluindo remoção de barreiras obsoletas** `AD-p093-5` | a remoção de barreiras obsoletas nos rios e o restauro dos ecossistemas fluviais `AD-p092-5` |
| AD | **Dotar o território rural com infraestruturas tecnológicas, nomeadamente cobertura de rede internet** `AD-p100-4` | Garantir internet no território rural; `AD-p104-3` |
| AD | **Garantir a referenciação para a Consulta de Especialidade, com liberdade de escolha do prestador pelo utente quando é ultrapassado o Tempo Máximo de Resposta Garantido (TMRG)** `AD-p121-9` | Garantir Consultas de Especialidade dentro do tempo máximo de resposta garantido, com recurso à referenciação dentro e fora do SNS (Sectores Privado e Social) `AD-p120-3` |
| AD | **Criar a Agência Digital da Saúde e o Registo Eletrónico de Saúde Único (RES_U)** `AD-p120-11` | Transformar a SPMS na Agência Nacional Digital na Saúde `AD-p125-1` |
| AD | **Continuar a reestruturação o sistema de formação profissional e prosseguir com a reforma do serviço público de emprego** `AD-p135-4` | Reestruturação do serviço público de emprego, da responsabilidade do IEFP, e implementação de Sistemas de Emprego e Formação Regionais `AD-p268-4` |
| AD | **Incrementar as contrapartidas ao IASFA decorrentes dos apoios aos deficientes das Forças Armadas e à inclusão dos militares em regime de contrato como beneficiários da Ação Social Complementar.** `AD-p187-4` | a ponderação do alargamento do apoio social complementar aos militares em regime de voluntariado, contrato e contrato especial `AD-p189-6` |
| PS | **Reforçar os apoios sociais à infância, desde logo com um aumento do valor do abono de família para as crianças dos 3 aos 6 anos, a concretizar com dois aumentos de 25% - um em 2026 e outro em 2028** `PS-p080-6` | Reforçar o abono de família para as crianças dos 3 aos 6 anos de todos os escalões de rendimento, com um aumento de 50% do valor do abono ao longo da legislatura `PS-p015-3` |
| PS | **Retomar os comboios noturnos e criar um comboio direto entre Lisboa e Madrid** `PS-p039-1` | criar um comboio direto entre Lisboa e Madrid, recuperando as ligações ferroviárias internacionais entre Portugal, Espanha e França `PS-p039-2` |
| PS | **Incentivar a participação cidadã no planeamento territorial, através de mecanismos de governação partilhada, orçamentos participativos e maior transparência nas decisões públicas** `PS-p129-4` | Promover a participação cidadã no planeamento territorial, através da adoção de orçamentos participativos regionais e da criação de plataformas de governação colaborativa `PS-p126-4` |
| CH | **Aumentar a licença parental para 12 meses, caminhando para o gozo repartido entre os progenitores** `CH-p211-4` | Alargamento da licença de parentalidade para 12 meses. `CH-p011-7` |
| CH | **Criar um sistema de transporte ferroviário regional-aeroporto que se estenda a todo o Algarve, servindo a população e os polos turísticos de uma ponta à outra do Algarve, e ligando às vias do interior.** `CH-p305-5` | Estudar a viabilidade da criação de um sistema ferroviário regional no Algarve, ligando os principais polos urbanos e turísticos ao aeroporto. `CH-p158-5` |
| CH | **Criação de uma linha de crédito bonificado para a construção de habitação própria, destinada a jovens e famílias com baixos rendimentos.** `CH-p171-2` | Reforçar o crédito bonificado para habitação própria, em especial para jovens casais e famílias com filhos. `CH-p171-11` |
| CH | **Atribuição ao Tribunal de Contas da responsabilidade exclusiva pela fiscalização das contas e financiamento dos partidos políticos** `CH-p276-7` | Conferir ao Tribunal de Contas a responsabilidade de fiscalizar as contas dos Partidos e campanhas eleitorais `CH-p275-15` |
| IL | **Simplificação e consolidação legislativa, com a revogação da distinção atual entre vales infância e educação, e criação de um sistema único** `IL-p033-3` | Consideramos a reformulação do atual regime e a consolidação dos vales infância e educação num único instrumento `IL-p032-7` |
| L | **garantir acompanhamento psicológico gratuito às vítimas de violência de género, violência doméstica e violência no namoro, bem como às suas famílias** `L-p016-11` | garantir o apoio psicológico imediato e gratuito às vítimas e às famílias `L-p019-3` |
| L | **garantindo a qualidade do serviço prestado revendo os contratos de concessão, como por exemplo na travessia ferroviária do Tejo e fluvial de Setúbal-Tróia** `L-p115-6` | garantir a qualidade do serviço ferroviário na travessia do Tejo ao rever o contrato de concessão, para proceder ao reforço de material circulante `L-p116-10` |
| L | **Implementar a Rede Nacional de Áreas Marinhas Protegidas, regulamentando-as e fiscalizando-as de forma eficaz e justa** `L-p156-6` | Defendemos a expansão da Rede de Áreas Marinhas Protegidas `L-p136-1` |
| PCP | **valorização da avaliação contínua, eliminando os exames de 9.º, 11.º e 12.º anos e revendo o regime de provas de aferição nos 2.º, 5.º e 8.º anos** `PCP-p078-11` | eliminando os exames de 9.º, 11.º e 12.º anos `PCP-p014-8` |
| PCP | **o alargamento do regime do apoio judiciário de modo a aumentar o seu alcance social** `PCP-p094-5` | o alargamento do regime de apoio judiciário e da rede de julgados de paz `PCP-p019-4` |
| PCP | **O PCP continuará a defender o serviço público de rádio e televisão da RTP, garantindo o seu financiamento adequado e a valorização dos seus profissionais.** `PCP-p019-7` | a valorização do Serviço Público de Televisão e Rádio, com uma reestruturação profunda, acompanhada de um plano de investimentos na RTP `PCP-p087-2` |
| PCP | **a defesa de um programa que enquadre uma saída negociada do Euro dos países que pretendem recuperar a soberania monetá ria, prevendo as devidas compensações pelo impacto e prejuízos da moeda única** `PCP-p103-4` | a revogação da União Bancária e a criação de um programa que enquadre a possibilidade de saída negociada do Euro dos países que pretendam recuperar a soberania monetária `PCP-p026-6` |
| PCP | **acesso prioritário e simples ao Portugal 2030, fixando para as MPME o valor de 50% dos fundos para empresas** `PCP-p033-2` | assegurar que os fundos destinados às empresas são absorvidos prioritariamente pelas MPME `PCP-p039-3` |
| PCP | **a limitação legal do trabalho em regime de turnos e de laboração contínua às actividades de natureza social impreterível ao funcionamento da economia** `PCP-p056-5` | a consideração de limites legais ao funcionamento de activida-desde laboração contínua e de trabalho por turnos `PCP-p058-1` |
| PCP | **Desenvolver o SNS como serviço universal, geral e gratuito, garantindo a gestão pública de todas as suas unidades** `PCP-p064-7` | melhoria e reforço do Serviço Nacional de Saúde, geral universal e gratuito `PCP-p088-1` |
| PCP | **Garantir a gratuitidade dos manuais escolares em todo o ensino obrigatório, abrangendo as fichas do 1.º ciclo** `PCP-p080-1` | manutenção da gratuitidade dos manuais escolares e o seu alarga-mento aos livros de fichas, com a distribuição de manuais novos e respectivas fichas no 1.º Ciclo `PCP-p078-4` |
| BE | **Redução progressiva do horário de trabalho, fixando por lei, nesta legislatura, o período normal de trabalho, no máximo, nas 35 horas** `BE-p054-2` | com uma nova lei da redução do horário de trabalho imperativa para todas as empresas: em 2025, o período normal de trabalho seria reduzido para as 38 horas semanais; em 2026, para as 36 horas semanais; em 2027, seria reduzido para as 34 horas semanais `BE-p053-1` |
| BE | **Regularização de todos os vínculos precários na Administração Pública e no Setor Empresarial do Estado** `BE-p149-2` | Vinculação dos trabalhadores precários dos organismos públicos `BE-p203-3` |
| BE | **Programa de vinculação extraordinária de docentes precários** `BE-p153-2` | vinculação extraordinária de docentes contratados sem obrigação de concorrer a todo o país `BE-p159-3`<br>Incentivo à contratação e vinculação dos docentes contratados e contratadas. `BE-p155-3` |
| BE | **Inclusão das creches no sistema educativo** `BE-p164-4` | o Bloco propõe que o direito à creche seja incluído na Lei de Bases do Sistema Educativo `BE-p164-2` |
| PAN | **Alterar o regime da taxa de recursos hídricos previsto no Decreto-Lei n.º 97/2008, de 11 de Junho, por forma a refletir na taxa o custo real da utilização de recursos hídricos** `PAN-p041-4` | Refletir na Taxa de Recursos Hídricos (TRH) das indústrias, agricultura intensiva e agropecuária o custo real da utilização de recursos `PAN-p094-1` |
| PAN | **Promover a salvaguarda do bem-estar animal durante o transporte aéreo e terrestre, estabelecendo para o efeito a necessidade de adaptação dos aeroportos e terminais rodoviários** `PAN-p071-5` | Reforçar, por via da regulamentação, as condições de bem- -estar animal, salubridade e segurança durante o transporte marítimo, terrestre e aéreo `PAN-p072-4` |
| PAN | **Criação de um regime de comparticipação para os cremes anti-estrias para grávidas** `PAN-p145-7` | passam a ter comparticipação dos cremes anti-estrias `PAN-p115-3` |
| ADN | **Acesso a crédito bonificado (ou sem juros durante 5/10 anos) para casais portugueses até aos 35 anos que constituam família.** `ADN-p007-3` | Crédito à habitação com juros zero nos 5 primeiros anos para famílias jovens portugueses. `ADN-p007-2` |
| ADN | **Isenção imediata do IMT e do Imposto do Selo na compra da primeira casa por jovens até aos 35 anos** `ADN-p028-1` | Redução ou eliminação do IMT e isenção de imposto de selo para primeira habitação de portugueses. `ADN-p007-4` |
| ADN | **O ADN é veementemente contra o pacto de imigração e asilo da União Europeia** `ADN-p030-6` | Recusar o “Pacto sobre Migração e Asilo" aprovado a 20 de dezembro de 2023 pela União Europeia. `ADN-p011-10` |
