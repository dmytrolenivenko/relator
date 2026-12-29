# AD · dossiê interno (camada 2, IA sobre factos)

AD = PSD + CDS-PP, o Governo. Todos os números vêm de `pack/AD.json`. Uma votação pode contar em dois temas (ex.: [v:172310] em Impostos e em Filhos), por isso somas por tema não batem com o total.

## Em 5 linhas
1. É o partido do Governo: vota a favor de todas as propostas do Governo (68 em 68) e de quase todas as suas próprias (61 a favor, 4 abstenções em 65). `overall.onGovernmentBills`, `overall.onOwnBills`
2. Nas 1185 votações divididas vota a favor em 209, abstém-se em 181 e vota contra em 795 (67%). `overall.votes`
3. Nos 8 temas com lista de votações, vota contra 554 de 686 propostas da oposição (81%), a favor de 34 e abstém-se em 98. Pelas listas `votes_split`.
4. Vota mais vezes como a IL (48%) e o CH (30%) do que como o PS (27%); com PAN e JPP só 15%. `overall.agreement` (padrão de voto, não prova de ideologia: ver Confiança).
5. O que o distingue: propõe sobretudo recomendações (64 de 93 iniciativas próprias nos cartões são Projetos de Resolução) e ganha no Orçamento (126 de 148 propostas de alteração aprovadas). `overall.budget`

## Segredos (o que não se vê à primeira)

1. **Governo 100%, oposição 19%.** 68/68 a favor nas propostas do Governo `overall.onGovernmentBills`; nas de oposição, só 34 de 686 a favor (5%). Em muitos temas a mesma área é aceite se vier do Governo e recusada se vier da oposição (ex.: arrendamento: a favor da autorização ao Governo [v:182960], contra a revogação do congelamento de rendas da IL [v:182962] e [v:171057]). É padrão de voto, não prova de motivo.
2. **Vencido 61 vezes.** Em 61 votações votou contra e a proposta passou na mesma (autores: PS 13, CH 12, L 11, PAN 7, BE 7, JPP 4, PCP 4, IL 2). Exemplos: [v:172310] (Complemento Garantia para a Infância, PS: aprovado com todos os outros oito partidos a favor e só a AD contra), [v:193052] (pensões, BE: aprovado com AD e IL contra), [v:193161] e [v:193165] (mais-valias: AD sozinha contra).
3. **Sozinha contra, muitas vezes.** Em 188 das 554 votações contra, a AD é o único partido do lado do não. Exemplos: bombeiros profissionais [v:193215], [v:193218], [v:193219], [v:193220]; nomeações em hospitais [v:171043]; valorização da PSP [v:171802].
4. **Zero abstenções em Impostos, muitas em Saúde e Filhos.** Em Impostos: 14 a favor, 0 abstenções, 76 contra. Em Saúde: 40 abstenções em 130; em Filhos: 20 em 161. As abstenções concentram-se em recomendações de CH, PAN, JPP e L, quase todas aprovadas (ex.: [v:182908], [v:172014], [v:193158]).
5. **Programa de impostos vs votos.** O programa promete cortar o IRS em 2 mil milhões [p:AD-p204-2, pág. 204] e criar contas-poupança isentas [p:AD-p221-1, pág. 221]. Votou contra os cortes de IRS de IL [v:193038], L [v:193035] e CH [v:193034], e contra as contas-poupança da IL [v:172472]. A AD vota a favor de 12 em 12 propostas fiscais do Governo (cartão Impostos), por isso a leitura certa é "só pelo Governo", não "contra baixar impostos".
6. **Pensões: programa condicional, voto contra.** O programa assume "suplemento extraordinário" só "na medida em que a execução orçamental do ano permita" [p:AD-p147-7, pág. 147]. Votou contra o aumento por incorporação do suplemento [v:193052] (aprovado) e contra todos os aumentos intercalares/suplementares da lista (ex.: [v:193048], [v:193051], [v:193050]). No Orçamento, as 3 propostas de pensões foram todas aprovadas (cartão Pensões, `budget`).
7. **Aliada do CH em dois pontos, opositora noutros.** Juntas, sós contra todos, no acesso de estrangeiros não residentes ao SNS ([v:193136], [v:193137]) e nos bloqueadores da puberdade ([v:171123]). Mas votou contra o CH no referendo à imigração [v:193045], nos apoios sociais a estrangeiros [v:171030] (CH sozinho a favor) e nas leis dos apátridas votou a favor com quase todos, contra só o CH ([v:140392], [v:140393], [v:140394]).
8. **A iniciativa própria é maioritariamente recomendação.** Dos 93 itens próprios nos cartões, 64 são Projetos de Resolução e 29 Projetos de Lei (contagem sem repetidos). Entre as leis próprias, o crime de ocupação de imóveis está "Publicada" [i:315269]; a lei sobre gravidez e parto foi rejeitada com só a AD a favor [v:139199].

