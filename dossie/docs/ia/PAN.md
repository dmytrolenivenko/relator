# PAN · dossiê interno (camada 2, IA sobre factos)

Base: `pack/PAN.json`. Números globais: 1160 votações, 959 a favor, 123 abstenções, 78 contra (`overall.votes`). Contagens "minhas" (marcadas "contagem sobre votes_split") somam só as votações divididas dos 8 temas com lista (665 únicas; "Tudo o resto" traz agora as votações por comissão).

## Em 5 linhas
1. PAN vota a favor de 83% do que vota (959 de 1160) e quase nunca contra (78), com abstenção em 123 (`overall.votes`).
2. Vota como JPP (86%), BE (78%) e L (75%); só 15% como AD, o Governo (`overall.agreement`).
3. Propõe muito: 314 iniciativas, das quais 139 rejeitadas e 54 publicadas; 311 propostas ao Orçamento, 32 aprovadas (`overall.initiatives`, `overall.budget`).
4. O que o distingue: bem-estar animal, clima e vítimas de violência doméstica nas propostas próprias [i:315040] [i:315054] [i:315034], e uma ala fiscal e familiar onde vota com CH e IL contra L e BE [v:172425] [v:172111].
5. Perante o Governo não é bloco: nas 62 propostas do Governo, 28 a favor, 23 abstenções, 11 contra (`overall.onGovernmentBills`).

## Segredos (o que não se vê à primeira)
1. **Não é um "partido de esquerda" a 100% em impostos e família.** Contagem sobre votes_split: 15 votações em que PAN votou a favor e L e BE votaram contra, sobretudo sobre impostos, família e justiça: IVA reduzido na construção de habitação própria [v:172477], tributação do arrendamento [v:139158], limites de dedução no IRS [v:172425], dependentes no quociente familiar [v:172111], oferta de creches e "liberdade de escolha" [v:171390], pulseira eletrónica [v:139717]. O inverso (PAN contra com L e BE a favor) não aparece nenhuma vez nessa contagem. No tema Impostos o acordo com PCP é só 28% e com CH 49% (`cards.impostos.agreement`).
2. **A abstenção é a arma dos impostos.** Em Impostos abstém-se 21 vezes em 81 (26%), contra 11% no total (`cards.impostos.votes`, `overall.votes`). São quase sempre cortes de CH e IL: IVA dos combustíveis [v:182882], IRC [v:139608], mais-valias imobiliárias [v:193162], contas poupança isentas [v:172472]. Contra, só 2 vezes em Impostos.
3. **Sozinho em 13 votações, a maioria abstenções**, e muitas sobre assuntos de nicho: IUC de veículos imobilizados [v:170695], IVA na construção [v:140415], IRC [v:139608], micromobilidade elétrica [v:182972], portagens das pontes de Lisboa [v:182886], lã [v:171823]. Excepção a favor sozinho: pulseira eletrónica [v:139717] (`overall.alone`).
4. **Contra raças autóctones e lã.** Em "Tudo o resto" votou contra quando quase todos votaram a favor: lã [v:171823], Dia das Raças Autóctones [v:171695], apoios às raças autóctones [v:171696] (`cards.outros.againstTheRoom`). O ficheiro só dá os títulos, não o motivo.
5. **Contra o Governo e CH em Imigração e acesso ao SNS.** Contra 11 de 31 votações em Imigração (`cards.imigracao.votes`) e contra 4 das 5 propostas do Governo nesse tema (`cards.imigracao.onGovernmentBills`): execução de regulamentos UE [v:172084], Lei da Nacionalidade [v:140043]. Mas vota a favor de "De Serviço Nacional a Serviço Mundial de Saúde" (IL), junto com AD e PS contra PCP e BE [v:193147], e contra o acesso de não residentes ao SNS de AD e CH [v:193137] [v:193136]. Padrão misto.
6. **Orçamento: 10% aprovado, mas muito desigual por tema.** 32 de 311 (`overall.budget`). Segurança 6 de 16, Filhos 4 de 30, Impostos 2 de 48, Trabalho 0 de 12 (`cards.<tema>.budget`). Segurança é o tema com melhor taxa; as propostas aprovadas tratam, entre as listadas, de corrupção e violência doméstica (`cards.seguranca.budget`).
7. **Em Reforma e idosos o PS fica longe:** acordo PAN-PS só 13% (`cards.pensoes.agreement`). PS votou contra reformas aos 65 anos ou 40 de carreira [v:172463] e contra a revisão do limite das pensões [v:172473], ambas votadas a favor pelo PAN.

