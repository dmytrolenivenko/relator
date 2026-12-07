# Mini-percurso: how we make every question (simple, interesting, real)

Written 2026-11-23. Parent plan: [plano-mini-percurso.md](plano-mini-percurso.md) (what the game is, owner decisions, pilots).
The pilot page the owner approved («exactly as I wanted»): `.mini-percurso/mini-percurso-casa.html`.
Nothing here is built yet.

**Owner decision 2026-11-23 — scope: everything that fits the 8 life cards, about 670 items, in two waves.**
- **Wave 1 — laws (~375):** the 325 game-pool laws the cards' title rules catch, **plus a committee fallback** (~50): game-pool laws
  that no title rule catches but that sit in the Saúde (11), Infraestruturas, Mobilidade e Habitação (15), Trabalho, Segurança Social e
  Inclusão (20) or Educação e Ciência (3) committees. Each fallback law is placed in a card or excluded **once**, by the writer, with the
  reason (Habitação also holds transport; Trabalho also holds pensions).
- **Wave 2 — resolutions (292):** «Recomenda ao Governo…» votes whose title fits a card. Every party's vote counts exactly as on a law.
  On the card they say **«Recomendação»**, so nobody reads them as law. They have no short card text yet: it is written in the same pass
  as the question (§3.6).
- The ~200 other game-pool laws (animals, culture and LUSA, agriculture, elections, deputies, towns raised to cities, the Budget) stay
  out: no life card fits them.

**What the AI does, and what it costs.** Claude reads each item's **existing short text** (the six-section package, else the card text and
summary sentences; for a resolution, its summary) and writes one question plus its few fields; for a resolution without a package, also
the short card text. **No PDFs, no official documents, no agents.** That is a few hundred words in and about a hundred out per item: roughly
**2–3k tokens per item with the checks**, so **~1.5–2M tokens for all ~670**, about 5–8 normal sessions on the subscription. (The
explanation run was expensive because agents read whole official PDFs: ~200k tokens per law. This job never does that.)

---

## 0. The goal, in measurable words

Every law in the 8 life cards gets **one question** that a person who learned Portuguese last year can read
in five seconds, wants to answer, and whose «Sim» means exactly «I want what this law does».

| Word | What it means here | How we check it |
|---|---|---|
| **Simple** | Portuguese at level A2. One idea. Everyday words. At most 20 words (+ an optional situation line of at most 12). Hard words explained. | script (length, word list, abbreviations) + checker |
| **Interesting** | It is about the reader's life (rent, salary, school, a doctor), not about procedure. Concrete numbers where the law has them. Big things first. | `alcance` field + picking order + owner's sample |
| **Real** | One question = one real law that was voted. «Sim» = for the law. Nothing in the question that the law does not say. After the answer, the real card. | polarity rule + number check + checker + owner's spot check |
| **Neutral** | Someone for and someone against the law would both accept the wording. No party names. | banned words + checker writes both readings |

---

## 1. What we start from (measured 2026-11-23, with the games' own pool rule)

The law set is **exactly the games' pool** (`isPoolLaw` in `vota-tu-data.ts`: a law voted in generalidade, approved or rejected, with a
theme and an identified author, not about the Autonomous Regions, with a short text), filtered by `isAbout()` in `vida.ts`.
(The first draft of this plan counted every voted law and said 357 / 61 packages; the review corrected it.)

| Card | Laws | Has `cardText` | Has six-section package |
|---|---|---|---|
| Casa | 46 | 46 | 4 |
| Saúde | 41 | 41 | 3 |
| Trabalho e custo de vida | 36 | 36 | 7 |
| Impostos | 65 | 65 | 11 |
| Reforma e idosos | 31 | 31 | 1 |
| Filhos e escola | 73 | 73 | 5 |
| Segurança e justiça | 50 | 50 | 1 |
| Imigração | 22 | 21 | 1 |
| **All 8 (unique laws)** | **325** | **324** | **29** |

