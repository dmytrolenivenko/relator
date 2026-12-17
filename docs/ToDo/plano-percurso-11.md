# O teu percurso 11: one story, 10–15 minutes, the most accurate result in Vota tu

> **Plan written 17-12-2026, nothing built. D1 = «A tua vida» (§4.0); F0 round 2 open (D10, D11).** Replaces the patch line of plans 8, 9, 10 and «pontos»
> ([plano-percurso-8.md](plano-percurso-8.md), [plano-percurso-9.md](plano-percurso-9.md), [plano-percurso-10.md](plano-percurso-10.md),
> [plano-percurso-pontos.md](plano-percurso-pontos.md)). When this one is built, all four move to `../arquivo/`.
>
> **The owner's brief (17-12-2026):** rebuild «O teu percurso» as **one story of 10–15 minutes** (option B of the analysis).
> It takes **the best of every Vota tu game except A dois** and puts it into one story. It must be **bigger than any game**:
> **the most accurate result of all the games.** It should feel like a story; how to do that is open (§4 proposes one, F0 prototypes three).

---

## 1. Why: the analysis (17-12-2026)

Where it stands. Pedro, the only tester who played it: 8/7/6/6/7 → 6/5/4/5/5 → stopped at act 2 → 7/6/6/6/7 (fun/clarity/trust/replay/share).
The other six games got four rounds of fixes (plano-jogos-playtest-14-12.md); Percurso was left «as is» each time.
It is now the weakest game, and it should be the flagship.

| # | Problem | Evidence |
|---|---|---|
| 1 | **Far too long** | The act labels add up to 20 min (the catalogue says 15). One run is about 40–60 answers: at least 4 rounds of quotes, about 10 bills, 6 cards, 3 lines, a bet, up to 15 dossier bills, up to 12 Frente a frente answers, 4 steps of O teu dia. New questions keep coming after the masks fall (dossier, duel), so the payoff is buried under more homework. Testers: «very long», «guardar e continuar». |
| 2 | **The numbers contradict each other** | The proposer bonus is `W_AUTHOR = 1.25` in `percurso-pontos.ts`. The rule texts say **2** (`RULE_QUERES`, `RULE_DOSSIE`, `RULE_TEMAS`, the file header) and **3** (`RULE_POOL`). There are four scales in one game (1, 1.25, 2 per red line, ×2 «importa-me muito»): fractions («À frente por 4.25»), negative finalists («L −3 / PAN −6»), «Partido 3 −10 cruzou 1 linha» vs «Partido 8 −5 cruzou 1 linha» never explained. The other games already hide point numbers (`SHOW_POINTS = false`, commit be764227); Percurso still shows them. |
| 3 | **Saying yes to everything decides the result** | Pedro said «Queria» to every bill and ended on CH. Yes/no questions reward whoever votes «a favor» most often in the sample, and nothing on screen warns him. |
| 4 | **The ending is a pile and never says why** | Act 7 has three layers and five folds, then act 8 is a second ending. The six games now have «As tuas respostas» (design G, funcionalidades 1.93) and «last time» (1.92); Percurso has neither. Pedro asked for «one line per act». |
| 5 | **No identity of its own** | It plays like the other games one after another. The one dramatic beat (the masks fall) comes at act 5 of 8, then dossier and duel dilute it. |
| 6 | **Nothing brings people back** | Replay is 5–7 in every game and every round. No memory of the last run. |
| 7 | **Risky to change** | `vota-tu-percurso.ts` is about 1,660 lines in one closure, ~60 state fields, save format v10. The rule texts are typed by hand next to the constants, which is how they drifted. |

---

## 2. The goal, measurable

1. **Length:** 10–15 min, **about 30 answers** (today 40–60). Saved after every act; «Continuar no ato N» on the hub (exists).
2. **Accuracy:** Percurso's result beats **every** single game on the accuracy harness (§5), on the same simulated readers. That is the meaning of «the most accurate».
3. **Trust:** no point numbers on screen, only counts («votou como tu em 9 de 12»). Every rule text is generated from the constants the code uses. The result says why, act by act.
4. **Story:** one arc: a question → three pieces of evidence → a twist → the reveal → the verdict → what to do on the day. One climax: the masks fall.
5. **Panel:** every tester who plays it scores **8 or more** on all five scores (the bar the other games are chasing too), and the known-result tester (Magdalena) lands where expected (§5.3).

---

