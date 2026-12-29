# L · dossiê interno (camada 2, IA sobre factos)

Siglas: F = a favor, A = abstenção, C = contra. "Próprias" = iniciativas do L. Números de tema vêm de `cards.<tema>`; contagens gerais de `overall`.

## Em 5 linhas
1. Propõe mais Estado e mais proteção: tetos às rendas, 35 horas, salário mínimo de 965 € em 2026, SNS como "principal provedor", pensões mínimas mais altas [i:315922][i:315098][i:315801][p:L-p042-1][i:377308].
2. Em 1183 votações divididas vota F 827, A 210, C 146 (overall.votes); nas 175 votações sobre textos próprios vota sempre F (overall.onOwnBills).
3. Vota como BE (81%), PAN (75%), JPP (72%) e PCP (70%); com o PS 54%; com o CH 32%, a IL 30% e a AD 19% (overall.agreement).
4. Aos projetos do Governo: F 28, A 13, C 27 em 68 (overall.onGovernmentBills). Apoia sobretudo transposições técnicas da UE e vota contra mudanças ao Código do Trabalho, à nacionalidade e à lei de estrangeiros.
5. O que o distingue: abstém-se muito (210) em vez de votar contra, sobretudo perante propostas do CH; e tem 846 propostas ao Orçamento com só 38 aprovadas (overall.budget).

## Segredos (o que não se vê à primeira)
1. **A abstenção é a resposta ao CH.** Nas votações dos 8 temas com detalhe, nas propostas escritas pelo CH o L fez F 1, A 90, C 43 (soma de `votes_split` com autor CH; uma votação pode contar em dois temas). Exemplos de abstenção: pensão aos 65 anos ou 40 de carreira [v:172463], pensões baixas e médias [v:193050], redução do IVA dos combustíveis [v:182882], IRS [v:193034]. Contra o CH só em temas de armas, imigração, rendas/IMT e trabalho: [v:171797][v:140042][v:172022][v:172214]. Com a IL a relação é inversa: F 10, A 16, C 25 (mesma soma, autor IL), p.ex. [v:182962][v:172472][v:172477].
2. **Aprova o que é técnico, rejeita o que mexe em direitos.** Dos 11 projetos do Governo em que vota F nos temas com detalhe, a maioria são transposições, regulamentação ou autorizações legislativas fiscais: ensaios clínicos [v:140189], diretivas UE [v:182902][v:172587][v:140200], IVA [v:193019], Código de Processo Penal [v:170765]. Contra: Código do Trabalho [v:172205], Lei da Nacionalidade [v:140043], regime de estrangeiros [v:139244], arrendamento urbano [v:182960], política criminal [v:171115]. Imigração: 5 contra em 5 projetos do Governo (cards.imigracao).
3. **PS e IL votam com o L contra restringir o acesso de não residentes ao SNS.** AD e CH são os únicos a favor: [v:193136] e [v:193137] (C: PS, IL, L, PCP, BE, PAN…). Uma coligação pouco habitual.
4. **Votos isolados, quase todos sobre princípios.** A favor do perdão de penas nos 50 anos do 25 de Abril só com o BE [v:139028]. Único contra o capacete obrigatório em bicicletas e trotinetes elétricas, mesmo aprovado [v:182972]. Único contra a proposta da IL sobre estudantes [v:171155]. A favor, só com o CH, de um referendo sobre limites às autorizações de residência [v:193045] (o texto do referendo não vem no ficheiro).
5. **O Orçamento quase nunca lhe dá nada.** 846 propostas, 38 aprovadas (4,5%) (overall.budget). Por tema: Casa 36/0, Reforma 13/0, Imigração 27/0, Impostos 130/2, Trabalho 24/1, Filhos 92/8, Saúde 66/6, Segurança 21/5 (cards.*.budget).
6. **As suas leis passam raramente; as recomendações passam mais.** Nas 185 iniciativas próprias distintas com tema (contagem feita sobre `ownProposals`): 3 projetos de lei publicados, 52 rejeitados; 24 projetos de resolução publicados, 44 rejeitados. Os "publicados" são sobretudo recomendações ao Governo, que não são lei.
7. **Tem muita atividade fora dos 8 temas**: 519 votações em "Tudo o resto" e 465 propostas ao Orçamento (cards.outros), com lobbying, apostas online, fogos, animais, Palestina [i:315563][i:315607][i:315049][i:315309].

