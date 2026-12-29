# 💶 Trabalho e custo de vida · os nove partidos (camada 2, IA sobre factos)

_INTERNO. Provas: `[v:id]` votação, `[i:id]` iniciativa, `[p:id, pág. N]` programa 2025, `[n:...]` número de salario.md/json. Contagens F/A/C = a favor/abstenção/contra, calculadas sobre as 129 votações do tema (facts.json, `votesDetail`)._

## O tema em 5 linhas
- Em disputa: quanto se ganha (salário mínimo, tabelas, suplementos), quanto custa viver (preços, IVA, combustíveis, gás) e que regras tem o trabalho (Código do Trabalho, 35 horas, profissões de desgaste rápido).
- 129 votações, todas com partidos divididos [n:salario.nSplit]; só 1 é proposta do Governo [v:172205] [n:parties.AD.onGovernmentBills]; as outras são projetos e recomendações dos partidos.
- Quase todos aprovam: suplementos a profissões concretas (agente único, forças de segurança, bombeiros: F de CH, PS, L, PCP, BE, PAN, JPP) [v:171479] [v:171807] [v:139718] [v:139627]; só AD e IL votam contra.
- A sala parte-se em três: (1) AD e IL contra quase tudo o que vem da oposição (AD: 85% contra, IL: 64%) [n:parties.AD.votes] [n:parties.IL.votes]; (2) PS que se abstém em 58% [n:parties.PS.votes]; (3) o bloco L, BE, PAN, JPP e PCP, a favor em 60–94%.
- CH está a meio caminho: 54% a favor, 33% abstenção, 12% contra [n:parties.CH.votes]. Alinha com a esquerda no dinheiro para profissões e na subida do salário mínimo, e com AD e IL em controlo de preços e Código do Trabalho.

## O mapa
Campos tal como saem dos votos [n:camps]:
1. **PAN+JPP 94% → +BE 89% → +L 81% → +PCP 67%** (5 partidos). Campo de voto. Em conteúdo só há prova de acordo em partes: 35 horas (programa PCP [p:PCP-p013-3, pág. 13]; projetos de L [i:315098], PCP [i:315059], BE [i:315708]); controlo de preços (PCP [p:PCP-p072-1, pág. 72], L [p:L-p138-1, pág. 138]); subsídio de doença a 100% (PAN [p:PAN-p085-5, pág. 85]). Há votos conjuntos em recomendações do PCP [v:171379] [v:171481]: nesses, o campo é "vota a favor das propostas uns dos outros", não prova de programa igual.
2. **AD+IL 69%**. Campo de voto em grande parte feito de "contra a oposição" (AD 110 contra em 129). Em conteúdo diferem: AD promete salário mínimo de 1.100€ e salário médio de 2.000€ [p:AD-p134-1, pág. 134] [p:AD-p135-2, pág. 135], IL propõe banda mínimo-máximo fixada em concertação [p:IL-p102-2, pág. 102] e isenção de IRS até ao salário mínimo [p:IL-p077-3, pág. 77]. Os votos que os separam são poucos: só 13 das 129 votações têm um a favor e outro contra.
3. **CH** junta-se ao bloco da esquerda a 49% [n:camps] mas é o único cujo voto muda de lado conforme o assunto (ver Surpresas). **PS** é o último a juntar-se, 33%: pouca afinidade com todos [n:matrix], porque a sua marca é a abstenção.
4. Programas quase iguais em salário mínimo: AD 1.100€ [p:AD-p134-1, pág. 134], PS 1.110€ em 2029 [p:PS-p014-1, pág. 14], CH 1.150€ até 2029 [p:CH-p202-1, pág. 202]. Mas votam de três maneiras diferentes nos projetos da oposição (ver pergunta 1): é voto, não conteúdo.

