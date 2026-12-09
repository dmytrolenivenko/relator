# Vota tu: de 6 para 8+ (painel de 2026-12-04)

## De onde vem
- Painel de 5 testadores (Mika, Jimmy, Jessica, Magdalena, Pedro; Sonnet), 3 jogos cada, na app real (`master`, ng serve, 390 px).
- Notas médias (diversão · clareza · confiança · repetir · partilhar): Faz maioria 6,8 · A dois 6,7 · O teu percurso 6,1 ·
  Rápido e simples 5,9 · Às cegas 5,8 · Linhas vermelhas 5,7 · Dizem e fazem? 5,4.
- Verificação de partidos: 2 de 11 rondas com o resultado esperado. Um eleitor PS recebeu CH, PAN ou JPP em 1.º em todos os jogos.
- Objetivo do dono: **todos os jogos com 8+** e **o resultado previsível 9 em 10 vezes**.

## Regra que não muda (dono, 2026-12-04)
O sistema é estrito e honesto: **não se ajusta a regra para ajudar nem prejudicar nenhum partido**. Votar como tu = +1,
abster-se = 0, votar ao contrário = −1, quem propôs = ±2. Se um partido se abstém muito ou vota Sim a quase tudo, o resultado mostra isso.
O que muda: erros de contagem e **que leis se perguntam**.

## Erros encontrados (confirmados no código)
**Estado 2026-12-04:** 1–5 e 7 corrigidos em master (sem commit, funcionalidades 1.74, 664 testes passam). O 6 não era erro: os «button» e «a» sem nome eram botões dentro de secções fechadas, que o arnês de teste contou. O 4 ficou como frase extra no resultado («Ganhou o quadro, mas escolheste mais propostas do X»).

1. **A AD conta a dobrar nas cartas do Funil** (`scoring.scoreOf` + `netOf`). A AD é dois grupos (PSD + CDS-PP) e `ptsSum` soma os
   dois: numa carta a AD ganha ou perde 2, os outros 1. Prova: `scoreOf(['AD','CH'], …)` com «F|F» dá `net` 2 contra 1. Efeito na
   simulação: um eleitor Chega recebe AD em 1.º em ~80% dos jogos. Correção: o `net` de uma candidatura é a média dos seus grupos
   (o mesmo que o Percurso e o Rápido já fazem com `unitPos`). O teste `vota-tu-fair` (`funilWinner`) repete o erro e muda com ele.
2. **Faz maioria repete a mesma lei.** Quatro projetos sobre o estatuto de apátrida (PSD, L, BE, PS), votados no mesmo dia, entram
   na mesma agenda. `balancedDeck` só evita «mesmo tema e mesmo dia» na passagem estrita e larga-a na seguinte. Correção: duas leis
   do mesmo dia e do mesmo tema nunca no mesmo baralho (regra dura, em todos os jogos); menos cartas é melhor do que uma repetida.
3. **Às cegas: a pré-eliminatória é para os partidos com menos deputados** (`vota-tu-cegas.ts`, `bySeats`). BE, PAN, JPP e L jogam
   um duelo a mais para chegar aos quartos. Isto dá vantagem a quem tem mais lugares. Correção: sorteio do dia para todos, sem olhar aos lugares.
4. **Às cegas: o campeão contradiz as contas.** O campeão é o último que sobrevive ao quadro, não o partido de quem escolheste mais
   propostas («Escolheste 8: 4 da IL…», campeão JPP). Correção: o resultado diz primeiro de quem escolheste mais; o campeão fica como
   «a final».
5. **A dois: números que não batem.** «5 de 8 posições em comum» conta as iguais + as combinadas no acordo; a legenda só mostra
   «3 iguais · 1 separados». Correção: uma linha com tudo (iguais · quase · separados · sem par · combinadas no acordo).
6. **Botões sem nome** nas linhas vermelhas opcionais («Mais 3 leis»: o leitor de ecrã diz «button»), e em «O acordo» a escolha
   não fica marcada.
7. **Temas passam de um jogo para o outro sem aviso** (todos os 5 testadores). Correção: mostrar «Escolheste antes: Casa, Saúde · mudar».
- Não reproduzido: o «Ver o resultado» do Rápido que volta ao início (10 perguntas com «Não sei» na 8.ª chegam ao resultado em
  menos de 1 s). Provavelmente um toque no «Recomeçar» quando os números dos botões mudaram no arnês de teste.

## Decisão do dono (2026-12-04): leis ao acaso, NÃO adaptativas
O baralho adaptativo abaixo foi testado e **rejeitado**: escolher a lei seguinte a partir das respostas é dirigir o jogo, e isso é
mais difícil de explicar e de confiar do que «leis ao acaso dos teus temas». Os partidos são como são; quem quer um resultado mais
nítido escolhe 2 a 4 partidos. A secção fica como registo do que foi medido.

## (Rejeitado) O que dá o 9 em 10: perguntar melhor, não contar diferente
Simulação (`scratchpad`, sobre as 513 leis jogáveis): eleitores realistas de 9 partidos (respondem como o seu partido com ruído,
nunca «abstenho-me», tendência para dizer Sim), regra de pontos de hoje sem mudanças.

| Baralho | Cartas | Partido certo em 1.º | Mesmo campo (esq./dir.) em 1.º |
|---|---|---|---|
| Ao acaso | 10 | 60% | 95% |
| Equilibrado (hoje) | 10 | 59% | 97% |
| **Adaptativo** | 10 | **81%** | **99%** |
| **Adaptativo** | 15 | **89%** | **100%** |