## Por tema

### 🏠 Casa
- **Numa frase (≤15 palavras):** Rendas travadas e mais casa pública; contra liberalizar o arrendamento.
- **Defende:** tetos às rendas dos novos contratos [i:315922][i:356252]; quota de habitação pública em obras novas [i:315923]; taxar mais a compra por não residentes na UE em zonas de crise [p:L-p104-1]; não vender imóveis públicos [i:356801].
- **Faz:** 80 votações: F 52, A 10, C 18 (cards.casa.votes). F nos 12 textos próprios com voto dividido, p.ex. [v:182981][v:182964]. C aos 3 projetos do Governo (cards.casa.onGovernmentBills), p.ex. [v:182960]. C ao fim do congelamento de rendas [v:182962][v:171057] e a ceder imóveis públicos [v:172025][v:172406].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** fim do congelamento de rendas [v:182962]; menos imposto sobre rendas recebidas [v:171058]; isenção de IMT alargada [v:172022].
- **Com quem:** padrão de voto: BE 88, PAN 76, PCP 74, JPP 69, PS 58; IL 19, AD 16, CH 13 (cards.casa.agreement). Conteúdo: tetos às rendas são também propostas do BE [v:182963] e do PCP (votam F em [v:182964]). O PS vota C aos tetos.
- **Pergunta que o separa:** A "Tetos às rendas nos novos contratos" / B "Sem tetos às rendas". L, PCP, BE, PAN e JPP no A; AD, CH, PS e IL no B [v:182964][v:182963].

### 🩺 Saúde
- **Numa frase (≤15 palavras):** SNS público no centro; privado só como complemento.
- **Defende:** SNS "principal provedor" e privado só complementar [p:L-p042-1]; recusar novas parcerias público-privadas [i:356255]; presidentes das ULS eleitos [i:315433]; carreira de médico dentista no SNS [i:356497]; lei da violência obstétrica [i:315307].
- **Faz:** 130 votações: F 97, A 23, C 10 (cards.saude.votes). F aos 3 projetos do Governo, técnicos (ensaios clínicos, diretivas) [v:140189][v:182902]. C às 3 votações sobre acesso de estrangeiros não residentes [v:193135][v:193136][v:193137]. C à proposta da IL sobre gestão das EPE [v:171035]. Abstém-se em recomendações do CH sobre enfermeiros [v:182904][v:171561].
- **Diz vs faz:** Nada sólido (o programa e o voto sobre gestão pública [v:171035] vão no mesmo sentido).
- **Linha vermelha:** restringir o acesso ao SNS a não residentes [v:193136][v:193137].
- **Com quem:** padrão: PCP 81, BE 81, PAN 79, JPP 75, PS 63; CH 44, AD 16 (cards.saude.agreement). Nas votações do acesso de estrangeiros o L vota com PS e IL, não com AD e CH.
- **Pergunta que o separa:** A "Gestão pública das unidades de saúde" / B "Modernizar a gestão (IL)". L, PCP, BE no A; PS, IL, CH no B [v:171035]. (O título é o único dado sobre o conteúdo.)

