# CH · dossiê interno (camada 2, IA sobre factos)

Fonte única: `pack/CH.json`. Legenda de provas: `[v:id]` votação, `[i:id]` iniciativa, `[p:id, pág.]` programa 2025, `[n:…]` número do ficheiro.
Posições: F favor, A abstenção, C contra. "Autores" e "quem votou" vêm de `votes_split` (só votações divididas).

## Em 5 linhas
1. Propõe muito e a muita gente: 483 iniciativas próprias e 1323 propostas de alteração ao Orçamento 2026+2027; 76 foram aprovadas [n:overall.initiatives, overall.budget].
2. Vota sempre a favor do que é seu: 201 de 201 propostas próprias, 119 de 119 votações divididas com autoria própria [n:overall.onOwnBills, cards.*.votes_split].
3. Perante propostas dos outros, a abstenção pesa quase tanto como o voto a favor: 629 F, 342 A, 215 C em 1186 votações [n:overall.votes].
4. Nenhum partido concorda com ele em mais de 48% das votações divididas (JPP 48, PAN 47, IL 44; AD 30, PCP 30) [n:overall.agreement].
5. Distingue-se pela imigração, onde só a AD se aproxima (47%) e os restantes ficam entre 3% e 24% [n:cards.imigracao.agreement]; e por votar contra o Governo em Código do Trabalho e política criminal [v:172205] [v:171115].

## Segredos (o que não se vê à primeira)
1. **Nunca falha um voto a si próprio, e quase nunca vota "contra" em geral.** Votos próprios 201 F/0 A/0 C; `dissentVotes` = 0 [n:overall.onOwnBills, overall.dissentVotes]. Só 215 de 1186 votos são contra (18%) [n:overall.votes]. A arma principal é a abstenção (342).
2. **Quem propõe pesa mais do que o tema.** Nas votações divididas com autoria de outros (contagem por autor): a favor de PAN 56 de 106, de IL 28 de 46, de AD 25 de 32; mas só a favor de BE 28 de 85, de L 37 de 95, de PCP 22 de 68 e com mais abstenções que favores em BE, PCP e PS (A: 32, 24, 25) [n:derivado de cards.*.votes_split]. Efeito oposição presente: parte do "vota como a esquerda" é padrão de voto, não programa.
3. **Contra o Governo onde menos se espera.** Com 68 propostas do Governo vota F 34, A 23, C 11 [n:overall.onGovernmentBills]. Os dois contra mais visíveis: Código do Trabalho (só AD e IL a favor) [v:172205] e política criminal (AD e IL a favor; CH, L, PCP, BE contra) [v:171115]. Em compensação, vota com AD e IL a favor das leis de nacionalidade e estrangeiros [v:140043] [v:139244] [v:139078].
4. **Sozinho contra, num tema que costuma unir todos.** Estatuto do Apátrida: AD, PS, IL, L, PCP, BE, PAN e JPP a favor, CH contra [v:140392]; o mesmo nas três versões de L, BE e PS [v:140393] [v:140394] [v:140395]. Também fica contra seis propostas, de seis partidos diferentes, para aumentar o subsídio de funeral de crianças (todos os outros a favor) [v:171357] [v:171359] [v:171360] [v:171362] [v:171363] [v:171364].
5. **Sozinho a favor, em propostas próprias que ninguém acompanha.** 119 votações em que está sozinho num lado [n:overall.alone]; exemplos: presunção de licitude do uso de arma por polícias (todos os outros contra) [v:171797]; protecção da mulher grávida e do nascituro [v:139198]; Plataforma de Registo de Arrendatários Municipais (PRAM) [v:139156]; alteração do Código do Trabalho na parentalidade [v:172214]. Quase todas são rejeitadas.
6. **Com a IL contra a AD em impostos.** Em dez votações de IL sobre impostos, CH vota a favor e a AD contra: quociente familiar [v:172111], IVA reduzido na construção de habitação [v:172477], IRS jovem [v:172407], arrendamento [v:139158], contas poupança [v:172472], entre outras [v:193161] [v:193038] [v:182979] [v:172239] [v:170695]. Em cinco outras propostas da IL com a AD contra, abstém-se [v:193037] [v:172110] [v:171884] [v:139607] [v:139087].
7. **Orçamento: muita proposta, pouca aprovação.** 76 aprovadas em 1323 (≈6%) [n:overall.budget]. Em Impostos, 3 em 131; em Trabalho, 1 em 50; em Reforma, 1 em 29; em Saúde, 8 em 106 [n:cards.impostos.budget, cards.salario.budget, cards.pensoes.budget, cards.saude.budget]. Parte das aprovadas está no tema "Tudo o resto" (51 em 784) [n:cards.outros.budget].
8. **Perto da esquerda nos votos, longe nos temas dela.** Em Reforma e idosos o acordo mais alto é com PAN 71% e JPP 70% [n:cards.pensoes.agreement], mas apenas 1 voto contra em 56 [n:cards.pensoes.votes]: é sobretudo a abstenção e o apoio a propostas de oposição, não o mesmo programa. No Trabalho e custo de vida vota contra todo o controlo de preços (combustíveis, cabaz, gás) [v:182911] [v:182913] [v:172403] [v:172404] [v:150533].

