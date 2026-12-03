# Vota tu: seven games → six, each one answer (2026-12-03)

## Why
Owner's rule (2026-11-24): each game exists because it answers a question no other game answers. People come for answers,
nobody plays them all. Audit of `catalogo.ts` on 2026-12-03:

- **Às cegas** («Gostas das ideias ou do partido?») and **Quem escreveu isto?** («Conheces mesmo os partidos?») give the same
  discovery: what you think of the parties is not what the record says. Às cegas already asks the favourite before playing
  (`FAV`), lets you guess the champion («Achavas X. Era Y.») and compares. Quem adds per-bill guessing, which is a quiz.
  → **Keep Às cegas, retire Quem.** Bring Quem's best part (the closing sentence in counts: «Querias 5 propostas… Eram: 3 do CH,
  1 do PS, 1 do L.») into Às cegas' result. Quem's «A dois» mode is already the A dois game.
- **Palavras e votos** asks «Passaram das palavras à lei?» but ends on «com quem concordas» + a ranking: the same ending as
  four other games. → **Lead the result with its own answer** (said → proposed → became law, per party), the ranking below it.
- Owner decision: **no new game.** The groups stay: Sobre ti · Sobre os partidos · A dois.

Shelf after:

| Group | Games |
|---|---|
| Sobre ti | Questionário · Linhas vermelhas · Às cegas |
| Sobre os partidos | Maioria · Palavras e votos |
| A dois | A dois |

Plus O teu percurso (the full road) and O que defendem (the tool), unchanged.

Owner rules that apply (do not break): no game is redone, only result screens change; no new screen; plain Portuguese only
(no English in the UI); copy the nearest sibling's code and CSS; docs updated in the same work.

## Work on a branch
`git checkout -b votatu-seis` from `master` in `c:\repos\relator` (plain checkout, never a worktree). Leave it **uncommitted**:
the owner reviews and commits.

## Step 1 · Retire Quem escreveu isto?
1. `catalogo.ts`: remove the `quem` entry from `GROUPS` (`Sobre os partidos` keeps Maioria + Palavras e votos).
2. Old links: `?jogo=quem` (and any `/vota-tu/...quem...` route if one exists) **open Às cegas**, the same way `diz` → `claras`
   and `maioria` → `cartas` are handled in `vota-tu-engine.ts` `openGame()` (add a one-line comment saying why).
3. Remove the game from the code: `vota-tu-quem.ts`, `quem.ts`, `tools/test/vota-tu-quem.test.mjs`; `createQuem` and `quem`
   from `vota-tu-engine.ts` `GAMES`; `'quem'` from `GameId` (`vota-tu-types.ts`); its line and picture in
   `vota-tu-menu.component.ts`; `QUEM_PIC` and its door in `vota-tu-hub.ts`; any `S.sig('quem', …)` / CSS used **only** by Quem.
   **Before deleting anything** grep for every export of `quem.ts` (`outcomeOf`, `rng`, `shuffle`, `daySeed`, `isBlocked`,
   `isGovBill`, `billsByOwner`…): if any other file imports one, move that function to where it belongs instead of deleting it.
   CSS: a class is deleted only if no remaining `.ts`/`.html` uses it (`cq-*` is shared with A dois: check each one).
4. Stored data: keep `'relator.votaTu.quem'` in the «Apagar tudo» list in `registo.component.ts` (old browsers still hold it).
   The caderneta («O que guardaste») may hold a saved `quem` result: it must not crash and must not show a door to a game that
   is gone. Check how the hub reads caderneta ids and drop unknown ones quietly.
5. `candidaturas.ts:110` comment mentions «Caso aberto»: reword to what still uses it.

## Step 2 · Às cegas result carries Quem's sentence
Only the result (`reveal()` in `vota-tu-cegas.ts`, the `endScreen` sentence/why). No change to the bracket, the rounds, the clues.

1. Make the favourite question count: today it is optional and the line (`favLine`) sits under the verdict. Keep it optional,
   but on the first screen say what it is for, in one short line (e.g. «Diz de que partido gostas mais: no fim vês se as tuas
   escolhas concordam.»). Copy the look of the existing first-screen choices.