### 💼 Trabalho e custo de vida
- **Numa frase (≤15 palavras):** Menos horas, salário mínimo maior; não mexer no Código do Trabalho.
- **Defende:** 35 horas semanais [i:315098]; 25 dias de férias [i:315099]; salário mínimo de 965 € em 2026 e 1250 € em 2029 [i:315801]; acréscimo de 30% no trabalho por turnos [i:315845]; IVA do gás a 6% [i:356404]; metas para o salário mínimo face ao PIB [p:L-p028-2].
- **Faz:** 129 votações: F 101, A 22, C 6 (cards.salario.votes). C ao Código do Trabalho do Governo [v:172205] e à flexissegurança da IL [v:172213]; C ao projeto laboral do CH [v:172214]. Abstém-se nas recomendações do CH sobre preços e salários [v:171728][v:182883].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** alterações ao Código do Trabalho vindas de AD ou IL [v:172205][v:172213] (C: CH, PS, L, PCP, BE, PAN, JPP).
- **Com quem:** padrão: BE 83, JPP 81, PAN 78, PCP 76; PS 37; CH 43; IL 11, AD 6 (cards.salario.agreement). Neste tema o CH vota C ao Código do Trabalho do Governo como o L, mas só concordam em 43%.
- **Pergunta que o separa:** A "Mais flexibilidade nas regras do trabalho" / B "Manter as regras de proteção". Só AD e IL no A; todos os outros no B [v:172205]. Não separa o L do PS, só do bloco AD+IL.

### 🧾 Impostos
- **Numa frase (≤15 palavras):** Mais progressividade; alívio dirigido, não cortes gerais.
- **Defende:** mais progressividade do IRS e englobamento dos rendimentos [p:L-p028-5][p:L-p028-6]; menos imposto sobre o trabalho, mais sobre riqueza e capital [p:L-p006-6]; mais deduções por dependentes [i:356893]; tributar mais-valias de criptoativos [i:315716].
- **Faz:** 90 votações: F 45, A 23, C 22; projetos do Governo: F 5, A 3, C 4 de 12 (cards.impostos). C a cortar o adicional do ISP [v:193033], à isenção de mais-valias reinvestidas [v:193162] e às contas de poupança isentas [v:172472]. Abstém-se nos cortes gerais de IRS do CH e da IL [v:193034][v:193038].
- **Diz vs faz:** Nada sólido. Nota: propõe baixar o ISP por mecanismo automático quando o Brent passa 100 $ [i:356407] e o IVA do gás [i:356404], mas abstém-se no IVA dos combustíveis do CH [v:182882]. É diferença de desenho (temporário e dirigido contra geral), não contradição provada.
- **Linha vermelha:** isenções ao capital e poupança [v:172472][v:193162].
- **Com quem:** padrão: BE 72, PCP 60, PAN 51, JPP 50, PS 43; IL 31, CH 26, AD 24 (cards.impostos.agreement). Em [v:193038] (IRS da IL) é o único a abster-se: CH, IL e JPP a favor; AD, PS, PCP e BE contra.
- **Pergunta que o separa:** A "Isentar poupança e investimento de imposto" / B "Manter imposto sobre o capital". CH e IL no A; AD, PS, L, PCP, BE no B [v:172472]. Separa o L da IL e CH, não do PS.

### 👵 Reforma e idosos
- **Numa frase (≤15 palavras):** Reforma sem penalização após longa carreira; pensões baixas a subir.
- **Defende:** reforma sem penalização com 45 anos de descontos [p:L-p035-5][i:356990]; +40 €/mês nas pensões mais baixas [i:377308]; convergência das pensões baixas com o salário mínimo [p:L-p035-2]; sistema público sem fundos privados [p:L-p039-2]; rede pública de residências [i:315195].
- **Faz:** 56 votações: F 40, A 12, C 4 (cards.pensoes.votes). C à reforma a tempo parcial, seja da AD [v:193053] seja do CH [v:193054], e à reforma do sistema da IL [v:172474]. Abstém-se nas recomendações do CH de pensões [v:193050][v:172125]. F ao Estatuto da Pessoa Idosa do Governo [v:139920].
- **Diz vs faz:** o programa e a lei própria pedem reforma com carreira longa sem penalização [p:L-p035-5][i:356990], mas o L abstém-se na proposta do CH de pensão aos 65 anos ou 40 de carreira [v:172463]. Isto é abstenção, não voto contra, e o ficheiro não mostra o motivo.
- **Linha vermelha:** reforma a tempo parcial voluntária [v:193053][v:193054]; privatização parcial da Segurança Social [p:L-p039-2][v:172474].
- **Com quem:** padrão: PCP 79, BE 77, JPP 73, PAN 71; CH 46; PS 30; IL 14, AD 9 (cards.pensoes.agreement). Em [v:193053] o L vota com PCP e BE, contra PS, CH, AD, IL e JPP. O CH só concorda em 46% e o L abstém-se em quase todas as propostas do CH neste tema.
- **Pergunta que o separa:** A "Reforma a tempo parcial voluntária" / B "Sem reforma parcial". AD, CH, PS, IL, JPP no A; L, PCP, BE no B [v:193053]. O título é o único dado sobre o conteúdo.