## Cada partido numa linha
- **AD** · quer salário mínimo 1.100€ e médio 2.000€ até 2029 · vota 5% F, 9% A, 85% C; 100% a favor da proposta do Governo; 5 de 8 iniciativas aprovadas · [p:AD-p134-1, pág. 134] [n:parties.AD.votes] [v:172205]
- **CH** · quer salário mínimo 1.150€, 15.º salário sem IRS, tarifa social alargada · vota 54% F, 33% A, 12% C; 0% a favor do Governo · [p:CH-p202-1, pág. 202] [p:CH-p138-3, pág. 138] [p:CH-p241-8, pág. 241] [n:parties.CH.votes]
- **PS** · quer salário mínimo 1.110€ por novo acordo em concertação social · vota 28% F, 58% A, 14% C; abstém-se nas 4 subidas do salário mínimo · [p:PS-p031-1, pág. 31] [n:parties.PS.votes] [v:140186] [v:140187] [v:140190] [v:140191]
- **IL** · quer banda do salário mínimo negociada, IRS zero até ao mínimo · vota 14% F, 22% A, 64% C; contra as 4 subidas do salário mínimo · [p:IL-p102-2, pág. 102] [p:IL-p077-3, pág. 77] [n:parties.IL.votes] [v:140186]
- **L** · quer 35 horas, mais férias, igualdade salarial, margens controladas · vota 78% F, 17% A, 5% C; 0% a favor do Governo · [i:315098] [i:315099] [p:L-p015-11, pág. 15] [p:L-p138-1, pág. 138] [n:parties.L.votes]
- **PCP** · quer subida geral de 15% (mínimo 150€), 35 horas, controlo de preços · vota 60% F, 28% A, 12% C; 78 propostas ao Orçamento, 0 aprovadas · [p:PCP-p013-2, pág. 13] [p:PCP-p013-3, pág. 13] [p:PCP-p072-1, pág. 72] [n:parties.PCP.votes] [n:parties.PCP.budget]
- **BE** · quer salário mínimo acima da inflação, leque salarial máximo 1 para 12 · vota 89% F, 4% A, 7% C (121 votos) · [p:BE-p050-1, pág. 50] [p:BE-p051-1, pág. 51] [n:parties.BE.votes]
- **PAN** · quer subsídio de doença a 100% para doença oncológica · vota 91% F, 5% A, 3% C · [p:PAN-p085-5, pág. 85] [n:parties.PAN.votes]
- **JPP** · sem programa nacional; propostas sobre custo de vida e subsídio de insularidade · vota 94% F, 3% A, 2% C (126 votos) · [i:356422] [i:356562] [n:parties.JPP.votes]

## As perguntas que dividem de verdade

**1. Salário mínimo**
- A «Subir o salário mínimo por lei, já» / B «Não subir por esta lei».
- A: CH, L, PCP, PAN, JPP (BE sem voto registado) · B: AD, IL · abstenção: PS.
- Provas: [v:140186] [v:140187] [v:140190] [v:140191] (AD e IL contra 4/4; PS abstém-se 4/4; CH, L, PAN, JPP a favor 4/4; PCP a favor 3/4 e abstém-se em [v:140190]; BE sem voto registado nestas 4 votações).
- Separa: PS de L, de BE, de PAN, de PCP, de CH; CH de AD (matriz: só 16%) e de IL (22%).
- Ressalva: a pergunta do dossiê PS ("por lei" vs "por concertação") fica certa para o PS [p:PS-p031-1, pág. 31]. Nas votações, AD e IL votam contra as subidas da oposição, mas os programas de AD [p:AD-p134-1, pág. 134] e CH [p:CH-p202-1, pág. 202] também querem subidas: o que se disputa é "por esta lei e já". O texto da pergunta deve dizer "por lei, já".

**2. Preços dos essenciais**
- A «O Estado fixa preços máximos de essenciais» / B «Não fixar preços».
- A: L, PCP, BE, PAN, JPP · B: AD, IL · CH: contra 5 de 6, abstém-se 1 · PS: abstém-se 4, contra 2.
- Provas: [v:171379] (F L, PCP, BE, PAN, JPP; C AD, CH, PS, IL), [v:182913] [v:182911] [v:150533] [v:182891] (PS abstém-se nas 4; CH contra em 3 e abst. em [v:182891]), [v:172404] (PS e CH contra). Total das 6: CH contra 5, abst. 1; PS abst. 4, contra 2; AD e IL contra 6/6; L, PCP, BE, PAN a favor 6/6; JPP a favor 4, abst. 1 ([v:172404]), 1 sem voto.
- Separa: PS de L (37%), CH de PCP (40%), CH de BE (49%), CH de PAN (57%) e JPP (56%); mostra que PS e CH estão do mesmo lado nos preços.
- Nuance: o regime do cabaz [v:172403] (F PCP, BE, PAN; abst. L, JPP; C AD, CH, PS, IL) separa L e JPP do trio PCP, BE, PAN. Só uma votação.