## Por tema

### 🏠 Casa
- **Numa frase (≤15 palavras):** Menos impostos na casa própria, rendas livres, mais despejos rápidos.
- **Defende:** isenção de IMI e IMT na habitação própria até 350 000 € [p:CH-p139-3, pág. 139]; fim do controlo de preços do arrendamento [p:CH-p171-5, pág. 171]; despejo célere por incumprimento [p:CH-p169-4, pág. 169]. Propostas próprias: crime de ocupação ilegal [i:315066], isenção de IMI [i:315919], IVA reduzido na construção [i:315524].
- **Faz:** 80 votações divididas: 29 F, 22 A, 29 C [n:cards.casa.votes]. Contra todos os tetos e limites de renda da esquerda [v:182963] [v:182964] [v:171060] [v:171063] [v:171056]. A favor do que baixa custos do crédito: fim da comissão de reembolso antecipado (aprovada) [v:182977], liberdade de escolha de seguros [v:182983], proteção de mutuários [v:182978]. Abstém-se sozinho na autorização ao Governo para mexer no arrendamento urbano [v:182960].
- **Diz vs faz:** O programa propõe "Programa Recomeçar" para famílias em despejo ou sem abrigo [p:CH-p169-7, pág. 169], e propõe o mesmo em recomendação própria [i:315276]; mas vota contra a regulamentação do Fundo de Emergência para a Habitação, aprovada [v:139155] [v:139159] [v:139161]. São recomendações ao Governo, e os textos dos outros partidos diferem do seu: leitura prudente.
- **Linha vermelha:** limites e congelamento de rendas [v:182964] [v:171060]; regulação do alojamento local em zonas de pressão [v:171556].
- **Com quem:** acordo 51% com IL, 38% com AD, 13% com L [n:cards.casa.agreement]. Padrão de voto: acompanha IL em IMT [v:172022]. Conteúdo: partilha com IL a leitura de mais mercado no arrendamento (programa [p:CH-p171-5, pág. 171] e IL a revogar o congelamento de rendas [v:182962] onde CH não vota a favor, mas fica na abstenção).
- **Pergunta que separa:** A: «Limitar rendas por lei» / B: «Libertar rendas, baixar IMT e IMI». CH escolhe B: contra [v:182963] [v:182964], a favor de IMT [v:172022]; vizinhos PAN e JPP (acordo 26%) escolhem A [v:182968].

