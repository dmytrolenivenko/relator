# 🩺 Saúde · os nove partidos (camada 2, IA sobre factos)

## O tema em 5 linhas
Em disputa: quem gere o Serviço Nacional de Saúde (SNS), que lugar têm os privados, quem tem direito a usá-lo (estrangeiros não residentes), se se pagam taxas e como se tratam os profissionais.
130 votações no tema, todas com partidos divididos (`nVotes`, `nSplit`).
Quase todos aprovam recomendações simples (ex.: Hospital Central do Algarve: PS, L, PCP, BE, PAN, JPP a favor [v:139023]; AD, CH e IL votaram contra esse texto do BE, e AD, CH, PS e L têm propostas próprias sobre o mesmo hospital [i:315144] [i:315109] [i:315141] [i:315119]).
A sala parte-se em três: quem gere (público/eleito vs. como está), privados (referenciação, parcerias) e acesso de estrangeiros.
A AD é o Governo e fica isolada: só 19% de acordo com todos os outros juntos (`camps`).

## O mapa
Campos de voto (`camps`, `matrix`):
- **PAN+JPP+BE (85–90%)** e **L+PCP (82%)**, depois unidos a 75%. Conteúdo: o programa de L, PCP e BE defende SNS público e mais profissionais [PCP-p064-7, pág. 64] [BE-p031-3, pág. 31] [L-p042-1, pág. 42]. Mas é em parte efeito oposição: nas votações de gestão e privatização votam juntos contra AD, CH, PS, IL [v:171036] [v:160624]. PAN e JPP não têm programa de saúde equivalente nos factos (JPP: 0 frases de programa); o acordo deles vê-se nos votos, não em texto.
- **PS+IL (62%)**: voto parecido, conteúdo diferente. Votam juntos contra a gestão eleita [v:160624] e a favor da recomendação de IL sobre gestores [v:171035]; o PS quer integrar medicina dentária no SNS [PS-p015-11, pág. 15], IL quer contratação direta e autonomia das unidades [IL-p023-4, pág. 23].
- **CH (54% com o bloco da oposição)**: junta-se a PAN/JPP na referenciação para privados [v:160599] [v:160598] e à esquerda nos profissionais [v:140305] [v:140309]. Não é acordo de conteúdo com L/PCP/BE: CH propõe cheque de saúde mental quando o SNS não responde [CH-p192-9, pág. 192].
- **AD sozinha (19%)**: vota contra 54% das votações (70 de 129) e a favor de 15% (`parties.AD.votes`). Grande parte é "o Governo contra a oposição"; no conteúdo, quer novas parcerias público-privadas e USF tipo C [AD-p120-5, pág. 120] [AD-p121-5, pág. 121].
Padrão assente em recomendações: [v:139023], [v:140305], [v:171041], [v:171035] são recomendações ao Governo, não leis.

## Cada partido numa linha
- **AD** · Parcerias público-privadas, centros de saúde novos; limitar acesso a não residentes · 15% a favor, 31% abst., 54% contra (n=129); 3/3 propostas do Governo a favor · [p:AD-p120-5, pág. 120] [v:193136] [v:193137]
- **CH** · Privados quando o SNS não responde; cobrar estrangeiros não residentes · 67% a favor, 24% abst., 9% contra; 48 iniciativas (10 aprovadas) · [p:CH-p192-9, pág. 192] [v:160599] [v:193136]
- **PS** · Medicina dentária e saúde mental no SNS; mais médicos de família · 52% a favor, 35% abst., 12% contra; 3/3 do Governo a favor · [p:PS-p015-11, pág. 15] [v:160624] [v:140305]
- **IL** · Mais autonomia de gestão e contratação; verificar estatuto do utente · 47% a favor, 28% abst., 25% contra; 10 iniciativas (6 aprovadas) · [p:IL-p023-4, pág. 23] [v:171035] [v:193147]
- **L** · SNS como principal prestador, privados só onde não responde · 75% a favor, 18% abst., 8% contra · [p:L-p042-1, pág. 42] [v:160624] [v:171044]
- **PCP** · SNS gratuito, gestão pública de todas as unidades · 65% a favor, 19% abst., 16% contra; 0/3 do Governo a favor · [p:PCP-p064-7, pág. 64] [v:193142] [v:171036]
- **BE** · Mais psicólogos, nutricionistas e dentistas nos centros de saúde · 81% a favor, 11% abst., 8% contra (n=124) · [p:BE-p031-3, pág. 31] [v:171036] [v:193142]
- **PAN** · SNS reforçado; grávidas, saúde mental, profissionais · 92% a favor, 4% abst., 4% contra; 17 de 36 iniciativas aprovadas · [p:PAN-p115-2, pág. 115] [v:171036] [v:160599]
- **JPP** · Sem programa nacional; vota perto de PAN e BE · 88% a favor, 9% abst., 2% contra (n=129) · [v:171036] [v:193142] [v:160624]

## As perguntas que dividem de verdade
Abstenção conta como lado próprio. Testei as 6 juntas sobre as 36 votações `dividers`.

**1. Chefias dos hospitais**
A: «Chefias dos hospitais eleitas» · B: «Não mudar como são escolhidas»
- A: L, PCP, BE, PAN · B: AD, CH, PS, IL · abst.: JPP
- Provas: [v:160624] [v:160625] [v:160627] (as três com o mesmo resultado).
- Separa: PAN de CH; PS de L; JPP de BE e PAN (JPP abstém-se nas três); e PS de PCP.
- Nota: o dossiê do PS propunha «gestores nomeados» vs «democrática»; a votação mostra PS contra a eleição, mas o texto de B é só "não mudar".

