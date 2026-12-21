# Curadoria das frases dos programas: o que «O que defendem» e os jogos mostram

**Aplicada a 2026-12-18**, a pedido do dono: «O que defendem», «Dizem e fazem?» e o Percurso já tiram as frases destas camadas. Afinada no mesmo dia depois de um teste com cinco jogadores (ver [Depois do teste](#depois-do-teste-2026-12-18)).
Continua a [auditoria das frases](frases-programas-auditoria-2026-12-18.md) e usa o nível **suave** recomendado lá.

- Script: `tools/programas/curadoria-frases.mjs` (reproduz todos os números abaixo)
- Leitura humana: `tools/programas/curadoria-escolhas.json`
- O que os geradores leem: `tools/programas/curadoria-camadas.json` (gerado, versionado)
- Página de revisão: [docs/prototipos/curadoria-grelha.html](prototipos/curadoria-grelha.html)

## Em resumo

Os programas têm 9 035 frases. Ninguém lê 9 000 frases, e o tamanho de um programa não diz nada sobre o peso do partido: o PAN tem 1 303 e o L 1 712. Por isso: **três camadas, feitas das mesmas frases, palavra por palavra**.

| Camada | Onde aparece | O que entra | Frases |
|---|---|---|---:|
| 1 · Arquivo | «Todas» | todas, como antes | 9 035 |
| 2 · O que defendem | «Principais», a página por omissão | as 4 melhores por partido e tópico (8 nos tópicos de «A tua vida»), mais 3 «Outras» por partido e tema | **3 733** |
| 3 · Jogos | «Dizem e fazem?», Percurso | só os tópicos dos jogos; frases limpas e curtas; 3 por partido e tópico (5 em «A tua vida») | **1 030** |
| └ Grelha | a 1.ª de cada célula | 1 frase por partido e tópico, 51 tópicos × 8 partidos | **392** de 408 células |

| Partido | Arquivo | Suave | O que defendem | % do arquivo | Jogos | Grelha |
|---|---:|---:|---:|---:|---:|---:|
| AD | 1217 | 1123 | 494 | 41 % | 153 | 51 |
| PS | 1392 | 1314 | 548 | 39 % | 145 | 51 |
| CH | 991 | 892 | 427 | 43 % | 124 | 49 |
| IL | 629 | 527 | 314 | 50 % | 86 | 45 |
| L | 1712 | 1488 | 534 | 31 % | 144 | 50 |
| PCP | 605 | 492 | 308 | 51 % | 101 | 49 |
| BE | 884 | 799 | 403 | 46 % | 131 | 47 |
| PAN | 1303 | 1156 | 493 | 38 % | 146 | 50 |
| ADN | 302 | 278 | 212 | 70 % | — | — |
| **Total** | **9035** | **8069** | **3733** | **41 %** | **1030** | **392** |

O teto por tópico iguala os partidos sem os cortar à força. O PAN já não pode encher um tópico com 40 frases. Um partido só mostra mais no total se escrever sobre mais tópicos. Os programas grandes perdem mais (L −69 %, PAN −62 %) e os pequenos menos (ADN −30 %), porque já tinham poucas frases por tópico.

## Como se escolhe «a mais importante»

Primeiro passam as regras da auditoria (nível suave). Depois, cada frase recebe uma nota feita só de sinais que o código verifica:

| Sinal | Pontos | Porquê | Frases suaves com o sinal → escolhidas |
|---|---:|---|---:|
| `repete`: o partido escreveu a promessa mais de uma vez (R2 + R9 da auditoria) | +3 | o que se repete é prioridade do próprio partido | 123 → 114 |
| `resumo`: está na secção-resumo do programa (AD «Medidas emblemáticas», PS «Opções de Política», PCP «Compromisso Eleitoral», BE «Fazer o que nunca foi feito», CH «As nossas prioridades») | +2 | são as bandeiras que o partido pôs à frente | 53 → 46 |
| `valores`: números com unidade (€, %, anos, horas…), até 2 | +2 cada | é concreta e verificável | 467 → 388 |
| `acao`: abre com um verbo de ação (criar, abolir, baixar, isentar…) | +1 | diz o que muda | 1119 → 802 |
| `inteira`: começa com maiúscula | +0,5 | lê-se sozinha | |
| `remete`: não se lê sozinha (ver abaixo) | −4 | começa a meio, aponta para a frase anterior ou só anuncia | 908 → 197 |
| `naoEstrito`: falha o nível estrito da auditoria | −2 | menos limpa | 1881 → 429 |
| `estuda`: só promete estudar ou avaliar | −3 | promessa vaga | 133 → 23 |
| `longa`: mais de 35 palavras | −1 | | 414 → 124 |

**`remete`** (desde o teste de 2026-12-18) apanha, no texto que a página mostra:
- uma frase que começa a meio: por artigo, preposição ou conjunção em minúscula («e que há isenção…», «ou com a reformulação…», «a promoção de…») ou por gerúndio («criando…», «renegociando…»);
- uma frase que aponta para a anterior: «Para concretizar esta redução…», «Assim,…», «desta medida…», «esta revogação…»;
- uma frase que só anuncia: «A Iniciativa Liberal propõe, assim, …».

Uma lista em minúsculas que começa por um verbo («criar…», «reforçar…») lê-se sozinha e não é apanhada. Sem esta exceção, o sinal batia sobretudo no L e no PCP, que escrevem assim.

**Encaixe no tópico, por célula.** As palavras do tópico (as mesmas de `defendem.json` que a página usa) dão +1 por cada uma na frase, até +2. Uma palavra do tópico nas 10 primeiras palavras da frase dá +1 (`cedo`): a frase é sobre o tópico, não o refere de passagem. Ser o 1.º tópico da frase dá +1. Sem nenhuma palavra do tópico dá −2: a frase só lá está pelo contexto. Sem este encaixe, a auditoria aos plásticos do PAN ganhava o tópico «SNS».

Empate: a primeira no programa.

Os sinais `resumo` e `repete` não favorecem nenhum partido na comparação entre partidos. Só ordenam as frases **dentro** de cada partido, porque o teto é por partido e tópico.

**A frase que abre** (`lider`, 1 140 células). É a 1.ª frase que se lê de cada partido em cada tópico de «O que defendem»; marca-se em `defendem.json` com `k`. É a melhor da célula que se lê sozinha e tem uma palavra do tópico. Se nenhuma tem as duas coisas, abre a melhor que se lê sozinha. Nos tópicos dos jogos é a frase da grelha, desde que se leia sozinha; se não, abre a melhor frase inteira, e o jogo fica com a da grelha. As outras frases do partido seguem por nota (`n`) e depois pela página. Ficam 26 aberturas que começam a meio: quase todas de partidos sem outra frase no tópico (p. ex. a única do PCP sobre preços da energia).

## Camada 2 · O que defendem

- **4 por partido e tópico, 8 nos 14 tópicos de «A tua vida».** Casa, saúde, salário, impostos, pensões, filhos, segurança e imigração são onde as pessoas comparam, por isso têm mais espaço.
- **Frases sem tópico** (1 305 das limpas): ficam numa linha «Outras» do tema, com as **3 melhores** por partido e tema (316). Sem isto, perdiam-se de vez.
- **Tudo o que está num jogo também está aqui** (+133). Quem joga e depois vai ver o partido encontra a frase.

Tamanhos testados antes das regras de abertura (escolhido: **4 / 8 / 3**; hoje dá 3 733):

| Teto (tópico / vida / outras) | Total | Maior | Menor |
|---|---:|---|---|
| 3 / 5 / 3 | 2 800 | PS 385 | ADN 178 |
| **4 / 8 / 3** | **3 438** (+160 dos jogos = 3 758) | PS 555 | ADN 213 |
| 5 / 10 / 4 | 3 966 | PS 567 | ADN 223 |
| 6 / 12 / 5 | 4 427 | PS 642 | ADN 239 |

Para mudar, basta `CURADORIA_CAPS=5,10,4 node tools/programas/curadoria-frases.mjs`.

Por tema:

| Tema | AD | PS | CH | IL | L | PCP | BE | PAN | ADN |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| saude | 51 | 48 | 36 | 21 | 63 | 29 | 44 | 44 | 14 |
| trabalho | 44 | 69 | 44 | 23 | 52 | 48 | 48 | 52 | 19 |
| educacao | 55 | 49 | 42 | 30 | 57 | 36 | 45 | 54 | 14 |
| cultura | 26 | 34 | 24 | 23 | 49 | 24 | 33 | 26 | 15 |
| economia | 22 | 35 | 15 | 15 | 21 | 15 | 2 | 7 | 8 |
| habitacao | 37 | 50 | 46 | 34 | 58 | 32 | 48 | 47 | 27 |
| agricultura | 33 | 39 | 19 | 19 | 37 | 10 | 29 | 29 | 18 |
| defesa | 24 | 23 | 17 | 11 | 14 | 9 | 6 | 11 | 8 |
| justica | 70 | 57 | 64 | 35 | 58 | 38 | 50 | 68 | 38 |
| ambiente | 46 | 46 | 35 | 38 | 45 | 11 | 35 | 60 | 9 |
| financas | 34 | 34 | 40 | 37 | 35 | 34 | 39 | 48 | 23 |
| externos | 36 | 38 | 26 | 10 | 28 | 18 | 14 | 28 | 9 |
| reforma | 16 | 26 | 19 | 18 | 17 | 4 | 10 | 19 | 10 |

## Camada 3 · Jogos

**Tópicos (51).**
- Os 14 de «A tua vida» (`vida.ts`).
- Em cada uma das 13 áreas do Parlamento, os 3 tópicos que mais partidos cobrem (pelo menos 6 dos 8).
- «Corrupção» entra sempre, porque é assunto quente em `defendem.json`.

A Defesa só tem um tópico com 6 partidos (ciberdefesa).

**Frases.**
- Limpas nos dois níveis da auditoria.
- Com 22 palavras no máximo (`PLAY_MAX_WORDS`).
- Sem o nome do partido, que daria a resposta.
- Sem «estuda».
- Até 3 por partido e tópico, 5 nos de «A tua vida». O ADN fica de fora, como hoje (`NOT_IN_GAMES`).

**Reservas.** Uma célula vazia não quer dizer que o partido não tenha posição. Por isso, por esta ordem:
1. a melhor frase do nível suave com 22 palavras ou menos (12 frases, a amarelo na página);
2. a melhor com até 35 palavras, o limite das cartas (22, a laranja).

Exemplos: o PS sobre pensões («Rejeitar quaisquer tentativas de privatização…», 24 palavras) e o PS sobre o pré-escolar (30 palavras).

**Nos duelos** (`ideias-frases.json`, `curatePlay` em `game-cards.mjs`): 998 frases dos jogos, mais 43 das melhores de «O que defendem» para cada partido chegar a 6 por tema. Ligar isto aos jogos foi escolher, não reescrever.

### Grelha: 1 frase por partido e tópico

A 1.ª frase de cada célula. Lê-se como uma tabela: tópicos nas linhas, partidos nas colunas. Todas as frases de uma linha respondem à mesma pergunta. Por exemplo:

| Salário mínimo (`trabalho.salarios`) | |
|---|---|
| AD | Aumentar o salário mínimo nacional para cerca de 1.100 euros, em 2029 |
| PS | Aumentar o salário mínimo em pelo menos €60 por ano, atingindo um aumento de, no mínimo, €240 para €1.110 em 2029 |
| CH | Aumentar o salário mínimo nacional para 1.000 euros até 2026 e 1150 euros até 2029 |
| L | um compromisso de subida do Salário Mínimo Nacional (SMN) ao longo da legislatura até aos 1250 euros, em 2029 |
| PCP | Impõe-se o aumento geral dos salários de 15% (mínimo de 150 euros) no imediato |

**Células vazias (16), verdadeiras:** o partido não tem nenhuma frase que caiba no jogo nesse tópico. No jogo, mostram «Sem proposta».

- IL: urgências, pensões, pré-escolar, preços da energia, compra de casa, multilateral
- BE: preços da energia, fundos, inovação agrícola, ciberdefesa
- CH: consumidores, multilateral
- PCP: inovação agrícola, administração pública
- PAN: preços da energia
- L: ciberdefesa

O PS sobre o IRS já tem frase («Devolver 50% do IVA dos veículos elétricos ou híbridos plug-in…»): a auditoria deixou de partir «plug-in» como palavra cortada (lista `COMPOUNDS` em `audit-frases.mjs`). É a única frase do PS sobre IRS que cabe; os jogadores notaram que não é sobre as taxas.

## A leitura (o que uma pessoa mudou)

Foram lidas as 392 escolhas da grelha. Dos dois tipos de mudança, nenhum reescreve uma frase.

**33 trocas** (`swaps`). Na mesma célula, outra frase do partido passa à frente, sobretudo quando a 1.ª é de outro tópico. Exemplos:
- AD, IRS: «Aumentar a consignação… para 1,5 %» → «Redução do IRS para todos, com redução das taxas, especialmente para a classe média».
- PAN, pensões: uma dedução de IRS → «Garantir que o valor de referência do Complemento Solidário para Idosos nunca é inferior ao valor do limiar de pobreza».
- CH, imigração: os relatórios anuais → «Assegurar que os imigrantes que entram em Portugal tenham contrato de trabalho».

**14 saídas** (`out`). Ficam no arquivo e não aparecem por omissão em lado nenhum:

| Motivo | Frases |
|---|---|
| Palavra colada ou partida da fonte («aautonomia», «pro porcional», «de signação») | 3 |
| Frase cortada a meio («…ambulâncias do INEM nos grandes») | 1 |
| Aponta para uma frase anterior («desta prestação social») | 2 |
| Falta-lhe o contexto do título («as assinaturas necessárias», para quê?) | 2 |
| Linhas de tabela (escalões do imposto sobre fortunas do BE) | 4 |
| Texto partido na página, que a reparação da auditoria não corrige (as reparações não estão nos ficheiros congelados) | 2 |

Estas 14 mostram falhas das regras R1 e R3 da auditoria. Ficam como casos de teste se as regras forem afinadas.

## Como está ligado

- `defendem-data.mjs` lê `curadoria-camadas.json` e marca cada frase de `defendem.json`: `c: 2` («Principais»), `c: 3` (também nos jogos), `k` (os tópicos em que abre) e `n` (a nota). Pára se o ficheiro das camadas nomear uma frase que não existe.
- **«O que defendem»** mostra «Principais» por omissão, com o interruptor «Principais / Todas +N» (`?todas=1`). Por baixo, uma linha diz como se escolheram. Cada partido mostra «7 de 9 frases» quando há mais em «Todas»: uma lista curta é do programa, não do filtro.
- **«Dizem e fazem?»** tira as frases da camada 3 (`curatedPool` em `claras-rules.ts`); se um partido não tiver nenhuma, da camada 2; nunca do arquivo.
- **Percurso, «O que prometem»**: a frase que abre o partido no tópico primeiro; depois as dos jogos, ou as de «O que defendem» (`percurso-prometem.ts`). O dossiê (`promisesOf`) só usa frases das camadas 2 e 3.
- **Pesquisa** (`searchTiers` em `defendem.ts`):
  - procura palavras inteiras, a partir do começo de cada palavra («pensões» não encontra «PENSAARP» nem «Reformular»);
  - singular e plural valem o mesmo; palavras de 3 letras (IRS, IRC, SNS, IVA) só se encontram a si mesmas;
  - primeiro as frases com a própria palavra; as que só têm uma palavra da mesma família (`SYNONYMS`) ficam atrás de «+N com palavras da mesma família»;
  - procura nas frases à vista; «+N em «Todas»» alarga.
  - Antes, «IRS» e «IRC» davam as mesmas 2 459 frases; agora dão 57 e 18 nas principais.

Para voltar a gerar, por esta ordem (não corre em `run.mjs`):

```
node tools/programas/curadoria-frases.mjs --write
node tools/programas/defendem-data.mjs
node tools/programas/game-cards.mjs
```

## Depois do teste (2026-12-18)

Cinco jogadores (Pedro, Mika, Jessica, Jimmy, Magdalena) jogaram a versão ligada, num ecrã de 390 px. Nenhum chegou ao resultado de um jogo: o simulador de toques falhou depois das primeiras rondas. Este teste é sobre as frases e os ecrãs, não sobre a pontuação.

**O que acharam bem.** A quantidade (3 a 15 frases por partido e tópico) passou a ler-se. «Principais» por omissão fez sentido a todos. As frases de abertura são quase todas promessas concretas: salário mínimo com números, escalões do IRS.

**Corrigido no mesmo dia:**
1. A pesquisa procurava no arquivo inteiro e devolvia frases sem a palavra.
2. Frases de abertura que começavam a meio ou só anunciavam (`remete`), ou que referiam o tópico de passagem (`cedo`).
3. Nada dizia como se escolhiam as «Principais» nem quantas frases tinha o partido no total.

**Por fazer:**
- O Percurso mostra 5 dos 9 partidos por ronda, sem dizer quem falta, e o «Partido 1» aparece sempre primeiro.
- A carta de «Dizem e fazem?» tem muitos botões, e «Aposta» é pequeno.
- O jargão do próprio programa («dação em pagamento», «multipilar») não se pode reescrever.
- «A tua vida» não tem burocracia/licenciamento. Médicos, enfermeiros e carreiras existe em Saúde, nos Temas do Parlamento, mas não no cartão Saúde.
- O simulador de toques não chega ao fim de um jogo.

## Limitações

- **Os tópicos dependem das palavras de `defendem-topics.mjs`.** Uma frase mal etiquetada pode faltar num tópico, ou aparecer no errado. O encaixe no tópico e a leitura corrigem a grelha, mas não as 3 733 frases uma a uma.
- **«Importante» quer dizer importante para o próprio partido** (repetida, no resumo) **e concreta** (valores, ação). Não diz o que é importante para o eleitor, e não devia.
- **Só cinco programas têm secção-resumo.** Nos outros, o sinal `resumo` não existe e a ordem vem dos restantes sinais.
- **O IL não tem `segments.json`**, por isso a auditoria não repara os fragmentos dele. É por isso que tem menos frases limpas.
- **As reparações da auditoria não estão nos ficheiros congelados.** A nota é dada ao texto reparado, mas a página mostra o original. Por isso o sinal `remete` olha para o texto da página. As reparações devem ir para `tools/frozen/programas`.
- **«Importante» não é «sobre o essencial».** Uma frase concreta mas lateral pode abrir um partido (o PAN em rendas abre com os animais de companhia). A regra é a mesma para todos e não se corrige à mão sem leitura.

## Como reproduzir

```
node tools/programas/curadoria-frases.mjs            # tabelas no terminal + .tmp-programas/curadoria/*.json
node tools/programas/curadoria-frases.mjs --html     # também docs/prototipos/curadoria-grelha.html
node tools/programas/curadoria-frases.mjs --ler      # também .tmp-programas/curadoria/ler-grelha.txt (as 4 primeiras de cada célula)
CURADORIA_CAPS=5,10,4 node tools/programas/curadoria-frases.mjs   # outro tamanho para O que defendem
```

O script escreve, em `.tmp-programas/curadoria/`:
- `camada2-defendem.json`: os ids para «O que defendem»;
- `camada3-jogos.json`: os ids dos jogos, com a célula e a posição;
- `grelha.json`;
- `tabelas.json`.
