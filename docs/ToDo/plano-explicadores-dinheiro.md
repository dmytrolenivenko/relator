# Plan: «O teu dinheiro e o Estado», seven new explainers

Status 16-11-2026: **plan, nothing built.** This file is written so that any agent can pick it up cold and build it. Read
§0 before anything else.

The series in one line: seven scroll explainers in the Pontos style that answer the questions people actually search
for (who governs, where the money goes, how IRS works, why the net salary is so much lower than gross, when you can
retire, what a house really costs, who checks the people in power). Each one ends with **«O teu número»**: a small
calculator or list that gives the reader their own result, built only from official data.

Why: the existing explainer (`/explicador/`, parts 1–4) shows how Parliament works. The questions people search most
are about money: IRS, the Orçamento, housing, pensions. Desk research (11-11-2026; Google publishes its yearly
Portugal ranking only in December) found these were the subjects the press and personal-finance sites explain most,
and that the OE2027 is in Parliament right now.

---

## 0. Read first (for the agent doing the work)

**Before writing any code, read these, in this order:**

1. `docs/design-explicador.md`: the Pontos bible (palette, the person, props, motion vocabulary, sets, Part 4's data
   pattern in §11). It is binding.
2. `docs/arquivo/plano-primeira-vez.md`: the sibling plan this one copies. It shows how a data step, a receipt and a
   data-reading explainer part fit together. §2–§4 there are the model for every data step below.
3. `web/public/explicador/4-voto.html` + `4-voto.js`: the only part that reads data (`DEFER_BOOT`, `loadFacts`, the
   no-data ending). **Every new explainer that shows a number is built like this one.**
4. `web/public/explicador/2-governo.2.js` and `3-lei.js`: the `FACTS` chip pattern (a fact + its source) and the
   two existing parts this series overlaps with (see §2.4).
5. `web/public/explicador/engine.js` (`setup`, `phase`, `cap`, `addSeg`, `rest`, step mode) and `sets.js`.
6. `tools/primeira-vez.mjs`, `tools/lib/official.mjs` (`download`, `fetchOrKept`, `keepRaw`, `writeOut`),
   `tools/lib/steps.mjs`, `tools/budget.mjs`, `tools/glossary.mjs` (it already reads a SharePoint rich-text field).
7. `docs/fontes.md` §1 (the admission test for a new source) and §6 (licences).

**House rules that apply to this work** (from earlier decisions with the owner):

- Work on your own branch, made with plain `git checkout -b explicadores-dinheiro` in `c:\repos\relator`. **Never a
  worktree.** Commit per phase (§8). Do not push or open a PR unless asked.
