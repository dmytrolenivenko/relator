# Continue: law interpretation ("explicações") for Vota tu

Handoff written 2026-11-13, at the end of the session that designed and piloted this. It is the single place to start from.
Everything below is either a decision the user made, a measured result, or a concrete next step. Nothing has been shipped yet.

> **2026-11-17 clean-up:** the pilot folder `.resumos-fix/` (and `.tmp-programas/`) was deleted. What survives: the current
> briefs (`BRIEF-writer-v5.md`, `BRIEF-fix-v5.md`, `BRIEF-checker-v2.md`) are in `tools/explicacoes/motor/briefs/`; the
> two gold standards (377218, 315163) are in `tools/explicacoes/gemini/`; the run script is
> `the old Vota tu queue.cjs (git history, before 7 Dec 2026)`. The pilot's round-by-round drafts, reports, `wc.cjs` and PDFs are gone (PDFs and
> text are rebuilt by `node queue.cjs prep`). Paths below that start with `.resumos-fix` are history. The **decisions** (§2, §4)
> still hold. The day-to-day work is [RUN-PLAN-explicacoes.md](../arquivo/RUN-PLAN-explicacoes.md).

---

## 0. How to start the next session

Open Claude Code in `c:\repos\relator` and paste:

> Read `c:/repos/relator/docs/ToDo/continue-laws-interpretation.md` in full, then the three briefs it names in §6
> (`BRIEF-writer-v5.md`, `BRIEF-fix-v5.md`, `BRIEF-checker-v2.md`) and the gold-standard example in §4. Then do §8 Step A.
> Work on my own branch (`git checkout -b explicacoes`), never a worktree. Ask me before spending API money.

Before writing code, also read: `tools/resumos.mjs`, `tools/lib/resumos.mjs` (the existing summary job: the pattern to copy),
`tools/vota-tu-review.mjs` (the review gate), and `docs/` §13.1 of `design.md` (the card).

---

## 1. What we are building, in one paragraph

Vota tu (the games where a voter decides on real Parliament initiatives) shows each law as a short text. A summary says what the
text *says*; voters need to know what it *does*. So each Vota tu law gets an **explanation**: six fixed sections in plain European
Portuguese, written by Claude Sonnet from the original document, checked by an independent Sonnet reader, fixed in a loop, and
approved by a person before it reaches voters. The card's short text is then cut **from the explanation**, so the card never says
something the explanation does not.

---

## 2. Decisions the user made (do not re-open them)

| Decision | Detail |
|---|---|
| Scope | **Only Vota tu laws**: the 525 in the games today (514 of them ≤ 100 pages; the 11 longer ones stay title-only, as now) + every law that enters the games later. |
| Site summaries untouched | The Haiku summary job (`tools/resumos.mjs`, ~2,360 summaries) stays exactly as it is, for the whole site and for Acompanhar. Do not change its prompt, model or output. |
| Card layout (Vota tu) | **short text → «Explicação» (six sections) → official title + link to the original**. The full summary is **no longer on the Vota tu card** (user: "feels like we don't need it anymore"). It stays everywhere else. |
| Short text | Made **from the explanation**, not from the law (consistency; the card can never contradict the fold). |
| Six sections are fixed | User: "these sections should be firm for every law". Always all six, in this order, never skipped. |
| Model | **Sonnet** (`claude-sonnet-5-5`) for writer, checker and fixer. Never Opus for these agents (standing user rule from the summaries work). Haiku is too weak for this (judgment, neutrality). |
| Pilot runs | Done on the **subscription** (Claude Code sub-agents). Real runs: **API** (automation; Batch discount; same code serves the daily job). |
| Playtesters | Mika / Jimmy / Jessica **not** used for now (user: "No Mika and Jessica for now"). |
| Review gate | ~~Nothing unreviewed reaches voters: new laws wait in `REVIEWED_LAWS`; explanations go through the same gate.~~ **Superseded 2026-11-14:** the user removed `REVIEWED_LAWS` and `tools/vota-tu-review.mjs` (job simplification; games now show every `isPoolLaw` law) and said Vota tu card texts come from a **separate Vota tu job**. Open decision: what the games show for an explanation with status `review` (see §9). |
| Labels | Card says how it was made in one line only; for the explanation use **«Explicado com IA»** (proposal, consistent with the existing «Resumido com IA»; never "Sonnet", never "manual", never a "can contain errors" line). Confirm with the user when building the UI. |