Almost every law splits at least one pair of parties. **Only 29 of 325 have the simple package**: for the other 296 the card after the
answer is the older, denser `cardText` (see review R3).

A law can sit in two cards (the minimum wage is Trabalho and Reforma): it gets **one** question, shown in both.

**With the owner's scope (top of this file):**

| Card | Laws (title rule) | + committee fallback (to place) | + resolutions | About |
|---|---|---|---|---|
| Casa | 46 | up to 15 (Habitação committee) | 32 | 80–90 |
| Saúde | 41 | 11 | 86 | 138 |
| Trabalho e custo de vida | 36 | up to 20 (Trabalho committee) | 52 | 90–110 |
| Impostos | 65 | — | 21 | 86 |
| Reforma e idosos | 31 | some of the Trabalho 20 | 25 | 56+ |
| Filhos e escola | 73 | 3 | 77 | 153 |
| Segurança e justiça | 50 | — | 23 | 73 |
| Imigração | 22 | — | 11 | 33 |
| **All** | **325** | **~50** | **292** | **~670** |

(Columns overlap a little where one item sits in two cards.)

---

## 2. What we use

| Need | We use | Already exists? |
|---|---|---|
| Which items | wave 1: the games' pool (`isPoolLaw`, `vota-tu-data.ts`) filtered by `isAbout()`, plus the committee fallback; wave 2: resolutions under the **same rule except the kind** (voted in generalidade, decided, a theme, an identified author, not regional) and `isAbout()`. One question per initiative (`iniId`) | wave 1 yes; wave 2 needs a sibling rule `isMiniItem` |
| What each law does (the source for the question) | the six-section package (`ia/explicacoes.json`) if there is one, else `cardText` + summary sentences (`resumos.json`) | yes |
| Who proposed / how each party voted | the Vota tu `Law` (authors, positions), the same the games score | yes |
| Points | `percurso-pontos.ts` (proposed ±3, voted ±1, abstained 0) | yes |
| The card after the answer | `lawHead` / `cardFolds` in `vota-tu-shared.ts`; a resolution adds the label «Recomendação» and uses the card text written in §3.6 | laws yes; the label and resolution card text are new |
| Writing the questions | **Claude Sonnet, run by the owner** in the main session, no agents (Vota tu rule, `docs/arquivo/RUN-PLAN-explicacoes.md`) | the way of working exists; the brief is new |
| A queue that survives the session ending | a small `queue` like `the old Vota tu queue.cjs (git history, before 7 Dec 2026)` (status / next / ingest) | copy and adapt |
| Script checks | new `tools/perguntas/check.mjs`, reusing `namesAuthor`-style party detection and `exampleNumbersProblem`-style number checks | adapt |
| Owner spot check | a review page like the pilot: question beside the card, ✓ / ✗ / note | new, small |
| Publishing | `node tools/perguntas.mjs publish` → `web/public/ia/perguntas.json`, same place and same step as `explicacoes.mjs publish` (6c) | copy the pattern |

---

## 3. The question standard (the brief Sonnet follows)

File: `tools/perguntas/BRIEF-perguntas.md`. Its rules:

### 3.1 Form
1. **One law, one question, one idea.** If the law does several things, ask about the **main** one: the first item of «O que mudaria», else the first clause of `cardText`. Never «X? E Y?».
2. **«Sim» = I want what the law does.** Always. Never a negative question («Não deve…?»), never «continuar a proibir» when the law ends a ban: ask «Deve acabar a proibição…?».
3. **Shape:** «Deve…?» / «Devia…?» / a direct «Queres que…?». One sentence, at most 20 words, ends with «?».
4. **Optional situation line** (about 1 in 3 questions, only where it makes it clearer): one short sentence before the question, a person and a fact. «A Joana paga 900 € de renda e ganha 1 200 €.» Then the question. Names from a fixed, varied list (Portuguese, Brazilian, Cape Verdean, Ukrainian, Indian, Nepali…). **Names only in money, family, school and health situations; never in crime, police, squatting or immigration-status situations** (a foreign name next to a crime is a stereotype, whatever the intent). Numbers in a situation line are examples and must be marked as such by the wording («por exemplo»), or come from the source.
5. **Second person and everyday nouns:** «a tua renda», «o teu salário», «a escola do teu filho», «o centro de saúde».

