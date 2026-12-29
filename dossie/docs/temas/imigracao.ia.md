# 🌍 Imigração · os nove partidos (camada 2, IA sobre factos)

_INTERNO. Provas: `[v:id]` votação, `[p:id, pág. N]` programa 2025, `[n:…]` número de `imigracao.md/json`. Onde o voto de um partido numa votação fora das "mais divididas" vem de `facts.json`, diz-se._

## O tema em 5 linhas
Em disputa: quem pode entrar e ficar (vistos, residência, nacionalidade), como se controlam as fronteiras (polícia, detenção) e que direitos têm os estrangeiros (saúde, apoios sociais).
O tema tem 34 votações, todas com partidos divididos [n:nVotes, nSplit]. Quase todos aprovam o Estatuto do Apátrida (8 dos 9 a favor) [v:140392] [v:140394].
A sala parte-se em três blocos: AD+CH(+IL) contra PS+PCP+L+BE+PAN(+JPP), e o CH e IL a oscilar [n:camps].
As propostas do Governo (5): AD e IL votam 5 em 5 a favor; CH 3 a favor e 2 abstenções; PS, L, BE 0 a favor; PCP, PAN 0 a favor; JPP 0 a favor, 3 abstenções [n:onGovernmentBills].
O acordo entre os partidos de esquerda é muito alto (L–BE 91%, PS–PCP 88%), entre AD, CH e IL é só 47% [n:matrix].

## O mapa
Campos dos votos [n:camps], do par mais próximo ao último a juntar-se:
- **L+BE (91%) + PAN (86%)**: votam a favor de nacionalidade por nascimento [v:139077], fim dos vistos gold [v:139083], proibir detenção de menores [v:172104]. Programa coincide: L [p:L-p026-7, pág. 26] [p:L-p026-10, pág. 26], BE [p:BE-p139-2, pág. 139], PAN [p:PAN-p256-3, pág. 256]. Aqui o campo de voto corresponde a conteúdo.
- **PS+PCP (88%)**: votam juntos contra as leis do Governo [v:139244] [v:140043] e abstêm-se juntos na unidade policial [v:139078]. Mas o conteúdo difere: o PS propõe a monitorização do SNS [v:193147] e abstém-se nos vistos gold [v:139083]; o PCP vota contra a recomendação do SNS [v:193147] e a favor do fim dos vistos gold [v:139083]. Parte do campo é "oposição junta" ao Governo.
- **JPP (70% com o bloco)**: vota contra a lei de estrangeiros do Governo [v:139244] mas abstém-se na nacionalidade [v:140043], onde o PS e restantes votam contra. Sem programa nacional [n:programa JPP=0], não há conteúdo a comparar.
- **AD+CH (47%)**: votam juntos no SNS [v:193136] [v:193137] e nas leis do Governo [v:139244] [v:140043]. Conteúdo: AD é a favor de canais regulados [p:AD-p140-1, pág. 140] e o CH de quotas e de revogar o acordo CPLP [p:CH-p060-10, pág. 60] [p:CH-p060-11, pág. 60]. Quando o CH propõe restringir a nacionalidade, a AD vota contra [v:140042] (facts.json).
- **IL**: a 37% do bloco da esquerda e 47% da AD [n:matrix]. Programa: digitalização e simplificação [p:IL-p046-1, pág. 46], critérios de nacionalidade mais claros [p:IL-p047-4, pág. 47]. Vota com AD no controlo de fronteiras [v:139078] e com a esquerda nas garantias de detenção [v:172105].
- Atenção: várias votações mais divididas são recomendações ao Governo [v:182823] [v:193145] [v:193046] [v:193047] [v:193147]; o seu voto não altera a lei.

## Cada partido numa linha
- **AD**: Imigração regulada, afastar quem está ilegal, nova unidade de fronteiras · 41% a favor, 56% contra, 3% abst.; Governo 5/5 · [p:AD-p140-1, pág. 140] [p:AD-p140-3, pág. 140] [n:AD].
- **CH**: Quotas, restringir nacionalidade, suspender reagrupamento familiar, revogar acordo CPLP · 41/18/41; Governo 3 F e 2 A · [p:CH-p060-10, pág. 60] [p:CH-p060-11, pág. 60] [n:CH].
- **PS**: Acolhimento e integração; mantém compromissos UE/ONU; não quer endurecer · 47/12/41; Governo 0/5 · [p:PS-p187-5, pág. 187] [p:PS-p184-1, pág. 184] [n:PS].
- **IL**: Simplificar processos e critérios; fronteiras numa só unidade · 32/32/35, abstém-se muito; Governo 5/5 · [p:IL-p046-8, pág. 46] [p:IL-p058-2, pág. 58] [n:IL].
- **L**: Fim dos vistos gold, nacionalidade por nascimento, direitos de apátridas · 53/6/41; Governo 0/5 · [p:L-p026-10, pág. 26] [p:L-p026-7, pág. 26] [n:L].
- **PCP**: Mais meios para AIMA, regularizar pendentes, reagrupamento familiar · 44/15/41; Governo 0/5 · [p:PCP-p092-1, pág. 92] [p:PCP-p092-4, pág. 92] [n:PCP].
- **BE**: Regularizar, direitos laborais, fim dos vistos gold, voto aos residentes · 53/0/47; Governo 0/5 · [p:BE-p245-1, pág. 245] [p:BE-p246-3, pág. 246] [n:BE].
- **PAN**: Igualdade de prestações durante regularização, não deportar com processo pendente · 55/10/35 (31 votações) · [p:PAN-p256-2, pág. 256] [p:PAN-p256-3, pág. 256] [n:PAN].
- **JPP**: Sem programa; vota com a esquerda contra o endurecimento, abstém-se muito · 55/30/15 (33 votações) · [v:139244] [v:140043] [n:JPP].