## Por tema

### 🏠 Casa
- **Numa frase (≤15 palavras):** Mais rendas acessíveis e proteção a inquilinos e devedores, com incentivos fiscais a senhorios.
- **Defende:** fim da discriminação de arrendamento a quem tem animais [p:PAN-p066-2, pág. 66]; crédito bonificado a jovens 18–35 [p:PAN-p170-1, pág. 170]; IRS mais baixo a senhorios de arrendamento acessível [p:PAN-p174-3, pág. 174]; própria iniciativa de dedução de juros de crédito à habitação a todos [i:315233].
- **Faz:** 61 a favor, 10 abstenções, 9 contra em 80 votações (`cards.casa.votes`). Vota a favor de rendas e crédito: estabilidade dos contratos [v:182964], proteção de mutuários [v:182976], fim de comissões de reembolso [v:182977]. Contra a revogação do congelamento de rendas de IL [v:182962] [v:171057] e contra o regime do Governo [v:182960]. Contra a redução geral de impostos de arrendamento de CH [v:171058].
- **Diz vs faz:** vota a favor de "Baixa a tributação ao arrendamento" (IL) [v:139158] e contra "redução da taxa especial sobre rendimentos de arrendamento" (CH) [v:171058]. O programa só admite redução condicionada a arrendamento acessível [p:PAN-p174-3, pág. 174]. Os títulos aparentam opostos; o texto das propostas não está no ficheiro.
- **Linha vermelha:** acabar com o congelamento de rendas [v:182962] [v:171057] [v:140419].
- **Com quem:** acordo 84% JPP, 78% BE, 76% L, 63% PCP, 46% PS, 8% AD (`cards.casa.agreement`). Padrão de voto: oposição em bloco contra AD, CH e IL nas rendas [v:182963]. Conteúdo: o programa mistura apoio público com incentivos fiscais.
- **Pergunta que o separa:** A "IVA baixo na construção de casa própria" / B "Sem IVA baixo; só apoio público". PAN A [v:172477]; L, BE, PCP e PS B.

### 🩺 Saúde
- **Numa frase (≤15 palavras):** SNS público reforçado, com atenção a maternidade, saúde mental e profissionais.
- **Defende:** acesso universal à saúde oral no SNS [p:PAN-p114-4, pág. 114]; suplementação grátis a grávidas [p:PAN-p115-2, pág. 115]; estatuto de profissão de risco para técnicos do INEM [p:PAN-p118-3, pág. 118]; hospital central do Algarve [i:315131].
- **Faz:** 120 a favor, 5 abstenções, 6 contra em 131 votações (`cards.saude.votes`); a favor do Governo nas 3 propostas (`cards.saude.onGovernmentBills`), por exemplo [v:182902]. Contra o acesso de não residentes ao SNS [v:193136] [v:193137]. A favor de acabar com a privatização dos cuidados primários [v:171036] (rejeitada: AD, CH, PS, IL contra).
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** restringir o acesso de estrangeiros não residentes ao SNS [v:193135] [v:193136] [v:193137].
- **Com quem:** acordo 89% JPP, 83% BE, 79% L, 69% PCP, 63% CH, 56% PS, 13% AD (`cards.saude.agreement`). Padrão: vota com a esquerda em gestão pública [v:171036]. Conteúdo: as propostas próprias são sobretudo recomendações (Projeto de Resolução) a profissionais e maternidade [i:315285] [i:315044].
- **Pergunta que o separa:** A "Proibir privados nos cuidados primários" / B "Manter privados nos cuidados primários". PAN A [v:171036]; PS, CH, AD, IL B (L, BE e PCP como PAN).