### 3.2 Words
6. **A2 Portuguese.** Short common words. Present tense. No subjunctive chains.
7. **Banned words** (a list file the script reads): legal words (regime, alínea, diploma, decreto, artigo, prescrição, coima, sub-rogação, mutuário, arrendatário → «inquilino», senhorio is fine), procedure words (generalidade, especialidade, apreciação), and emotional or loaded words (invasão, ilegais, privilégio, ataque, «os ricos», «os pobres»).
8. **Abbreviations** (IMI, IMT, IRS, IVA, SNS, AIMA…): allowed only with an entry in the question's `palavras` list, a gloss of at most 12 words, shown as a tap on the word. «IMI: imposto que se paga todos os anos por ter uma casa.»
9. **No party, minister or deputy names**, no «o Governo propõe». Who proposed is the reveal.

### 3.3 Truth
10. **Every number in the question must be in the source text** (55 %, 350 mil euros, 10 anos). The script checks it.
11. **No added claims.** The question may leave details out; it may not add a purpose, a cost or a consequence the source does not state.
12. **Same scope.** «Ocupar a casa de outra pessoa sem autorização deve poder dar prisão?» is fine for a law that creates that crime. «Ocupar casas deve ser crime grave?» is not («grave» is not in the law).
13. **Laws that only authorise the Government** («Autoriza o Governo a…»): ask about the substance the card describes. If the card describes no substance, the law is **excluded** (reason recorded).
14. **Laws whose own text contradicts its title** (the AI card says so): excluded.

15. **Resolutions** («Recomenda ao Governo que…»): ask about the substance, as for a law («O Estado deve contratar mais enfermeiros?»), and «Sim» = for the recommendation. Never say or imply it became law; the card says «Recomendação».

### 3.4 Metadata Sonnet writes with each question
- `alcance` 1–3: who it touches. 1 = a small group (one profession, one region), 2 = a large group (tenants, people with a disability, parents), 3 = almost everyone (taxes, rents in general, the doctor).
- `grupo`: a short slug naming **what is asked** («teto-rendas», «iva-construcao»). Laws asking the same thing share it; the game asks a group once. Sonnet sees the other laws of the same card in the same session, so it can reuse slugs.
- `tema`: a sub-topic word («imposto», «renda», «crédito») so the game never asks two of the same in a row.
- `palavras`: the glosses (rule 8).
- `leituras`: two short lines, «Quem diz Sim quer…» / «Quem diz Não quer…». Not shown; the neutrality and polarity check reads them.

- `tipo`: «lei» or «recomendacao».
- `cartao` (resolutions without a package only, §3.6).
- `cardFallback` (committee-fallback laws only): the card it goes in, or «excluir» with the reason.

### 3.5 Examples (from the pilot, kept in the brief as models)
Good: «Se a prestação da casa custa mais de metade do teu salário, o banco deve ser obrigado a negociar contigo?»
Good: «Um senhorio deve ser proibido de recusar um inquilino por ter um cão ou um gato?»
Bad (two ideas): «O Estado e as câmaras devem ter casas para arrendar? E o alojamento local deve ter mais regras?»
Bad (jargon): «Deve ser alargado o regime de crédito bonificado aos membros do agregado?»

### 3.6 The card text for resolutions (wave 2)
Resolutions have a summary but no short card text. In the same pass as the question, Sonnet writes `cartao`: the **same standard as the
laws' `cardText`** in `plano-textos-ia.md` (what would change, plain words, no party names, «e ainda outras regras» when it does more),
starting «O Parlamento pediria ao Governo que…». Script checks: length, banned words, party names, numbers in the summary. The owner's
spot checks (§8) look at the card text too. Where a resolution already has a six-section package (46 do), the package's card text is
used and nothing is written.

---

