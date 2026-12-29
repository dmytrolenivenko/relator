# JPP · dossiê interno (camada 2, IA sobre factos)

> Fonte: só `pack/JPP.json`. **O JPP não tem programa eleitoral nacional 2025**: os campos de programa estão vazios (`programme.n = 0`) e não há nenhuma frase `[p:…]` neste dossiê. As posições vêm das **propostas próprias** (101 iniciativas, campo `overall.initiatives`) e dos **votos**. O ficheiro tem `government = false` (o JPP não é Governo).
> Os números "(cálculo)" são contagens minhas sobre as `votes_split` do ficheiro (665 votações divididas únicas, os temas repetem algumas). O tema **Tudo o resto** não traz `votes_split`, mas traz as votações por comissão (`votes_byCommittee`).

## Em 5 linhas
1. Sem programa nacional: o que propõe vê-se nas 101 iniciativas próprias (9 publicadas, 11 aprovadas na generalidade, 35 rejeitadas, 41 em curso) [overall.initiatives] e nas 237 propostas ao Orçamento (13 aprovadas) [overall.budget].
2. Vota a favor em 1014 de 1177 votações (86%), abstém-se em 121 e vota contra em 42 [overall.votes]; nas suas 46 propostas votou sempre a favor [overall.onOwnBills].
3. Vota mais como PAN (86%), BE (77) e L (72); como o AD só 15% [overall.agreement]. Isto é em grande parte "efeito oposição": vota a favor de quase tudo o que a oposição apresenta.
4. Foco recorrente nas propostas próprias: custo de vida (IVA/ISP de cabaz e combustíveis), famílias e docentes, bombeiros, saúde oncológica e Regiões Autónomas.
5. O que o distingue: aprova cortes de impostos de qualquer autor (CH, IL, Governo ou L) e, ao mesmo tempo, abstém-se ou vota contra propostas de CH/IL/Governo sobre estrangeiros, armas e trabalho.

## Segredos (o que não se vê à primeira)
1. **"Sim" quase universal; a concordância alta não prova ideologia.** Das 665 votações divididas únicas, votou a favor em 566, abstém-se em 72, contra em 21, ausente em 6 (cálculo). Em 422 das 566 votou a favor com o AD contra, e só 60 vezes a favor junto com o AD (cálculo). Só 194 das 566 propostas em que disse "sim" foram aprovadas (cálculo). Ver [overall.votes], [overall.agreement].
2. **A abstenção é a sua arma contra a direita, não o voto contra.** Das 72 abstenções, 24 são propostas do CH, 14 do IL, 10 do Governo, 8 do PCP, 6 do BE (cálculo). Exemplos: CH armas de fogo [v:171797], [v:170794]; IL IRS [v:139087]; Governo nacionalidade [v:140043]. Abstenção não é apoio nem oposição.
3. **Corta impostos seja quem for o autor, mas não é totalmente consistente.** A favor do IRC/Derrama (só IL+JPP) [v:139607]; do CH [v:139608], [v:193033], [v:193034]; do L [v:193036], [v:139091]; de IRS do Governo [v:139604], [v:139082]. Mas abstém-se em duas propostas do IL de baixar IRS/rendas [v:139087], [v:139158] e vota contra o IL em IUC de veículos imobilizados [v:170695].
4. **Mesmo tema, três posições (quociente familiar).** Propõe o "verdadeiro quociente familiar" [i:356931] (Projeto de Resolução, rejeitada na generalidade) e vota a favor da sua versão [v:172313], mas abstém-se nas versões do IL [v:172111] e do CH [v:172112] sobre dependentes no quociente familiar. A sua é recomendação ao Governo; não é possível dizer pelos dados se as outras são lei.
5. **Imigração: contra só quando o texto restringe estrangeiros.** 5 votos contra em 33 votações do tema (18 a favor, 10 abstenções) [imigracao.votes]: [v:139244], [v:172084], [v:193135], [v:193137], [v:171030]. Mas nas leis da nacionalidade do Governo e do CH abstém-se, enquanto PS, L, PCP, BE e PAN votam contra [v:140043], [v:140042].
6. **Governo: sem bloco fixo.** Das 67 propostas do Governo votou a favor em 40, abstenção em 21, contra em 6 [overall.onGovernmentBills]. Vota a favor em fiscalidade do Governo [v:193019], [v:193020], mas contra o pacote do Código do Trabalho [v:172205] e contra duas leis de estrangeiros [v:139244], [v:172084].
7. **Forte pendor regional.** 26 dos 139 títulos de propostas ao Orçamento listados no ficheiro mencionam Madeira, Açores, Porto Santo, insularidade ou Regiões Autónomas (cálculo sobre `budget.abouts`); 14 das 101 iniciativas próprias também (cálculo). Exemplos: ferry Madeira–Continente [i:356057], subsídio de insularidade [i:356562], reforma antecipada nas regiões [i:356971].
8. **Orçamento: propõe muito, passa pouco.** 237 propostas, 13 aprovadas (5%) [overall.budget]; por tema: saúde 4 de 14, segurança 1 de 10, impostos 1 de 41, casa 0 de 17, filhos 0 de 24, salário 0 de 25 [cards.*.budget].
9. **Vota sozinho com o CH mais do que com a esquerda nos "casos raros".** Nas 43 votações em que só 1–2 outros partidos votaram a favor com o JPP, 23 são propostas do CH (cálculo), por exemplo [v:139160], [v:171627], [v:171855], [v:171798]. Concordância global com o CH é só 48% [overall.agreement], e vota contra ou abstém-se em 30 propostas do CH (cálculo).