### 🩺 Saúde
- **Numa frase (≤15 palavras):** Mais público e privado a trabalhar juntos; estrangeiros não residentes pagam.
- **Defende:** reformar a Lei de Bases com novos modelos de gestão e PPP [p:CH-p188-7, pág. 188]; sistema que integra público, privado e social [p:CH-p188-6, pág. 188]; cobrança efetiva a estrangeiros não residentes [p:CH-p192-7, pág. 192]; Cheque de Saúde Mental [p:CH-p192-9, pág. 192]. Próprias: acesso ao SNS por não residentes [i:356820], Centros de Nascimento [i:315263].
- **Faz:** 131 votações: 87 F, 32 A, 12 C [n:cards.saude.votes]. A favor de gestão profissional das unidades EPE (com IL e PS) [v:171035]; contra eliminar privatização dos cuidados primários [v:171036] e contra a gestão democrática do SNS [v:171044]; contra o fim das taxas moderadoras [v:193142]. A favor do acesso de não residentes regulado (só AD e CH) [v:193137] [v:193136].
- **Diz vs faz:** Nada sólido. Programa e votos vão no mesmo sentido (PPP e gestão por objetivos [p:CH-p187-1, pág. 187] com [v:171035] e [v:171036]).
- **Linha vermelha:** impedir parcerias privadas nos cuidados primários [v:171036]; eleição de administradores do SNS [v:160624].
- **Com quem:** acordo mais alto com PAN 63%, JPP 62%, BE 53%; AD só 25% [n:cards.saude.agreement]. Parte deste acordo vem de recomendações que quase todos aprovam; em conteúdo está perto de IL e AD (PPP, gestão) e longe da esquerda [v:171036] [v:171044].
- **Pergunta que separa:** A: «SNS só público, sem privados» / B: «Público e privado em parceria». CH escolhe B [v:171036] [v:171044] [v:171035]; PAN e JPP (vizinhos no acordo) escolhem A [v:171036] [v:171044].

### 💶 Trabalho e custo de vida
- **Numa frase (≤15 palavras):** Salário mínimo a 1000 €, sem tabelar preços nem mexer no Código.
- **Defende:** salário mínimo 1000 € até 2026 e 1150 € até 2029 [p:CH-p202-1, pág. 202]; IRS zero no 15.º salário [p:CH-p138-3, pág. 138]; tarifa social alargada a quem ganha o salário mínimo [p:CH-p241-8, pág. 241]. Próprias: aumento faseado da retribuição mínima [i:377429], isenção temporária de IVA em bens alimentares [i:377425].
- **Faz:** 129 votações: 70 F, 43 A, 16 C [n:cards.salario.votes]. Contra controlo de preços de combustíveis, cabaz, gás [v:182911] [v:172404] [v:150533]; contra Código do Trabalho do Governo [v:172205] e contra a flexissegurança da IL [v:172213] e a convergência no setor público [v:140179]. Só 1 em 50 propostas ao Orçamento aprovada [n:cards.salario.budget].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** tabelar preços [v:182913] [v:172403].
- **Com quem:** acordo PAN 57%, JPP 56%, BE 49%; IL 22%, AD 16% [n:cards.salario.agreement]. No Código do Trabalho vota como a esquerda e contra AD e IL [v:172205] [v:172213]: padrão de voto; em conteúdo, o programa não propõe revogar a lei laboral.
- **Pergunta que separa:** A: «Tabelar preços dos essenciais» / B: «Subir salário mínimo, sem tabelar». CH escolhe B [v:182913] [v:172404] [p:CH-p202-1, pág. 202]; PAN, BE e PCP escolhem A [v:172404].