## 4. The data, one file per law

`tools/perguntas/done/<iniId>.json` (committed; written by the Write tool, **no byte-order mark**):

```json
{
  "iniId": "377218",
  "tipo": "lei",
  "q": "Se a prestação da casa custa mais de metade do teu salário, o banco deve ser obrigado a negociar contigo?",
  "situacao": null,
  "palavras": [],
  "alcance": 3,
  "grupo": "renegociar-credito",
  "tema": "crédito",
  "leituras": { "sim": "quer que o banco tenha de renegociar quando a prestação pesa muito", "nao": "quer que o banco continue livre de recusar" },
  "fonte": "cardText",
  "textoSha": "<sha256 of the OFFICIAL law text, from resumos.json>",
  "made": { "by": "claude-sonnet-5-5", "brief": "v1", "at": "2026-11-…" },
  "check": { "script": "ok", "self": "ok", "owner": null }
}
```

`tools/perguntas/excluded.json`: iniId → reason («só autoriza o Governo, sem conteúdo», «o texto contradiz o título», «técnico, alcance 0»).

`publish` merges `done/` into `web/public/ia/perguntas.json` (not committed, built at deploy, like `explicacoes.json`). If the **official** law text changed (`textoSha` differs from `resumos.json`), the question is held back and goes to the queue again. A new AI package arriving for the law does **not** hold it back (the law did not change; Gemini adds packages every day, and keying on the AI text would pull ~300 questions out of the game over the coming weeks).

---

## 5. The pipeline, step by step

All in `c:\repos\relator`, on a new branch from master (plain checkout, never a worktree). The owner's instruction for every session: **«Read docs/ToDo/plano-mini-percurso-perguntas.md and do the next N laws.»**

1. **prep** (`node tools/perguntas/queue.cjs prep`, no tokens): lists every item in the 8 cards that has no question, with its source text, **wave 1 (laws, then the committee-fallback laws) before wave 2 (resolutions)**, ordered **card by card** inside a wave (so slugs can be shared) and, inside a card, by sub-topic. A resolution joins the same `grupo` registry as the card's laws, so a law and a resolution asking the same thing are asked once.
2. **next** (no tokens): prints the next law's source text, its card siblings' existing `grupo` slugs, and the brief's checklist.
3. **write** (Sonnet, main session): one question file per law, following §3.
4. **script check** (`check`, no tokens): length, «?», banned words, abbreviations without a gloss, party names, numbers not in the source, a negative opening, «? E», duplicate text in another group. A failure prints the rule.
5. **self-check** (Sonnet, same session, a different stance): «Read only `leituras` and the source. Does Sim mean for the law? Would someone against the law accept the wording? Is anything added?» Verdict ok / fix.
5b. **blind polarity check, at the end of each card** (Sonnet, cheap: short texts only): for each question, shown **only the question and the card text**, never its own `leituras`: «Someone who answers Sim: are they for this law? yes / no / unclear.» Anything but «yes» goes to `review/`. This is the one check not done by the writer's own reasoning, and polarity is the error that costs most: a wrong Sim scores every party backwards and is written into the reader's registo as a vote on the real law.
6. **one fix round**, then: pass → `done/`; still failing → `review/` with the reason (it is not in the game; nothing loops).
7. **ingest** (no tokens): moves files, updates status, prints one line: laws done, in review, excluded, tokens if known.

Session size: 20 / 50 / 100 laws, the owner's choice. A session stops at its size or when the cost per law looks wrong.

---

## 6. Grouping (near-duplicates are one question)

- Sonnet sets `grupo` while writing. `next` prints the card's slug registry (`tools/perguntas/grupos.json`: slug → one line of what it asks → its laws), so a later session reuses slugs instead of inventing near-copies. A card is written in one session where it fits (all but Filhos, 73, fit in a session of 50–100).
- Script check per card after each session: a group whose laws were voted **opposite** by the same party is suspicious («a renda nova deve ficar quase igual à antiga» and «as rendas devem ter um valor máximo» are not the same if PCP voted for one and against the other). It is listed for the owner, not changed automatically.
- At play time the game picks, inside a group, the law that splits the chosen parties most (as in the pilot).
- Parliament's joint debates are **not** used (pilot: 7 questions left in Casa).