## Por tema

### 🏠 Casa
- **Numa frase (≤15 palavras):** Quer proteger arrendatários e devedores, baixar impostos da construção e usar imóveis públicos.
- **Defende:** (a) mobilizar o património público devoluto para habitação [i:356779]; (b) proteger arrendatários em dificuldade temporária [i:357081], [i:377250]; (c) IMI Familiar reforçado [i:356934] e liberdade de escolher seguros do crédito [i:377251]. Programa: sem dados.
- **Faz:** 63 a favor, 12 abstenções, 5 contra em 80 votações [casa.votes]. A favor de travar rendas e juros (L, BE, PCP) [v:182964], [v:171060], [v:182982]; a favor da isenção de comissão de reembolso antecipado [v:182977]; a favor de baixar o IVA da construção (CH) [v:140415]. Contra o fim do congelamento de rendas [v:171057], [v:182962]. Abstém-se no IVA 6% do IL [v:140419] e na punição de ocupação ilegal [v:139147], [v:139145].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** Revogar o congelamento de rendas (contra em [v:171057], [v:182962], [v:171058] redução da taxa sobre rendas do CH) e autorizar o Governo a mexer no arrendamento urbano [v:182960].
- **Com quem:** Padrão de voto: PAN 84%, BE 70%, L 69%, PCP 54%; AD 6% [casa.agreement]. Em conteúdo, aproxima-se da esquerda em proteção de inquilinos [v:182963], [v:182965] e do IL/CH em IVA/oferta e cedência de imóveis do Estado [v:140415], [v:139157]. Opositor: AD [v:182960].
- **Pergunta que o separa:** A "Baixar o IVA da construção" / B "Manter IVA e regular mais". JPP escolhe A [v:140415] (F: CH, IL, JPP; C: AD, PS, L, PCP, BE).

### 🩺 Saúde
- **Numa frase (≤15 palavras):** Mais SNS, rastreios e doentes crónicos protegidos; sem cobrar mais aos utentes.
- **Defende:** (a) reforço do rastreio oncológico [i:356435] e proteção social na doença oncológica [i:356423] (retirada); (b) fibromialgia [i:356780] e acompanhamento simultâneo de filhos com cancro [i:377291]; (c) climatização das unidades de saúde [i:357027]. Programa: sem dados.
- **Faz:** 115 a favor, 12 abstenções, 3 contra em 130 votações [saude.votes]. A favor de fim das taxas moderadoras [v:193142], de eliminar a privatização de cuidados [v:171036], de carreira de médico dentista [v:171472], [v:171477], de internato médico na carreira [v:140429], [v:140431]. Contra restringir o SNS a estrangeiros [v:193135], [v:193137] e contra o AD em humanização do parto [v:139199]. Abstém-se em gestão dos conselhos de administração do SNS [v:160624], [v:160625], [v:160627].
- **Diz vs faz:** Nada sólido. (Cuidado: muitas propostas próprias de saúde são recomendações ao Governo.)
- **Linha vermelha:** Limitar o acesso de estrangeiros ao SNS [v:193135], [v:193137].
- **Com quem:** Padrão: PAN 89%, BE 85%, L 75%, PCP 68%, CH 62%, PS 56%; AD 13% [saude.agreement]. Em conteúdo, converge com BE/L/PCP em carreiras e SNS público [v:171478], [v:171036] e com o CH em recomendações sobre enfermeiros/parto [v:182903], [v:139661]. AD vota contra quase sempre.
- **Pergunta que o separa:** A "Proibir privatização de cuidados no SNS" / B "Permitir gestão privada". JPP escolhe A [v:171036] (F: L, PCP, BE, JPP; C: AD, CH, PS, IL).

