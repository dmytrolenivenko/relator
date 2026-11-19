# O teu percurso 9: every act weighs, one honest answer

> **Built 19-11-2026 on branch `percurso-9`, not committed** (the owner reviews the changed files first). Follows
> [plano-percurso-8.md](plano-percurso-8.md). Owner's brief: "fun, real, important, honest: it has to slowly bring us to one
> correct decision, or 2–3 close parties, and feel like you KNOW who to vote for". Card text is not touched (the AI packages
> of [RUN-PLAN-explicacoes.md](RUN-PLAN-explicacoes.md) improve it on their own).

## 1. What was wrong (playthrough of 19-11-2026)

| # | Problem | Why it matters |
|---|---|---|
| 1 | Act 2 «assinava» was a tick list of quotes nobody opposes («médicos de família para todos») | everyone signs everything: the proof «Diz» measured almost nothing |
| 2 | Act 3 «só uma pode passar» paired two unrelated bills and wrote «não queria» on the other one | a false choice, and an answer the reader never gave |
| 3 | The result ranked with a smoothed score, `(s+1)/(m+2)`, while the map and «1.º lugar» used the % | the same screen said "CH is 1st with 60%" and "without your lines the closest was PAN (53%)" |
| 4 | Three different «votou como tu» numbers on one screen; «querias 4 de 5» vs «2 de 3» in the dossier | nothing to trust |
| 5 | Nothing narrowed: the map moved, but nobody said who led until minute 25 | no race, no "I'm getting closer" |

## 2. What changed

| Act | Before | Now |
|---|---|---|
| 1 | up to 4 topics | **«Com quem jogas?»**: 3 to 5 candidacies the reader is weighing, or all 9 (default all). Fewer = fewer quotes per screen and more evidence per party. Then the topics. The journey owns its field; the hub's «Quem queres comparar?» no longer changes a journey under the reader. |
| 2 «O que prometem» (Diz) | tick every quote you'd sign | per topic: **① the quote you'd sign first (★)**, **② optionally the one you'd never sign (✕)**. ★ 2, ✕ 0, the rest 1 of 2 (`choiceOf`). Forced choice separates parties even on consensual quotes; the ✕ is where values show. |
| 3 «O que queres» (Faz) | 9 duels «só uma pode passar» | **real bills one at a time**, «Queria / Não queria / Não sei», then **the stamp**: what happened (Virou lei / Chumbada / Em curso), whose it was (masked «Partido N») and who of those in play voted against («Querias, e chumbaram-na»). 3 bills each with 3 playing, 2 with 4–5, 1 with more (`billsFor`). |
| every cover from 3 | a takeaway line | **the podium**: the three closest so far with their %, masked until act 6, and whether the gap is «muito perto: ainda pode mudar» or «já se destaca». The map's closest dot wears a **★**. |
| 5 red lines | 3 finalists | the same; with only 3 playing, **2** go on (`finalistsFor`), so the lines always take someone out |
| 6 reveal | masks off | **the bet first**: «quem é o ponto com a ★?» (optional, counts for nothing). Judged once, at the first mask, against the ★ dot then. The names table now has the three proofs: Nota · Diz · Faz · Vota · Linhas. |
| 7 result | verdict + % + «Porquê» list | verdict with the map % only; the bet's answer; **«As três provas»**: the result and its closest rival side by side (Diz / Faz / Vota bars with counts, Linhas, Nota) and one sentence «X ganhou em Diz e Vota; empataram em Faz»; **«E fora da tua lista?»** with a chosen field: the closest of those left out on the same cards, said plainly if it voted more like you. «Porquê» moved under «Mais». |
| 4 «Como votaram» (Vota) | 10 cards, the back says how many voted like you | the back also says who leads now: «★ Na frente: Partido 3 · 58%», and «★ Partido 3 passa para a frente! Era Partido 1» when the answer changed it |
| 5 red lines | the cut appeared only on the next screen | **live preview**: «Se fechares assim, saem Partido 2, Partido 5 e ficam…», and the dots that would leave fade on the map before anyone leaves; long law cards fold to four lines (the full text one tap away, card text unchanged) |
| 6 dossier | a fact sheet with five text sections per finalist, then bills answered with their outcome already showing; the D/F/V board | each finalist opens on one strip (Nota · Diz · Faz · Vota · Linhas), four tiles and **one** programme quote, the rest under «Mais sobre X»; each bill is answered first, then gets the same stamp as act 3; the board is gone (the names table shows the proofs); the «O que defendem» link stays |
| Frente a frente | a points tally of the final only, «Carta N de 5» (it deals at most 4) | a showdown: the two names with their live map %, the leader gold, the lead line on each card's back; the result's cover says when it turned the result («O Frente a frente virou o resultado») |
| 8 «O teu dia» | the practice ballot listed only the parties played; the cheat-sheet had % without names | the ballot lists every candidacy, as the real one does; the cheat-sheet names each line and stars the result |
| all | two ranking formulas | **one**: the % the map shows, then the one measured on more points (`scoreKey`), for the map, podium, verdict, «E se…» and Frente a frente |

The dossier no longer pads a finalist's proposals with other themes (the herança bill in a health game), and its summary
shows the same «Faz» the map uses (act 3 + dossier). The Act 3 cover scene is one desk, one bill, a stamp (was two desks and «ou»).
Save format v4: older saved journeys are dropped.

## 3. Why these and not others

- **Field of up to 5, not forced.** The owner asked "reduce to up to 5, or not?". Both: the default stays all 9 (the surprise is
  part of the point), and choosing 3–5 is offered first. The outsiders check keeps it honest, since the cards hold every party's vote.
- **★ then ✕, not a full ranking.** Two taps per topic. Ranking eight quotes would be a chore; one ★ alone misses rejection,
  which is where the programmes differ most.
- **Bills one at a time, not same-topic duels.** Bills carry a committee, not a programme topic, so a fair same-topic pair
  cannot be guaranteed. One bill and an honest yes/no is always true; the stamp gives the moment the duel had.
- **The podium is masked.** It shows the race without telling the reader whom to like.
- **Nobody leaves before the red lines.** Narrowing is shown (podium, ★), never forced; only the reader's own lines cut.

## 4. Files

`web/src/app/features/vota-tu/`: `vota-tu-percurso.ts`, `percurso-rules.ts` (`billsFor`, `billsPerCand`, `finalistsFor`,
`MIN_FIELD`/`MAX_FIELD`, `scoreKey`, save v4; `billDuels`/`ringPairs`/`verdictsOf` removed), `percurso-prometem.ts` (`choiceOf`,
`Pick2`, `minSpeakersFor`; `saidOf` removed), `scenes.ts` (act 3), `vota-tu.component.css` (block «O teu percurso 9»).
Tests: `tools/test/vota-tu-percurso-rules.test.mjs`, `tools/test/vota-tu-prometem.test.mjs`.
Docs: `docs/funcionalidades.md` 1.49, `docs/fluxos/vota-tu-percurso.html`, this file.

## 5. Left

- The owner's playtest on a phone (headless runs with 3, 5 and 9 parties finished the whole journey).
- Not done on purpose: card text (the AI packages), the hub (separate review).
