# PCP · dossiê interno (camada 2, IA sobre factos)

Fonte única: `pack/PCP.json`. Leitura das siglas: F = a favor, A = abstenção, C = contra. "Votações divididas" = as de `votes_split` (665 votações únicas nos 8 temas com etiqueta; "Tudo o resto" não traz a lista). Quando um partido não consta de nenhum lado de uma votação, o ficheiro não diz o que fez (abstenção ou ausência): escrevo "não consta".

## Em 5 linhas
1. Propõe intervenção pública forte: preços e rendas fixados por lei, SNS 100 % público, horário de 35 horas, salário mínimo de 1000 €, reforma aos 65 anos [p:PCP-p013-3, pág. 13] [p:PCP-p067-8, pág. 67] [p:PCP-p013-1, pág. 13].
2. Vota 1184 vezes: 586 F, 328 A, 270 C (50 % / 28 % / 23 %) (ficheiro, `overall.votes`).
3. Com o Governo (AD): em 68 propostas do Governo, 5 F, 22 A, 41 C (60 % contra) (`onGovernmentBills`); concorda com a AD em 20 % das votações divididas.
4. Vota mais vezes como Livre (70 %) e BE (69 %), depois PAN (55 %), JPP (53 %) e PS (47 %); Chega 30 %, IL 29 %, AD 20 % (`agreement`).
5. O que o distingue: apresentou 258 iniciativas e 1189 propostas ao Orçamento, e só 48 do Orçamento (4 %) passaram (`initiatives.n`, `budget`); em 78 votações ficou sozinho num dos lados (`alone`).

## Segredos (o que não se vê à primeira)
1. **Nunca votou a favor de uma proposta do Chega** nas votações divididas: das 119 do Chega, 75 abstenções e 44 contra, 0 a favor (contagem sobre `votes_split`, campo `by`=CH). Abstém-se em matérias de polícias e pensões, por exemplo [v:171795] [v:171796] [v:171793]; vota contra em imigração e na "presunção de licitude" [v:140042] [v:171030] [v:171797]. A IL tem perfil diferente: 9 F, 32 C, 5 A (contagem sobre `votes_split`), p. ex. a favor em [v:182979] e [v:172225].
2. **Contra o consenso, em política externa.** Votou contra recomendações aprovadas por quase todos sobre Cuba e Venezuela, incluindo as do Livre: [v:171719] [v:171718] [v:171131] [v:171126] [v:171451] (`againstTheRoom` de "Tudo o resto"). O resumo de [v:171718] pede o respeito pelas liberdades e a libertação de presos políticos (campo gist, ficheiro).
3. **Vota contra projetos de esquerda que parecem do seu campo.** Em 9 votações votou C com Livre e BE a favor, por exemplo [v:139022] [v:172211] [v:139923] [v:139936] [v:139899] [v:140438]. Só 1 votação a favor com Livre e BE contra (contagem sobre `votes_split`). Diferença de conteúdo possível; o ficheiro não mostra o motivo.
4. **O Orçamento quase não passa nada:** 48 de 1189 (4 %). Casa 0/21, Trabalho 0/78, Impostos 0/51, Reforma 0/53, Imigração 0/9; Saúde 6/92, Filhos 4/77, Segurança 3/46, resto 35/793 (`cards.*.budget`).
5. **Sozinho, quase sempre contra ou abstido, e quase sempre perdendo:** das 51 votações "sozinho" listadas nos temas (o total é 78), 32 C, 18 A, 1 F; 40 foram aprovadas contra o seu voto (contagem sobre `alone`). Uma só a favor e rejeitada: [v:171116].
6. **Reprova leis do Governo sem alternativa de peso.** Em Impostos votou sozinho contra três autorizações legislativas aprovadas [v:193020] [v:150527] [v:139611]. Em Saúde, sozinho contra duas leis do Governo [v:140197] [v:140189].
7. **Sozinho contra o hospital que ele próprio propõe.** Tem uma resolução para o Hospital Central do Algarve [i:315112] e votou C, sozinho, em duas recomendações iguais no tema, ambas aprovadas [v:139022] [v:139025].
8. **Abstenção é 28 % do total** (328/1184) e concentra-se em "Tudo o resto" (161 de 517) (`overall.votes`, `cards.outros.votes`): alterações de limites de freguesias e leis de animais, p. ex. [v:172631] [v:172634] [v:193210] [v:193214]. Abstenção não é apoio nem oposição.

