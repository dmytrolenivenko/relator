# Plano: os seis jogos a 7 no mínimo, 8 como alvo (10-12-2026)

Source: the playtest of 10-12-2026, one Sonnet tester per game, played in the real app at 390 × 844 through
`.jogos-proto/play/pt-server.mjs`, on the uncommitted tree that already had the 3·2·1 numbers cut.
Follows [plano-abertura-jogos.md](plano-abertura-jogos.md) (the opening shell, F0–F11 built 09-12).

**Bar (owner, 10-12-2026):** every score of every game at **7 minimum**, **8 the target**. That covers fun,
clarity, trust, replay and share, plus the opening's clarity, look, speed and fun.

**House rule correction (owner, 10-12-2026):** icons and ✓ / ✕ / ↗ glyphs are **allowed**. Only **emoji and
smiley faces** are banned. The tester agent files still say «no icon glyphs»; tell testers the right rule in
the prompt.

## 0. Scores today

| Game | Tester | Opening: clarity / look / speed / fun | Game: fun / clarity / trust / replay / share | Lowest |
|---|---|---|---|---|
| Rápido e simples (`mini`) | Pedro | 8 / 7 / 7 / 7 | 7 / 8 / 8 / 6 / 5 | share 5, replay 6 |
| A dois (`duo`) | Jessica + Jimmy | 7 / 6 / 6 / 5 | 8 / 7 / 8 / 6 / 8 | opening fun 5 |
| Faz maioria (`cartas`) | Jimmy | 7 / 6 / 5 / 5 | 7 overall | opening speed/fun 5 |
| Às cegas (`cegas`) | Magdalena | 7 / 7 / 7 / 6 | 7 / 7 / 7 / 6 / 6 | replay/share 6 |
| Linhas vermelhas (`funil`) | Jessica | 7 / 6 / 8 / 6 | 6 / 6 / 6 / 5 / 5 | replay/share 5 |
| Dizem e fazem? (`claras`) | Mika | 8 / 6 / 8 / 5 | 5 / 6 / 6 / 4 / 5 | replay 4 |

O teu percurso is outside the shell. Pedro played it by mistake; his notes are in §7.

No JS errors in any game.

What testers liked (keep it):
- **A dois:** the phone hand-over («A resposta fica escondida») and «O acordo».
- **Faz maioria:** the live hemicycle and «Passa / Não passa» per law.
- **Às cegas:** the champion reveal.
- **Rápido e simples:** the hemicycle party picker (rated 9) and the «+2 propôs / +1 votou como tu / −1» breakdown.
- **Dizem e fazem?:** the programme shelf.

## 1. F1: the shell, all six games (one change, six wins)

- **1.1 Remove «Já!» completely.** Today the numbers are gone, but «Já!» is still in two places:
  - the goal step at the end of the step bar, with the flag ([vota-tu-entry.ts:167](../../web/src/app/features/vota-tu/vota-tu-entry.ts));
  - the opening screen's bar, plus the line «A começar {jogo}» ([vota-tu-entry.ts:183](../../web/src/app/features/vota-tu/vota-tu-entry.ts)). Every tester read «A começar A dois» as a mistake.

  The CTA of the last step is the start. Change the test in `tools/test/vota-tu-entry.test.mjs`.
- **1.2 Opening scene: centred, bigger, short.**
  - All six testers saw the scene small in the top third, with about 60% of the screen empty below it.
  - Centre the stage vertically in the space left, at about 1.6× its size, and drop the step bar on this screen.
  - Length: **≤ 1.5 s**. Faz maioria and A dois run about 3 s today. Keep «Saltar a abertura» (a tap anywhere).
  - Mini's scene looks static (identical frames at 900 and 1800 ms). It needs real motion, e.g. the fan of cards dealing out.
- **1.3 «Todos» when everything is on.**
  - Today a tap empties the list, and the CTA greys out to «Escolhe mais 2». Four testers took this for a bug.
  - Proposal: while all are in, «Todos» is shown pressed and a tap does nothing.
  - To narrow the list you tap a party, which takes out only that party (rule 10, already built in [field-pick.ts](../../web/src/app/features/vota-tu/field-pick.ts)).
  - **Q1**: confirm.