### 💶 Trabalho e custo de vida
- **Numa frase (≤15 palavras):** Baixar IVA e combustíveis, subir salários, e apoiar bombeiros e profissões de risco.
- **Defende:** (a) IVA zero do cabaz [i:377424] e menos IVA em alimentos [i:377274]; (b) ISP e combustíveis mais baixos [i:377166], [i:377397]; (c) carreira e equiparação dos bombeiros sapadores [i:315489] (aprovada na generalidade) e subsídio de insularidade [i:356562]. Programa: sem dados.
- **Faz:** 119 a favor, 4 abstenções, 3 contra em 126 votações [salario.votes]. A favor de aumentos do salário mínimo [v:140186], [v:140187], [v:140191], de IVA zero e baixas de IVA [v:182893], [v:171374], [v:171378], de subsídio de refeição no privado [v:139753], [v:139754] e de bombeiros [v:140020], [v:140024]. Abstém-se em controlo de preços do cabaz [v:172403], [v:172404]. Contra o Código do Trabalho do Governo [v:172205] e a flexissegurança do IL [v:172213], [v:140179].
- **Diz vs faz:** Nada sólido. (O "sim" ao controlo de preços de bens aparece noutras votações [v:182913], [v:171379], por isso a abstenção em [v:172403] não prova contradição.)
- **Linha vermelha:** Alterações ao Código do Trabalho do Governo ou do IL [v:172205], [v:172213].
- **Com quem:** Padrão: PAN 94%, BE 89%, L 81%, PCP 62%, CH 56%; AD 3% [salario.agreement]. Em conteúdo: IVA/combustíveis com CH e BE [v:182882], [v:171378]; salários e horários com L/BE/PCP [v:140141], [v:140187]. Opositores: AD e IL.
- **Pergunta que o separa:** A "Mexer no Código do Trabalho" / B "Rejeitar o pacote laboral". JPP escolhe B [v:172205] (F: AD, IL; C: CH, PS, L, PCP, BE, PAN, JPP). Separa de AD/IL, **não** dos vizinhos de esquerda.

### 🧾 Impostos
- **Numa frase (≤15 palavras):** Quer pagar menos IVA, IRC e IRS, sobretudo famílias e combustíveis.
- **Defende:** (a) quociente familiar e IRS por dependentes [i:356931], [i:356868]; (b) IMI Familiar [i:356934]; (c) baixar ISP e IVA de combustíveis e cabaz [i:377166], [i:377397], [i:377424]. Programa: sem dados.
- **Faz:** 74 a favor, 14 abstenções, 1 contra em 89 votações [impostos.votes]. A favor de cortes de IRC [v:139607], IRS [v:193038], [v:139604], do Adicional ao ISP [v:193033] e de IVA em combustíveis [v:182882], [v:171375]. Também a favor de deduções do L e PAN [v:193036], [v:182984]. Abstém-se em 14, incluindo IL [v:139087], [v:172472] e CH [v:172464], [v:172112].
- **Diz vs faz:** Quociente familiar: propõe-no [i:356931] e vota a sua versão [v:172313], mas abstém-se nas versões do IL [v:172111] e CH [v:172112].
- **Linha vermelha:** Quase nenhuma (1 contra em 89): isenção de IUC em veículos imobilizados do IL [v:170695].
- **Com quem:** Padrão: PAN 75%, CH 60%, BE 58%, L 50%, IL 47%; AD 11% [impostos.agreement]. Em conteúdo, converge com CH/IL em IRC/IRS/IVA [v:139608], [v:139607] e com L/BE em deduções [v:193036], [v:139091]. Oposto: AD.
- **Pergunta que o separa:** A "Baixar o IRC e a Derrama" / B "Manter IRC das empresas". JPP escolhe A [v:139607] (F: IL, JPP; C: AD, PS, L, PCP).