**3. IVA do cabaz e do gás**
- A «Baixar o IVA da comida e do gás» / B «Não baixar o IVA».
- A: CH, L, BE, PAN, JPP · B: AD · abstenção: PS, IL, PCP.
- Provas (9 votações de IVA: [v:171374] [v:171376] [v:171377] [v:171378] [v:182883] [v:182884] [v:182885] [v:182892] [v:182893]): AD contra 9/9; CH a favor 7, abst. 2; BE a favor 9/9; JPP a favor 9/9; PAN a favor 8, abst. 1; L a favor 7, abst. 2; PS a favor 2, abst. 6, contra 1; IL a favor 1, abst. 5, contra 3; PCP a favor 3, abst. 6.
- Separa: AD de IL (par com 69% na matriz); PS de L e BE; CH de PS.
- Ressalva: PCP abstém-se em 6 de 9 mas tem iniciativas próprias para repor o IVA reduzido no gás e na eletricidade [i:315078] [i:315079]: a abstenção do PCP não é recusa. IL propõe o IVA mínimo no gás engarrafado [i:345992] (iniciativa na generalidade) e vota a favor da descida do IVA do gás [v:182884].

**4. Regras do trabalho: flexibilidade**
- A «Mais flexibilidade nas regras de trabalho» / B «Manter as regras atuais».
- A: AD, IL · B: CH, PS, L, PCP, BE, PAN, JPP · abstenção: ninguém.
- Provas: [v:172205] (proposta do Governo: transposição parcial da diretiva das plataformas digitais) e [v:172213] (IL, flexissegurança): F AD, IL; C todos os outros.
- Separa: AD+IL de todos os restantes; nenhum par dentro do bloco B.
- Ressalva: B não é "mais proteção" para CH: CH vota também contra o projeto do BE de mais direitos laborais [v:172215] e contra a convergência do público com o privado [v:140179]. A pergunta separa só em dois lados; não deve usar-se para distinguir CH de PS, L, PCP.

**5. Regimes especiais para profissões duras**
- A «Reforma e regras próprias para profissões duras» / B «Sem regimes especiais».
- A: CH, BE, PAN, JPP · B: AD, IL · L e PCP: 4 a favor, 4 abstenções · PS: 4 contra, 4 abstenções.
- Provas (8 votações: [v:139044] [v:139042] [v:139714] [v:171629] [v:139709] [v:140307] [v:140309] [v:140310]): CH F 8/8; BE, PAN, JPP F 8/8; AD, IL C 8/8; L F 4, abst. 4; PCP F 4, abst. 4; PS C 4 ([v:139044] [v:139042] [v:139714] [v:171629]), abst. 4.
- Separa: CH de PS (matriz 33%); AD de CH (16%).
- Ressalva: 4 das 8 votações são projetos do CH ([v:139042] [v:139714] [v:139709] [v:140307]); L e PCP abstêm-se exatamente nessas 4 e votam a favor nas outras 4 ([v:139044] [v:171629] [v:140309] [v:140310]). Esse padrão é "quem apresenta".

**6. Ações da TAP para os trabalhadores**
- A «Condições especiais para trabalhadores comprarem ações da TAP» / B «Sem condições especiais».
- A: PS, L, PAN, JPP · B: AD, IL, PCP, BE · abstenção: CH.
- Prova: [v:140122] (iniciativa do PS, rejeitada). Reforço: [v:140121] (iniciativa do PAN: F PAN, JPP; C AD, IL, PCP, BE; abst. CH, PS, L).
- Separa: L de BE e de PCP (par de 83% e 76%); PS de CH; PCP de PAN e JPP.
- Ressalva: só uma votação decisiva; o tema é a privatização da TAP, e o voto de PCP e BE pode refletir isso e não a ideia de ações para trabalhadores. Os dados não dizem o motivo.