- **1.4 Theme step.**
  - **(a) No emoji: nothing to do.** `vida.ts` still carries 🏠 👵 👶…, but nothing renders them; the pickers draw `iconSvg()` line icons. A dead field, safe to delete later.
    The hub's A dois tile (`vota-tu-hub.ts`, `pontos` with `mouth: 'smile'`) still has smiling faces: **to fix** (owner rule: no smiles).
  - **(b) Explain the cap.** A tap on a 4th theme says why, in the live line: «Já tens 3. Toca num para o tirar.» Today it is silent and greyed out.
  - **(c) Remove themes with 0.** Don't list a theme with 0 cards / laws (Funil: «Assuntos externos e europeus, 0 cartas»).
  - **(d) Make the count honest.**
    - The CTA says how many you will actually play: «Começar · 10 de 63 perguntas».
    - Faz maioria's «15 leis» while the chips sum to 27 needs the same (de-duplicated / capped: say so).
    - A dois kept «60 leis» with 2 themes picked: bug.
  - **(e) Explain the switch.** One short line under «A tua vida / Temas do Parlamento» says what it switches. Nobody understood it.
  - **(f) Às cegas tiles.** They show the same grey «?» on all eight and look broken: use the theme icon from (a).
- **1.5 Small screens.**
  - **Scroll to top on every step change.** A dois landed with the bar off-screen.
  - **No sideways overflow at 360–390 px.** Faz maioria step 2: chips wrap, the «Objetivo» line wraps, and «Recomeçar» stays in view.
  - **The party grid fits above the CTA.** Às cegas' 3rd row is under the button.
  - **The footer CTA never sits under the bottom tab bar.** Pedro saw this on mini.
- **1.6 Accessibility.**
  - Done step buttons get a name («Partidos, feito»); testers heard «BUTTON».
  - Remove the stray space in «Todos, ou pelo menos 2 .».

## 2. F2: navigation (owner ask: «voltar / all games» without the header's Vota tu)

- **2.1 Top bar (`bar()` in [vota-tu-shared.ts:617](../../web/src/app/features/vota-tu/vota-tu-shared.ts)).**
  - Make «Jogos» an obvious back button: «‹ Todos os jogos», with an icon and a 44 px tap area.
  - It shows on every screen of every game, including the entry steps and the end.
- **2.2 Where «Todos os jogos» goes.**
  - Today `home` → `go('hub')` (vota-tu-engine.ts:116), and Pedro landed on O teu percurso's door, not on a list.
  - It must land on the **list of the games** (the hub scrolled to the games, or the Vota tu lobby).
  - **Q2**: which of the two.
- **2.3 End screen, one standard for all games.**
  - Four buttons in one column: **Jogar outra vez · Jogar outro jogo: {name} (a suggestion) · Todos os jogos · Partilhar o jogo**.
  - Today each game words them differently («Ver os jogos», «Jogar outro jogo» = home).
  - Build it in `endButtons()` and remove the hand-written copies in dois / percurso / primeira.
- **2.4 Browser back.**
  - Each entry step and each game screen gets a history entry (`history.pushState`).
  - Back walks one step back: Temas → Partidos → the list.
  - During a game, Back asks «Sair do jogo? O progresso fica guardado.»
  - Today Back during A dois wipes the game. In Faz maioria and Dizem e fazem? it leaves to the previous page or a blank page.
- **2.5 Reload keeps the game.**
  - Save the running game in `sessionStorage` (deck, answers, index) and resume on reload.
  - Today mini, Faz maioria and A dois go back to step 1, and Dizem e fazem? loses picks; Às cegas already keeps them.
  - **Q3**: all six, or only the long ones.
- **2.6 «Recomeçar» asks first** when a game is in progress.

## 3. F3: end moments (all six)