## Por tema

### 🏠 Casa
- **Numa frase (≤15 palavras):** Rendas limitadas por lei, mais casas públicas, e a banca paga a subida dos juros.
- **Defende:** regime que ponha "os lucros da banca a suportar o aumento das taxas de juro" [p:PCP-p076-3, pág. 76]; "valores máximos das rendas" em contratos novos e em vigor [p:PCP-p015-6, pág. 15]; revogar a "Lei dos despejos" [p:PCP-p075-9, pág. 75]. Proposta própria: renda inicial limitada a 1,02× a anterior [i:315039].
- **Faz:** 80 votações divididas: 41 F, 19 A, 20 C (`cards.casa.votes`). A favor de tetos e de proteção de inquilinos, quase sempre com Livre, BE, PAN e JPP: [v:171056] [v:171060] [v:171063] [v:172405]. Orçamento: 21 propostas, 0 aprovadas.
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** contra a lei do Governo do arrendamento urbano [v:182960]; contra o fim do congelamento de rendas [v:171057] [v:182962]; contra as isenções do Chega e IL [v:172022] [v:171058] [v:172477].
- **Com quem:** padrão de voto: BE 79 %, Livre 74 %, PAN 63 %, PS 49 %, AD 26 %, IL 21 %, Chega 18 % (`cards.casa.agreement`). Conteúdo: tetos de rendas [v:171056] têm C de PS, AD, Chega, IL.
- **Pergunta que o separa:** A: "Fixar tetos às rendas" / B: "Deixar o mercado fixar rendas". PCP escolhe A; PS, AD, Chega e IL escolhem B em [v:171056] [v:171060] [v:171063].

### 🩺 Saúde
- **Numa frase (≤15 palavras):** SNS público, universal e gratuito, com mais profissionais e fim das taxas moderadoras.
- **Defende:** "SNS como serviço universal, geral e gratuito, garantindo a gestão pública" [p:PCP-p064-7, pág. 64]; reduzir transferências para o privado [p:PCP-p064-3, pág. 64]; recuperar serviços encerrados [p:PCP-p064-14, pág. 64]. Propostas próprias: valorização dos profissionais [i:315038], gratuitidade de medicamentos a maiores de 65 anos [i:315406].
- **Faz:** 131 divididas: 85 F, 25 A, 21 C (`cards.saude.votes`). F em quase tudo o que reforça o SNS e rastreios: [v:171546] [v:182905] [v:193145]. Orçamento: 92 propostas, 6 aprovadas.
- **Diz vs faz:** O programa quer "construir mais unidades" [p:PCP-p064-5, pág. 64] e propôs o Hospital do Algarve [i:315112], mas votou C, sozinho, em [v:139022] e [v:139025]. Também propôs valorizar enfermeiros [i:356527] e votou C, sozinho, em [v:182904]. O ficheiro não diz se o texto dessas propostas era diferente.
- **Linha vermelha:** acesso de estrangeiros não residentes ao SNS: C em [v:193136] [v:193137] [v:193147]; contra o programa de saúde mental nas Forças Armadas da AD [v:171781] e contra leis do Governo [v:140189] [v:140197].
- **Com quem:** padrão: Livre 81 %, BE 80 %, PAN 69 %, JPP 68 %, PS 53 %, Chega 44 %, IL 40 %, AD 11 % (`agreement`). Aqui o Chega aproxima-se mais do que no resto, mas o conteúdo difere: o PCP votou C numa proposta do Chega sobre taxas moderadoras [v:193135].
- **Pergunta que o separa:** A: "Acabar com as taxas moderadoras" / B: "Manter as taxas moderadoras". PCP escolhe A, com Livre, BE e JPP; AD, Chega e IL B em [v:193142]; o PS não consta.