### 👴 Reforma e idosos
- **Numa frase (≤15 palavras):** Pensões mais altas, reforma mais cedo e apoio a quem cuida de idosos.
- **Defende:** (a) antecipação da idade de reforma nas regiões [i:356971]; (b) descanso para cuidadores informais [i:377399]; (c) programa "Parlamento Sénior" [i:377137] (publicada). Programa: sem dados.
- **Faz:** 52 a favor, 4 abstenções, 0 contra em 56 votações [pensoes.votes]. A favor de aumentos extraordinários e de pensões mínimas [v:193048], [v:193049], [v:172126], da idade de reforma aos 65 anos [v:172469] e de reforma antecipada sem penalização [v:172471]. Abstém-se em CH [v:193054], [v:172125] e IL [v:172474], [v:139030]. A favor do Estatuto da Pessoa Idosa do Governo [v:139920]. Muitos destes votos são recomendações.
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** Nenhuma (0 contra); só abstenção em propostas de sustentabilidade do IL [v:172474].
- **Com quem:** Padrão: PAN 96%, BE 77%, L 73%, CH 70%, PCP 55%; PS só 14%, AD 5% [pensoes.agreement]. PS vota muitas vezes de forma diferente: não aparece a favor em [v:172469], [v:193048]. Em conteúdo, aproxima-se de BE/L/PCP em pensões e do CH em reforma antecipada [v:193050], [v:172463].
- **Pergunta que o separa:** A "Reforma aos 65 anos" / B "Manter idade legal atual". JPP escolhe A [v:172469] (F: CH, L, PCP, BE, PAN, JPP; C: AD, IL).

### 🎒 Filhos e escola
- **Numa frase (≤15 palavras):** Mais apoio a famílias e docentes; licença parental e abono mais generosos.
- **Defende:** (a) licença parental alargada [i:356901] (rejeitada) e abono de família [i:356905]; (b) mobilidade por doença e reposicionamento de docentes [i:315688], [i:356653], [i:356867]; (c) bolseiros e mobilidade de estudantes das regiões [i:356284], [i:356283]. Programa: sem dados.
- **Faz:** 147 a favor, 9 abstenções, 4 contra em 160 votações [filhos.votes]. A favor de gratuitidade de propinas [v:140437], de refeições escolares [v:171869], de creches [v:171382], de carreira docente [v:140019], [v:139898] e do abono [v:172226]. Abstém-se em contratos de associação do IL [v:160606], [v:160601]. Contra a flexissegurança do IL [v:172213], contra o PS em indução profissional [v:182991] e contra a proibição de bloqueadores do AD [v:171123].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** Proibir bloqueadores a crianças (AD) [v:171123] e mudar o trabalho como o IL propõe [v:172213].
- **Com quem:** Padrão: PAN 94%, BE 84%, L 79%, PCP 63%, PS 48%, CH 46%; AD 9% [filhos.agreement]. Em conteúdo, converge com L/BE/PCP em escola pública e com o CH em docentes [v:139906], [v:172138]. Oposto: AD, IL.
- **Pergunta que o separa:** A "Acabar com as propinas" / B "Manter propinas". JPP escolhe A [v:140437] (F: L, PCP, BE, PAN, JPP; C: AD, CH, IL).

