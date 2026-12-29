# 🧾 Impostos · os nove partidos (camada 2, IA sobre factos)

_INTERNO. Só factos de `impostos.md` / `impostos.json`. Siglas das provas: `[v:id]` votação, `[i:id]` iniciativa do partido, `[p:id, pág. N]` programa 2025, `[n:…]` número do ficheiro. AD = PSD + CDS-PP (Governo). Nas votações, "F/A/C" = a favor/abstenção/contra. Nota: nas listas de `dividers` só constam os partidos que votaram; BE (83 votações), PAN (81) e JPP (89) faltam em algumas [n:parties.*.votes.n]._

## O tema em 5 linhas
- Em disputa: quanto imposto se paga sobre o rendimento (IRS, IRC), sobre o consumo (IVA de combustíveis, comida, casas) e sobre a casa (IMI, IMT), e quem fica com os alívios. [n:nVotes=90]
- 90 votações, 89 com partidos divididos; as 40 mais equilibradas estão em `dividers`. [n:nSplit=89]
- Quase todos aprovam apoios às famílias com filhos: o acréscimo de dedução ao 3.º filho teve F de AD, CH, PS, IL, PAN e JPP [v:172307].
- A sala parte-se no IRS (taxas, deduções, quociente familiar), no IRC, no IVA da habitação e dos combustíveis [v:139082] [v:139604] [v:172477] [v:171378].
- Pelo menos 7 das 40 votações que mais dividem são recomendações ao Governo, não leis [v:172315] [v:172313] [v:171387] [v:139095] [v:171886] [v:182889] [v:182892].

## O mapa
Campos tal como saem dos votos (`camps`) e o que cada um defende:

1. **PAN ⟷ JPP · 75%.** Programa: PAN tem 22 frases (ex.: deduzir 30% da saúde no IRS [p:PAN-p126-2, pág. 126]); JPP não tem programa. Propostas do JPP: quociente familiar e IMI familiar [i:356931] [i:356934]. **É acordo de voto sobretudo por aprovarem quase tudo**: PAN F 72% e C 2%; JPP F 83% e C 1% [n:parties.PAN.votes, parties.JPP.votes]. Nenhuma das 40 votações os põe em lados opostos (só abstenção de um deles).
2. **L ⟷ BE · 72%; com PCP · 61%.** Conteúdo comum: mais peso a rendimentos do capital e aos escalões altos: L, "englobamento" [p:L-p007-5, pág. 7]; BE, englobamento nos dois escalões de topo [p:BE-p110-3, pág. 110]; PCP, escalão de 56% acima de 250 mil € [p:PCP-p036-2, pág. 36]. É acordo de conteúdo **e** de oposição ao Governo: contra o IRS do Governo [v:139082] e o IRC [v:139604] (BE não votou o IRC).
3. **CH ⟷ PAN+JPP · 55%; + IL · 49%.** Aqui há muito de "voto parecido, conteúdo diferente": CH e IL propõem duas taxas de IRS (15%/30% [p:CH-p138-1, pág. 138]; 15%/28% [p:IL-p077-4, pág. 77]); PAN e JPP não têm essa proposta nos ficheiros. Juntam-se nas votações de baixa de impostos sobre casa e família [v:172477] [v:172111].
4. **PS ⟷ L+BE+PCP · 44%.** PS abstém-se em 52% das votações [n:PS.votes: A 47 de 90]; o acordo com a esquerda assenta muito em abstenção e em oposição ao Governo (PS: 17% a favor das propostas do Governo [n:onGovernmentBills]). Programa do PS neste tema: só 2 frases [p:PS-p137-1, pág. 137].
5. **Os dois blocos juntam-se a 34%; AD fica a 21%** do resto: AD vota a favor de 100% das propostas do Governo e contra 84% das votações totais [n:parties.AD.votes C 76/90]. **"Oposição junta" não é acordo de conteúdo:** CH, IL, L, PCP, BE votam contra o IRS do Governo ou a favor consoante o texto [v:139082] [v:193035].

