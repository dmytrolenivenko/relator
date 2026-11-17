# «Máscaras Fora»: the plan for the Vota tu games

*Seven games, one question: «qual é o partido que está mais perto de mim?»*

Written 15-11-2026 on branch `plano-jogos` (from `master`). Analysis only: no code was changed to write it.
The name comes from the moment every game is built towards: the player answers without seeing a single name, and then
the masks come off.

**Who this is for:** the agent (or agents) that will build it. You were not in the room when it was written, so it
tries to leave nothing to guess: every task names its files, its rule, its sentence on screen, its test and its "done
when". Where something could not be known without doing the work, the plan says **measure, then report**, and gives the
gate where you stop.

**The goal, in the owner's words:** every game helps a person answer one question, *which party is better for me?*,
and every game feels like a different game: its own idea, its own look, its own ending. Exciting, full of insight,
honest. "The product everyone wants to try."

**Priorities (owner, 15-11-2026):**

1. **O teu percurso**: the flagship ("opus magnum"). The biggest lift goes here.
2. **Diz e faz**, **Caso aberto**, **A dois**: the raw ones. Rebuild the concept and the look.
3. **Funil, Cartas, Às cegas**: the oldest, and good. Small, careful improvements only.

---

## 0. How to use this plan

### 0.1 Reading order

| Part | Sections | What it gives you |
|---|---|---|
| Why | 1, 2 | What was measured and what is wrong. Read once. |
| The bar | 3, 4 | What "done" means, and how the seven games differ. Every phase is judged against these. |
| Decided | 5 | Decisions the owner already took. Do not reopen them. |
| **AD** | 6 | How the coalition PSD + CDS-PP is handled, everywhere. The owner asked for this to be done "properly": read it twice. |
| Build | 7 to 13 | Phase by phase, task by task. |
| Run | 14 to 17 | Order, gates, playtests, docs, risks. |
| Reference | Appendices | The measured numbers, the strings, the test list. |

### 0.2 Words used in this plan

| Word | Meaning |
|---|---|
| **group** (*grupo*) | A parliamentary group: the unit that votes. Ten today: PSD, CH, PS, IL, L, PCP, CDS-PP, BE, PAN, JPP. |
| **candidacy** (*candidatura*) | What was on the ballot in 2025 and what wrote a programme. Nine with seats: AD (= PSD + CDS-PP), PS, CH, IL, L, PCP (ran as CDU), BE, PAN, JPP. |
| **pool** | The 526 laws the games deal from (`isPoolLaw` in `vota-tu-data.ts`). |
| **vote card** | A card about a law that was voted: the player agrees or disagrees, and is compared with how each group voted. |
| **bill card** | A card about a bill somebody wrote: the player says whether they wanted it, and that counts for who wrote it. |
| **short text** | `cardText` in `resumos.json` (AI, labelled), else `plainTitle`. What a card leads with. |
| **gate** | A point where you stop and report to Dmytro before going on (section 14.2). |

### 0.3 Working rules (they come from the owner; none is optional)

- Work in `c:\repos\relator` on a plain branch (`git checkout -b <name>`). **Never a worktree.**
- **Never commit, merge or push.** Dmytro does. Leave the work in the tree and say what changed.
- Build inside the project's existing layers and helpers; copy the nearest sibling before inventing.
- **Design first:** before building anything visual, show at least three *structurally* different, playable HTML
  options. Calm colours, nothing "neon". Dmytro picks. (Section 8.)
- **Never remove a game, the hub or an animation.** Add and improve.
- Vota tu rules: the game decides and never recommends · the player only answers about laws and phrases · red lines
  cannot be skipped · no yellow warning boxes · the same three end buttons in one column (Partilhar o jogo, Jogar
  outro jogo, Jogar outra vez) · less text · official data only · AI text always labelled «Resumido com IA» ·
  programme quotes word for word with their page · every party treated the same, no left/right, no score of ours ·
  nothing leaves the browser · everything automatic and repeatable · no emoji or icon glyphs in labels · motion off
  with `prefers-reduced-motion`.
- Any change to a feature, a rule, data or the pipeline updates `docs/` in the same work (section 16).
- Playtesters (`mika`, `jimmy`, `jessica`) run on **model `sonnet`, effort `medium`**. Summaries work: Sonnet only.
- Long task: post a short status line every few minutes. Silence reads as a loop.
- Verification has a budget: two rounds of fixes per game after a playtest, then bring what is left to Dmytro.
- A new file under `web/public` needs `ng serve` restarted, or the page freezes.

---

## 1. How this was measured