### 💼 Trabalho e custo de vida
- **Numa frase (≤15 palavras):** Mais direitos no trabalho e menos peso dos preços essenciais.
- **Defende:** subsídio de doença a 100% em doença oncológica [p:PAN-p085-5, pág. 85]; majoração de IRC nas horas de trabalhador-estudante [p:PAN-p092-6, pág. 92]; carreiras e tabela salarial nas estruturas da Rede Nacional de Apo… (texto cortado no ficheiro) [p:PAN-p144-4, pág. 144]; 100% de subsídio de doença [i:315048].
- **Faz:** 118 a favor, 7 abstenções, 4 contra em 129 votações (`cards.salario.votes`). Contra o Código do Trabalho do Governo [v:172205] e a flexissegurança de IL [v:172213]. A favor de bombeiros [v:193218] [v:193219], creches [v:182990] e de controlo de preços [v:182913] [v:182911]; IVA zero no cabaz [v:182893].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** reforma do Código do Trabalho do Governo [v:172205] [v:172213] [v:140179].
- **Com quem:** acordo 94% JPP, 88% BE, 78% L, 61% PCP, 57% CH, 31% PS, 12% IL, 5% AD (`cards.salario.agreement`). Padrão de voto de oposição; propostas próprias sobre subsídio de refeição e subsídio de doença [i:315556] [i:315048]. Orçamento: 0 de 12 aprovadas (`cards.salario.budget`).
- **Pergunta que o separa:** A "Rejeitar nova lei laboral do Governo" / B "Aprovar nova lei laboral do Governo". PAN A [v:172205]; AD e IL B.

### 💶 Impostos
- **Numa frase (≤15 palavras):** Aliviar IRS e IVA de bens essenciais, sem cortes gerais a empresas.
- **Defende:** dedução de despesas de saúde de 15% para 30% [p:PAN-p126-2, pág. 126]; dedução específica a 5.248 € [p:PAN-p088-4, pág. 88]; categoria "Sustentabilidade" no IRS [p:PAN-p091-2, pág. 91]; programa de emergência fiscal [i:315232].
- **Faz:** 58 a favor, 21 abstenções, 2 contra em 81 votações (`cards.impostos.votes`). A favor do IVA zero no cabaz [v:182893] [v:182885], da dedução de juros da casa [v:182984] [v:182980], de limites de IRS [v:172425]. Abstém-se em cortes de CH/IL [v:182882] [v:139608] [v:193162]. Em propostas do Governo: 4 a favor, 5 abstenções, 0 contra em 9 votadas (`cards.impostos.onGovernmentBills`).
- **Diz vs faz:** Nada sólido. Programa e iniciativa própria vão no mesmo sentido: dedução específica de 5.248 € [p:PAN-p088-4, pág. 88] e 10,04 vezes o IAS [i:315232].
- **Linha vermelha:** sem padrão claro; só 2 votos contra em 81 (`cards.impostos.votes`).
- **Com quem:** acordo 75% JPP, 51% L e BE, 49% CH, 46% IL, 30% PS, 28% PCP, 10% AD (`cards.impostos.agreement`). Padrão: vota com CH e IL em deduções [v:172425] [v:172111] e com a esquerda no IVA do cabaz [v:182893]. Conteúdo: o programa propõe sobretudo deduções [p:PAN-p091-2, pág. 91] [p:PAN-p126-2, pág. 126].
- **Pergunta que o separa:** A "Dependentes no quociente familiar do IRS" / B "Sem quociente familiar no IRS". PAN A [v:172111]; L, BE, PCP, PS e AD B.

