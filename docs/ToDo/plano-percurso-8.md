# O teu percurso: from 3 to 8

> **Built 17-18-11-2026 on branch `percurso-8`** (acts 1 as topics, 2 «O que prometem», 6 board «A tua mesa», 8 «O teu dia», a scene per act, hemicycle backs, «E se…»; see docs/funcionalidades.md 1.48). Deviations from the text below, by the owner's decisions: topics are locked after act 1 (§4 «Temas» row dropped); the practice ballot moved to act 8. Left: the owner's playtest and play-time measurement. Original header: **Written 17-11-2026, nothing built.** Owner's verdict on today's build: "cool idea, poor execution, 3 of 10", and
> «O que defendem os partidos» "HAS to be in it". This plan builds on §9 of
> [plano-mascaras-fora.md](plano-mascaras-fora.md) (the six acts, the map, the two truths, which is built) and
> changes what §9 does not cover: what the reader can **control**, the **programmes** as evidence, and **less
> text, more pictures** on every screen. Code: `web/src/app/features/vota-tu/vota-tu-percurso.ts` (806 lines),
> `scoring.ts`, `dossier.ts`, `percurso-rules.ts`; programmes: `web/public/programas/defendem.json`
> (9 programmes, 9,035 quotes, 13 themes, 148 topics), `features/defendem/defendem.ts`.

---

## 1. Why it is a 3

| # | Problem | Where it shows |
|---|---|---|
| 1 | **It is a form, not a game.** Four of six acts are "read legal text, tap a side": 9 duels + 10 cards + 8 lines + up to 9 dossier bills + 4 final cards ≈ 40 texts before a result. | Acts 2–5 |
| 2 | **The reader is a passenger.** Themes are fixed after act 1; parties cannot be chosen, swapped or opened; an answer cannot be changed; nothing can be explored until the ballot. | Everywhere |
| 3 | **The best evidence is hidden.** 9,035 programme quotes on 148 concrete topics reach the reader as 3 quotes, deep inside the dossier. Às cegas, Diz e faz and Funil, the games the testers liked most, lend a verb each and nothing visual. | Act 5 `promisesSec` |
| 4 | **Too much text.** Every act carries a rule box of 60–140 words; the dossier stacks 6 sections of sentences; the result page has 14 sections. The cards are titles of laws. | `RULE_*`, `boletim()` |
| 5 | **One picture.** The circle map is the only visual. Everything else is cards, tables and lists. | — |
| 6 | **One moment.** The only payoff is the reveal, at minute 10. Nothing surprises before it. | — |

Playtesters on today's Percurso: fun 5–6 · clarity 5 · trust 4–5 · looks 8 · helped decide 4–5.

## 2. The idea in one line

**From a questionnaire to "a tua mesa de voto":** you build your own election on a board (your topics × the
masked parties), every act fills one row of it with a different picture, and when the masks come off you can
**open, swap and compare** any party on your own topics, side by side, the way «O que defendem» does. The game
still decides the result with the published rules; the reader gets control over everything else.

Three kinds of evidence, one per verb, all on the same board:

| Evidence | Verb | Source | Game it comes from |
|---|---|---|---|
| **Diz** (what it promised) | assinar | programme quotes (`defendem.json`) | Às cegas, O que defendem |
| **Faz** (what it proposed) | escolher | bills in Parliament | Diz e faz, act 2 today |
| **Vota** (how it voted) | concordar | roll-call votes | Cartas, Funil |

## 3. Rules for every screen (the text budget)

- **≤ 20 words** on screen besides the card or quote itself. One kicker line, one question, buttons.
- **No rule boxes inline.** One ⓘ per act opens a bottom sheet «Como contamos» with that act's rule. All rules stay
  published, just not in the way.
