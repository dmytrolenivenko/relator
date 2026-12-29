# 📁 Tudo o resto · os nove partidos (camada 2, IA sobre factos)

_INTERNO · só factos de `outros.md` e `outros.json` · 519 votações, todas com partidos divididos_

## O tema em 5 linhas
- «Tudo o resto» é a gaveta do que não coube nos outros temas: animais, jogo, Lusa e RTP, Taiwan e Palestina, portagens, lobbying, agricultura, regionalização, carreiras. Tem 519 votações, todas com partidos divididos (519 de 519).
- Os votos são muito diferentes por partido: AD vota contra em 60% (312 de 519), L a favor em 72% (373), PAN em 79% (406), JPP em 86% (446).
- AD aprova 100% das 34 propostas do Governo; PS 47% (16 a favor, 17 abstenções, 1 contra); PCP 9% (3 a favor, 13 abstenções, 18 contra).
- Quase todas as votações que mais dividem são propostas rejeitadas da oposição: das 40 em `dividers`, 7 foram aprovadas (193213, 160604, 139667, 139247, 139167, 139169, 139166) [v:193213] [v:160604] [v:139667] [v:139247].
- A sala parte-se sobretudo em AD+IL+CH contra todos os outros (31%), mas dentro desse bloco há muitos cortes por assunto.

## O mapa
Campos tal como saem dos votos (`camps`, `matrix`):

| Campo | Acordo | Que tipo de acordo |
|---|---:|---|
| PAN ⟷ JPP | 84% | Voto parecido; pouco programa a confirmar (JPP não tem programa nacional, 0 frases). |
| L ⟷ BE | 82% | Voto parecido, propostas próprias também (semana de 4 dias: [i:315097] L, [i:315042] BE). |
| L+BE ⟷ PAN+JPP | 75% | Sobretudo votam a favor de quase tudo que vem da oposição (L 72%, BE 73%, PAN 79%, JPP 86% a favor). |
| PS ⟷ L+BE+PAN+JPP | 62% | Em parte «oposição junta»: PS abstém-se muito (27%). |
| + PCP | 54% | PCP vota contra mais do que o resto do campo (25% contra, 31% abstenção). |
| AD ⟷ IL | 48% | Bloco do Governo e liberais: só IL tem 31% de contra, AD 60%. |
| + CH | 42% | CH junta-se mais a IL (48%) do que a AD (35%). |
| os dois blocos | 31% | O corte maior. |

- **«Oposição junta» e não acordo de conteúdo:** a maior parte dos votos a favor de L, BE, PAN, JPP são recomendações e projetos da oposição, rejeitados por AD+CH+IL (e muitas vezes PS) [v:193212] [v:172234] [v:140128]. A matriz mede o voto, não o conteúdo: PAN e JPP votam a favor em 406 e 446 das 519 votações, o que sobe o acordo entre eles (84%).
- **Conteúdo dito pelos próprios:** programa e propostas próprias mostram prioridades diferentes dentro do mesmo campo de voto: L (glifosato, [p:L-p139-9, pág. 139]), PCP (licença de parentalidade de 210 dias, [p:PCP-p014-1, pág. 14]), BE (35 horas, [p:BE-p054-2, pág. 54]), PAN (bicicletas, [p:PAN-p026-4, pág. 26]). O programa de cada partido só aparece aqui em amostra (as 4 primeiras frases do ficheiro; o tema é uma miscelânea).
- Muitas votações são recomendações ao Governo (por exemplo Taiwan, fertilizantes, TAP): não são leis.