---

## 7. Coverage (does every game get its 10?)

`node tools/perguntas/queue.cjs coverage` (no tokens): for each card, every set of 4 parties (126) → how many groups split at least one pair among them. Target: **≥ 10 for every set**. Pilot Casa: 14–27.

A card below 10 for some sets:
- The game plays as many as there are (never pads with questions that split nobody).
- The start screen allows **up to 3 cards**, like the games (`MAX_VIDA = 3`), and says so when a card is thin: «Imigração tem poucas leis. Junta outro tema para 10 perguntas.»

---

## 8. The owner's spot check

A page `tools/perguntas/review.html` (built by `queue.cjs review`), the pilot's look: question at the top, then the card the reader will see, the `leituras`, and three buttons ✓ / ✗ / nota, saved to a local file the next `ingest` reads.

- Calibration: after the **first 20 laws of Casa**, the owner checks all 20.
- **Imigração and Segurança e justiça: the owner checks every question** (72 laws). They are the cards where a loaded word does the most harm, and the audience this mode is for reads them first. Anything ✗ goes into the brief as a new rule or bad example, before writing more.
- Then: **10 random per card**. A card with more than 1 ✗ in 10 has its brief point fixed and its questions re-checked by script.
- `check.owner` is filled for the checked ones; the rest stay `null` (honest: not seen by a person).

---

## 9. Making it interesting (at play time)

