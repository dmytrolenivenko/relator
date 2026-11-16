# DONE 2026-11-16: Diz e faz quote rules B + D (13 of 14 themes now offered)

> Run by the owner in another session. Quote text is unchanged; only which sentences count as dealable changed. Kept for reference.

Written 2026-11-16. Run in a fresh Claude Code session in `c:\repos\relator` (Sonnet, medium effort; a `helper` agent may take mechanical edits). Nothing is committed: the owner commits. Branch `jogos-base` (plain branch, never a worktree).

---

## The prompt

You are fixing one problem in the game «Diz e faz» of Relator.pt (Vota tu). Talk to me in English; UI strings stay Portuguese from Portugal. Read `docs/ToDo/plano-mascaras-fora.md` §0 (working rules) and §10 (Diz e faz) first, and `tools/programas/README.md`.

### The problem

Diz e faz shows programme sentences «word for word» (`web/public/programas/ideias-frases.json`, built by `tools/programas/game-cards.mjs`, function `playBlock`). A quote is *dealable* (`play: 1`) only if it is a whole sentence of 8 to 22 words, needs no paragraph and has no PDF hyphen. A theme is *offered* only if every one of the 8 candidacies has at least 6 dealable quotes in it (`min`, `offered` per theme in the file). The PCP programme is written as bullet lists, so only 88 of its 525 quotes qualify and only 4 of 14 themes are offered (Trabalho, Cultura, Finanças, Assuntos externos). Real examples (PCP, theme «Trabalho»):

- passes: «Impõe-se o aumento geral dos salários de 15% (mínimo de 150 euros) no imediato»
- fails, but reads fine as a promise: «o aumento do salário mínimo para 1000€, já em Julho de 2025» (a list item; the lead-in «O PCP propõe:» is missing; the card already shows «…» before such items — flag `cont: 1`)
- fails, but reads fine: «uma actualização extraordinária das reformas garantindo já em 2025 um aumento, com efeitos a partir de Janeiro, em 5% e um valor mínimo de 70 euros»
- fails and must keep failing: «assim com a universalização do abono de família» (cut mid-sentence; starts with a connector)

### What to build (owner's choice: B, narrow, plus D)

**B. Let clean list items count as dealable.** In `playBlock` (`tools/programas/game-cards.mjs`), a list item (`cont: 1`) becomes dealable when ALL hold: 8 to 22 words; it opens with a noun phrase or an infinitive that stands alone (lower-case article/determiner such as «o», «a», «os», «as», «um», «uma», «uns», «umas», «esse/este» are NOT enough on their own if they point back; allow «o aumento…», «a promoção…», «uma actualização…», and verbs in the infinitive such as «Garantir…», «Reforçar…», «Reduzir…»); it does NOT open with a connector or a pointer back («assim», «bem como», «e», «ou», «mas», «também», «ainda», «ou seja», «nomeadamente», «designadamente», «quer», «tal como», «assim como», «com», «sem», «por», «para», «de», «em», «no/na», «que», «cujo/a», «sendo», «incluindo», «garantindo» as the FIRST word); it ends cleanly (not on «,», «e», «ou», «de», «a» or an open parenthesis) and has balanced parentheses and quotation marks; it keeps every existing rule (no PDF hyphen break, no two measures run together, none that needs its paragraph, no «Estes/Estas/Esta medida…» pointers). The text stays word for word: never edit it, never add a lead-in. Mark the newly allowed ones in the data (for example `play: 1, list: 1`) so the card keeps showing «…» before them and the counts can be audited.

**D. A thin candidacy sits out instead of closing the theme.** Change the «offered» rule: a theme is offered when at least 5 of the 8 candidacies have 6 or more dealable quotes in it. A candidacy below 6 in an offered theme *sits out that theme's duels*; it does not lose for it (the plan's «não perde por isso», as the Percurso does with a candidacy that has no bill). Update `pickDuels`/the duel draw in `web/src/app/features/vota-tu/ideias/ideias-scoring.ts` (pure, imports types only) and the game `web/src/app/features/vota-tu/vota-tu-diz.ts`: with fewer than 8 playing candidacies each still appears in exactly 2 duels against 2 different ones (the ring of `percurso-rules.ts` `ringPairs` is the same idea; do not import it, ideias-scoring must stay pure), the bar and the end picture show «não jogou neste tema» for a candidacy that sat out, the «Regras» text and the card line say so, and the closest-candidacy sentence never names one that sat out for the whole game. If the player picks several themes, a candidacy sits out only the themes it is thin in. If fewer than 4 candidacies can play the player's themes, say so on the theme screen and do not offer those themes together.

### Rules you must keep

Whole-quote rules are the owner's: never invent or edit quote text. AD is one candidacy (PSD + CDS-PP); JPP has no programme and does not play (R6 sentence stays). Candidacies, not groups. Max 30 taps (it was 25–29). No screenshots (the owner decided). Docs updated in the same work: `docs/funcionalidades.md` row 1.44 (new counts and the two rules), `tools/programas/README.md`, `docs/design.md` §13.1 bullet if the screen changes. Never commit or push. Do not run playtests; the owner plays them with friends after the build.

### Tests (all must pass; add before the code)

1. `tools/test/game-cards.test.mjs`: table tests for B: the 4 examples above (2 pass, 1 newly passes, «assim com…» fails); each connector in the list fails as a first word; a list item ending in «,» or with an unbalanced «(» fails; a list item over 22 words fails; text is byte-for-byte unchanged.
2. A test that prints (not asserts) the 10 shortest list items newly allowed, so the owner can read them.
3. `game-cards.test.mjs` / `ideias-scoring.test.mjs`: D: a theme with 5 candidacies at 6+ is offered, with 4 it is not; a thin candidacy never appears in that theme's duels; the other candidacies still get exactly 2 duels each against 2 different ones; ties and the closest sentence never name a candidacy that sat out the whole game.
4. `npm test` green, `npx tsc --noEmit -p tsconfig.app.json` clean in `web/`.

### Verify

Regenerate the file (`node tools/programas/game-cards.mjs`) and report: dealable quotes per candidacy and per theme before and after, how many themes are offered (target: at least 9 of 14), and a read of 40 random newly allowed list items with how many a Portuguese reader would call unclear (target: at most 4 of 40; if more, tighten the rule and say how). Then play the game at 390 and 1280 px with `.jogos-proto/play/app-diz.mjs` (start `ng serve --port 4301`, set `BASE=http://localhost:4301`) for 1, 2 and 3 themes, including a theme where the PCP sits out; no JS errors, ≤ 30 taps.

### Final report

Files changed, counts before and after, themes offered, the 40-item read, taps measured, and anything you could not do and why.