### 🧾 Impostos
- **Numa frase (≤15 palavras):** Baixar IRS e IMI, mais deduções para as famílias.
- **Defende:** duas taxas de IRS, 15% até 39 999 € e 30% acima [p:CH-p138-1, pág. 138]; fim do adicional ao IMI [p:CH-p139-3, pág. 139]; baixar IRS aos escalões intermédios [p:CH-p198-1, pág. 198]. Próprias: eliminar o adicional do IUC [i:356080], fim do adicional ao IMI [i:356127], dependentes no quociente familiar [i:356883].
- **Faz:** 90 votações: 57 F, 25 A, 8 C [n:cards.impostos.votes]. Dos 12 diplomas fiscais do Governo vota F 9 e A 3, nenhum C [n:cards.impostos.onGovernmentBills]. Segue as propostas de IL contra a AD [v:172111] [v:172477] [v:139158]. Vota contra deduções de L e PAN [v:139090] [v:139091] [v:139094].
- **Diz vs faz:** O programa quer "aumentar as deduções em IRS com rendas e juros do crédito à habitação" [p:CH-p138-4, pág. 138], mas vota contra a dedução do crédito à habitação de PAN [v:139094] e a dedução de encargos com imóveis de BE [v:139088]. Abstém-se na proposta de IL "Reduzir o IRS" [v:139087] e na de IRC [v:139607], embora tenha proposta própria de baixar IRC [i:315560].
- **Linha vermelha:** deduções gerais de L e a dedução de encargos com imóveis de BE [v:139088].
- **Com quem:** acordo JPP 60%, IL 53%, PAN 49%; AD 20% [n:cards.impostos.agreement]. Nos impostos em conteúdo aproxima-se de IL (menos IRS, IMI e IVA); padrão de voto contra a AD é da oposição.
- **Pergunta que separa:** A: «Quociente familiar com dependentes» / B: «Não mexer no IRS familiar». CH escolhe A [v:172111]; AD, PS, L, PCP e BE escolhem B [v:172111].

### 👴 Reforma e idosos
- **Numa frase (≤15 palavras):** Pensão mínima ao nível do salário mínimo e reforma mais cedo para profissões duras.
- **Defende:** pensão mínima igual ao IAS e depois ao salário mínimo [p:CH-p210-1, pág. 210]; "desgaste rápido" para polícias e bombeiros [p:CH-p070-4, pág. 70] [p:CH-p072-9, pág. 72]; acabar com acumulação de pensões vitalícias de políticos [p:CH-p276-4, pág. 276]. Próprias: reforma aos 65 anos ou 40 de descontos [i:356963], IRS zero sobre o suplemento de pensão [i:377139].
- **Faz:** 56 votações: 41 F, 14 A, 1 C [n:cards.pensoes.votes]. A favor do Estatuto da Pessoa Idosa [v:139920] e da reforma parcial da AD [v:193053]; contra só a Carta dos Direitos da Cidadania Sénior de L [v:139936]. Sozinho a favor da sua reforma parcial voluntária [v:193054].
- **Diz vs faz:** Nada sólido. Muitas propostas próprias sobre pensões estão rejeitadas na generalidade, p. ex. [i:356963] e [i:356879].
- **Linha vermelha:** nenhuma clara (1 contra em 56 [n:cards.pensoes.votes]).
- **Com quem:** acordo PAN 71%, JPP 70%, BE 54%; AD 9%, IL 14% [n:cards.pensoes.agreement]. É o tema onde o efeito oposição mais pesa: a favor/abstenção em quase tudo [n:cards.pensoes.votes], e as propostas próprias listadas são sobretudo Projetos de Resolução e quase todas rejeitadas [n:cards.pensoes.ownProposals].
- **Pergunta que separa:** A: «Subir já as pensões baixas e médias» / B: «Manter a atualização normal». CH escolhe A [v:172125]; AD e IL escolhem B [v:172125].

### 🎒 Filhos e escola
- **Numa frase (≤15 palavras):** Pais decidem; cidadania opcional, exames nacionais, ajuda fiscal às famílias.
- **Defende:** Cidadania e Desenvolvimento opcional [p:CH-p036-1, pág. 36]; exames nacionais no fim de cada ciclo [p:CH-p037-3, pág. 37]; extracurriculares só com autorização dos pais [p:CH-p012-2, pág. 12]; manuais gratuitos para todos [p:CH-p034-5, pág. 34]. Própria: diferimento de propinas no ensino superior [v:140439].
- **Faz:** 161 votações: 80 F, 50 A, 31 C [n:cards.filhos.votes]. A favor de proibir bloqueadores da puberdade a menores (só AD e CH) [v:171123]; a favor da revisão do regime jurídico do ensino superior, do Governo (com AD, PS e IL) [v:140101]; contra propinas gratuitas do ensino superior [v:140436] [v:140437] [v:140440], contra subsídio de funeral para crianças [v:171357] [v:171363], contra gestão democrática das escolas [v:172475] [v:172476], contra abono de família reforçado [v:172226].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** propinas zero [v:140436] [v:140437]; detenção de menores proibida e garantias em fronteira [v:172104] [v:172105].
- **Com quem:** acordo IL 49%, PAN 46%, JPP 46%; AD 29% [n:cards.filhos.agreement]. Em conteúdo, perto de AD em escola (bloqueadores [v:171123]) e de IL em escolha das famílias; contra a esquerda na gestão das escolas [v:172475].
- **Pergunta que separa:** A: «Proibir bloqueadores da puberdade a menores» / B: «Deixar a decisão a família e médicos». CH escolhe A [v:171123]; PS, IL, L, PCP, BE, PAN e JPP escolhem B [v:171123].

