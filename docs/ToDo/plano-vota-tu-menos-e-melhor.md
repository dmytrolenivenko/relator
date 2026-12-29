# Plano: Vota tu, one score and fewer games (29-12-2026)

## 1. Why: the score today measures your yes/no habit

Simulation on `votes.json` (535 contested bills, 20 000 players × 10 random laws,
now as a seeded test in `tools/test/vota-tu-universal.test.mjs`).
Parties vote «a favor» on very different shares of bills: AD 20 %, PS 35 %, IL 33 %, CH 50 %, PCP 47 %, L 65 %,
BE 67 %, PAN 78 %, JPP 79 % (most bills are the opposition's; the government side rejects them).

Who comes out first, **plain count** (+1 same vote, ½ abstained, 0 opposite):

| Player | AD | PS | CH | IL | L | PCP | BE | PAN | JPP |
|---|---|---|---|---|---|---|---|---|---|
| random 50/50 | 22 | 7 | 15 | 14 | 7 | 10 | 9 | 8 | 8 |
| says yes 70 % | 6 | 4 | 16 | 8 | 9 | 6 | 10 | 19 | **22** |
| says no 70 % | **49** | 7 | 8 | 15 | 3 | 10 | 5 | 2 | 1 |
| thinks like PS | 5 | 62 | 1 | 4 | 7 | 3 | 5 | 5 | 6 |

**Changed the same day (panel, 29-12-2026).** The first fix weighted each answer by how rare it is for the reader
(«esperado»). On paper it removed the bias. On the screen it ranked a party with 2 «como tu» / 4 «ao contrário» above one
with 6 / 2 (Mika), and gave an honest all-Sim reader a 4-way tie of PS 4·5 with Livre 8·1 (Magdalena). In the simulation
19 % of winners were beaten on both counts by another party. A rule the reader cannot check on the screen is not fair.
Dropped. The fix moved to the **deck**.

Same data, 10 laws. Columns: AD first for a «Não 70 %» reader · JPP / PAN first for a «Sim 70 %» reader · PS found by a
PS thinker · IL found by an IL thinker · winners beaten on both counts by another party:

| Rule | AD («Não») | JPP / PAN («Sim») | PS | IL | Beaten on both |
|---|---|---|---|---|---|
| plain count, random deck | 49 | 22 / 21 | 63 | 91 | 0 |
| habit weighting (dropped) | 17 | 3 / 6 | 70 | 93 | **19** |
| **plain count, balanced deck (chosen)** | **21–24** | 15 / 13 | 57–60 | 93 | **0** |

Balanced deck = each card is drawn from the half of the candidates that keeps every party's «for» and «against»
votes closest to even. The bias is cut by half and the score stays exactly the counts on screen. Honest limit: about
1 in 5 «Não» readers still get AD first (the pool itself is mostly opposition bills), and with 10 laws close parties
(L / BE / PCP) are often not separated: the result then says «empate».

## 2. The universal score (one rule, every game)

For each party, on the laws you answered Sim or Não:

- **Score = como tu − ao contrário.** Voted like you +1, abstained 0, the other way −1. «Não sei» / «Abstenho-me» do
  not count. The proposer counts like any vote (author × 1.25 removed). A candidacy whose groups split = abstained.
- **Deck**: balanced (above): `scoring.balancedDeck` in every game, `mini-rules.balancedHalf` in Rápido e simples.
- **Linha vermelha** (your «Inegociável», max 3): a party that voted against it −2, abstained −1. Same in every game.
- **Empate**: equal scores share first place.

On screen: the bar is how often the party voted like you; the number beside it is the score. Tap a party = its laws
(your answer · its vote). Tests: `tools/test/vota-tu-universal.test.mjs` (rule units + the simulation on the real
votes, fixed seeds) and `tools/test/vota-tu-fair.test.mjs` (the balanced deck).

## 3. What each thing becomes

| Today | Becomes | Concretely |
|---|---|---|
| Rápido e simples | **The party finder** (stays) | 10 laws, Sim / Não / Não sei, plus «Inegociável» on up to 3. Universal score. Result = bars + empate rule. |
| Linhas vermelhas | **Removed as a game** | Its idea lives on as «Inegociável» in Rápido e simples and the Percurso. |
| O teu percurso | **Stays, screens frozen** | Only its scoring is switched to the universal score, so it cannot disagree with Rápido e simples. |
| Faz maioria | **Interactive game** (rebuilt) | See §4. |
| Dizem e fazem? | **Stays** | «Vota» part uses the universal score. Its «Disse / Votou» pair also shows on the Rápido e simples result, one line under each of the top parties: «Programa: "…" · Votou: contra PL 365». |
| Às cegas | Stays | Universal score for the reveal. |
| A dois | Stays | Universal score; a party is named only with ≥ 4 laws both of you answered. |
| — | **Esta semana** (new) | See §5. |
| «Qual é o meu partido?» (other session, 29-12) | **Not a new game** | It answers the same question as Rápido e simples. Two finders could give one person two different parties. Its dossier work feeds the «Disse / Votou» lines instead. |

Hub after: Esta semana · Qual é o meu partido? (= Rápido e simples, renamed) · O teu percurso · Faz maioria ·
Dizem e fazem? · Às cegas · A dois.

## 4. Faz maioria, interactive

1. Screen 1: the hemicycle, 230 grey seats, a line at 116. Party chips under it. Tap a chip = its seats fill in its
   colour and the count runs («86 / 116»). The line lights green at 116+. No text needed: the gap is visible.
2. Screen 2: a law appears («Teto às rendas»). The seats of your coalition turn green (for), red (against), grey
   (abstained), from the real vote. If green < 116: the law falls, the seats shake.
3. You can swap one party mid-game (one tap) and see which laws your new majority would pass.
4. End: «A tua maioria passava 6 de 10 leis que querias» (big), last result beside it, the list one tap away.
   No party ranking (it is not a finder).

## 5. Esta semana (new): you against Parliament

1. Daily job writes `semana.json`: the bills voted on generalidade in the last plenary week (up to 5, the most
   divided). Holiday week: the last plenary week, its date big.
2. You answer Sim / Não on each. Then each law flips: how Parliament voted, who voted what, «Passou» / «Chumbou».
3. End: «Tu passavas 4 de 5. O Parlamento passou 1.» + last week beside it. **No party ranking** (5 fixed laws cannot
   be scored fairly). Your answers go to O meu registo, where the universal score uses them with all the rest.
4. Tile on hub and home: «Nova esta sexta» / «Jogado · nova em N dias».

## 5b. State (29-12-2026)

Step 2 built in the worktree `c:\repos\relator-universal`, branch `pontuacao-universal` (off `percurso-9`), **not committed**:
`scoring.ts` (fitOf = como tu − ao contrário, TIE_FIT 0.5, fitKey, leadersOf; scoreOf / rankOf / shortlist / seatOf / fieldLocked /
netOf / finalNet on it; author bonus gone), Rápido e simples (+ `balancedHalf` deck), A dois (`dois.ts` fitsOf, pinned equal to fitOf),
Dizem e fazem? (its own Propõe ±2 kept; rule text fixed from ±1,25 to the real ±2), Linhas vermelhas / funnel, the seat; rule texts.
Habit weighting was built, played by the panel and dropped the same day (§1). Suite 809 pass, `tsc` clean. **Not switched: O teu
percurso** (keeps its own half fix, `percurso-pontos.ts` HABIT = 0.5; another session was editing it). Panel round 2 on the plain rule:
running.

Panel issues not about the score (to do): Linhas vermelhas says «cruzou 4 linhas» identically for PS and CH (show points lost) and cuts
AD with no reason shown; an extra card after «Não sei» on the last card; a first tap sometimes lost or doubled (lock ~300 ms); Dizem e
fazem? picker says «Continuar com 5 partidos» with 4 lit; «Como chegaste aqui» shows «− AD PS – L BE» unexplained; the «Regra» folds
cannot be opened in the playtest text view.

## 6. Order

| # | Step | Owner's part |
|---|---|---|
| 1 | Merge + put December live; `finish:` event in every game | merge to `release` |
| 2 | Universal score in `scoring.ts` + the simulation test; switch every game to it | play 2 games, check results feel right |
| 3 | «Inegociável» in Rápido e simples (+ Percurso), Linhas vermelhas off the hub | — |
| 4 | Esta semana | play it on a Friday |
| 5 | Faz maioria interactive | play it |
| 6 | «Disse / Votou» lines on the finder's result | check 3 parties' lines |
| 7 | Ship, 2 weeks of real numbers, then decide what nobody finishes | read the table |