## As perguntas que dividem de verdade
Estas 6, juntas, separam os 36 pares de partidos (contando a abstenção como posição diferente) — verificado em script.

**1. Nova unidade da polícia para estrangeiros e fronteiras?**
- A «Sim, criar a unidade»: AD, CH, IL · B «Não»: L, BE, PAN · Abstenção: PS, PCP, JPP. [v:139078]
- Separa PS de L, PCP de BE, JPP de PAN, e os três do bloco AD/CH/IL.

**2. Acabar com os vistos gold?**
- A «Acabar»: L, PCP, BE, PAN, JPP · B «Manter»: AD, CH, IL · Abstenção: PS. [v:139083]
- Separa PS de PCP, L, BE e PAN (pares com 74–88% de acordo geral).

**3. Quem nasce cá fica logo português?**
- A «Sim, sempre»: L, BE, PAN · B «Não»: AD, CH, PS, IL · Abstenção: PCP, JPP. [v:139077]
- Separa PS de L, BE, PAN; separa PCP de L e BE. (Na lei do Governo [v:140043] o PS vota contra, AD, CH, IL a favor e JPP abstém-se.)

**4. Estrangeiros não residentes pagam o SNS?**
- A «Sim, passam a pagar»: AD, CH · B «Não, mantém-se»: PS, IL, L, PCP, BE, PAN · (JPP: B em [v:193137]; não votou no [v:193136] listado). [v:193136] [v:193137]
- Separa AD de IL (47%) e CH de IL. Atenção: o IL tem proposta própria no mesmo sentido [i:377317], mas vota contra a de AD e CH; o dossiê não explica porquê, e não afirmamos o motivo.

**5. Reconhecer o estatuto de apátrida (versão do BE)?**
- A «Sim»: AD, PS, L, PCP, BE, PAN, JPP · B «Não»: CH, IL. [v:140394]
- Separa AD de CH e de IL. Cuidado: o IL vota a favor da versão da AD [v:140392] (facts.json), logo a pergunta separa o IL da AD só nesta versão.

**6. Referendo sobre um limite anual de residências?**
- A «Sim, perguntar aos eleitores»: CH, L · B «Não»: AD, PS, IL, PCP, BE · Abstenção: JPP. [v:193045]
- Separa L de BE (91%, o par mais próximo da matriz) e L de PS, PCP, PAN; CH de AD e de IL. Texto oficial tem duas perguntas, o resumo só mostra uma: o voto do L pode refletir a segunda.

**Perguntas `ab` dos dossiês:** AD (apoios sociais, [v:171030]) separa o CH de todos os outros, não a AD de outro partido; PS (SNS, [v:193147]) vale só para a recomendação, o voto do PS em [v:193149] não consta das votações divididas; BE ([v:139077]) aceite (pergunta 3); L ([v:139078]) aceite, corrigido: PS abstém-se (pergunta 1); PCP ([v:139083]) corrigido, PS abstém-se (pergunta 2); PAN ([v:172104]) o IL abstém-se e AD e CH votam contra; JPP ([v:139244]) vale só para separar JPP de AD/CH/IL.

## Surpresas
1. **L alinha com o CH num referendo à imigração** [v:193045]; o BE vota contra (91% de acordo geral com L) [n:matrix].
2. **AD vota contra duas propostas do CH** a restringir a nacionalidade [v:140042] e os apoios sociais a estrangeiros [v:171030] (facts.json; no segundo o CH é o único a favor).
3. **CH é o único contra o Estatuto do Apátrida** proposto pela AD [v:140392] (facts.json); na versão do BE votam contra CH e IL [v:140394].
4. **IL abstém-se em 32%** das votações [n:IL], o valor mais alto da tabela, acima do JPP (30%); abstém-se nas recomendações de L [v:193145] [v:193046] e na proibição de detenção de menores [v:172104].
5. **PS abstém-se nos vistos gold** [v:139083] e abstém-se na unidade policial [v:139078], em vez de votar com a esquerda; mas vota contra a lei de estrangeiros [v:139244].
6. **PCP e BE votam contra** a recomendação sobre cobrança aos não residentes [v:193147], onde PS, PAN e JPP votam a favor com AD e IL; o CH e L abstêm-se.

## O que os dados não deixam dizer
- Só 22 votações divididas têm votos por partido nos ficheiros; as restantes 12 não são detalhadas.
- JPP não tem programa [n:programa JPP=0] e aparece em 33 votações: o conteúdo do JPP só se lê pelos votos.
- Os resumos IA cortam textos longos [v:193045]: a pergunta 6 e outras de texto multi-parte podem esconder a razão do voto.
- Votos iguais não provam as mesmas razões: CH e AD votam igual no SNS [v:193136], mas o conteúdo e a origem das propostas é diferente.
- Todos os 36 pares são separados por alguma das seis perguntas, mas alguns só por abstenção (ex.: PS/PCP em [v:139078] contra L/BE; PCP/JPP em [v:139077]), o que é separação fraca.
- O IL vota contra a proposta de AD/CH no SNS [v:193136] apesar de ter proposta própria [i:377317]: etiqueta duvidosa, o conteúdo pode divergir só em detalhes.