### 🧒 Filhos e escola
- **Numa frase (≤15 palavras):** Creches e escolas públicas, mais psicólogos; propinas gratuitas.
- **Defende:** vaga em jardim de infância público a partir dos 3 anos [p:L-p068-12]; mais creches na rede pública [p:L-p034-10]; mais psicólogos escolares [p:L-p046-13]; propinas gratuitas no 1.º ciclo [i:315921]; contagem de tempo dos professores (publicada) [i:315476].
- **Faz:** 161 votações: F 119, A 30, C 12 (cards.filhos.votes). C ao projeto laboral do CH sobre parentalidade [v:172214], à flexissegurança da IL [v:172213] e à proposta da IL sobre creches e escolha das famílias [v:171390]. Abstém-se na natalidade por via fiscal do CH [v:172315] (sozinho). Único contra uma recomendação da IL para estudantes [v:171155].
- **Diz vs faz:** Nada sólido. Votar contra a proposta de creches da IL [v:171390] não contradiz o programa, que fala de "rede pública" [p:L-p034-10].
- **Linha vermelha:** liberalização do Código do Trabalho em parentalidade [v:172213][v:172214].
- **Com quem:** padrão: BE 83, PAN 79, JPP 79, PCP 77; PS 45; IL 31, CH 30, AD 9 (cards.filhos.agreement).
- **Pergunta que o separa:** A "Mais creches na rede pública" / B "Apoiar a escolha das famílias". PAN, JPP, CH, IL no B; L, PS, PCP, BE, AD no A [v:171390]. O título é o único dado sobre o conteúdo.

### 🛡️ Segurança e justiça
- **Numa frase (≤15 palavras):** Mais vítimas protegidas e polícias valorizados; menos poder penal.
- **Defende:** violação como crime público [i:315305]; reparação a vítimas de violência doméstica [i:315565]; saúde mental das forças de segurança (publicada) [i:356737]; igualar o suplemento da PSP e da GNR ao da PJ [p:L-p170-1]; avaliação de impacto em direitos humanos da política criminal [i:356306].
- **Faz:** 76 votações: F 47, A 14, C 15 (cards.seguranca.votes). Projetos do Governo: F 3, A 2, C 4 de 9. C à presunção de licitude no uso de armas, onde só o CH vota F [v:171797], e à política criminal do Governo [v:171115]. F a transposições de diretivas [v:172587][v:140200]. F ao perdão de penas só com o BE [v:139028].
- **Diz vs faz:** o programa quer igualar o suplemento das forças de segurança ao da PJ [p:L-p170-1] e o L abstém-se em propostas do CH sobre o suplemento de missão [v:171796][v:171795]. Fraco: os títulos estão truncados e o ficheiro não mostra o texto.
- **Linha vermelha:** alargar o uso de armas [v:171797]; mais sanções acessórias penais do CH [v:171707].
- **Com quem:** padrão: BE 84, PCP 74, PAN 68, JPP 66, PS 58; IL 39, CH 32, AD 25 (cards.seguranca.agreement). Em [v:171115] vota com CH, PCP e BE contra a AD e a IL.
- **Pergunta que o separa:** A "Perdão de penas nos 50 anos do 25 de Abril" / B "Sem perdão de penas". L e BE no A; AD, CH, IL no B [v:139028]. PS e PCP não votaram a favor nem contra.