2. Add Quem's closing as a counts-only sentence built from what Às cegas already has (`B.picked`, `authorParty`):
   «Escolheste 12 propostas. Eram: 5 do CH, 4 do PS, 3 do L.» — candidacies (AD once, Governo counted as the candidacy that
   forms it, same rule as `authorParty`), biggest first, counts only, never %. With `FAV` set, end it with the comparison
   («Antes disseste PS: 4 das 12 eram dele.»). Put it right under the verdict, folding `favLine` into it so the answer reads as
   one short paragraph, not two. Remove the «Os teus 3 mais escolhidos» line from `why` (now said in the sentence).
3. Write the counting as a **pure function** (new small file next to `vota-tu-cegas.ts`, or in an existing cegas rules file if
   there is one) with a test in `tools/test/` like the other `vota-tu-*.test.mjs` (ties, Governo, AD once, no FAV, FAV absent).
4. Update `RULE_B` with one sentence on how the count is made.
5. The catalog line for Às cegas: `text` may mention the guess: «Propostas sem autor, duas a duas. No fim vês de quem eram.»

## Step 3 · Palavras e votos ends on its own answer
Only `endView()` in `vota-tu-claras.ts`. The game, the rounds, the bets and the points stay.

1. New headline (the `sentence`): the answer to «Passaram das palavras à lei?» on this theme, for the parties in play, from
   `cr.factsOf(u, m.quotes[u].length, m.acts)` (`n` = sentences written, `leis`/`recs` = proposed, `lei` = became law):
   one line per party, three steps «Escreveu · Propôs · Virou lei» with counts (e.g. «PS: escreveu 6 · propôs 4 leis · 1 virou
   lei»), ordered by the furthest step reached. Over it one plain sentence, e.g. «Em Habitação, 2 de 6 partidos passaram das
   palavras à lei. 3 escreveram e não propuseram nenhuma.» Then `betEnd()` (the reader's bets) right after.
   The pure part (who reached which step, the sentence counts) goes into `claras-rules.ts` with tests in
   `tools/test/vota-tu-claras.test.mjs`.
2. The ranking («com quem concordas», `rows`, `why`) moves **below** as a second block with its own small heading
   («Com quem concordas, pelas tuas respostas»). Nothing removed.
3. The `silent` line in «A resposta» repeats the new headline: drop it there.
4. Check the signature moment (`sigA`) still makes sense over the new headline; if it names the winner of the ranking, have it
   show the three words only.
5. Recommendation `recs` are «Recomendação ao Governo», not law: never count them as «virou lei» (the existing `lei` count
   already excludes them — keep it so).

## Step 4 · Docs, same work (owner rule)
- `docs/funcionalidades.md`: new numbered entry (next free 1.xx) for this change; mark Quem's entry (1.45) as retired with the date.
- `docs/design.md` §13.1: the shelf (six games), Às cegas result, Palavras e votos result.
- `docs/produto.md`, `docs/fluxos/parlamento.html`: remove/replace Quem escreveu isto? / Caso aberto where it is listed as live.
- This plan: when built, move to `docs/arquivo/` and delete its row in `docs/ToDo/README.md`.

## Step 5 · Check before reporting
- `npx ng build` in `web/` passes with no new warnings; every `tools/test/vota-tu-*.test.mjs` passes (run them the way
  `package.json` does).
- `grep -rn "quem" web/src/app/features/vota-tu` shows only Portuguese words and the redirect, no dead game code.
- Screenshots (ng serve on 4300; `.jogos-proto/play/shot-scroll.mjs`, `shot-el.mjs`) of: `/vota-tu` hub, `?jogo=quem`
  landing on Às cegas, the Às cegas result with and without a favourite, the Palavras e votos result. Phone width and PC.
  (New files in `web/public` need an `ng serve` restart.)

## Verification (03-12-2026)
- Built by a Sonnet agent, checked by the main session: `npm test` 659/659, `ng build` clean.
- Fixed on review: the Às cegas sentences said «do AD», «dele» for every candidacy. Gender is now data: `fem: true` on AD and IL in
  `tools/frozen/eleicoes/ar-2025.json`, carried by `tools/candidaturas.mjs` into `candidaturas.json` (`Candidatura.fem`), read by
  `cegas-rules.ts` through a `fem` argument (no party name in game code, test 8 of vota-tu-candidaturas).
- Not done: screenshots / browser check of the two result screens.