## Por tema

### 🏠 Casa
- **Numa frase (≤15 palavras):** Mais casas por mais oferta e menos impostos; não limita rendas por lei.
- **Defende:** choque de oferta de habitações [p:AD-p130-2, pág. 130]; isenção de IMT e Imposto de Selo na primeira casa [p:AD-p017-7, pág. 17]; apoiar quem paga renda, não "castigar" proprietários [p:AD-p129-1, pág. 129]. Própria: crime de ocupação ilegal [i:315269].
- **Faz:** em 80 votações divididas: 6 a favor, 9 abstenções, 65 contra. Vota contra todos os limites ou controlos de renda: [v:182964], [v:171056], [v:171060], [v:171063], [v:140417]. Contra a regulação do alojamento local: [v:171557], [v:171556]. A favor do Governo 3 em 3 (ex.: [v:182960], [v:140382], [v:140414]).
- **Diz vs faz:** programa: subsidiar arrendatários [p:AD-p129-1, pág. 129]; voto contra o apoio extraordinário e temporário à renda do PAN [v:171062] (a AD sozinha contra). Recomendação, de caráter temporário: ler com cuidado.
- **Linha vermelha:** limites ou tabelamento de rendas (5 em 5 votações acima, sempre contra).
- **Com quem:** voto: IL 50%, CH 38%, PS 30%. Conteúdo: partilha com a IL a oferta e a menor tributação, mas votou contra a revogação do congelamento de rendas da IL [v:182962] (IL sozinha a favor) e [v:171057].
- **Pergunta que o separa:** "Regular o alojamento local" vs "Deixar o mercado decidir". Provas: [v:171557] (contra AD, IL; a favor PS, L, BE, PAN, JPP), [v:171556] (contra AD, CH, IL; a favor PS, L, PCP, BE, PAN, JPP).

### 🩺 Saúde
- **Numa frase (≤15 palavras):** Reforçar o SNS com privados e sociais; manter taxas moderadoras.
- **Defende:** novas parcerias público-privadas [p:AD-p120-5, pág. 120]; médico de família para todos [p:AD-p017-9, pág. 17]; USF tipo C onde há pouca cobertura [p:AD-p121-5, pág. 121]. Próprias: rastreio precoce [i:315085], Hospital Central do Algarve [i:315144], urgência pediátrica de Viseu [i:315327]. Orçamento: 21 propostas, 16 aprovadas (inclui PPP no SNS).
- **Faz:** 130 votações: 20 a favor, 40 abstenções, 70 contra. Contra o fim das taxas moderadoras [v:193142] (BE; AD, CH, IL contra). Contra os cuidados de maternidade [v:182905], [v:182906]. Abstém-se em recomendações de CH, PAN, JPP ([v:182904], [v:182903], [v:172016], [v:172014]). Governo 3 em 3 (ex.: [v:182902]).
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** não se vê padrão além das taxas moderadoras [v:193142] (um só voto).
- **Com quem:** voto: IL 41%, PS 28%, CH 25%. Conteúdo: só a AD e o CH votam a favor no acesso de estrangeiros não residentes ao SNS ([v:193136], [v:193137]); contra, todos os outros.
- **Pergunta que o separa:** "Regular o SNS para não residentes" vs "Manter o acesso como está". Provas: [v:193136], [v:193137] (a favor AD e CH).