---

## 3. Current state (exactly what exists)

- **Nothing in production is touched.** `resumos.json`, the games, the job, `REVIEWED_LAWS`: unchanged.
- Pilot work folder (git-ignored): `c:\repos\relator\.resumos-fix\explain-pilot\`
  - `txt/` – extracted text of the 8 pilot laws (pdftotext). PDFs are in `..\pdf\` (49 laws).
  - `out/ out2/ out3/ out4/` – explanations, round 1 to 4. `check/ … check4/` – checker reports per round.
  - `BRIEF-writer.md` (v1), `BRIEF-writer-v2.md`, `BRIEF-writer-v4.md`, **`BRIEF-writer-v5.md` (current)**;
    `BRIEF-fix-v3.md`, `BRIEF-fix-v4.md`, **`BRIEF-fix-v5.md` (current)**; `BRIEF-checker.md`, **`BRIEF-checker-v2.md` (current)**.
    The v5 / checker-v2 files fold in every lesson of round 4 but **have not been run yet**.
  - `wc.cjs` – word counter: `node wc.cjs out4` (counts the six sections + the card; writers cannot count, never trust their numbers).
- Tools on this machine: `node` v22, `pdftotext` (`/mingw64/bin`, Git Bash). **No Python.** pdfjs is installed under
  `c:\repos\relator\.tmp-programas\node_modules` (used by a checker to read a PDF).

---

## 4. The format

### 4.1 JSON shape (one object per law)

```json
{
  "id": "<IniId>",
  "hoje": "string",
  "oQueMudaria": ["string", "..."],
  "quemSeriaAfetado": "string",
  "porque": "string",
  "quando": "string",
  "oQueOTextoNaoDiz": "string",
  "cardText": "string",
  "duvidas": ["notes for the tool builders, NEVER published"],
  "notas": ["fixer's rejected checker findings, NEVER published"]
}
```

Sections as shown to voters (headings in pt-PT): **Hoje · O que mudaria · Quem seria afetado · Porquê, segundo quem propõe · Quando ·
O que o texto não diz**. Stored as separate fields so the UI can render, reorder or hide sections without regenerating.

### 4.2 What each section must do

| Section | Rule |
|---|---|
| Hoje | Only what the document says about today (exposição de motivos, or the wording of what it replaces). Figures attributed ("segundo o texto…"). If the document is silent: "O texto não indica…". **Never** the model's own knowledge of Portuguese law. |
| O que mudaria | Effect first, everyday words. Short laws 2-4 sentences; long ones a list of ≤ 6 items in article order. One rule per item; every condition whole and attached to what it conditions. "Outras alterações menores" only for things that change nothing about who pays, who is bound, deadlines, penalties, funding or when things take effect. |
| Quem seria afetado | 1-2 sentences: the **main group first** (borrowers, pensioners, taxpayers, students), then any group the text brings in (e.g. public service). Do not restate the mechanics. |
| Porquê, segundo quem propõe | "Quem propõe diz que…", ≤ 2-3 sentences, always attributed. No reasons in the document → "O texto não apresenta justificação." |
| Quando | Entry into force and deadlines. If two dates may not coincide, say both. |
| O que o texto não diz | ≤ 3 things a voter would want to know that **this text** does not say, each **searched in the text first**. Also unclear points and obvious drafting slips, in plain words. Always "este texto", never "a lei". Never tooling (extraction, PDFs). |
| cardText | Written last, from the finished sections. One sentence, 12-45 tokens (symbols count), starts with the main effect, keeps baselines, each right attached to the right group, nothing the body leaves open. |

### 4.3 Hard rules (all in `BRIEF-writer-v5.md`)

Proposal → conditional ("passaria a", "poderia", "teria de"). Obligation ≠ possibility ≠ recommendation ≠ authorisation.
Competence ("compete ao Governo") is **not** obligation. Search for exceptions before writing "nunca/sempre/só". Deductions are deducted,
not paid. Numbers exactly as written. Legal terms kept (coima ≠ multa) and glossed on first use. **No party, deputy or person named**
(the games reveal the author at the end). No judgment words (finalmente, injusto, importante, "só" to belittle…). Do not resolve
ambiguity the text leaves open; say it. Authorisation laws: say once that the Government would be authorised to set rules, and what the
annexed draft *would* set; where the authorisation says "podem" and the draft "estão vinculadas", report both.

### 4.4 Length tiers (measured by script)

| Law | Six sections |
|---|---|
| Changes one or two things | ≤ 300 words |
| Dense (several separate rules), or > 20 pages | ≤ 400 |
| Two-layer: lei de autorização + annexed draft decree-law | ≤ 500 |

**Meaning beats length.** Staying above the tier is allowed when every sentence carries a condition; duplication is what gets cut.

### 4.5 Gold-standard example (round 4, checker verdict "publish", 0 high / 0 medium / 3 low)

Law **377218** – right to renegotiate a mortgage when the repayment burden is high (9 pages, dense; 395 words, tier 400).

**Hoje** – Segundo o texto, fora dos mecanismos já previstos, mudar um crédito à habitação depende de acordo com o banco, que pode recusar.

**O que mudaria**
- Valeria para créditos com hipoteca (garantia sobre o imóvel) de habitação própria e permanente, não para segunda habitação, arrendamento ou investimento.
- «Agravamento significativo da taxa de esforço» (parte do rendimento que paga o crédito) seria ter encargos de 55% ou mais do rendimento líquido mensal do agregado familiar. Contariam só os rendimentos líquidos regulares e os encargos diretamente ligados ao crédito. Com 50% ou mais, o banco avaliaria por iniciativa própria a situação do mutuário (quem tem o crédito).
- O mutuário teria direito a pedir renegociação. No máximo 20 dias úteis após o pedido, o banco teria de apresentar pelo menos duas propostas, como carência de capital (período sem pagar capital) ou redução temporária ou definitiva do spread (margem do banco). Se recusasse uma medida pedida, explicaria por escrito. Não haveria perdão do capital.
- O banco não poderia cobrar comissões ou despesas pelas propostas, nem impor novos produtos. Também não poderia aumentar o spread ou agravar outros encargos só por o mutuário recorrer a este regime. Durante o procedimento de renegociação e enquanto o mutuário colaborasse e desse a informação necessária, o banco não poderia resolver o contrato (pôr-lhe fim) por esse agravamento, executar a hipoteca nem ceder o crédito para contornar estas garantias.
- A carência seria de 6 a 12 meses, se a situação pudesse recuperar e a medida fosse adequada. Pagar-se-iam os juros. O prazo poderia ser prorrogado pelo mesmo período, dentro dos limites legais e prudenciais (de cautela financeira).
- O Banco de Portugal fiscalizaria, no âmbito das suas competências. Outros regimes de prevenção valeriam quando mais favoráveis ao mutuário.

**Quem seria afetado** – Os mutuários com crédito à habitação própria e permanente cujos encargos atingissem os limites do texto, que ganhariam o direito a renegociar e as proteções. Também os bancos, com novas obrigações, e o Banco de Portugal, que fiscalizaria.

**Porquê, segundo quem propõe** – Quem propõe diz que prevenir é preferível a remediar. O texto cita 775 processos PARI (prevenção do incumprimento) terminados em acordo em 2025, cerca de 0,1% dos concluídos.

**Quando** – No dia seguinte à publicação. O Governo regulamentaria em 60 dias após a publicação.

**O que o texto não diz** – Este texto não prevê sanções para o banco nem diz quanto duraria o procedimento de renegociação. Não deixa claro se o direito a renegociar vale desde 50% ou só desde 55%.

**Card** – Mutuários da casa própria em agravamento significativo da taxa de esforço poderiam pedir renegociação; o banco teria de dar pelo menos duas propostas em 20 dias úteis e, durante o procedimento, enquanto colaborassem, não poderia executar a hipoteca.

(Second "publish": `out3/315163.json`, the AIMA court law, 334 words.)

---

## 5. What the pilot proved (evidence for every rule above)

### 5.1 Results, 4 rounds, 8 laws (all on Sonnet sub-agents, subscription)

| Law | Kind | R1 (v1) | R2 (v2) | R3 (fix v3) | R4 (fix v4 / writer v4) |
|---|---|---|---|---|---|
| 315163 AIMA court | amendment-only, 8 p | fix 0/1/4 | fix 0/4/3 | **publish** 0/0/3 | – (done) |
| 356893 IRS per dependent | tax, glued amounts, 3 p | publish* | fix **2**/3/4 | fix 0/1/3 | fix 0/2/2 |
| 315515 tuition fees | divisive, 8 p | fix 0/3/5 | fix 0/4/4 | fix 0/1/4 | fix 0/1/7 |
| 356982 retirement age | divisive, 8 p | fix 0/3/5 | fix 0/4/6 | fix 0/0/9 | – (stopped) |
| 377218 mortgage | dense, 9 p | fix 0/2/7 | fix 0/3/7 | fix 0/1/5 | **publish** 0/0/3 |
| 377134 arbitration | Gov. authorisation + draft, 47 p | fix **2**/3/4 | fix 0/3/9 | fix 0/2/8 | fix 0/3/8 |
| 356405 electricity social tariff | **fresh**, 4 p | | | | fix 0/5/6 (1st pass) |
| 345984 night & shift work | **fresh**, 14 p | | | | fix 0/6/7 (1st pass) |

high/medium/low. *R1 "publish" on 356893 was luck: the writer guessed the glued amounts right.

**Across all ~26 explanations: zero invented facts, zero wrong numbers, zero names, zero lean** (neutrality checked strictly on the
divisive ones). The errors are omissions, strength and scope – exactly what the loop fixes.

**Convergence:** a fresh law's first pass has ~5-6 medium issues; two fix rounds bring it to 0-3; a person handles the rest.
Expect roughly **half to reach "publish" automatically**, the rest go to review with their open issues listed (estimate from 8 laws).

### 5.2 Lessons, each one now a rule

1. **Keep every condition** vs **be short** conflict (R1): writers dropped real limits to fit 230 words → tiers + "meaning first".
2. **Writers cannot count words** (one said 330, real 440) → script counts.
3. **Partial reading creates false gaps** (R1, 47 p: "text doesn't say the mandate length / fine ranges" – both in the annex) → read all, Grep every gap.
4. **"Outras alterações menores" hid big changes** (procurement suspension, no State funding, decisions void until published) → strict definition of minor.
5. **Writer doubts never reached the voter** (two dates that may not coincide) → unclear points go to "O que o texto não diz".
6. **Glued struck-through amounts** (IRS: old 600/126/63 €, new 800/150/75 €; pdftotext prints `600800`). Guessing is unsafe; leaving them out made the explanation useless (R2, 2 high) → **send the PDF to the model** in production.
7. **Cards overstate** (sustainability factor "eliminated" in general; 2026/27 stated as certain; free consultations given to the wrong group; baseline dropped) → card written last, checked against the body, at least medium severity.
8. **Fix passes can over-cut** (R3: third-party consent and the one-month review removed to hit 400) → fixer must restore what changes the meaning; length second.
9. **"Quem seria afetado" forgot the main group** (the borrowers!) → main group first.
10. **Fresh-law errors** (R4): competence written as obligation; "nunca" with an exception; two rules fused; "nos termos do texto" instead of conditions; a drafting slip ("35 horas diário") silently "fixed"; deduction called "pago" → all in writer v5.
11. **Amendment-only laws**: the bill does not say what the amended article says today. Rule now: "Hoje" only from the document. Later improvement (not built): fetch the article being amended from the consolidated law (official source) so "Hoje" can state current values.

---

## 6. The current prompts (start here, do not start from v1)

All in `c:\repos\relator\.resumos-fix\explain-pilot\`:

| File | Role |
|---|---|
| `BRIEF-writer-v5.md` | Writer: Step 0 read everything; truth rules 1-9; six sections; style; length; card; output. "v5 additions" at the end override earlier parts (tiers, strength, one rule per item, drafting slips, card). |
| `BRIEF-checker-v2.md` | Independent checker: checks A-L per sentence + v2 priority order (meaning → card → gaps → length by tier); verdict publish = no high, no medium. |
| `BRIEF-fix-v5.md` | Fixer: takes original + explanation + checker report; verifies each finding against the original; restores meaning, fixes strength, rewrites card, then trims duplication; may reject a finding only by quoting the original. |

The briefs are written for Claude Code sub-agents (they mention Read/Grep/Write). For the API job, turn each into a **system prompt**:
drop the tool sentences, keep the rules, and replace "write a file" with **structured output** (JSON schema of §4.1). The rules text is
the asset; keep it word for word otherwise.

---

## 7. Cost (estimates; Step B measures the real numbers)

Sonnet 5.5 on the API: $2 / M input, $10 / M output; Batch API −50%; prompt caching on the system prompt.
514 laws, 5,623 pages total, median 7 pages; PDF input ≈ 2,300 tokens/page.

| Item | Per law | 514 laws |
|---|---|---|
| Writer + checker (one pass) | ~$0.10 | ~$36 with Batch |
| Full loop (writer, checker, ≤ 2 fix + check rounds) | ~$0.20-0.30 | **~$60-130**, less with Batch |
| Daily new game laws | ~$0.25 | cents per day |

Subscription alternative: free in money but many 5-hour windows and needs babysitting; only for pilots.

---

## 8. Next steps, in order

### Step A – Build the job (no money spent yet)

Copy the shape of the summary job; do not invent a new framework.

1. **`tools/lib/explicacoes.mjs`** (pure, testable): the three system prompts (from §6), the JSON schema, `request…()` builders,
   `wordCount()`, `tierFor(pages, isAuthorisationWithAnnex, isDense)`, `checkShape()` (all six fields, card 12-45 tokens, no tooling words,
   no party names – reuse whatever name check `resumos.mjs` already has), and the loop decision (`publish` / another round / `review`).
2. **`tools/explicacoes.mjs`** (the runner), modelled on `tools/resumos.mjs`:
   - key from `ANTHROPIC_RELATOR_API_KEY` (same secret; `run.mjs` already strips it from other steps – keep that true);
   - the Anthropic SDK already pinned in `package-lock.json`; model `claude-sonnet-5-5`;
   - PDF as a `document` block (base64), never extracted text; skip > 100 pages (`MAX_PAGES`, same rule as summaries). Source of each
     PDF: the `link` field of the law in `resumos.json` → `items`, with its `sha256` and `pages`; reuse the summary job's own download
     and cache code rather than writing a second downloader (only 49 PDFs sit in `.resumos-fix/pdf/`);
   - structured outputs via `output_config.format` (Sonnet 5.5 rejects forced `tool_choice`; non-default temperature is a 400; thinking
     can't be "disabled" – leave adaptive, set `effort` explicitly and measure `medium` vs `high` in Step B);
   - server-side refusal fallback (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`) – check the `claude-api` skill before coding;
   - loop per law: write → check → (fix → check) ×2 max → `publish` or `review`;
   - money cap and attempt caps like `VP_RESUMOS_MAX_USD` / `MAX_ATTEMPTS`; Batch mode flag like `VP_RESUMOS_BATCH`;
   - save every paid answer the moment it arrives (same idea as `.resumos-cache`), so a crash never pays twice;
   - only laws in the Vota tu pool (`isPoolLaw` in `vota-tu-data.ts`), only those without an explanation yet.
