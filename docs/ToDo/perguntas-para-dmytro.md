# Perguntas para o Dmytro (Máscaras Fora) · 16-11-2026

Tudo o que ficou por decidir, numa página. Nada daqui bloqueou o trabalho: onde faltava uma resposta escolhi o caminho mais seguro e disse qual.
Estado: Fase 0 construída em `jogos-base` (sem commits), Fase 1 (12 protótipos) pronta em `.jogos-proto/`.

## A. Fase 0 (G0): o que preciso que decidas

1. **Equilíbrio dentro de um só tema.** Com todas as leis, quem diz «concordo» a tudo fica entre 42% e 63% em todas as candidaturas. Com **as leis de um só tema** isso piora (ex.: Educação 13–93%). O plano diz: completar com o tema mais próximo e marcar a carta «Outro tema». Faço isso (as cartas de outros temas aparecem, assinaladas) ou obrigamos a escolher **2 ou 3 temas no mínimo** no Funil? Recomendo: juntar temas (mínimo 2) **e** completar com «Outro tema» quando ainda ficar desigual.
2. **«Quem queres comparar?»** está na página `Jogar` (a lista dos 9, todos marcados, mínimo 2) e vale para Cartas, Funil e Às cegas. Faltam o Percurso, o Caso aberto, A dois e o Diz e faz: entram nas fases deles. Está bem como está, ou queres esta escolha como **primeiro passo de cada jogo**?
3. **Elegibilidade.** Hoje os 10 grupos são todos elegíveis, por isso nada sai. Quero acrescentar um campo `eligible` em `candidaturas.json` (um partido dissolvido ou impedido sai sozinho). OK?
4. **«Pequenos assuntos»** (vila, freguesia, ordem profissional) está **aplicado**: só tira 5 das 526 leis das 6 primeiras cartas. Confirmas?
5. **O que cada jogo diz da AD.** A AD é um só lugar em Cartas, Funil e Às cegas (o fim). A cartinha antes da revelação mostra «AD» só quando é uma proposta/lei; o PCP «concorreu como CDU» ainda **não** aparece no ecrã (está só nos dados). Queres isso já, ou na fase do jogo respetivo?
6. **Branch.** `jogos-base` está por cima do `origin/master` (com a tua correção `ideias-atos` já lá). Faço commit quando disseres (a regra é: tu fazes os commits).

## B. Fase 0: coisas que fiz que mereciam o teu olho (não verifiquei no ecrã)

- Não corri os ecrãs da aplicação num browser: só `tsc`, 422 testes e `ng build`. **Cartas, Funil, Às cegas, a lista «Quem queres comparar?» e o novo ecrã de fim** precisam de um clique teu antes de juntares.
- O ecrã de fim novo (F6) põe: frase · imagem · «Porquê» · os 3 botões · tudo o resto em «Mais». As secções antigas estão todas em «Mais», pela ordem de antes.
- Retirei 144 frases dos programas (de 7 751 para 7 607) por terem palavras partidas pelo PDF («cen-tros», «nacio-nal»). Se preferires corrigir em vez de tirar, é trabalho em `segment.mjs`.
- Dei ao Percurso os três finalistas **entre todos** e uma candidatura por lugar; «Os números» passou a mostrar só «Quer o que queres» e «Vota como tu».
- F12 verificado: as duas posições do CDS-PP (9 de outubro) **estão certas** na página do Parlamento. Nada a corrigir.

## C. Fase 1 (G1): escolher os protótipos

Abre `http://localhost:4400` (`node .jogos-proto/play/serve.mjs`). Cada jogo tem 3 ideias; a minha recomendação é a **A** de cada um (as secções 9 a 12 do plano descrevem a A).

| Jogo | A | B | C |
|---|---|---|---|
| Percurso | mapa sempre no topo | salas do Parlamento | processo que se preenche |
| Diz e faz | palco com dois oradores | promessa → prova | gravação de debate |
| Caso aberto | quadro com 4 suspeitos | relâmpago | interrogatório |
| A dois | mesa (um ecrã dividido) | palpite | acordo |

Perguntas:
7. Qual escolhes por jogo? Aceito misturas («A, com o fim do C»).
8. **Teste com os três testadores** (Mika, Jimmy, Jessica, Sonnet, esforço médio; 12 corridas, uma por jogo e testador). O plano pede-os antes de escolheres. Tu disseste noutras sessões que testas tu. Corro-os mesmo assim para este G1, ou escolhes tu sem eles? (Cada corrida custa tokens; é só correr `play/serve.mjs` e dar-lhes a pasta.)
9. O Percurso e o Caso aberto: o plano tira o «governa/oposição» e deixa o Governo contar para a AD. Os protótipos já fazem isto. Está certo?

## D. Fase 2 em diante

**G1 decidido (16-11-2026): A em todos os jogos; o conceito está bem, tem de ficar mais bem desenhado e feito.** Fase 2 começou: o Ato 2 do Percurso (nove duelos de propostas) está feito e jogado no navegador sem erros; regras puras do resultado (duas verdades), Frente a frente e guardar/retomar estão feitas e testadas mas ainda não no ecrã. Falta (§9.9, passos 2 a 6): mapa fixo no topo com nove pontos, ✕ ao vivo nas linhas, a revelação, página de resultado, imagem de partilha, guardar e retomar, medir o tempo.

### O que ainda não comecei (e porquê)

- **Percurso (fase 2)** só depois do teu G1; é o maior (1,5–2 dias). Precisa da escolha 7.
- **O que já está pronto para a fase 2:** `scoring.finalistsOf` (F8), «Os números» (F10), `candidaturas.ts`, o equilíbrio das cartas.
- O **plano das explicações das leis** (`docs/arquivo/RUN-PLAN-explicacoes.md`) e o **plano dos explicadores do dinheiro** estão por começar; não os toquei.

## E. Como ver tudo

- Código da Fase 0: `git diff` em `jogos-base` (≈ 40 ficheiros). Testes: `npm test` (422). Compilação: `npm --prefix web run build` (verde).
- Protótipos: `.jogos-proto/` (fora do git). Fumo automático (joga cada protótipo até ao fim, a 390 e 1280 px): `node .jogos-proto/play/smoke.mjs`.
- Notas técnicas: `docs/funcionalidades.md` linha 1.42.

## F. Playtests (decision 2026-11-16)

The owner skipped the Sonnet playtester runs (Mika, Jimmy, Jessica). Plan §15 and the measured time/taps of §9.9 step 6 are replaced by: the owner plays all seven games with Mika's friends after everything is finished. The playtest server for that is ready: `node .jogos-proto/play/pt-server.mjs` (port 4500, needs ng serve on 4300).

## G. Diz e faz: how many themes (decision 2026-11-16)

Only 4 of 14 themes are offered because the quote rule is «whole sentences only, word for word» and the PCP programme is mostly bullet lists. **Update 2026-11-16 (later): the B + D prompt was run.** Result: 13 of 14 themes offered (only Defesa is not), 4,079 dealable quotes (769 are list items that open with an article, infinitive or noun; marked with «…» on the card), and a candidacy that is thin in a theme sits it out («não jogou neste tema»). **No quote text was changed** (checked: 0 differences against the last commit). Still true: never rewrite programme text and never use AI on it. **To read in your playtests:** the list-item quotes; a read of 40 found 3 to 4 unclear ones (limit was 4), and the rule was tightened after the second read without a third read.