### 🛡️ Segurança e justiça
- **Numa frase (≤15 palavras):** Mais meios e dignidade para polícias; proteger vítimas; cautela com armas e rosto tapado.
- **Defende:** (a) valorizar a PSP [i:356629] (aprovada na generalidade) e a Polícia Científica [i:356394]; (b) autonomia do Ministério Público [i:357030] e proteção das vítimas [i:356870]; (c) inquérito aos procedimentos [i:377173]. Programa: sem dados.
- **Faz:** 63 a favor, 12 abstenções, 3 contra em 78 votações [seguranca.votes]. A favor de suplementos e valorização das forças de segurança [v:171802], [v:171795], [v:171805], de crime público de violação [v:139175], [v:139172] e de proteção de vítimas [v:139761], [v:139759]. Abstém-se em armas de fogo do CH [v:171797], [v:170794], na ocultação do rosto [v:139930] e na propriedade do AD [v:139147]. Contra o CH [v:171707] e o IL [v:139146].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** Mudanças penais do IL/CH sobre armas e penas [v:139146], [v:171707].
- **Com quem:** Padrão: PAN 84%, BE 68%, L 66%, PCP 51%, PS 49%, CH 48%; AD 25% [seguranca.agreement]. Em conteúdo, converge com o CH em meios para polícia [v:171795], [v:171796] e com a esquerda em violência doméstica [v:139765], [v:139767].
- **Pergunta que o separa:** A "Reforçar crimes de ódio no Código Penal" / B "Não mexer nos crimes de ódio". JPP escolhe A [v:172141] (F: PS, L, PCP, BE, PAN, JPP; C: AD, CH, IL). Separa de AD, CH e IL, não dos vizinhos de esquerda.

### 🌍 Imigração
- **Numa frase (≤15 palavras):** Contra restringir estrangeiros; a favor de direitos e de integração.
- **Defende:** (a) participação das Regiões Autónomas na execução do novo regime [i:356869] (rejeitada na generalidade); (b) apátridas [v:140392], [v:140395]; (c) fim dos vistos gold [v:139083] e limites à detenção [v:172104], [v:172105]. Programa: sem dados.
- **Faz:** 18 a favor, 10 abstenções, 5 contra em 33 votações [imigracao.votes]. Contra [v:139244], [v:172084], [v:193135], [v:193137], [v:171030]. Abstém-se em nacionalidade do Governo [v:140043] e do CH [v:140042], na polícia de estrangeiros [v:139078], [v:139079] e no referendo do CH [v:193045]. Votações pequenas: 33.
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** Restringir acesso de estrangeiros a saúde e apoios [v:193137], [v:171030].
- **Com quem:** Padrão: PAN 80%, PS 70%, PCP 70%, BE 67%, L 64%; AD 21%, CH 6% [imigracao.agreement]. O CH é o oposto: contra quase sempre quando o CH está a favor sozinho [v:193135]. Em conteúdo, converge com L/BE/PS em direitos.
- **Pergunta que o separa:** A "Endurecer a lei de estrangeiros" / B "Manter as regras". JPP escolhe B [v:139244] (F: AD, CH, IL; C: PS, L, PCP, BE, PAN, JPP). Separa de AD/CH/IL, **não** dos vizinhos de esquerda. Na nacionalidade o JPP abstém-se enquanto PS vota contra [v:140043].