- All game code and docs read (`web/src/app/features/vota-tu/`, `docs/funcionalidades.md` 1.30–1.41, `docs/design.md` §13.1).
- Five playtests in a real Chrome at 390×844, on `master` as it is today: Mika, Jimmy and Jessica each played the
  five solo games (Jimmy also A dois); a second Mika and a second Jessica each played the whole Percurso, then A dois
  (the Funil's) and Caso aberto «A dois».
- The pool measured from `web/public/data/votes.json` (526 laws, 10 groups), and three simulations run on it (the
  yes-sayer, the balanced deck, the coalition). Numbers in Appendix A.

Limits of the playtests, so nobody over-reads them: the testers drove the browser through a script, and to stay inside
their budget they answered many cards mechanically («concordo» to all, first option). Their results are partly
artificial. That turned out to be useful: it exposed how the scoring behaves for a person who agrees with most things
(2.2). Their scores for "fun" are rougher than a hand-played run would give.

### Scores (1–10)

| Game | Mika fun · clarity · trust | Jimmy | Jessica | Helped decide? |
|---|---|---|---|---|
| Às cegas | 8 · 7 · 7 | 8 · 7 · 7 | 7 · 7 · 6 | a bit (all three) |
| Funil | 7 · 7 · 8 | 5 · 4 · 4 | 7 · 7 · 6 | a bit / no (Jimmy) |
| Cartas | 6 · 7 · 8 | 7 · 6 · 5 | 7 · 8 · 7 | a bit |
| A dois (Funil's) | "the one I'd send to a friend" | 7 · 7 · 7, share 8 | — | yes (Jimmy) |
| Diz e faz | 6 · 6 · 8 | 5 · 4 · 5 | 6 · 5 · 6 | yes, most (Mika) / a bit |
| Caso aberto | 4 · 4 · 6 | 6 · 5 · 7 | 6 · 5 · 6 | no (Mika) / a bit |
| **O teu percurso** | fun 5 · clarity 5 · trust 4 · looks 8 · helped 4 | — | fun 6 · clarity 5 · trust 5 · looks 8 · helped 5 | "I did not believe the result" |

Nothing reaches 8 on "helped me decide". The look scores 8 where the Pontos and the map are on screen, 5–6 where they are not.

---

## 2. What is wrong (ranked by how much it hurts)

### 2.1 The cards cannot be read (broken data on `master`)

`web/public/data/resumos.json` on `master` is **not valid JSON**: after the commit «Merge branch 'release'»
(`e48f164e`) the `"pdf-1"` block near line 30032 lost its closing `},`. The games fetch the file as optional, so
nothing crashes: every card silently falls back to the official title. On top of that, `origin/release` has **no
`cardText` at all** (0 of 2,360 items; commit `1742ca21` has the 525). So today, on both branches, no player sees the
short card text that 1.36 describes.

What the testers saw instead: «Promover o Direito à Habitação (Altera o Decreto-Lei n.º 308/2007… Código do IRS…)»,
titles cut with «…», «Ainda sem resumo.» inside the fold, a 90-word prison-law title, and a law on SNS access where
the title does not say whether access grows or shrinks (Jimmy agreed by mistake). Every tester named this first or
second. **Until this is fixed, no other change can be judged.**

### 2.2 A party can win by saying yes to everything

Measured on the pool (share of each group's votes that are «a favor»):

| | PSD | CDS-PP | IL | PS | PCP | CH | L | BE | PAN | JPP |
|---|---|---|---|---|---|---|---|---|---|---|
| votes for | 23% | 22% | 34% | 35% | 44% | 50% | 63% | 64% | 77% | 79% |
| score for a player who says «concordo» to all | 26% | 29% | 47% | 55% | 58% | 65% | 72% | 71% | 84% | **87%** |
| score for a player who says «discordo» to all | **73%** | 71% | 53% | 45% | 42% | 35% | 28% | 29% | 16% | 13% |

Two thirds of the pool are opposition bills that the governing parties vote down (349 rejected, 177 approved), and two
one-deputy parties vote for almost everything. So the result follows *how often the player says yes* before it follows
what the player thinks. Every tester met it: «JPP 80%» first in Cartas, JPP winning the Funil and reaching the
Percurso final with «100%, 1 de 1 propostas», «um empate entre 6 partidos» in the Atos round of Diz e faz when
everything was wanted. Jimmy, who wants lower taxes, got JPP and PAN. This is the main reason trust sits at 4–6.

It is not a bug in the arithmetic. It is the deck: the existing picker (`balanced()` in `vota-tu-shared.ts`)
alternates approved and rejected and spreads authors, but nothing balances how each party voted.

### 2.3 Four games are the same card

Funil, Cartas, Caso aberto, A dois and four chapters of the Percurso show the same thing: a committee name, a long
title, agree / disagree, a list of parties. All three testers said so in almost the same words ("the same card with
different rules"; Funil and Cartas "almost identical"). The same law comes back across games in one sitting (the
animal-welfare council three times). Only Às cegas and Diz e faz feel like other games.

### 2.4 The Percurso's ending contradicts the Percurso

Both full runs ended the same way: «O teu percurso acabou em L» while the page itself said «No mapa, ficou em 6.º
lugar», with five parties above it in every column, «O que te faria mudar: PAN ficou à frente nas cartas, nos duelos e
nas propostas que querias», «Certeza: Dividida · 2 de 4». Twelve minutes of chapters moved the map; three taps on red
lines and five final cards (three of them «de outro tema») decided. Mika: "I did NOT believe it." Jessica: "I
half-believed it."

Other findings on the Percurso:

- **The same mechanic six times.** Chapters 2, 3, 4, 5 and 7 are all "read a card, tap a side". Both testers would
  quit: Mika at chapter 2, card 5; Jessica at chapter 4 (duels give no feedback at all).
- **Chapter 2 is off-topic.** A player who picked Saúde and Economia got three animal proposals and one about amateur
  radio (the theme «Economia e infraestruturas» holds the Agriculture committee).
- **The reveal is a button and a table.** Both expected the names to arrive one by one on the dots.
- **The red lines decide everything and nothing says so** until it has happened ("seven parties gone on three taps").
- **Numbers that cannot be traced:** the same party at 63%, 65%, 58% and 69% on different screens; PAN out although
  its «Linhas ✕» shows none while a party further away went through; «Onde L votou contra ti» listing a law the
  dossier says L wrote.
- **Nothing is saved.** A reload or a stray Back loses the whole journey.
- **The cover makes no promise.** It opens on «O que te preocupa», never on what you get for 15 minutes. Real length
  was estimated at ~20 minutes and 120+ taps.
- **What works and must stay:** the circle map with the Pontos (looks 8, both), the dossier (8/10 from both, "the
  first useful information in the whole game"), «Quem saiu, e porquê», «O que te puxou para X / Onde X votou contra
  ti», the per-card «6 de 10 partidos votaram como tu».

### 2.5 The three raw games

**Diz e faz.** The idea (what they wrote in the programme against what they filed in Parliament) is the most useful
one in the set: Mika said it helped her most. The execution is raw:
- ~55 taps: 16 duels, then up to 18 bills, each followed by a separate «Seguinte» screen.
- Two walls of text per screen, quotes cut mid-sentence, PDF line-break hyphens left in («congela-mentos»,
  «Na-cional»), quotes that need their paragraph to mean anything («A avaliação destes indicadores deve ser pública»).
- The Atos round does not separate parties (yes/no on each bill: 2.2 again). It ends in 5- and 6-way ties.
- «Ponto 4» labels mean nothing; the crowd of grey faces sits below the fold; the page is a plain Angular page
  outside the game shell (no «Jogos / Recomeçar» bar, no shared card, a ★ glyph in a label, which the design rules forbid).
- A finished game reopens on its old result instead of a fresh start.

**Caso aberto.** The headline of the game is a trivia score («Agente · 11 pontos») about guessing authors. The part
that helps a voter, «Quem escreve o que tu queres», is a footnote built on 1 to 4 proposals per party. «Querias isto?»
is asked ten times with no stake. Three decisions before the first card (players, length, theme) plus four rules. The
clue often removes no suspect. What works: the suspects as Pontos, the line-up, the surprise of the wrong guess, the
bet (Jimmy liked it; Jessica found it manipulative), the share card.

**A dois.** The hand-over ritual and the per-card verdict («Separaram-se», with who voted like each) are liked; Jimmy
and Mika would both share it. But it is the Funil's card round for two: four taps per card («Sou eu», answer, «Sou
eu», answer), cards drawn without regard to where two people differ (a village becoming a city), «JPP 100%» on 8
cards, and no ending beyond "k de 8 iguais".

### 2.6 The coalition is handled six different ways

PSD and CDS-PP stood in 2025 as one list (AD) with one programme, they form the Government, and they vote the same in
90% of the pool. The games treat them in six different ways, and the Percurso's practice ballot shows a ballot paper
that never existed. Full account and the fix in section 6.

### 2.7 Smaller things found on the way (verify each before fixing)

- Results on tiny samples shown as percentages («100%» on «1 de 1»).
- Decks: «As mais divididas» opened on «Elevação da vila da Póvoa de Lanhoso à categoria de cidade»; consensus laws
  where «Votaram como tu: PSD PS IL L PCP CDS-PP» says nothing.
- Caso aberto: the four suspects become tappable about 3 seconds after «Querias?» (a dead zone). Wording: «Foi
  chumbada votada a 21 out.», «Ainda está a caminho votada a…»; a stray «.» in the Percurso's «Partido 7 . Não
  querias: afasta-se de ti.»
- Funil: «À espera 10 · No funil 0 · Final 0» stays at 0 for the whole card round; the tie-break card arrives
  unexplained; «Seguinte» may sit under the phone's tab bar (y=821 on an 844 px screen).
- Cartas: the Joker is never explained in play; «a mão» is never explained.
- A dois: typed names may not stick (both testers saw «Pessoa 1»; may be the test driver, check by hand).
- «Verificado a 12 nov.» on the games against «14 nov.» on Diz e faz.

---

## 3. What "wow" means here (the bar)

A game is done when all of this is true. These are the acceptance tests for every phase.

1. **One sentence at the end.** The end screen opens with one sentence a person can repeat tomorrow, with the count
   behind it: «Em 14 leis, o PS votou como tu em 11.» Never a bare percentage, never a percentage on fewer than 3 answers.
2. **The yes-sayer test passes** (7.3): a player who agrees with everything, one who disagrees with everything and one
   who answers at random get no stable winner.
3. **You can trace it.** Every number on the end screen opens to the laws behind it. One number, one name, everywhere.
4. **Its own game.** It passes the difference table in section 4: another verb, another picture, another ending than its siblings.
5. **Short.** Inside its tap budget (section 4). No screen whose only button is «Seguinte».
6. **Readable in 5 seconds.** Every card leads with a short plain text. No law without one is ever dealt.
7. **A moment.** One thing happens that a person would show a friend (a reveal, a surprise, a picture).
8. **The answer is something you can vote for.** The result names a candidacy as it stands on a ballot (section 6),
   and shows the groups behind it.
9. **Playtest:** Mika, Jimmy and Jessica each give ≥ 8 for fun, clarity and trust, and ≥ 7 for "helped me decide".

---

## 4. Seven games, seven different things

This table is the contract. When two games start to look alike, the newer one changes.

| Game | The question it asks | What you do (the verb) | Evidence | The picture | The moment | You leave with | Budget |
|---|---|---|---|---|---|---|---|
| **O teu percurso** | Who, after everything? | All of them, one per act | Bills, votes, red lines, programmes | The circle map, always on screen | The masks come off on the map, one by one | A practice ballot and the reasons | 12–15 min, ≤ 75 taps |
| **Cartas** | Quick: who votes like me? | Swipe | Votes | A dark card table, a hand | The bars move after every card | A hand of 5 | 1 min, ≤ 25 taps |
| **Funil** | Who survives my red lines? | Cut | Votes | A funnel the dots fall through | A party you liked falls at a red line | One party and who fell where | 4 min, ≤ 40 taps |
| **Às cegas** | What do I prefer when I can't see who? | Prefer one of two | Bills by author | A cup bracket | «Achavas PSD. Era CH.» | A champion | 5 min, ≤ 30 taps |
| **Caso aberto** | Do I know who writes what I want? | Accuse | Bills by author + your own guess | A detective's board: suspects, evidence, string | «Querias 5. Achavas que eram do PS. Três eram do CH.» | A closed case file | 4 min, ≤ 35 taps |
| **Diz e faz** | Who says what I want, and who then does it? | Applaud one of two voices | Programme quotes, then bills | A stage: masked speakers, then desks | The masks fall; the gap between «diz» and «faz» | Two bars per party and a «tu» mark | 4 min, ≤ 30 taps |
| **A dois** | Where do the two of us split, and who is between us? | Answer at the same time, then agree | Votes | The phone flat on the table, one half each | Both answers flip at once | «O vosso acordo» | 5 min, ≤ 20 taps each |

The Percurso is the album; the games are the singles. Each act of the Percurso borrows the *verb* of one game (want,
vote, cut, choose a voice), so the journey never repeats one mechanic, and each game is the long version of one act.

---

## 5. Decisions already taken (Dmytro, 15-11-2026)

Do not reopen these. Each is built as written.

| # | Decision | Where |
|---|---|---|
| D1 | **Caso aberto is turned around, not replaced.** The name, the look and the share card stay. | 11 |
| D2 | **The Percurso's headline says both truths** when the red lines change the answer: the lines first, then who was closest without them. | 9.4 |
| D3 | **AD is done properly:** one rule for the coalition in every game, by the two-level model of section 6. This replaces the earlier idea of "each game keeps the parties its data has". | 6 |
| D4 | **No "governa / oposição" tag** on a party. Seats and the sentence «é o normal para quem não governa» instead. | 9.6 |
| D5 | **The bet stays in Caso aberto**, renamed «Tenho a certeza». | 11 |
| D6 | **A paid run for missing short texts** only after the measured cost is shown (gate G0). | 7.1 |
| D7 | **The "small matters" rule** is built, with its patterns shown first (gate G0). | 7.5 |
| D8 | **Which design option to build** is picked after the prototypes (gate G1). No default. | 8 |

---

## 6. AD: the coalition, done properly

Every result in these games ends in a name. If that name is not something a person can put a cross on, or if the same
list shows up as two competitors, the answer to "which party is better for me?" is wrong before any scoring starts.
This section is the rule for that, in every game.

### 6.1 The facts (measured 15-11-2026)

- PSD and CDS-PP stood together in 2025 as **AD**: one list on the ballot, **one programme** (`tools/frozen/programas/AD.json`,
  1,217 proposals; 1,108 quotes in `web/public/programas/ideias-frases.json`).
- In Parliament they are **two groups**: PSD 89 seats, CDS-PP 2 (Lisboa and Porto). Together they form the Government.
- **They vote the same in 473 of 523 pool laws (90%).** They vote opposite in 8, and one abstains while the other does
  not in 42. No other pair is as close (next: PAN and JPP 83%, L and BE 79%).
- **Bills in the pool:** PSD 12, CDS-PP 4, both together 2. **The Government: 71** (70 approved). Of those 71, 22 have
  titles that start «Autoriza o Governo…» and 4 are the State Budget or the Grandes Opções.
- On the Government's 69 bills with a recorded position, PSD voted for 69 and CDS-PP for 67. The file says CDS-PP voted
  **against** «Aprova a Lei das Grandes Opções para 2026-2029» (9 Oct 2026) and abstained on a VAT bill the same day.
  A governing party voting against its own Government's plan is unusual: **check both rows against the Parliament's
  page before trusting them** (task F12).

### 6.2 What the games do today: six treatments of one fact

| Where | Today |
|---|---|
| Cartas, Funil, A dois, the Percurso's map | PSD and CDS-PP are two parties with two places. |
| Percurso «O que queres» and dossier | Government bills count for nobody («são do Governo, não dos partidos que o apoiam»). PSD is judged on at most 12 bills, CDS-PP on at most 4. |
| Caso aberto | Government bills are left out. PSD and CDS-PP can both be suspects for one card («Achaste que era CDS-PP e era PSD. Votam igual em 90% das leis»): a coin toss, not a clue. |
| Às cegas | The Government is an author of its own, and at the end "stands for the party with most deputies among those that voted for it" (PSD, 69 times out of 69). |
| Diz e faz | AD is one party; PSD's, CDS-PP's and the Government's bills all count for it (Dmytro, 14-11-2026). `COALITION` and `gameParty()` in `ideias/ideias-scoring.ts`. |
| The Percurso's practice ballot | Ten rows, one per group (`PARTIES.map` at `vota-tu-percurso.ts:561`): **PSD and CDS-PP as two separate rows.** No ballot in 2025 looked like that. |

### 6.3 What that costs (simulated on balanced 10-card decks, 2,000 games each)

| Player | Counted by group (today) | Counted by candidacy (this plan) |
|---|---|---|
| Answers at random | PSD or CDS-PP is first in **23%** of games: two tickets in a lottery where one ticket is worth 10%. Both are in the top three in **28%** of games, so "three finalists" is often two names for one list. | AD first in 18%; the others 7–14%. |
| Answers exactly as PSD voted | Told «PSD» in 80% of games and **«CDS-PP» in 20%** (a tie, broken by luck). | AD first in 99%. |
| Answers exactly as CDS-PP voted | «CDS-PP» 77%, «PSD» 21%. | AD first in 95%. |
| Answers exactly as PS voted | PS 100%. | PS 99%. (The change costs the others nothing.) |

### 6.4 The principle: two levels, never mixed

1. **Evidence is by group.** A vote was cast by PSD or by CDS-PP, and that is what a card shows. Nobody invents an "AD
   vote". When the two voted differently, the player sees exactly that.
2. **Places are by candidacy.** Anything that hands out a place (a top 5, three finalists, a hand, four suspects, a
   champion, a winner, a ballot row, a share card) hands it to a candidacy. AD takes one place, with both its groups inside.

Written once, used everywhere. No game keeps a rule of its own.

### 6.5 One data file, one module

**Data.** A new small file, `web/public/data/candidaturas.json`, built by the pipeline from one frozen, hand-kept
source file per election (the same status as the programmes: "by hand, once per election, not in the daily run"):

```json
{
  "election": "<date of the 2025 election, as the official results map gives it>",
  "src": { "name": "<official results map>", "url": "…", "sha256": "…", "fetchedAt": "…" },
  "candidaturas": [
    { "code": "AD",  "ballotName": "<as printed on the 2025 ballot>", "groups": ["PSD", "CDS-PP"], "government": true,  "programme": "AD" },
    { "code": "PS",  "ballotName": "…", "groups": ["PS"],  "government": false, "programme": "PS" },
    { "code": "PCP", "ballotName": "<the CDU list>", "groups": ["PCP"], "government": false, "programme": "PCP" },
    { "code": "JPP", "ballotName": "…", "groups": ["JPP"], "government": false, "programme": null }
  ]
}
```

- Source of `groups` and `ballotName`: the official results map of the 2025 election (CNE / Diário da República).
  Record it like every other source (`docs/fontes.md`, a receipt with URL and hash). **Do not type the names from
  memory**, and check whether the coalition's list had another name in the Açores or Madeira circles; if it did, store
  `ballotNameBy: { "<circle>": "…" }` and use it when the reader picked that circle.
- `government`: which candidacy forms the Government. One fact per legislature, with its source (the Government's
  official page). It replaces the hard-coded `COALITION` constant.
- `programme`: the code in `ideias-frases.json`, or `null` (JPP has no national programme).
- `tools/programas/sources.json` already carries `"parties": ["PSD","CDS-PP"]` for AD: the new source file must agree
  with it, and a test says so.
- A test fails when a group in `votes.json` `parties` belongs to no candidacy, or to two.

**Code.** A new pure module, `web/src/app/features/vota-tu/candidaturas.ts`, with `tools/test/vota-tu-candidaturas.test.mjs`:

```ts
export interface Candidatura { code: string; ballotName: string; groups: string[]; government: boolean; programme: string | null }
/** The candidacy a group belongs to. */
export function candOf(cands: Candidatura[], group: string): string
/** Its groups, in the file's order. */
export function groupsOf(cands: Candidatura[], code: string): string[]
/** Bill card: the one candidacy an author list counts for, or null (signed across candidacies, or by nobody we know).
 *  «Governo» counts for the candidacy with government = true. Replaces gameParty() in ideias-scoring.ts. */
export function candOfAuthors(cands: Candidatura[], authors: readonly string[]): string | null
/** Vote cards: the points of a candidacy = the points of its groups added up (s and m both summed). */
export function pooledByCand(cands: Candidatura[], byGroup: Record<string, Score>): Record<string, Score>
/** Red lines: lines crossed by a candidacy = the mean over its groups (AD: 2 and 1 → 1.5). */
export function crossesOfCand(cands: Candidatura[], crossesOfGroup: (g: string) => number, code: string): number
/** True when the candidacy's groups took different positions on this law. */
export function splitOn(cands: Candidatura[], code: string, law: Law): boolean
/** The first n candidacies of a ranking: one place each. */
export function topCands<T extends { code: string }>(ranked: T[], n: number): T[]
```

No game file may name a party in code. A test greps `features/vota-tu/**/*.ts` for the literals `'PSD'`, `'CDS-PP'`
and `'AD'` and fails on any outside test fixtures (`OTHER_NAMES` in `ideias.component.ts` becomes "every group that
is not itself a candidacy code", computed from the file).

### 6.6 The rules, one by one

Each rule has the sentence that goes in the game's rule box (`ruleBox`), so the player can read exactly what is done.

**R1. A vote is shown by group.** The chips after a card («Votaram como tu») stay ten, as today. Nothing is merged on
the card.

**R2. A candidacy's score is its groups' points added up.** Not the better of the two (that would give AD two tries),
not PSD's alone (that would erase CDS-PP), not weighted by seats (that would be a score of ours). The AD line always
shows both counts.
> «O PSD e o CDS-PP concorreram juntos (AD) e contam como uma só candidatura: somamos os votos dos dois grupos. Vês
> sempre os dois.»
>
> Shown as: **AD** · PSD 11 de 14 · CDS-PP 10 de 14

**R3. One place per candidacy.** Every "first N" is counted in candidacies: the Funil's 5, the Cartas hand of 5, the
Percurso's 3 finalists, Diz e faz's finalists, Caso aberto's 4 suspects, the semi-finalists of Às cegas. The place AD
frees goes to the next candidacy.
> «Cada candidatura ocupa um lugar.»

**R4. Red lines.** A group crosses a line as today (`scoring.crossedOn`). A candidacy's count is the mean of its
groups' counts; the page shows each group's. With three lines and 90% agreement the two rarely differ; when they do,
the player sees it, and it is an insight.
> Shown as: **AD** · PSD cruzou 2 · CDS-PP cruzou 1

**R5. The Government's bills count for the candidacy that forms the Government**, in every game that deals bill cards
(Percurso act 2 and dossier, Diz e faz, Caso aberto, Às cegas). This extends Dmytro's decision of 14-11-2026 for Diz
e faz to all of them, and **changes** today's rule in the Percurso and in Caso aberto, where the Government is left
out. The reason: a person who votes AD votes for that Government; judging AD on 18 bills and hiding 71 shows a party
that does not exist. Guards, all tested:
  - A Government bill whose title names the Government («Autoriza o Governo…», 22 today) is never dealt as a masked
    card: it would give the answer (the rule `plain-title.ts` already has).
  - The State Budget and the Grandes Opções (4 today) are never dealt as bill cards: nobody can answer «querias isto?»
    about a whole budget.
  - A masked bill card never shows «Proposta de Lei» or its number (a *Proposta* is always the Government's): only
    «Iniciativa legislativa» and the date, as Diz e faz does.
  - When AD has both kinds in the theme, its cards alternate: a group's own bill first, then a Government bill.
  - "At most one that became law per candidacy" (Diz e faz's rule) applies in every bill game: who governs has a
    majority, and 70 of the 71 passed.
  - After the reveal, the card says whose it was: «AD · proposta do Governo», «AD · projeto do PSD», «AD · projeto do CDS-PP».
> «As propostas do Governo contam para a AD (PSD e CDS-PP), que o forma. Ficam de fora o Orçamento do Estado e as
> que dizem «Governo» no título.»

**R6. Programmes are by candidacy.** AD has one. JPP has none; wherever a programme is shown the page says
«O JPP não publicou um programa nacional em 2025.» and JPP does not lose for it. PCP's label after the reveal carries
«concorreu como CDU» in small.

**R7. Names and look.**
  - Before the reveal nothing shows the link: two masked dots are two masked dots. A line between them would give them away.
  - On the map (Percurso, Funil) there are still **ten dots**: the two groups really sit apart when they vote apart.
    After the reveal, PSD's and CDS-PP's dots are joined by a thin line with one label, «AD».
  - In a ranking, a hand, a list of finalists or a share card: **one row** «AD» with «PSD e CDS-PP» in small the first
    time on each screen; the row opens to the two groups' counts.
  - Colour: AD takes the colour of the group with most seats (`'AD': '#E57001'` is already in `core/site/party-colors.ts`).
  - In a mask reveal, the two masks come off in the same step.
  - A masked single figure for AD (Diz e faz's stage, Caso aberto's board) is one Ponto like every other; nothing in
    its shape says "two".

**R8. The practice ballot shows candidacies**, with the names printed in 2025, not groups. Rows: the candidacies with
seats, in the order of the official map. One line under it:
> «Listas de 2025 que elegeram deputados. O boletim verdadeiro tinha mais, e nas próximas eleições as listas podem ser outras.»

The stored `ballot` value in the downloadable record becomes the candidacy code.

**R9. «Os teus candidatos».** For AD, the deputies of PSD and CDS-PP in the reader's district together, each with its
group next to the name (`candidatesOf` is called per group and the lists are joined; the district row of seats,
`seatRow`, stays by group: those are real seats).

**R10. What stays by group, on purpose.** «O teu lugar» (`seatOf`, the seat in the hemicycle): groups sit apart in the
chamber. «Quem vota mais como X» in the dossier (`companyOf`): for AD it compares each group with the others, and
never lists PSD as CDS-PP's company or the reverse. «O meu registo» stores answers about laws only; nothing to migrate.

**R11. The deck is balanced by candidacy** (7.3): AD counts once in the balance, with half weight on each group, so
the pair does not pull the deck twice. The fairness tests are written on candidacies.

**R12. The result sentence.** Template when AD is the answer:
> «Com as tuas linhas vermelhas: **AD** (PSD e CDS-PP). Em 14 leis, o PSD votou como tu em 11 e o CDS-PP em 10.»

and, when the two groups differed on the player's own cards, one more line that opens to the list:
> «Onde se separaram: 2 leis.»

### 6.7 What changes in each game

| Game | Change | Rule |
|---|---|---|
| **Cartas** | Scoring per card unchanged. The hand of 5 is five candidacies; the AD card shows two small counts. One line in the rule box. | R2, R3, R7 |
| **Funil** | Scoring and funnel unchanged. The "5 that go in" are five candidacies; on the funnel PSD's and CDS-PP's dots fall together. Red lines by R4. The final names a candidacy. | R2, R3, R4 |
| **Às cegas** | The bracket is **not** touched (PSD, CDS-PP and the Government stay three entrants with their own bills: it is the oldest game and its draw works). Only the ending changes: a Government bill stands for the candidacy that forms the Government (today: "the biggest party that voted for it"), and PSD, CDS-PP or the Government as champion all read «AD». One sentence in the rule box replaces the current one. | R5, R7 |
| **Caso aberto** | Suspects are candidacies: AD is one suspect, never two. Government bills are evidence for AD. | R3, R5 |
| **Diz e faz** | Already by candidacy. `COALITION` and `gameParty` move to `candidaturas.ts`; the Faz bar for AD opens to «do Governo n · do PSD n · do CDS-PP n». | R5, R6 |
| **A dois** | The parties named in «O vosso acordo» are candidacies. | R2 |
| **O teu percurso** | Act 2 and the dossier count Government bills for AD; finalists, result, ballot and candidates by candidacy; the map keeps ten dots. | all |
| **Hub** | «Em 3 de 3» (the parties that appear in the result of three games) compares candidacies. | R3 |

Because the first three are the old, good games, their part is the smallest that makes them tell the truth: no
scoring rule changes, only who takes a place and what the name says. Each needs a before/after screenshot at 390 px
and a test.

### 6.8 Tests (`tools/test/vota-tu-candidaturas.test.mjs`, and additions to the fairness test)

1. Every group of `votes.json` belongs to exactly one candidacy; `sources.json` agrees.
2. `pooledByCand`: AD's share always lies between PSD's and CDS-PP's; a one-group candidacy equals its group.
3. `topCands`: with PSD 1st and CDS-PP 2nd by group, the first three candidacies are AD and the next two.
4. `candOfAuthors`: `['Governo']` → AD · `['PSD','CDS-PP']` → AD · `['PSD','PS']` → null · `['Cidadãos']` → null.
5. No Government bill with «Governo» in the title, and no Budget / Grandes Opções, is ever in a masked bill deck
   (run over every theme).
6. On the real pool, 1,000 seeded balanced deals: a player who answers as PSD voted gets AD first in ≥ 95%; as
   CDS-PP voted, ≥ 90%; a random player gets no candidacy first in more than 20%.
7. The practice ballot has no row «PSD» and no row «CDS-PP».
8. The grep test of 6.5 (no party literal in game code).

### 6.9 What not to do

- Do not merge the two groups' votes into one position, anywhere.
- Do not drop CDS-PP's dot, chip or count to "simplify". Two deputies are still a group that votes.
- Do not show the AD link, in shape, colour or position, before the masks come off.
- Do not label a card «AD» before its reveal, and do not show «Proposta de Lei» on a masked card.
- Do not change «O teu lugar».
- Do not write `if (p === 'PSD')`. The next election may have other coalitions, or none; then the file changes and the
  code does not.

**Done when:** the eight tests pass · a full Percurso run that ends near PSD shows «AD» in the finalists, the result,
the ballot and the share picture, with both groups' counts · Cartas, Funil and Às cegas each show AD once in their
endings · the rule box of every game carries its sentence · `docs/funcionalidades.md` and `docs/design.md` §13.1
describe the two levels.

---

## 7. Phase 0: the foundation

Branch `jogos-base` from `master`. Nothing here changes how a game looks (except the names of 6.7). It makes every
game honest and readable. Twelve tasks, in this order. Ends at gate G0.

### 7.1 F1 · Repair the card text

1. Fix `web/public/data/resumos.json`: the missing `},` after the `"pdf-1"` block near line 30032. (On 16-11-2026 the
   working tree on this branch already carried an uncommitted edit of this file, made outside this plan, that adds
   the `},` and makes it parse; it also removes two `manual-*` prompt entries and some `model` fields. Check whether
   that edit is the intended fix before building on it, and count its `cardText`.) Confirm with
   `node -e "JSON.parse(require('fs').readFileSync('web/public/data/resumos.json','utf8'))"`.
2. **Find the cause, not only the symptom.** Two things went wrong: the merge of `release` into `master` (`e48f164e`)
   left a broken file, and `origin/release` has no `cardText` at all while commit `1742ca21` has 525. Read how the
   daily job writes this file (`docs/` data map; memory of the pipeline: "release data conflicts → take files whole";
   a local `tools/run.mjs` run drops `history.json`). The likely cause is the daily refresh replacing the file with a
   version built without the card-text step. The fix must survive the next daily run: write down, in the docs, which
   step owns `cardText` and how a refresh keeps it.
3. New test `tools/test/json-valid.test.mjs`: every `*.json` under `web/public/data/` and `web/public/programas/`
   parses. Fails on the first that does not, naming it.
4. Extend `tools/test/vota-tu-card-text.test.mjs`: at least 500 items carry `cardText`. The field cannot vanish
   unnoticed again.

### 7.2 F2 · `isPlayable(law)` and the honest fold

- In `vota-tu-data.ts`, next to `isPoolLaw`: `isPlayable(law, resumo)` = a pool law with a `cardText`, or failing that
  a `plainTitle` that passes `plain-title.ts`. Every game's deck filters by it. A law with neither is never dealt.
  Add the sentence to `POOL_SCOPE`: «Só entram leis com um texto curto que se perceba sem ir ler a lei.»
- The card never shows «Ainda sem resumo.»: with no full description, the fold is not drawn.
- **Measure and report at G0:** how many of the 526 pass, per theme and per author. If fewer than about 450 pass, or
  any theme falls under 12, list what a run of the missing texts would cost (Sonnet, the 1.36 card-text job) and stop
  for Dmytro (D6). Do not run it unasked.

### 7.3 F3 · The balanced deck and the fairness tests

**The rule.** New pure function in `scoring.ts`:

```ts
/** Order-preserving pick of the next card: among `cands`, the law that leaves the for/against balance of the
 *  candidacies as even as possible, given what was already dealt. Ties: the caller's own order (date). */
export function mostBalancing(cands: Law[], dealt: Law[], cands9: Candidatura[]): Law | null
```

- Balance of a candidacy = (laws dealt where it voted for) − (laws dealt where it voted against), a group of a
  two-group candidacy counting half. The score of a candidate card = the sum of squared balances after adding it. Pick the lowest.
- Eligible first: laws with at least 2 groups for and 2 against (412 of 526 today). Others only when a tier has none.
- **How it enters the existing pickers** (`balanced()`, `dealCards()`, `nextCard()` in `vota-tu-shared.ts`): they keep
  their tiers (the player's themes first, approved and rejected alternating, a new author when possible). Today each
  tier takes the *newest* law that fits (`list.find`). Change one thing: take, among the laws that fit the first
  non-empty tier, the one `mostBalancing` returns. In `nextCard` it becomes a sort key after "your themes" and
  before "divides the closest".
- Bill games cannot be balanced by the deck (a «queria» always helps the author). There the rule is the **forced
  choice**: a duel between two candidacies' bills, or «nenhuma», each candidacy in the same number of duels, as Diz e
  faz's Palavras round does (`pairings()` in `ideias-scoring.ts`).

**The sentence** (added to `POOL_RULE`, so every game's rule box carries it):
> «As leis são escolhidas para que cada candidatura tenha votado a favor em cerca de metade e contra na outra metade:
> dizer sim a tudo, ou não a tudo, não aproxima ninguém.»

**The tests** (`tools/test/vota-tu-fair.test.mjs`, on the real `votes.json`, 1,000 seeded deals each, for a deck with
no theme, and for each theme with at least 30 playable laws):

| Player | Must hold |
|---|---|
| «concordo» to all | every candidacy between 35% and 65%; first to last at most 30 points |
| «discordo» to all | the same |
| at random | no candidacy first in more than 20% of deals |
| answers as candidacy X voted | X first or tied first in ≥ 95% of deals, for every X (≥ 90% for a two-group candidacy answered as its smaller group) |

The last row matters as much as the first three: balance must not blur a real match.

A first simulation of the greedy rule on today's pool (10 cards, 1,000 deals) already meets the first three: the
all-yes player scores 35–65% with every party (today 26–87%), the random player's winner is spread over all of them,
and the deals draw on about 260 different laws, so decks stay fresh. It was run **without** the theme tiers. Inside
one theme there may not be enough divided laws: **measure per theme and report at G0**. Where a theme cannot pass,
the deck tops up from the nearest theme and the card says «Outro tema».

**When the player gives one answer to everything**, every game shows the sentence Cartas already has, and no winner:
> «Deste a mesma resposta a todas as cartas: o resultado diz pouco sobre ti.»

### 7.4 F4 · Small samples

One helper in `scoring.ts`, used by every result line in every game:

```ts
/** What to print for s points out of m (m = 2 per counted card): under 3 counted cards, the count only. */
export function shown(sc: Score): { text: string; pct: number | null; few: boolean }
// m < 6  → { text: '1 de 1', pct: null, few: true }     printed as «1 de 1 · poucas respostas»
// m >= 6 → { text: '11 de 14', pct: 79, few: false }    printed as «11 de 14 (79%)»
/** Ranking key that does not let «1 de 1» beat «5 de 6»: (s + 1) / (m + 2), as ideias-scoring.rankOf does. */
export const rankKey = (sc: Score): number => (sc.s + 1) / (sc.m + 2);
```

Replace every direct `pct` print in the game modules with `shown()`. Test both.

### 7.5 F5 · Relevance

- **Sub-themes.** Where a game takes picked themes, it deals from the picked **sub-themes** when the player narrowed
  one (`inPick`), and never tops up from another sub-theme without «Outro tema» on the card.
- **"Small matters" (D7).** On titles only, a law is *small* when it raises one named place to vila or cidade, creates
  or renames one parish, or changes the statute of one professional order. Small laws are kept out of the first 6
  cards of any deck. **Measure first:** write the patterns, list every pool law they match, bring the list to G0.
  Then publish the rule in `POOL_RULE`.
- **No law twice in one sitting.** One list of dealt law ids for the session: `sessionStorage`, key
  `relator.votaTu.seen`, written by `nextCard`/`dealCards`/the bill pickers, read by every game; a game deals unseen
  laws first. Cleared by «O meu registo» › Apagar tudo. Caso aberto's own `remember()` list (`quem.ts`) stays and reads this one too.

### 7.6 F6 · One end-screen skeleton

`endScreen({ sentence, picture, why, buttons, more })` in `vota-tu-shared.ts`. Top to bottom: the sentence (3, point 1)
· the picture · «Porquê» (open, at most 3 lines) · the three end buttons · everything else folded under one «Mais».
Funil, Cartas and Às cegas adopt it without changing what they compute; their current blocks go into `more` in their
current order. Screenshot each before and after.

### 7.7 F7 · AD, the foundation part

Section 6.5 (file, module, tests) and the three old games' rows of 6.7. The Percurso's, Diz e faz's, Caso aberto's
and A dois's rows are built in their own phases, on this module.

### 7.8 F8 to F12 · Bugs to confirm and fix (each with a test where it is a rule)

| Task | Where | What to check, and what "fixed" means |
|---|---|---|
| F8 | Percurso finalists | PAN left with no line crossed while a party further away stayed. Read `buildLines` (`vota-tu-percurso.ts:190`) and `scoring.finalistsOf` (`scoring.ts:183`): the lines are drawn to split the 6 closest, so a 7th is out before the lines exist. Fixed = finalists are chosen among **all** candidacies (9.4), and the sentence on screen matches the rule. |
| F9 | Percurso «Onde X votou contra ti» | It listed a law the dossier says X wrote. Probably a substitute text or a second vote under the same initiative. Find the law in `votes.json`. Fixed = the list never contains a law X signed, or the row says why («votou contra o texto de substituição»). |
| F10 | Percurso numbers | The same party at 63 / 65 / 58 / 69%. Fixed = three named numbers, each computed in one place and printed with its name everywhere: «quer o que tu queres», «vota como tu», «no mapa» (the two together). |
| F11 | Small ones | Caso aberto: suspects tappable at once; «Foi chumbada a 21 out.» · Diz e faz: opens fresh after a finished game; no ★; PDF hyphens (below) · Funil: counters move during the card round; a line on the tie-break card; no button under the tab bar · A dois: typed names on the turn bar · one «Verificado a» date for all games (read from `votes.json` `generatedAt`). |
| F12 | Data | The two CDS-PP positions on Government bills of 9 Oct 2026 (6.1): compare with the Parliament's page. If the file is wrong, the fix is in the pipeline step that reads positions, with a test. |

PDF hyphens: a quote is word for word, so joining «congela-mentos» is text repair and belongs in
`tools/programas/segment.mjs`, checked by `textcheck.mjs`. If it cannot be done safely, such quotes are left out of
the game by a rule in `tools/programas/game-cards.mjs` (its `rules` list already says "sem palavras partidas pela
extração do PDF": find why some passed).

### 7.9 Gate G0: what to bring to Dmytro

1. `npm test` and the web build green, the fairness and candidacy tests among them.
2. Numbers: playable laws (total, per theme, per author) · fairness per theme · the "small matters" list · the cost of
   a card-text run if one is needed.
3. Screenshots at 390 px: one card per game with its short text; the three old games' end screens before and after;
   AD in each of their endings.
4. One playtester run of Cartas answering «concordo» to everything: it no longer ends on JPP.
5. What caused the broken `resumos.json`, and what now stops it.

---

## 8. Phase 1: design first

Nothing is built into the app in this phase. It ends at gate G1, where Dmytro picks.

### 8.1 What to build

For each of the four focus games, **three playable prototypes on real data**, different in structure, not in colour.
Twelve in all. A prototype is a single static HTML page that plays one full round on real laws and quotes, on a phone
(390 px) and a PC (1280 px). It does not need the app's code; it needs to *feel* like the game.

| Game | A (recommended) | B | C |
|---|---|---|---|
| Percurso | **O mapa é o palco**: the map never leaves the top of the screen; cards arrive under it; each act changes what you do, not what you look at | **As salas**: each act is a room of the Parliament drawn with the explainer's sets (`SETS.*`); you walk from room to room; the map is the thing you carry | **O processo**: one long scroll like a case file that fills in as you answer; the map is its cover |
| Diz e faz | **O palco**: two masked speakers, you applaud one; then the same masks at their desks | **Promessa → prova**: one promise at a time, «queria / não queria»; if you wanted it, the same party's bills on that theme appear at once | **A gravação**: quotes "play" one by one as speech bubbles in a debate; you stop the one that speaks for you |
| Caso aberto | **O quadro**: four fixed suspects for the whole case, evidence pinned to a board, an accusation at the end | **Relâmpago**: only «qual destas três é do partido?», six fast rounds | **Interrogatório**: one masked party; you choose which laws to ask it about and deduce who it is from how it voted |
| A dois | **A mesa**: phone flat between the two, half the screen each, both answer at once | **Palpite**: each answers alone and also guesses the other's answer; points for knowing each other | **O acordo**: answer apart, then negotiate the laws you split on into one joint programme |

### 8.2 How

- Folder: `c:\repos\relator\.jogos-proto\` (add it to `.git/info/exclude`; it is never committed, and unlike a
  session's temp folder it survives a restart).
- `extract.mjs` there reads `votes.json`, `resumos.json`, `ideias-frases.json`, `ideias-atos.json`,
  `candidaturas.json` and writes one small `data.js` (about 60 laws with short texts, balanced by 7.3; 80 quotes).
  The pattern of 12-11-2026: one static server, an `index.html` that links to all twelve, each option links to its two siblings.
- Reuse the Pontos (`pontos.ts` → copy the SVG function) and the app's CSS tokens (`docs/design.md` §4): calm
  colours, colour only where it means a party.
- Each prototype must show its game's **moment** (section 4) and its **end screen** with the three fixed buttons.
- AD appears by the rules of section 6 in every prototype. A prototype that shows PSD and CDS-PP as two finalists is
  not ready to show.

### 8.3 Playtest, then the pick

- Each playtester plays **one game's three options per run** (four runs each, twelve runs in all), choosing every
  answer by hand, and ranks the three with reasons.
- Bring Dmytro: one page per game with the three options side by side (links), the testers' ranking, and your
  recommendation in one line. **Gate G1.** He may pick a mix ("A, with the ending of C").
- Sections 9 to 12 describe option A of each game in full. If Dmytro picks another, the rules, the scoring, the data
  and the tests of those sections still hold; only the staging changes. Rewrite the staging part of the section
  before building, and show him the rewrite.

---

## 9. O teu percurso (the flagship)

Branch `percurso-palco`, from `master` after phase 0 is merged. Files: `vota-tu-percurso.ts` (752 lines; the acts),
`scoring.ts`, `dossier.ts`, `candidatos.ts`, `candidaturas.ts`, `pontos.ts`, `seat-card.ts`, `vota-tu.component.css`.

### 9.1 The promise

On the cover, before anything else:

> **Quinze minutos. Não vês um único nome até ao fim.**
> Sais a saber com que partido estás, e porquê.
> Sem conta. Fica guardado neste telemóvel.

Buttons: «Começar», or «Continuar no ato 3» when a journey is saved (9.8).

### 9.2 Six acts, each with its own verb

Today: eight chapters (`Ch` = temas, queres, cartas, duelos, linhas, dossie, final, boletim), five of them "read a
card, tap a side". New: six acts. Target 12–15 minutes **measured**, at most 75 taps.

| Act | Name | You do | Borrowed from | Cards | Taps | Time |
|---|---|---|---|---|---|---|
| 0 | A capa | read the promise, start or continue | — | — | 1 | 15 s |
| 1 | O que te pesa | pick up to 3 themes, in order | — | — | ≤ 6 | 30 s |
| 2 | O que queres | **choose between two** bills of two candidacies, authors masked; or «nenhuma» | Às cegas | 9 duels | 9–12 | 2.5 min |
| 3 | Como votaram | swipe real laws; two «importa-me muito» | Cartas | 10 | 10–14 | 3 min |
| 4 | As tuas linhas | mark 3 of 6 laws; **watch masked dots fall as you mark** | Funil | 6 shown | 4–8 | 1.5 min |
| 5 | Os nomes | the masks come off on the map; then the dossier of the three that stayed | Diz e faz + dossier | 3 dossiers | 12–20 | 4 min |
| 6 | O teu boletim | the result, the reasons, your candidates, the practice ballot | — | — | 3–8 | 2 min |

What happens to today's chapters (nothing a player liked is lost; rule "never remove"):

| Today | Becomes |
|---|---|
| 1 Temas | Act 1, with sub-themes on the same screen and no layout jump. |
| 2 O que queres (10 yes/no) | Act 2, as duels. |
| 3 Cartas | Act 3, on the balanced deck. |
| 4 Duelos (law against law) | Its mechanic is act 2's. As a separate chapter both testers cut it. |
| 5 Linhas | Act 4, with the cut shown as it happens. |
| 6 Dossiê | Second half of act 5. Kept whole, and extended. |
| 7 A final | «Frente a frente», a short part of act 5 that appears only when two are close, and never overrides the score. |
| 8 Boletim | Act 6. |

### 9.3 Act by act

**Layout of acts 2 to 5 on a phone (option A, «O mapa é o palco»).** Top: the act line, one row («Ato 3 · Como
votaram · 4 de 10»). Under it: the circle map (`radar()` at `vota-tu-percurso.ts:147`), about 32% of the screen
height, pinned (`position: sticky`). Under it: the card. Under the card: the answer buttons, inside the thumb zone and
above the phone's tab bar. No full-screen cover between acts: the act line changes and the map's dots change costume
(9.5). On a PC: map on the left, card on the right.

**Act 1 · O que te pesa.**
- Up to 3 themes, tapped in order of weight (1.º, 2.º, 3.º shown on the chip). Sub-themes open under the theme without
  moving the rest of the list.
- Each theme chip shows how many playable laws it has; a theme with fewer than 12 cannot be picked alone
  («junta-lhe outro tema»).
- One button: «Seguir».

**Act 2 · O que queres (9 duels).**
- Each duel: two bills on the same sub-theme, written by two different candidacies, short text only, authors masked,
  «Iniciativa legislativa» and the date only (R5). Three buttons: the left bill, the right bill, «Nenhuma das duas».
- The draw: nine candidacies, nine duels, **each candidacy in exactly two duels against two different opponents**
  (`pairings()` from `ideias-scoring.ts`, moved to `scoring.ts`). First from the player's first theme, then the
  others. A candidacy with no bill in the player's themes plays with a bill from another theme, marked «Outro tema»;
  one with no usable bill at all sits out and, as today, "não perde por isso". At most one bill that became law per
  candidacy. AD's two: a group's own bill and a Government bill when both exist (R5).
- Scoring: the chosen bill gives 1 of 1 to its author; the other gets 0 of 1; «nenhuma» counts for neither. This is
  the half called **«quer o que tu queres»**.
- Feedback at once, on the map: the masked dot of the bill you chose hops closer and claps, the other steps back
  (`rx` / `rxNew` in `pontos.ts`). One line under the card: «Partido 4 aproxima-se.»
- Rule box sentence: «Nove duelos entre duas propostas de duas candidaturas diferentes, sobre o mesmo tema, sem nome.
  Cada candidatura entra em dois. A que escolhes dá um ponto a quem a escreveu.» plus R5's sentence.

**Act 3 · Como votaram (10 laws).**
- Vote cards from `nextCard()` with the balance key of 7.3. Concordo / Abstenho-me / Discordo, and «Não sei».
  «Importa-me muito» on at most 2 (counts double, as today's rule with 3).
- After each card, on the card's back: «6 de 10 grupos votaram como tu», the chips still masked (grey, numbered),
  and the dots move on the map.
- Scoring unchanged (`scoring.pts`): the half called **«vota como tu»**.

**Act 4 · As tuas linhas.**
- Intro, one line: «Só aqui saem partidos.»
- Six laws drawn to split the field: for each, how the nine candidacies voted must be as close to half and half as
  the player's themes allow (`buildLines`, changed to look at **all** candidacies, not the six closest: F8).
- For each law the player may mark «Tem de passar» or «Não pode passar». **Exactly three marks** are needed; the
  button «Fechar as linhas» is disabled until then (red lines cannot be skipped).
- Each mark shows, at once and still without names, what it does: a ✕ badge lands on every dot that crossed it, and
  the dot slides one ring out. Unmarking takes it back. The player sees the cut happen and can change a mark before closing.
- Under the laws, one live line: «Com estas linhas ficam 3 de 9.» (or «ficam 5: escolhe mais uma»).

**Act 5 · Os nomes.**
- *The reveal.* Button «Tirar a primeira máscara». The furthest dot loses its mask, floods with its colour, takes its
  name, and one line says why it is where it is: «BE · votou como tu em 4 de 10 · cruzou 2 linhas». One tap per
  candidacy, furthest first, the closest last; «Tirar todas» for the impatient. PSD and CDS-PP in one step, joined
  by the AD line (R7). Then the three finalists step to the centre.
- *Who stays:* the 3 candidacies that crossed the fewest lines (R4), among all nine; tie → the closest on the map.
- *The dossier,* for each of the three (today's `dossie()`, kept): seats · what it proposed in your themes and what
  became of it · who it votes with · the lines it crossed · up to 3 of its bills you have not seen, with
  «Queria / Não queria» (they count into «quer o que tu queres») · and the new **«O que prometeu»** (9.6).
- *Frente a frente,* only when the first two are within 5 points on the map: up to 4 laws that split exactly those
  two. They are ordinary vote cards; they count into «vota como tu» like any other. They decide nothing by themselves.

**Act 6 · O teu boletim.** 9.4 and 9.7.

### 9.4 One score, told the same way from the first card to the last

- **«No mapa»** = two halves of equal weight, as today: «quer o que tu queres» (act 2 and the dossier's bills) and
  «vota como tu» (act 3 and Frente a frente). One function computes each, one name each, printed with `shown()`. A
  candidacy with no bill answered has only the votes half, as today.
- **Who stays** = fewest lines crossed, among all nine.
- **The result** = among those three, the closest on the map.
- **Both truths (D2).** When the closest on the map overall is not among the three, the page says so first, in two lines:

  > **Com as tuas linhas vermelhas: L.** Não cruzou nenhuma. Em 14 leis, votou como tu em 9.
  > **Sem elas, o mais perto era o JPP**, que cruzou «…» e «…». ‹ver as linhas›

  When they agree: «**PS.** O mais perto de ti, e não cruzou nenhuma das tuas linhas.»
  When the first two are within 5 points after Frente a frente: «**Estás entre o L e o BE.**» with the one law that
  separates them. A tie is an honest result; the page never forces a winner the numbers do not give.
  When AD is the answer: the template of R12.
- «Certeza» stays, counted on the new acts (three instruments now: bills, votes, lines).
- **Tests** (`tools/test/vota-tu-scoring.test.mjs`, new cases): the result is always one of the three that stayed ·
  the "without lines" name is the map's first · a candidacy that crossed 0 lines is never out while one that crossed 1
  stays · Frente a frente cannot move a candidacy more than its cards' points · a journey answered as candidacy X
  voted ends in X for every X.

### 9.5 The map is the stage

- Ten dots, the player in the centre («tu», the grey Ponto), rings = distance. It is on screen from act 2 to act 6.
- **Costumes tell the story:** acts 2–3, grey dots with paper masks and a number · act 4, a ✕ badge per crossed line
  and the slide outwards · act 5, masks off, colour and name · act 6, the three finalists at the centre, the rest dimmed.
- Every answer moves the dots **while the player watches**: 400–600 ms, eased, by the motion rules of `docs/design.md`
  §9. With `prefers-reduced-motion`: positions change with no travel, and the line under the card carries the news.
- Real things move, nothing else: no dust, no parallax, no light patches (owner's rule for ambient motion).
- The reveal is the show (9.3). No audio.

### 9.6 The dossier and the result gain what the testers asked for

- **Seats** in the header of each finalist («1 deputado», from `parties.json`; AD: «91 deputados · PSD 89, CDS-PP 2»).
- **One sentence the first time a rejection count appears:** «Neste Parlamento, 66% das propostas foram chumbadas: é o
  normal para quem não governa.» The number is computed from the pool (349 of 526 today), never typed (D4).
- For AD the line about the Government's bills reads «É a candidatura que forma o Governo: n propostas do Governo
  nestes temas.» For the others it stays «Das propostas do Governo nestes temas, votou a favor de n em m.»
- **«O que prometeu».** Up to 3 quotes of the candidacy's 2025 programme in the player's themes, word for word, with
  «pág. N» and a link to the programme (`web/public/programas/ideias-frases.json`, fetched only here). Chosen by the
  rules Diz e faz publishes (whole sentences, 8–35 words). JPP: R6's sentence. This puts the third kind of evidence
  into the flagship without a new act, and it is shown after the names, so nothing is given away.
- **Result page order:** the sentence(s) of 9.4 · the map with names · «Porquê» (3 lines with counts) · «Porquê X e
  não Y» (kept) · **Os teus candidatos** (moved up; R9) · the practice ballot (R8) · the three end buttons · the rest
  folded under «Mais».

### 9.7 The practice ballot and the share picture

- The ballot: rows by R8; the paper, the fold and the box as today (the animation stays). The margin cheat-sheet
  («a cábula») shows each row's «no mapa» count.
- The share picture: the map with the player in the middle and the three finalists named, in the family of
  `seat-card.ts`. Never the answers, never the cross.

### 9.8 Save and resume

- `localStorage`, key `relator.votaTu.percurso`, `{ v: 1, at, P }` where `P` is today's state object (`fresh()` at
  `vota-tu-percurso.ts:80`), written after every answer.
- On load: a save with another `v`, or naming a law id that is no longer in the pool, is dropped silently. Older than
  30 days: dropped.
- The hub tile already reads `inProgress()`: it shows «Continuar no ato N». «Recomeçar» keeps its confirm.
- «O meu registo» › Apagar tudo clears it. Nothing leaves the browser.

### 9.9 Build order inside the Percurso

1. Pure rules and tests: duels for act 2, finalists among all, the two-truths result, Frente a frente, save and resume.
2. The pinned map and acts 2 and 3.
3. Act 4 with live crossings.
4. Act 5: the reveal, then the dossier additions.
5. Act 6: the result page, the ballot by candidacy, the share picture.
6. Measure real play time with the three playtesters answering by hand. Over 15 minutes: cut cards in act 3 first,
   then duels in act 2, until it fits.

**Done when:** section 3 holds · a journey survives a reload at every act · the contradictions of 2.4 cannot be
reproduced (the result page never names a party the same page ranks 6th without the two-truths lines) · no act
repeats the previous act's verb · measured ≤ 15 min and ≤ 75 taps.

---

## 10. Diz e faz

> **Built 16-11-2026 (phase 3, branch `jogos-base`), all of 10.1 and 10.2:** `vota-tu-diz.ts`, `ideias/ideias-scoring.ts`, `game-cards.mjs` (quote rules), route `/vota-tu/diz-e-faz`. Docs row 1.44. Open: the playtesters (§15), the final-gate screenshots (G3) and the owner's read of the strings; only 4 of the 14 themes pass the «at least 6 per candidacy» rule (the PCP is the limit), see 1.44.

Branch `diz-e-faz-palco`. Files: `features/vota-tu/ideias/` (`ideias.component.ts/.html/.css`, `ideias-scoring.ts`),
`tools/programas/game-cards.mjs`, `tools/test/ideias-*.test.mjs`, `game-cards.test.mjs`.

**The idea:** the only game with two kinds of evidence. Keep it, make it a show, cut it to a third of its length.

### 10.1 «O palco», screen by screen

**Capa.** «Oito candidaturas escreveram o que querem. No Parlamento propuseram outras coisas. Tu não sabes quem é
quem.» One choice: up to 3 themes. One button.

**Ato 1 · Dizem (8 duels).**
- The stage: two masked Pontos at two lecterns. The audience (the other six masks) sits in one row at the bottom of
  the stage, always visible, never below the fold.
- Each speaker has one speech bubble: a programme quote, word for word, **at most 22 words** (today 8–35), with
  «pág. N» under it. No AI text in this round, as today.
- Tap the bubble you would applaud, or «Nenhuma das duas». The speaker you picked takes a small bow; the audience
  reacts. The next pair walks on. No «Seguinte».
- The draw is today's (`pickDuels`), with each candidacy in 2 duels (today 4) against 2 different opponents.
- «Importa-me muito» on at most 2 (words, no star).
- Quote rules added to `game-cards.mjs`, each tested: whole sentences only · none that needs its paragraph (starts
  with «Estes», «Estas», «Esta medida», «Os mesmos», «Para isso», «Neste sentido»…; build the list from the quotes the
  testers flagged and from a read of 100 random ones) · no PDF hyphen (F11). Report how many of the 7,751 remain per
  candidacy and theme; a candidacy must keep at least 6 per theme or the theme is not offered.

**Ato 2 · Fazem (up to 6 duels).**
- The curtain turns. The four masks you applauded most (`keepTop`, by `rankKey`) now sit at desks with paper.
- Each duel: two bills from two of them on the same sub-theme, short text, «Iniciativa legislativa» and the date,
  outcome hidden. Pick one or «Nenhuma das duas».
- The stamp («Virou lei», «Rejeitada», «Em curso») lands on both pages on the same screen, after the choice.
- Each of the four in 3 duels, against the three others. This is a duel, not yes/no: it is what ends the 6-way ties.
- Rules kept from today (`RULE_ATOS`): at most one that became law per candidacy; «Outro tema» top-ups; R5 for AD.

**A aposta.** «Quem achas que é o mais perto?»: one tap on a row of the eight names.

**As máscaras caem.** One tap per mask, furthest first. For each candidacy two bars side by side, **Diz** and **Faz**,
with their counts by `shown()`. The sentence for the closest:
> «O que escreveu ficou perto de ti (3 de 4); o que propôs, menos (1 de 3).» · or · «Diz e faz: perto de ti nas duas.»

**The end picture:** the eight candidacies on one line from far to near, each with its two bars, and «tu» at the near
end. The gap between a party's two bars is the insight, and it is this game's own picture.

**After the reveal, for the closest:** «Isto disse → isto propôs»: one quote you applauded beside its bills on the
same sub-theme. The link is the sub-theme only, and the page says so («No mesmo tema»): it never claims a bill
fulfils a promise.

**End buttons:** the fixed three. At most 30 taps.

### 10.2 Technical

- Move the game into the Vota tu shell: the same top bar («Jogos / Recomeçar»), the same card, `endScreen()`, the
  session's seen list, the same «Verificado a». Simplest path: keep the Angular component and give it the shell's
  bar and CSS classes; do not rewrite it as an engine module unless that turns out smaller.
- Route `/vota-tu/diz-e-faz`, with a redirect from `/vota-tu/ideias` (shared links keep working). Update
  `URL_GAME`, the sitemap and the prerender list.
- `sessionStorage` save: bump its version (today 3), and a finished game opens fresh.
- Hub tile: remove «Demo»; it runs on real data since 14-11-2026.
- JPP is not in this game (no programme): one line in «Regras», by R6.

**Done when:** section 3 holds · ≤ 30 taps measured · no Faz round ends in a tie of more than two unless the player
answered «nenhuma» to everything · no quote breaks a rule of 10.1 in a read of 60 dealt quotes.

---

## 11. Caso aberto

Branch `caso-quadro`. Files: `vota-tu-quem.ts` (501 lines), `quem.ts`, `tools/test/vota-tu-quem.test.mjs`.

**The idea, turned around (D1):** today it scores how well you know the parties. The version that helps a voter
scores the distance between **who you think** writes what you want and **who does**. The surprise «Achavas PSD. Era
CH.» is the best moment of the whole set; this game is built around it and aimed at the player's own wishes.

### 11.1 «O quadro», screen by screen

**Capa.** «Nove propostas. Quatro suspeitos. Quem escreve o que tu queres?» One decision: the theme, with «Todos os
temas» as the big default. Under it, small: «Rápido» (11.2) and «A dois».

**The board.** A detective's board fills the screen: four suspects across the top as Pontos in their colours, with
their names. Names are known in this game; its secret is authorship. **The same four from the first card to the
last**, so the player learns their handwriting.
- The four: candidacies (R3) with at least 3 usable bills in the theme (`dealable()` in `quem.ts`), drawn by the day's
  seed. AD is one suspect; Government bills are its evidence (R5).

**Nine pieces of evidence.** Bills, short text, author hidden, up to three per suspect, shuffled. For each, one screen:
1. Tap a suspect: «Foi este». (Or drag the card onto them.)
2. On the same screen, one of two pins: green «Queria», grey «Não queria». The order of 1 and 2 is free.
3. The card flips: the real author raises its hands (the line-up animation that exists), a string runs from the card
   to them, and the card stays pinned on the board, small. By card 6 the board is a picture of who wrote what.
- No separate «Querias isto?» screen, no dead tap, and the suspects are tappable at once (F11).

**The clue** appears only when it removes at least one suspect: «Este votou contra: não pode ser o autor.»
**«Tenho a certeza»** (D5): twice per case, before tapping a suspect. Right: double. Wrong: minus 2.

**The accusation.** After the ninth card: «Quem escreveu mais do que tu querias?» The player accuses one suspect.

**Caso fechado.** The board answers, and the sentence is about the player:
> «Querias 5 propostas. Achavas que 3 eram do PS. Eram: 3 do CH, 1 do PS, 1 do L.»

Then the accusation («Acusaste o PS. Quem mais escreveu o que querias: CH.»), then the points and the rank as a
second line (the game inside the game), then the rust «Caso fechado» stamp. Counts only: with three cards per
suspect, percentages are never shown.

### 11.2 Modes

- **«Rápido»** (prototype B, if it tests well): six rounds of «qual destas três é do partido?». It reuses today's final
  round (`finalFor`).
- **«A dois»:** one hand-over per player (each solves the nine, the other looks away), then the board shows both sets
  of pins, and «Querem o mesmo?» first on the result. Today's version costs six taps per round.

### 11.3 Look

The board is this game's own picture: cork-brown and manila in the calm palette, string, pins, the stamp. Nothing of
it appears in any other game. Add its colours to `docs/design.md` first, then use them.

**Done when:** section 3 holds · a suspect is never one of two groups of the same candidacy · the end sentence is
right for a scripted game where the answers are known (a test) · ≤ 35 taps measured.

---

## 12. A dois

Branch `a-dois-mesa`. Files: `vota-tu-funil.ts` (the `duo` mode), `vota-tu-shared.ts`, `scoring.ts`.

**The idea:** the only game for two. Today it is a shared survey. Make it a game about the two people.

### 12.1 «A mesa», with «O acordo» as its ending

**Start.** Two names (they must show on the board: F11) and up to 3 themes picked together.

**The table.** The phone lies flat between the two. The screen is split into two halves; the far half is rotated 180°,
so each reads their own. The law's short text is on both halves. Each half has Concordo, Abstenho-me, Discordo and
«Não sei». A tap shows only «Respondido» on that half. When both have answered, **both halves flip at once**: the two
answers, the verdict that exists («Iguais», «Quase», «Separaram-se»), and as Pontos who voted like each.
- Two taps per card for two people (today: eight).
- Touch: each half takes only its own taps (separate hit areas; test with two fingers down at once).
- «Passa o telemóvel» stays as the other way to play, one small link: for a phone that will not lie flat, for a PC,
  and for accessibility. On a screen wider than 700 px the split is left and right, not rotated.

**Eight cards from where people split:** the balanced deck (7.3) over the picked themes, the most evenly divided laws
first, and no "small matters" at all in this game (7.5).

**O acordo.** The cards where the two separated come back, up to three. For each, the two settle on one answer
together, or tap «Sem acordo». Then the end screen:
> «O vosso acordo: em 6 de 8 leis têm uma posição comum. Quem mais votou como o vosso acordo: PS (5 de 6).
> Mais perto da Ana: IL. Mais perto do Rui: BE.»

Counts, not percentages. Candidacies, by section 6. If they agreed on everything: «Estão de acordo em tudo o que
viram: 8 de 8.» and one name.

**Share picture:** the two grey Pontos with their names, «6 de 8», and the three candidacies. Never the answers.

Privacy as today: names stay on screen; only the first player's answers can go to «O meu registo».

**Done when:** section 3 holds · two people finish in ≤ 5 minutes with ≤ 20 taps each · the flat mode works on a
390 px phone with both thumbs down at once.

---

## 13. The old three and the hub: careful touches only

Branch `jogos-retoques`. Rules, scoring, decks and screens stay. Every item is small; every item gets a before/after
screenshot at 390 px; if an item changes how a game *feels*, stop and ask.

**All three** (from phase 0): readable cards · the balanced pick · no repeats in a sitting · the end sentence on top ·
`shown()` · AD by 6.7.

| Game | Touch |
|---|---|
| **Funil** | The dots move during the card round (today nothing fills until card 9). · One line on the tie-break card: «3 candidaturas empatadas no último lugar do funil: esta lei separa-as.» · The button above the tab bar. |
| **Cartas** | One line for the Joker the first time it is available. · «A tua mão: as 5 que mais votaram como tu» as the first words of the result. |
| **Às cegas** | One line before the first match: «Só vês o texto. O autor fica tapado até ao fim.» · Pair bills of the same theme when both authors have one. · The cover strip peels with the same flip the Percurso reveal gets. |
| **Hub** | Each tile shows the game's question from section 4, not its mechanics («Às cegas · O que preferes quando não vês quem?»). Tiles keep their random order. |

---

## 14. Order of work

### 14.1 Phases

| # | Phase | Section | Depends on | Branch | Can run beside |
|---|---|---|---|---|---|
| 0 | Foundation | 7 | — | `jogos-base` | nothing |
| 1 | Prototypes and the pick | 8 | 0 | none (`.jogos-proto/`) | — |
| 2 | O teu percurso | 9 | 0, G1 | `percurso-palco` | 3, 4, 5 with care (below) |
| 3 | Diz e faz | 10 | 0, G1 | `diz-e-faz-palco` | 4, 5 |
| 4 | Caso aberto | 11 | 0, G1 | `caso-quadro` | 3, 5 |
| 5 | A dois | 12 | 0, G1 | `a-dois-mesa` | 3, 4 |
| 6 | The old three and the hub | 13 | 0 | `jogos-retoques` | after 2–5 |
| 7 | Final playtest of all seven, fixes, docs | 15, 16 | all | — | — |

Phases 3, 4 and 5 touch different files and can be built by different agents at once. Phase 2 shares `scoring.ts`,
`dossier.ts`, `vota-tu-shared.ts` and the CSS file with all of them: if agents run in parallel, a shared file is
edited by one agent at a time, and each says which functions it added. Plain branches; never a worktree.

### 14.2 Gates (stop, report, wait)

| Gate | After | Bring |
|---|---|---|
| **G0** | Phase 0 | 7.9 |
| **G1** | Phase 1 | Twelve prototypes, the testers' rankings, one recommendation per game (8.3) |
| **G2–G5** | Each of phases 2 to 5 | The game at 390 and 1280 px, the three playtest reports against section 3, what was fixed, what is left |
| **G6** | Phase 6 | Before/after screenshots of every touch |
| **G7** | Phase 7 | The score table of section 1, filled in again |

### 14.3 Every phase ends with

`npm test` green · `npm --prefix web run build` green · the fairness and candidacy tests green · screenshots at 390
and 1280 px **looked at**, not assumed · the docs of section 16 updated in the same work · a playtest by section 15 ·
a short report: what changed, which files, what is not done. No commit.

---

## 15. How to playtest

- The three playtesters run on **Sonnet, medium effort**. They play in a real browser, not a text harness: a small
  server keeps one phone-sized Chrome page per player and takes `goto`, `text`, `click`, `type`, `shot` over HTTP
  (`puppeteer-core` and the installed Chrome, about 70 lines: the page text top to bottom with every tappable thing
  numbered). Build it in `.jogos-proto/play/` so it survives the session. Start `ng serve` first.
- **One game per run.** The first round asked for five or six and the testers fell back to scripted taps. A scripted
  run tests the scoring, not the game. Ask for every answer to be chosen by reading the card, and say so in the prompt.
- Two runs per game per tester: one honest, one "try to break it" (all yes, all no, all skip, reload mid-game, Back).
- Each report: scores 1–10 for fun, clarity, trust and "helped me decide" · the moment they would show a friend, or
  "none" · where they would have quit · every number they could not trace · the top three fixes, ranked.
- Give screenshots a longer timeout on animated screens, or turn motion off for the shot.
- The bar is section 3, point 9. A game that misses it goes back with the top three fixes, **at most twice**. After
  that, bring what is left to Dmytro.
- Jimmy leans to lower taxes, Jessica to public services, Mika is undecided. A game is fair when all three trust it.

---

## 16. Docs to update, phase by phase

| Phase | Docs |
|---|---|
| 0 | `docs/funcionalidades.md` 1.30–1.41 (the pool rule, the balanced deck, `shown()`, the seen list, candidacies) · `docs/design.md` §13.1 (the end screen, AD's look) · `docs/fontes.md` (the source of `candidaturas.json`) · the data map and `tools/README` (who owns `cardText`, the new file, the new tests) · `docs/fluxos/*.html` where a flow changed |
| 2 | The Percurso's entry (six acts, one score, both truths, save) · §13.1 (the pinned map, the reveal) |
| 3 | 1.41 (Diz e faz: new rounds, route, shell) · `tools/programas/README.md` (quote rules) |
| 4 | Caso aberto's entry (turned around, the board) · `docs/design.md` (the board's colours, added first) |
| 5 | A dois's entry |
| 6 | The three old games' entries, each touch |
| all | This file: mark what is done at the top of each section, with the date |

---

## 17. Risks, and what to do

| Risk | What to do |
|---|---|
| Too few laws have a short text after F1 | Report at G0 with the cost of a Sonnet run (D6). Meanwhile games deal only playable laws, and a theme under 12 is not offered alone. |
| A theme cannot pass the fairness tests | Top up from the nearest theme with «Outro tema»; report which themes. Do not loosen the thresholds silently. |
| The balanced pick makes decks feel old (newest laws lose their place) | Date stays the tie-break; measure the median age of dealt laws before and after, and report it. |
| The official 2025 map names the coalition differently per circle | Store `ballotNameBy`; use it when the reader picked that circle (6.5). |
| The pinned map leaves too little room for the card on a small phone (360×640) | Shrink the map to 26% and hide ring labels under 700 px of height; test at 360×640 before G2. |
| The split screen of A dois misreads two thumbs | Keep «Passa o telemóvel» one tap away; if the flat mode fails on real phones, ship «Palpite» or «O acordo» as the main mode and keep the table as an option. |
| The Percurso stays over 15 minutes | Cut by the order in 9.9, step 6. Do not cut the reveal or the dossier. |
| A playtester loop never reaches 8 | Two rounds, then Dmytro (section 15). |
| A daily data run breaks `resumos.json` again | The JSON test of F1 runs in CI before publish; a failing file stops the publish and keeps the last good copy. |

---

## Appendix A. The measured numbers (15-11-2026, `master`)

- Pool: 526 laws, 349 rejected, 177 approved; 412 with at least 2 groups for and 2 against.
- Share of votes «a favor»: PSD 23% · CDS-PP 22% · IL 34% · PS 35% · PCP 44% · CH 50% · L 63% · BE 64% · PAN 77% · JPP 79%.
- All-«concordo» player today: JPP 87%, PAN 84%, … PSD 26%. All-«discordo»: PSD 73%, … JPP 13%.
- Greedy balanced deck, 10 cards, 1,000 deals: every party 35–65% for both; about 260 different laws used.
- Authors in the pool: CH 90 · Governo 71 · L 71 · PAN 66 · BE 57 · PCP 51 · IL 46 · PS 43 · PSD 12 · JPP 7 · CDS-PP 4 ·
  Cidadãos 3 · PSD + CDS-PP 2 · regional assemblies 3.
- PSD and CDS-PP: same position in 473 of 523 (90%); opposite in 8; one abstains in 42.
- Votes for the Government's bills: PSD 69/69 · CDS-PP 67/69 · IL 50/69 · JPP 40/68 · CH 34/68 · PS 28/68 · L 28/69 ·
  PAN 28/63 · BE 7/57 · PCP 5/69.
- Seats: PSD 89 · CH 60 · PS 58 · IL 9 · L 6 · PCP 3 · CDS-PP 2 · BE 1 · PAN 1 · JPP 1.
- Programme quotes in the game file: L 1,580 · PS 1,282 · PAN 1,167 · AD 1,108 · CH 823 · BE 760 · PCP 538 · IL 493 · JPP none.
- Coalition simulation: section 6.3.

All of these are measured again at G0: the data changes every day.

## Appendix B. Strings (pt-PT), in one place

| Where | Text |
|---|---|
| Rule box, every vote game | «As leis são escolhidas para que cada candidatura tenha votado a favor em cerca de metade e contra na outra metade: dizer sim a tudo, ou não a tudo, não aproxima ninguém.» |
| Rule box, every game | «O PSD e o CDS-PP concorreram juntos (AD) e contam como uma só candidatura: somamos os votos dos dois grupos. Vês sempre os dois.» · «Cada candidatura ocupa um lugar.» |
| Rule box, bill games | «As propostas do Governo contam para a AD (PSD e CDS-PP), que o forma. Ficam de fora o Orçamento do Estado e as que dizem «Governo» no título.» |
| Pool rule | «Só entram leis com um texto curto que se perceba sem ir ler a lei.» |
| One answer to everything | «Deste a mesma resposta a todas as cartas: o resultado diz pouco sobre ti.» |
| Few answers | «1 de 1 · poucas respostas» |
| No programme | «O JPP não publicou um programa nacional em 2025.» |
| Practice ballot | «Listas de 2025 que elegeram deputados. O boletim verdadeiro tinha mais, e nas próximas eleições as listas podem ser outras.» |
| Percurso cover | «Quinze minutos. Não vês um único nome até ao fim. Sais a saber com que partido estás, e porquê. Sem conta. Fica guardado neste telemóvel.» |
| Percurso act 4 | «Só aqui saem partidos.» · «Com estas linhas ficam 3 de 9.» |
| Percurso result | «Com as tuas linhas vermelhas: L. … Sem elas, o mais perto era o JPP, que cruzou «…».» · «Estás entre o L e o BE.» |
| Dossier | «Neste Parlamento, 66% das propostas foram chumbadas: é o normal para quem não governa.» (number computed) |
| Às cegas | «Só vês o texto. O autor fica tapado até ao fim.» |
| Caso aberto | «Nove propostas. Quatro suspeitos. Quem escreve o que tu queres?» · «Tenho a certeza» · «Querias 5 propostas. Achavas que 3 eram do PS. Eram: 3 do CH, 1 do PS, 1 do L.» |
| Diz e faz | «O que escreveu ficou perto de ti (3 de 4); o que propôs, menos (1 de 3).» · «No mesmo tema» |
| A dois | «O vosso acordo: em 6 de 8 leis têm uma posição comum.» · «Sem acordo» |

Every string is read by a Portuguese speaker before G7: these were written by the plan's author.

## Appendix C. Tests this plan adds

| File | Covers |
|---|---|
| `tools/test/json-valid.test.mjs` | Every data file parses (F1) |
| `tools/test/vota-tu-card-text.test.mjs` (extended) | ≥ 500 `cardText`; `isPlayable` (F1, F2) |
| `tools/test/vota-tu-fair.test.mjs` | The four players of 7.3, per theme, by candidacy |
| `tools/test/vota-tu-candidaturas.test.mjs` | The eight tests of 6.8 |
| `tools/test/vota-tu-scoring.test.mjs` (extended) | `shown`, `rankKey`, `mostBalancing`, finalists among all, both truths, Frente a frente |
| `tools/test/ideias-*.test.mjs`, `game-cards.test.mjs` (extended) | Quote rules, 2-duel pairings, Faz duels |
| `tools/test/vota-tu-quem.test.mjs` (extended) | Four fixed suspects by candidacy, the end sentence |
| `tools/test/vota-tu-percurso-save.test.mjs` | Save, resume, stale saves dropped |
