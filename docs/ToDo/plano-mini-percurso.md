# Mini-percurso: simple questions built from laws, votes and programmes

Written 2026-11-23. Nothing built in the app. Pilot scripts and results: `c:\repos\relator\.mini-percurso\`
(excluded from git in `.git/info/exclude`).

## Owner decisions (2026-11-23, after pilot 2) — these override anything below

- **No duels: at least 4 parties.** The weak-pair problem (L–BE, PCP–BE…) goes away. On Casa, all 126 sets of
  4 parties get 14–27 candidate questions, so every game has its 10.
- **No correction for activity.** A party that is weak on a theme loses there: the more active have more
  chances. Fix 1 below ("the busiest party wins") is therefore dropped.
- **Question = simple AI wording for non-native speakers. After the answer = the standard Relator law
  card**: its AI text (`cardText`, «Resumido/Explicado com IA»), «Explicação» (the six-section package, where
  there is one) or «Ver descrição completa», and «Ver título original e texto». Same as the games.
- **Grouping:** near-duplicate bills are one question (a group set by hand per card). Parliament's joint
  debates are NOT used: housing bills are debated in a few big sessions, which left 7 questions in all.

**How every question gets made:** [plano-mini-percurso-perguntas.md](plano-mini-percurso-perguntas.md) (plan + review).

**Pilot 3 built (Casa):** `.mini-percurso/mini-percurso-casa.html` (+ `casa-data.js` from `build-casa.mjs`,
played headless by `play.mjs`). 45 Casa laws, 27 groups, questions written in the pilot. Open it in a browser.

## What it is

A short Vota tu mode for people who cannot read a lot (new immigrants, older readers, low literacy).
Instead of real law cards, the reader answers **simple questions** («Esperas por uma operação há mais tempo
do que a lei permite. O que deve acontecer?»). Every answer is scored against what the parties really
proposed, voted and wrote, with the same points table as the games
(`percurso-pontos.ts`: proposed ±3, programme ±3, voted ±1, abstained 0).

It works **only on the 8 life cards** in `vida.ts` (Casa, Saúde, Trabalho e custo de vida, Impostos,
Reforma e idosos, Filhos e escola, Segurança e justiça, Imigração) and on the parties the reader picks
(2 for a duel, 3–5, or all). It lives inside `/vota-tu`, never as a new screen.

## What the pilots measured

**Pilot 1, Saúde, strict global filter** (`pilot.mjs`, `RESULTADO-saude.md`): 194 items and 913 programme
sentences gave 21 issues and 26 draft questions. Only 13 passed a filter that asked each question to split
*all* parties. Two of four panel members got the expected party. Lesson: a global filter is the wrong
test. Saúde has about 6 issues where everyone takes sides, but a game never plays all 10 parties at once.

**Pilot 2, duel yield on the 8 cards** (`duels2.mjs`). Bills debated together in Parliament (`percurso.json`
field `j`) count as **one** question, so eight fibromyalgia resolutions do not become eight questions.
For each pair of parties: debates where they really disagree (one proposed or voted for, the other voted
against), plus debates where one voted for and the other abstained.

| Card | Bills | Debates | Typical duel: real disagreements | Duels with fewer than 5 (of 36) | Weakest pairs |
|---|---|---|---|---|---|
| Casa | 79 | 16 | 9 (+4 abstentions) | 8 | L–PCP 0, L–BE 0, PCP–BE 0 |
| Saúde | 130 | 34 | 9 (+13) | 11 | L–BE 0, PAN–JPP 0, PS–IL 1 |
| Trabalho e custo de vida | 99 | 40 | 10 (+10) | 7 | PAN–JPP 0, L–BE 1, L–PAN 1 |
| Impostos | 97 | 35 | 13 (+12) | 4 | PAN–JPP 0, L–BE 1 |
| Reforma e idosos | 57 | 16 | 5 (+3) | 18 | L–PAN 0, CH–PAN 1 |
| Filhos e escola | 162 | 49 | 14 (+15) | 4 | PAN–JPP 0, L–BE 1 |
| Segurança e justiça | 75 | 33 | 10 (+7) | 6 | PCP–BE 0, L–BE 2 |
| Imigração | 34 | 13 | 4 (+2) | 19 | PS–JPP 0, L–PAN 0, PCP–BE 0 |

In the 8 cards, 537 of 649 bills split at least one pair. Only 88 of them have an AI text yet.

**So, «2 parties + 1 theme = 2 questions?»** No for most duels: a typical duel has 9–14 real disagreements
on 6 of the 8 cards. Yes for close allies (L–BE, PCP–BE, PAN–JPP, L–PCP) and on the two thin cards
(Reforma, Imigração). For those duels, votes alone give 0–3 questions, and the system has to say so.

## The system

### 1. The pool: loose, built once

The rule is no longer "this question splits everyone". It is "this question splits *someone*". Three kinds:

| Kind | Source | How many | Separates |
|---|---|---|---|
| **Lei** («Concordas que…?») | one per debate: a bill from the 537 that split at least one pair, its simple text from the AI package | about 230 debates over 8 cards | anyone who voted differently |
| **Prioridade** («O que vem primeiro?») | 2–4 per card, built over issue groups (Saúde has p1–p4 in the pilot) | about 25 | allies, by who *proposed* what (authorship ±3) |
| **Diz** (★/✕ on programme sentences, word for word) | `defendem.json` sentences for the card's topics | 104–297 per card | allies who vote the same but write differently. JPP has no programme, so this kind never covers JPP |

A two-sided **issue question** (like pilot 1's q1–q5) is kept wherever one exists. It is the clearest kind,
but it is not required.

Pool gate (the only global rules): the question has a plain text; its vote is recorded; at least one pair of
parties really disagrees on it (for vs against); one judgment of "which side is this bill on" per bill, never per party.

### 2. Picking questions at play time

Input: the life cards (1–3) and the parties in play.

1. Keep the questions on those cards that separate at least one pair **in play**.
2. Rank them by how much they separate the parties *now leading* (the top two count most), and never ask
   two questions from the same debate.
3. Order of kinds in a duel: **Lei** where they disagree → **Lei** where one abstained → **Prioridade**
   → **Diz**.
4. Length: aim for 8; stop early when the gap can no longer close; never pad with questions that separate
   nobody in play.

### 3. When a duel runs out: say so

If a duel has fewer than 3 real disagreements on the chosen card:

- Show it as a finding: «Em Casa, o L e o BE votaram igual em quase tudo. A diferença está no que
  propõem e no que escrevem.» Then play Prioridade and Diz questions.
- Offer to add a second card where they do differ, and name it (computed from the table above).
- Never invent a difference. "They are the same here" is a true and useful answer.

## Fixes that the pilot showed (apply before building)

1. **The busiest party wins.** Proposals count once per party per debate, not once per bill, and the
   result line shows each party's proof counts.
2. **The government looks against everything.** "Recomenda ao Governo" resolutions are an opposition tool.
   In a Lei question about a resolution, the government side is shown as «governo» and scored on its vote
   only, as now; the result explains this once.
3. **One ambiguous programme sentence can flip a party.** Diz questions show sentences word for word for
   the reader to pick (★/✕), as the games do; the system never scores a sentence by guessing its side.
4. **Texts:** 449 splitting bills still need an AI package. Queue them first in the Gemini pipeline
   (`plano-textos-ia.md`): cards' bills before the rest.

## Pilot 3 (next, still nothing in the app)

On **Casa** and **Imigração** (one rich card, one thin one):
- Build the pool with the three kinds, using the existing AI texts where there are some, and draft
  question wording for the rest by hand.
- Run every duel (36 per card) and the 5-member panel. Pass if: every duel gets ≥ 5 questions *or* a clear
  «iguais aqui» screen with a suggested second card; the panel gets ≥ 4 of 5 expected; the same answers
  give the same result twice.

## Open questions for the owner

- **Q1.** Should a duel on a thin card add the second card automatically, or only offer it?
- **Q2.** Question wording for ~230 debates: Sonnet run by the owner (Vota tu rule) or Gemini with a
  "loaded wording?" checker?
- **Q3.** English as a second layer for the questions? They are our words, not quotes, so translating them
  is allowed.