### 🌍 Imigração
- **Numa frase (≤15 palavras):** Integrar e proteger imigrantes; contra endurecer nacionalidade e fronteiras.
- **Defende:** acabar com Vistos Gold [p:L-p026-10]; nacionalidade a quem nasce em Portugal [p:L-p026-7]; estatuto de apátrida (publicado) [i:315877]; proibir detenção de pessoas vulneráveis em centros temporários [i:356597]; AIMA com recursos [p:L-p198-2].
- **Faz:** 34 votações: F 18, A 2, C 14; C aos 5 projetos do Governo (cards.imigracao.onGovernmentBills), p.ex. nacionalidade [v:140043], estrangeiros [v:139244], UNEF/PSP [v:139078]. C às propostas do CH sobre apoios a estrangeiros [v:171030] e nacionalidade [v:140042]. Exceção: F ao referendo do CH sobre limites às autorizações de residência [v:193045], só com o CH.
- **Diz vs faz:** o voto no referendo [v:193045] destoa do programa liberal [p:L-p026-7]. Não é sólido: o texto do referendo não vem no ficheiro.
- **Linha vermelha:** restringir nacionalidade e acesso a apoios por nacionalidade [v:140043][v:171030].
- **Com quem:** padrão: BE 91, PAN 84, PS 82, PCP 82, JPP 64; IL 32, AD 29, CH 6 (cards.imigracao.agreement). O CH concorda em só 6% mas partilha [v:193045].
- **Pergunta que o separa:** A "Reforçar a Unidade de Estrangeiros e Fronteiras" / B "Sem nova unidade policial". AD, CH, IL no A; L, BE, PAN no B [v:139078]. O PS não aparece em nenhum dos lados.

### 🗂️ Tudo o resto
- **Numa frase (≤15 palavras):** Animais, clima, fogos e cultura: agenda própria, muito apoiada à esquerda.
- **Defende:** *Animais e agricultura:* Conselho Nacional de Proteção Animal [i:315309][v:193211], identificar lacunas na proteção jurídica dos animais (publicada) [i:315310], acabar com o glifosato em 5 anos [p:L-p139-9], Secretaria de Estado da Transição Agroecológica [p:L-p142-8], 50% de alimentos locais nas cantinas públicas [p:L-p143-4]. *Fogos e floresta:* profissionalizar os agentes do sistema de fogos rurais, contratar vigilantes da natureza e sapadores florestais, estabilização de emergência dos solos, todos publicados [i:315486][i:315487][i:315488][i:315520]. *Ambiente e energia:* comunidades de energia renovável [i:315423][i:315425], 30% de áreas marinhas protegidas [p:L-p156-5], proteção de Tróia e da Quinta dos Ingleses [i:315154][i:315303], proibir voos noturnos em Lisboa [i:315255]. *Cultura e jogo:* cultura a 1% do PIB [p:L-p086-1], limitar o financiamento da cultura por jogos de azar [p:L-p087-5], limites à publicidade e ao patrocínio de apostas [i:315607][i:315608][i:315609]. *Estado e externo:* regionalização [p:L-p112-1][v:171490], reconhecer a Palestina [i:315049], suspender o acordo UE–Israel [i:315306], ajuda ao desenvolvimento a 0,7% do PIB [p:L-p195-10], semana de quatro dias [i:315097].
- **Faz:** 519 votações: F 373, A 87, C 59; projetos do Governo: F 16, A 8, C 10 de 34 [cards.outros]. Sozinho em 6 votações e contra «a sala» em 4 [cards.outros.alone][cards.outros.againstTheRoom]. Orçamento: 20 aprovadas em 465 propostas [cards.outros.budget]. Por assunto (votações por comissão):
  - *Agricultura, pescas e animais* (51): F 39, A 9, C 3. F a quase todos os regimes de animais de PAN e BE [v:193274][v:193277][v:193214][v:171898]; C a duas propostas do CH [v:139207][v:171881] e à comercialização de madeira ardida [v:139711]; A a outras do CH sobre fogos e agricultura [v:139713][v:139645][v:171899].
  - *Cultura e media* (31): F 20, A 5, C 6. F à defesa da RTP [v:182918][v:182920] e ao modelo societário da Lusa [v:193141]; C à «Mais independência para a Lusa» da IL [v:193138], à auditoria do CH à RTP [v:182916] e à transparência da RTP da IL [v:182915]; C ao mecenato do CH [v:170976].
  - *Estado, transparência e poder local* (18 + 11): F 14, A 2, C 2 e F 4, A 1, C 6. C aos Orçamentos de 2026 e 2027 [v:139999][v:193246]; C a três regimes de lobbying (CH, AD, IL) [v:139167][v:139169][v:139166] mas F aos do PS e do PAN [v:139168][v:139165]; F à Lei-Quadro das Regiões Administrativas [v:172293]; C à nova lei do Tribunal de Contas do Governo [v:171852]; C ao fim da subvenção vitalícia proposto pelo CH [v:172426] e F à limitação do PCP e à contribuição do BE [v:172466][v:172468].
  - *Ambiente e energia* (15): F 12, A 1, C 2. F às Comunidades de Energia Renovável, próprias [v:172148][v:171046]; C à alteração da IL à Lei de Bases do Clima [v:171253] e ao estudo energético do CH [v:171048].
  - *Negócios estrangeiros* (20): F 16, A 2, C 2. F ao reconhecimento da Palestina e à suspensão do acordo UE–Israel [v:139190][v:139195]; C ao adiamento do reconhecimento do CH [v:139191] e à «estratégia equilibrada» da IL [v:139194]; F à recomendação sobre Cuba [v:171718].
  - *Defesa* (6): F 3, A 2, C 1. C ao reforço da sensibilização dos jovens do CH [v:171918], A à Reserva Voluntária [v:171701]; F aos transportes grátis a antigos combatentes do BE [v:171895]; própria: atualizar o Conceito Estratégico de Defesa [v:171704].