- **A number before a sentence.** «7 de 9» beats «Sete das nove candidaturas votaram como tu nesta lei».
- **A picture per act** (section 5), and the map always on screen from act 2 (pinned, as §9.5).
- **Rows open in place**, never a new page (owner's rule for Relator screens).
- Unchanged owner rules: red lines exactly 3 and never skippable · no yellow boxes · the three end buttons · the game
  decides · quotes only word for word, never rewritten · AD is one place.

## 4. Control: what the reader can change

The ask: "switch party, participants, themes, select". A thin bar under the act line, on every act:

| Control | What it does | When |
|---|---|---|
| **Temas** | Add, drop or reorder topics. Acts not yet played re-deal; answered ones stay and count. | Any time |
| **Quem joga** | The field: all 9 candidacies, or the ones you are weighing (min 3). Already exists as `setField`/`UNITS`; today it lives only on the hub. | Before act 5 (after, it would mean choosing who wins) |
| **Voltar** | Reopen any finished act and change an answer; the dots move again. | Until the masks come off |
| **Abrir** | After the reveal, open any party, including the ones that left, and see its row on the board. | Act 5–6 |
| **Trocar** | In the comparison (act 5), swap any column for any other party. | Act 5–6 |
| **E se…** | On the result: switch one red line off, drop a theme, and see who the rules would give. Marked «e se», never replaces the result. | Act 6 |

Everything before the names is free to change; after the names, the reader can look anywhere but the result is
the rules' result. This is how "control" and "the game decides" both hold. **Decision for the owner: Q2.**

## 5. Act by act: today → target

| Act | Today | Score now | Target | What gets it there |
|---|---|---|---|---|
| 1 | 13 theme tiles + sub-theme chips | 4 | 8 | Concrete topics with pictures, live counts |
| 2 | 9 bill duels, all text | 3 | 8 | **New:** «O que prometem», quotes in speech bubbles |
| 3 | 10 vote cards | 4 | 7 | 6 bill duels with stamps, Diz-e-faz moment |
| 4 | 8 red-line law cards | 4 | 8 | 8 vote cards with the hemicycle on the back |
| 5 | Reveal + 6-section dossier | 4 | 9 | Reveal on the map + **the board**, O que defendem side by side, swap |
| 6 | 14-section result page | 3 | 8 | 4 blocks + «E se…» + ballot |

(The act count goes from 6 to 7 if «O que prometem» is added rather than swapped in: see Q1.)

### Act 1 · O que te pesa (1 min)

- **Two levels on one screen:** 13 themes as big tiles with an icon; tapping one opens its **topics** from
  `defendem.json` («Rendas», «Médico de família», «Propinas», «IRS»…) as chips under it. The reader picks up to
  **5 topics** (not 3 themes): concrete words, the way people think.
- **Live counts** on each chip, two small numbers: «6 programas · 14 leis». A topic with too little to play is greyed
  with the reason on tap.
- **«Isto afeta-te?»** becomes four faces (Estudo · Arrendo · Tenho filhos · Reformado…) that **pre-tick** topics the
  reader can untick. Today it only changes card order, invisibly.
- **The bag:** the picked topics sit at the bottom as a tray of chips, ordered by drag (1.º weighs most).
- Picture: tiles + tray. Text: «O que te pesa? Escolhe até 5.»

### Act 2 · O que prometem (NEW, 3 min): O que defendem inside the Percurso

The owner's favourite section, played blind.

- **One screen per topic** (5 topics → 5 screens). The masked Pontos stand in a row, each **holding a speech
  bubble**: one quote from its programme on that topic, word for word, «pág. N» under it. The quote is the one the
  topic list puts first for that party (rules of `game-cards.mjs`: whole sentences, ≤ 22 words where possible).
- **Verb: «Assinava».** Tap every bubble you would sign (0 to all). A new verb: not a duel, not agree/disagree.
- A party that wrote **nothing** on the topic stands with an empty bubble «…» and the line «não escreveu sobre
  isto». It does not lose points for it (RULE_MANTEM's spirit: silence is not a position).
- After «Seguinte», the bubbles you signed glow and their Pontos hop toward «Tu» on the map.
- **Feeds «Diz»** on the board and in the score (Q1).
- Picture: a row of characters with bubbles. Text: the topic name and «Qual assinavas?»

### Act 3 · O que queres (2 min): bills, now with the payoff

- **6 duels** (from 9), short card text only, same pairing rules (`rules.billDuels`).
- **The stamp** lands after the choice: «Virou lei» / «Chumbada» / «Em curso» on both papers (from Diz e faz act 2).
  First small surprise of the game.
- **The Diz-e-faz moment:** when the author of the bill you picked also has a bubble you signed in act 2 on the same
  topic: «Partido 4: prometeu e propôs.» When it promised and proposed the opposite of what you chose, the same line in
  grey. No new score, only the line.
- Feeds «Faz».

### Act 4 · Como votaram (2.5 min)

- **8 cards** (from 10), the balanced deck of Máscaras Fora §7.3 (fixes "say yes to everything").
- **The back of the card is a picture:** a small hemicycle in masked colours, the seats that voted like you lit.
  Replaces the sentence «6 de 10 grupos votaram como tu».
- «Importa-me muito» ×2 stays.
- Feeds «Vota».

### Act 5 · Linhas vermelhas (1.5 min)

- Keep: exactly 3 of 6–8 laws, «Tem de passar» / «Não pode passar», live crossings.
- **Laws as short chips, not full cards:** one line each, tap to open the summary in place.
- The map does the talking: a ✕ lands on each dot that crossed, the dot is pushed out a ring, and the 3 that would
  stay get a ring of light. Text: «Só aqui sai gente. Marca 3.»

### Act 6 · Os nomes e a tua mesa (4 min)

- **The reveal** (built, §9.3): one mask per tap, furthest first, on the map.
- **Then the board («a tua mesa»).** Columns = the 3 finalists (+ «Trocar» to put any other party in a column).
  Rows = the reader's topics. Each cell has three tiny marks, **D · F · V**:
  - **D** the quote of that party on that topic (filled if you signed it, hollow if not, empty if it wrote nothing),
  - **F** its bill on that topic and the stamp,
  - **V** its votes on your cards there, as a small bar.
  Tap a cell: it opens in place with the quote (and «pág. N» + link to the programme), the bill, the votes.
- **This is «O que defendem» inside the Percurso:** same data, same «nos dois / só no …» logic, but on the reader's
  topics and with how each party also proposed and voted. A link «Ver todos os temas em O que defendem» opens the
  full page with these parties pre-selected (`/o-que-defendem?p=…`).
- **Per finalist, one header row of 4 tiles** replaces today's 6 text sections: seats · Diz (assinavas 4 de 6) ·
  Faz (2 de 3 · 1 virou lei) · Vota (72%) · ✕ lines. Budget asks and deputies move to «Mais».
- The dossier's «Querias?» bills stay, but as cells of the board (tap F, then Sim/Não), not as a separate queue.
- **Frente a frente** stays as §9.3 (only when the first two are within 5 points).

### Act 7 · O teu boletim (2 min)

Today's 14 sections become 4 blocks and a fold:

1. **The headline** (built: both truths / tie / agree).
2. **The map with names** + «Partilhar».
3. **Porquê, as three bars:** Diz · Faz · Vota for the winner next to the runner-up. One sentence under it, from the
   numbers («Ganhou em Diz e Vota; o BE em Faz.»). Replaces «Porque ganhou», «O que te faria mudar», «Certeza» and
   «Os números».
4. **E se…** three toggles: «sem a linha 2», «sem o tema Habitação», «só o que prometem». Each shows the name the
   rules would give, labelled «e se», under the real result.
5. **The practice ballot** (built), then the three end buttons.

Folded under «Mais»: candidates of your district, budget asks, tema a tema, the funnel, the JSON download, all rules.

## 6. Score: a third half (Q1)

Today: map = ½ «quer o que tu queres» (bills) + ½ «vota como tu» (votes). With act 2 the natural model is
**⅓ Diz + ⅓ Faz + ⅓ Vota**, each a share of points, a party with no measure in one part scored on the others
(as today's «não perde por não ter escrito nada»). Diz scoring: a signed quote = 1 of 1 for its party, an unsigned
shown quote = 0 of 1, an empty bubble = not measured.

Tension to decide: «O que defendem» publishes the rule "never labels, scores or ranks a party". The game would not
score programmes as such; it scores **the reader's blind signatures**, which is what Às cegas and Diz e faz already
do with the same quotes. The page rule can stay true on that page.

## 7. Time and taps

| Act | Taps | Time |
|---|---|---|
| 1 Temas | 6–8 | 1 min |
| 2 Prometem (5 topics × ~6 bubbles) | 10–15 | 3 min |
| 3 Queres (6 duels) | 6–8 | 2 min |
| 4 Votaram (8 cards) | 8–12 | 2.5 min |
| 5 Linhas | 4–8 | 1.5 min |
| 6 Nomes + mesa | 10–20 | 4 min |
| 7 Boletim | 3–8 | 2 min |
| **Total** | **≤ 75** | **≈ 16 min** |

Over the 15-minute target by about a minute. Cut in this order if measured over: act 4 to 6 cards, act 2 to 4
topics, act 3 to 5 duels.

## 8. Build order

0. **Pick the structure (Q3).** Three playable HTML prototypes on real data, structurally different (owner's rule:
   not colour variations), each linking to the others:
   - **A · Palco:** today's linear acts, every screen rebuilt to sections 3–5 (map pinned on top).
   - **B · Mesa:** the board is the home screen from act 1; each act fills a row of it in front of you; acts open
     from the board, in order.
   - **C · Temporadas:** 7 short episodes on a hub, each ending with its own mini-reveal on the map ("Partido 4
     prometeu e propôs"), saved between visits.
1. Pure rules + tests: topics as picks, quote draw per topic (`defendem.json`), Diz score, the board's cells,
   «E se…» recompute. In `percurso-rules.ts` / `scoring.ts`, tested in `tools/test/`.
2. Act 1 (topics) and act 2 (O que prometem).
3. Act 3 stamps + Diz-e-faz line; act 4 hemicycle back.
4. The control bar (Temas, Quem joga, Voltar).
5. Act 6 board + Trocar + link to O que defendem.
6. Act 7 in 4 blocks + «E se…».
7. Docs in the same commits (`docs/funcionalidades.md` 1.30/1.43, `docs/design.md` §10,
   `docs/fluxos/vota-tu-percurso.html`), then the owner plays it.

**Done when:** no screen over 20 words besides the card · every act has its own picture and its own verb · the
reader can change topics and the field before the names and open/swap any party after · O que defendem's quotes
are on the reader's topics, word for word, with the page · the result fits on two phone screens before «Mais» ·
measured ≤ 16 min.

## 8b. Decisions of 17-11-2026 (after the prototypes) and the look of each act

- **Structure: A Palco.** Seven acts in a row, the map pinned on top.
- **Keep today's Relator design, games and animation.** No new visual language: the same type, green, Pontos characters,
  card shapes and motion rules (`docs/design.md`). The prototypes were grey stand-ins; the build reuses `pontos.ts`,
  `radar()`, `swipeCard`, the sets library (`SETS.*`) and `defendem.ts`.
- **Topics are chosen once, in act 1, and locked.** No «Mudar temas», no going back to re-pick, no topic switches in
  «E se…» (it keeps only the red-line switches). §4 «Temas» row is dropped. Voltar inside an act's own answers stays.
- **The «O que defendem os partidos» card** (green icon, bold title, one grey line, arrow) is the entry to the board in act 6
  and the link to the full page; the same card style opens act 2.
- **Each act gets its own scene, one look per act, never changing inside it.** Same chrome everywhere (act line + pinned
  map), different set, motion and accent from the existing palette:

| Act | Scene | What moves | Accent |
|---|---|---|---|
| 1 O que te pesa | A desk: topic tiles fly into your tray | tiles drop in, tray fills | green |
| 2 O que prometem | A stage: masked Pontos at lecterns, speech bubbles | bubble pops, signed ones glow, Pontos claps | green, warm bubbles |
| 3 O que queres | Two desks with paper, stamps | stamp lands, paper slides | neutral + stamp colours |
| 4 Como votaram | The hemicycle fills the card | seats light up one by one | deep green |
| 5 Linhas vermelhas | Red tape across the map | ✕ drops on dots, dot pushed out a ring | red |
| 6 Os nomes | Spotlight: masks come off on the map, then the board | mask flips, colour floods in | party colours |
| 7 O boletim | Polling booth and urn | paper folds into the urn | ink + green |

(The sets exist in `sets.js`; any scene not there yet is drawn in the same style. Owner approves each before it ships.)

## 9. Questions for the owner

> **Answered 17-11-2026, all as recommended:** Q1 a **new act** (7 acts, ~16 min) and Diz counts as **⅓** of the
> score · Q2 control **as written** (free before the names; after them «Trocar» and «E se…» only show) · Q3 build
> **all three** prototypes (A Palco, B Mesa, C Temporadas) · Q4 not asked separately: topics, as section 5 says.

- **Q1.** Add «O que prometem» as a new act (7 acts, ~16 min) **or** swap it in for act 3's bill duels (6 acts,
  ~14 min, bills only in the board)? And does it count in the score as ⅓ (section 6)?
- **Q2.** Control after the names: «Trocar» and «E se…» only show, never change the result. OK? And «Voltar»
  (change old answers) allowed until the reveal?
- **Q3.** Which structure to prototype first: A Palco, B Mesa, C Temporadas, or all three?
- **Q4.** Topics instead of themes in act 1 (up to 5 of 148). Themes then only group the chips.