### 💼 Trabalho e custo de vida
- **Numa frase (≤15 palavras):** Salários sobem por acordo e concorrência; não tabela preços nem baixa IVA por lei.
- **Defende:** salário mínimo cerca de 1.100 € em 2029 [p:AD-p134-1, pág. 134]; salário médio 2.000 € [p:AD-p135-2, pág. 135]; mais concorrência para baixar a fatura da eletricidade [p:AD-p251-2, pág. 251]. Próprias: aumento de rendimentos na Concertação [i:315786], compressão salarial [i:357070].
- **Faz:** 129 votações: 7 a favor, 12 abstenções, 110 contra. Contra o controlo de preços [v:182913], [v:182911], [v:172403]. Contra IVA zero ou reduzido no cabaz e no gás: [v:182893] (a AD sozinha contra), [v:182885], [v:182884]. A favor da reforma laboral do Governo [v:172205] (AD e IL; rejeitada) e da flexissegurança da IL [v:172213] (AD e IL; rejeitada).
- **Diz vs faz:** programa: transpor a diretiva de transparência salarial [p:AD-p153-3, pág. 153]; voto contra a transposição "imediata" da diretiva para a igualdade salarial [v:171732] (a AD sozinha contra). O prazo "imediata" pode explicar o voto.
- **Linha vermelha:** controlo de preços e IVA temporário por proposta da oposição (todos os votos listados são contra).
- **Com quem:** voto: IL 69%, PS 19%, CH 16%. Conteúdo: partilha com a IL a flexibilização laboral ([v:172205], [v:172213]); contra o CH em [v:172214] (CH sozinho a favor).
- **Pergunta que o separa:** "Alterar o Código do Trabalho" vs "Mais direitos nos contratos". Provas: [v:172205] (a favor AD, IL; contra CH, PS, L, PCP, BE, PAN, JPP), [v:172215] (contra AD, CH, IL).

### 💶 Impostos
- **Numa frase (≤15 palavras):** Baixar IRS e IVA, mas só pelas mãos do Governo.
- **Defende:** reduzir IRS 2 mil milhões até 2029 [p:AD-p204-2, pág. 204]; rever escalões [p:AD-p220-3, pág. 220]; IRS Jovem [p:AD-p017-6, pág. 17]. Próprias: consignação do IRS a 1,5% [i:356061], dedução no 3.º filho [i:356929], IVA reduzido em obras [i:356854].
- **Faz:** 90 votações: 14 a favor, 0 abstenções, 76 contra. A favor do Governo 12 em 12 (ex.: [v:193020], [v:193019], [v:170694]). Contra os cortes de IRS de IL, L e CH ([v:193038], [v:193035], [v:193034]) e contra o IVA temporário em combustíveis e cabaz ([v:182882], [v:182883], [v:182885]). Orçamento: 23 propostas, 20 aprovadas.
- **Diz vs faz:** (a) programa: contas-poupança isentas [p:AD-p221-1, pág. 221] vs contra as da IL [v:172472]. (b) programa: baixar IRS [p:AD-p204-2, pág. 204] vs contra [v:193038] e [v:193035]. (c) própria: IVA 6% nas obras [i:315092] vs contra o IVA reduzido na construção do CH e da IL ([v:140415], [v:140419], [v:172477]).
- **Linha vermelha:** redução de IVA ou IRS que não venha do Governo ou do Orçamento (padrão em todos os votos acima).
- **Com quem:** voto: PCP 34%, PS 27%, L 24%, IL 21%, CH 20%; a concordância com PCP vem de votarem os dois contra as propostas dos outros, não de defenderem o mesmo. Conteúdo: o IRS é o ponto em que AD, IL e CH defendem cortes, mas a AD votou contra os dois.
- **Pergunta que o separa:** "Baixar o IRS já" vs "Só no Orçamento do Governo". Provas: [v:193038] (a favor CH, IL, JPP; contra AD, PS, PCP, BE), [v:193035] (a favor CH, IL, L, JPP; contra AD, PCP).

### 👵 Reforma e idosos
- **Numa frase (≤15 palavras):** Subir as pensões mais baixas pela fórmula; não por aumentos extra.
- **Defende:** nenhum pensionista abaixo de 870 € [p:AD-p017-4, pág. 17]; Complemento Solidário para Idosos a 870 € em 2029 [p:AD-p145-1, pág. 145]; reforma a tempo parcial [p:AD-p267-3, pág. 267]. Próprias: reforma a tempo parcial [i:357077] (aprovada na generalidade), rede de cuidados [i:315207].
- **Faz:** 56 votações: 3 a favor, 1 abstenção, 52 contra. A favor da sua reforma a tempo parcial [v:193053]. Contra os aumentos intercalares ou suplementares ([v:193048], [v:193051], [v:193050], [v:172123], [v:172126]) e contra a idade de reforma aos 65 do BE e do CH ([v:172469], [v:172463]). A favor do Governo (1 em 1).
- **Diz vs faz:** programa: suplemento extraordinário às pensões, "na medida em que a execução orçamental permita" [p:AD-p147-7, pág. 147] vs contra o do BE [v:193052]. Orçamento: 3 propostas de pensões, 3 aprovadas. A condição no programa pode explicar a diferença.
- **Linha vermelha:** aumentos de pensões por lei fora da fórmula (todos os votos de aumento listados acima são contra).
- **Com quem:** voto: IL 70%, PS 23%, PCP 18%. A IL só concorda porque ambos votam contra os outros: a reforma da IL [v:172474] teve só a IL a favor e a AD contra.
- **Pergunta que o separa:** "Aumento de pensões extra" vs "Só a fórmula e o Orçamento". Provas: [v:193052] (a favor CH, PS, L, PCP, BE, JPP; contra AD, IL), [v:193048].