### 👵 Reforma e idosos
- **Numa frase (≤15 palavras):** Pensões mais altas e proteção aos idosos, sem recuo na idade de reforma.
- **Defende:** complemento solidário nunca abaixo do limiar de pobreza [p:PAN-p159-1, pág. 159]; novo escalão de atualização de pensões [p:PAN-p112-5, pág. 112]; rede pública de lares [i:315185]; carta dos direitos da pessoa idosa [i:315689].
- **Faz:** 45 a favor, 3 abstenções, 0 contra em 48 votações (`cards.pensoes.votes`). A favor de aumentos [v:172124] [v:172123], pensões mínimas [v:172470], antigos combatentes [v:182971], 65 anos ou 40 de carreira [v:172463] [v:172469]. Abstém-se em reforma da Segurança Social de IL [v:172474] e na proposta de PCP [v:172467].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** não há padrão de voto contra (0 contra).
- **Com quem:** acordo 96% JPP, 73% BE, 71% CH e L, 52% PCP, 13% PS, 8% IL, 4% AD (`cards.pensoes.agreement`). Padrão: com a oposição que propõe aumentos. Conteúdo: o PAN propõe também lares públicos [i:315185] e, no Orçamento, apoio a cuidadores informais (`cards.pensoes.budget`).
- **Pergunta que o separa:** A "Reforma aos 65 ou 40 anos de carreira" / B "Manter a idade legal de reforma atual". PAN A [v:172463]; PS, AD e IL B.

### 👨‍👩‍👧 Filhos e escola
- **Numa frase (≤15 palavras):** Creche pública, educação inclusiva e proteção das crianças.
- **Defende:** rede pública de creches até 2027 [p:PAN-p154-4, pág. 154]; creches grátis alargadas [p:PAN-p154-5, pág. 154]; psicólogo 1 por 500 estudantes no superior [p:PAN-p183-4, pág. 183]; educação inclusiva [i:315187].
- **Faz:** 148 a favor, 10 abstenções, 3 contra em 161 votações (`cards.filhos.votes`). Contra o Código do Trabalho de IL [v:172213], contra proibição de bloqueadores [v:171123] e contra a proposta de CH [v:140439]. A favor de pessoal não docente [v:182988] e de mestrados em ensino [v:182989], creches [v:182990], garantia para a infância [v:172310].
- **Diz vs faz:** Nada sólido. Nota: votou a favor de oferta de creches e "liberdade de escolha das famílias" de IL [v:171390], com o programa a falar de rede pública [p:PAN-p154-4, pág. 154]; o texto do voto não está no ficheiro.
- **Linha vermelha:** mexer no Código do Trabalho (parentalidade, flexibilidade) [v:172213] [v:172214].
- **Com quem:** acordo 94% JPP, 86% BE, 79% L, 66% PCP, 46% CH, 45% PS, 40% IL, 6% AD (`cards.filhos.agreement`). Padrão de voto: com quem pede mais meios [v:182990]. Conteúdo: as propostas próprias são de inclusão e saúde (surdez, parentalidade) [i:315188] [i:315133].
- **Pergunta que o separa:** A "Creche com liberdade de escolha das famílias" / B "Só rede pública de creches". PAN A [v:171390]; L, BE, PCP e PS B.

### 🛡️ Segurança e justiça
- **Numa frase (≤15 palavras):** Proteger vítimas, reforçar polícias e justiça, sem mais armas nem presunções.
- **Defende:** equipas multidisciplinares para vítimas [p:PAN-p141-4, pág. 141]; bodycams e meios de esquadras [p:PAN-p108-5, pág. 108]; crimes sexuais como crimes públicos [i:315047]; apoio a vítimas de violência doméstica [i:315034].
- **Faz:** 63 a favor, 5 abstenções, 10 contra em 78 votações (`cards.seguranca.votes`). A favor de 7 das 9 propostas do Governo (`cards.seguranca.onGovernmentBills`): diretivas [v:172587] [v:172581]. Contra normas de CH: presunção de licitude [v:171797], armas de fogo [v:170794], sanções acessórias [v:171707]. Contra o CPP do Governo [v:170771].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** alargar a licitude do uso de armas pelas forças de segurança [v:171797] [v:170794].
- **Com quem:** acordo 84% JPP, 73% BE, 68% L, 55% PS, 53% PCP, 45% CH, 39% IL, 30% AD (`cards.seguranca.agreement`). É o tema onde o AD está mais perto. Padrão de voto: partilha o sim a diretivas com AD e PS [v:172587].
- **Pergunta que o separa:** A "Reforçar crimes de ódio no Código Penal" / B "Não mexer nos crimes de ódio". PAN A [v:172141] [v:172140]; AD, CH e IL B.