### 🛡️ Segurança e justiça
- **Numa frase (≤15 palavras):** Mais polícia e penas mais duras; nacionalidade dos criminosos nos relatórios.
- **Defende:** equiparar o suplemento de risco entre forças [p:CH-p070-3, pág. 70]; relatórios de criminalidade com nacionalidade e naturalidade [p:CH-p058-1, pág. 58]; CCTV nas zonas de diversão noturna [p:CH-p070-12, pág. 70]; criminalizar o ódio contra polícias e juízes [p:CH-p070-9, pág. 70]. Próprias: proibir ocultação do rosto em público (publicada) [i:315166], aumento da pena de incêndio florestal [i:315512], armas de fogo pelas forças de segurança [i:315443].
- **Faz:** 78 votações: 45 F, 24 A, 9 C [n:cards.seguranca.votes]. Dos 9 diplomas do Governo: F 2, A 6, C 1 [n:cards.seguranca.onGovernmentBills]; o único contra é a política criminal [v:171115]. Contra reforço de crimes de ódio [v:172141] [v:172140] e contra amnistia [v:139028]. A favor da proteção do direito de propriedade [v:139147] e de alterações ao Código Penal da IL [v:139146].
- **Diz vs faz:** Nada sólido. O voto contra a política criminal do Governo [v:171115] não tem motivo no ficheiro.
- **Linha vermelha:** crimes de ódio reforçados [v:172141]; amnistia [v:139028].
- **Com quem:** acordo JPP 48%, PAN 45%, BE 39%; AD 29% [n:cards.seguranca.agreement]. Em conteúdo (forças de segurança, penas) está mais perto de AD e IL [v:139146] [v:139147]; as semelhanças de voto com a esquerda vêm de abstenções.
- **Pergunta que separa:** A: «Polícia com presunção de licitude no uso de arma» / B: «Regras atuais». CH escolhe A [v:171797]; todos os outros, incluindo AD, escolhem B [v:171797].

### 🌍 Imigração
- **Numa frase (≤15 palavras):** Quotas, contrato de trabalho antes de entrar, fronteiras controladas.
- **Defende:** quotas anuais por qualificações e necessidades [p:CH-p060-10, pág. 60]; revogar o acordo de mobilidade CPLP [p:CH-p060-11, pág. 60]; referendo a limites de residência e quotas [p:CH-p061-12, pág. 61]; retirar nacionalidade a binacionais com crimes violentos [p:CH-p061-6, pág. 61]. Próprias: restringir nacionalidade [i:315073], Unidade Nacional de Polícia de Estrangeiros (publicada) [i:315208].
- **Faz:** 34 votações: 14 F, 6 A, 14 C [n:cards.imigracao.votes]. Contra todas as propostas de L (6 de 6) e quase todas de BE [n:derivado de cards.imigracao.votes_split]: proibir detenção de menores [v:172104], acesso de imigrantes à saúde [v:193145], integração (PAN) [v:139084]. A favor com AD e IL das leis do Governo [v:140043] [v:139244] [v:139078].
- **Diz vs faz:** Nada sólido. A favor do referendo próprio [v:193045] (F só CH e L); sem divergência com o programa [p:CH-p061-12, pág. 61].
- **Linha vermelha:** estatuto do apátrida [v:140392]; limites às detenções de menores [v:172104].
- **Com quem:** acordo AD 47%, IL 24%, restantes 3–6% [n:cards.imigracao.agreement]. Padrão e conteúdo coincidem com AD e IL nas leis do Governo [v:140043]; separam-se no Estatuto do Apátrida, onde AD vota a favor [v:140392].
- **Pergunta que separa:** A: «Criar estatuto legal do apátrida» / B: «Não criar estatuto». CH escolhe B [v:140392]; AD e todos os vizinhos escolhem A [v:140392] [v:140393].