### 🧒 Filhos e escola
- **Numa frase (≤15 palavras):** Pré-escolar universal e mais ordem na escola; menos apoios novos às famílias.
- **Defende:** pré-escolar gratuito e universal a partir dos 3 anos [p:AD-p075-3, pág. 75]; até 12 mil vagas [p:AD-p018-4, pág. 18]; proibir smartphones no 1.º e 2.º ciclos [p:AD-p076-1, pág. 76]. Próprias: educação inclusiva [i:315220], carreira docente [i:315720], crianças em ambientes digitais [i:356058], proibir bloqueadores da puberdade [i:356287].
- **Faz:** 161 votações: 16 a favor, 20 abstenções, 125 contra. Contra o Complemento Garantia para a Infância [v:172310] (a AD sozinha), contra o alargamento do abono [v:172223], contra apoios sociais à natalidade [v:172314]. A favor da sua estratégia de natalidade [v:172308] e dos bloqueadores [v:171123] (AD e CH).
- **Diz vs faz:** própria: Estratégia Nacional para a Natalidade [i:356927] e [v:172308] vs contra o reforço dos apoios à natalidade [v:172314] e a natalidade do CH [v:172315]. É recomendação própria contra recomendação de outros.
- **Linha vermelha:** alargar abono ou complementos de infância por proposta da oposição ([v:172223], [v:172224], [v:172310] contra).
- **Com quem:** voto: IL 36%, CH 29%, PS 17%. Conteúdo: partilha com o CH os bloqueadores [v:171123]; na natalidade, vota contra o CH [v:172315].
- **Pergunta que o separa:** "Reforçar o complemento da infância" vs "Não reforçar agora". Prova: [v:172310] (a favor os outros oito partidos; contra só a AD).

### 🛡️ Segurança e justiça
- **Numa frase (≤15 palavras):** Mais polícia visível e vigilância; contra novas leis sobre crimes de ódio.
- **Defende:** mais polícias nas ruas e videovigilância [p:AD-p018-9, pág. 18]; reforço do policiamento de proximidade [p:AD-p179-1, pág. 179]; salas de apoio à vítima [p:AD-p153-7, pág. 153]. Próprias: crime de ocupação [i:315269], crimes sexuais contra menores [i:356664], reorganização da PSP [i:356732], parque prisional [i:357090].
- **Faz:** 78 votações: 22 a favor, 19 abstenções, 37 contra. Governo 9 em 9 (ex.: [v:171115], [v:172587]). A favor da proximidade da IL [v:171806] e da sua reorganização da PSP [v:171804] (sem votos contra). Contra valorizações e suplementos da PSP: [v:171795], [v:171796], [v:171793] (CH), [v:171802] (JPP; a AD sozinha), [v:171805] (BE). Contra a presunção de licitude do CH [v:171797].
- **Diz vs faz:** Nada sólido. Tensão possível: programa de investimento nas forças de segurança [p:AD-p180-8, pág. 180] vs contra as valorizações [v:171802]; investimento e remuneração são coisas diferentes.
- **Linha vermelha:** crimes de ódio no Código Penal ([v:172141], [v:172140]: AD, CH, IL contra). Mas recomenda autonomizar os crimes de ódio no relatório de segurança [i:356618].
- **Com quem:** voto: IL 53%, PS 38%, PAN 30%, CH 29%. Conteúdo: concordância com o PS na estrutura policial ([v:171804]); com o CH não segue a presunção de licitude [v:171797] (CH sozinho a favor).
- **Pergunta que o separa:** "Reforçar o Código Penal contra o ódio" vs "Mantê-lo, só reportar". Provas: [v:172141] (a favor PS, L, PCP, BE, PAN, JPP; contra AD, CH, IL).