### 💼 Trabalho e custo de vida
- **Numa frase (≤15 palavras):** Mais salário, menos horas, e preços de bens essenciais controlados por lei.
- **Defende:** 35 horas sem perda de salário [p:PCP-p013-3, pág. 13]; salário mínimo de 1000 € [p:PCP-p013-1, pág. 13]; aumento geral de 15 % (mínimo 150 €) [p:PCP-p013-2, pág. 13]; "controlo dos preços dos bens e serviços essenciais" [p:PCP-p072-1, pág. 72]; botija de gás a 20 € [p:PCP-p014-3, pág. 14].
- **Faz:** 129 divididas: 78 F, 36 A, 15 C (`cards.salario.votes`). A favor de controlo de preços e IVA: [v:172403] [v:172404] [v:182913] [v:182893] [v:182884]. Orçamento: 78 propostas, 0 aprovadas.
- **Diz vs faz:** Tem propostas próprias de parentalidade [i:315544] [i:315546], mas votou C na parentalidade do PAN [v:172211] (com AD e IL). Pode ser diferença de conteúdo.
- **Linha vermelha:** contra o Código do Trabalho do Governo [v:172205].
- **Com quem:** padrão: Livre 76 %, BE 70 %, JPP 62 %, PAN 61 %, Chega 40 %, PS 33 %, IL 15 %, AD 12 % (`agreement`). Chega e PCP votam F juntos na descida do IVA do gás [v:182884], mas as propostas do Chega são de baixar IVA, não de fixar preços (ver a abstenção do PCP em [v:182883]).
- **Pergunta que o separa:** A: "Fixar preços do cabaz" / B: "Só baixar impostos do cabaz". PCP escolhe A; PS, Chega, AD e IL votam C em [v:172403] [v:172404].

### 💶 Impostos
- **Numa frase (≤15 palavras):** Os rendimentos altos pagam mais; os baixos e médios pagam menos.
- **Defende:** novo escalão de IRS a 56 % acima de 250 mil € [p:PCP-p036-2, pág. 36]; englobamento obrigatório acima de 80 mil € [p:PCP-p017-5, pág. 17]; baixar IRS aos rendimentos baixos e intermédios em 3 pontos [p:PCP-p036-1, pág. 36]. Propostas próprias: IVA reduzido à eletricidade e ao gás [i:315079] [i:315078].
- **Faz:** 90 votações: 24 F, 27 A, 39 C (`cards.impostos.votes`); aqui é onde mais vota C. Contra as baixas de IRS do Chega, IL, Livre e do Governo: [v:193034] [v:193038] [v:193035] [v:193020]. 12 propostas do Governo: 1 F, 4 A, 7 C. Orçamento: 51 propostas, 0 aprovadas.
- **Diz vs faz:** Nada sólido. Quer baixar IRS aos mais baixos [p:PCP-p036-1, pág. 36] e votou C em "Alivia a tributação dos rendimentos do trabalho" [v:193035], mas o ficheiro não mostra o escalão dessa proposta.
- **Linha vermelha:** contra descidas de IRS que também beneficiam rendimentos altos do Chega e IL [v:193034] [v:193038].
- **Com quem:** padrão: BE 61 %, Livre 60 %, PS 44 %, AD 34 %, IL 30 %, JPP 30 %, PAN 28 %, Chega 25 % (`agreement`). É o único tema em que a AD fica acima do Chega e do PAN.
- **Pergunta que o separa:** A: "Baixar o IRS a todos" / B: "Subir a taxa aos mais ricos". PCP escolhe B (programa [p:PCP-p036-2, pág. 36]) e vota C em [v:193038] (com AD, PS, BE); Chega, IL e JPP escolhem A.