### 📋 Tudo o resto
- **Numa frase (≤15 palavras):** Muita proposta própria em campo, animais, Estado e defesa; contra regionalização, Lusa e reconhecimento da Palestina.
- **Defende:** pelas votações divididas, por comissão (a favor, abstenções, contra): Agricultura e Pescas 51 (33, 12, 6); Estado, poder local e transparência 29 (19, 2, 8; Transparência 11 + Reforma do Estado e Poder Local 18); Cultura e media 31 (21, 2, 8); Negócios Estrangeiros 20 (12, 2, 6); Defesa Nacional 6 (5, 1, 0). Programa: rever a Política Agrícola Comum [p:CH-p123-1, pág. 123]; cortar 50% as taxas de caça e pesca desportiva [p:CH-p179-10, pág. 179]; plano de aproveitamento de águas pluviais [p:CH-p230-8, pág. 230]; transparência online dos concursos públicos [p:CH-p129-10, pág. 129]; 2% do PIB em defesa até ao fim de 2026 [p:CH-p112-2, pág. 112]; mais efetivos nas Forças Armadas [p:CH-p112-4, pág. 112]; dignificar os antigos combatentes [p:CH-p112-1, pág. 112]; balcões nos países da diáspora [p:CH-p103-5, pág. 103]; apoiar jovens jornalistas locais [p:CH-p251-5, pág. 251]. Próprias: lã [i:315393], luta fitossanitária [i:315336], furtos de colheitas [i:315389], IVA da ração de animais [i:315069], Reserva Voluntária e transportes de antigos combatentes [i:315441], postos de atendimento à emigração [i:315380], visto prévio do Tribunal de Contas [i:315157].
- **Faz:** 519 votações: 262 a favor, 154 abstenções, 103 contra; 25 vezes sozinho (a mais alta contagem entre temas) [n:cards.outros.alone]. Governo: 16 a favor, 9 abstenções, 9 contra em 34, incluindo contra o Orçamento para 2027 [v:193246] e 2026 [v:139999] (só a AD a favor). Orçamento: 51 aprovadas em 784 propostas [n:cards.outros.budget]. Por assunto:
  - *Agricultura, animais, floresta:* a favor da proteção de animais de companhia do PAN ([v:193274], [v:193277]) e da sua campanha contra acorrentamento [v:171899]; propostas próprias de floresta e incêndios rejeitadas só com PAN e JPP ([v:139711], [v:139713], [v:139645]); a favor do Douro ([v:139151], [v:139154], [v:139153]) e contra o texto do PAN [v:139152]; contra o programa de deseucaliptização [v:139639] e contra os regimes de animais do BE ([v:193214], [v:171898]).
  - *Estado, poder local, transparência:* a favor de todas as seis propostas de lobbying (ex.: [v:139167], [v:139169], [v:139165]); a favor de acabar ou taxar as subvenções vitalícias ([v:172426], [v:172466], [v:172468]); contra a regionalização ([v:172293], [v:172294], [v:171490]); a favor de medidas para municípios afetados por tempestades ([v:171690], [v:171692], [v:171693]); contra a nova lei do Tribunal de Contas do Governo [v:171852] e a favor do visto prévio [v:140192].
  - *Cultura e media:* contra os quatro modelos da Lusa ([v:193132], [v:193138], [v:193140], [v:193141]); a favor da auditoria à RTP [v:182916], da modernização do serviço público [v:182921] e da transparência da RTP da IL [v:182915]; contra a defesa do serviço público do PS [v:182918]; a favor de quase todas as recomendações de património ([v:171915], [v:171397], [v:171485]); a favor da maternidade das atletas, própria [v:193153], e da subvenção [v:193152].
  - *Defesa:* a favor da Reserva Voluntária das Forças Armadas, própria [v:171701] (AD, PCP, BE contra; aprovada), do reforço do Dia da Defesa [v:171918] e da gratuitidade de transportes para antigos combatentes [v:171893]; abstém-se na versão do BE [v:171895].
  - *Negócios Estrangeiros:* a favor dos textos sobre a Venezuela ([v:171451], [v:171452], [v:171126], [v:171127]); contra condenar o bloqueio a Cuba ([v:171718], com PCP) e contra o texto do PCP [v:171717]; contra reconhecer a Palestina ([v:139188], [v:139189], [v:139190]) e a favor, própria, de não reconhecer "por ora" [v:139191]; a favor da representação em Taiwan [v:140398].
  - *Ambiente:* contra cumprir a Lei de Bases do Clima [v:160619] e a favor de a rever, só com a IL [v:171253]; contra o alargamento das comunidades de energia [v:172148] e abstém-se noutro [v:171047].