**2. Utentes para os privados**
A: «SNS atrasa? Encaminhar para privados» · B: «Não obrigar a encaminhar»
- A: CH, PAN, JPP · B: AD, PS, IL, L, PCP, BE
- Provas: [v:160599] [v:160598].
- Separa: CH de IL e AD; PAN e JPP de BE, L e PCP (PAN, BE e JPP votam juntos em [v:171036], aqui não).
- Cuidado: L e PCP votam contra por razões diferentes das da AD; L aceita privados onde o SNS não responde [p:L-p042-1, pág. 42], mas votou contra a obrigação. A votação não diz mais.

**3. Taxas moderadoras**
A: «Acabar com as taxas» · B: «Manter as taxas»
- A: L, PCP, BE, JPP · B: AD, CH, IL · abst.: PS, PAN
- Prova: [v:193142] (única votação direta).
- Separa: PAN de BE e JPP; PS de AD, CH e IL; PAN de L e PCP (PAN abstém-se).

**4. SNS para estrangeiros não residentes**
A: «Não residentes deixam de ter SNS» · B: «Manter o acesso como está»
- A: AD, CH · B: PS, IL, L, PCP, BE, PAN, JPP
- Provas: [v:193136] (JPP sem voto), [v:193137] (JPP contra). Aprovadas só com AD e CH.
- Separa: IL de AD e CH; PS de AD e CH; CH de JPP e PAN.
- Nota: IL votou a favor de "cobrar antes aos não residentes" com AD e PS [v:193147]; por isso B não significa "sem cobrança".

**5. Direitos de pais nas profissões de saúde**
A: «Mais direitos de parentalidade aos profissionais» · B: «Sem esses direitos»
- A: CH, PCP, BE, PAN, JPP · B: AD, IL · abst.: PS, L
- Prova: [v:140305]; mesmo padrão geral nas votações de desgaste rápido [v:140308] [v:140309] (nestas L vota a favor).
- Separa: L de BE e PCP; PS de CH; L de PAN e JPP.

**6. Farmácias a tratar casos ligeiros**
A: «Farmácias atendem doenças ligeiras» · B: «Só no SNS»
- A: PS, L, BE, PAN, JPP · B: AD, PCP · abst.: CH, IL
- Prova: [v:171041] (projeto-piloto, recomendação).
- Separa: L de PCP; PS de PCP; CH de PS e BE.

Com as 6, nenhum par fica sem separação (a versão com "desgaste rápido" [v:140309] em vez da 5 deixava L–BE junto). Pares com acordo alto na matriz e como se separam: PAN–JPP (90%) pelas perguntas 2 e 3; BE–PAN–JPP (83–86%) pelas 1 e 3; L–PCP (82%) pelas 5 e 6; L–BE (81%) pela 5; PS–IL (62%) pelas 3, 5 e 6.

## Surpresas
1. **CH vota com a esquerda nos profissionais.** CH a favor de [v:140305] [v:140307] [v:140306] [v:140308] contra AD e IL, apesar de só 26% de acordo com AD (matriz) e de votar com AD no acesso de estrangeiros [v:193136].
2. **PS abstém-se muito, contra pouco.** 35% de abstenções (46 de 130) e 12% contra (`parties.PS.votes`), e contra os pedidos da esquerda: [v:160624] com AD, CH, IL.
3. **A AD vota contra recomendações sobre temas que propõe.** Contra [v:139023] (Hospital Central do Algarve, BE); tem proposta sua aprovada na generalidade [i:315144], tal como CH [i:315109]. Não se sabe pelos factos se o voto reflete o texto ou o proponente.
4. **IL aprova com CH e PS, contra L, PCP e BE.** [v:171035] (revisão das regras de designação, aprovado); AD, PAN e JPP abstêm-se.
5. **PAN e JPP quase iguais (90%), mas não sempre.** Em [v:193142] PAN abstém-se e JPP vota a favor; em [v:160628] PAN a favor, JPP abstém-se.
6. **L afasta-se de PCP e BE na parentalidade.** L abstém-se em [v:140305], onde PCP e BE votam a favor; nas votações de desgaste rápido L vota a favor com eles [v:140309].
7. **Nas propostas do Governo quase não há oposição.** Apoiam 3 de 3: AD, PS, IL, L, PAN, JPP; CH 2 a favor e 1 abstenção; PCP 0 a favor (1 abstenção, 2 contra); BE só tem 1 voto registado, abstenção (`onGovernmentBills`).

## O que os dados não deixam dizer
- As «propostas do Governo» no tema são só 3: pouco para concluir sobre apoio ou oposição ao Governo.
- 36 votações em `dividers` entre as 130; a maior parte são recomendações ao Governo, sem força de lei.
- JPP não tem programa; a sua posição vem só dos votos. BE teve 124 votações (6 ausências).
- L e BE só se separam em votações isoladas (parentalidade [v:140305], [v:160629]); os restantes acordos são altos.
- Não há votação direta sobre PPP, USF tipo C ou cheque de saúde mental, que aparecem só nos programas de AD e CH: nada diz como votariam.
- A pergunta 1 (PS «nomeados») apoia-se numa proposta do PS [v:160631] que não está entre as votações lidas; usei só o voto contra a eleição.
- Abstenção do PS (35%) pode ser neutralidade ou tática: os dados não distinguem.