## Cada partido numa linha
| Partido | O que quer (≤12 palavras) | Como vota | Prova |
|---|---|---|---|
| AD | Baixar IRS 2 mil milhões até 2029, sobretudo classe média | F 16%, C 84%; 100% nas propostas do Governo | [p:AD-p017-1, pág. 17] [n:AD.votes 14F/0A/76C] |
| CH | Duas taxas de IRS (15%/30%); isenções a famílias com filhos | F 63%, A 28%, C 9% | [p:CH-p138-1, pág. 138] [p:CH-p011-9, pág. 11] |
| PS | IRS Jovem alargado; devolver 50% do IVA de elétricos | F 21%, A 52%, C 27% | [p:PS-p029-5, pág. 29] [p:PS-p137-1, pág. 137] |
| IL | Duas taxas de IRS (15%/28%); menos escalões; isenção até ao salário mínimo | F 61%, A 28%, C 11% | [p:IL-p077-4, pág. 77] [p:IL-p077-3, pág. 77] |
| L | Menos imposto no trabalho, mais na riqueza e no capital | F 50%, A 26%, C 24% | [p:L-p006-6, pág. 6] [n:L.votes] |
| PCP | Mais escalões altos (56%); descer 3 pontos nos baixos e médios | F 27%, A 30%, C 43% | [p:PCP-p036-2, pág. 36] [p:PCP-p036-1, pág. 36] |
| BE | Subir dedução específica; englobar capital; taxar criptoativos | F 54%, A 19%, C 27% (n=83) | [p:BE-p110-4, pág. 110] [p:BE-p114-5, pág. 114] |
| PAN | Mais deduções (saúde 30%, sustentabilidade); atualizar dedução específica | F 72%, A 26%, C 2% (n=81) | [p:PAN-p126-2, pág. 126] [p:PAN-p091-2, pág. 91] |
| JPP | Quociente familiar, IMI familiar, apoio a famílias numerosas (sem programa) | F 83%, A 16%, C 1% | [i:356931] [i:356934] [n:JPP.programmeN=0] |

## As perguntas que dividem de verdade
Seis escolhas. Juntas separam com votos opostos (F contra C) quase todos os pares; ver "O que os dados não deixam dizer" para os que ficam de fora.

**1. A "Aprovar esta descida das taxas de IRS" · B "Chumbar esta descida das taxas de IRS"**
- A: AD, CH, IL, PAN, JPP · B: L, PCP, BE · abstenção: PS [v:139082].
- Separa L, PCP, BE de PAN, JPP (pares com 50–58% de acordo na matriz), e CH/IL da esquerda.
- Cuidado: é projeto do Governo. L votou a favor de outra descida das taxas [v:193035] (CH, IL, L, JPP F; AD, PCP C) e PCP tem no programa baixar as taxas baixas e médias [p:PCP-p036-1, pág. 36]. É "contra este texto", não "contra baixar IRS".

**2. A "Subir dedução do IRS; acabar regime dos não-habituais" · B "Manter dedução e regime atuais"**
- A: L, PCP, BE, PAN, JPP · B: AD, CH, IL · abstenção: PS [v:139092].
- Separa CH de PAN e de JPP (49% e 60%), IL de PAN e de JPP (46% e 47%) e AD de PAN/JPP; PS fica à parte (abstém-se).
- Variante sem regime fiscal: dedução de 10×IAS, A: IL, L, PCP, BE, PAN, JPP; B: AD, CH; abst. PS [v:139090]. Aqui IL junta-se à esquerda e separa-se de CH.

**3. A "Baixar o IVA da gasolina e gasóleo" · B "Manter o IVA dos combustíveis"**
- A: CH, L, PCP, BE, JPP · B: AD, IL · abstenção: PS, PAN [v:171378].
- Separa CH de IL (53%), PAN de JPP (75%, só por abstenção), PS de L/PCP/BE (soft). Mesmo padrão em [v:171377] (cabaz alimentar com IVA zero: F CH, L, BE, PAN, JPP; A PS, PCP; C AD, IL).

**4. A "Não cobrar IVA sobre o imposto dos combustíveis" · B "Manter esse IVA"**
- A: CH, L, PCP, BE, JPP · B: AD, PS · abstenção: IL, PAN [v:182887].
- Voto que separa PS de L, PCP e BE com F contra C ao mesmo tempo (os três pares são 43–44% de acordo); outros só separam PS de um ou dois deles [v:172315] [v:171886]. Também separa CH (F) de IL (A) e PAN de JPP.

**5. A "Dar 1,5% do IRS a entidades escolhidas" · B "Manter a consignação em 1%"**
- A: CH, IL, L, PAN, JPP · B: AD, PCP, BE · abstenção: PS [v:172239].
- Única votação que põe **L (F) contra BE (C)** (72%) e L contra PCP (60%). O "1%" vem do título da iniciativa de AD a recomendar passar de 1% para 1,5% [i:356061].
- Atenção: AD tem a medida no programa [p:AD-p145-2, pág. 145] e votou contra esta versão.

