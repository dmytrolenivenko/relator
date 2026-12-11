# Ideias: «quem está mais perto de ti» durante o jogo (11-12-2026)

For a later session that will build the HTML options (`relator-html-examples`). Nothing here is built. Source: a read of the
games' code on 10-12-2026 (what each game already knows while it runs).

**Owner's idea:** the Funil's live dots (one dot per candidacy, higher and to the right the closer it is) were a good way to see
the progress. Give every game a live read of the same kind, so the player watches the game move.

## 0. What exists today

| Where | What it shows | Code |
|---|---|---|
| Funil, card round | `liveDots()`: one neutral dot per candidacy, **never a name** (round 1 is blind), higher/right = closer; after 3 cards a party that can no longer reach the funnel greys out (`outOfReach`) | `vota-tu-funil.ts` `liveDots`, `funnel()` |
| Funil, journey | `certainty()`: «Os 5 do funil já não mudam» (`fieldLocked`) | same |
| Funil, lines / final | chips with `−3` per crossed line; final totals in the caption | `funnel()` |
| Faz maioria | live hemicycle + «Passa / Não passa» per law + «Objetivo X de N» | `vota-tu-maioria.ts` |
| A dois | the line between the two people, pulled together or apart per card | `vota-tu-dois.ts` `line()` |
| Rápido e simples | after each answer: «+2 propôs · +1 votou como tu · −1 contra» per candidacy | `ptsLine()` |
| Às cegas, Dizem e fazem? | nothing live about parties (by design: authors are hidden) | — |

**The data is always there.** One pure call gives the whole picture after every answer:
`scoring.scoreOf(UNITS, answers, authorOf)` → `{ s, m, pct }` per candidacy (`pct` = points over the maximum), and
`pp.ledger(entries, UNITS)` for the signed points of the percurso rule (mini, claras). So any of the ideas below is a new
*view* of numbers the game already computes, not a new score.

## 1. Constraints (house rules that shape every idea)

1. **Blind games stay blind.** Funil round 1, Às cegas and the face-down cards of Dizem e fazem? hide who wrote what. A live
   read there must show **no names and no party colours** until the game itself reveals them (neutral dots, as `liveDots`).
2. **No vote recommendation, no tuning.** Show counts and distances, never «vota X». Scoring is never bent to flatter a party.
3. **Ties are ties** («empate»); never broken on seats.
4. **Small numbers lie.** Under ~3 answers show nothing or «ainda cedo»; at the end show the same numbers as the result screen
   (the live read and the result must agree; use the same function).