## Cada partido numa linha
| Partido | O que quer (≤12 palavras) | Como vota | Prova |
|---|---|---|---|
| **AD** | Reforço de serviços de saúde e fim de atrasos de pagamento do Estado | 23% a favor, 60% contra; 34 de 34 propostas do Governo a favor | [p:AD-p120-11, pág. 120] [i:315091] |
| **CH** | Penas mais duras; IVA mais baixo na comida de animais | 50% a favor, 30% abstenção, 20% contra; Governo 47% | [p:CH-p049-14, pág. 49] [i:315069] |
| **PS** | Apoio à infância (creches, abono, licença parental); portagens A25 | 58% a favor, 27% abstenção, 15% contra | [p:PS-p015-1, pág. 15] [i:315270] |
| **IL** | Estado digital mais rápido; reprivatizar a TAP | 40% a favor, 29% abstenção, 31% contra | [p:IL-p010-3, pág. 10] [i:315116] |
| **L** | Proteção da natureza e dos animais; semana de 4 dias | 72% a favor, 17% abstenção, 11% contra | [p:L-p139-9, pág. 139] [i:315097] |
| **PCP** | Salários e pensões mais altas; controlo público da banca | 44% a favor, 31% abstenção, 25% contra; Governo 9% | [p:PCP-p014-1, pág. 14] [i:315111] |
| **BE** | Menos horas de trabalho; fecho das grandes superfícies ao domingo | 73% a favor, 12% abstenção, 15% contra (493 votos) | [p:BE-p054-2, pág. 54] [i:315135] |
| **PAN** | Clima e direitos dos animais, fim de subsídios fósseis | 79% a favor, 13% abstenção, 8% contra (512 votos) | [p:PAN-p026-4, pág. 26] [i:315054] |
| **JPP** | Apoios de mobilidade para as ilhas (sem programa nacional) | 86% a favor, 9% abstenção, 4% contra (516 votos) | [i:315108] |

## As perguntas que dividem de verdade
Seis escolhas. Juntas separam todos os 36 pares de partidos, também com posições limpas (um a favor e o outro contra, sem abstenção), calculado nas votações abaixo.

**P1 · A «Abrir representação do país em Taiwan» / B «Não abrir»** [v:140398] [v:140400]
- A: CH, IL, L, PAN, JPP · B: AD, PS, PCP, BE · abstenção: ninguém.
- Votação 140398 (IL, rejeitada), com a mesma divisão em 140400 (PAN). É recomendação ao Governo.
- Separa AD de IL e de CH, L de BE, PS de CH, PCP de L.

**P2 · A «Estado vende adubos e rações a preço controlado» / B «Não»** [v:171882]
- A: L, PCP, BE, JPP · B: AD, PS, IL, PAN · abstenção: CH.
- PCP, rejeitada. Recomendação ao Governo.
- Separa PAN de JPP (84% de acordo na matriz), PS de L e de BE, AD de CH.

**P3 · A «Parar a privatização da TAP e avaliá-la» / B «Não»** [v:140128]
- A: L, PCP, BE, PAN · B: AD, CH, PS, IL, JPP · abstenção: ninguém.
- PCP, rejeitada. O gist fala de relatório de avaliação e de deter a privatização.
- Separa L de JPP (73% na matriz), PS de PAN e de BE, PCP de PS.

**P4 · A «Limitar subvenção vitalícia somada a pensão» / B «Não limitar»** [v:172466]
- A: CH, L, PCP, BE, PAN, JPP · B: AD, PS, IL · abstenção: ninguém.
- PCP, rejeitada. Em 172426 (fim da subvenção, CH), AD, PS, L e PCP votam contra e PAN, JPP abstêm-se [v:172426]; em 172468 AD e PS votam contra e IL abstém-se [v:172468].
- Separa PS de L e de BE (60%), IL de CH, AD de CH.
- Correção ao dossiê do PS: PS não está «contra quase todos»: está com AD e IL em 172466.

**P5 · A «Quotas anuais de imigração por necessidades do mercado» / B «Sem quotas»** [v:139247]
- A: AD, CH, IL · B: PS, L, PCP, BE, PAN, JPP · abstenção: ninguém.
- CH, aprovada. É o corte «direita contra todos os outros» deste tema.
- Separa AD de PS, CH de PS e de PAN, IL de JPP; não separa AD de CH.

**P6 · A «Proibir animais em passeios turísticos» / B «Permitir»** [v:172234] [v:193212]
- A: L, BE, PAN, JPP · B: AD, CH, PS, IL, PCP · abstenção: ninguém.
- L (172234) e JPP (193212, exportação de animais vivos), as duas rejeitadas, com a mesma divisão.
- Separa PCP de BE e de L (64% e 63% na matriz), PS de L, BE, PAN e JPP.