- **Opaque veil.** The page behind must not show through during the moment; that happens today in Faz maioria, Funil, A dois and Dizem e fazem?. The result fades in **after** the moment, not under it.
- **Faz maioria:** the «Maioria» stamp sits below the first result row, never over it.
- **Linhas vermelhas:** the final funnel in colour, with the parties that left dropping out visibly («ficaram de fora»). Today it is a grey funnel and «not a wow».
- **A dois:**
  - The discs show **smiling faces with pink cheeks**, which breaks the rule. Use the plain account icon (plan-abertura rule 6).
  - The two names go under the discs in the opening.
- **Rápido e simples:**
  - **No end moment at all**: add one, the cards falling to their side, per party.
  - Negative bars are invisible (−5 looks like 0): draw them leftwards in red.
  - «Isto decidiu: IL» reads as if the party decided something. Change it to «Mais perto de ti nestas {n} perguntas».
  - Show ties as ties («empate»).
- **Dizem e fazem?:** the VOTA bar is clipped at the right edge.

## 4. F4: per game, to lift fun / replay / share to ≥ 7

### Dizem e fazem? (fun 5, replay 4): the biggest lift
- **Too long.**
  - Today it is 3 rounds × 3 steps × ~8 items, about 24 taps a round and 6 minutes; Mika would quit in round 2.
  - Proposal: one step per round with **4 items** (4 sentences, 4 proposals, 4 votes), so ~12 taps.
  - **Q4**.
- **Drop sentences that can't stand alone.**
  - Examples: «Esta medida deve ser combinada com…», «Permitir, desta forma…».
  - Make it a rule in the pool builder: a sentence that starts with a back-reference word is excluded.
  - The sentences stay word for word; we only choose which ones to show.
- **Check the scoring.** The «propõe» round gives the same +6 to every party: check it's not a bug (strict scoring: fix bugs only).
- **Wording.** «Falhaste» on a bet becomes «Não acertaste». Don't show «Concordaste» and «Falhaste» on the same card.

### Linhas vermelhas (fun 6, replay 5)
- **More cards before the cut.** It is 8 today: PS fell out on 2 of 7 and the cut felt random. Play **12**. **Q5**.
- **Explain the cut before it happens.** Before it, show «X de N como tu» per party, then the cut.
- **A live funnel during the cards.** Show party colours and codes, with balls dropping out as they cross a line. Today it is identical grey dots, and «No funil 0» stays 0 for 7 cards.
- **Plain titles.** The red-lines step and the end card show the plain title, not «Procede à segunda alteração ao Decreto-Lei…».

### Faz maioria (opening 5)
- **Make the coalition cost something.** Picking all 9 parties always wins, so give a score for doing it with fewer parties or fewer MPs: «Conseguiste com 2 partidos». **Q6** (scoring change, owner decides).
- **Show ties as ties.** Today there is a four-way tie at 3 of 5 with no tie-break; write «empate» instead.
- **«Dava para mais» suggestion.** Rule check: it suggested PS to a right-leaning player because it is the max. Keep it neutral, but word it «A maioria com mais leis tuas seria…».
- F1.5 overflow (above).

### Às cegas (replay 6)
- **Plain words.**
  - «Pré-eliminatória» → «Primeira ronda».
  - «Seguir · 9 autores» → «Seguir».
  - «Nova pista: a divisão dos votos» → plain.
- **Full names.** Show full party names under the codes on the elimination lists («Eliminados estes 4»).

### A dois (replay 6)
- **A new deck each game.** It dealt the same 8 laws in the same order twice. Deal randomly from the theme pool, but keep the fair-deck rules.
- **Result lines.** Today: «IL e BE e JPP (2 de 3)» and «PCP concorreu como CDU e BE e JPP .». Write them as «IL, BE e JPP», and put CDU in a note, not mid-sentence.
- **«Faltam 3».** Say «Faltam 3 leis».
- **«Põe de pé quem quer jogar».** Say what to do.

### Rápido e simples (share 5, replay 6)
- **One subtopic per deck.** Three rent questions came up in 10, so allow at most 1 per subtopic.
- **A share card.** Sharing says «Mais perto de mim: X, Y, Z», with the picture.
- End fixes in F3.

## 5. Order and check