**6. A "Benefício fiscal exige reduzir diferença salarial de género" · B "Benefício fiscal sem essa exigência"**
- A: L, BE, PAN, JPP · B: AD, IL, PCP · abstenção: CH, PS [v:171727].
- Põe **PCP (C) contra L e BE (F)** (61% e 60%) e AD/IL contra PAN/JPP. Espelho: revogar a condição [v:139610] (F AD, CH, IL, JPP; C L, PCP; A PS, PAN; BE não votou). O texto liga o benefício fiscal à redução da diferença salarial mediana entre géneros.

**Candidatas `ab` dos dossiês, aceites ou corrigidas**
- CH (quociente familiar, A/B) · aceite como dado, mas só separa PAN/JPP: CH, IL, PAN F; JPP A; os restantes C [v:172111]. Não entra: não separa CH de IL.
- PAN (quociente familiar) · mesma votação [v:172111]; não separa PAN de CH/IL.
- AD ("Baixar IRS já" vs "só no Orçamento") · **não aceite**: [v:193038] não tem PAN; AD C com PS, PCP, BE e L abstém-se; o "só no Orçamento" não aparece em nenhuma votação listada.
- IL ("Cortar já o imposto dos combustíveis") · **corrigida**: IL **vota contra** o IVA reduzido dos combustíveis [v:171378] e a favor do fim do adicional ao ISP [v:193033]; "IL a favor" do dossiê não bate com [v:171378].
- L (isentar poupança) · votos corretos [v:172472] (F CH, IL; A PAN, JPP; C AD, PS, L, PCP, BE) mas separa L só de CH/IL, não de PS: não entra.
- PS, PCP, BE, JPP · **não aceites**: [v:172310] e [v:182883] não estão em `dividers`; PCP só tem prova de programa (56%) sem votação; IRC de JPP [v:139607] sem BE.

## Surpresas
1. **IL vota com a esquerda contra AD e CH** em deduções ao trabalho e ao crédito à habitação: F IL, L, PCP, BE, PAN, JPP; C AD, CH [v:139090] [v:139094]. IL vota com AD contra o IVA reduzido dos combustíveis e da comida [v:171378] [v:171377], onde CH vota com a esquerda.
2. **AD vota contra medidas que tem no programa**: 1,5% de consignação [p:AD-p145-2, pág. 145] vs C em [v:172239]; baixar IRS [p:AD-p017-1, pág. 17] vs C em [v:193038]. AD também tem iniciativa própria de IVA de 6% na construção [i:315092] mas vota contra IVA reduzido na habitação de outros [v:172477]. O padrão é "contra a oposição, a favor do Governo" (100% nas propostas do Governo), não "contra a medida".
3. **PS vota a favor de apoios à natalidade e famílias com CH e IL**: [v:172315] (recomendação) e [v:172307] (dedução ao 3.º filho: AD, CH, PS, IL, PAN, JPP F). Contra PCP e BE nas duas.
4. **JPP abstém-se numa proposta que coincide com as suas** (quociente familiar): A em [v:172111] e F em [v:172313], com recomendações próprias [i:356931] [i:356934].
5. **PAN e JPP nunca votam F contra C** nas 40 votações listadas; as diferenças (12) são abstenções. Por isso o acordo de 75% pouco diz sobre posições.
6. **PCP vota contra a descida das taxas dos seis primeiros escalões** ([v:193035]: C AD, PCP; F CH, IL, L, JPP; A PS, BE) apesar de ter no programa descer 3 pontos aos baixos e médios [p:PCP-p036-1, pág. 36]: contra os termos do texto, não contra a ideia.

## O que os dados não deixam dizer
- **PAN-JPP**: nenhuma votação os separa com F contra C [n:matrix 75%].
- **L-BE**: uma única votação [v:172239]; **PCP-BE**: uma [v:171727]; **PS-L**, **PS-PCP**, **PS-BE**: poucas votações e quase todas dependem de abstenção do PS (52% [n:PS.votes]).
- **CH-IL**: só 5 votações os separam [v:139091] [v:139090] [v:139094] [v:171378] [v:171377]; cobrem dedução e IVA, não IRS/IRC.
- **CH-PAN**, **CH-JPP**: separados em F contra C só por [v:139092], [v:172405] (etiqueta duvidosa, ver abaixo), [v:139095], [v:139091], [v:139090] e [v:139094] (CH-JPP também [v:170695]).
- Etiquetas duvidosas: [v:172405] (direito à habitação e alojamento local) e [v:171557] (alojamento local) são matéria de regulação da habitação, não de imposto.
- Recomendações ao Governo pesam em vários padrões (ver acima): não vinculam.
- BE, PAN e JPP faltam em algumas votações; JPP não tem programa, por isso "o que quer" do JPP assenta só em iniciativas.
- IRC: BE não votou [v:139604] [v:139608] [v:139610]; sem prova do BE neste ponto.