### 👵 Reforma e idosos
- **Numa frase (≤15 palavras):** Reforma aos 65, sem penalizações, e pensões a subir todos os anos.
- **Defende:** idade da reforma aos 65 [p:PCP-p067-8, pág. 67]; fim do fator de sustentabilidade [p:PCP-p067-7, pág. 67]; pensão mínima de dignidade ao nível do salário mínimo em 3 anos [p:PCP-p098-1, pág. 98]. Propostas próprias: [i:315642] [i:315643] [i:356675].
- **Faz:** 56 divididas: 31 F, 13 A, 12 C (`cards.pensoes.votes`). F em aumento intercalar e pensões mínimas: [v:193048] [v:172123] [v:172470] [v:182970]. Orçamento: 53 propostas, 0 aprovadas. Muitas votações são recomendações ao Governo, não leis.
- **Diz vs faz:** Tem iniciativas próprias de rede pública de apoio a idosos [i:315213] e uma Carta dos direitos dos idosos [i:315674], mas votou C sozinho no Estatuto da Pessoa Idosa [v:139920] e na rede de cuidados da AD [v:139037]; e C na Carta dos Direitos da Pessoa Idosa [v:139923]. Texto diferente possível.
- **Linha vermelha:** contra a reforma a tempo parcial [v:193053] [v:193054] e contra [v:172473] (PAN).
- **Com quem:** padrão: Livre 79 %, BE 66 %, JPP 55 %, PAN 52 %, Chega 39 %, PS 29 %, AD 18 %, IL 9 % (`agreement`). Chega vota F nos aumentos de pensões [v:193048] [v:193051], mas o conteúdo (reforma parcial [v:193054]) é diferente.
- **Pergunta que o separa:** A: "Reforma a tempo parcial" / B: "Reforma aos 65, sem penalização". PCP escolhe B [v:172469] e vota C em A [v:193053]; PS, AD, Chega, IL e JPP votam F em A.

### 🎒 Filhos e escola
- **Numa frase (≤15 palavras):** Escola e creche públicas e gratuitas, e abono de família maior.
- **Defende:** rede pública de creches com 100 mil vagas em 3 anos [p:PCP-p014-7, pág. 14]; manuais gratuitos [p:PCP-p080-1, pág. 80]; acabar com exames de 9.º, 11.º e 12.º anos [p:PCP-p014-8, pág. 14]; pré-escolar gratuito desde os 3 anos [p:PCP-p077-2, pág. 77]. Propostas próprias: [i:315411] [i:315741] [i:356906] [i:356683].
- **Faz:** 161 votações: 102 F, 34 A, 25 C (`cards.filhos.votes`). F em abono e monoparentais: [v:172223] [v:172221] [v:172310] [v:182990]. Orçamento: 77 propostas, 4 aprovadas.
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** contra o crédito fiscal por filho e contra estratégias de natalidade do Chega e da AD: [v:172311] [v:172315] [v:172308].
- **Com quem:** padrão: Livre 77 %, BE 77 %, PAN 66 %, JPP 63 %, PS 40 %, IL 34 %, Chega 32 %, AD 14 % (`agreement`). Sozinho com o PS em [v:182991] (indução profissional de docentes).
- **Pergunta que o separa:** A: "Abono de família mais alto" / B: "Crédito fiscal por filho". PCP escolhe A [v:172223] e vota C em B [v:172311]; autoria do Livre.

### 🛡️ Segurança e justiça
- **Numa frase (≤15 palavras):** Polícia civil, com direitos sindicais, e prevenção antes de penas mais duras.
- **Defende:** natureza civil de todas as forças de segurança [p:PCP-p099-7, pág. 99]; direito à greve e direitos sindicais [p:PCP-p099-9, pág. 99]; policiamento de proximidade [p:PCP-p099-1, pág. 99]; libertar a justiça de "bagatelas penais" [p:PCP-p097-6, pág. 97]. Propostas próprias: [i:356634] [i:356637] [i:356398].
- **Faz:** 78 votações: 33 F, 27 A, 18 C (`cards.seguranca.votes`). F em prisões, polícia, crimes de ódio: [v:193143] [v:171804] [v:172141]. 9 propostas do Governo: 1 F, 3 A, 5 C. Orçamento: 46 propostas, 3 aprovadas.
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** contra "presunção de licitude" do Chega [v:171797]; contra penas acessórias da IL [v:171705].
- **Com quem:** padrão: Livre 74 %, BE 68 %, PS 65 %, PAN 53 %, JPP 51 %, IL 36 %, AD 26 %, Chega 26 % (`agreement`). Neste tema o PS é o aliado mais perto depois do Livre e BE.
- **Pergunta que o separa:** A: "Agravar crimes de ódio" / B: "Manter o Código Penal". PCP escolhe A, com PS e Livre; AD, Chega e IL escolhem B em [v:172141]. Separa da direita, não do PS.

