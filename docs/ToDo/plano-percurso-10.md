# O teu percurso 10: every act one moment, the site's own look to the end

> **Built 02-12-2026 on branch `percurso-10`, not committed** (the owner reviews first). Follows [plano-percurso-9.md](plano-percurso-9.md).
> Owner's brief (playthrough with screenshots, 02-12-2026): "each act has to feel separate and important; 5 to 8 don't feel right;
> act 7 is a pile; O teu dia is partly broken and a mess; remove the Angular slop; the map panel is awful yellowish".

## 1. What the owner found

| # | Where | Problem |
|---|---|---|
| 1 | Act 1 | choosing who plays and what to change is a set-up, not an act |
| 2, 5, 7 | Acts 2–5, pinned map | each act tinted the map panel (cream, grey, green, pink): read as stains |
| 3 | Act 2 | ★ chosen, no ✕: the button said «Nenhuma: seguinte», as if nothing was chosen |
| 4, 6 | Covers | a boxed summary line, a boxed podium of three tiles, the map: too heavy between acts |
| 7 | Act 4 | «Importa-me muito» invisible (styled for a dark background) |
| 8 | Linhas cover | the striped red tape looked aggressive |
| 10 | Reveal | one tap per mask, 9 taps: slow, not fun |
| 11 | Reveal | «O que defendem os partidos» in the middle of the journey |
| 12 | 5–8 | tables, bordered cards with colour edges, green-framed folds: not Relator's look |
| 13 | Dossier | once every proposal was answered, they could not be seen again |
| 14 | Dossier | «Mais sobre X» in a green-framed box |
| 15 | Frente a frente | liked; check it, improve it |
| 16 | Result | a pile of sections with no order |
| 17 | O teu dia | one long, partly broken page; should be interactive |
| — | Act 7 cover | found while fixing: it said «O teu percurso acabou em IL» and showed the podium: the result was given away before its screen |
| — | Result | the «Pontos» row of «As três provas» drew a cut box (radius + top border) |

## 2. What changed