## Surpresas
1. **CH vota a favor da subida do salário mínimo 4/4; AD, com programa quase igual, vota contra 4/4** [v:140186] [v:140187] [v:140190] [v:140191] [p:AD-p134-1, pág. 134] [p:CH-p202-1, pág. 202]. Na matriz, CH–AD é só 16% [n:matrix].
2. **O CH que vota com a esquerda no dinheiro vota contra a esquerda em preços e Código do Trabalho.** Nas profissões duras e nos subsídios de doença, F em 8/8 e 5/5 [v:139044] [v:171066]; nos preços, contra 5 em 6 votações de preços [v:171379] [v:182913] e contra os pacotes de Código do Trabalho do Governo e do BE [v:172205] [v:172215]. A própria iniciativa do CH ao Código do Trabalho só tem o voto do CH [v:172214].
3. **PS abstém-se onde se esperaria voto:** 4/4 no salário mínimo, 5/5 nos subsídios de doença oncológica (F de CH, L, BE, PAN, JPP; PCP F 4, abst. 1), 6/9 no IVA [v:171073] [v:171066] [v:171068] [v:171069] [v:171074]. Ao mesmo tempo vota a favor da monitorização de preços em 2 de 3 votações ([v:170860] [v:172408]; contra [v:171373]).
4. **AD e IL, com 69% na matriz, divergem em temas de igualdade e de público/privado:** igualdade salarial, onde AD se abstém em [v:171729] (IL contra) e vota contra a transposição da diretiva em [v:171732] (IL a favor); convergência do público com o privado, onde só IL vota a favor [v:140179]. Mais: AD vota contra o texto aprovado da IL sobre combustíveis [v:171381], enquanto CH, PS, IL, PAN e JPP votam a favor.
5. **PCP e IL votam do mesmo lado contra a recomendação de AD sobre rendimentos e salário mínimo** [v:140188] (AD, CH, PAN, JPP a favor; PS, L abst.; IL, PCP contra). É efeito de oposição ao Governo, não acordo de conteúdo.
6. **IL tem uma iniciativa própria de subsídio de doença para doentes oncológicos** [i:356256] mas nas 4 votações de outros partidos vota contra 3 e abstém-se 1 [v:171073] [v:171066] [v:171068] [v:171069]; só na sua própria vota a favor [v:171074].

## O que os dados não deixam dizer
- **Pares que nenhuma votação separa com lados opostos:** PAN–JPP (1 votação com F contra C de 129), L–BE (1), L–PAN (1), L–JPP (2), BE–PAN (3), BE–JPP (4) [cálculo sobre `votesDetail`]. As diferenças que existem são abstenções (PAN em IVA e combustíveis [v:171378] [v:182910]; JPP no cabaz [v:172403] [v:172404]; L em projetos do CH [v:139709] [v:139042]). Não há pergunta A/B honesta que os separe.
- **PCP–BE:** 4 votações com lados opostos [cálculo `votesDetail`]; as perguntas 5 e 6 separam-nos só em votos pontuais (TAP: [v:140122]).
- **JPP não tem programa**: as respostas de JPP assentam só em votos e em 10 iniciativas listadas; não há "o que defende" provado [n:parties.JPP.programmeN].
- **A pergunta `ab` dos dossiês sobre Código do Trabalho** (de AD, IL, L, PAN, JPP): todos dão o mesmo resultado (AD, IL contra o resto), e a votação base [v:172205] é uma transposição de diretiva sobre plataformas digitais, não o Código do Trabalho inteiro.
- **Maioria dos votos são recomendações ao Governo**, que não obrigam a nada [v:171379] [v:139908] [v:171807]; os padrões de "contra" em AD e IL assentam muito nelas.
- **O tema junta três coisas** (`trabalho.salarios`, `economia.energia`, `economia.consumidores`): a ligação ao tema de [v:171250] (CASES, cooperativa) é duvidosa; está em "Sem comissão".
- **BE sem voto** em 8 das 129 votações (n=121), incluindo as 4 subidas do salário mínimo [v:140186] [v:140187] [v:140190] [v:140191]: o seu lado nelas não é conhecido.