3. **Output `web/public/data/explicacoes.json`**: `{ generatedAt, model, promptVersion, items: { <IniId>: { sections…, cardText, pages,
   sha256 of the source, status: "publish" | "review", openIssues: [...] } } }`. `duvidas`/`notas`/checker reports go to a non-published
   cache, never into this file.
4. **Tests** in `tools/test/explicacoes.test.mjs` (shape, tiers, word count, card limits, no tooling words, status logic) – no API calls.

### Step B – Measure on 20 laws (≈ $5; ask the user first)

Pick 20 from the 514: 6 short single-change, 6 dense, 3 authorisation+annex, 3 divisive, 2 with amount tables (struck-through values).
Include the 8 pilot laws only as a regression check. Report: real cost per law, share reaching `publish` after 0/1/2 fix rounds, words
per tier, the most common remaining issue. If `publish` is far below ~50%, tune `BRIEF-writer-v5` before scaling.

### Step C – The user reads 5-6 results

The user tests themselves (no QA harness runs). Show them side by side: explanation, card, open issues. Their call on tone and length
overrides the tiers.

### Step D – Review tool (OUT OF DATE, see §2 "Review gate")

~~Extend `tools/vota-tu-review.mjs` … `--approve <ids>` keeps adding to `REVIEWED_LAWS`.~~ Both were deleted on 2026-11-14. Before building
anything here, ask the user how `review`-status explanations are handled now (options in §9, item 6).