### 🌍 Imigração
- **Numa frase (≤15 palavras):** Imigração regulada, com visto e fronteira forte; sem referendo nem cortes sociais.
- **Defende:** canais regulados com visto consular [p:AD-p140-1, pág. 140]; Unidade Nacional de Estrangeiros e Fronteiras na PSP [p:AD-p140-3, pág. 140]; imigração qualificada [p:AD-p142-8, pág. 142]; língua e cultura portuguesas [p:AD-p142-5, pág. 142]. Próprias: apátridas [i:315771], SNS e estrangeiros não residentes [i:377296].
- **Faz:** 34 votações: 14 a favor, 1 abstenção, 19 contra. Governo 5 em 5 (ex.: [v:172083], [v:172084]). A favor da unidade de estrangeiros do CH [v:139079]. Contra as garantias de detenção e menores de L e BE: [v:172104], [v:172105], [v:172641]. Contra o referendo do CH [v:193045] e contra os apoios sociais restritos a estrangeiros do CH [v:171030] (CH sozinho a favor).
- **Diz vs faz:** Nada sólido. O programa promete formação e integração [p:AD-p142-6, pág. 142]; votou contra recomendações de L sobre isso ([v:193046], [v:182823]), mas os dados não mostram o texto.
- **Linha vermelha:** proposta que alargue garantias de detenção a menores ou vulneráveis (3 em 3, sempre contra, com o CH).
- **Com quem:** voto: CH 47%, IL 47%, PS 35%. Conteúdo: com o CH, o SNS ([v:193136], [v:193137]) e a unidade de fronteiras; contra o CH, referendo, apoios sociais e apátridas ([v:140392], [v:140394]).
- **Pergunta que o separa:** "Critérios sociais mais duros a estrangeiros" vs "Mesmos critérios para residentes". Prova: [v:171030] (a favor só o CH; contra todos os outros, incluindo a AD).

### 📦 Tudo o resto
- **Numa frase (≤15 palavras):** Apoia o Governo em tudo; contra regionalização, RTP e Lusa da oposição, e apoios de calamidade.
- **Defende:** pelas votações divididas, por comissão: Agricultura e Pescas 51 (13 a favor, 10 abstenções, 28 contra); Estado, poder local e transparência 29 (17 a favor, 0 abstenções, 12 contra; Transparência 11 + Reforma do Estado e Poder Local 18); Cultura e media 31 (4, 13, 14); Negócios Estrangeiros 20 (10, 3, 7); Ambiente e Energia 15 (1, 4, 10). Programa: floresta e jovens agricultores [p:AD-p101-5, pág. 101], [p:AD-p105-1, pág. 105]; cultura com mais 50% no Orçamento até 2028 [p:AD-p085-2, pág. 85] e 900 anos da Batalha de São Mamede [p:AD-p087-10, pág. 87]; 51% de renováveis em 2030 [p:AD-p091-5, pág. 91]; defesa a 2% do PIB [p:AD-p186-2, pág. 186]; voto por correspondência para as comunidades [p:AD-p164-2, pág. 164]; Estado a pagar em 30 dias [p:AD-p019-5, pág. 19]. Próprias: lobbying [i:315340], [i:315165]; Douro [i:315324]; Estado a pagar a 30 dias [i:315091]; elevações a vila [i:315602], [i:315726]; calçada portuguesa [i:315777].
- **Faz:** 519 votações: 117 a favor, 90 abstenções, 312 contra. Governo 34 em 34, incluindo o Orçamento para 2027 [v:193246] e para 2026 [v:139999] (só a AD a favor). Por assunto:
  - *Agricultura, animais, floresta:* a favor do Douro (própria [v:139154]; [v:139152], [v:139151], [v:139153]) e do plano de socorro animal [v:172031] (sem votos contra); contra a proteção de animais de companhia do PAN, L e BE ([v:193274] e [v:193210] com a AD sozinha contra, [v:193277], [v:193211], [v:193214], [v:171898]) e contra o programa de deseucaliptização [v:139639].
  - *Estado, poder local, transparência:* a favor de todas as seis propostas de lobbying (ex.: [v:139169], [v:139164], [v:139166]) e do registo de transparência [v:172603]; contra o fim ou a taxação das subvenções vitalícias ([v:172426], [v:172466], [v:172468]); contra as 8 votações de regionalização listadas (ex.: [v:172293], [v:172297]); contra as carreiras da Administração Pública da oposição ([v:140126], [v:140136], [v:140139]).
  - *Cultura e media:* contra os quatro modelos da Lusa, incluindo o da IL ([v:193132], [v:193138], [v:193140], [v:193141]); contra o reforço da RTP ([v:182920], [v:182919], [v:182922]); a favor da sua recomendação de modernização [v:182921] e da auditoria do CH [v:182916]; abstém-se em património e memória digital ([v:171915], [v:171486], [v:171485]).
  - *Negócios Estrangeiros:* a favor de quase todos os textos sobre a Venezuela ([v:171451], [v:171454], [v:171126]); contra os cinco textos de reconhecimento da Palestina listados (ex.: [v:139188], [v:139196]) e a favor de não reconhecer "por ora" [v:139191]; contra a representação em Taiwan ([v:140398], [v:140400]).
  - *Ambiente e energia:* contra as recomendações de cumprir a Lei de Bases do Clima ([v:160622], [v:160623], [v:160619]) e contra o alargamento das comunidades de energia ([v:172148], [v:171047]); a favor do autoconsumo da IL [v:171050].