5. **Phone first, 390 px, ≥ 16 px text,** no emoji / no smiling faces, flat taste (no outlines on balls, no gloss, no gradients).
6. **Motion has a job:** a dot moving = someone got closer. It must not hide the card; keep it a thin strip above the card
   (the Funil's `.fn-live` height) or a tap-to-open sheet.

## 2. Shared building blocks (design once, reuse in all games)

- **A. Dot strip** (exists): N dots, x = rank, y = closeness. Neutral or party-coloured by game.
- **B. Rank ladder:** vertical list of chips, re-ordered with FLIP (`data-fk` already animates in `render`) as answers come in.
  Shows top 3 + «mais N»; tap to open all.
- **C. Delta flash:** after each answer, the chips that gained flash «+1» / «−1» for 0.6 s (the numbers `pointsWhy` already gives).
- **D. Distance race:** one horizontal track per candidacy, a marker per round (round-to-round trail, «como estava antes»).
  This is the «after round to round» view the owner remembers: a faint ghost of the previous position so you see who is rising.
- **E. Certainty line:** one sentence («3 cartas podem ainda mudar quem entra»), from `fieldLocked` / `outOfReach`.
- **F. Mini end-of-round recap:** at each round break, a 2 s card «Até agora: mais perto de ti …» (top 3, no recommendation).

## 3. Per game

### Linhas vermelhas (`funil`)
- **Data live:** `scoreOf(F.ans)` per card; `linePenalty` per marked line; `finalTotals` in the final.
- **Ideas:**
  1. Keep `liveDots` (blind in round 1) and add **a ghost trail**: each dot leaves a faint mark of where it was 2 cards ago (block D).
  2. **Lines step:** each time a line is marked, the parties that cross it drop (−3) in the live funnel; the colours are on here
     (round 1 is over), so show the chips falling into «Ficaram de fora». Plan §4 already asks for «X de N como tu» next to the rule.
  3. **Final:** a race track of the 3 finalists, a step forward per law they voted like you.
  4. **Certainty line** (exists in the journey) for the plain game too.
- **Careful:** names only after round 1; the 12-card deck makes the early reads noisy: say «ainda cedo» before card 4.

### Faz maioria (`cartas`)
- **Data live:** seats of the chosen majority, laws passed, the best possible (`mj` helpers).
- **Ideas:**
  1. **Seat-to-116 meter** under the hemicycle (already close to this): a bar that fills and clicks at 116.
  2. **Per law, who decides it:** on a failing law, the candidacy whose seats would make it pass glows («falta o PS»), computed mechanically.
  3. **Second number upfront** (§8): «Maioria com N partidos · o melhor possível: M», counting down as you add or remove parties.
  4. **Trail of your majorities:** the last 3 majorities you tried, with laws passed, so you see if you are improving.
- **Careful:** the second number never changes which laws pass; ties listed «empate» in the site's order.

### Às cegas (`cegas`)
- **Data live:** which authors' proposals the player picked in each round (`B.picked`), but the authors are secret until the champion reveal.
- **Ideas (all blind):**
  1. **Pick tally without names:** «Escolheste 3 propostas de autores diferentes» as small neutral dots that fill; the reveal turns them into party colours at the end (a payoff, not a spoiler).
  2. **Clue counter:** the pips already show the round's clue; add «mais uma pista a caminho» so the player feels the funnel narrowing.
  3. **After the reveal only:** a reverse read, «as tuas escolhas por candidatura» as a stacked bar (the closing sentence already counts them), with the favourite party marked if the player named one.
- **Careful:** nothing that lets the player infer an author before the reveal (no colours, no counts per party mid-game).

### A dois (`duo`)
- **Data live:** both answer sets; per card the verdict (Iguais / Quase / Separaram-se / Sem par); `likeGroups` per candidacy.
- **Ideas:**
  1. **Two-sided ladder:** after each card the candidacies sit between the two people (the line already pulls them); add tick marks «mais perto de A / mais perto de B» with a count.
  2. **Agreement counter** «Concordaram em N de 8» growing, one segment per law, green/grey/red (also the share number).
  3. **Who splits you:** after the last card, the 2–3 laws where they split with the candidacies on each side («Onde discordaram»).
- **Careful:** answers stay hidden until both have answered, so the live read updates only on the reveal, never mid-turn.

### Rápido e simples (`mini`)
- **Data live:** `pp.ledger` per answer; `ptsLine` already prints the grouped points of the last one.
- **Ideas:**
  1. **Running top 3** strip under the question counter: «Até agora mais perto: AD · IL · PS», chips reordering after each feedback screen (block B + C).
  2. **Bars that go negative:** a diverging mini-chart (red leftwards) of the running totals, the same one the end screen needs.
  3. **«Isto mudou»:** one line after the answer when the leader changed («Agora IL passa à frente»).
  4. **Compare with earlier days** (plan §8): ghost marks of your last 3 results on the same bars.
- **Careful:** only 10 questions and a few cands: with `N < 3` answers show no ranking.

### Dizem e fazem? (`claras`)
- **Data live:** `ans` per card id (concordo / votavas a favor / votaste), per party's quote or act; the running score is already asked for (§8).
- **Ideas:**
  1. **Running score** «Acertei N de M» (the plan's own ask), one pip per card.
  2. **Face-down stays face-down:** during Dizem/Propõem show only neutral pips (✓ agreed / ✕ not); on the flip, the pip takes the party colour of the card just turned.
  3. **Per-party agreement shelf (after the round):** «Concordaste com 3 das 4 frases de …» as small bars, one per party that spoke; counts only, never percentages.
  4. **Round recap card** between rounds (block F): which party's words you agreed with most this round.
- **Careful:** names appear only after each flip; do not rank before the first round ends.

### O teu percurso (`percurso`, outside the shell)
- **Data live:** `pp.ledger(...)` over cartas + linhas + votos; `certainty()` already exists.
- **Ideas:** block D across the acts (a race track for acts 1 → 3 with ghost positions), and «Escolheste 3; estes pesam mais» as dots that pulse when a chosen-theme law moves the ranking.

## 4. Which to build first (suggestion)

1. **Rank ladder + delta flash** for **mini** and **claras** (cheapest: the ledger exists, one strip, FLIP already in `render`).
2. **Ghost trail** on the Funil's `liveDots` (tiny change, reads as the owner remembers).
3. **Agreement counter** for **A dois** (also feeds the share card).
4. **Seat-to-116** and **who decides** for **Faz maioria**.
5. **Blind pick dots** for **Às cegas**, last, because it needs the most care with secrecy.

## 5. Questions for the owner

- Live read on screen all the time (thin strip), or only on the feedback screen after each answer?
- Party **colours** in games where names are already visible (mini, duo, maioria): yes, or neutral until the end for every game?
- A **«mudou o líder»** line: allowed, or too close to a recommendation?
- Round trail (ghost of the previous position): show for the previous round only, or the whole path?