1. **F1 + F2 first.** They are shared, so every game gains.
2. **F3.**
3. **F4**, the worst game first: Dizem e fazem? → Linhas vermelhas → Faz maioria → the rest.
4. **Before each step:** `npm test` (tools/test) and the e2e entry scripts.
5. **After F1–F4: one retest.**
   - One Sonnet tester per game, medium effort, the same personas.
   - Don't edit `web/src` while they play.
   - Pass = every score ≥ 7. Fix what is under 7, then retest only those games.
6. **Docs in the same work:** `docs/design.md`, `docs/funcionalidades.md`, `docs/fluxos/site.html`, this plan's log.

## 6. Owner answers (10-12-2026)

- **Q1:** while all are in, a tap on «Todos» does nothing.
- **Q2:** «Todos os jogos» goes to the list of games (decided by Claude, owner can override).
- **Q3:** reload resumes the game in all six (decided by Claude, owner can override).
- **Q4:** Dizem e fazem? keeps its 3 steps per round, with **4 items each** (not 1 step).
- **Q5:** Linhas vermelhas plays **12 cards** before the cut.
- **Q6:** Faz maioria scores a smaller coalition: fewer parties wins.

The questions as asked:

- **Q1:** «Todos» when all are on: does a tap do nothing? (1.3)
- **Q2:** «Todos os jogos»: the hub's game list, or the lobby page? (2.2)
- **Q3:** Reload resume: all six, or only Dizem e fazem? / Linhas vermelhas / A dois? (2.5)
- **Q4:** Dizem e fazem?: one step of 4 items per round? (F4)
- **Q5:** Linhas vermelhas: 12 cards before the cut? (F4)
- **Q6:** Faz maioria: a score for a smaller coalition? (F4)

## 7. Not in this plan: O teu percurso (Pedro's notes, for later)

- **The chosen themes don't shape act 1.** He picked 3, and act 1 ran 7 themes, «Tema 1 de 7». Either play the chosen ones or say «os teus 3 pesam mais».
- **«Começar o ato 2» falls below the fold** under the radar.
- **«Recomeçar» has no confirm.**

## 8. Tester review of this plan (10-12-2026, the same five, read-only)

**What they agree on:**
- **Build Back, reload and «Recomeçar asks first» before anything else** (Jessica, Jimmy, Magdalena, Mika). They cost the most progress. This moves F2.4–F2.6 to the top of §5.
- **Every game needs a number to beat and a share card that carries it.** Today the result is private and abstract, so replay and share stay under 7. Each game gets one line, as in the list below. The share card shows the number and no recommendation.

**Accepted into the build (on top of F1–F4):**
- **Shell**
  - A tap on «Todos» while it is on shows «Todos já estão. Toca num partido para o tirar.» and changes nothing.
  - New lines are ≥ 16 px; no small grey text for anything you must read (Magdalena).
  - Back asks «Sair do jogo?» only once a first answer exists (Pedro).
- **Rápido e simples**
  - Under the CTA: «10 perguntas sorteadas de 63».
  - The end shows the top 3–4 side by side with their gaps, not a podium.
  - Each bar opens its «+2 propôs / +1 votou como tu / −1» breakdown.
  - One line: «Com outras perguntas pode mudar.»
  - **«Compara com outros dias»:** the last 3 results kept on this device (localStorage), top 3 and the date.
  - The share card shows the top 3 as short bars.
- **Linhas vermelhas**
  - «X de N como tu» sits next to the real rule (the points rule, word for word from `LINES_RULE`).
  - End list «Para onde foi cada partido»: per party, the line that cost it the most, with its plain title.
- **Às cegas**
  - «Nova pista: a divisão dos votos» becomes «Mais uma pista: como votou cada partido».
  - The full party name sits under every disc in the game, not only on the lists.
  - The first screen gets one line: «Vais ver leis sem saber quem as propôs.»
  - The end gets «Jogar com outras leis», plus a share card «Os teus 3 mais próximos» with full names and «Escolhi sem saber de quem eram».
  - **Keep the champion reveal as it is.**
