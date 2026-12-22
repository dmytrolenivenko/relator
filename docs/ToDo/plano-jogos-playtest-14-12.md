# Plano: playtest 14-12-2026 (5 testers, 2 per game, opposed views)

Source: 13 plays on master `be764227` (one «Mais perto» strip per game, fairer points), real app at 390 × 844
through `.jogos-proto/play/pt-server.mjs`. Sonnet testers, medium effort. Each game was played by a left tester and
a right or centre tester, each with the party picks of their character. **No JS errors in any play.**

Bar (owner, 10-12-2026): every score **≥ 7**, **8** the target. Follows [plano-jogos-7-8.md](plano-jogos-7-8.md).

## 0. Who played what, with which parties

| Tester | View | Parties kept | Games |
|---|---|---|---|
| Magdalena | left, known answer: PS first | PS, PCP, BE, L | Rápido e simples, Faz maioria |
| Jimmy | right/liberal, known: IL or AD on top | IL, AD, CH (+PS to reach mini's minimum of 4) | Rápido e simples, Linhas vermelhas, Faz maioria |
| Jessica | left-leaning, not one party | PS, L, BE, PAN | Linhas vermelhas, Às cegas, Dizem e fazem? |
| Mika | centre / mixed | Todos | Às cegas, A dois (with Jessica as seat 2) |
| Pedro | undecided (unknown answer) | Todos | Dizem e fazem?, A dois (with Jimmy as seat 2), O teu percurso |

## 1. Scores (game: fun / clarity / trust / replay / share · opening: clarity / look / speed / fun · visuals · fairness)

| Game | Tester | Game | Opening | Vis. | Fair. | Below 7 |
|---|---|---|---|---|---|---|
| Rápido e simples | Magdalena | 7/6/7/6/6 | 7/8/6/6 | 8 (read. 6) | 7 | clarity, replay, share, speed, fun, readability |
| Rápido e simples | Jimmy | 7/8/8/6/6 | 8/8/7/7 | 8 | 7 | replay, share |
| Faz maioria | Magdalena | 7/5/6/6/6 | 6/8/6/7 | 8 (taps 6) | 6 | clarity 5, trust, replay, share, fairness |
| Faz maioria | Jimmy | 8/6/7/7/8 | 6/8/7/7 | 8 | 7 | clarity, opening clarity |
| Linhas vermelhas | Jimmy | 7/6/7/6/7 | 7/8/6/7 | 8 | 7 | clarity, replay, speed |
| Linhas vermelhas | Jessica | 7/6/6/6/7 | 8/8/7/7 | 8 | 7 | clarity, trust, replay |
| Às cegas | Jessica | 8/6/7/8/8 | 8/8/8/8 | 8 | 8 | clarity |
| Às cegas | Mika | 7/6/7/6/6 | 8/8/6/6 | 8 | 7 | clarity, replay, share, speed, fun |
| Dizem e fazem? | Jessica | 7/5/7/6/6 | 7/7/6/7 | 7 | 8 | clarity 5, replay, share, speed |
| Dizem e fazem? | Pedro | 7/6/6/6/6 | 8/8/7/7 | 7 | 7 | clarity, trust, replay, share |
| A dois | Mika | 7/7/7/7/8 | 7/7/6/6 | 8 | 7 | speed, fun |
| A dois | Pedro | 8/8/6/7/8 | 8/8/7/8 | 8 | 6 | trust, fairness |
| O teu percurso | Pedro | 8/7/6/6/7 | 8/8/7/8 | 7 | 6 | trust, replay, fairness |

Favourites: Às cegas (Jessica: open first and share), A dois (Mika: open first and share; Pedro: share),
O teu percurso (Pedro: open first). **Clarity and replay are the weak scores everywhere.**

## 2. Fairness check (do the results match the characters?)

| Tester | Game | Result shown | Verdict |
|---|---|---|---|
| Jimmy | Rápido e simples | AD (7 of 10), IL, CH, PS | **Pass** |
| Jimmy | Linhas vermelhas | «por pouco IL», CH and AD also through | **Pass**, but nobody was cut (see 3.4) |
| Jimmy | Faz maioria | AD + CH + IL, 160 seats (his own build) | Not a ranking: cannot be judged |
| Magdalena | Rápido e simples | L, BE, PCP, **PS last** | **Order fails, scoring OK**: on screen PS voted «Ao contrário» on 5 laws she backed (fuel cap, SNS not private, equal pay, subsidy cap, 40 years). Real votes; strict scoring stays. Explain «only these laws» on the result |
| Magdalena | Faz maioria | AD + PS + L + PCP + BE + PAN, 160 | Left cannot reach 116 without AD; nothing says so |
| Jessica | Linhas vermelhas | only PAN; PS, L, BE out | Left, but binary; no ranking of the rest |
| Jessica | Às cegas | PS 4, BE 2, PAN 1, L 0; «Achavas BE. Era PS.» | **Pass** |
| Jessica | Dizem e fazem? | tie PS, BE, PAN; L last | Left; L last from her answers + L abstentions (abstain = 0 by rule) |
| Mika | Às cegas | champion L (rent cap); picks L5 PAN4 BE2 CH1 IL1 | Earned; first theme (Casa) shaped the pool, not said on screen |
| Mika + Jessica | A dois | 6 of 8 in common; «Mais perto do acordo: JPP (5 de 5)» | JPP on only 5 laws looks lucky |
| Pedro | Dizem e fazem? | PCP, PAN, PS, IL, L, BE, AD, CH | Recorded; won mostly by the proposals round, not said |
| Pedro + Jimmy | A dois | 7 of 8; «Mais perto do acordo: JPP (4 de 7)» | JPP again on few laws |
| Pedro | O teu percurso | «Empate honesto PAN e JPP» (+15 / +13) | Recorded; he trusts it, wants the tie-breaks explained |

No scoring bug found. All the surprises are explained by real votes and the strict rules
(owner rule: abstain 0, no tuning a party up). What fails is that the **result never says why**.

## 3. Findings seen by two or more testers (do these first)

1. **«Mais perto» strip shows ties as «1.º 1.º 1.º» from the first answer** (Magdalena, Jimmy, Jessica, Pedro;
   Mika in A dois). A right voter saw «1.º BE, 1.º JPP». Proposal: show nothing until N answers (e.g. 3) or write
   «Empate» instead of repeated 1.º. In A dois say «dos dois», not «de ti».
2. **The result does not say why.** Which round or act decided it (Dizem e fazem?, Percurso), which laws a party
   crossed (Linhas vermelhas: name the law in «PS cruzou a tua linha»), «only these N laws» (Rápido e simples),
   the tie rule and the tie-break (Percurso: L and JPP both +12, JPP went on).
3. **A party that voted on few laws tops the list** (JPP in A dois ×2, Percurso). Show the count in the line
   («JPP, só votou 5 das 8») and/or a minimum of shared laws before a party can be named.
4. **Linhas vermelhas result is winner-only** (Jimmy, Jessica): show all finalists ranked with «cruzou X linhas».
   When nobody crossed any line, say «Ninguém cruzou as tuas linhas» instead of an empty funnel.
5. **Back on the last round of Linhas vermelhas wipes the answer** (Jimmy, Jessica). Bug.
6. **Bottom tab bar covers buttons** («Próxima pergunta», «Fechar a maioria», content) (Jimmy, Jessica). Ties to
   7-8 §1.5.
7. **Openings slow / too many steps before the first question** (Magdalena, Jimmy, Mika). Ties to 7-8 §1.2.
8. **Near-duplicate laws in one game** (Jessica + Pedro in Dizem e fazem?: dentists ×2, IRS abuse ×2, pension at 65 ×2).
9. **Bets in Dizem e fazem? are not explained and appear under a card after answering, moving the layout**
   (Jessica, Pedro). Mis-taps. Verdict wording «✕ Não acertaste 11 leis, nenhuma aprovada» reads as «you got
   11 wrong»: use «Livre: 11 leis propostas, nenhuma aprovada».

## 4. Single-tester findings

- **Smiley faces (owner rule):** the opening scenes draw people with `mouth: 'smile' | 'grin'`
  (`web/src/app/features/vota-tu/scenes.ts` via `pontos.ts`, default mouth `smile`). Pedro saw faces in Dizem e
  fazem? and Percurso. **Confirmed in code.** Remove (flat dots, or account icon for people).
- Faz maioria: no line when the chosen parties cannot reach 116 («Sozinhos não chegam»); «não ajudou: AD» and then
  AD is needed; Aprovar/Travar small and close together; «Começar · 5 leis» when the 2nd theme added nothing.
- Rápido e simples: «Pelo menos 4 .» stray full stop (7-8 §1.6); «Recomeçar» next to «Jogos» with no confirm
  (lost a result); on «Não sei» the reveal switches to «A favor / Contra»; «pagar antes» reads as «first»; the
  pension-ceiling card too hard; result bars unreadable at a glance.
- Linhas vermelhas: round 1 has a middle (Abstenho-me), round 2 has none; legend «▬ uma linha tua em baixo: vão
  à final» cut; vague card «perderia dois artigos»; «Sem voto claro» unexplained.
- Às cegas: «Saíram» ambiguous (out or through?); «melhor de 3» but one tap per duel; 5 stop screens between
  rounds; elimination screens give away the guess; «Rejeitada · 5 de 10 a favor» (10 of what?); «Governo» as an
  author unexplained; guess list always starts with AD; first theme decides the pool, not said.
- A dois: no undo after the hidden answer (mis-tap sticks); «O acordo» offered 3 of 4 non-equal laws (a «Quase»
  law missing, no reason given); «O que queres mudar?» singular; «Seguir · 8 de 124 leis» reads as a total;
  «Como vocês IL propôs BE JPP» ambiguous; «Em comum 7 de 8» counts the settled ones.
- O teu percurso: stale act-5 bet chip («✕ PS ★ L») on the result screen; act 4 «Saem 4. Ficam 5» rule not
  explained; theme «IRS e impostos sobre o trabalho» showed EU capital tax and vet VAT lines; act-5 reveal ~8 s;
  JPP («Diz sem programa») in the final with 3 of 4 columns; «0 de 9 candidaturas votaram como tu: 0 de 230» on
  an abstention.

## 5. Suggested build order

1. Faces out of `scenes.ts` (owner rule, cheap).
2. «Mais perto» strip: no ranking before N answers, «Empate» wording, «dos dois» in A dois (one change, all games).
3. Result «porquê» lines: per game, one plain line (3.2) + party law counts (3.3).
4. Bugs: Linhas vermelhas back wipes answer; A dois undo; Percurso stale bet chip; A dois «O acordo» missing law.
5. Linhas vermelhas ranked result + «Ninguém cruzou»; Às cegas fewer stops, «Passam / Ficam de fora».
6. Dizem e fazem?: bets explained and fixed in place, verdict wording, de-duplicate laws per game.
7. Wording pass (all §4 single lines), then tab-bar overlap and opening speed with 7-8 §1.2 / §1.5.

Do not change scoring to move a party (strict scoring). Fix only what explains it.

### Built 14-12-2026 (steps 1–4, uncommitted on master; `funcionalidades.md` 1.87)

- **1 Faces:** `pontos.ts` draws people as a disc with the account icon, parties as a flat disc; every caller updated
  (`scenes.ts`, Percurso dots, Dizem e fazem? dots, hub, `twoPic`, O que defendem).
- **2 Strip:** «1 · empate» for a shared place, «Empate: ninguém à frente» when all are level (Q1), «dos dois» in A dois.
- **3 Why lines:** A dois half rule (Q2, `ds.minLaws`) + «votou em N das M»; Rápido e simples «Conta só estas N
  perguntas»; Linhas vermelhas names the crossed law on the funnel screen; Dizem e fazem? «passou à frente de X no que
  Y»; Percurso tie for the Frente a frente gives the real tie-break.
- **4 Bugs:** Back on any result screen goes to the games list instead of restarting (`Game.ended()`; this was the
  «answer wiped» report); A dois «Desfazer a resposta de X» on the hand-over; A dois «O acordo» says when more laws
  split them than come back (the cap of 3 is the rule, not a bug); Percurso result labels the bet.
- Checked: `tsc` clean, `npm test` 714/714, browser check (`.jogos-proto/play/verify-1412*.mjs`), no JS errors.
- **Owner 14-12-2026: O teu percurso stays as it is** (no half rule there). Was: Q2's half rule in O teu percurso. There every party is ranked by points, so a minimum
  of answers would change who wins, not only who is named (strict scoring). Q3 (Faz maioria «faltam N»): the line
  already exists; nothing added.

### Built 14-12-2026 (steps 5–7, uncommitted on master; `funcionalidades.md` 1.88)

- **5:** Linhas vermelhas ranked result (`.fr-rank`, visible under the funnel, whole lines) + «Ninguém cruzou as tuas
  linhas»; Às cegas 2 stops instead of 4, «N ficam de fora · Passam N», «ganha quem chegar a 2 · N.ª escolha».
- **6:** Dizem e fazem? bet row in place from the start (off until answered; full text on the first card only),
  verdict «L: propôs 11 leis, nenhuma aprovada», no same-subject proposals in one game, opposition note under the table.
- **7:** wording (strip wait line, «Sem voto claro (…)», «8 leis (de 124)», «O que querem mudar?», «N combinadas por
  vocês», Às cegas clue «partidos … deputados», guess order per game + «Governo» line, funnel legend), «Recomeçar» asks
  on a result screen too, sticky buttons above the raised tab disc (`--tabbar-lift`), sticky «Próxima pergunta».
- Checked: `tsc` clean, `npm test` 714/714, browser runs (`.jogos-proto/play/back-final.mjs`, `verify-1412-cegas.mjs`,
  `verify-1412-claras.mjs`), no JS errors.
- **Left on purpose:** O teu percurso items (owner: keep as is); Faz maioria «Sozinhos não chegam» (Q3: only «faltam N»);
  card texts flagged as vague («perderia dois artigos», «pagar antes»): they are generated law texts, not code, and go
  to the explanations pipeline; Linhas vermelhas round 2 has no middle answer by design (a line must pass or must not);
  Às cegas uncovering the losers before the guess is the game's design; opening length is already 1.4–1.65 s, the
  remaining slowness is the number of steps the owner chose.

## 6. Questions for the owner

- **Q1** «Mais perto» before enough answers: hide it until the 3rd answer, or keep it with «Empate»?
- **Q2** Minimum shared laws before a party can be named «mais perto» (A dois, Percurso): e.g. half the laws?
- **Q3** Faz maioria: show which coalitions reach 116 (unranked) when the player's parties cannot, or only the
  «faltam N» line?

## 7. Ready prompt

> Relator, master. Build `docs/ToDo/plano-jogos-playtest-14-12.md` §5 in order, steps 1–4 first. Read
> `docs/design.md` and the S.strip notes before touching «Mais perto». Strict scoring: no point changes.
> Update docs/ and tests in the same work. Then a quick click-through with pt-server, no tester panel.

## 8. Round 2 (14-12-2026, after steps 1–7; same testers, games and parties)

No JS errors in any play. Back and «Recomeçar» on a result screen work (Magdalena, Jimmy); A dois undo works (Mika).

| Game | Tester | Game (fun/clar/trust/replay/share) | Opening | Fair. | vs round 1 |
|---|---|---|---|---|---|
| Rápido e simples | Magdalena | 7/8/7/6/7 | 8/8/6/7 | pass | clarity 6→8, share 6→7 |
| Rápido e simples | Jimmy | 7/8/7/6/6 | clear, fast | pass | same |
| Faz maioria | Magdalena | 6/5/6/5/6 | 5/7/6/6 | pass | slightly down |
| Faz maioria | Jimmy | 8/7/7/7/7 | clear | pass | clarity 6→7; his favourite |
| Linhas vermelhas | Jimmy | 6/5/6/5/6 | clear | pass | down 1 |
| Linhas vermelhas | Jessica | 7/6/7/6/6 | good | pass | trust 6→7 |
| Às cegas | Jessica | 8/7/8/8/8 | very quick | pass | clarity 6→7, trust 7→8 |
| Às cegas | Mika | 7/6/7/7/7 | 8/7/7/6 | pass | replay, share 6→7 |
| Dizem e fazem? | Jessica | 6/5/6/5/5 | slow | 4-way tie | down 1 |
| Dizem e fazem? | Pedro | 7/7/5/6/6 | 8/8/8/7 | 6 | clarity 6→7, trust 6→5 |
| A dois | Mika | 7/6/6/6/7 | 6/6/5/7 | – | down 1 |
| A dois | Pedro | 6/6/5/6/7 | 7/8/7/6 | 7 | fairness 6→7, rest down |
| O teu percurso | Pedro | 6/5/4/5/5 | 7/8/4/6 | 5 | down (owner: keep as is) |

Results: Magdalena BE, L, PCP, PS (PS last again: real votes); Jimmy CH, IL, AD, PS (mini) and IL, CH, AD (funil);
Jessica PAN, L, BE (funil), «Achavas PS. Era PAN.» (cegas), tie PS/L/BE/PAN (claras, she agreed with everything);
Mika «Achavas Governo. Era IL.»; Pedro AD (claras), «Acabaste em CH» (percurso, he said «Queria» to every proposal).

**Fixed the same day** (`funcionalidades.md` 1.88, round 2): A dois «Voltam N: primeiro as de a favor contra contra» (garbled,
Mika + Pedro) and «Nomes à 3.ª lei…» (read as a placeholder); Dizem e fazem? bet verdict «2 aprovadas» vs 0 «Viraram lei» (Jessica +
Pedro: «aprovada» counts laws on their way too; now «2 aprovadas (1 já é lei)»); Linhas vermelhas «quem cai pelo bico» → «quem passa o
funil vai à final» (Jimmy + Jessica); O teu percurso «À frente por 4.25 pontos» → whole number, as the points are shown (display only).

**Open (need a decision or more than a wording fix):**

1. **A dois result reads as a contradiction** (Mika, Pedro): «Em comum: 2 de 8 leis (2 combinadas por vocês)» above the dial «0 de 8
   iguais». Proposal: on the result the dial counts «em comum» (iguais + combinadas), split by colour.
2. **A dois still names a small party** (Mika «JPP (3 de 3)», Pedro «Mais perto de Pessoa 2: JPP» right after «Poucas posições comuns (2)
   para dar um nome»). The half rule holds for the joint line; the per-person lines have no minimum.
3. **Linhas vermelhas «IL ganhou a final · cruzou 2 linhas», AD «não cruzou nenhuma» but 3rd** (Jimmy): reads as if crossing lines
   wins. Say how the final is decided («a final conta as cartas; as linhas só decidem quem lá chega»).
4. **Tab bar still covers buttons** in places: «Ver quem passa» / green button on the funnel (Jessica), «Marca mais 3» in Faz maioria
   (Magdalena, Jimmy), A dois «Ver onde ficaram» over the vote boxes (Mika). Round 2 of Linhas vermelhas is a long wall of 6 laws in
   a small scroll box (Jimmy, Jessica).
5. **Faz maioria:** a theme carried over from the previous game with 0 laws here stays on and counts as one of the 3 («Reforma e
   idosos, 0 leis (ligado)», Magdalena); «Travada · 91 a favor» on a Travar card is unclear.
6. **Às cegas:** «Rejeitada · 6 a favor» explained only on the first duels; the champion card shows the official title; the
   «Quartos de final · fim» stop still felt like a dead tap (Mika).
7. **Dizem e fazem?:** agreeing with everyone gives a 4-way tie with equal bars (strict scoring: correct, but says nothing).
8. **O teu percurso** (owner: keep as is): trust 4; «Partido 3 −10 cruzou 1 linha» vs «Partido 8 −5 cruzou 1 linha» unexplained.

**Built after round 2 (owner 14-12-2026: items 1–6 + Percurso; `funcionalidades.md` 1.89):** 1 dial «em comum»; 2 count on each
person's line; 3 «Cada linha cruzada tira pontos; a ordem soma…»; 4 sticky bars sit on the tab bar and pad over the disc, Linhas vermelhas
lines bar = one button; 5 a kept 0-law theme is let go, «91 a favor, não chega a 116»; 6 clues say what they show, final clue «decidem os
deputados», champion card in plain text; 8 Percurso act 4 «pontos no total» + line cost. Owner goal: keep going until every score is 8+.

## 9. Round 3 (14-12-2026) and the round 4 build

| Game | Tester | Round 3 (fun/clar/trust/replay/share) |
|---|---|---|
| Rápido e simples | Magdalena / Jimmy | 7/8/7/6/6 · 7/8/6/7/7 |
| Faz maioria | Magdalena / Jimmy | 6/5/6/6/5 · 9/8/8/8/8 |
| Linhas vermelhas | Jimmy / Jessica | 8/6/7/7/8 · 7/6/7/6/6 |
| Às cegas | Jessica / Mika | 9/7/9/8/9 · 7/7/6/7/7 |
| Dizem e fazem? | Jessica / Pedro | 7/6/8/6/6 · 7/7/7/6/7 |
| A dois | Mika / Pedro | 7/6/5/7/8 · 8/7/5/7/8 |
| O teu percurso | Pedro (to act 2 only) | 7/6/6/6/6 |

No JS errors. Built for round 4: `funcionalidades.md` 1.90 (counts per row + a display bug in Rápido e simples, A dois «votou a
favor em todas», Às cegas labels and clue, Linhas vermelhas places/line names/skip link, Faz maioria wording + «máximo possível»,
Dizem e fazem? «tem mais N propostas sobre X», «Continuar»). Still for the owner: Faz maioria for a left voter (the left alone has 70
seats; owner Q3 kept only «faltam N»); Às cegas uncovering the losers mid-game (Mika wants them masked to the end; Jessica rated
the reveal 9).

## 10. Round 4 (last run, 14-16-12-2026) and what is left

| Game | Tester | R1 | R2 | R3 | R4 (fun/clar/trust/replay/share) |
|---|---|---|---|---|---|
| Rápido e simples | Magdalena | 7/6/7/6/6 | 7/8/7/6/7 | 7/8/7/6/6 | 7/8/8/6/7 |
| Rápido e simples | Jimmy | 7/8/8/6/6 | 7/8/7/6/6 | 7/8/6/7/7 | 7/8/7/6/7 |
| Faz maioria | Magdalena | 7/5/6/6/6 | 6/5/6/5/6 | 6/5/6/6/5 | 6/5/6/5/5 |
| Faz maioria | Jimmy | 8/6/7/7/8 | 8/7/7/7/7 | 9/8/8/8/8 | 8/7/7/7/7 |
| Linhas vermelhas | Jimmy | 7/6/7/6/7 | 6/5/6/5/6 | 8/6/7/7/8 | 6/4/3/5/5 |
| Linhas vermelhas | Jessica | 7/6/6/6/7 | 7/6/7/6/6 | 7/6/7/6/6 | 7/6/6/7/7 |
| Às cegas | Jessica | 8/6/7/8/8 | 8/7/8/8/8 | 9/7/9/8/9 | **8/8/8/8/8** |
| Às cegas | Mika | 7/6/7/6/6 | 7/6/7/7/7 | 7/7/6/7/7 | 6/7/6/6/6 (tapped the 1st card every time) |
| Dizem e fazem? | Jessica | 7/5/7/6/6 | 6/5/6/5/5 | 7/6/8/6/6 | 6/5/7/5/6 (4-way tie) |
| Dizem e fazem? | Pedro | 7/6/6/6/6 | 7/7/5/6/6 | 7/7/7/6/7 | 7/8/7/6/7 |
| A dois | Mika | 7/7/7/7/8 | 7/6/6/6/7 | 7/6/5/7/8 | 7/7/7/7/8 |
| A dois | Pedro | 8/8/6/7/8 | 6/6/5/6/7 | 8/7/5/7/8 | 8/7/7/7/8 |
| O teu percurso | Pedro | 8/7/6/6/7 | 6/5/4/5/5 | (act 2) | 7/6/6/6/7 |

No JS errors in any round. Bar (≥ 7 everywhere, 8 the target) not reached: Às cegas (Jessica) is the only full 8.

**Left (owner's call or next build):** items 1, 2, 5 and 7 done 16-12-2026 (funcionalidades 1.91; 7 was not a bug: two different bills); 3, 4, 6, 8 left by the owner.

1. **Linhas vermelhas, two text bugs (cheap):** the funnel screen says «IL, CH e AD passam as tuas linhas» even when a finalist
   crossed lines (crossing costs 2 points, it does not cut), then the result says «cruzou 3 linhas» (Jimmy: trust 3). Say «vão à
   final» whenever a finalist crossed one. The result names crossed lines by `plain()` = `cardLead(l, true) ?? l.title`; before the
   short text loads that is the official title, not the card the reader tapped (Jessica). Use the same text as the line card.
2. **Rápido e simples:** «nestas 8 perguntas» after 10 answers, the «Não sei» ones drop out unsaid (Magdalena, Jimmy): add «2 «Não
   sei» não contam». The «O que é a votação na generalidade» link on every answer reads as jargon.
3. **Faz maioria for a left voter** (Magdalena clarity 5 in all 4 rounds): the left alone has 70 seats. Owner Q3 kept only
   «faltam N»; one line «PS, L, PCP, BE, PAN e JPP somam 70» is the fix she asks for. Also: «✓ Travada · só 91 votos a favor» still
   reads as a fail to her; «Marca 3 leis» is not in the heading (Jimmy).
4. **Dizem e fazem?:** agreeing with everyone ends in an even tie (strict scoring: correct, says nothing); the bet question is still
   hard; long (3 + 3 rounds). Quotes are only from the reader's parties (by design of the field).
5. **A dois:** «Separaram-se em 5 · Voltam 3» vs «4 separados · 1 sem par» (a «Quase» counts as apart in one and not the other;
   «sem par» undefined); «(3 de 4)» needs «leis comuns»; «Como vocês IL propôs BE JPP» line.
6. **O teu percurso** (owner: keep as is): both finalists below zero in the Frente a frente («L −3 / PAN −6»), Diz/Faz/Vota points
   with no scale, very long.
7. **Data check:** the dentists' career law shows as BE «Rejeitado» in Linhas vermelhas and «Virou lei · PAN» in Dizem e fazem?
   (Jessica) — probably two initiatives on one subject; check before trusting either.
8. **Replay** stays at 5–7 in every game and every round: not a wording problem.

## 11. Interview «what would make it a 10?» (16-12-2026, all 5 testers, no play, from memory)

Ceilings they gave themselves: Faz maioria can reach 10 (Jimmy); Às cegas and A dois 9 (Mika: «nothing about politics gets a 10»);
Faz maioria 9 for a left voter (Magdalena); Dizem e fazem? 8 when you agree with everything (Jessica); Rápido e simples 8–9, Linhas
vermelhas 7 (Jimmy). Keep-one picks: Magdalena Rápido e simples, Jimmy Faz maioria, Jessica Às cegas, Mika A dois, Pedro A dois.

What they ask for, grouped (✓ = asked by 2+):

1. ✓ **Show the working at the end** (all 5): Às cegas, all picks unmasked with authors and a count per party (Mika, Jessica);
   A dois, the list of laws you split and agreed on with both answers and the parties (Mika, Pedro); Linhas vermelhas, a table:
   points before, each crossed line by card text with −2, after (Jimmy, Jessica); Dizem e fazem?, «Disse · Propôs · Votou» per
   party (Pedro); Percurso, one line per act (Pedro); Rápido e simples, the laws behind the top 3 (Magdalena).
2. ✓ **A number to beat and «last time»** (Jimmy, Magdalena, Mika): show the previous result beside this one, «repetir com leis
   novas»; Faz maioria «a tua maioria: 108 de 116» as the share line.
3. ✓ **Shorter** (Jessica, Pedro): Dizem e fazem? one round, no bet; Percurso «guardar e continuar»; Linhas vermelhas final sooner.
4. **Faz maioria:** «A esquerda sozinha tem 70 lugares; a maioria são 116» on the first screen (Magdalena, 4th time; owner Q3);
   «Marca 3 leis» in the heading (Jimmy); «Não passou: 91 a favor, faltam 25» instead of «Travada · só 91».
5. **Pedro:** a «mapa dos teus temas» (which party per theme, no overall verdict).

Not usable as asked: Às cegas «Revelar autor» cheat (breaks the game), percentages in A dois (rule: counts only), changing an answer
after the result. Several asks (progress count, live seat meter, hand-over screen, plain line under titles, counts per row) already
exist: the testers answered from memory.

**Owner 16-12-2026:** build 1 (report «Como chegaste aqui», less text, Relator style) and 2 (last result + new laws), add the 70 line (4);
Dizem e fazem? keeps its length (reading the programmes is the point); Percurso later; 5 (mapa dos temas) maybe later.
Built: 2 and 4 (`funcionalidades.md` 1.92). Item 1 built 16-12-2026 (`funcionalidades.md` 1.93): after three rounds of designs (`docs/prototipos/relatorio-jogo-2026-12-16*.html`) the owner picked **G «Só a pergunta»** of round 3; «As tuas respostas» replaces each game's «Porquê» fold in all six games.