### 🌍 Imigração
- **Numa frase (≤15 palavras):** Regularizar quem espera, reforçar a AIMA, e travar redes de tráfico.
- **Defende:** equipas para regularizar processos pendentes [p:PCP-p092-1, pág. 92]; "simplificação e desburocratização" da regularização [p:PCP-p092-2, pág. 92]; reagrupamento familiar [p:PCP-p092-4, pág. 92]; mais meios para a AIMA [p:PCP-p016-3, pág. 16].
- **Faz:** 34 votações: 15 F, 5 A, 14 C (`cards.imigracao.votes`). C nas leis do Governo [v:139244] [v:140043] [v:172083] [v:172084] (5 propostas do Governo: 0 F, 1 A, 4 C). A em [v:139078]. Orçamento: 9 propostas, 0 aprovadas. Só 1 iniciativa própria no tema [i:315748].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** a Lei da Nacionalidade do Governo e do Chega [v:140043] [v:140042]; acesso de não residentes ao SNS [v:193136] [v:193137].
- **Com quem:** padrão: PS 88 %, BE 85 %, Livre 82 %, PAN 71 %, JPP 70 %, IL 35 %, AD 29 %, **Chega 3 %** (`agreement`). É o tema com maior concordância e com o desacordo mais forte com o Chega.
- **Pergunta que o separa:** A: "Acabar com os vistos gold" / B: "Manter os vistos gold". PCP escolhe A, com Livre, BE, PAN, JPP; AD, Chega e IL escolhem B em [v:139083]; o PS não consta. Outra: [v:193147] PCP e BE C, PS F.

### 🗂️ Tudo o resto
- **Numa frase (≤15 palavras):** Serviço público e regiões; contra o lobbying e o consenso em política externa.
- **Defende:** *Estado, poder local e transparência:* regiões administrativas [p:PCP-p086-1][v:172293], novo regime de finanças locais [p:PCP-p051-1], eleição direta dos executivos municipais [p:PCP-p085-4], limitar a acumulação de subvenções dos políticos [v:172466]. *Cultura e media:* 1% do Orçamento para a Cultura, a chegar a 1% do PIB [p:PCP-p016-4], Serviço Público de Cultura [p:PCP-p016-5], RTP pública e bem financiada [p:PCP-p019-7], gestão pública de Serralves [i:315420], modelo e estatutos da Lusa [v:193140]. *Agricultura e fogos:* reforma agrária no Sul [p:PCP-p028-4], limitar o acesso à terra do capital estrangeiro [p:PCP-p028-5], margem máxima de 30% na segunda venda [p:PCP-p031-1], apoio aos viticultores do Douro [v:139150][v:160632], meios aéreos públicos de proteção civil [i:315511], apoio às vítimas dos incêndios (publicada) [i:315508]. *Energia e ambiente:* Plano Energético Nacional [p:PCP-p043-4], controlo público de EDP, Galp e REN [p:PCP-p042-2], não entregar a água aos grupos económicos [p:PCP-p018-6]. *Externo e defesa:* banir IA autónoma em armas [p:PCP-p044-6], recusar o fim da unanimidade no Conselho Europeu [p:PCP-p102-6], alargar o Estatuto do Antigo Combatente [p:PCP-p098-2], reconhecer a Palestina [v:139188], condenar a agressão dos EUA a Cuba [v:171717]. Transportes: ex-SCUT sem portagens [i:315124], Metro do Porto [i:315123], Linha do Tua [i:335962].
- **Faz:** 517 votações: 226 F, 161 A, 130 C [cards.outros.votes]. Sozinho 25 vezes e contra «a sala» 27 [cards.outros]. 34 propostas do Governo: 3 F, 13 A, 18 C. Orçamento: 35 aprovadas em 793 propostas. Por assunto (votações por comissão):
  - *Agricultura, pescas e animais* (51): F 21, A 20, C 10. Animais: A aos regimes do BE, do PAN e do L [v:193214][v:171898][v:193210][v:171901] e C ao registo de maus-tratos do CH [v:193213] e às propostas do PAN sobre equídeos [v:172232][v:172231]; F ao Conselho Nacional de Proteção Animal [v:193211]. Floresta: C às propostas do CH sobre madeira ardida e povoamentos [v:139711][v:139713], à deseucaliptização do PAN [v:139639] e, sozinho, às regras de corte de árvores do PS [v:171187]; F a apoios a vítimas de incêndios [v:171165].
  - *Cultura e media* (31): F 16, A 10, C 5. F à defesa da RTP [v:182918][v:182920] e à Lusa [v:193140]; C à «Mais independência para a Lusa» da IL [v:193138], à auditoria do CH à RTP [v:182916], ao serviço público de media da AD [v:182921] e à transparência da RTP da IL [v:182915].
  - *Estado, transparência e poder local* (11 + 18): F 2, A 0, C 9 e F 8, A 6, C 4. C aos Orçamentos de 2026 e 2027 [v:139999][v:193246] e aos seis regimes de lobbying [v:139164][v:139165][v:139166][v:139167][v:139168][v:139169]; C ao fim da subvenção vitalícia do CH [v:172426]. F à Lei-Quadro das Regiões Administrativas [v:172293][v:172294]; C à nova lei do Tribunal de Contas do Governo [v:171852] e a duas propostas do CH [v:171853][v:171691]; sozinho C à alteração de limites entre Gondomar e Porto [v:172628].
  - *Negócios estrangeiros* (20): F 5, A 2, C 12. C, sozinho, a sete recomendações aprovadas sobre a Venezuela [v:171451][v:171474][v:171452][v:171455][v:171453][v:171454][v:171126]; C à recomendação do L sobre Cuba, só com o CH [v:171718], mas F à sua própria [v:171717]; F ao reconhecimento da Palestina [v:139188]; C a Taiwan [v:140398] e à «estratégia equilibrada» da IL [v:139194].
  - *Ambiente e energia* (15): F 4, A 6, C 5. C às Comunidades de Energia Renovável do L [v:172148], ao contrato de aproveitamento renovável do PS [v:171587], à autonomia energética do PAN [v:139667] e à Lei de Bases do Clima da IL [v:171253]; A às do BE e do L [v:171047][v:171046].
  - *Defesa* (6): F 1, A 3, C 2. C à Reserva Voluntária e à sensibilização dos jovens, ambas do CH [v:171701][v:171918]; F aos transportes grátis a antigos combatentes do BE [v:171895]; A à proposta do CH sobre o mesmo tema [v:171893].