**Adaptativo**: as primeiras 4 leis separam esquerda e direita; depois, cada lei seguinte é a que mais divide os 3 partidos que vão à
frente nesse momento (uns a favor, outros contra). A escolha não olha para nomes de partidos, só para os votos. Falha onde os partidos
votam quase igual (PS / L / BE / PCP: 71–75%), e isso é verdade, não um erro.

### A regra, testada (2026-12-04, antes de construir)
Pura, sem acaso: as mesmas respostas e as mesmas leis dão sempre a mesma lei seguinte.
1. **Abertura (4 leis):** a lei que mais divide os 9 partidos (o mínimo entre «a favor» e «contra», contando quem propôs como «a favor»).
2. **Depois:** a lei que mais divide **os que vão à frente**: todos a 2 pontos ou menos do 1.º, nunca menos de 3. Se nenhuma os divide,
   os 5 primeiros; depois todos. Desempate: mais partidos com posição, depois a mais recente, depois o id.
3. **Regras duras:** nunca uma lei já vista; no máximo 2 do mesmo proponente; nunca duas do mesmo dia e tema (só se não restar outra).
4. **Empate no fim:** até 3 leis que dividem os empatados (primeiro dos temas escolhidos, depois de qualquer tema). Se ainda empatados,
   o ecrã diz «Empate entre X e Y». Nunca escolhe um.
5. **Nunca falha:** se a regra não encontra lei, usa o baralho de hoje (`balancedDeck`); com poucas leis o jogo é mais curto e diz porquê.

Teste de esforço (eleitores simulados dos 9 partidos, 50 jogos cada, mesma regra de pontos):

| Condição | 10 leis | 15 leis | Mesmo campo |
|---|---|---|---|
| Base (todos os temas) | 84% | 89% | 97–99% |
| Eleitor cuidadoso | 97% | 99% | 100% |
| Eleitor confuso (muito ruído) | 72% | 79% | 92–96% |
| Uma resposta errada nas 3 primeiras | 82% | 92% | 96–99% |
| Legislatura nova (131 leis) | 76% | 79% | 91–92% |
| Fatias dos dados (meses ímpares/pares, 2025, 2026) | 75–84% | 82–90% | 90–100% |
| Um só tema: Casa (43) | 74% | 76% | 99–100% |
| Um só tema: Imigração (17) | 49% | 41% | 91–94% |
| Hoje (baralho equilibrado), base | 52% | — | 90% |

Limites que ficam (verdade, não erro): PS / PCP / BE / L votam quase igual (70–80%); com um só tema pequeno não há leis que os separem
(o ecrã deve dizer «poucas leis neste tema» abaixo de 30 e sugerir juntar um tema). Os eleitores simulados respondem a partir dos votos,
não do texto: a prova final é o painel humano.

Proposta:
- **Baralho adaptativo** no Rápido e simples, Linhas vermelhas e Às cegas (Percurso: atos 2–3).
- **Desempate honesto**: se os dois primeiros estão a 1 ponto ou menos, o ecrã diz «Empate entre X e Y» e oferece «+3 perguntas
  que os separam». Nunca escolhe um por eles.
- Mostrar no resultado quantas respostas contaram e quantas foram «Não»/«Sim» (Pedro: o resultado mudou com o humor).

## Para chegar a 8+ (por ordem de peso)
1. **Explicações fechadas por omissão** (4 de 5 testadores). Por omissão: a frase curta + «Na prática» (3 linhas). O resto atrás de
   «Ler mais». Tirar «Quando» quando repete «O que mudaria», tirar frases «o texto não diz…» e notas de gralhas, sem siglas nem números de
   decreto nas primeiras linhas. Corrigir «Prevé» → «Prevê», a palavra «prestação» no glossário de um apoio social, um só rótulo
   («Explicado com IA»), e «Hoje» que afirma como facto o que é opinião de quem propõe. Rever o resumo das «forças de segurança deslocadas».
2. **Os 7 erros acima** + baralho adaptativo + desempate.
3. **Encurtar**: Dizem e fazem? com 4 citações por ecrã (hoje 8, ~72 leituras) e os botões sem saltar; Às cegas sem pré-eliminatória
   (quadro de 8 por sorteio, ~7 duelos) e regras em 3 linhas; Percurso de 8 para 5 atos (decisão do dono).
4. **Por jogo**:
   - Faz maioria: «Passou / Não passou» em vez de «Travada»; dizer que travar tudo é sempre possível; agenda sem repetições.
   - Linhas vermelhas: autor escondido até ao fim; sem pontos ao vivo na final; um corte nunca por uma só carta à tangente.
   - A dois: «AD» sempre (não «PSD IL CDS-PP»), contas certas, escolha marcada no acordo.
   - Dizem e fazem?: citações vagas («mais rápido, justo e transparente») fora; «Propôs 17 leis nestes temas».

## Como medir
- Simulação de eleitores realistas no teste `vota-tu-fair` (novo): partido certo em 1.º ≥ 85%, mesmo campo ≥ 97%, com 15 cartas.
- Novo painel (5 testadores, Sonnet) depois de 1–3: alvo 8+ em cada jogo e ≥ 9 de 11 rondas certas.
