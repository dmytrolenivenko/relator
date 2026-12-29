# Retrato · AD (PSD + CDS-PP)

_91 deputados · é o Governo · números de `metricas.json` (sem IA) e leitura de `ia/AD.md` (IA sobre factos, cada frase com prova) · gerado 2026-12-29_

## Em 5 linhas

1. É o partido do Governo: vota a favor de todas as propostas do Governo (68 em 68) e de quase todas as suas próprias (61 a favor, 4 abstenções em 65). `overall.onGovernmentBills`, `overall.onOwnBills`
2. Nas 1185 votações divididas vota a favor em 209, abstém-se em 181 e vota contra em 795 (67%). `overall.votes`
3. Nos 8 temas com lista de votações, vota contra 554 de 686 propostas da oposição (81%), a favor de 34 e abstém-se em 98. Pelas listas `votes_split`.
4. Vota mais vezes como a IL (48%) e o CH (30%) do que como o PS (27%); com PAN e JPP só 15%. `overall.agreement` (padrão de voto, não prova de ideologia: ver Confiança).
5. O que o distingue: propõe sobretudo recomendações (64 de 93 iniciativas próprias nos cartões são Projetos de Resolução) e ganha no Orçamento (126 de 148 propostas de alteração aprovadas). `overall.budget`

## Os números

| métrica | valor | lugar entre 9 (do mais alto ao mais baixo) |
|---|---:|---:|
| Vota a favor | 17.6% | 9.º |
| Abstém-se | 15.3% | 6.º |
| Fica do lado que ganha | 89.4% | 1.º |
| Voto decisivo | 73.2% | 1.º |
| Apoia propostas do Governo | 100% | 1.º |
| Sozinho num lado | 26.3% | 1.º |
| Vota como os outros (média) | 23.7% | 9.º |
| Apoio dos outros às suas propostas | 59% | 3.º |
| Iniciativas próprias aprovadas | 99% | 1.º |
| Propostas ao Orçamento aprovadas | 85.1% | 1.º |
| Iniciativas por deputado | 1.6 | 9.º |
| Propostas ao Orçamento por deputado | 1.6 | 9.º |
| Votações com deputados a votar diferente | 9 | 2.º |

- **Vota mais como:** IL 48%, CH 30%, PS 27% · **menos como:** JPP 15%, PAN 15%, BE 17%
- **Onde está num extremo:** Vota a favor 17.6% (9.º) · Fica do lado que ganha 89.4% (1.º) · Voto decisivo 73.2% (1.º) · Apoia propostas do Governo 100% (1.º) · Sozinho num lado 26.3% (1.º) · Vota como os outros (média) 23.7% (9.º) · Iniciativas próprias aprovadas 99% (1.º) · Propostas ao Orçamento aprovadas 85.1% (1.º) · Iniciativas por deputado 1.6 (9.º) · Propostas ao Orçamento por deputado 1.6 (9.º)

## Tema a tema

| tema | numa frase | a favor | apoia o Governo | decisivo | vota mais como |
|---|---|---:|---:|---:|---|
| 🏠 Casa | Mais casas por mais oferta e menos impostos; não limita rendas por lei. | 7.5% | 100% | 80% | IL 50% |
| 🩺 Saúde | Reforçar o SNS com privados e sociais; manter taxas moderadoras. | 14.7% | 100% | 65.1% | IL 40% |
| 💶 Trabalho e custo de vida | Salários sobem por acordo e concorrência; não tabela preços nem baixa IVA por lei. | 5.4% | 100% | 82.8% | IL 69% |
| 🧾 Impostos | Baixar IRS e IVA, mas só pelas mãos do Governo. | 15.6% | 100% | 85.6% | PCP 34% |
| 👵 Reforma e idosos | Subir as pensões mais baixas pela fórmula; não por aumentos extra. | 5.4% | 100% | 92.9% | IL 70% |
| 👶 Filhos e escola | Pré-escolar universal e mais ordem na escola; menos apoios novos às famílias. | 9.9% | 100% | 75.8% | IL 36% |
| 🛡️ Segurança e justiça | Mais polícia visível e vigilância; contra novas leis sobre crimes de ódio. | 28.6% | 100% | 76.6% | IL 53% |
| 🌍 Imigração | Imigração regulada, com visto e fronteira forte; sem referendo nem cortes sociais. | 41.2% | 100% | 97.1% | CH 47% |
| 📁 Tudo o resto | Apoia o Governo em tudo; contra regionalização, RTP e Lusa da oposição, e apoios de calamidade. | 22.5% | 100% | 66.9% | IL 48% |

## Onde põe as palavras e onde põe o trabalho

_% do total do próprio partido: programa eleitoral · iniciativas no Parlamento · propostas ao Orçamento_

- 🏠 Casa: 3.2% · 1.4% · 4.1%
- 🩺 Saúde: 6.5% · 9.5% · 14.2%
- 💶 Trabalho e custo de vida: 6.8% · 5.4% · 2.7%
- 🧾 Impostos: 1.6% · 3.4% · 15.5%
- 👵 Reforma e idosos: 2.8% · 2% · 2%
- 👶 Filhos e escola: 8.1% · 12.2% · 3.4%
- 🛡️ Segurança e justiça: 9.1% · 5.4% · 0.7%
- 🌍 Imigração: 2% · 1.4% · 0%
- 📁 Tudo o resto: 63.8% · 64.2% · 62.2%

## Padrões que só se veem tema a tema

_Encontrados por regra: num tema, o partido afasta-se 25 pontos ou mais do seu próprio valor geral, ou muda o partido com quem mais vota._