## 3. What each game gives the story (A dois excluded)

| Game | Its best part (from the panel) | Where it goes in the story |
|---|---|---|
| **Às cegas** (the only full 8) | Blind head-to-head picks; the bet; «Achavas X. Era Y.» | Act 1 (quotes as duels, not optional ★/✕); act 5 (the bet and the reveal line) |
| **Rápido e simples** (clarity 8) | Plain A2 card text, short answers, «Não sei» that is said to not count | Acts 2 and 3: the card text and the answer set; «N «Não sei» não contam» on the result |
| **Linhas vermelhas** | The non-negotiable; crossing costs, does not cut; named laws on the result | Act 4, the twist |
| **Dizem e fazem?** | «Disse · Propôs · Votou» per party; does what they say match what they do | Act 5 finalist rows; «Diz e faz?» line on the result |
| **Faz maioria** (fun 9) | Building a 116 majority with real seats | Result: «Com quem chega a 116?» (exists, kept) |
| Questionário / adaptive deal | Next card = the one that splits the current leaders most | Acts 2 and 3, last third of each (§5.1 P4) |
| Posso votar? / Como se vota | Practical next step | Epilogue «O teu dia», one screen |
| ~~A dois~~ | Two players | Not used (owner) |

**Cut from today's Percurso:** optional ★/✕ quotes (→ forced duels), the dossier's extra bills (→ evidence to read, no questions),
the 12-answer Frente a frente (→ only on a close race, at most 4), the squares of «As três provas», «E se…», «Orçamento», the deputy
list in the result (→ O teu dia), the four-step O teu dia (→ one screen), the per-act point lines.

### 3.1 Choosing the parties, with the time it will take (owner 17-12-2026: Percurso **and every game**)

The reader may be weighing only two parties («PS ou L?»), or all of them. So the choice stays, and goes further:

- **From 2 parties up to «Todos»**, in Percurso too (today Percurso allows 3 to 5, or all: `percurso-rules.ts` `MIN_FIELD = 3, MAX_FIELD = 5`).
- **The time updates as parties are picked:** «PS e L · cerca de 6 min» → «5 partidos · cerca de 9 min» → «Todos · cerca de 12 min» (illustrative; `estMin` gives the real ones).
  More parties means more to read and more answers, so a longer game. Shown on the CTA and in the header kicker, which today is a fixed
  `${g.min} min` (`vota-tu-entry.ts` line 184).
- **One estimate function for all games:** `estMin(game, nParties, nThemes)` in `catalogo.ts`, from each game's own deal sizes
  (answers × seconds per answer, measured in the panel runs), never a number typed by hand. A test pins that it grows with the number of parties
  and matches the deal sizes.
- **Percurso with few parties:** the story still works.
  - **With 2:** every question is aimed at the two. Act 1 is their quotes side by side, act 2 their bills and the laws they split on. The red lines don't remove anyone but count. The masks fall on two witnesses. No separate Frente a frente: the whole story is one.
  - **With 3–4:** the red lines don't cut; the Frente a frente only on a close race.
  - **With 5 or more:** as in §4.3.

  Fewer parties is shorter **and** more accurate per minute: each answer goes to separating exactly those parties.
- **«Fora da tua lista»** comes back on the parecer whenever the reader narrowed the field: the parties left out that would have
  been closer on the same answers (it exists today), so narrowing never hides a better match.
- **Harness:** G1–G7 run for 2, 3, 5 and all parties (§5.2).

---

## 4. The story

### 4.0 The frame, decided (owner 17-12-2026, after the F0 prototypes): «A tua vida»

**D1 answered: «A tua vida».** «O teu parecer» (folder tabs, paper sheet, stamps) is dropped: «too 2000s PC game, a dossier, Medal of
Honor». B was better, but its first prototype «looked like another game» (a generic road with stops, the life tiles as plain boxes).
The owner's rules for the story's look, from now on:

1. **Relator, not another game.** The site's tokens, type and flat Pontos discs; calm screens; the same card, buttons, folds and
   result grammar as the six games. Between acts, nothing posh: the old Percurso pace was right (a short cover, then the card).
2. **Original, like each game.** Every game has its own world (the funnel, the bracket and tarjas, the chamber on the felt, the stamps
   and covers, the line, the hemicycle). The story gets **its own world**, used everywhere in it: the life picker, the progress, the act
   change, the masks and the result. Round 2 of F0 shows three worlds (§4.2).