- **First question:** `alcance` 3 with the biggest split among the chosen parties.
- **At most 2 questions of `alcance` 1** per game.
- **Never two of the same `tema` in a row.**
- **About 1 in 3 with a situation line** (that is in the data; the picker does not force it).
- **Answer → points line → card** (the pilot's order). The points line names who proposed it («+3 Chega propôs isto»): that is the surprise each question gives.
- **Result:** the ranking with proofs (proposed / voted with you / against you), and a line for parties that proposed nothing in the card («só conta pelos votos»).

---

## 10. Picking at play time (from the pilot, kept)

Pool = questions in the chosen cards whose law splits at least one pair among the chosen parties (proposed 3 / for 1 / abstain 0 / against −1, difference ≥ 2). Next question = highest split, the two leaders' pair ×3 once two answers are in, one per `grupo`, the §9 rules on top. Ten questions, fewer if the pool is smaller. Answers Sim / Não / Não sei.

---

## 11. New laws (keeping it up to date)

- The daily data job adds laws. A new law in a card with no question is simply **not in the game** until the owner's next Sonnet session; `queue.cjs status` and the deploy log print «N leis sem pergunta».
- A question whose **official** text changed (`textoSha`, §4) is held back until rewritten. New resolutions enter the same way as new laws.

---

## 12. In the app (after the questions exist)

No new screen: a new **mode inside `/vota-tu`** (a door in the hub, «Rápido · 10 perguntas»), address `/vota-tu?jogo=mini`.

| File | What |
|---|---|
| `web/src/app/features/vota-tu/mini-rules.ts` | pure: pool, split, picking (§9–10), result. Tested by `tools/test/vota-tu-mini.test.mjs` |
| `web/src/app/features/vota-tu/vota-tu-mini.ts` | the screens (start, question, result) on the shared game shell |
| reused | `vida.ts` (cards), `percurso-pontos.ts` (points), `vota-tu-shared.ts` (`lawHead`, `cardFolds`), the registo (answers are recorded like every game's) |
| data | `ia/perguntas.json` loaded with the other Vota tu data. Wave 2 also needs the resolutions as `Law`-shaped items (`isMiniItem`, built like `buildVotaTuData`) **for this mode only**: the other games keep their pool of laws |
| registo | answers to resolutions are recorded too (one entry per official vote id, as now); check that the record page and the seat read a resolution entry correctly before wave 2 ships |

Phone first, the app's tokens, as in the pilot.

---

## 13. Docs to update with the work (standing rule)

`docs/funcionalidades.md` (new row), `docs/design.md` (the mini screens), `docs/README.md`, the data map (`docs/fluxos/*.html`: the new file and the publish step), `tools/README.md` (the `perguntas` tools).

---

## 14. Phases

| # | What | Who | Size |
|---|---|---|---|
| F0 | Owner answers the open questions (§15) | owner | minutes |
| F1 | Brief, queue (prep/next/check/ingest/coverage/review/publish), banned-word list, tests | Claude | 1 session |
| F2 | **Wave 1**, Casa with Sonnet: 46 laws + its fallback; owner checks the first 20; brief v2 | owner's Sonnet run + owner | 1 session |
| F3 | **Wave 1**, the other 7 cards (~320 laws incl. the fallback) | owner's Sonnet runs | 2–3 sessions |
| F4 | Coverage per card (laws only), group warnings, 10 random per card checked by the owner | scripts + owner | 1 session |
| F5 | The mode in the app (§12) on wave 1; **can ship here** | Claude | 1–2 sessions |
| F6 | **Wave 2**, resolutions (292): question + `cartao`, card by card; `isMiniItem`, the «Recomendação» label, registo check | owner's Sonnet runs + Claude | 2–3 sessions |
| F7 | Coverage again (laws + resolutions), owner spot checks, docs (§13), merge, release | Claude + owner | 1 session |

Rough cost per law: the source is a short text (no PDF), so a few thousand tokens per law, write + self-check + an occasional fix. **Measured after the first 20 and reported; above ~10k tokens per law, stop and rethink before going on.**

**Cheaper path worth taking (review R3):** the Vota tu explanation run (`docs/arquivo/RUN-PLAN-explicacoes.md`, 512 laws waiting) already reads each law's official text with Sonnet. Adding the question as one more field of that same run means the text is read once, the question comes from the official text and not from an AI card, and the card the reader sees after answering becomes the simple package. For the 325 card laws, do them first in that run (Q4).

---

## 15. Open questions for the owner

- ~~**Q1. Who writes**~~ **Decided 2026-11-23: Claude Sonnet, run by the owner on the subscription, in the main session.** No Gemini for this job.
- ~~**Q2. English**~~ **Decided 2026-11-23: no.** Relator is a Portuguese site; the questions are Portuguese only, kept simple (A2).
- ~~**Q3. Resolutions**~~ **Decided 2026-11-23: in, as wave 2, labelled «Recomendação».** (Imigração has only 22 laws.)
  Measured 2026-11-23: 605 voted resolutions, **292 fit the 8 cards** (Saúde 86, Filhos 77, Trabalho 52, Casa 32, Reforma 25,
  Segurança 23, Impostos 21, Imigração 11). All have a summary, 46 have the six-section package, **none has a short card text**.
- ~~**Q5.**~~ **Decided 2026-11-23: yes, the committee fallback, placed once by the writer.** Why 325 and not the games' 525: the other ~200 laws are about subjects with no life card (animals, culture and LUSA, agriculture,
  elections and the Constitution, deputies, towns raised to cities, the Budget). About 50 of them sit in the Saúde (11), Habitação (15),
  Trabalho (20) and Educação (3) committees but miss the card's title rule. Add those four committees as a fallback (reviewed once)?
- ~~**Q4.**~~ **Decided 2026-11-23: the separate light run** (short existing texts only, no PDFs; see the recommendation in §16). One run or two: write the question inside the Vota tu explanation run (one read per law, the simple card comes with it, slower to start) — or a separate light run from the card texts now (faster, AI-on-AI, the dense card stays for 296 laws)?

---

## 16. Review of this plan (2026-11-23, same day)

Checked against the code and the data, not just reread. Severity: **high** = would make the game wrong or unfair, **medium** = costs
quality or time, **low** = polish. Every finding is either fixed above (where) or left as an owner question.

| # | Sev. | Finding | Status |
|---|---|---|---|
| R1 | high | The first draft counted every voted law (357, 61 packages). The games use a narrower pool (`isPoolLaw`: generalidade vote, decided, with a theme, not regional, short text). Real numbers: **325 laws, 29 packages**. A mini-percurso on a different law set would show laws the other games never show, with different votes. | **Fixed** §1, §2, §14 |
| R2 | high | Polarity («Sim» = for the law) was checked only by the writer, in the same reasoning that wrote it. A polarity slip scores every party backwards **and** is saved in the reader's registo as a vote on the real law. | **Fixed** §5 step 5b: a blind check that sees only the question and the card |
| R3 | high | **The reveal is the hard part for a non-native reader, not the question.** 296 of 325 laws would show the older `cardText` (about 50 dense words) after the simple question. The question was simple; the card was not. | **Fixed in part** §14 «cheaper path»; owner question **Q4** |
| R4 | high | Keying «source changed» on the AI text: every new Gemini package (they arrive daily) would pull a question out of the game until rewritten, about 300 over the coming weeks. | **Fixed** §4: key on the official text's SHA-256 only |
| R5 | medium | Neutrality is judged by the same model that wrote the question. The banned-word list catches words, not framing. | **Fixed in part** §8: the owner checks **every** Imigração and Segurança question (72), plus 10 per other card |
| R6 | medium | Situation lines with varied names can pair a foreign name with a crime or a squatting case. | **Fixed** §3.1 rule 4 |
| R7 | medium | Group slugs written in different sessions drift («teto-rendas», «limite-rendas»…), so the same thing gets asked twice. | **Fixed** §6: slug registry printed by `next`, one card per session where it fits |
| R8 | medium | Imigração is the thinnest card (22 laws) and the one this audience reads first. Some 4-party sets may get fewer than 10. | Handled by §7 (up to 3 cards, honest message); resolutions are **Q3** |
| R9 | medium | Owner-run Sonnet means new laws wait for the owner, against the «everything runs unattended» rule. | **Accepted by the owner (Q1)**; the game works with what exists, and status prints «N leis sem pergunta» |
| R10 | medium | No cost ceiling: the explanation run once spent ~200k tokens per law with agents. | **Fixed** §14: measure after 20 laws, stop above ~10k per law; no agents |
| R11 | low | AI on AI: a question written from an AI card inherits that card's mistakes. The reader sees the same card next, so they stay consistent, but not necessarily right. | Removed by the Q4 «one run» path; otherwise accepted and stated |
| R12 | low | `alcance` (1–3) is a judgment, not a measure. | Accepted: it only orders questions and limits small-group ones to 2 per game; it never changes points |
| R13 | low | Portuguese A2 may still be too hard for someone here for a few months. | **Decided: no English** (a Portuguese site). Answered by the A2 standard, the glosses on hard words and the situation lines |
| R14 | low | One initiative has two votes in the pool. | One question per `iniId`; the game shows the pool's law, as now |
| R15 | medium | (after the scope decision) Resolutions are the opposition's tool: the governing party almost never files one, so on 292 items AD moves only by its votes. | Accepted by the owner («the more active wins»); the result's note says it once |
| R16 | medium | (after the scope decision) Resolutions are not in the other games' pool, and the registo, the seat and the record page were built for laws. | §12: a pool for this mode only, and a registo check before wave 2 ships |
| R17 | low | §11 still said `fonteSha` after R4 renamed it. | **Fixed** §11 |

**What the review does not change:** the standard (§3), the pipeline shape (§5), picking at play time (§9–10), the app plan (§12). Those
held up against the pilot and the code.

**Recommendation (updated after the owner asked about cost):** the **separate light run**. It reads only the short texts that already
exist, so it is cheap (~1.5–2M tokens for all ~670) and the game can ship after wave 1. Tying it to the explanation run would make every
question wait for an official-PDF read, the expensive part. The dense card for laws without a package gets simpler on its own as Gemini
and the Vota tu run add packages; the question never needs rewriting for that (R4).