- 🧾 Impostos: vota mais como PCP 34% (no geral: IL 48%)
- 🌍 Imigração: vota mais como CH 47% (no geral: IL 48%)

## O que não se vê à primeira (do dossiê)

1. **Governo 100%, oposição 19%.** 68/68 a favor nas propostas do Governo `overall.onGovernmentBills`; nas de oposição, só 34 de 686 a favor (5%). Em muitos temas a mesma área é aceite se vier do Governo e recusada se vier da oposição (ex.: arrendamento: a favor da autorização ao Governo [v:182960], contra a revogação do congelamento de rendas da IL [v:182962] e [v:171057]). É padrão de voto, não prova de motivo.
2. **Vencido 61 vezes.** Em 61 votações votou contra e a proposta passou na mesma (autores: PS 13, CH 12, L 11, PAN 7, BE 7, JPP 4, PCP 4, IL 2). Exemplos: [v:172310] (Complemento Garantia para a Infância, PS: aprovado com todos os outros oito partidos a favor e só a AD contra), [v:193052] (pensões, BE: aprovado com AD e IL contra), [v:193161] e [v:193165] (mais-valias: AD sozinha contra).
3. **Sozinha contra, muitas vezes.** Em 188 das 554 votações contra, a AD é o único partido do lado do não. Exemplos: bombeiros profissionais [v:193215], [v:193218], [v:193219], [v:193220]; nomeações em hospitais [v:171043]; valorização da PSP [v:171802].
4. **Zero abstenções em Impostos, muitas em Saúde e Filhos.** Em Impostos: 14 a favor, 0 abstenções, 76 contra. Em Saúde: 40 abstenções em 130; em Filhos: 20 em 161. As abstenções concentram-se em recomendações de CH, PAN, JPP e L, quase todas aprovadas (ex.: [v:182908], [v:172014], [v:193158]).
5. **Programa de impostos vs votos.** O programa promete cortar o IRS em 2 mil milhões [p:AD-p204-2, pág. 204] e criar contas-poupança isentas [p:AD-p221-1, pág. 221]. Votou contra os cortes de IRS de IL [v:193038], L [v:193035] e CH [v:193034], e contra as contas-poupança da IL [v:172472]. A AD vota a favor de 12 em 12 propostas fiscais do Governo (cartão Impostos), por isso a leitura certa é "só pelo Governo", não "contra baixar impostos".
6. **Pensões: programa condicional, voto contra.** O programa assume "suplemento extraordinário" só "na medida em que a execução orçamental do ano permita" [p:AD-p147-7, pág. 147]. Votou contra o aumento por incorporação do suplemento [v:193052] (aprovado) e contra todos os aumentos intercalares/suplementares da lista (ex.: [v:193048], [v:193051], [v:193050]). No Orçamento, as 3 propostas de pensões foram todas aprovadas (cartão Pensões, `budget`).
7. **Aliada do CH em dois pontos, opositora noutros.** Juntas, sós contra todos, no acesso de estrangeiros não residentes ao SNS ([v:193136], [v:193137]) e nos bloqueadores da puberdade ([v:171123]). Mas votou contra o CH no referendo à imigração [v:193045], nos apoios sociais a estrangeiros [v:171030] (CH sozinho a favor) e nas leis dos apátridas votou a favor com quase todos, contra só o CH ([v:140392], [v:140393], [v:140394]).
8. **A iniciativa própria é maioritariamente recomendação.** Dos 93 itens próprios nos cartões, 64 são Projetos de Resolução e 29 Projetos de Lei (contagem sem repetidos). Entre as leis próprias, o crime de ocupação de imóveis está "Publicada" [i:315269]; a lei sobre gravidez e parto foi rejeitada com só a AD a favor [v:139199].

## A pergunta que o separa, tema a tema (do dossiê)

- 🏠 "Regular o alojamento local" vs "Deixar o mercado decidir". Provas: [v:171557] (contra AD, IL; a favor PS, L, BE, PAN, JPP), [v:171556] (contra AD, CH, IL; a favor PS, L, PCP, BE, PAN, JPP).
- 🩺 "Regular o SNS para não residentes" vs "Manter o acesso como está". Provas: [v:193136], [v:193137] (a favor AD e CH).
- 💶 "Alterar o Código do Trabalho" vs "Mais direitos nos contratos". Provas: [v:172205] (a favor AD, IL; contra CH, PS, L, PCP, BE, PAN, JPP), [v:172215] (contra AD, CH, IL).
- 🧾 "Baixar o IRS já" vs "Só no Orçamento do Governo". Provas: [v:193038] (a favor CH, IL, JPP; contra AD, PS, PCP, BE), [v:193035] (a favor CH, IL, L, JPP; contra AD, PCP).
- 👵 "Aumento de pensões extra" vs "Só a fórmula e o Orçamento". Provas: [v:193052] (a favor CH, PS, L, PCP, BE, JPP; contra AD, IL), [v:193048].
- 👶 "Reforçar o complemento da infância" vs "Não reforçar agora". Prova: [v:172310] (a favor os outros oito partidos; contra só a AD).
- 🛡️ "Reforçar o Código Penal contra o ódio" vs "Mantê-lo, só reportar". Provas: [v:172141] (a favor PS, L, PCP, BE, PAN, JPP; contra AD, CH, IL).
- 🌍 "Critérios sociais mais duros a estrangeiros" vs "Mesmos critérios para residentes". Prova: [v:171030] (a favor só o CH; contra todos os outros, incluindo a AD).
- 📁 "Avançar com a regionalização" vs "Não avançar". Provas: [v:172293] (a favor L, PCP, BE, PAN, JPP; contra AD, CH), [v:172297] (a favor PS, IL, L, BE, PAN, JPP; contra AD, CH).