### Step E – Full run (514 laws, Batch; ask the user, ~$60-130)

### Step F – UI (`web/src/app/features/vota-tu/vota-tu-shared.ts`: `cardLead`, `cardFolds`, `lawHead`)

Card = short text (from the explanation) → fold «Explicação» (six headed sections) → fold «Título original e texto» (official title +
link). Remove the summary fold from Vota tu cards only. Label «Explicado com IA». Copy the existing fold styles; do not invent CSS
(user rule: build from the sibling's own styles). Acompanhar is not changed.

### Step G – Daily job

Add the step after the summary step in the pipeline (`tools/run.mjs` / `tools/lib/steps.mjs`, `deploy-prod.yml`), only for laws entering
the Vota tu pool. It replaces, **for game laws only**, the Haiku `Texto curto:` line (`splitCardText` / r10 in `tools/lib/resumos.mjs`);
the summary itself stays. ~~New laws keep waiting at the review gate.~~ Since 2026-11-14 the summary job no longer writes card texts at all
(prompt r11) and the user wants Vota tu card text in its **own separate job**: build this step as that job, not inside `resumos.mjs`.

### Step H – Docs (same change, user rule)

Update `docs/design.md` (§13.1, Vota tu card), `docs/funcionalidades.md` (items 1.36 and E3), the AI section of `docs/arquitetura.md`
(search "ai-bakeoff"), `docs/fluxos/parlamento.html` and `tools/README.md` together with the code. Read `docs/design.md` before UI changes.

---

## 9. Open decisions for the user

1. **Existing 525 short texts** were made from the summaries; 516 are reviewed. Recommended: regenerate them from the explanations
   (text-only, cents) and re-review – consistency. Alternative: keep them and only check they do not contradict the explanation.
2. **Label** «Explicado com IA» – confirm wording.
3. **Length tiers** 300 / 400 / 500 – confirm after reading Step C examples.
4. **Amendment-only laws**: later, fetch the amended article from the consolidated law so "Hoje" gives current values? (extra step, official source only.)
5. **Budget approval** for Step B (~$5) and Step E (~$60-130).

---

## 10. Standing rules from earlier sessions that apply here

- Sonnet only for these agents; never Opus. Never send a text > 100 pages (title only).
- Automation only: official sources, fixed rules, generated output; no manual steps in the pipeline (the human is the review gate, not a step).
- My work on my own branch with `git checkout -b`, never a worktree; the user merges to master.
- Docs always updated in the same work (see Step H).
- Fix known cheap gaps before reporting; never hand back a "still to do" list I could have done.
- The user tests themselves; no QA harness or scanner passes.
- Never "manual" or a model name on public labels.

---

## 11. File index

| Path | What |
|---|---|
| `docs/ToDo/continue-laws-interpretation.md` | this file |
| `.resumos-fix/explain-pilot/BRIEF-writer-v5.md`, `BRIEF-fix-v5.md`, `BRIEF-checker-v2.md` | current prompts |
| `.resumos-fix/explain-pilot/out4/377218.json`, `out3/315163.json` | gold standards (verdict publish) |
| `.resumos-fix/explain-pilot/out*/`, `check*/` | every round's drafts and reports |
| `.resumos-fix/explain-pilot/txt/`, `.resumos-fix/pdf/` | pilot texts and PDFs |
| `.resumos-fix/explain-pilot/wc.cjs` | word counter |
| `tools/resumos.mjs`, `tools/lib/resumos.mjs` | the summary job to copy |
| `tools/vota-tu-review.mjs` | review gate |
| `web/src/app/features/vota-tu/vota-tu-shared.ts`, `vota-tu-data.ts` | card code, `REVIEWED_LAWS`, `isPoolLaw` |
| `web/public/data/resumos.json` | summaries + current `cardText` (untouched) |