| Where | Now |
|---|---|
| Structure | «Antes de começar» (who plays, what to change) is the set-up, act 0, not on the timeline. **Frente a frente is act 6 of its own.** Acts: 1 O que prometem · 2 O que queres · 3 Como votaram · 4 Linhas vermelhas · 5 Caem as máscaras · 6 Frente a frente · 7 O teu resultado · 8 O teu dia. `actOf` is exported and the hub's «Continuar no ato N» reads it. |
| Covers | the summary is one short centred line (no box); the podium is one slim row (Ponto, name, points; ★ on the leader), no box, no heading; the map. Act 7's cover shows none of them (no spoiler), act 8's neither. |
| Pinned map | one white panel in every act; the per-act tints and the scenes' tints are gone (scenes sit on `--band`). |
| Linhas cover | one thin dotted red line on the floor, three stay, two faded behind it. |
| Act 2 | «Seguinte» / «Fechar o capítulo» whatever was chosen. |
| Act 3 | «Importa-me muito» in ink on white, green when on. |
| Act 5 reveal | the bet, then **«Tirar as máscaras»**: the masks fall on their own, furthest first, 0.65 s each («Saltar» skips); then a pause on the named map with the bet's answer and «Ver os finalistas». |
| Act 5 finalists and dossier summary | one component, `finRows`: a row per finalist on the band (Ponto in its colour, name, Diz · Faz · Vota · Linhas small, points big). The table, the bordered `.dsum` cards and the mini map are gone; «O que defendem» left the journey (it is in the result's «Mais»). |
| Dossier | a finalist whose proposals were all answered shows them as a list (`seenList`: what you said, the plain title, what happened). «Mais sobre X» and «Quem saiu» are `.pt-fold` rows (hairline + chevron, no box). |
| Act 6 Frente a frente | a face-off board: the two Pontos in their colours facing each other, the live points under each; the leader rises, claps and wears the ★. Logic checked (Diz → Faz → Vota, a step with nothing skips, a run with no cards ends). |
| Act 7 result | three layers: **the reveal** (big Ponto, name, the verdict sentence, «Certeza: X» as a pill, «O Frente a frente virou o resultado» when it did, the bet) · the squares, **«As três provas»** (Pontos row fixed) and **«Com quem chega a 116?»** · **«Mais sobre o teu resultado»**, one closed fold each: Porquê, Tema a tema / Para a tua vida, Com quem vota, Fora da tua lista, E se…, Como chegaste aqui (funnel + certainty path), As leis que pesaram, Os números, Orçamento, then the «O que defendem» line. The share map, «Ir para o dia», and «Regras e dados» last. |
| «Com quem chega a 116?» | Maioria inside the journey (it was the one game the journey did not use): the result's seats today on a 230 bar with the 116 mark; partners as chips, each with its seats and how often it voted like the result in the reader's themes (`dossier.companyAll`); taps add/remove; the line says the majority and the partners' average. Seats today and recorded votes, never a forecast. Screen only. |
| Act 8 O teu dia | four steps with a strip: ① **Onde votas?** (the district picker, «Não sabes se podes votar?» → Posso votar?) ② **O teu círculo** (seats today, the finalists' share, the result's deputies there; one column, the old 3-column grid broke it) ③ **A cabine** (the practice ballot, cross, fold, urn) ④ **Até ao dia** («Como se vota», the end buttons). |

## 3. Games the journey now uses

Questionário (act 3 cards), Linhas vermelhas (act 4), Palavras e votos (Diz · Faz · Vota, Frente a frente), Às cegas (blind proposals, act 2),
**Maioria** (act 7, new), Posso votar? (act 8). Not used: «Quem escreveu isto?» (the bet covers the guess; a
full guess per dot was too slow for the reveal the owner wanted faster).

## 4. Files

`web/src/app/features/vota-tu/`: `vota-tu-percurso.ts` (CHAPTERS, `actOf`, cover, reveal, `finRows`, `seenList`, Frente a frente board,
result, `maioriaSec`, `dia` steps), `vota-tu-hub.ts` (act number), `scenes.ts` (Linhas), `dossier.ts` (`companyAll`),
`vota-tu.component.css` (block «O teu percurso 10» at the end; tints, podium, joker, takeaway edited in place).
No save-format change (the act numbers are display only; `P.ch` indexes are unchanged).

## 5. Left

- The owner's playtest on a phone and a PC.
- `docs/design.md` §13.1 and `docs/funcionalidades.md`: add the percurso 10 entry once the owner keeps it.

## 6. Second round (02-12-2026, after the panel: Mika 6.5, Jimmy 7, Jessica 7)

The panel agreed on three things: act 6 was not a duel (12 cards, and its cards moved every finalist, so a duel PCP vs PAN ended on CH);
act 4 had no ending (you closed it and never saw who crossed what); and one red line knocked out a party with no word on how close it was.

| Fix | Now |
|---|---|
| Act 6 a real duel | its quote, bills and cards move **only the two** (`duoUnits` in `dizEntries`/`fazEntries`/`votaEntries`; the lead line and the moves line read the duo); **the result is between the two** (`verdict` on `P.duo` once the final started); 1 bill each (`N_FRENTE_BILLS` 1), 3 cards (`N_FRENTE` 3), up to 2 tie-break cards (`N_TIEBREAK` 2): 6 to 8 answers, was up to 12; a last screen **«X ganhou o Frente a frente»** (`finalEnd`): the duel's own points, both Pontos (winner claps, loser sad), the totals and whether it is an honest tie |
| Act 4 its own ending | «Fechar o capítulo» opens `linhasEnd`: «Saem 4. Ficam 5.», each line with who crossed it (−3 each), who leaves (with why), who stays; masked names; «Mudar as linhas» goes back. `P.lx` (saved, optional field) |
| What a red line cost | `cutWhy`: «sem a tua linha 2, ficava» when one line alone made the difference, «os mesmos pontos que X: fica quem foi medido em mais respostas» on a tie for the last place; on the act 4 ending and in «Quem saiu, e porquê» |
| Tie for the duel | the dossier summary says it: «PAN tem os mesmos pontos que L: vai L, medido em mais respostas» |
| Also | «Com quem chega a 116?» also on a tie (choose which of the two to start from); the result's folds down to 5; act 8 «O único deputado de X aqui», «assinou N iniciativas»; the editorial «é o normal para quem não governa» removed; no pinned map over act 4's ending |

## 7. Third round (02-12-2026, after the second panel: Jessica 7.5, Jimmy 7.5, Mika ~7.5 on acts 4–6 only, her browser died)

| Fix | Now |
|---|---|
| Act 6 end contradicted the result | the headline is the **total** («X chega ao fim à frente» or «Empate: X e Y a 3 pontos ou menos»); who did more in the duel is one smaller line; each side shows its arithmetic «+5 antes · −2 aqui» under the total |
| «sem a tua linha 3, ficava» read as cut off | «sem a tua linha 3, estaria na final» |
| Act 4 ending cut the laws' titles with «…» | the full plain title |
| «Final 5 pts» for a finalist that never played the duel | the column is «Frente a frente: jogou / ·» |
| «Certeza: Dividida · Cada parte do jogo apontou para o seu partido» | «As partes do jogo apontaram para partidos diferentes.» |
| «Diz ·» on a finalist with no quotes | «sem frases» / «sem programa» |

Then fixed too: act 8 shows at most 2 deputies per party and drops «Mais escreve sobre» when the deputy is already starred for the reader's themes; the dossier skips a finalist with no proposals (its tab stays); «ganhou» in «As três provas» only on a gap over 3 points (else «empataram»); the reveal map has room above and the ✕ badges sit clear of the names.

## 8. Fourth round (02-12-2026, the owner's playthrough)

| Ask | Now |
|---|---|
| Act 1 «at least 3, maybe 4 rounds» | `MIN_PM_ROUNDS` 4: rounds per topic rise until there are 4 (at most 4 per topic), whatever the field |
| Act 3 «10 cards is overkill» | `N_CARDS` 6 |
| Dossier «even with no proposals I want to see the ones I saw; it is an analysis, add investigation» | «O processo de X» (`caseFile`) on every finalist: Disse / Propôs / Votou / Linhas vermelhas, each piece for or against the reader, a tally; shown with or without new proposals (the skip of empty finalists undone) |
| Act 6 «not related to the theme I chose» | the Diz quotes come from the reader's own topics first (`roundsOfTopics`), then the themes' other topics |
| Act 6 «more rounds, see a few times what they said and did» | Diz 3 rounds (`N_FRENTE_DIZ`, state `fds`/`fdps`/`fdi`, never the same quote twice), Faz 2 each (`N_FRENTE_BILLS` 2), Vota 3, tie-break 2. Save format v10 |