- **Diz vs faz:** coerente no jogo: o programa limita o financiamento da cultura por jogos de azar [p:L-p087-5] e o L propõe limites à publicidade a apostas [i:315607][i:315609]. Fora disso, nada sólido. O voto contra três regimes de lobbying e a favor de dois [v:139167][v:139169][v:139166][v:139168][v:139165] não se explica com os títulos.
- **Linha vermelha:** regimes de lobbying da AD, do CH e da IL [v:139169][v:139167][v:139166]; propostas do CH sobre animais e floresta [v:139207][v:139711].
- **Com quem:** padrão: BE 82, PAN 75, JPP 73, PCP 64, PS 60; CH 33, IL 32, AD 22 [cards.outros.agreement]. Em lobbying vota com PCP e BE contra AD, CH e IL [v:139166].
- **Pergunta que o separa:** A "Capacete obrigatório em trotinetes e bicicletas elétricas" / B "Sem obrigação". O L é o único com esta posição (C), numa votação aprovada [v:182972]. Conteúdo: capacete em bicicletas com motor e trotinetes.

## Confiança
- **Alta:** concordância com outros partidos, padrão "abstém-se perante o CH", Orçamento (contagens diretas do ficheiro).
- **Média:** Casa, Saúde, Trabalho e Reforma, com amostras grandes mas etiquetas por palavras no título. Imigração tem só 34 votações. Segurança mistura temas penais com pagamento a polícias.
- **Média:** "Tudo o resto" (519 votações) tem agora votações por comissão e frases do programa; as comissões são etiquetas oficiais (Defesa só tem 6 votações) e os títulos dão pouco conteúdo. Perguntas que dependem de um título truncado ([v:171035], [v:193053], [v:171390], [v:139078]) estão por confirmar no texto.
- **Votos de iniciativas próprias:** 175 de 175 são F; esses votos não dizem nada. Duas votações com resultado estranho (violência obstétrica, ecocídio) foram retiradas dos dados e não entram em nenhuma contagem.
- **Etiquetas:** "Trabalho" e "Reforma" apanham muitas propostas sobre bombeiros. Muitas iniciativas aparecem em mais de um tema, por isso os totais por tema somam mais que os do overall.
- **Resoluções:** a maior parte das iniciativas publicadas são recomendações ao Governo, não leis; um padrão "o L propõe X" assenta muitas vezes nelas.