3. **WOW where it counts:** the life cards (the theme picker) and **the change between acts** must be the best animation in Vota tu.
   Short (≤ 2 s), one tap skips, reduced motion shows the end state at once. Nothing moves while the reader answers; positions may change once at an act change (as today's map), names only at the masks.
4. **Every card says whose it is, masked: «Partido 3».** Each party in play gets a number for the run (shuffled per run, the same all
   run long, never a colour), shown on every quote, law and red-line card as a grey numbered disc and the words «Partido N». So two
   cards in a row are visibly from the same or from different parties. At the masks the number turns into the name («O Partido 6
   era o L»). Replaces the letters «Partido A–I».
5. **Pace of the masks:** the first prototype's 1.1 s per mask «looked like another game». Round 2 has a pace switch (lento ·
   normal · rápido) so the owner can pick by eye; the plan's «≥ 1 s per mask» (panel) is open again (D11).

The result keeps a plain name that follows the world (e.g. «A tua casa», «O teu painel»); «parecer» is no longer used on screen.
§4.1 below is kept as history.

### 4.1 The frame (history, not chosen): «O teu parecer»

Relator is named after Parliament's **relator**: the deputy who reads a bill's file and writes the **parecer** (the official opinion) before the vote.
The story makes the reader the relator of the most important file of all: **their own vote**.

- **Panel 17-12: the frame is a name and a look, not text.** No «processo», «testemunhas», «relator» lectures in the UI. The opening is one short line at most
  (e.g. «No fim, escreves o teu parecer: quem está mais perto de ti, e porquê.»); stamps say plain things. Below, the story's logic for the designers.
- (Design idea, not on-screen text) Parliament's relator reads the file and writes the parecer; here the reader does it for their own vote.
- 9 parties are **witnesses with no names**, «Partido A» to «Partido I» (superseded by §4.0.4: «Partido 1…9» on every card) (the Pontos dots, one neutral colour each, as today).
- Each act **adds a piece of evidence to the file**: a stamp «Junto ao processo» on its cover, and one line of what it pointed to.
- The red lines are **the twist**: some witnesses lose ground they cannot win back.
- **The masks fall** = the climax. The bet first, then «Achavas Partido C. Era o PS.»
- The result is **«O teu parecer»**: signed, dated, the evidence act by act (the G report), shareable as a card.
- The epilogue is «O teu dia»: the parecer goes to the vote.

It is neutral (no crime language: witnesses, not suspects), uses the brand's own word, and gives the result a natural form (a parecer *is* a report).

### 4.2 The world of «A tua vida»: three candidates (F0 round 2, `docs/prototipos/percurso-vida-2026-12-17.html`)

Each is one world from the first screen to the result. All three use the same acts, cards, counts and «Partido N» labels; only the world changes.

- **A «Casa acesa»:** your life is a house; the 8 life cards are its rooms. Picking one lights the room (the lamp drops, the icon draws
  itself, the order number lands). The parties in play stand on the street in front. The progress is the house's five windows, lit act
  by act. Between acts the masked parties come up the street to the door (quotes as bubbles, laws into the letterbox, the red line on
  the doorstep). The masks fall on the street, furthest first; the closest reaches the door and it opens. Result: the lit house, who is
  at the door, one row per lit room.
- **B «Os fios»:** you in the middle, the life cards around you; picking one draws a thread to it. The progress is one thread with five
  knots. Between acts the act's threads draw from you to the numbered parties and the ring settles (closer or further). At the masks
  each thread takes its party's colour. Closest to today's Percurso map, so the most familiar.
- **C «Azulejo»:** the life cards are tiles; picking one turns it over to its glazed face. Every answer lays one small tile in your
  panel (one row per act), grey while the parties are masked. Between acts the finished row sets (a shine runs across) and the next
  row's empty frames appear. At the masks, party by party, the tiles where that party was on your side turn its colour; the finished
  panel is the result and the share picture («O teu painel»): a split reader sees two colours at a glance.

Dropped: «O teu parecer» (§4.0), «A investigação» (panel 17-12, all five).

### 4.3 The acts (time and answers budget)