- **Diz vs faz:** (a) programa e própria: Estado a pagar em 30 dias [p:AD-p019-5, pág. 19], [i:315091] vs contra o calendário do PS [v:160618] e a conta-corrente da L [v:160617]; o CH propôs reduzir o prazo e a AD foi a única contra [v:160608] (aprovado). Pode ser a forma e não o objetivo. (b) própria: Douro [i:315324] vs contra a prioridade à aguardente do Douro do PCP [v:160632] e medidas aos viticultores do PCP [v:139150]. (c) programa: renováveis a 51% [p:AD-p091-5, pág. 91] vs contra o alargamento das comunidades de energia [v:171047]; as comunidades não são o único caminho para a meta.
- **Linha vermelha:** regionalização e modelos alternativos da Lusa (nas votações listadas, sempre contra); apoios de calamidade da oposição (ex.: [v:170783] do IL, com todos os outros oito a favor; [v:171690] do PCP).
- **Com quem:** voto: IL 48%, CH 35%, PS 28%. Conteúdo: com o CH, contra a regionalização ([v:172293], [v:172294]), a auditoria à RTP [v:182916] e a Palestina [v:139191]; com a IL, a Venezuela e a Palestina [v:139194]. Contra o CH em animais e catástrofes ([v:171899], [v:171166], [v:160608]) e contra a IL no apoio extraordinário às tempestades [v:170783] e na calamidade [v:170782].
- **Pergunta que o separa:** "Avançar com a regionalização" vs "Não avançar". Provas: [v:172293] (a favor L, PCP, BE, PAN, JPP; contra AD, CH), [v:172297] (a favor PS, IL, L, BE, PAN, JPP; contra AD, CH).

## Confiança

- **Efeito oposição:** a AD vota contra 81% das propostas de oposição, por isso concordar com um partido que também vota contra (PCP em Impostos, 34%) diz pouco. Só o conteúdo (programa, propostas) mostra ideologia.
- **Recomendações:** boa parte do que a AD aprova ou rejeita são Projetos de Resolução, que recomendam ao Governo e não são lei. Em Casa, Saúde e Filhos a maioria dos votos citados são recomendações.
- **Alone/forAlone:** as listas do ficheiro foram cortadas em 25 itens; "188 sozinha contra" conta as linhas das listas dos 8 temas, com possíveis repetições.
- **Tema "Tudo o resto":** as votações vêm por comissão parlamentar (165 «sem comissão» não entram nos assuntos) e as etiquetas de tema têm erros (ex.: bombeiros em Trabalho, [v:193215], [v:193217]); os assuntos escolhidos são os com mais votações e os números por comissão não somam o total.
- **Diz vs faz:** os dados só trazem o título e um resumo curto; os casos [v:171732], [v:171062], [v:172472] precisam de ler o texto para serem definitivos.
- **Campos sem definição:** `psdCdsSplit` (130) e `dissentVotes` (9) existem no ficheiro, mas não sabemos o que medem, por isso não os usei.
- **Imigração:** apenas 34 votações; os padrões são frágeis. Orçamento: o ficheiro não separa propostas do PSD e do CDS-PP.