- **Diz vs faz:** coerente em RTP e regiões: o programa defende a RTP e as regiões administrativas [p:PCP-p019-7][p:PCP-p086-1] e vota F em [v:182918][v:182920][v:172293]. O resto é nada sólido: sem votações sobre energia pública nem reforma agrária no ficheiro.
- **Linha vermelha:** regimes de lobbying [v:139164][v:139169]; recomendações sobre a Venezuela [v:171451][v:171126]; Orçamentos do Governo [v:139999][v:193246].
- **Com quem:** padrão: Livre 64 %, BE 63 %, PAN 48 %, JPP 47 %, PS 46 %, IL 30 %, Chega 29 %, AD 21 % [agreement]. Em lobbying vota com o BE contra AD, CH, PS, IL, PAN e JPP [v:139164]; em Venezuela só ele vota contra [v:171451].
- **Pergunta que o separa:** A: "Governo exige liberdades a Cuba" / B: "Governo não se pronuncia". PCP escolhe B; quase todos, incluindo Livre e BE, escolhem A [v:171718] [v:171719].

## Confiança
- **Forte:** posições do programa em casa, saúde, trabalho, reforma (muitas frases, com página) e a distribuição geral de votos (n=1184).
- **Médio:** "diz vs faz": o ficheiro dá só o título e um resumo; não permite ver se o texto de duas propostas semelhantes era diferente. Por isso usei "pode ser diferença de conteúdo".
- **Fraco:** Imigração (34 votações, 5 do Governo, 1 iniciativa própria) e Impostos (pouco programa: 5 frases). "Tudo o resto" (517 votações) tem agora votações por comissão e frases do programa, mas mistura temas (animais, estradas, política externa), Defesa só tem 6 votações e as comissões são etiquetas oficiais, não temas do eleitor: confiança média nas contagens, fraca nas leituras de intenção.
- **Não se vê:** como votam os outros partidos quando não constam de nenhum lado (PS em [v:193142] e [v:139083]); porquê uma abstenção; o peso de cada votação. Muitas votações são recomendações ao Governo, não leis; as contagens misturam as duas.
- 108 votações de propostas próprias são todas F (`onOwnBills`), sem informação; não as uso como sinal.