- **Automation only.** Every number that can change (a rate, a bracket, an age, a date, a minister's name) comes from an
  official page read by a pipeline step with a fixed rule. Nothing is typed by hand. If a page changes shape, the step
  stops and the site keeps the last good file.
- **Stable law may be quoted as a `FACTS` chip**, as parts 1–3 already do: Constitution articles that do not change year
  to year, with the article in the chip. A *number* from the Constitution (116, 230, 5 years) may stay typed, as in
  Part 2. A number from a yearly law (tax rate, IAS, retirement age) may not.
- **Docs are updated in the same work** (§7). A phase is not done until its docs are.
- **Art and motion** go through Lumi (`subagent_type: lumi`), assigned only the files of the part being drawn plus the
  new entries in `sets.js` / `art.js`. Sets live only in `sets.js`. Never paste set markup into a part.
- **Never dust, never camera parallax, never light patches on the floor.** Ambient life is real things moving (birds,
  clouds, a clock's hand, steam, a flag).
- **Step mode:** one tap = one logical action. Every segment ends with `rest()`. Scrolling back rewinds it.
- **A new file in `web/public/`** needs `ng serve` restarted. Otherwise the explainer freezes, because `index.html` is
  served in place of the missing JS.
- **No QA harness passes** (scanners, filmstrips, playtester runs). The owner tests. Do take a screenshot at phone width
  (390 px) and PC width (1280 px) of each phase before reporting, and fix what is visibly broken.
- **No leftovers.** Fix cheap known gaps before reporting. Never hand back a "still to do" list you could have done.
- Post a short progress line at each step of long work.
- Neutral, no editorial voice. No party colour on a real person. No "good/bad" verdict on any measure.

**Commands** (repo root `c:\repos\relator`):

```bash
node tools/<step>.mjs                 # run one data step
npm test                              # node --test "tools/test/*.test.mjs"
npm --prefix web start                # ng serve; the explainer is at /explicador/
npm run data                          # the whole daily pipeline (tools/run.mjs). Locally it drops history.json; don't commit that.
```

---

## 1. The seven explainers

### 1.1 Reading order (how the series index lists them)

| # | Title (PT) | The question it answers | Its «O teu número» |
|---|---|---|---|
| D1 | **Quem é o Governo** | Who are they, what does each ministry do, how did they get there? | The real ministers today, each opening to its ministry's contracts |
| D2 | **O Orçamento** | Where the State's money comes from, where it goes, how it is voted | "Of every €100 the State spends", by area, for the current budget |
| D3 | **Como funciona o IRS** | Do I lose money if I move up a bracket? | Your bracket, marginal rate and effective rate |
| D4 | **O teu salário** | Why is net so much lower than gross? | Gross → Social Security → IRS → net, plus the employer's real cost |
| D5 | **A reforma** | When can I retire, and what does leaving early cost? | Your legal retirement age (for the years already fixed) and the early-exit cut |
| D6 | **Comprar casa** | What do I really pay on the day, and what help is there? | Cash needed on day one: IMT + Selo, with and without the young-buyer exemption |
| D7 | **Quem vigia** | Who can stop the people in power, and what can I do myself? | The citizen's tools (petition, citizens' bill, Provedor), each with its threshold and official link |

The series lives next to the Parliament series, not inside it. The parts are not about how Parliament works, and the
engine already prints «Parte n» (see §2.3).

### 1.2 Build order (different from reading order)

**Phase 0** (foundation) → **D3 IRS** → **D4 Salário** → **D2 Orçamento** → **D1 Governo** → **D5 Reforma** → **D6 Casa** → **D7 Quem vigia**.

Why this order:

- D3 has the cleanest source (one Portal das Finanças page, verified 16-11-2026) and introduces the bucket mechanic that
  D4 and D6 reuse (IMT is progressive like IRS).
- D4 is mostly D3's data plus Social Security rates.
- D2 reuses the existing `budget.json` and only adds revenue.
- D1 needs a new source and a new set (the long Council table).
- D5 and D6 depend on sources that are not verified yet (§3). If one fails admission, its explainer is built without
  that number (the no-data rule), not delayed.
- D7 is mostly Constitution facts and reuses the most existing art.

---

## 2. Shared design (applies to all seven)

### 2.1 Format

- Pontos style, `design-explicador.md` without exception. Dots with faces, no outlines, two tones, an ink ground shadow,
  no text in the art (labels are engine `<text>`).
- **12–16 steps** per explainer, in 4–6 phases. The "aha" step lands around the middle, never at the end.
- **One carried object per explainer**, which is the transition between scenes (the bible's rule): D3 the coins, D4 the
  payslip, D2 the euro coin, D1 the PM's folder, D5 the contribution card, D6 the house key, D7 the law sheet.
- **The cast:** the reader's grey dot (`char-cit`, warm grey `#C3BAA8`, «tu») is the protagonist of D3–D6. Voters a/b/c
  are the second people (a colleague, a partner, a parent). Fixed people keep their fixed colours (PR graphite, PAR stone).
- Captions are our words and **carry no fact** («A primeira fatia enche.» «Só esta parte paga mais.»). Every fact sits in
  a `fonte` chip: the official text, its source, «Verificado a <fetchedAt>».
- Phone first; on PC the captions sit in the left column, as in parts 1–4. With reduced motion, every step lands in a
  complete end state.

### 2.2 «O teu número» (the end block)

Every explainer ends with the closing board (no text in the art), then an **HTML end block** below it. This is the same
place as Part 4's «Achas que já sabes?», and it holds the reader's own result.

- **One shared file:** `web/public/explicador/contas.js`. It holds pure functions only, no DOM, so it can be tested with
  `node:test`. It exports through `if (typeof module !== 'undefined') module.exports = CONTAS; else window.CONTAS = CONTAS;`.
  Functions: `irs(t, {coletavel, conjunto})`, `salario(t, {bruto, meses, conjunto})`, `imt(t, {preco, hpp, jovem})`,
  `idadeReforma(t, {nascimento, anosDescontos})`, `porCem(budget, year)`. `t` is the published data file. **No rate or
  limit is ever inside `contas.js`.**
- **One shared view:** `web/public/explicador/numero.js` + styles in `engine.css`. It renders input rows (number fields,
  a toggle or two), the result as big numbers + few words, and one grey line saying what was left out and linking to the
  official simulator. Restyle from the site's own card CSS (`.feat` pattern); **no new visual language.**
- **Results update live** as you type. Nothing is sent anywhere; no analytics event carries a value. Inputs may be kept
  in `sessionStorage` (wrapped in try/catch) so D4 can open with D3's income already filled in.
- **Honesty line** (grey, never a yellow warning box): «Conta simplificada. A simulação oficial está no Portal das
  Finanças →» (or Segurança Social Direta, depending on the explainer).
- **No data → no calculator.** If the data file is missing or a needed key is missing, the end block shows only the
  official links and the line «Os dados oficiais não estão disponíveis agora.» Never a guessed default.
- After the calculator: «Próximo: <next explainer> →» and «Ver outra vez».

### 2.3 Series shell (Phase 0 work)

- **Files:** `web/public/explicador/d1-governo.html/.js` … `d7-vigia.html/.js`. Part-local symbols are prefixed `d1-` …
  `d7-` (as Part 3 uses `p3-*`).
- **Series index:** `web/public/explicador/dinheiro.html`. Copy `index.html`'s structure (cards `a.part`, each with a
  small looping SMIL scene, no timeline). Title «O teu dinheiro e o Estado», kicker «Sete histórias curtas».
- **Engine label.** `engine.js` prints `Parte ${PART.n}` in the strip (line ≈199) and the phase card (≈226), and its header
  comment says "Como funciona o Parlamento". Add an optional `setup({ …, series: 'O teu dinheiro', n: 3 })`. When
  `series` is set, both labels read `${series} · ${n}`. Parts 1–4 pass nothing, so they are unchanged byte for byte. Check
  with a quick look at parts 1–4 after the change.
- **Home page.** `home-explainer.component.ts` reads `a.part` from `/explicador/index.html` only, so the new series does not
  leak into it. Add one quiet link under the Parliament cards: «O teu dinheiro e o Estado: sete histórias →» to
  `/explicador/dinheiro.html`. Use the same markup and class as the existing links there. No second card grid.
- **Cross-links into the site** (each end block, as a text link, never a button): D2 → `/orcamento` and
  `/orcamento/area/:code`; D1 → `/contratos?…ministerios` (use the existing `ministerios` redirect in `app.routes.ts`);
  D2 and D3 → `/financas`; D7 → `/leis`, `/em-discussao`.

### 2.4 What is already explained (link, don't repeat)

| Already in | What | The new explainer does |
|---|---|---|
| Part 2 «Quem governa» | PR elected; PM appointed; ministers proposed by the PM; the programme; confidence and censure; the budget voted down in 2021; dissolution (2021, 2023, 2025); caretaker government | D1 recaps in **one** step and links «Ver a Parte 2». D1 is about the **real** Government today. |
| Part 3 «Uma lei» | Generalidade, especialidade, final global vote; veto and override; the TC's preventive check; decretos-lei; apreciação parlamentar | D2 reuses the road (the budget is a law) in 2–3 steps. D7 recaps veto + TC in one step and links «Ver a Parte 3». |
| Part 4 «Como se vota» | registration, documents, hours, early voting | Nothing. |

### 2.5 New art and sets (requested from Lumi, per explainer)

Shared new things go into `sets.js` / `art.js`. Part-only things are `d#-*` symbols in the part.

| Thing | Where | Used by |
|---|---|---|
| `prop-coin` (a euro coin, two tones, no text) and `prop-coin-stack` | `art.js` | D2, D3, D4, D6 |
| `SETS.buckets(parent, n, o)`: a row of n glass vessels of growing size on a shelf, each with a liquid level the part sets (`{ g, fill(i, 0..1) }`), overflow spout to the next | `sets.js` | D3, D6 (IMT) |
| `SETS.pipes(parent, o)`: a vault in the middle, pipes in on the left and out on the right, each pipe's **width read from a number** (`{ set(i, w) }`) | `sets.js` | D2, D4 |
| `prop-payslip` (paper with bars, no text) | `art.js` | D4 |
| `SETS.office(parent, o)`: an indoor desk scene (wall, window, desk, lamp), the reader's workplace | `sets.js` | D3, D4, D6 |
| `bld-conselho-long`: the Council room with a **long** table, chair count from data; the camera pans along it | `art.js` (+ `SETS.conselhoInside` reused) | D1 |
| `bld-tc` (Palácio Ratton, Tribunal Constitucional), `bld-tcontas` (Tribunal de Contas) | `art.js`, same building grammar as `bld-belem` | D7 |
| `SETS.road(parent, o)`: a long road with a finish-line arch that moves (`{ setLine(x) }`) | `sets.js` | D5 |
| `prop-house` (small house, door, dot windows), `prop-key` | `art.js` | D6 |

New phase backgrounds: use only the existing seven tones (`design-explicador.md` §1). Add rows to that table with the
new phase names.

---

## 3. Phase 0: sources and data (≈ 3 days)

### 3.1 Sources: what is verified, what is not

Each source must pass the admission test in `fontes.md` §1 (found, fetched and read with no person, joined only on an
official key) **measured, not assumed**. Status on 16-11-2026:

| id | Page | Gives | Status |
|---|---|---|---|
| `at-cirs-68` | `https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs68.aspx` | IRS brackets: limits, normal rate, average rate | **Verified 16-11**: HTTP 200, server-rendered SharePoint, table readable (first limit «Até 8 342») |
| `at-cirs-12b` | `…/cirs_rep/Pages/irs12b.aspx` | IRS Jovem: age (35), years (10), exemption % by year (100/75/50/25), cap «55 vezes o valor do IAS» | **Verified 16-11** (text readable) |
| `at-cimt-17` | `…/codigos_tributarios/cimt/Pages/cimt17.aspx` | IMT tables: own permanent home, other homes, young buyer (with the 0 rate up to the limit) | **Verified 16-11**: readable, three tables, normal + average columns |
| `at-cirs-25`, `at-cirs-69`, `at-cirs-70` | same site, `irs25.aspx` / `irs69.aspx` / `irs70.aspx` | Specific deduction (cat. A), joint-filing quotient, mínimo de existência | Not checked. Same site and same shape as above, so likely fine |
| `at-cimt-young` | the CIMT article with the young-buyer exemption (find it from the CIMT index page on the same site) | Age, first home, price ceiling | Not checked |
| `at-tgis` | Imposto do Selo general table, verba 1.1 (same site, `codigos_tributarios/selo`) | Selo rate on buying property | Not checked |
| `ias` | The yearly IAS value (Portaria). Candidates: seg-social.pt IAS page; the AT's own pages | IAS in euros | Not checked. **Many limits are multiples of the IAS, so this is required for D3/D4** |
| `ss-taxas` | seg-social.pt contribution rates page (trabalhadores por conta de outrem) | Worker rate, employer rate (general regime) | Not checked |
| `ss-idade` | seg-social.pt «idade normal de acesso à pensão» page (or the yearly Portaria on DRE) | Legal age per year (only the years already fixed), sustainability factor | Not checked |
| `ss-antecipada` | seg-social.pt early-retirement page | The cut per month early, long-career rule (months off per year over 40) | Not checked |
| `gov-composicao` | `https://portugal.gov.pt/pt/gc25/governo/composicao` (the bare `www.` host answers 307 to this) | Government name, PM, every minister with title and ministry | **Reachable 16-11** (HTTP 200, titles «Ministro de Estado…» in the HTML). Parse rule not written yet. Note: `gc25` is the Government's number in the path. A new Government changes the path, so find the path from the site's home page link, not a constant |
| `eo-receita` | dados.gov.pt dataset `60d9d7b907819038b62a5fc3` «Conta Geral do Estado – Receita por classificação económica» (Entidade Orçamental) | Revenue by type (IRS, IVA, IRC, contributions…) of a closed year | **Found 16-11** through the dados.gov.pt API. Same publisher and pattern as `budget.mjs`'s spending files |
| `eo-receita-oe` | an «Orçamento do Estado – Receita…» dataset (budgeted revenue) | Revenue of the current budget | **Not found** in one search. If it does not exist, D2 shows revenue for the last closed year and says which year |
| `garantia` | DL 44/2024 (State guarantee for young buyers): DRE, or Banco de Portugal's Portal do Cliente Bancário | Age, % guaranteed, end date | Not checked. DRE is a script-heavy site, so it may fail admission. **If it fails, D6 shows the guarantee as a concept with the official link and no date or %** |
| `bdp-ltv` | Banco de Portugal macroprudential measure page | Max loan-to-value (90% own home) | Not checked. Same fallback as above |
| `crp` | The Constitution (already cited as `CRP` in `engine.js`) | D1/D7 structure facts | In use. Typed `FACTS` chips with the article, as in parts 1–3 |
| `ar-peticoes`, `ar-ilc` | parlamento.pt pages on petitions and citizens' legislative initiatives | Signature thresholds | Not checked. Thresholds are in Lei 43/90 and Lei 17/2003, which do change. Read them from a page, or show the tool without the number |

**First task of Phase 0:** check every "Not checked" row. For each one, record in `fontes.md`: the URL, HTTP status,
whether the text is in the HTML without scripts, the robots.txt line, the licence shown, and the rule. A source that
fails is **dropped**. The explainer that needed it uses the no-data fallback written in its section below. Do not
invent a replacement source a person would have to maintain.

### 3.2 Data steps

Three new steps, one extended. They follow `primeira-vez.mjs` exactly: pure parsers in `tools/lib/<name>.mjs`, the step in
`tools/<name>.mjs`, receipts through `keepRaw`, output through `writeOut`, an entry in `tools/lib/steps.mjs`
(not `required`), and tests in `tools/test/<name>.test.mjs` on invented pages of the same shape.

| Step | Output | Reads | Notes |
|---|---|---|---|
| `tools/impostos.mjs` | `web/public/data/impostos.json` | `at-cirs-68`, `-12b`, `-25`, `-69`, `-70`, `at-cimt-17`, `at-cimt-young`, `at-tgis`, `ias` | One per-host gap of 1 s is enough (check `GAP_MS_BY_HOST`). Strip `U+200B` and `&#160;` before matching (both appear in the pages) |
| `tools/seguranca-social.mjs` | `web/public/data/seguranca-social.json` | `ss-taxas`, `ss-idade`, `ss-antecipada` | |
| `tools/governo.mjs` | `web/public/data/governo.json` | `gov-composicao` | |
| `tools/budget.mjs` (extend) | `budget.json` gains `revenue` | `eo-receita` (+ `eo-receita-oe` if found) | Follow the file's own pattern for the spending datasets: pin the dataset id, pick the file by name pattern, read by a fixed rule |

**Self-checks that make a stop loud** (all exit 1 and write nothing):

- **IRS:** recompute the average-rate column from the limits and the normal rates. The tax at the top of bracket *k*
  divided by that limit must match the page's «Média» value within 0.002. This catches a misread table without any typed
  value. Also stop if: the bracket count changes, the limits are not strictly increasing, or a rate is outside 0–60%.
- **IMT:** the same average-rate recomputation for each of its tables. Also stop if the young table's first rate is not 0.
- **IRS Jovem:** the four percentages read must be decreasing and the year ranges must cover 1–10 without a gap.
- **Social Security:** rates between 0 and 40%. The legal age must come with a year, and the years must be consecutive.
- **Government:** at least 1 PM and 8 ministers. Every minister must have a title starting `Ministr` and a non-empty
  name. Stop if the count changes by more than half compared with the published file. A new Government is a real
  change, so publish it but flag it in the run log, as the glossary's term drop does.
- **Revenue:** the categories must sum to the file's total within €1 million.

### 3.3 Data shapes (all values carry `src`, as `budget.json` does)

```jsonc
// impostos.json
{
  "generatedAt": "…", "sources": [ /* receipts */ ],
  "ano": 2026,                                   // the year the AT page states for the table, read from the page, never from the clock
  "ias": { "value": 537.13, "src": {…} },        // example value; read it
  "irs": {
    "escaloes": [ { "ate": 8342, "normal": 12.5, "media": 12.5 }, …, { "ate": null, "normal": 48 } ],
    "deducaoEspecifica": { "value": …, "text": "…", "src": {…} },
    "quociente": { "conjunto": 2, "text": "…", "src": {…} },
    "minimoExistencia": { "value": …, "text": "…", "src": {…} },
    "jovem": { "idadeMax": 35, "anos": [ { "de": 1, "ate": 1, "pct": 100 }, … ], "tetoIas": 55, "text": "…", "src": {…} }
  },
  "imt": { "hpp": [ … ], "outros": [ … ], "jovem": { "tabela": [ … ], "idadeMax": …, "teto": …, "src": {…} } },
  "selo": { "aquisicao": 0.8, "src": {…} }
}
```

`seguranca-social.json`: `{ taxas: { trabalhador, empregador }, idade: [ { ano, anos, meses } ], fatorSustentabilidade:
{ ano, pct }, antecipada: { pctPorMes, carreiraLonga: { anosMin, mesesPorAno } } }`, each with `text` + `src`.

`governo.json`: `{ nome: "XXV Governo Constitucional", url, pm: { nome, titulo }, ministros: [ { nome, titulo, ministerio,
url } ] }`. **The `ministerio` string must be joined to the Contratos screen's ministry list only on an official key**
(`fontes.md` rule). If no shared key exists, D1 links each minister to its own page on portugal.gov.pt and **does not**
deep-link into Contratos. Do not build a hand-made name→NIF map.

### 3.4 Engine and shell work in Phase 0

- `engine.js`: the optional `series` label (§2.3).
- `contas.js` + `tools/test/contas.test.mjs`: the five functions, tested against the data's own average-rate column
  (`irs(t, {coletavel: limit_k})` must equal `limit_k × media_k`). Also test the joint-filing split, the mínimo de
  existência floor, the IMT young exemption, and the retirement age for each published year.
- `numero.js` + the `engine.css` additions.
- `dinheiro.html` with seven cards. A card whose part is not built yet shows «Em breve» and no link. Remove that state
  as each part ships.
- The home link (§2.3).

**Done when:** the three new JSON files publish from `npm run data`, `npm test` is green, `dinheiro.html` loads, and
parts 1–4 are unchanged (open each one and step through phase 1).

---

## 4. The explainers, one by one

Each section has: the hook, the phases, the steps (one line = one tap), the data the art reads, the end block, and the
fallback when there is no data. Steps marked **★** are the aha. Captions in «» are examples of tone, not final copy.

### D3. Como funciona o IRS (build first)

**Hook:** «Se subir de escalão, perco dinheiro?» The answer is no, and the explainer *shows* it.
**Carried object:** a stream of coins.

| Phase | Bg | Icon |
|---|---|---|
| O salário | cream | `prop-coin` |
| O que conta | sand | `prop-payslip` |
| Os escalões | sky | d3 bucket icon |
| A taxa média | sage | d3 meter icon |
| Fim do ano | lilac | `prop-calendar` |

| # | On stage | Fact chip (data key) |
|---|---|---|
| 1 | Your dot at the office desk. A year of salary arrives as 14 small coin drops (the 14 payments). | |
| 2 | Each month a few coins are lifted off before they reach you: the **retenção**, an advance. | «Retenção na fonte» (glossary text, if present) |
| 3 | The coins pile up for the year. A slice is taken off the top before tax looks at it: the specific deduction. What remains is the **rendimento coletável**. | `irs.deducaoEspecifica` |
| 4 | **The row of buckets appears**, one per bracket, sized by the bracket's width. The count comes from data (9 today). | `irs.escaloes` (the page) |
| 5 | The coins pour into bucket 1. It fills to its limit. | first limit |
| 6 | It **overflows** into bucket 2, then 3. Each bucket gets its rate label as it fills. | normal rates |
| 7 ★ | A second dot (voter a) earns **one coin more** and crosses into the next bucket. Only that one coin gets the higher rate; zoom on it. The rest of the salary does not move. Your dot: `wow`. | |
| 8 | Two meters side by side: **taxa marginal** (the last coin's rate) vs **taxa média** (the whole). The second is always lower. | `irs.escaloes[k].media` |
| 9 | Below a floor, no tax at all: the bottom bucket is shown as covered. | `irs.minimoExistencia` |
| 10 | A couple filing jointly: their total is split in two, each half runs through the buckets, and the result is doubled. Fewer coins reach the high buckets. | `irs.quociente` |
| 11 | Deductions: health, school and housing receipts (invoices with NIF) come off the tax at the end, as coins coming back. | (stable concept; no number shown) |
| 12 | Year end: the year's advance (step 2) is set against the real bill. More withheld means coins back (refund); less means a bill. | |
| 13 | **IRS Jovem:** a young dot's coins carry a shield. 100% the first year, then 75, 50, 25: the shield thins over 10 years. | `irs.jovem` |
| 14 | Who sets the buckets: the Orçamento (the State's law each year) moves the limits and the rates. A thread to D2. | |

**Art reads data:** bucket count and relative sizes (limits), the rate labels, IRS Jovem's percentages and years. If
the table changes, the art changes the next morning.

**«O teu número»:** inputs: yearly gross income (cat. A), «Tributação conjunta» toggle, «Tenho até N anos e estou nos
primeiros 10 anos de trabalho» toggle with N from data, plus the year of work 1–10 when on. Outputs: rendimento
coletável, bracket number, marginal rate, IRS for the year, effective rate, and a mini bucket strip with yours filled.
Honesty line: «Sem deduções à coleta nem dependentes. A simulação oficial está no Portal das Finanças →».
**No data:** buckets drawn without labels and the official links. The step-7 "one coin more" story still works without
numbers.

### D4. O teu salário (bruto → líquido)

**Hook:** «O contrato diz um número. A conta recebe outro. Porquê?»
**Carried object:** the payslip, travelling on a belt through gates.

| Phase | Bg | Icon |
|---|---|---|
| O bruto | cream | `prop-payslip` |
| Segurança Social | sky | d4 shield icon |
| IRS | sand | `prop-coin` |
| O que a empresa paga | sage | d4 building icon |
| Para onde vai | blush | `SETS.pipes` mini |

| # | On stage | Fact chip |
|---|---|---|
| 1 | The employer (a party-neutral dot, voter c) hands your dot a payslip: the gross bar, full length. | |
| 2 | Gate 1: Social Security. A slice of the bar drops into a box. | `taxas.trabalhador` |
| 3 | What that box pays for: sickness, unemployment, parenthood, pension (icons pop around it). | stable concept |
| 4 | Gate 2: IRS retention, the advance from D3. Another slice drops. | link to D3 |
| 5 | What is left reaches your hands: the **net**. Your dot: `wow`, then a smile. | |
| 6 ★ | **The hidden gate.** Camera pulls back: before the payslip ever reached you, the employer paid another slice on top. The **real cost of you** is a longer bar than your gross. | `taxas.empregador` |
| 7 | The three bars side by side: what the company pays · your gross · your net. | |
| 8 | The Social Security box tips into a pipe. It flows to today's pensioners, right now (pay-as-you-go). A thread to D5. | stable concept |
| 9 | The IRS slice flows into the State's vault. A thread to D2. | |
| 10 | 14 payments: two months a year (holiday and Christmas) the belt runs twice. | stable concept |

**«O teu número»:** inputs: monthly gross, 14 or 12 payments, joint filing. Outputs: a waterfall (employer cost →
gross → Social Security → IRS → net), monthly and yearly. IRS is **the year's real tax ÷ payments, not the retention
table**. Say so in the honesty line: «O IRS mostrado é o do ano, dividido pelos meses. A retenção mensal segue outra
tabela e acerta-se na declaração.» Pre-filled from D3 through `sessionStorage` if present.
**No data:** bars without proportions, and the links to the seg-social.pt and AT simulators.

### D2. O Orçamento

**Hook:** «Todos os outubros fala-se do Orçamento. O que é, e porque pode deitar um Governo abaixo?»
**Carried object:** one euro coin, followed from your payslip into the vault and out into a hospital.

| Phase | Bg | Icon |
|---|---|---|
| De onde vem | cream | `SETS.pipes` in |
| Para onde vai | sage | `SETS.pipes` out |
| A conta certa? | sand | d2 scale icon |
| Como se aprova | sky | `bld-ar` |
| Este ano | lilac | `prop-paper` |

| # | On stage | Fact chip / data |
|---|---|---|
| 1 | The vault in the middle, empty. | |
| 2 | Pipes in, one by one, **width = the real share of revenue**: IRS, IVA, IRC, social contributions, other. Your coin comes down the IRS pipe. | `budget.revenue` (year shown) |
| 3 | IVA is the widest: every coffee pays it. A coffee cup tips a coin in. | same |
| 4 | Pipes out, **width = the real share of spending by area**: the ten areas of `budget.json`. | `budget.years[current].plan.byArea` |
| 5 ★ | Your coin is followed out: it splits across the pipes in the same proportions. «O teu euro, dividido.» | same |
| 6 | Interest on the debt: one pipe flows out of the country. | the area that holds it, from data |
| 7 | A scale: what comes in vs what goes out. Tipping to one side = surplus or deficit. | from data if the file has it, else this step is skipped |
| 8 | The Government writes the proposal (the Conselho room from Part 2, a sheet on the table). | CRP art. 161.º g), 197.º |
| 9 | The sheet walks the road from Part 3: generalidade → especialidade (many amendments fly in) → final global vote. | link «Ver a Parte 3» |
| 10 | How each party voted on the current budget: seat dots coloured by vote (from `budget.json` votes). **Real parties here, so label only, no party colours on the art; the vote colours carry it.** | `budget.years[…].vote` |
| 11 | Voted down? The Government does not fall by rule, but the President may dissolve (2021). One step, linking Part 2. | existing `oe2` fact |
| 12 | During the year, the money is spent month by month: a progress bar fills (execution, from `budget.json` by month). | by-month data |
| 13 | Then the Conta Geral do Estado: what was really spent, checked by the Tribunal de Contas. A thread to D7. | `accounts` in `budget.json` |

**«O teu número»:** «De cada 100 € que o Estado gasta» — ten rows with bars, the current budget year (auto-reveal: bars
rise when seen). Optional input: «O teu IRS do ano» (pre-filled from D3) → the same ten rows in euros, with the line
«Se o teu IRS se dividisse como a despesa. Na verdade, os impostos não têm destino marcado.» Each row links to
`/orcamento/area/:code`.
**No data:** pipes of equal width, the road steps only, and a link to `/orcamento`.

### D1. Quem é o Governo

**Hook:** «Votaste para o Parlamento. Então quem são estas pessoas que governam, e quem as escolheu?»
**Carried object:** the PM's folder (the programme).

| Phase | Bg | Icon |
|---|---|---|
| Como chegaram | blush | `bld-belem` |
| A mesa | sage | `bld-conselho-long` |
| Quem faz o quê | sand | `char-min` |
| Como respondem | sky | `bld-ar` |

| # | On stage | Fact chip / data |
|---|---|---|
| 1 | Recap in one step: the election → Belém → the PM is appointed. «Viste isto na Parte 2.» | link |
| 2 | The PM's dot walks into the Council room carrying the folder. The room title comes from data («XXV Governo Constitucional»). | `governo.nome` |
| 3 | The long table: **one chair per minister from data**. Chairs pop along it with a stagger. | `ministros.length` |
| 4 | The ministers arrive and sit. Each is a neutral dot (one fixed "Government" stone colour, **never a party colour**) with their title as an engine label. On phones the camera pans along the table; on PC it fits. | `ministros[].titulo` |
| 5 ★ | Tap-through of 3–4 ministries: a minister stands and a small icon of what the ministry runs pops (hospital, school, road, court). **Which ministries are shown is a rule, not a choice**: the first four in the page's own order. The icon is matched by a fixed word list on the title (`Saúde` → hospital, `Educação` → school…). An unmatched title gets no icon. | `ministros[]` |
| 6 | Ministers of State: a small crown-less badge (a star) on those whose title starts «Ministr(o\|a) de Estado». | title rule |
| 7 | Secretaries of State: many small dots behind each minister. Only if the page lists them with a readable rule; otherwise this step is dropped. | `secretarios` (optional) |
| 8 | The Government meets every week here. Decretos-lei leave the room (link Part 3's `decreto` fact). | CRP art. 198.º, 200.º |
| 9 | The Government answers to Parliament: the room's door opens onto the hemicycle. Question time, censure (one step, link Part 2). | CRP art. 190.º |
| 10 | It spends the Orçamento: a thread to D2. Each minister holds a coin. | |

**«O teu número»:** the real list: PM + every minister, title and name, each row opening in place to the official page
link (and to Contratos only if the key join from §3.3 exists). Header: the Government's name and the date read from the
page if present. No photos, no party names.
**No data:** the room with five chairs (the existing `bld-conselho`), no names, and a link to portugal.gov.pt.

### D5. A reforma

**Hook:** «Quando me posso reformar? E se sair mais cedo, quanto perco?»
**Carried object:** your contribution card, filling with stamps over the years.

| Phase | Bg | Icon |
|---|---|---|
| Quem paga | sky | `SETS.pipes` mini |
| A meta | cream | d5 arch icon |
| Mais cedo? | blush | d5 stairs icon |
| Carreiras longas | sage | `prop-card-file` |

| # | On stage | Fact chip / data |
|---|---|---|
| 1 | Your dot works; each year a stamp lands on your card (from D4's Social Security slice). | link D4 |
| 2 | Today's workers' coins flow straight to today's pensioners (a grandparent dot). Pay-as-you-go. | stable concept |
| 3 | The road: your dot walks toward a finish arch labelled with the legal age. | `idade[current]` |
| 4 ★ | Next year, the arch slides a little further: **only the years already fixed by law**, one slide per year in the data (two today). After the last known year the road fades into fog: «Ainda não está fixado.» | `idade[]` |
| 5 | Why it moves: life expectancy at 65 (INE). One chip. | `ss-idade` text |
| 6 | Which year counts: the year the pension **starts**, not the year you stop. Two calendars. | `ss-idade` text, if the page says it |
| 7 | Leaving early: your dot steps off before the arch, and the pension bar shrinks month by month. | `antecipada.pctPorMes` |
| 8 | Plus the sustainability factor, in the cases where it applies: one more cut. | `fatorSustentabilidade` |
| 9 | Long careers: a dot with a full card (40+ years) finds the arch comes **toward** it. | `antecipada.carreiraLonga` |
| 10 | How much you will get depends on your record: a link to Segurança Social Direta's simulator. | |

**«O teu número»:** inputs: date of birth, years of contributions. Outputs: the legal age for each published year;
the personal age with the long-career reduction; «Se saíres N meses antes: −X% por mês» from data. If the reader's
65th birthday falls after the last fixed year: «A tua idade ainda não está fixada. Hoje é <last>.»
**No data:** the road with an unlabelled arch, steps 1–2 and 10 only, plus the official link.

### D6. Comprar casa

**Hook:** «A casa custa X. Quanto pagas mesmo no dia?»
**Carried object:** the house key.

| Phase | Bg | Icon |
|---|---|---|
| O preço não é tudo | cream | `prop-house` |
| O IMT | sand | `SETS.buckets` mini |
| Se tens até 35 | sage | `prop-key` |
| O banco | sky | d6 bank icon |

| # | On stage | Fact chip / data |
|---|---|---|
| 1 | A house with a price tag (an illustrative number; it is the reader's own in the end block). | |
| 2 | Layers peel off around it: IMT, Imposto do Selo, the deed and registration. | |
| 3 | IMT is progressive, like the IRS: **the D3 buckets come back**, with IMT's own count and limits. | `imt.hpp` |
| 4 | Own permanent home vs second home: two bucket rows; the second fills faster. | `imt.outros` |
| 5 | Selo: one flat slice. | `selo.aquisicao` |
| 6 ★ | A young dot (age within the data's limit, first home): the IMT and Selo layers **vanish** up to the ceiling. Above it, only the part above pays. | `imt.jovem` |
| 7 | The bank: it lends most of the price, not all. A gap appears under the house. | `bdp-ltv`, or a concept-only step if the source failed |
| 8 | The State's guarantee: a State dot stands under the gap as guarantor. | `garantia`, or concept + link with no % or date |
| 9 | The catch: the bank still checks your income. A desk, a nod, or a shake. | |
| 10 | The deadline: a calendar with the end date **from data**. If the data has no date, the step is not shown. | `garantia.ate` |

**«O teu número»:** inputs: price, own permanent home yes/no, «tenho até N anos e é a minha primeira casa» (N from data).
Outputs: IMT, Selo, total taxes, and the same without the young-buyer exemption, side by side. Honesty line: «Sem
escritura, registo nem comissões do banco. Simulador oficial do IMT no Portal das Finanças →».
**No data:** layers without amounts, and the links.
**Expiry risk:** this is the explainer most tied to dated measures. Every date and limit comes from data. Nothing may
read «até 2026» in a caption.

### D7. Quem vigia

Re-scoped from "who decides what" because Part 2 already covers the President's powers and Part 3 the veto and the
preventive check. D7 is about the **checks** and **what a citizen can do**, which nothing covers yet.

**Hook:** «Quem trava quem manda? E tu, podes fazer alguma coisa?»
**Carried object:** a law sheet, then a petition sheet.

| Phase | Bg | Icon |
|---|---|---|
| Os árbitros | blush | `bld-tc` |
| O dinheiro de todos | sand | `bld-tcontas` |
| Tu | cream | `char-cit-vouch` |

| # | On stage | Fact chip (CRP or data) |
|---|---|---|
| 1 | Recap: a law can be vetoed and sent to the TC before it is signed. «Viste isto na Parte 3.» | link |
| 2 | The Tribunal Constitucional: 13 judges as dots; 10 walk in from the Parliament, 3 are chosen by those 10. | CRP art. 222.º |
| 3 | It can strike out a law already in force: a law sheet tears. | CRP art. 281.º |
| 4 | Who can ask it: a short row of dots (President, PAR, PM, Provedor, PGR, a tenth of deputies). Your grey dot is not in the row: «Tu não podes pedir diretamente. Mas…» | CRP art. 281.º n.º 2 |
| 5 | …in a court case, your question can climb to the TC: a staircase of courts. | CRP art. 280.º |
| 6 | The Tribunal de Contas: auditors' dots go through the State's receipts. Thread to D2 and to Relator's Contratos. | CRP art. 214.º |
| 7 | The Provedor de Justiça: your dot hands it a complaint, free, about any public service. | CRP art. 23.º |
| 8 ★ | **A petition:** your dot starts one, others join, and the count grows. At the thresholds (from data) a gate opens: heard in committee, then debated in the plenary. | `ar-peticoes` thresholds, or no number if the source failed |
| 9 | **A citizens' bill:** enough signatures and your idea goes onto Part 3's road as a real bill. | `ar-ilc` threshold |
| 10 | A referendum: one question, everyone votes. Some subjects are excluded (budget, taxes). | CRP art. 115.º |

**«O teu número»:** not a calculator. Four rows: Petição · Iniciativa legislativa de cidadãos · Provedor de Justiça ·
Queixa à CNE. Each has the threshold or cost from data and the official link, and opens in place. Then a link to
`/em-discussao` («O que está a ser discutido agora»).
**No data:** the same rows without the numbers.

---

## 5. Neutrality and legal care

- No caption says a measure is good or bad, too high or too low. Numbers and mechanics only.
- Real people (D1) get neutral dots and labels from data, never party colours or caricature. Real parties (D2 step 10)
  appear only through vote colours plus labels.
- The calculators are illustrations. The honesty line always links to the official simulator. No input or result is
  stored server-side or sent anywhere.
- Constitutional `FACTS` chips quote the article. Anything the agent is not certain of in the Constitution, it reads in
  the official text before writing (the D7 TC access question was flagged as contradictory in the 11-11 research: art.
  280.º vs 281.º).

---

## 6. Definition of done (per explainer)

- [ ] Data keys it needs are published by the pipeline, with receipts. Tests are green.
- [ ] `d#-*.html/.js` built with `setup({ series, n, name, phases })`, step mode, `rest()` at each segment end.
- [ ] Every number in the art and every fact chip comes from data or a CRP `FACTS` chip. `grep` the part for digits:
      any digit that is not geometry or timing must be justified.
- [ ] No-data ending works. Test it by renaming the JSON locally; restore it afterwards.
- [ ] «O teu número» works, with the honesty line and the official link.
- [ ] Screenshots of every phase at 390 px and 1280 px look finished. Reduced motion lands every step complete.
- [ ] Scrolling back rewinds cleanly through every step (scrub safety rules in the bible §7).
- [ ] Its card in `dinheiro.html` is live (no «Em breve»).
- [ ] Docs updated (§7).

---

## 7. Docs to update (in the same work as each phase)

| Doc | What changes |
|---|---|
| `docs/fontes.md` | One entry per admitted source (§3.1): URL, the parse rule word for word, the stop conditions, the licence row in §6. Dropped sources go to §5 ("left out") with the reason. |
| `docs/funcionalidades.md` | One row per explainer, plus «O teu número», each with its sources. |
| `docs/design-explicador.md` | §1 the new phase-name rows; §5 the new props and buildings; §9 the new sets (`buckets`, `pipes`, `office`, `road`, `conselho-long`); a new §12 for the series (shell, `series` label, the end block, `contas.js`). |
| `docs/design.md` | The home link and the series index, in the same section as the explainer cards. |
| `docs/arquitetura.md` | The three new steps and `budget.mjs`'s revenue. |
| `docs/fluxos/job-diario.html` (and `data-flow.html` if it lists steps) | The new steps. |
| `tools/README.md` | Each step: what it reads, what it writes, when it stops. |
| `docs/produto.md` | One line: the money series exists and why. |

---

## 8. Effort, order, commits

| Phase | What | Effort |
|---|---|---|
| 0 | Source admission + 3 steps + budget revenue + tests + `contas.js` + `numero.js` + series shell + home link + docs | ≈ 3 days |
| 1 | D3 IRS (buckets set, office set, coin) | ≈ 3 days |
| 2 | D4 Salário (pipes set, payslip) | ≈ 2 days |
| 3 | D2 Orçamento (reuses pipes + Part 3 road) | ≈ 3 days |
| 4 | D1 Governo (long Council room, data-driven chairs) | ≈ 3 days |
| 5 | D5 Reforma (road set) | ≈ 2 days |
| 6 | D6 Casa (house, key; reuses buckets) | ≈ 2–3 days |
| 7 | D7 Quem vigia (two buildings; mostly CRP facts) | ≈ 2 days |
| | **Total** | **≈ 20–21 working days** |

Each phase is its own commit on `explicadores-dinheiro` and works on its own. After phase 0 the data is published and the
index shows seven «Em breve» cards; each later phase turns one card on. The 10/10 polish passes the owner wants on the
flagship are **on top** of these numbers. Report the time actually spent per phase.

---

## 9. Risks and open points

- **Sources that fail admission** (most likely: DRE for the housing guarantee, the citizens' bill thresholds). The
  explainer ships without that number, per its no-data line. It does not wait.
- **The AT changes a page's table layout.** The average-rate self-check stops the step and the site keeps yesterday's
  file. A person updates the parser, as with every other parser.
- **The year of the tables.** In January the AT may publish the new year's table while the reader still files last
  year's return. The step reads the year from the page and the end block prints it («Tabela de 2027»). It never
  assumes the calendar year.
- **The Government changes** (new path segment `gc26`, new names). The step finds the path from the site's home page
  and flags the change. D1 follows the next morning.
- **No official key between the Government's ministries and Contratos' entities.** Then D1 does not deep-link (§3.3).
- **Open decisions for the owner** (defaults in bold; build with the default unless told otherwise):
  1. Series name: **«O teu dinheiro e o Estado»**.
  2. Home: **one quiet link under the Parliament cards**, not a second card grid.
  3. D1 ministers' colour: **one neutral stone colour for everyone**, not party colours.
  4. D7 scope: **checks + citizen tools** (as written), not a repeat of the President's powers.