| | Act | What you do | Answers | Time |
|---|---|---|---|---|
| 0 | **A tua pergunta** (prologue, not numbered) | The parties (2 to all, the time updates, §3.1), then up to 3 themes or life cards, in order of importance. The table below is for all 9. Opt in: reuse the answers already given in other games (D3). | 1–3 taps | 0:45 |
| 1 | **O que dizem** | Programme quotes as **duels**: two quotes on the same topic, no names, «Assinava esta» / «Nenhuma». Pairing like a Swiss tournament, so every party is read the same number of times. | 8 | 3:00 |
| 2 | **O que fazem** (bills and votes in one act, panel 17-12) | ~10 real laws, no authors, plain text, one answer set: «Queria» / «Não queria» / «Não sei». Mixed: bills a party proposed (the same number per party, approved and rejected, **balanced polarity**, §5.1 P3) and laws they split on in the vote. «Importa-me muito» on at most 2. The first ~6 cover the themes; the last ~4 are adaptive (§5.1 P4). Stamp: what happened to it, who voted against. | 10 | 3:30 |
| 3 | **Linhas vermelhas** (the twist) | 3 lines out of 6 laws that split the field, marked blind. Then the ending screen: who crossed which line by its card text, what it cost («perdeu terreno», with one example), who goes on. | 3 | 1:30 |
| 4 | **Caem as máscaras** (the climax) | The bet («Quem achas que está mais perto?»), the masks fall at a readable pace (≥ 1 s each, furthest first, «Saltar»; then it waits for «Continuar»), «Achavas X. Era Y.», the finalists in rows «Disse · Propôs · Votou» with counts. Nothing to answer except the bet. | 1 | 1:30 |
| 5 | **Frente a frente** (only on a close race) | When the top two are within the margin: «Estão muito perto: mais 4 perguntas só sobre os dois», forced choices aimed at exactly those two. When not: «Não foi preciso: X ficou à frente em N das M provas.» | 0–4 | 0–1:30 |
| — | **O teu parecer** (result) | §4.4; it ends with the «O teu dia» card (Posso votar?, where you vote, «Como se vota», the practice ballot as links), no separate screen | 0 | 2:00 |
| | | | **~22–26** | **~10–12 min** (all parties) |

On every screen: «Ato 2 de 5 · faltam ~4 min», «Guardar e sair», and from act 2 on «Ver resultado já» (a provisional parecer, «Certeza: Pouca»).

### 4.4 The result, «O teu parecer», in one screen

1. **The verdict:** the big Ponto, the name, one sentence; «Certeza: Firme / Boa / Dividida / Pouca» with its one-line reason; an honest tie when it is one; when the acts point to different parties, it says so plainly («Estás dividido: PS no que dizem, L no que fazem») instead of forcing a winner (Pedro).
2. **«O teu processo»**, the G report, one line per act: «O que dizem → PS · O que fazem → L · Como votam → PS · Linhas: o CH cruzou 2 · Frente a frente: não foi preciso». Each line opens the answers behind it (as «As tuas respostas» in the six games).
3. **«Diz e faz?»** for the result: does its vote match its programme on the reader's themes (count of laws, Dizem e fazem?'s data).
4. **«Com quem chega a 116?»** (kept).
5. **«Da última vez»:** the previous parecer's result and date beside this one, and «Repetir com leis novas» (exists in the six games, 1.92).
6. The share card (`percurso-card.ts`, restyled as a parecer), «Regras», «O teu dia».

Folds left: «Fora da tua lista» (only if D2 lets the reader narrow the field) and «As leis que pesaram». Nothing else.

---

## 5. Accuracy: how the result gets to be the best in Vota tu

### 5.1 Principles

- **P1 Three kinds of evidence.** What they **say** (programmes), what they **propose** (bills), how they **vote** (votes), plus the reader's red lines. No single game has all four with the same weight model.
- **P2 Equal exposure.** Every party in play is measured the same number of times in each act (as far as the data allows). A party with fewer measures cannot top the list (fixes «JPP 5 de 5»): a minimum count per party before it can be named, **from a constant shown in the rules**.
- **P3 Answers that cannot be gamed by saying yes.** Duels and forced choices (act 1, act 6) are immune to «yes to everything». In act 2 the bills are dealt so that **«Queria» to all of them gives every party roughly the same**: for each party, as many of its bills that the others mostly opposed as ones they mostly backed. If ≥ 85 % of the yes/no answers are the same, the result says so and certainty drops to «Pouca».
- **P4 Adaptive at the end of each act.** The first answers cover the themes; the last third is the card (or bill) that best separates the **current top 3**, the rule the cards already use (`dealNext`, «a que mais divide os 8 partidos que mais votaram como tu») extended to bills and to the Frente a frente.
- **P5 Agreement, not sums.** Inside, a party's score is its agreement with the reader **per measure**, with a small pull towards the middle for parties measured on few laws, so measuring a party more never helps or hurts it by itself. On screen: counts only, «como tu em 9 de 12». No point numbers, no percentages (Vota tu rule).
- **P6 The reader's weights.** The first theme counts more (as today); «Importa-me muito» doubles a card; the red lines cost. All of them listed in «Regras» with their numbers.
- **P7 Honest certainty.** Certainty comes from whether the acts agree and from the margin, and ties are said as ties (rule kept from `scoring.certaintyOf`, recalibrated in F2).
- **P8 Reuse what the reader already said (D3, opt-in).** «Já respondeste a 14 leis noutros jogos neste aparelho. Contam para o teu parecer?» The answer log (`registo-rules.ts`, local only, never sent) feeds act 3 and frees those laws from being asked again. More evidence and a shorter game, and it makes Percurso the place where all the games come together.