### 📌 Tudo o resto
- **Numa frase (≤15 palavras):** Ilhas, agricultura e transparência; vota a favor de quase tudo, abstém-se com CH e IL.
- **Defende:** (a) ilhas: ligação ferry Madeira–Continente [i:356057]; subsídio de mobilidade [i:346026] [i:335958]; estrutura de missão "Quanto custa viver nas ilhas", publicada [i:315454]. (b) agricultura e território: aguardente vínica da região do Douro no vinho do Porto [i:315638]; vinho [i:346050] [i:356972]; inquérito aos incêndios rurais, rejeitado [i:315498]. (c) transparência: regulação do lobbying, publicada [i:357076]. Programa: sem dados (JPP não tem programa nacional).
- **Faz:** 446 a favor, 49 abstenções, 21 contra em 516 votações (`votes`). Por comissão (`votes_byCommittee`):
  - *Agricultura e Pescas* (51): F 47, A 4. F a proteção de animais de companhia [v:193214], a sapadores e vigilantes da natureza [v:139643] [v:139644], a medidas para incêndios e floresta de PAN, PCP, CH e AD [v:139639] [v:139619] [v:139151] [v:139154]; abstém-se na proibição da venda de madeira ardida do CH [v:139711] e na reorganização da produção do IL [v:139153].
  - *Cultura, Comunicação, Juventude e Desporto* (31): F 25, A 2, C 2. F aos estatutos públicos da Lusa [v:193140] [v:193141] e também ao "mais independência para a Lusa" do IL [v:193138]; C a mais transparência do IL [v:182915] e ao Estatuto do Mecenato do CH [v:170976]; abstém-se na auditoria à RTP do CH [v:182916] e numa proposta do AD sobre media [v:182921].
  - *Ambiente e Energia* (15): F 12, A 2, C 1. F a comunidades de energia renovável [v:171047] [v:172148] e à Lei de Bases do Clima [v:160619]; C à alteração do IL à Lei de Bases do Clima [v:171253]; abstém-se no estudo do CH [v:171048] e na mitigação de fenómenos extremos do L [v:171957].
  - *Reforma do Estado e Poder Local* (18) e *Transparência* (11): F à regionalização do L [v:171490]; F à regulação do lobbying de CH, AD e IL [v:139167] [v:139169] [v:139166]; F a limitar subvenções vitalícias do PCP [v:172466]; abstém-se no fim da subvenção do CH [v:172426], nos Orçamentos do Estado 2026 e 2027 [v:139999] [v:193246] e na lei do Governo que revoga a Lei n.º 98/97 [v:171852].
  - *Defesa Nacional* (6): F em todas, incluindo a Reserva Voluntária das Forças Armadas do CH [v:171701] e o reforço de sensibilização do CH [v:171918].
  - Das 34 propostas do Governo votadas: 21 a favor, 11 abstenções, 2 contra (`onGovernmentBills`). Sozinho em abstenção em 7 (ex.: auditoria à RTP [v:182916], madeira ardida [v:139711], APA e ICNF [v:139056]) e a favor com no máximo 1 outro em 4 [v:139616] [v:140435] (`alone`, `forAlone`). Orçamento: 115 propostas, 7 aprovadas, com base regional (ZFM, Porto Santo, mobilidade aérea) (`budget`).
- **Diz vs faz:** Nada sólido (sem programa). Propõe fiscalizar os lobbies [i:357076] e vota a favor da regulação de AD, CH e IL [v:139167] [v:139169]: coerente. Abstém-se nos Orçamentos do Estado 2026 e 2027 [v:139999] [v:193246]; o ficheiro não dá o motivo.
- **Linha vermelha:** alterações do IL à Lei de Bases do Clima [v:171253] (C com quase todos).
- **Com quem:** padrão com PAN 84%, BE 76%, L 73%, PS 65%, PCP 47%, CH 46%; AD 20% (`agreement`). Efeito oposição: o "sim" é quase universal. Conteúdo: a base regional é própria.
- **Pergunta que o separa:** A "Lusa com estatutos públicos próprios" / B "Sem esses estatutos". JPP A [v:193141] (F: PS, L, PCP, BE, PAN, JPP; C: AD, CH, IL). Separa o JPP da direita, não dos vizinhos de esquerda.

## Confiança
- **Sem programa eleitoral**: nada neste dossiê assenta em texto programático; tudo é proposta própria e voto.
- **Efeito oposição forte**: 86% de "sim" e concordância 72–86% com PAN, BE, L são em parte automáticos. Não usar como retrato ideológico sem olhar para o conteúdo.
- **Muitas propostas próprias são Projetos de Resolução** (recomendações ao Governo), não leis; vários "sim" em saúde, filhos, pensões e segurança também.
- **Tudo o resto**: sem programa nem votações divididas; as votações por comissão dão o voto do JPP e quem votou a favor e contra, não os motivos. A pergunta do jogo (Lusa) vem de uma votação dividida desse tema.
- **Imigração e Segurança têm poucas votações divididas** (33 e 78); duas perguntas separam o JPP da direita mas **não** da esquerda.
- **Etiquetas fracas**: títulos de tema vêm de regras de palavras (ex.: bombeiros em "salário", docentes em "saúde", Código do Trabalho em "filhos"). Alguns títulos estão truncados no ficheiro; descrevi só o que o título e o resumo permitem.
- Os números marcados "(cálculo)" não vêm prontos no ficheiro; contei-os sobre as `votes_split`, que se repetem entre temas, por isso usei votações únicas.
