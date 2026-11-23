# O teu percurso: points, not percentages

> **Second round built 2026-11-20 (funcionalidades 1.53):** strict life cards by title pattern (8 cards), act 2 rounds by field size, map still during acts, anonymous points line, places reshuffled per act, blind red lines, quote duel +3/0. AI tagging of laws NOT done (owner: not now); the hand-reviewed patterns in vida.ts are the filter.
>
> **BUILT 2026-11-20, uncommitted** (owner's decisions: Diz ±3, dossier 8, keep 5 after the red lines, everything on points). Left: the owner's playtest. Not built from this plan: Frente a frente still plays 1 quote duel (not 2), and act 4 has no cap of 2 cards per author (the deal already varies the author). See funcionalidades 1.52.
>
> **Plan, 2026-11-20.** Follows [plano-percurso-9.md](plano-percurso-9.md). The owner's brief after playing it: the whole
> journey should run on **points, not %**. A party earns a **big** point when it **proposed** a law you want and a **small** one when
> it only **voted** like you, and it **loses** the same amounts when you disagree. The dossier and «Frente a frente» show
> too little (3 items each). Already done on 2026-11-20: the card's hemicycle now uses the home chart's geometry (no more stretched arcs),
> and «2 de 9» no longer sits on its own line.

## 1. What is wrong with the % today

| # | Today | Why it fails |
|---|---|---|
| 1 | The nota is the **mean of three %** (Diz, Faz, Vota) | 2 of 3 bills (67%) weighs the same as 30 of 45 card points (67%): a proof built on 2 answers can swing the result |
| 2 | Act 3: a bill counts **only for its author** (1 of 1); the others' votes are shown on the stamp but count for nothing | you see «PS votou contra» and PS does not move |
| 3 | Act 4: a card counts **only votes**; whoever wrote the law gets nothing extra | proposing a law is the strongest sign of what a party wants, and it is thrown away |
| 4 | You **cannot lose** on Faz: «não queria» = 0 of 1, the same as not being measured | proposing what you reject does not cost anything |
| 5 | AD counts as 2 groups on cards (2 × 2 points) | one candidacy, two shares of the cards |

## 2. The rule (one table for the whole journey)

Every law you answer (act 3 bill, act 4 card, dossier proposal, Frente a frente) is **queria** or **não queria**.
On cards: «a favor» = queria, «contra» = não queria, «abstenção» and «não sei» = nobody moves.

| The party… | you said **queria** | you said **não queria** |
|---|---|---|
| **proposed it** (wrote it or co-wrote it; the Government's bills count for the candidacy that forms it) | **+3** | **−3** |
| voted **for** it | +1 | −1 |
| voted **against** it | −1 | +1 |
| abstained, was absent, or its groups split (AD: PSD ≠ CDS-PP) | 0 | 0 |

- The author gets ±3 **instead of** its vote (it always votes for its own bill), never 3 + 1.
- «Importa-me muito» (at most 2 cards) doubles everything on that card, the author's ±3 included.
- **Diz** (act 2): the quote you ★ = **+2**, the one you ✕ = **−2**, the others 0. A party that wrote nothing on a topic: 0.
- **A candidacy is one unit**: AD earns one share per law, never two.
- **Red lines** stay a filter, not points: crossing one takes the party out, as today.

**Example.** A CH bill on rents, you say «queria». CH proposed it: **+3**. IL voted for: **+1**. PS voted against: **−1**. AD
abstained: **0**. The stamp says exactly this: «CH +3 · IL +1 · PS −1 · AD 0» (masked names before the reveal).

### Why this is fair (and where it is not)

- **More material is not an advantage by itself**: points go both ways, so being measured on more laws only magnifies how close or
  far a party really is.
- **A party that proposes nothing in your themes cannot earn big points.** That is the point of the rule (doing > voting), but
  small parties write less. Act 3 already deals the **same number of bills per candidacy** (`billsFor`), so there it is balanced.
- **Act 4 cards are not balanced by author**: the Government and the big groups wrote most laws. Proposal: the card deal takes
  **at most 2 cards authored by the same candidacy** out of 10 (decision Q1).
- **Diz weighs less than deeds** in raw points (4 topics × ±2 = ±8, against roughly ±15 in act 3 and ±12 in act 4 with 3 playing).
  That is a choice: what they do counts more than what they promise (decision Q2).

## 3. What the reader sees

- **Map**: the distance comes from points. The leader sits on the inner ring and the last one on the outer ring; the others in
  between in proportion to the gap. Each dot can show its points (`+14`), the podium shows points, never %.
- **Every answer shows the movement**: «+3 · +1 · −1 · 0» on the stamp or the card's back, the hemicycle stays for votes.
- **Ranking**: points, then (equal) the one measured on more laws. One ranking everywhere, as today (`scoreKey`).
- **Tie**: two parties within **3 points** (one proposal) = an honest tie (`CLOSE_POINTS` 5% → 3 points).
- **Dossier board**: «Pontos +23 · Diz +4 · Faz +12 · Vota +7 · Linhas 0» instead of «Nota 67% · Diz 50% · Faz 1 de 1 · Vota 50%».
- **«As três provas»**: the same three columns in points, with the count under each («+12 em 5 propostas»).

## 4. The dossier: everything in your themes, not 3

Today: 3 proposals per finalist (`dos.SHOWN`), one at a time. The CH screenshot says «17 propostas» in your themes and shows 3.

- Show **all of the finalist's proposals in your themes**, up to **12**, as a **list** (not one card at a time): your first theme
  first, then the others, newest first; a chip row to filter by theme. Each row: plain title, the stamp (virou lei / chumbada / em
  curso), and **Queria / Não queria**.
- **Minimum 3 answers** per finalist to go on, the rest optional. Every answer counts with the table in §2: the author ±3 and the
  other finalists' votes ±1, so the dossier can really change the result, and the screen says so.
- «Votou contra» (laws by others it voted against) stays as information below the list.
- Who leaves after the dossier: the finalist with the fewest **points** (today: the lowest share of «convence-me»), unless it is
  within 3 points of the next one (then nobody leaves).

## 5. Act 7 «Frente a frente»: enough to decide

Today: 1 quote, 1 bill each, 3 vote cards (`N_FRENTE` 3).

- **Diz**: 2 topics (one quote of each, you pick one).
- **Faz**: 2 bills of each (4), author hidden until you answer.
- **Vota**: 5 laws where the two voted differently, your themes first.
- **Desempate**: if they are still within 3 points, up to 3 more split laws, one at a time, stopping as soon as the gap is over 3.
  If it is still a tie after them, the result says «empate» honestly, as today.

## 6. Code (where it changes)

| File | Change |
|---|---|
| `scoring.ts` | new `pointsOf(answers, units, authorOf)` with the §2 table; `ptsSum` stays for the other games |
| `dossier.ts` | `wantOf` → signed points with authors ±3 and votes ±1; `combineAll` → a plain sum; `afterDossier` on points; `SHOWN` 3 → 12, `MIN_REACT` 2 → 3 |
| `percurso-prometem.ts` | `choiceOf` → ★ +2 / ✕ −2 / others 0 |
| `percurso-rules.ts` | `scoreKey`, `verdictOf`, `isCloseTwo` on points; `CLOSE_POINTS` 3; `N_FRENTE` 5 + tie-break; author cap in the card deal; `SAVE_VERSION` 7 |
| `vota-tu-percurso.ts` | map radius from points; stamps and card backs show the movement; dossier as a list; boards and the result in points; all rule texts (RULE_*) rewritten |
| `tools/test/*` | scoring, dossier and rules tests updated to the new numbers |

## 6b. Mock run, 2026-11-20 (Mika centre, Jessica left, Jimmy right)

One answer sheet for all three: 4 topics (immigration, rents, SNS, IRS) with the game's own quotes, 56 real laws (14 per theme),
up to 3 red lines and 2 «importa-me muito». A simulator plays each journey with the game's `billsFor` / `finalistsFor` and scores it
under the old rule (mean of three %) and the new one (§2). Benchmark = how often each party voted the voter's way over all 56 laws.

| Voter | Benchmark (top) | R1 all 9: old → new | R2 own pick: old → new | R3 AD, CH, PS, IL: old → new |
|---|---|---|---|---|
| Jimmy | CH 80 · IL 80 · AD 65 | tie AD/CH → **CH** (+9) | tie IL/CH → **CH** (+14) | tie CH/AD → **CH** (+14) |
| Jessica | PAN 86 · L 84 · BE 77 · PCP 74 | tie L/BE → tie L/BE | L → L | PS → PS |
| Mika | CH 64 · IL 63 · AD 58 | CH → tie AD/IL | AD → AD | CH → tie AD/CH |

Findings:
- **Points separate where % cannot.** Old: Jimmy got 3 ties out of 3 (everyone between 76 and 82%). New: one answer, 3 rounds out of 3.
- **Points are more stable for a centrist.** Old flipped Mika CH → AD → CH; new says AD or an honest tie with AD every round.
- **Same answer where the voter is clear** (Jessica): both systems agree.
- **The red lines decide round 1, not the score**: with 9 in play `finalistsFor` keeps 3, so 6 leave on lines alone. Jessica's best
  match by votes (PAN, 86%) was cut by one line before any score mattered.
- **Diz barely counts in points** (±2 per topic: at most ±4 seen, against Faz up to +22). Data says Q2 → ±3 or ±4.
- **The dossier of 12 makes Faz heavy** for parties that wrote a lot in your themes (BE +22 for Jessica). Consider counting at most 8.
- **Data bug**: the game's quote pick puts a cannabis sentence under «Imigração» (all three voters flagged it).
- Not simulated: the Diz duel of Frente a frente; the card deal is an approximation of the game's (themes in turn, newest first).

## 6c. Panel run by TAGS, 2026-11-20 (five testers, three rounds each) — and what it changed

Mika, Jessica, Jimmy, Magdalena and Pedro (Sonnet) each picked 3 life cards and answered a sheet of 16 tagged laws per card plus 3 quote
rounds, blind; a simulator played the real rule functions over three fields (all 9 · their own pick · AD, CH, PS, IL). Each tester also
flagged every law that did not belong under the card it came with.

| Tester | Expected | All 9 | Own pick | AD·CH·PS·IL |
|---|---|---|---|---|
| Jimmy (right) | IL, AD, CH | IL | IL | IL — PASS |
| Jessica (left) | L, PS, BE | BE | BE | PS — PASS |
| Magdalena (PS) | PS first | tie L/BE | tie BE/PAN | PS — PS first only among four; on her laws PS voted with her 40%, L/BE/PAN 86–90% |
| Mika (centre) | PS, L, AD | BE | PAN | CH — her answers leaned left (PAN/L/BE ~80%, AD 7%) |
| Pedro (unknown) | — | CH | CH | tie CH/IL — CH voted with him 73% |

**Tags:** about a third of the laws dealt were off the card (Segurança worst: animals, fire victims, obstetric violence, tax courts).
Each came from a loose word: «justiça», «fiscal» (also «fiscalização»), «tribunal», «vítimas», «violência», «turnos» (also «noturnos»),
«bolsa» (also «cotadas em bolsa»), «imóvel», «energia», «aditiv», «carreira». **Fixed:** each card has a tighter `match` and a `not`
(`vida.ts` `isAbout`); an immigration law is Imigração, not Segurança. Replayed on the same answers: off-card laws per run 7–13 → 0–4,
and the 0–4 left are now on the right card. Pinned in `vota-tu-vida.test.mjs` (the panel's laws). 63% of laws carry a tag (was 75%):
animals, parish borders, Lusa and defence have no card. Missing on purpose: no law on the salário mínimo or the yearly pension update
was voted this legislature.

**The government effect:** AD came last or near last for almost everyone (−4 to −25): most bills are opposition bills, readers want many,
and the governing candidacy votes against them (−1 each). Not a bug. The result now says it under «Os números» when it happened at least
3 times and the government is off the podium (`pp.govAgainst`, `govNote`).

**Quotes naming their party** (110 of 7,224, «O PS irá…», «A Iniciativa Liberal propõe») broke the blind act 2: `quotable` now drops them.

**Second panel run (same five, new tags) and the owner's calls:** off-card laws per run 1–2 (Magdalena 6–8, judgment calls). The owner decided: the card is **«Trabalho e custo de vida»** (labour rules plus prices; no minimum-wage law was voted this legislature); **sick pay** (subsídio de doença, labour rights of sick workers) is paid for time off work, so it is Trabalho, not Saúde; **veterans' pensions stay** in Reforma e idosos; blood donors' leave is on no card. Pinned in vota-tu-vida.test.mjs.

**Cards dealt by author's turn** (the owner's pick, 2026-11-20): act 4 deals first from the candidacy with the fewest of its own bills shown so far (acts 3 and 4; `rules.authorTurn`), then by theme quota as before; a party with no bill left passes. Replayed on the same answers: AD gains 2–10 points per round (Jimmy: CH alone → tie CH/AD; Mika round 3: AD last → 3rd); left readers still put AD last, now because they rejected its own bills too.

## 6d. Panel runs 3–5 (2026-11-23): 15 plays × 7 fields

Fresh sheets (other laws, other quote topics), each answer sheet scored on 7 fields: all 9 · own pick · AD·CH·PS·IL · PS·AD·CH · PS·L·PCP·BE · AD·CH·IL · L·PAN·JPP·BE·IL.

- **All 9:** Jimmy IL/AD tie · CH · CH (PASS); Jessica BE · PCP · BE (PASS); Magdalena L · BE · BE (PS never first); Mika PAN ×3; Pedro CH · CH · tie L/IL.
- **AD·CH·PS·IL:** CH wins for Magdalena (2 of 3) and Mika (3 of 3). Cause: on Magdalena's laws PS abstained 17 of 41 times (0 points), CH voted for 23 (+1 each) and wrote pension/health bills she wanted. Honest by the rule (abstention = 0); open decision.
- **Asked by most testers:** each law once across cards (11/15); near-identical bills (6 on hospital boards, 3 on sick pay, 3 on meal allowance, 4 on the 65/40 pension) shown as one (10/15); long texts cut to the first sentence + «ver mais» (9/15); Act 2 shorter (2 rounds, ≤5 sentences), acronyms explained, PDF hyphens («Muni-cipais») fixed; dossier ≤5; «porque» per party on the result; a «não percebi» answer apart from «não sei».
- **Built 2026-11-23 (funcionalidades 1.55):** abstention stays 0 and the result counts it; one pool per journey (other games' laws and near-twins last, `familias.ts`); act 2 at most 2 rounds and 5 sentences; dossier at most 5, one at a time; PDF hyphens joined. Law texts left as they are (the owner: fine). Diz e faz and Caso aberto now read the shared seen list too (§6e).

## 6e. Games panel, round 1 (2026-11-23): the five hub games in the real app

> Follow-up: `plano-jogos-linhas-pontos.md` (red lines as −3, built 2026-11-23, funcionalidades 1.57).

Same five testers, real browser (`.jogos-proto/play/pt-server.mjs`, app on :4300), 3 games each, every game played 3 times, honestly, one tap per decision.
Fun (mean): Às cegas 7 · Diz e faz 7 · Cartas 6.7 · Funil 6 · Caso aberto 6. No JS errors.

- **Found:** the same law in 3 games (dentist career, Lusa, rents); **Funil crowned JPP 3 of 3** (JPP votes against 5% of laws, so «tem de passar» lines never cut it and «concordo» wins its final); three games, three winners, a near tie named as one winner; PS low by abstaining; «Escolher por tema» dropped the life cards; Madeira-continente law in the pool; Budget cards «Texto demasiado longo para resumir»; Caso aberto's question read both ways and its verdict counted bills, not shares; a clue that left one suspect.
- **Harness, not the games:** the «wall of text» and the «BUTTON» labels were closed folds the text reader printed (fixed in `pt-server.mjs`); the «reset to the start» was a tap landing on the menu while numbers shifted.
- **Built (funcionalidades 1.56):** one seen list for every game; Funil red lines and final balanced on the parties in play (`DeckEnv.only`); the pool cut to playable laws (it was never applied) and too-long texts out; REGIONAL catches «Madeira-continente», «continuidade territorial»; life cards only, no emoji; «De outro tema» not on a law tagged with a picked card; «por pouco» on Funil, Cartas, Diz e faz; Caso aberto asks «de quem querias mais propostas?», judged by share, clue never below 2 suspects.
- **One point system (the owner's idea, 2026-11-23):** every game scores like the Percurso: the author counts its law 3 times, every other party once, abstention worth half (0 on the ±1 scale), the reader's «Abstenho-me» counts for nobody. Each game keeps its own display (% of possible points; the Percurso, signed points). Side effect: a random player no longer favours parties that abstain; AD (almost never abstains) is now first for 23–26% of coin-flip players — spread, not lean; the fairness bar went 20% → 27%.
- **Tags still disputed:** Saúde = hospital-board governance; Reforma = firefighters, military and police pensions, crimes against the elderly; Impostos = child benefits, childminders; Casa = squatting as a crime; Segurança = domestic violence, no street crime; no IRC/small-business law under Impostos.

## 7. Decisions for the owner

- **Q1** Act 4 cards: cap each candidacy at 2 authored cards out of 10? (recommended: yes)
- **Q2** Diz ★ +2 / ✕ −2, or the same weight as a proposal (±3)? (recommended: ±2, promises < deeds)
- **Q3** Show the points on the map dots before the masks come off, or only the order? (recommended: show them, it is the fun)