### 5.2 The harness (new test, `tools/test/vota-tu-percurso-accuracy.test.mjs`)

It runs on the real data (votes.json, the programmes, candidaturas.json) like `vota-tu-clone.test.mjs` and `vota-tu-fair.test.mjs`,
with **simulated readers**: a «clone» of party X answers as X voted / proposed / wrote, with 0 %, 15 % and 30 % of its answers flipped at random.
Each game's own deal and scoring are run for the same readers, so Percurso is compared with them, not with a number picked by hand.

| Gate | What it checks | Bar |
|---|---|---|
| G1 Recovery | Top-1 = X for clones of X, per noise level | **Percurso ≥ the best single game** at every noise level; baseline numbers set in F1 |
| G2 Clone fairness | A party that agreed less never ends above one that agreed more (the clone test's rule) | < 1 % of games |
| G3 Random reader | No party wins far more than its share | Same bar as the fair test (33 %) |
| G4 Yes to all / no to all | No party carried by the deal; certainty «Pouca» and the warning shown | No party > 33 %; flag in 100 % |
| G5 Stability | The same simulated mind, two different deals → the same top-1 | Set in F1, must not drop |
| G6 Few measures | A party below the minimum count is never named | 0 |
| G7 Length | Answers asked in a full run, all parties | 22–28 (fewer with fewer parties, matching `estMin`) |

### 5.3 The panel

`mika`, `jimmy`, `jessica`, `magdalena`, `pedro` (the agents in `.claude/agents/`) play the built game on a phone.
Magdalena has a known answer (left, PS high): her result checks that scoring and filtering work. Since the panel review (17-12),
Jessica (left) and Jimmy (right) are consistency checks too: checked, never tuned for. Pedro's is recorded, not judged.
Bar: 8+ on every score; no «I don't know why I got this».

---

## 6. Code

New folder `web/src/app/features/vota-tu/percurso/`, the old `vota-tu-percurso.ts` deleted at the end:

| File | What | Pure? |
|---|---|---|
| `state.ts` | `PState` v11 (only what the new acts need), save/restore, `actOf` (the hub imports it) | yes |
| `deal.ts` | Duel pairing, equal exposure, polarity balance, adaptive pick, the Frente a frente items | yes, tested |
| `score.ts` | Agreement per party per act, minimum counts, certainty, tie, the «yes to all» flag; built on `percurso-pontos.ts` | yes, tested |
| `rules-text.ts` | Every rule text **generated from the constants** (no number typed in a sentence) | yes, tested: every constant appears in its text |
| `acts/*.ts` | One view per act (pergunta, dizem, fazem, votam, linhas, mascaras, frente) | no |
| `parecer.ts`, `dia.ts` | The result and the epilogue | no |
| `index.ts` | `createPercurso(S)`: the same interface the hub and `vota-tu.component.ts` use today | no |

Kept and reused: `percurso-pontos.ts`, `percurso-rules.ts` (trimmed), `percurso-prometem.ts`, `dossier.ts`, `vida.ts`, `scenes.ts`,
`hemicycle.ts`, `percurso-card.ts`, the shared shell (`S.strip`, the report G, «Regras» box, the last-result store).
The CSS block «O teu percurso 10» is replaced, not added to. Look: Relator's tokens (`web/src/styles.css`), `docs/design.md`.

Save format: **v11; a v10 save is not migrated** (D5): the hub says «O percurso mudou: começa de novo» once.

---

## 7. Phases

Each phase ends with `npm test` green, a build, and screenshots on phone and PC where there is UI. Work on branch `percurso-11`.

| Phase | What | Done when |
|---|---|---|
| **F0** Story and decisions | Round 1 (done): two frames, «A tua vida» chosen (D1). Round 2: three worlds of «A tua vida» (§4.2, D10) and the masks pace (D11). Round 1 was: two HTML prototypes of the frame («O teu parecer», «A tua vida»): cover, one act, the reveal and the parecer, with real data (skill `relator-html-examples`, in `docs/prototipos/`). The owner answers D1–D8. | The owner picks a frame |
| **F1** Baseline | The harness (§5.2) on **today's** Percurso and on the six games. Write the numbers into this plan. | G1–G7 numbers recorded |
| **F2** Engine | `deal.ts`, `score.ts`, `rules-text.ts` with tests; tune until the harness passes on paper (no UI) | G1–G7 pass |
| **F3** Skeleton | `percurso/` folder, `state.ts` v11, `index.ts`, the acts as plain screens in order, hub link and «Continuar no ato N» | A full run works end to end, ugly |
| **F4** Acts 0–4 | The prologue, the three proofs, the twist: the frame's covers and stamps, the card text, the map | Each act played on a phone |
| **F5** Acts 5–6 | The bet, the masks, the finalist rows, the Frente a frente on a close race | The reveal plays on its own in ≤ 8 s |
| **F6** Parecer and dia | §4.4 and the epilogue; the share card; «Da última vez» | One screen, no folds beyond the two |
| **F7** Panel | All five testers; fix and repeat until the bar (§2.5) | 8+ everywhere, Magdalena as expected |
| **F8** Docs and clean-up | `docs/design.md` §13.1, `docs/funcionalidades.md` (new entry), `docs/fluxos/vota-tu-percurso.html` (skill `relator-data-flow`), catalogue minutes; delete `vota-tu-percurso.ts`; move plans 8/9/10/pontos and this plan to `../arquivo/` | The owner keeps it |

---

## 8. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| D1 | ~~The frame: «O teu parecer» or «A tua vida»?~~ **Answered 17-12-2026: «A tua vida»**, in Relator's look and a world of its own (§4.0) | Done |
| D10 | The world of «A tua vida»: «Casa acesa», «Os fios» or «Azulejo» (§4.2)? | Owner's pick from round 2 |
| D11 | Pace of the masks: lento (1.1 s), normal (0.65 s) or rápido (0.35 s) per mask, always with «Saltar» | Owner's pick by eye |
| D2 | ~~All 9 always?~~ **Answered 17-12-2026:** the reader chooses from 2 parties to all, with the time shown as they pick, in every game (§3.1) | Done |
| D3 | Reuse the answers from the other games on this device (opt-in)? | **Yes**, opt-in, local only (as today) |
| D4 | Frente a frente only on a close race? | **Yes**: on a clear lead it would only repeat what is known |
| D5 | Drop v10 saves instead of migrating? | **Yes**: a run is ≤ 15 min |
| D6 | O teu dia: one epilogue screen inside, or only a link out from the parecer? | A card at the end of the parecer with links, no separate screen (panel) |
| D7 | The name: «O teu percurso» (today, every game is «O teu…») or «O meu percurso»? | Keep «O teu percurso»; the result is «O teu parecer» |
| D8 | Close race margin and minimum counts | Set from the F1/F2 numbers, not by hand |
| D9 | Replay (every tester 5–6): «Refazer um ato», a parecer that firms up over replays, or a weekly «nova votação» card (§11.4)? | (a) and (c): cheap and in the story; (b) is option C, later |

---

## 9. Ready prompt (to start a session)

> Read `c:/repos/relator/docs/ToDo/plano-percurso-11.md` and do the next phase that is not done (start with F0 if D1 is open).
> Branch `percurso-11`. Subagents on Sonnet. Write what you did and the numbers into §10 of the plan before you stop.

## 10. Log

- 17-12-2026: analysis and plan written. Nothing built.
- 17-12-2026: owner: party choice from 2 to all with live time, in every game (§3.1). Panel read the plan (§11).
- 17-12-2026: F0 prototypes built: `docs/prototipos/percurso-historia-2026-12-17.html` (A «O teu parecer», B «A tua vida»; 4 screens each + «Estás dividido»). Waiting for the owner's pick (D1).
- 17-12-2026: owner on round 1: A «too 2000s PC game, a dossier»; B better but «looks like another game», style and speed. D1 = «A tua vida»; rules in §4.0 (Relator look, a world of its own, WOW life cards and act changes, «Partido N» on every card). Round 2: `docs/prototipos/percurso-vida-2026-12-17.html`, three worlds (§4.2), 6 screens each. Waiting for D10 and D11.

## 11. Panel review of the plan (17-12-2026, all 5 testers, plan only, nothing played)

### 11.1 Expected scores if built as written (fun/clarity/trust/replay/share)

| Tester | Scores | Frame they'd keep going for |
|---|---|---|
| Mika | 7/6/8/6/7 | «A tua vida» (parecer only as the result's name) |
| Jimmy | 7/8/8/5/7 | «O teu parecer», with a plain subtitle |
| Jessica | 7/7/8/5/6 | «O teu parecer», opening line cut |
| Magdalena | 7/8/7/5/7 | «O teu parecer» («my world»), one plain line explaining it |
| Pedro | 7/8/8/6/6 | «O teu parecer» |

Average ≈ 7 / 7.4 / 7.8 / 5.4 / 6.6. **Trust and clarity are fixed by the plan; fun and replay are not.** Nobody reaches 8 on fun.
**«A investigação» was rejected by all five** (crime language, accusing parties, «Jimmy would cry rigged»): dropped from F0.

### 11.2 Asked by 2 or more (→ changes to the plan)

| # | Ask | Who | Change |
|---|---|---|---|
| 1 | Acts «O que fazem» and «Como votam» are the same chore; people drop at about minute 8 | Jimmy, Jessica, Pedro, Mika | **Merged into one act «O que fazem»** of ~10: bills and vote cards mixed, same answer set. 5 acts, ~25 answers, ~10–12 min with all parties (§4.3 updated) |
| 2 | Progress and time left always on screen; an obvious «Guardar e sair» | all 5 | Top bar «Ato 2 de 5 · faltam ~4 min» on every screen; «Guardar e sair» on every screen (not only the hub's «Continuar») |
| 3 | Jargon: «parecer», «relator», «processo», «Junto ao processo», «testemunhas» | all 5 | The frame is a **name and a look**, not text: the result is «O teu parecer» with a plain subtitle («o teu resumo, prova a prova»); stamps say plain things («Guardado»); no «processo», «testemunhas» or «polaridade» in the UI; the opening is at most one short line |
| 4 | A way to stop early and see a provisional result | Mika, Pedro | «Ver resultado já» from act 2 on: the parecer with «Certeza: Pouca» and what is missing |
| 5 | «Não foi preciso» / the Frente a frente must say why | Mika, Pedro, Jessica | «Não foi preciso: X ficou à frente em N das M provas» / «Estão muito perto: mais 4 perguntas só sobre os dois» |
| 6 | The «yes to everything» warning on screen, worded kindly | Pedro, Jessica, Mika | One friendly line on the parecer («Disseste sim a quase tudo: o resultado diz pouco») and certainty «Pouca» |
| 7 | Explain the small-party rule in plain words, and say who was not named | Jessica, Jimmy | «Partidos com poucas votações aqui contam menos»; «JPP: só 3 votações, não foi nomeado» |
| 8 | Show «Não sei» not counting | Mika, Jimmy | «3 «Não sei» não contam» on the parecer |
| 9 | D3: show which earlier answers are carried and allow dropping them; «só neste aparelho» in those words | Pedro, Jessica, Mika, Magdalena | Prologue screen lists them, each removable |
| 10 | «Todos» must not look like a penalty; the time big and plain | Pedro, Jimmy, Magdalena | «Todos · cerca de 12 minutos» same size and weight as the rest |
| 11 | «Fora da tua lista» must stay visible when the field is narrowed | Jessica, Magdalena, Mika | Kept, as a line on the parecer (not a fold) when one would have been closer |
| 12 | Left and right controls in the panel, not only Magdalena | Jessica, Jimmy | §5.3: Jessica (left) and Jimmy (right) join Magdalena as consistency checks. Their results are **checked, never tuned for** (owner rule: no tuning a party up) |
| 13 | The masks must not fall too fast; no auto-advance | Magdalena | The masks fall at a readable pace (≥ 1 s each), «Saltar» to skip, and the screen waits for «Continuar» |

### 11.3 Asked by one (worth taking)

- **Pedro:** when the acts point to different parties, the verdict says so plainly («Estás dividido: PS no que dizem, L no que fazem») rather than forcing a winner. → §4.4 item 1.
- **Pedro:** money themes (pensions, rent, taxes) visible in the prologue's theme list. → check in F4.
- **Jimmy:** the one line per act must be mechanical («O que dizem → PS»), never editorial. → `rules-text.ts`-style generated lines, tested.
- **Mika:** O teu dia as a link, not a screen. → D6: a card at the end of the parecer, no separate screen.
- **Mika:** 2-party mode with two parties on one side: «Fora da tua lista» covers it.

**Not taken:** Pedro «show the real party in act 2's stamps» (it breaks the reveal); Jimmy «skip this theme» (themes are chosen at the start; a skip is «Não sei»).

### 11.4 Still open: fun and replay

Everyone gave replay 5–6: «I won't redo a 12-minute story». «Da última vez» is not enough. Ideas for the owner (D9):
(a) **«Refazer um ato»**: redo only one act with new laws and see whether the parecer holds; (b) the parecer **firms up over time**: each
replay adds evidence to the last one (closer to option C of the analysis); (c) a **weekly «nova votação»** card: one new real vote since
your last parecer, did your result move?

### 10.1 Log, built (17-12-2026, branch `percurso-11`)

- Owner: picks world B «Os fios» for Percurso; azulejo only for the theme cards of «Questionário» (game `mini`, «Rápido e simples»); Percurso is **7 acts, about 20 min**, not 5 (D10 answered; the plan's cuts to §4.3 are NOT applied: content stays as in the 8-chapter game, acts renumbered 1–7, «O teu dia» is the epilogue).
- Built: `percurso-fios.ts` (life cards as a web with threads, knots progress); threads on the map (grey while masked, party colour once named); «Partido N» numbered grey disc on every quote, bill and law, fixed for the whole run (places no longer reshuffle per act); act covers show the map with threads drawing out; result shows the named ring; «7 atos · cerca de 20 min».
- Questionário: azulejo tiles on the theme picker (`entry-pickers.ts`, `vota-tu-entry.css`).
- Not done: F1/F2 (accuracy harness and the engine rework), the 2-party field (`MIN_FIELD` still 3), live minutes per party count, «Da última vez». D11 (masks pace) not yet decided; the masks keep the old tap-by-tap pace.
- Checks: `npm test` 714 green; a scripted playthrough in Edge headless (phone size) from cover to «O teu dia», 76 screens, no errors.
- 17-12-2026, engine (partial F1/F2): `percurso-pontos.ts` `ledgerFair` (per measure, pull of 3 answers) and the silence penalty (−4 on the 1st theme, −2 on the others; silent on the 1st theme = cannot be a finalist). Owner: act 5 = masks only (dossier asks nothing), act 6 = «O debate» (quote sides, then sides on votes by party name). Harness `tools/test/vota-tu-percurso-accuracy.test.mjs` on the real votes, 16 cards, clones of each party: **G1 top-1 recovery, raw / fair: 0 % noise 90.6 / 90.9, 15 % 72.0 / 72.5, 30 % 46.7 / 46.5**; G3 random reader: the most frequent winner (AD) 21.0 %. These cover vote cards only (no quotes, bills dealt by author, silence); G2, G4–G7 and the comparison with the six games are NOT done. Panel 17-12 (Magdalena, Pedro) was before this engine; not re-run.
- 17-12-2026, panel round 2 (Magdalena 7/6/5/5/5, expected PS-first **FAIL**: PS 5th on abstentions, tied PCP; Pedro 7/7/6/6/5). Fixes: (1) the per-measure rescaling is **removed**: it gave +1 cards that moved a total by 0, changed the order after the cut (PAN +14 left out of «Dois perto de ti: BE e L»), and G1 showed no gain (90.6 / 72.0 / 46.7 identical). Points are plain sums again; the silence penalty stays. (2) Act 5 ends on one screen with the finalists; the dossier pages are gone. (3) «Certeza» drops to Dividida when the top two each win a proof. (4) «Dizem / Propõem / Votam» in the finalist rows. Open from round 2: PS's abstentions (9 of 17 laws = 0 points) are explained only in a footnote; act 2 «chumbada» ×7 of 8; acts 2 and 3 still the same card; the floating answer bar covers the text on a phone; «explicado com IA» on every card (all games); the result has 6 folds.