Candidatas dos dossiês `ab` aceites ou corrigidas:
- **AD**: «proteger animais» (193210, 193274): AD é o único contra em ambas (`alone`) [v:193210] [v:193274]. A posição dos outros partidos nessas votações não está detalhada no ficheiro. Fica fora.
- **CH** (Palestina): corrigida. CH não está sozinho: AD e IL também votam contra o reconhecimento em 139196 (PS: a favor PS, L, PCP, BE, PAN, JPP) [v:139196]. Esta divisão repete o corte de P5, por isso não entra.
- **PS** (subvenções): corrigida, ver P4.
- **IL** (passe nacional): IL é a única contra em 171715 (`alone`) [v:171715]; só se pode usar com a posição dos outros confirmada.
- **L** (capacete): L é a única contra em 182972, votação aprovada; PAN abstém-se [v:182972]. Fica fora, não separa pares.
- **PCP** (Cuba): as votações citadas (171718, 171719) não estão nos ficheiros; em 171717 PCP, L e BE votam a favor, PS, PAN, JPP abstêm-se e AD, CH, IL votam contra [v:171717]. Fica fora.
- **BE** e **JPP**: o dossiê não tem pergunta. **PAN**: só proposta, sem votação.

## Surpresas
1. **Lobbying: PS vota com AD, CH, IL, e L, PCP, BE ficam do outro lado.** Os três registos (AD, CH, IL) passam com PS, PAN, JPP a favor e L, PCP, BE contra [v:139166] [v:139167] [v:139169]. Não é «oposição junta»: PS e AD votam o mesmo.
2. **Lusa: PS e JPP votam a favor das duas propostas contrárias.** A de IL tem PS, IL, JPP a favor e os outros contra [v:193138]. A de L tem PS, L, PCP, BE, PAN, JPP a favor [v:193141].
3. **Registo de condenados por maus-tratos (CH, aprovado):** CH, PS, PAN, JPP a favor; AD, L, PCP, BE contra; IL abstém-se [v:193213]. L e BE votam contra, mas a favor das propostas de acorrentamento [v:193214].
4. **Pontes 25 de Abril e Vasco da Gama:** a proposta de CH tem a favor CH, BE, JPP [v:182881], a do PCP tem L, PCP, BE, JPP [v:182886]; AD, PS, IL votam contra nas duas. PCP e L abstêm-se na de CH.
5. **PAN e JPP, 84% de acordo, separados em fertilizantes** (PAN contra, JPP a favor) [v:171882] e em TAP (PAN a favor, JPP contra) [v:140128].
6. **PS abstém-se em metade das propostas do Governo (17 de 34) e vota contra 1**; IL vota a favor de 20 e JPP de 21, mais do que PS, CH ou L (16 cada) (campo `onGovernmentBills`).
7. **Aprovadas com maiorias diferentes:** imigração com quotas passa com AD, CH, IL contra todos os outros [v:139247]; recomendações do PS e do PAN passam com CH, PS, L, BE, PAN, JPP [v:160604] [v:139667].

## O que os dados não deixam dizer
- Os pares L–BE (82%) e PCP–BE (63%) estão separados por uma única votação cada nas seis perguntas (P1 e P6, respetivamente); L–JPP também por uma só (P3). São separações frágeis.
- O tema é uma miscelânea: 165 votações divididas estão «Sem comissão», e o resto está em 14 comissões (Agricultura e Pescas 51, Assuntos Constitucionais 45, Infraestruturas 42). Defesa Nacional e Educação têm só 6 votações cada, pouco para tirar conclusões.
- JPP não tem programa nacional: o que defende só se lê nos votos e em 39 propostas (11 aprovadas).
- «a favor 86%» (JPP) e «79%» (PAN) vêm de recomendações e projetos com poucos contrários: não indicam grande acordo de conteúdo.
- Muitas votações são recomendações ao Governo (Taiwan, fertilizantes, TAP): não são leis.
- O programa de cada partido está aqui em amostra (4 frases lidas por partido): não permite dizer o que cada um quer neste tema.
- Dossiês `ab` de BE, JPP e PAN sem prova de votação; as perguntas do IL e do L só se verificam por `alone`.