- **Diz vs faz:** Nada sólido. Notas: (a) em Defesa, a mesma ideia de transportes gratuitos para antigos combatentes tem F no texto próprio [v:171893] e A no do BE [v:171895]; (b) no mecenato, F no estatuto próprio [v:170976] (só o CH a favor) e C no do PS [v:170975] (aprovado): vota pelo texto, os dados não dizem o motivo.
- **Linha vermelha:** reconhecimento da Palestina ([v:139188], [v:139189], [v:139190], [v:139196]: sempre contra) e modelos da Lusa (4 em 4 contra).
- **Com quem:** voto: IL 48%, JPP 46%, PAN 44% [n:cards.outros.agreement]. Conteúdo: com a AD, contra a regionalização ([v:172293], [v:172294]) e na Palestina [v:139191]; com a IL, Taiwan [v:140398] e a Lei de Bases do Clima [v:171253]; com o PAN, animais [v:193274], [v:193277]. Contra a AD em animais, catástrofes e municípios ([v:193274], [v:171690], [v:170867]) e contra o Orçamento, com IL, L, PCP e BE [v:193246].
- **Pergunta que separa:** A: «Proibir manter animais acorrentados de forma permanente» / B: «Não regular agora». CH escolhe A, a AD escolhe B [v:193274] (a favor CH, PS, L, BE, PAN, JPP; contra AD); [v:193277] (contra AD, IL).

## Confiança
- **Tudo o resto** (519 votações, 44% do total) tem agora votações por comissão e 52 frases de programa, mas 165 votações estão «sem comissão» e ficam fora dos assuntos; as comissões não somam o total e os assuntos escolhidos são os de mais votações. Confiança média: afirmações sobre posições de voto citadas, não sobre motivos.
- **Casa, Saúde, Trabalho, Impostos, Filhos** têm entre 80 e 161 votações, mas o `ownProposals` está cortado em 40 por tema: o número real de propostas próprias é maior [n:cards.*.ownProposals].
- **Etiquetas** por palavras no título: `315068` (IVA em atos veterinários) aparece em Saúde e Impostos; bombeiros e polícias aparecem em Trabalho, Reforma e Segurança. Ignorados quando fora do tema.
- **Muitos votos são recomendações** (Projeto de Resolução), não leis: sobretudo Saúde, Casa e Reforma, onde a aprovação de recomendações por quase todos puxa o acordo para cima.
- **Efeito oposição** domina o acordo com PAN, JPP, BE em Saúde, Trabalho e Reforma: é padrão de voto, não prova de o mesmo programa.
- **Diz vs faz:** só afirmei contradições com duas provas citadas; "Nada sólido" onde havia dúvida.
- **Palestina e Estatuto de Apátrida:** a ordem das posições vem de `F`/`C` do ficheiro; os motivos do voto não existem nos dados.