- **Faz maioria**
  - The fewer-parties score is a **second number only**; it never changes which laws pass.
  - Its rule shows in the step-2 live line before you pick: «Maioria com N partidos · o melhor possível: M». M is counted mechanically over the same deck.
  - Ties: «empate», listed in the site's order, never broken on MPs.
  - «Dava para mais» names no single coalition: show nothing, or the 2–3 with most of your laws.
  - Share: «Maioria com 3 partidos em 6 leis. Consegues com menos?»
- **Dizem e fazem?**
  - One result line per card: either the agree line or the bet line, never both.
  - The opening stamps are big, centred, one at a time.
  - Exclusion rule for sentences: drop one that starts with a back-reference, ends mid-thought, or has < 6 words. Also a «Passar» button on each sentence.
  - A running score on screen during the game.
  - End line «Acertaste N de 12», and share «Acertei 7 de 12, e tu?», only after the «+6 for everyone» check.
- **A dois**
  - Big number «Concordaram em N de 8», and a new deck on «Jogar outra vez».
  - An «Onde discordaram» list: the 2–3 laws where they split, with how each party voted.
  - Deck mix as a published rule, not hand-picked.

**Not taken:**
- **Slower openings** (Magdalena). They stay ≤ 1.65 s because three testers called them slow, and one tap skips them.
- **«Troca de lugares»** in A dois. It is a new mode, not a fix.
- **Different red lines each run.** That is already how the game works.

**Owner answers (10-12-2026):**
- **Q7:** the 3rd round of Dizem e fazem? becomes optional: Diz + Propõe, then «Mais uma ronda?» offers Vota. A running score shows throughout.
- **Q8:** Faz maioria uses Jimmy's version, which replaces Q6. Laws passed stays the result, and fewer parties is a second number to beat, shown upfront.
- **O teu percurso:** add «Escolheste 3; estes pesam mais» at act 1 now.

**The questions as asked:**
- **Q7:** Dizem e fazem?, «3 steps × 4 items is not enough» (Mika: still ~36 taps, fun 6 at most). Options: 2 rounds instead of 3; the 3rd round only on «Mais uma ronda?»; or keep 3 and add the running score.
- **Q8:** Faz maioria, Q6 under review. Jessica thinks «fewer parties wins» favours sides made of a few big parties. Jimmy accepts it as a second number shown upfront, never deciding the laws. Proposal: Jimmy's version.
- **O teu percurso** (Pedro): «Escolheste 3; estes pesam mais» at act 1. Small; take it with this plan?

## Log

- 12 Dec 2026: «aha» result line on all six end screens (endScreen `aha`), Dizem e fazem? moves strip, Esc on sheet, counters/bet block fixes in Dizem e fazem?. Not yet retested by testers.
- **10-12-2026 build pass 2:** F2.4–F2.6, rest of F1, F3, F4 for Dizem e fazem?, Linhas vermelhas, Faz maioria, Às cegas, A dois (new deck, result lines), Rápido e simples (end), percurso line. Funil round 1 stays blind by design (neutral dots, no names). Nothing committed. Retest pending.

- 10-12-2026: plan written from the 7 tester reports.
- 10-12-2026, first build (uncommitted, tests 267/267, checked in the browser at 390 px):
  - **F1.1 done:** no «Já!» in the step bar or the opening, no «A começar…» caption (a hidden live line only).
  - **F1.2 done:** BEAT 520 → 380 ms, OPEN_MS ≤ 1.65 s, A dois walk 1.9 → 1.4 s, scene centred in the screen at 1.3× (1.6× on a computer).
  - **F1.3 done:** «Todos» never empties the field.
  - **F1.4 partly:** (b) hint «Já tens 3. Toca num escolhido para o tirar.», (c) 0-item themes hidden. Open: (d) honest count, (e) the switch line, (f) Às cegas tiles.
  - **F1.5 partly:** scroll to top on a step change. Open: Faz maioria overflow, Às cegas 3rd row, footer vs tab bar.
  - **F1.6 partly:** done steps named «Partidos, feito».
  - **F2.1–F2.3 done:** «‹ Jogos» back button (act `games`), `endButtons()` = Partilhar · Jogar outra vez · (suggestion) · Todos os jogos in every game (percurso/primeira too), `games` → hub scrolled to `#dr-jog`.
  - **F3 partly:** A dois people are account icons in the line, the hand-over and the end moment.
  - **Open:** F2.4 Back, F2.5 reload resume, F2.6 Recomeçar confirm, the rest of F3, all of F4.