### 🌍 Imigração
- **Numa frase (≤15 palavras):** Regularizar e integrar imigrantes, sem detenção de menores nem deportação em curso.
- **Defende:** não deportação com processo pendente [p:PAN-p256-3, pág. 256]; português língua não materna [p:PAN-p256-5, pág. 256]; bolsa de intérpretes [p:PAN-p256-1, pág. 256]; estatuto de refugiado climático [i:315892].
- **Faz:** 17 a favor, 3 abstenções, 11 contra em 31 votações (`cards.imigracao.votes`). Contra 4 das 5 propostas do Governo [v:172084] [v:140043]; abstém-se numa [v:172083]. A favor de proibir a detenção de menores [v:172104] e de vulneráveis [v:172641]. Estatuto do apátrida [v:140394].
- **Diz vs faz:** Nada sólido.
- **Linha vermelha:** restringir apoios sociais ou SNS a estrangeiros [v:171030] [v:193135].
- **Com quem:** acordo 87% BE, 84% L, 80% JPP, 74% PS, 71% PCP, 42% IL, 29% AD, 6% CH (`cards.imigracao.agreement`). Padrão: contra CH e Governo. Conteúdo: o programa foca-se em integração e regularização [p:PAN-p256-4, pág. 256] [p:PAN-p257-3, pág. 257].
- **Pergunta que o separa:** A "Proibir detenção de menores na fronteira" / B "Manter detenção de menores na fronteira". PAN A [v:172104]; AD e CH B.

### 🗂️ Tudo o resto
- **Numa frase (≤15 palavras):** Animais, clima, floresta e transparência; contra o IL e o CH em clima e Lusa.
- **Defende:** (a) animais e floresta: proteção penal dos animais [i:315040]; abolir a pesca de arrasto [p:PAN-p038-5, pág. 38]; 20 000 ha de floresta por ano [p:PAN-p046-4, pág. 46]; manter a proteção do lobo [p:PAN-p079-3, pág. 79]; IVA dos espetáculos tauromáquicos de 6% para 23% [p:PAN-p068-4, pág. 68]. (b) clima: orçamento de carbono 2026–2030 [i:315055]; fim dos subsídios fósseis até 2030 [i:315054]; antecipar metas de emissões da pecuária [p:PAN-p051-4, pág. 51]. (c) Estado, cultura e defesa: 1% do OE para a Cultura [p:PAN-p235-1, pág. 235]; imposto de 3% às gigantes tecnológicas [p:PAN-p237-2, pág. 237]; iniciativas de cidadãos com 15 mil subscritores [p:PAN-p224-6, pág. 224]; defesa sem comprometer o Estado social [p:PAN-p250-2, pág. 250]; regulação do lobbying, já publicada [i:315168].
- **Faz:** 406 a favor, 67 abstenções, 39 contra em 512 votações (`votes`). Por comissão (`votes_byCommittee`):
  - *Agricultura e Pescas* (51): F 36, A 8, C 7. F a proteção de animais de companhia [v:193214] [v:171898], a sapadores e vigilantes da natureza [v:139643] [v:139644]. C a "raças autóctones" e lã: Dia Nacional das Raças Autóctones [v:171695], apoios às raças [v:171696], fileira da lã [v:171823] [v:171824]; C a critérios do IL para equídeos [v:172235]. F, com o CH, à proibição da venda de madeira ardida [v:139711] [v:139713].
  - *Cultura, Comunicação, Juventude e Desporto* (31): F 26, C 4, A 1. F aos estatutos públicos da Lusa [v:193140] [v:193141]; C ao "mais independência para a Lusa" do IL [v:193138], à auditoria à RTP do CH [v:182916], ao Estatuto do Mecenato do CH [v:170976] e a mais transparência do IL [v:182915]; abstém-se numa proposta do AD sobre media [v:182921].
  - *Ambiente e Energia* (15): F 13, C 2. F a comunidades de energia e à Lei de Bases do Clima [v:172148] [v:171047] [v:160619]; C à alteração do IL à Lei de Bases do Clima [v:171253] e ao estudo do CH [v:171048].
  - *Transparência* (11) e *Reforma do Estado e Poder Local* (18): F à regulação do lobbying de CH, AD e IL [v:139167] [v:139169] [v:139166]; abstém-se nos Orçamentos do Estado 2026 e 2027 [v:139999] [v:193246] e no fim da subvenção vitalícia do CH [v:172426]; F a limitar subvenções (PCP) [v:172466]; C à lei do Governo que revoga a Lei n.º 98/97 [v:171852].
  - *Defesa Nacional* (6): A 4, F 2. Abstém-se em propostas do CH e do PS, incluindo a Reserva Voluntária das Forças Armadas [v:171701] [v:171918] [v:171919] [v:171700]; F à gratuitidade de transportes a antigos combatentes [v:171893].
  - Das 31 propostas do Governo votadas: 13 a favor, 15 abstenções, 3 contra (`onGovernmentBills`). Sozinho em 9 votações, quase todas abstenções ou contra de nicho [v:182972] [v:182886] [v:172235] [v:171885]. Orçamento: 178 propostas, 14 aprovadas (`budget`).