## Ready prompt for the next session

```text
Relator — Vota tu: build the plan docs/ToDo/plano-jogos-7-8.md (read ALL of it first: §0 scores, §1–§4 fixes,
§5 order, §6 + §8 owner answers and tester review, and the Log, which says what is already built).

Context:
- Repo c:\repos\relator, branch master, work uncommitted (do not commit unless I ask).
- 10-12-2026 already built: «Já!» gone, openings centred and ≤ 1.65 s, «Todos» never empties, theme-cap hint,
  0-item themes hidden, scroll to top, «‹ Jogos» + «Todos os jogos» end buttons (endButtons()),
  A dois account icons. Tests 267/267.
- Read docs/design.md §13.1 «A abertura dos jogos» and plano-abertura-jogos.md §3.2 (taste rules) before UI work.
- House rules: official data word for word (quotes never rewritten), neutral, no vote recommendation,
  scoring never tuned to favour a party (fix bugs only). Icons and ✓/✕ are allowed. NO emoji and NO smiling faces.
  Faces, if any, are sober; A dois people are the plain account icon. Portuguese (pt-PT) only in the UI.
- Vota tu code: web/src/app/features/vota-tu/ (shell vota-tu-entry.ts, pickers entry-pickers.ts, scenes entry-scenes.ts,
  shared vota-tu-shared.ts, engine vota-tu-engine.ts, one file per game). Tests: node --test tools/test/vota-tu-*.test.mjs
  Typecheck: cd web && npx tsc -p tsconfig.app.json --noEmit.

Build order (§5 + §8):
1. F2.4 Back walks one step back (history entries per entry step / game screen; «Sair do jogo?» only once an answer exists),
   F2.5 reload resumes the running game in all six (sessionStorage), F2.6 «Recomeçar» asks first.
2. The rest of F1 (honest counts «10 de 63», the mode-switch line, Às cegas tiles, 390 px overflow in Faz maioria,
   Às cegas 3rd row above the CTA, footer vs tab bar, «Todos já estão…» hint, text ≥ 16 px).
3. F3 end moments (opaque veil, Maioria stamp, coloured final funnel, mini end moment + red negative bars +
   «Mais perto de ti», hub A dois tile without smiles).
4. F4 + §8 per game, worst first: Dizem e fazem? (4 items per step, 3rd round optional behind «Mais uma ronda?»,
   running score, sentence filter + «Passar», one result line per card, «+6 for all» check, «Acertei N de 12» share)
   → Linhas vermelhas (12 cards, live coloured funnel, «X de N como tu» next to the rule, plain titles,
   «Para onde foi cada partido») → Faz maioria (Jimmy's version: fewer parties is a SECOND number shown upfront
   «Maioria com N partidos · o melhor possível: M», ties «empate», no single-name «Dava para mais»)
   → Às cegas → A dois → Rápido e simples. Plus O teu percurso: «Escolheste 3; estes pesam mais» at act 1.

Working rules:
- After each step: typecheck + tests, then check it yourself in the browser at 390×844 with the harness
  (cd web && npx ng serve --port 4300; node .jogos-proto/play/pt-server.mjs → http://localhost:4500, see its header).
- Update docs in the same work: docs/design.md, docs/funcionalidades.md (next number after 1.80), docs/fluxos/site.html
  if flows change, and this plan's Log. Post short progress lines as you go.
- Don't hand back a «still to do» list of cheap gaps: fix them first.
- At the end: ONE retest, one tester per game (pedro→mini, jessica→funil, magdalena→cegas, jimmy→cartas, mika→claras,
  jessica+jimmy→duo), model sonnet, effort medium, ~40–60 harness calls each; tell them the house rules above and that
  there is no countdown by design. Do not edit web/src while they play. Pass = every score ≥ 7 (target 8);
  fix what is under 7 and retest only those games. Say the cost before launching.
```