- **Diz vs faz:** Coerente em clima e animais: programa e votos apontam ao mesmo lado [p:PAN-p051-4, pág. 51] [v:171253]. Ponto por explicar: C ao Dia das Raças Autóctones e à lã [v:171695] [v:171823], contra a maioria (no Dia, só o PAN votou contra); o ficheiro só dá os títulos. Pode ligar-se à pecuária [p:PAN-p051-4, pág. 51], mas os dados não o provam.
- **Linha vermelha:** enfraquecer a Lei de Bases do Clima [v:171253] (C: todos menos CH e IL).
- **Com quem:** acordo 84% JPP, 76% BE, 75% L, 61% PS, 48% PCP, 44% CH, 34% IL, 19% AD (`agreement`). Padrão de voto, não conteúdo. Em clima e Lusa vota com L, BE, PCP e JPP; com CH na madeira ardida [v:139711].
- **Pergunta que o separa:** A "Lusa com estatutos públicos próprios" / B "Sem esses estatutos". PAN A [v:193141] (F: PS, L, PCP, BE, PAN, JPP; C: AD, CH, IL).

## Confiança
- **Etiquetas de tema fracas:** os temas vêm de regras de palavras. "Tudo o resto" tem 512 votações; já há votações por comissão e frases de programa, mas a etiqueta por comissão não prova o assunto.
- **Efeito oposição:** o acordo alto com JPP, BE e L mede voto, não ideologia. As diferenças de conteúdo (impostos, família) vêm de votos específicos e podem ter razões de texto que o título não mostra.
- **Muitas iniciativas são recomendações:** Projetos de Resolução não são leis. Boa parte do que "passa" (54 publicadas) são recomendações [i:315282] [i:315288], por isso não equivale a lei.
- **Votações excluídas:** duas votações (172594 e 139053) foram retiradas dos dados por serem de procedimento ou texto substituído; os totais globais do início podem ter sido calculados antes dessa exclusão.
- **Títulos cortados:** alguns títulos de votações vêm truncados (por exemplo [v:139717], [v:139158]); não deduzi o conteúdo além do título.
- **Poucos votos em Imigração (31) e Reforma (48):** padrões frágeis; a contagem de 15 votações "PAN a favor, L e BE contra" cobre só 8 temas.
