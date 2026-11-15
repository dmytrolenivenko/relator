# Dinheiro: build specification

**Version 1.1, 22 Oct 2026 (v1.0 plus the 13 text fixes and corrections of 001's builder review). For the agent that builds it.** Self-contained: you do not need the conversation that produced it.
Written by 002 (PO), reviewed and signed by 001 (verifier) on the plan it comes from ([`plano.md`](plano.md) v7 and
its triage). Where this file and the plan differ, **this file wins**; the plan holds the reasoning, this file holds the instructions.

Everything here was measured on real files unless marked **VERIFY**. Where a detail is marked VERIFY, ask 001 (the verifier) or
check the file before relying on it; never guess.

---

## 0. Read this first

### 0.1 What you are building, in one paragraph

Relator.pt has a Parliament side (live) and a money side that is one page, `/orcamento`. You are building the **Dinheiro** side: from
the public contracts of Portal BASE (and later EU funds) generate, **automatically and with a receipt on every number**, (1) the
**Barómetro**: market-wide insights, (2) **a page per company and public body** (20,003), (3) the **Agenda de contratos**: contracts
ending soon, (4) a **follow-in-your-browser** feature and embeddable charts, (5) the **Raio-X do município**. Everything is **free**;
nothing is sold; there are no accounts. The site is live for 3 testers only: new pages ship on the test site first.

### 0.2 Non-negotiables (a release that breaks one is refused)

1. **Nothing typed by hand.** Every fact comes from an official file read by a fixed rule in `tools/`. If a source changes shape the
   build **stops loudly and the live data stays as it was**. (`../produto.md` §2 rule 3.)
2. **Every number has a receipt** (`Fact<T>` + `SourceRef`: file, field, rule, SHA-256 of the exact zip). A reader must be able to
   reproduce a total from the receipt text alone (§5 R14).
3. **No claims of ours.** Counts and sums with a published rule, side by side, in the **fixed pt-PT templates of §8**. Never
   "favoured", "suspicious", "irregular", "derrapagem", "sobrecusto". Never a sentence that puts two facts in cause and effect.
4. **Neutral.** No ranking, podium, colour scale or "most/least" list of **named bodies or companies by a pattern metric** (direct-award
   share, concentration, single-bidder share, publication delay, modification rate). Lists are sorted by amount and say so.
5. **No personal data.** People are never named; the filters of §5 R4 and R15 run on every list and every JSON.
6. **No matching by name.** Joins only on official keys (NIF, `idcontrato`, `idprocedimento`, CPV code). A name is never a key.
7. **A block with no data is not drawn.** No empty boxes. No page for an entity under the minimum.
8. **Own text in pt-PT; official text word for word.** We add no gloss to an official label we cannot source.
9. **Deterministic.** Same input, same output byte for byte (§5 R16). Needed for verification.
10. **Do not invent.** If this file does not say it and the data does not show it, ask. Do not add features. Do not build anything in §13.

### 0.3 Who does what

| Role | Who | Does |
|---|---|---|
| PO | 002 | Scope, wording, priorities. Decides ambiguities not covered here (ask) |
| **Builder** | **you** | Implements, writes the fixtures, runs the gates |
| Verifier | 001 | Recomputes **every figure** independently from the raw zips with its own code, compares to the cent, checks rendering and privacy, signs each release in writing. **It does not run in production** |
| Owner | the user | Decisions of §14, licence letters, the wording review before public launch, 20 pages vs base.gov.pt by hand (gate 4) |

**Always ask 001 to verify before you call a milestone done.** A milestone is done only when 001 signs it (§10).

### 0.4 Reading order

§1 scope and order → §2 repo facts → §3 sources → §5 rules → §6 outputs → §7 the milestone you are on → §8 wording → §9 stop checks →
§10 gates → §14 open decisions (each has a default: you are never blocked).

### 0.5 Conventions to follow

- **Match the surrounding code** (comment density, naming, idiom). `tools/contracts.mjs` and `tools/lib/official.mjs` are the style
  reference for the pipeline; `web/src/app/features/budget/` and `core/contracts.service.ts` for the front end.
- **No new dependencies** in the data job (`lib/zip.mjs` and `lib/s3.mjs` exist for that reason). The web app is Angular 18, standalone
  components, plain CSS, no UI framework.
- **Tests and fixtures use synthetic data only**: invented companies and NIFs that pass the check digit, never real rows (a real row
  can carry a person's name). 001's differential check uses the real files; that is verification, not a fixture.
- **No real personal data in logs, outputs, issue text or commits.** No secrets in the repo (R2 and Cloudflare keys live in
  environment variables / GitHub secrets, `VP_*` names already exist).
- **Commits:** the user asks for them; do not push to `release`. Work on a branch off `master` (§14 D-7).

---

## 1. Scope, milestones, order

| M | Milestone | What it delivers | Depends on | Verifier gate |
|---|---|---|---|---|
| **M0** | Foundations | 0a double-count fix + receipt text; 0b live-page clean-up; 0c shared core `tools/lib/base.mjs` + `constants.mjs` + fixtures; 0d CI wiring (§11) | – | 001 signs M0 |
| **M1** | **Barómetro** | `/barometro`: B1–B4 (+ B6–B10 by CPV division) + embeddable charts (D2) | M0 | every figure recomputed by 001 |
| **M2** | **Company and body pages (v1)** | `/entidade/:nif` for 20,003 NIFs, search, links from existing lists, Como citar + JSON, analytics + feedback, privacy page, takedown, sitemap | M0, M1 core | gates 1–9 |
| **M3** | **Agenda de contratos** | `/agenda`: filterable page of contracts ending soon | M0 | 001 recomputes all rows |
| **M4** | **Follow in your browser** | "Seguir" a company or buyer, "what's new since your last visit" | M2 | privacy test (gate 8 i) |
| **M5** | **Raio-X do município** | `/municipios`, `/municipio/:nif` (308) | M0, **SIOE licence (D-1)** | 001 recomputes |
| **M6** | Menu and hub | New menu Parlamento · Dinheiro · Sobre + Vota tu button; `/dinheiro` hub | M1–M3 | rendering check |
| Later | Not specified here | Porque sem concurso (v1.1), Modificações on rows (v1.2), Concursos (v1.3), Fim previsto, fund sections, budget amendments by party, consultations, games, school pack | – | – |

**Order is fixed:** M0 → M1 → M2 → M3 → M4 → M6 → M5 (M5 earlier if D-1 is answered). Each milestone ends with 001's written sign-off.

**Window of years.** *Pages, Agenda, Raio-X:* contracts of **2025 and 2026** for totals and lists. The **Agenda reads all five yearly files**
(2022–2026) because a contract signed in 2023 can end in 2027; it shows only future ends. *Barómetro:* **displays 2024, 2025 and 2026**
(the user's "2024 is enough"); the builder may read older years for the stability statements only (D-5). Nothing is shown as a long time series.

---

## 2. Repository facts (verified 22 Oct 2026)

- Monorepo `c:\repos\relator`: `tools/` (Node 22 scripts, no dependencies), `web/` (Angular 18), `docs/`, `wrangler.jsonc`, `.github/workflows/`.
- **Data job:** `npm run data` = `node tools/run.mjs`. `run.mjs` runs each script into `.data-next/` (`VP_OUT_DIR`),
  swaps it in for `web/public/data` only if all passed. `STEPS` in `run.mjs` lists the scripts; steps with `optional: [...]` keep the
  published copy on failure and are reported in `.data-skipped.md`; an optional step that **exits with code 3** (`KEEP_PUBLISHED`) means
  "nothing new" (used by `contracts.mjs` between its monthly refreshes). Downloads are shared within a run via `VP_CACHE_DIR` (`.data-cache/`).
- **Helpers (`tools/lib/official.mjs`):** `download(url)` (5 min timeout, retries), `keepRaw(fileName, buf, meta)` → receipt (stores the raw
  copy in `web/public/data/raw/`, gitignored), `fact(value, source, field, rule)`, `citedSources`, `assertReceipts`, `writeOut(fileName, obj,
  {compact})`, `decode()` (HTML entities), `assertDecoded(text, where)`, `parseJson`, `sha256`, constants `ROOT`, `LIVE_DIR`, `OUT_DIR`, `RAW_DIR`.
  `tools/lib/zip.mjs`: `unzip(buffer)` → `[{name, data}]` (stored or deflated, no zip64).
- **Today's contracts script:** `tools/contracts.mjs` builds `web/public/data/contratos/<year>.json` for the last `YEARS = 2` years and `index.json`.
  Constants: `API = 'https://dados.gov.pt/api/1/datasets/'`, `BASE_SLUG = 'contratos-publicos-portal-base-impic-contratos-de-2012-a-2026'`,
  `CPV_SLUG = 'lista-de-codigos-e-descricoes-de-cpv-vocabulario-comum-para-os-contratos-publicos'`. It `JSON.parse`s each year (**needs ~4 GB**; the
  new builder must stream, §5 R17). Refresh is monthly (`refreshedIn`; its successor `derived.mjs` refreshes weekly since 9 Nov 2026); between refreshes it exits 3. It **does not deduplicate `idcontrato`** (bug M0a).
  Functions to reuse or move into `lib/base.mjs`: `nifOf`, `nameAfter`, `suppliersOf`, `placesOf`, `Tally`, `keepTop`, `summarise`, `RULES` (pt-PT rule texts).
- **Data is committed:** `web/public/data` (~269 files) is committed by the daily job (`deploy-prod.yml` step "Commit data"); only `raw/` is ignored.
  **The new shards are NOT committed** (user decision B, §11).
- **Receipts:** models in `web/src/app/core/models/party.models.ts` (`SourceRef {source, field, rule?}`, `Fact<T>`, `Source` with `sha256`, `fetchedAt`,
  `copiedAt`, `licence`, `url`, `page`). Front end: `core/provenance/` (`ProvenanceService.register(sources)`, `source-chip.component`, `receipt-panel.component`,
  `checked-tag.component`, `page-checked.service`). **Read how `features/budget/budget.component.ts` builds `ReceiptItem[]` and registers sources, and mirror it.**
- **Front end:** `web/src/app/app.routes.ts` (lazy `loadComponent`, titles `Relator.pt · …`), `app.component.ts` (menu array at the top; header), `core/` (services, models,
  `page-title.ts`, `text.ts`, `api-error`-style helpers), `shared/` (`copy-link`, `pick`, `switch`), `features/` per page. `ContractsService` (`core/contracts.service.ts`)
  is the pattern for loading data files: `HttpClient`, `shareReplay`, `catchError(() => of(null))`, `ProvenanceService.register(f.sources)`.
- **Hosting:** Cloudflare Workers, static assets only (`wrangler.jsonc`: `assets.directory = ./web/dist/relator-web/browser`, **`not_found_handling:
  single-page-application`**: an unknown path answers 200 with `index.html`). `tools/sitemap.mjs` runs after `ng build` and writes `sitemap.xml` from the built data.
- **Workflows:** `deploy-prod.yml` (daily 08:17 UTC + push to `release`: `npm run data`, history, commit data, `npm --prefix web ci`, `npm --prefix web run build`, `wrangler deploy`),
  `deploy-master.yml` (push to `master`: `node tools/check-flags.mjs`, build, writes `_headers` with `X-Robots-Tag: noindex`, `wrangler versions upload --preview-alias master`). **No test runner exists**
  (`tools/check-flags.mjs` is the only check): you add one (§10).
- **Live content that conflicts with the new rules (M0b):** `/orcamento` shows contract tabs "Sem concurso" (`noTenderBodies`), "Um só concorrente" (`singleBidderBodies`) and **"PME"**
  (`smeSuppliers`, plus the `sme` KPI and the "Para PME" receipt). See §7 M0b and D-6.

---

## 3. Sources

Admission test (`../fontes.md` §1): **reliable, stable, automatic, true**, each measured. Dataset ids are pinned; **never rely on a slug or a file URL** (they change). Find resources by name pattern; if zero or more than one match, **stop**.

### 3.1 Admitted for this spec

| Id | Source | Owner | Locator | Format, rhythm | Key | Licence (as dados.gov.pt states it) | Used by |
|---|---|---|---|---|---|---|---|
| `base-<year>` | **Portal BASE contracts** | IMPIC | dados.gov.pt dataset id `66d72d488ca4b7cb2de28712` (slug `BASE_SLUG`); resources named `contratos<YYYY>.zip`, one JSON (`Contratos<YYYY>.json`) per zip | zip of JSON per contract year, republished ~weekly; ids repeat across years of zips (a contract is in the zip of its year) | `idcontrato`; NIF of both sides | **"Outra (Domínio Público)"** (licence id `other-pd`, per `/api/1/datasets/licenses/`); the dataset page has no further text | M0–M5 |
| `base-mod-<year>` | **Portal BASE modifications** (`Modificações Contratuais`) | IMPIC | dataset id `668d65dbcb1b953e80198435`; resources `modcontrats<YYYY>.json` | JSON per **contract** year, weekly, 2012–2026 | `idcontrato` (100% join) | `other-pd` | M1 (B10) |
| `cpv` | **CPV list** | EU / dados.gov.pt | slug `CPV_SLUG`; one `.json` resource | JSON, static | `codigo` | stated in the dataset | M0–M5 (names of divisions and codes) |
| `sioe` | **SIOE** (public-sector entities) | DGAEP | `https://sioe.dgaep.gov.pt` (Vue app); API `https://sioeapi.dgaep.gov.pt`: anonymous login `POST /Auth/Login` (`auth_type: "public"`, key = base64 of the public application id, **both read from `/config/production.json` and the JS**); export `Entity/exportsearch`, format CSV, `universeTypeId=1`, `classId=1` = **6,309 entities** in **one request** (35 MB, ~1,450 columns) | one CSV export a month. **Paging triggers a WAF block** (001's IP was blocked after ~7 pages of 500): **never page** | `NIPC` (98.6%) | **unstated: blocked until D-1** | M1 (buyer-type cuts), M5 |
| `pt2020`, `pt2030`, `prr`, `igf`, `fts` | EU-fund and subsidy sources | AD&C, Recuperar Portugal, IGF, EU | see §3.3 | – | NIF | **PT2020 CC-BY; PT2030, PRR unstated; IGF, FTS unverified** | **Later (not M0–M5)** |

### 3.2 How to read BASE (confirmed)

- Discover the zips through the dataset API (`dataset(slug)` in `contracts.mjs`), pick resources whose URL matches `/contratos(\d{4})\.zip$/i`, newest first; **skip a brand-new year that is published empty**; stop if no zips.
- `unzip()` → exactly one `.json` file, else **stop**. Contents: an array of contract objects; a non-array or empty array (except a new year) **stops**.
- Keep every zip's receipt with `keepRaw(...)`: `{ id: 'base-<year>', name: 'dados.gov.pt · <title>', page, url, licence }` plus the **resource's own publication date `publishedAt` read from the API (`last_modified` of that resource)** (R18).
- **Years to download:** all five, 2022–2026 (the Agenda needs them); the pages and Raio-X use 2025+2026 only.
- **Late publication:** a past year keeps growing for about a year (p90 lag 111 days), so a rebuild changes past years slightly. This is expected (§9).

### 3.3 Later sources (do not build now; recorded so the schema leaves room)

| Source | Locator | Notes |
|---|---|---|
| PT2020 (closed) | dataset `60255885454ae3372d0acac7` | CC-BY, final since 31 Mar 2026; operations file 23 columns, 165,179 operations; split by `Percentagem Beneficiário`; **the most stable source we have** |
| PT2030 | dataset `672265cd9e435b9467b89ded` | monthly xlsx; key `Nif Beneficiário`, 100% valid; licence unstated |
| PRR | datasets `6717dca11b0eaad60ac5008f`, `6717dcff1b0eaad60ac50090` | count the **final beneficiary** only; **total not reconciled** (~€24.5bn vs ~€22bn); licence unstated |
| IGF subsidies | organisation `inspecao-geral-de-financas-autoridade-de-auditoria` | self-reported; last and flagged, or skipped |
| EU FTS | `https://ec.europa.eu/budget/financial-transparency-system/download/<year>_FTS_dataset_en.csv` (2019–2025; 2026 is 404) | 39 columns; **windows-1252**, BOM on 2019–24 only; NIF in "VAT number" or "Main registration number"; exclude ERDF/ESF/RRF lines; 1.5% of pages |
| BASE announcements | dataset `66d72fbc58cd7a63dae28712` | open tenders only (no outcomes); joins ~69% on `nAnuncio` / `IdIncm` |
| TED | `POST https://api.ted.europa.eu/v3/notices/search` | notice source only (96.5% of its winners are already BASE suppliers) |

### 3.4 SIOE: exact request shapes (001, verified; **build behind `VP_SIOE=1`, blocked by D-1**)

1. **Config:** `GET https://sioe.dgaep.gov.pt/config/production.json` → `ROOT_API` ("https://sioeapi.dgaep.gov.pt"), `APP_DEFAULT_APPLICATION_ID`, `PATHS.Auth.Login` ("/Auth/Login"), `PATHS.Entity.exportsearch` ("/Entity/exportsearch"). Public values, **read from the file at build time**, never typed into the repo.
2. **Login:** `POST ROOT_API + Login`, headers `Content-Type: application/json` and `applicationID: <APP id>`, body `{"auth_type":"public","auth_key":"<base64 of the APP id>"}` → JSON with `access_token` (a JWT, role PUBLIC).
3. **Export:** `POST ROOT_API + exportsearch`, headers `Content-Type`, `Accept: application/json`, `applicationID`, `Authorization: Bearer <token>`, body `{"format":1,"exportedPropertyGroups":[0],"refDate":"<ISO now>","universeTypeId":1,"classId":1}` → HTTP 200 whose body is a **JSON string containing the file in BASE64**. Decode → UTF-8 text with a BOM; delimiter `;`; quoted fields with `""` escapes; **6,309 data rows; 1,451 columns**; the first header has a leading space (**trim every header**); ~35 MB decoded; allow 90 s.
4. **Keep ONLY** these columns, found by header **name**: "Código SIOE", "Classe", "Situação atual", "Designação", "Sigla", "NIPC", "Ministério/Secretaria Regional", "Subsetor Contas Nacionais", "Âmbito", "Âmbito Territorial", "Tipo de Entidade", "Tipo de Dependência". **Never store** any column starting "Membro de Órgão", "Órgão de Direção", "Morada", "Email", "Telefone", "Telemóvel", "Fax", "Rede Social", "Contacto" (director names, CVs, contacts: personal data, R15/§0.2 rule 5).
5. **Stop** if the row count is outside 6,309 ±5%. **One call per build, never the search endpoint** (the WAF blocked 001's IP twice).
6. **Subsector codes** (match the **code prefix**, never the text; the string is "S131322 - Administração Local / Municipios", no accent): municípios `S131322` (308 rows, all with NIPC, all join as BASE buyers); `S13112` Serviços e Fundos Autónomos da AC; `S13111` Estado; `S131323` Freguesias; `S11001AC` empresas centrais; `S11001AA` empresas municipais; `S131324` serviços autónomos locais.

---

## 4. Input fields used

**BASE contract object** (keys as in the file; empty = `null`, `''` or the literal string `'null'`, treat all three as empty):

| Field | Use |
|---|---|
| `idcontrato` | key. **Repeated in 348 rows of 2025**: every repeated id is exactly 2 rows with an identical price, differing only in flags |
| `precoContratual` | number, euros; always numeric (stop if not) |
| `adjudicante` | `"NIF - name"` (one buyer; `&amp;` entities) |
| `adjudicatarios` | `"NIF - name,NIF - name"`; names may contain commas and `" - "`; **10.6% of suppliers have no NIF** (shape `"- name"` or text with no 9-digit prefix) |
| `tipoprocedimento` | direct award = contains `ajuste direto` (case-insensitive); other values: Concurso público, Consulta prévia, … |
| `tipoContrato` | **multi-valued, comma-separated**: `Aquisição de bens móveis`, `Aquisição de serviços`, `Empreitadas de obras públicas`, `Locação de bens móveis`, `Concessão de serviços públicos`, `Concessão de obras públicas`, `Sociedade`, `Outros`, empty |
| `cpv` | `"79970000-4 - Serviços de publicação"`: first code is used; division = first 2 digits |
| `dataCelebracaoContrato`, `dataPublicacao`, `dataDecisaoAdjudicacao` | `dd/mm/yyyy` (sometimes with a time suffix): **parse as dates, never sort as text**; signing date missing on 1,200 (2025) / 519 (2026) contracts |
| `prazoExecucao` | integer days; ≤0 or missing = no end |
| `localExecucao` | `"Portugal, Distrito, Concelho"`, one or more triples (`placesOf` in `contracts.mjs`); exactly one concelho on 83.4% of rows |
| `idprocedimento` | procedure id; lots repeat the same bidders |
| `concorrentes` | entities **listed as competing** (not an invitation list), `"NIF-name,NIF-name"`; filled on ~43% |
| `numAcordoQuadro`, `DescrAcordoQuadro` | framework agreement; 15–16% of contracts |
| `ProcedimentoCentralizado` | `Sim`/`Não` |
| `ContratEcologico`, `CritMateriais` | eco-criteria flags (`Sim`/`Não`) |
| `fundamentacao` | legal basis of a direct award, as written (99.5% filled); **later feature**, quote as written |
| `objectoContrato`, `descContrato` | contract object text, ≤200 chars used, **filtered by R15** |
| **Not used** | `adjudicatarioPMEs` (inconsistent per supplier, fill 1%→88% by year: **B5 dropped**), `dataFechoContrato` (a closing field), `PrecoTotalEfetivo`, `precoBaseProcedimento` (whole procedure's price), `fundamentAjusteDireto`, `Observacoes`, `Lotes`, `NUTs` |

**Modifications object:** `idcontrato`, `modifContratoFundamento` (legal ground, quoted as written), `modifContratoTipoAto`, `modifContratoData` (`dd/mm/yyyy hh:mm:ss`),
`modifContratoPrecoAlterado` (the **new cumulative total**, not a delta), `modifPrazoExecucao`, `modifDataPublicacao`, `Ano` (the contract's year).

---

## 5. Rules (the heart of the builder)

Each rule has an id used in tests and receipts. Reference implementations exist in `tools/contracts.mjs`; **move them into `tools/lib/base.mjs`** and cover each with fixtures.

- **R1 Dedupe.** Keep the **first row** of each `idcontrato`; later rows are ignored. (Verified: repeated rows differ only in flag fields; prices equal in 2022–2026.)
- **R2 Parties.** A supplier/buyer is the **9 digits before `" - "`** at the start of a segment: use `suppliersOf` (marks: `/(?:^|,)\s*(\d{9}|)\s*-\s*/g`; names run to the next mark). Names may contain commas and `" - "`. A segment with no 9-digit prefix is a **no-NIF supplier**.
- **R3 Name.** Decode HTML entities first (`decode()`), in buyers, suppliers **and** bidders. The name of a NIF = its **most frequent spelling** across the years shown; ties → alphabetical. `assertDecoded` on every output string.
- **R4 Who gets a page, who is named.** NIF valid by check digit (below) **and** starts with `5`, `6`, `71`, `72`, `98` or `99` → *pageable*. Every other NIF (people ranges `1 2 3`, `45`, `8` ENI, `70 74 75` estates, `90 91` condomínios and irregular entities) and every NIF that fails the check digit is **never named and never given a page**: it goes into a counted line. Suppliers with no NIF: one line "N adjudicatários sem NIF no ficheiro (em regra pessoas singulares), €X" (§8). Bidders with no NIF: never named, never counted as anyone's competitor. **Rule 4 applies to every list on a page, not only to page owners**: (a) top-10 contracts and counterpart lists **exclude any contract with a supplier lacking a NIF**; (b) a counterpart in a non-page range is never named; (c) a pageable counterpart below the page minimum (R8b) is **named but unlinked**; the hidden ones go in one closing line so the list adds up (§8).
  *Check digit:* `s = Σ d[i]·(9−i), i=0..7; c = 11 − (s mod 11); if c ≥ 10 then c = 0; valid iff c == d[8]`.
- **R5 Price split.** A contract with k suppliers gives each `precoContratual / k` (equal shares, as `contracts.mjs` does); a consortium member gets the whole win but a share of the price. Sum unrounded, **show rounded to the cent**.
- **R6 Year.** A contract belongs to the **year of its zip** (signing year equals file year for every contract with a date: 0 mismatches). Contracts with no signing date stay in the file year.
- **R7 Planned end.** `end = dataCelebracaoContrato + prazoExecucao days` when `prazoExecucao > 0` and the date parses; else none. Always worded "fim previsto".
- **R8 Services and leases.** Split `tipoContrato` on `,`, trim; **services** = a part equals `Aquisição de serviços`; **leases** = a part equals `Locação de bens móveis`. Never a substring over the whole string. Any part not in the known list → counted apart + warning (stop check).
- **R8b Page minimum.** A page only for a pageable NIF with **≥3 contracts (buyer or supplier, one contract counted once) in 2025+2026** → 20,003 pages. Below it: name unlinked in counterpart lists + the closing line.
- **R9 Direct award.** `tipoprocedimento` contains `ajuste direto` (case-insensitive). **Contracts with a `numAcordoQuadro` are excluded from both numerator and denominator of the direct-award share** (**VERIFY the exact formula with 001**: the measured figures are 50.9% without and 49.7% with frameworks per município). The page prints the label "sem contar contratos ao abrigo de acordo-quadro".
- **R10 Procedures.** One tender = one `idprocedimento` (lots repeat the same bidders; counting per contract inflates 4.2×). Bidder set of a procedure = the **union of 9-digit NIFs** in the `concorrentes` of its non-direct contracts; compare **by NIF set**, never by raw text. Single-bidder = the set has exactly 1 NIF. A procedure whose list has no NIF at all counts for nothing. Division of a procedure = **VERIFY with 001** (default: the division of its largest contract by euros, ties → lowest code).
- **R11 Bare division code.** A `cpv` that matches `/^\d{2}0{6}-\d/` is a **bare division code** (12.6% of services contracts ≥€20k): never used to match or profile; such rows go to an own bucket "sem código específico".
- **R12 Successor ("renewed").** For a contract C with a planned end: C is *renewed* if there is another contract of **the same buyer NIF and the same 8-digit CPV**, signed **at least 1 day after** C, from a **different `idprocedimento`**. `renewedBy` = the earliest such signing date. Otherwise *open*. (Parallel lots never count.)
- **R13 Constants file.** Every threshold lives in `tools/lib/constants.mjs`, each with its measured source and date (including `RECENT_DAYS`, `ORG_MARKERS`, the name normaliser's legal forms and the Raio-X subsector codes): page minimum (3), people/page ranges, Agenda default value (≥€5k), window (+30 → +365 days), `N` thresholds (30 for cells, 10 for a buyer-specific base rate), services/leases labels, person-name patterns (R15), stop-check bands, retention (90 days), the takedown path, the `VP_*` flags.
- **R14 Receipt text.** The rule printed in each receipt must let a reader reproduce the number by hand. For entity totals (pt-PT, §8 string `R14`): *"Soma do preço contratual (precoContratual) dos contratos do ficheiro de {ano} em que o NIF consta em adjudicatarios (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma vez; com vários adjudicatários, o preço é dividido em partes iguais."* ****Buyer side:** *"Soma do preço contratual (precoContratual) dos contratos do ficheiro de {ano} em que o NIF é o adjudicante (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma vez."* **Every Barómetro, Raio-X and Agenda figure prints its own rule text** in the same spirit (e.g. B2: *"contratos cujo tipoContrato contém «Aquisição de serviços»; ajuste direto = tipoprocedimento contém «ajuste direto»"*), and cites the zip by SHA-256 and the dados.gov.pt resource URL. `fetchedAt` stays in the receipt only.
- **R15 Personal data in contract objects.** Object text = `objectoContrato` + `" "` + `descContrato`, each cut at 200 chars, `&amp;`→`&`, whitespace collapsed (no line breaks). **Omit the text** (keep id, parties, amount, BASE link) and print *"Objeto omitido (pode conter dados pessoais). Ver no Portal BASE."* when it matches any of: title + name `/\b(Dr|Dra|Eng|Eng\.ª|Arq|Arq\.ª|Prof|Profª|Sr|Sra|Mestre|Doutor|Doutora)\.?\s+[A-ZÀ-Ú][a-zà-ú]+(\s+[A-ZÀ-Ú][a-zà-ú]+)?/`; an e-mail; phone-like `/(?<!\d)[29]\d{8}(?!\d)/`; a personal-range NIF with valid check digit; ID words (*cartão de cidadão, bilhete de identidade, passaporte, n.º de CC/BI*); **any 9-digit number** `/(?<!\d)\d{9}(?!\d)/`. (≈0.9% of top-10 objects.) **No name heuristic is ever used** (a person-shaped-name rule matched 22.5%). Addresses of works ("Rua … n.º") are places and stay. Same filter in the JSON.
- **R16 Determinism.** Every "top N" list: amount descending, then `idcontrato` ascending; counterparts: amount descending then NIF ascending. Output JSON with sorted keys and stable array order.
- **R17 Memory.** The builder **streams**: one yearly JSON at a time into compact rows (typed arrays / dictionaries of names), never holds the 440 MB of five years as parsed objects. **Peak heap < 4 GB** (GitHub runner has ~7 GB). Cache by zip SHA-256 (§11).
- **R18 Freshness date.** The date printed on pages is the **official file's publication date** (`publishedAt`, from the dados.gov.pt API `last_modified` of that resource; never parsed from a URL). For a page that uses several zips, print the **oldest**.
- **R19 Takedown.** `tools/takedown.json` (committed, empty at launch): list of NIFs. A listed NIF is removed **everywhere** in the next build: its page, sitemap entry, JSON, name-index entry, **and its row in every other page's counterpart list and top-10** (the name becomes *"entidade removida a pedido"* and its euros go into the closing line so every list still adds up).
- **R20 Pages for single-member companies** ("Unipessoal" in the name: names matching `unipessoal|unip.|EIRL`, 3,315 of 20,003 = 16.6%; `unipessoal|unip.` only: 3,300): **kept exactly as BASE publishes them**, indexed, in the sitemap (user decision 22 Oct). Safeguard: the visible removal-request line and R19.

---

## 6. Outputs

All derived files go to **`web/public/derived/`** (**gitignored**, built in CI, §11), written with `writeOut`-style helpers, compact JSON, deterministic.

```
web/public/derived/
  index.json                 build meta: generatedAt, constants echo, sources[] (Source receipts, with publishedAt), counts
  entidades/<NNN>.json       NNN = nif.slice(5, 8): 1,000 shards, ~20 entities each (median 42 KB, max 75 KB raw)
  entidades-index.json       [[nif, name], …] for the 20,003 pages (~1 MB raw): loaded by /procurar up front
  barometro.json             all Barómetro figures with receipts
  agenda/index.json          filter lists: CPV 4-digit codes + official names, concelho strings that occur, districts
  agenda/<distrito>.json     22 shards (largest ~0.5 MB gzip)
  municipios.json            the 308 municípios + the distribution (p10/p50/p90) of each metric
```

### 6.1 Types (put them in `web/src/app/core/models/derived.models.ts`; the builder writes exactly this)

```ts
type Eur = number;                     // euros, unrounded in the file, rounded to the cent when shown
interface Rule { source: string; field: string; rule: string }  // = SourceRef with rule always set

interface DerivedIndex { generatedAt: string; sources: Source[]; years: number[]; pages: number; constants: Record<string, unknown> }

interface Counterpart { nif: string | null; name: string | null; linked: boolean; contracts: number; euros: Eur }
interface ClosingLines {
  belowMinimum: { entities: number; contracts: number; euros: Eur };   // "Outros … sem página"
  nonPageRange: { contracts: number; euros: Eur };                      // never named
  noNifSupplier: { contracts: number; euros: Eur };                     // "Contratos com adjudicatário sem NIF"
  removed: { contracts: number; euros: Eur };                           // R19
}
interface ContractRow {
  id: string; euros: Eur; date: string | null;       // euros = the FULL precoContratual (the page lists contracts; R16 sorts by it); only counterpart totals use the equal split. date = ISO yyyy-mm-dd
  procedure: string;                                  // tipoprocedimento as written
  framework: string | null;                           // numAcordoQuadro, or null
  cpv8: string | null; cpvName: string | null;
  object: string | null; objectOmitted: boolean;      // R15
  counterpart: Counterpart;                           // the other side; never a no-NIF or non-page one (R4a)
  url: string;                                        // https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=<id>
}
interface SideView {                                  // as supplier or as buyer
  perYear: { year: number; contracts: number; euros: Eur; src: Rule }[];
  counterpartsCount: number;                          // distinct pageable counterparts
  counterparts: Counterpart[];                        // top 20 (R16 order), then:
  closing: ClosingLines;
  biggest: ContractRow[];                             // top 10 (R16 order), R4a and R15 applied
  recent: { id: string; euros: Eur; published: string; counterpartNif: string }[]; // contracts published in the last RECENT_DAYS (constants, default 60), newest first, capped at 30; R4a applies; for M4
  directAward?: { contracts: number; ofContracts: number; euros: Eur; ofEuros: Eur; share: number; src: Rule }; // BUYER VIEW ONLY in v1
}
interface Entity { nif: string; name: string; supplier?: SideView; buyer?: SideView; sources: string[] }  // ids into DerivedIndex.sources
interface EntityShard { shard: string; entities: Record<string, Entity> }
```

*Barómetro* (`barometro.json`): `{ generatedAt, items: { B1: {...}, B2: {...}, … }, sources }` with, per item, `years`, `values`, `N`, `rule` text, `src`. Exact fields per item in §7 M1.
*Agenda row* (compact, positional arrays with dictionaries for names; document the order in `agenda/index.json`): id, buyer NIF, holder NIFs, value, planned end (yyyy-mm-dd), procedure kind (concurso / consulta prévia / ajuste direto / other), cpv8, concelho(s) as parsed strings, `renewedBy` or null. Names live once in a dictionary; CPV division names are looked up in the browser from `agenda/index.json`.

---

## 7. Milestones

### M0 Foundations

**M0a. Fix the live double count and rewrite the receipt.**
- In `tools/contracts.mjs` apply **R1** before any sum (2025: −€38.9M; 2026: −€341.5M; the published totals drop by 0.2–1.5%, 2023 by ~6% but is not shown).
- Rewrite `RULES.total` and every rule that sums euros so it satisfies R14 (the current text, *"Soma do preço contratual (precoContratual) de todos os contratos do ficheiro do ano"*, cannot be reproduced: 001 got €743,383, €723,383 or €1,407,567 from one supplier-year depending on how it was read).
- Re-run, check `web/public/data/contratos/*.json`, and that `/orcamento` still renders. **This changes published numbers (approved by the user).** Tell 001 so it re-verifies.

**M0b. Split the live `/orcamento` (needs D-6; proposed by 002, 22 Oct).** The page has three parts: "Quem aprovou" (each party's vote on the Budget), "Para onde vai o dinheiro" (the budget by area) and "Contratos públicos" (BASE totals with tabs).
- **Keep parts 1 and 2** as "Orçamento do Estado", same address `/orcamento`, reachable from the Dinheiro hub. They are the only place that links a Parliament vote to money and the future home of *budget amendments by party* and *executed vs approved*.
- **Retire part 3** (the contracts section and its tabs): the Barómetro, the entity pages and the Agenda replace it. Leave a **compact block** in its place: the year's total and count, the direct-award euros, links to the Barómetro and the Agenda, and the top 10 buyers and top 10 suppliers **sorted by amount only**, each linking to `/entidade/<nif>` when the NIF has a page. This **also removes** the "PME" tab, the `sme` KPI and the "Para PME" receipt (B5 failed verification) **and** the two tabs that rank named buyers by direct-award or single-bidder euros, so D-6 is settled by one change. Drop `sme`, `smeSuppliers`, `noTenderBodies` and `singleBidderBodies` from `contracts.mjs` output only after the new block ships.
- **If the user says no:** apply the earlier minimum (remove only PME) and record the two ranking tabs in the M1 release notes.

**M0c. Shared core.**
- `tools/lib/base.mjs`: `readYear(zipBuf) → stream/compact rows` (R17), `parseParties`, `isPageableNif`, `checkDigit`, `placesOf`, `plannedEnd`, `isDirect`, `isServices`, `isLease`, `isBareDivision`, `objectText + personalDataFilter` (R15), `successor` (R12), name selection (R3).
- `tools/lib/constants.mjs` (R13).
- **Tests:** add `tools/test/` with plain Node (`node --test`, no dependency) and the **synthetic fixtures** of §10; add `npm test` at the root and a CI step in `ci`/`deploy-master.yml`.

**M0d.** CI wiring (§11).

### M1 Barómetro

Page `/barometro` (lazy `features/barometro/`), reads `derived/barometro.json`. Each figure: the number, N, the rule text, a `fonte` chip, the data date (R18). **Market-wide only.** Years displayed: 2024, 2025, 2026 (D-5), 2026 labelled "ano em curso".

| Id | Figure | Definition | Shown |
|---|---|---|---|
| **B1** | **A parede dos €20 mil** (flagship chart) | For `L` in {5k, 10k, 20k, 30k, 50k, 75k, 100k, 150k} and each procedure family (direct award, consulta prévia, concurso): count of contracts with value in `[0.95·L, L)` and in `[L, 1.05·L)`. Direct awards only for the headline: 20k (2025: **6,580 vs 670**), 10k (3,231 vs 2,075), 30k (1,047 vs 468), 75k (544 vs 234); consulta prévia notch at **75k (2,302 vs 124)**; concurso none. Ratio 7.0–10.6 at 20k in every year 2022–2026 (one sentence of stability) | **Observation only: no cause, never "o limite é €20.000"** until the consolidated Código dos Contratos Públicos is read from an official source (D-3). Wording §8 `B1` |
| **B2** | Direct awards: contracts vs euros, **per year**, **under R9** (framework contracts excluded from numerator and denominator; a call-off is not a fresh choice) | Count and euros share of contracts whose `tipoContrato` contains goods / services / works. **2025:** goods 58.2% / 24.4% (n=100,955), services 53.0% / 19.7% (n=92,813), works 24.2% / 3.2% (n=15,067); **2024:** 61.4 / 29.6, 57.2 / 22.2, 23.7 / 3.6; **2026 (part-year):** 52.4 / 23.6, 52.1 / 23.4, 29.0 / 12.7. **Services by count: 57.2% (2024) → 53.0% → 52.1%.** *Not stable over time*: never a timeless claim. **B1 counts include framework contracts and every contract type: say so on the chart.** Figures for 2022–2023 under R9 were not computed | per year, 2026 part-year |
| **B3** | Long tail and giants | % of contracts < €5k and their % of euros; contracts ≥ €1M and their % of euros. 2025: 29.9% / 0.5%; 2,844 contracts (1.15%) carry 55.4% | per year |
| **B4** | Seasonality by category | Month-of-signing shares per CPV division with ≥1,000 contracts, contracts whose signing year equals the file year. **One rule, applied by the builder (nothing typed): a division is shown only if a month holds ≥1.5× the mean month in the same months in ≥3 of the 4 full years 2022–2025**, with N and the four years. 001 verifies the output. Measured examples: training (80) Sept ≥12.5% in 2022, 2023, 2025 and Oct ≥13% in 2023–2025; environmental (90) January 14 / 13 / 13 / 14%. Overall: flat, no year-end rush | per year |
| **B6** | Market openness by category | **Matured leads** = services (R8) contracts ≥€20k with ≥1 pageable supplier, a specific 8-digit CPV and a buyer NIF, with planned end between 2022-01-01 and (build date − 365 days). **Successor** = an R12 candidate signed ≥1 day after C, different `idprocedimento`, signed in (planned end, planned end + 365 days]. **Re-contract rate** = matured leads with a successor ÷ matured leads. **Same supplier signs again** = the successor shares ≥1 supplier NIF with C. **Share of the first contracts awarded by consulta prévia or ajuste direto** (procedure type only; *no* claim about invitations: `concorrentes` is not an invitation list). By CPV division with N ≥ 30 matured leads (32 of 43); by 8-digit code only where N ≥ 30 (331 of 1,648). **Never "probabilidade"** | category-level with N |
| **B7** | Thin competition | By CPV division (45, all N ≥ 30) the share of procedures (R10) with exactly one distinct bidder. **Percentage only with ≥10 procedures**, else "poucos procedimentos (N)" | by division |
| **B8** | Time to decide and to publish, by **SIOE subsector** | Median and p90 of days decision → signing and signing → publication, **print the exact SIOE subsector label and N, never "central" or "local"** (2025+26): S13112 Serviços e Fundos Autónomos da AC n=201,853: 0 d (p90 25) and 18 d (p90 124) · S131322 Municípios n=104,009: 10 d (p90 31) and 3 d (p90 21) · S13111 Estado n=36,420: 5 d and 9 d (p90 76) · S131323 Freguesias n=17,513: 6 d and 15 d (p90 123) · S11001AC empresas centrais n=16,957: 0 d and 13 d (p90 63) · S11001AA empresas municipais n=14,853: 13 d and 6 d (p90 43) · S131324 serviços autónomos locais n=8,592: 11 d and 3 d. N ≥ 30 per cell | **blocked by D-1** (SIOE labels); by CPV division allowed |
| **B9** | Framework, centralised, eco-criteria | Shares by buyer type (framework 16.1%, centralised 6.6%, eco 1.7% in 2025+26) | same as B8 |
| **B10** | Why contracts are modified | From the modifications file, **contract year**. *Last modification* = the latest **parsed** `modifContratoData`; tie → later parsed `modifDataPublicacao`, then higher price. *Exceeds* = strict `>` the original `precoContratual`; *above +50%* = strict `> 1.5 ×` original. **2025:** 10,366 contracts with ≥1 modification and an original price; last price above the original in 5,745 (+€584M); above +50% in 250 (with `≥ 1.5×` it is 479: 229 end at **exactly** +50.0%, an observation, no cause). Grounds: group by the **exact `modifContratoFundamento` string** (34 distinct; top: "Trabalhos Complementares (art. 370.º do CCP)" 4,351 of 14,568 rows, then 1,101 and 986), **not** by a prefix; said as counts, never "derrapagem/sobrecusto", no red, no percentage next to a name | per contract year |

**B5 (SME share) is dropped. Do not build it.**

**Embeddable charts (D2).** Every Barómetro chart is an SVG generated in the browser from `barometro.json`, with a **"Incorporar"** button that copies a one-line `<iframe src="https://relator.pt/barometro/embed/<id>">` (a bare route `/barometro/embed/:id` that renders only the chart, its rule text, the data date and a link back). No tracking, no cookies in the embed.

**Release gate M1:** 001 recomputes **every figure** independently (own code, raw zips) and agrees to the cent / the unit; the wording is §8 verbatim; B1 has no cause; each figure prints its rule text.

### M2 Company and body pages (v1)

**Routes (lazy):** `/entidade/:nif` (`features/entity/entity.component`), `/procurar` extended (name or NIF; loads `entidades-index.json` up front; match on the fixed normaliser, below). Links from the existing lists on `/orcamento` and `/contratos` (`bodies`, `suppliers`, `noTenderBodies`, `biggest` names → `/entidade/<nif>` when the NIF has a page; the NIF is in the file's `key`).
**Loading:** `DerivedService.entity$(nif)` fetches `derived/entidades/<nif.slice(5,8)>.json` (cached, `shareReplay`, `ProvenanceService.register(index.sources)`), reads `entities[nif]`; a missing shard or entity → the **not-found** state (below).
**Name normaliser (fixed, written once in `lib/base.mjs`):** Unicode NFD, strip combining marks, lower-case, collapse whitespace, drop the legal forms `lda`, `s.a.`, `sa`, `unipessoal`, `sociedade unipessoal`, `crl`, `eip`, `ep`, `epe`, `sgps` (a list in constants). The same function is used in the browser.

**Page layout (phone 360 px first):** title = official name (`Title` + `<h1>`); under it the NIF; tabs "Como fornecedor" / "Como comprador" when both views exist (use `vp-switch`). Blocks, each only if it has data:
1. KPI tiles (2×2 on phone): per year: contracts, euros ("2026 ano em curso"), distinct counterparts. **Supplier view: no direct-award share.** **Buyer view: one tile "x% por ajuste direto, sem contar acordos-quadro" + "x% dos contratos tinham valor abaixo de 5 000 €" beside it** (the purchase-mix caveat).
2. "Quem lhe compra" / "A quem compra": top 20 counterparts (R16), unlinked when below the page minimum, then the closing lines (§8).
3. "Maiores contratos": top 10 (R16): object (R15), counterpart, value, procedure, date, link "Ver no Portal BASE".
4. Footer of the page: freshness line (R18), **Como citar**, **Descarregar JSON**, link "Privacidade", the **removal-request line** (R15/R19), the feedback question (§12), and the **"É a sua empresa?" test button** (H1 in `negocio.md` §4): it only records the analytics event `claim` (no email, no profile) and shows: *Estamos a testar. Ainda não é possível editar o perfil. Diga-nos o que gostaria de mostrar.* with a link to the feedback box. Nothing else is built for H1 in this spec.

**Como citar (string §8 `CITE`)** and **Descarregar JSON:** the entity's own record cut from its shard **in the browser** (`Blob` + download), the same figures, counterparts and contracts the page shows, each with its receipt (zip SHA-256, field, rule), the data date and the licence line (§8 `LICENCE`). Nothing the page does not show. **Sections from sources with an unstated licence (SIOE, PRR, PT2030) are excluded from the download until the written answer is in**, even if shown on the page.
**Not-found:** an unknown NIF (or missing shard) renders a "Página não encontrada" component **and sets `<meta name="robots" content="noindex">`** (the host answers 200 for any path). Permanent URLs: a NIF's address never changes; a removed page says not found, never another entity.
**SEO:** `Title`/description from the name; canonical `https://relator.pt/entidade/<nif>`; `tools/sitemap.mjs` extended to read `derived/index.json` and add the 20,003 URLs (**split the sitemap into a sitemap index if it ever passes 50,000 URLs**; today with the Parliament URLs it is ~3,300 + 20,003).

**Release gates M2:** all of §10 gates 1–9.

### M3 Agenda de contratos

Page `/agenda` (`features/agenda/`). **A page you visit; no email, no account.**
- **Rows:** contracts of **services or leases** (R8), **≥ €5k**, with a planned end (R7) between **today + 30 days and today + 365 days** (the shard holds ends up to build date + 400 days; the browser filters by the viewer's today), **every holder pageable** (R4: a valid NIF in a page range, not merely "has a NIF"; the difference is tens of rows), **specific CPV code** (R11 bare codes in a separate "sem código específico" bucket). **Open first** (R12: no successor); the **"já renovados"** (successor visible, "o comprador já assinou outro contrato do mesmo código em DD-MM") in a **second list**. A block "sem local indicado" for the 14.7% of rows with no concelho. `renewedBy` is evaluated **at build date**. **Source years:** the Agenda reads all five files (2022–2026; by signing year 109 / 924 / 5,064 / 5,067 / 17,811 rows; the 2022 and 2023 zips add only 3.6% of rows, so they are optional).
- **Measured size** (22 Oct 2026): services + leases ≥€5k with a specific code: **17,319 open + 11,656 renewed**; all types would be 28,729 open; one file 2.0 MB gzip, so **shard by district** (22; Lisboa 25.2% of rows).
- **Filters:** concelho (from the **strings that occur** in `localExecucao`, 357 in BASE, not an assumed list of 308), category (CPV 4-digit with official names), minimum value, procedure kind. Defaults: ≥€5k.
- **Each row:** buyer (name, unlinked if no page), holder, value, "fim previsto DD-MM-AAAA", how it was awarded (concurso / consulta prévia / ajuste direto / outro, raw BASE label for the regime, e.g. "Contratação excluída II", printed **raw with a link, no gloss of ours**), object (R15), and the **caveat on every row** (§8 `END`).
- **Not built:** auto-chosen competitors, contacts, probabilities, email. A "base rate with N" line is a later item.
- **Analytics (gate 8):** which filters people use are the demand signal.
- **Release gate M3:** 001 recomputes every row set; `renewedBy` correct on a sample of 200 by hand against BASE; shard sizes within budget (§10).

### M4 Follow in your browser

- **Cadence:** "what's new" is computed from `SideView.recent` and **updates with the weekly rebuild** (each Monday), in step with BASE, which IMPIC republishes weekly; the page says "dados publicados em {data}". On entity pages (and buyer rows in the Agenda) a **"Seguir"** button. Follows live in **`localStorage`**, key `relator.follow.v1`, written **only when the visitor clicks**; **never logged, never sent**. Page `/seguir`: the followed NIFs with "novos desde a última visita": the `recent[]` entries whose `published` date is after the stored visit time, computed in the browser. Absorbs the old "competitor feed" and "follow a buyer" ideas.
- Gate 8 (i) is adjusted to: storage is **empty until the visitor clicks Seguir**.

### M5 Raio-X do município (blocked by D-1; build behind `VP_SIOE=1`)

- `/municipios` (a table of the 308: name, contracts, euros; sorted by name) and `/municipio/:nif`. The 308 = SIOE entities with subsector "Municípios" and a NIPC (match the **code prefix `S131322`**, see §3.4); all 308 join on NIF as BASE buyers in 2025+26 (104,060 contracts, €9.28bn; per município median 255 contracts, min 33, max 1,903; median €16.7M).
- **Metrics per município** (2025+26): contracts; euros; top 5 categories by euros with official names; share of contracts under €5k; direct-award share (R9, with the label and the **purchase-mix caveat**) shown beside the under-€5k share; median days to publish. Each **beside the p10 / p50 / p90 across the 308** (measured: direct-award 33 / 51 / 68%; under €5k 0.4 / 3.6 / 15%; days to publish 1 / 3 / 10). **Never a rank, a colour scale or an ordering by a metric.** N always; **"poucos contratos (N)" under N < 100** (23 municípios).
- **Left out on purpose:** supplier concentration and single-bidder share (accusation-prone, noisy).
- **Scope notice (§8 `MUN`) on every page:** only the município's own contracts; municipal companies (€1.59bn), autonomous services (€0.94bn), freguesias (€0.40bn) are separate entities; municípios are 75.9% of the local-government euros.

### M6 Menu and hub

- `app.component.ts` menu array: **Início, Parlamento (Partidos, Deputados, Votações, Iniciativas as sub-tabs of the existing pages), Dinheiro, Sobre**; the **Vota tu** button stays. `segments` must keep old addresses highlighting (`partidos`, `deputados`, `votacoes`, `iniciativas`, `orcamento`, `entidade`, `barometro`, `agenda`, `municipio`, `municipios`, `seguir`).
- `/dinheiro` hub: search box (entities), cards: Barómetro, Agenda, Municípios, **Orçamento do Estado** (the existing `/orcamento`, kept at the same address once split per M0b). **Orçamento stays in Dinheiro** (user question 22 Oct; PO recommendation): the Budget's final vote already appears in `/votacoes`, and **that vote's page (`/votacao/:id`) gets a link "Ver o Orçamento do Estado"** to `/orcamento`, so it is reachable from Parlamento too. The menu `segments` of Dinheiro include `orcamento`; moving it later is a one-line change. **No address changes**: every live address keeps working. A "Para empresas" footer link is **not** added (nothing to sell yet).

---

## 8. Wording (exact strings; placeholders in `{}`; pt-PT; official text word for word)

| Key | String |
|---|---|
| `R14` | Soma do preço contratual (precoContratual) dos contratos do ficheiro de {ano} em que o NIF consta em adjudicatarios (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma vez; com vários adjudicatários, o preço é dividido em partes iguais. |
| `R14b` (buyer) | Soma do preço contratual (precoContratual) dos contratos do ficheiro de {ano} em que o NIF é o adjudicante (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma vez. |
| Entity facts | Celebrou {N} contratos com {contraparte}, no valor de {€}. · {Z} dos {N} contratos foram por ajuste direto, sem contar contratos ao abrigo de acordo-quadro. |
| Hidden counterparts | Outros compradores sem página: {N} contratos, {€}. · Contratos com adjudicatário sem NIF: {N}, {€}. · {N} adjudicatários sem NIF no ficheiro (em regra pessoas singulares), {€}. · Outros com 1–2 contratos: {N}, {€}. |
| Removed | entidade removida a pedido |
| Object omitted | Objeto omitido (pode conter dados pessoais). Ver no Portal BASE. |
| Freshness | Dados do Portal BASE publicados em {DD-MM-AAAA}. 2026 é um ano em curso e os contratos são publicados com atraso (mediana 9 dias, 36% após 20). |
| `LICENCE` | Licença: Outra (Domínio Público), segundo dados.gov.pt (IMPIC). Contratos publicados no Portal BASE pelas entidades adjudicantes. *(The publisher's label, not our legal claim.)* |
| `CITE` | {Nome oficial}, Relator.pt, https://relator.pt/entidade/{nif}, dados do Portal BASE publicados em {DD-MM-AAAA}, consultado em {DD-MM-AAAA}. |
| `B1` | Em {ano}, {N} contratos por ajuste direto tiveram valor entre 95% e 100% de 20 000 €; {M} entre 100% e 105%. O mesmo padrão aparece em cada ano de 2022 a 2026. *(No cause.)* |
| `END` | Fim previsto = data de celebração + prazo de execução. Coincide com o fim real (±1 mês) em 47% dos casos. |
| Renewed | O comprador já assinou outro contrato do mesmo código em {DD-MM-AAAA}. |
| Bidders | entidades indicadas como concorrentes · Ganhou {X} de {Y} procedimentos com lista de concorrentes publicada no Portal BASE. (never a bare "taxa") |
| Modifications (later) | Segundo o Portal BASE, este contrato foi modificado {N} vez(es). Preço contratual inicial: {€A}. Preço após a última modificação publicada ({DD-MM-AAAA}): {€B}. Fundamento indicado: «{texto}». · footnote: {N} de {M} contratos desta lista têm modificação publicada. (no tile, no %, never in title/description) |
| `MUN` | Este quadro só inclui contratos celebrados pelo próprio município (o NIF do município no Portal BASE). Não inclui empresas municipais, serviços municipalizados, associações de municípios nem freguesias, que são entidades separadas. Em 2025–2026 os municípios somam 76% do valor dos contratos do subsetor da administração local (SIOE). |
| Small samples | poucos contratos ({N}) · poucos procedimentos ({N}) · poucos casos para estimar |
| Lag | publicado no Portal BASE {N} dias após a celebração |
| Feedback | Que informação lhe falta? · Não escreva dados pessoais. |
| Privacy | Não usamos cookies; não guardamos o seu IP. |

**Never write:** "o limite é", "probabilidade", "favoritismo", "irregular", "suspeito", "derrapagem", "sobrecusto", "instantâneo/em tempo real" (BASE lags a median 9 days), "taxa de sucesso".

---

## 9. Stop-on-doubt checks (the build fails, the live data stays)

1. **Each year against its own last stored run, never year to year.** Current year: may grow ≤10% per week, may shrink ≤0.5%. Past year: may shrink ≤0.5%, grow ≤5% per run. (2026 is a part-year that grew +2.6% in one week.)
2. Share of suppliers with no NIF outside **5–20%** (measured 9.7–11.7%).
3. Any NIF outside the page ranges (R4) given a page → stop. **Stop only if a page exists for a NIF that fails the check digit** (a builder bug); a failing NIF is otherwise counted apart (1 in ~253k suppliers in 2025: a stop on any would fail builds).
4. **Person-shaped designations among pages: stop at 3× the first run's value** (baseline logged at the first build, re-baselined by hand only with the user; measured once at 1.3%, 253 of 20,003). *Person-shaped* = a 5xx/6xx page whose most frequent name, after stripping the normaliser's legal forms, has 2–5 words, each Capitalised-then-lowercase or a particle (de, da, do, dos, das, e), and contains **none** of `ORG_MARKERS` (constants): lda, limitada, s.a., sa, unipessoal, cooperativa, crl, associação, fundação, câmara, município, freguesia, união, junta, instituto, empresa, sociedade, agrupamento, escola, hospital, centro, universidade, comunidade, santa casa, misericórdia, grupo, clube, serviços, direção, administração, autoridade, agência, gabinete, conselho, ordem, federação, epe, ip, snc, sgps, sucursal, filial, ltd, gmbh, inc, llc, bv, nv, sl, sarl, company, group, consultoria, engenharia, construções, comércio, transportes, medical, farmácia, clínica, lar, creche, casa, desportivo, futebol, bombeiros, voluntários, sindicato, igreja, paróquia, mutualidade, seguros, banco, caixa, turismo, hotel, restaurante, mercado. The gate is the **range**, never the name.
5. **Per-field fill bands, rolling:** core fields (`idcontrato`, `adjudicante`, `precoContratual`, `dataCelebracaoContrato`, `prazoExecucao`, `tipoprocedimento`) missing on ≤2%; every other field read within ±5 pp of the median of the last 6 stored runs, **per year, only current and previous year**; first run seeded from the measured table and flagged "seeded" (`concorrentes` ~43%; `dataFechoContrato` never banded). Never compare `adjudicatarioPMEs` across 2024.
6. **Winner in its own bidder list** (per procedure, competitive, list with NIFs): ≥97% (measured 98.57%: 53,559 of 54,337); reported, not gating: 99.64% where both sides have NIFs; 8,507 lists with no NIF; 583 winners with no NIF; 195 both present with no overlap.
7. **Internal sum, per year and per side:** (a) buyer side: Σ entity euros + `belowMinimum` + `nonPageRange` + `noNifSupplier` + `removed` = deduplicated year total within **€1**; (b) supplier side the same. One combined sum would double count. Never compare to `contratos/<year>.json` until M0a is merged.
8. Unknown `tipoContrato` part → counted apart + warning; a repeated NIF inside one contract and a contract without a signing date changing year → stop (0 today).
9. `numAcordoQuadro` / `concorrentes` `'null'` strings treated as empty; if a new spelling of empty appears, stop.
11. **One total per year across screens (10 Nov 2026):** `categorias.json` `total[year].euros` must equal the year total of the entity accounting (`index.json` `accounting[].total`, the figure of the hub and of Concorrência B3) to the euro, for every page year in both; and both files carry the same data day (`totalsDisagree` in `lib/categorias.mjs`). A drift stops with `categorias total ≠ accounting total for <year>`.
10. A page whose JSON exceeds **150 KB** or a district shard exceeding **0.7 MB gzip** → stop (budget).

---

## 10. Tests, gates, verification

### 10.1 Fixtures (synthetic; `tools/test/`, run by `npm test`, green in CI)
Hand-made rows with invented companies and **fictitious NIFs that pass the check digit**, each covering: a repeated `idcontrato` differing only in `ContratEcologico`; an `&amp;` name; `" - "` inside a name; commas in a name; a consortium of three suppliers (price split); a no-NIF supplier; a supplier NIF in a person range (`1…`, `2…`, `3…`, `45…`, `8…`); a 5xx NIF whose name looks like a person (still gets a page); a NIF that fails the check digit; a framework call-off; `prazoExecucao` 0 and negative; a procedure with three lots and the same bidders; a procedure spanning two buyers; a bare division code; a contract object with "Dr. X", a phone, an e-mail, a 9-digit number, a personal-range NIF; a contract without signing date; a modification with a cumulative price and one dated the next year; a successor in a different procedure vs a parallel lot (R12); a takedown NIF (five places).

### 10.2 Release gates (the verifier signs in writing; any failure blocks the release)

1. **M0a first**: `/contratos` and `/entidade` show the same totals for the same year.
2. **Builder:** streams (<4 GB), rules R1–R20, every stop check of §9, cached by zip fingerprint, rebuilt weekly (each Monday; monthly until 9 Nov 2026).
3. **Fixtures green.**
4. **Exhaustive differential check (001):** its independent code recomputes **all 20,003 pages** (totals per year and side, contract counts, top-20 counterparts, top-10 contracts) from the raw zips and compares each to its shard **to the cent**. (A 50-page sample misses a 1% error 60.5% of the time.) A hand sample of 50 is only for **rendering** (phone/desktop), stratified by consortium, multi-lot, `" - "` in the name, `&amp;`, range 98, top by amount. **External anchor:** 20 pages compared once, by a person, with base.gov.pt's own search (the owner does this).
5. **Rendering:** 360 px phone and desktop; a block with no data is not drawn; no horizontal scroll.
6. **Not-found + `noindex`** for an unknown NIF (single-page-app host answers 200).
7. **JSON equals the page** field by field, and the "Como citar" date is the file's `publishedAt`; 001 compares the JSON of **every** page.
8. **Privacy-safe analytics and feedback** (§12): tests (i)–(vi). **A failure of (i) or (ii) blocks the release.**
9. **Human review of contract objects (verification, not production):** a person reads a random 300 of the **unflagged** objects and counts those naming an individual; **more than ~1 in 300 → extend the filter or drop the object text from page and JSON.** (A model must not be handed real names.)
- **Barómetro / Raio-X / Agenda:** 001 recomputes **every figure** independently before release.

**001 refuses to sign a release if:** totals differ from `/contratos` after M0a · any page for a NIF outside 5/6/71/72/98/99 · any block drawn empty · "2026" shown without the freshness line · any receipt not naming the exact zip and the R14 text · any Barómetro/Raio-X/Agenda figure not independently recomputed · B1 written with a cause or as "o limite é" · B5 published · any named município or company ranked or ordered by a pattern metric · Raio-X without the scope notice or without N · a single-bidder percentage with fewer than 10 procedures · object text unfiltered or a contract with a no-NIF holder in a list · the takedown test failing in any of five places · gate 8 (i) or (ii) failing · gate 9 over the threshold · JSON ≠ page · SIOE/PRR/PT2030 content in the download before its written licence answer · deterministic order (R16) missing.

### 10.3 Budgets
Entity JSON ≤150 KB raw; entity shard median 42 KB / max 75 KB raw; name index ~1 MB raw; Agenda district shard ≤0.7 MB gzip; peak heap <4 GB; the daily deploy must not rebuild shards (cache hit).

---

## 11. CI/CD

- **New script `tools/derived.mjs`** (entry; calls `lib/base.mjs`): reads the five BASE zips and the modifications files (receipts through `keepRaw`), the CPV list and (flag `VP_SIOE=1`) the SIOE export; writes `web/public/derived/`.
- **Cadence (decision, one only): weekly, on the first run of each Monday (UTC), since 9 Nov 2026.** It was monthly, like `contracts.mjs`, partly because each new zip version used to be archived to R2; that archive was removed (Nov 2026), and IMPIC republishes the BASE zips weekly, so the build now follows them. An `index.json` in `derived/` records `refreshedIn` (the date of that week's Monday, `YYYY-MM-DD`, from `derivedWeek()` in `lib/constants.mjs`) and `rulesVersion`; `derived.mjs` **exits 3** (nothing to build) when both match; `VP_DERIVED_REFRESH=1` forces it. Pages are up to a week behind BASE; the freshness line says so.
- **Same zips as `/contratos`:** `contracts.mjs` and `derived.mjs` must build from the **same bytes in the same run** (shared `VP_CACHE_DIR`; `derived.mjs` is a `run.mjs` step right after `contracts.mjs`, its output going to `web/public/derived`, **outside** the swapped data folder), or `/contratos` and `/entidade` differ by a week of growth (2026 grew +2.6%, +5,013 contracts, in one week). **Stop check:** the SHA-256 of the 2025 and 2026 zips used by derived equals those named in `contratos/<year>.json` sources.
  **Retired 1 Nov 2026:** `contracts.mjs` and `contratos/` are gone (the site no longer read them; the history's year totals come from `derived/categorias.json`), and with them this check and `VP_DERIVED_STANDALONE`. `derived.mjs` alone rebuilt monthly (`refreshedIn`), the CI key `derived-v<rules>-<month>`; since 9 Nov 2026 it rebuilds weekly, on the first run of each Monday, and the key is `derived-v<rules>-<Monday YYYY-MM-DD>` (`tools/derived-key.mjs`, e.g. `derived-v14-2026-11-09`).
- **Cache (user decision "B": built at deploy, not committed; `web/public/derived/` gitignored):** `actions/cache` **keyed on `rulesVersion` + the `last_modified` of each resource from the dados.gov.pt API** (not on the zips' SHA-256, which would force downloading ~200 MB every day just to compute the key). A hit restores `derived/` and the daily job downloads nothing. **A miss (first run of a branch, or an entry evicted after 7 days without use) forces a full refresh of contracts and derived together** (`VP_CONTRACTS_REFRESH=1 VP_DERIVED_REFRESH=1`), which must still finish inside the job's 60 minutes; the resulting data is committed as on any monthly refresh.
- **`deploy-prod.yml`:** the `derived` work happens inside the existing "Data" step through `run.mjs`; the cache steps wrap it. `tools/sitemap.mjs` reads `derived/index.json`.
- **`deploy-master.yml` (test site):** **no sample mode.** It runs the same steps with **its own cache** (branch-scoped caches are not shared with `release`); the first run is slow, later ones hit the cache. The preview keeps `X-Robots-Tag: noindex`.
- **Add `npm test`** to both workflows (`node --test tools/test`).
- Keys: R2 keys are not needed for derived data. Cloudflare keys already exist. **No secret in the repo.**
- Option kept open (D-4): store the built shards content-addressed in the R2 bucket instead of the Actions cache. (If D-4 changes, the cache-miss rule above still holds.)

---

## 12. Privacy, analytics, feedback, takedown

**Analytics and feedback** (gate 8; **not available today: the site is static assets only**):
- Add a **Worker** (`worker/index.mjs`) with `wrangler.jsonc` `main`, `assets` binding and `run_worker_first: ["/api/*"]`, plus a **D1** (or Analytics Engine) store in an **EU region** (**VERIFY Cloudflare's current product limits and data location when you build; do not assume**). Routes `POST /api/event`, `POST /api/feedback`; every other path is served by the assets as today.
- **Collected per event:** event name (`view`, `search`, `download`, `feedback`, `claim`, `game`), page path, the **day** (no time). A `game` event (Vota tu, path `/vota-tu`) adds one field `g` = `start:` / `step:` / `finish:` / `share:` / `again:` + a short name (`percurso`, `funil`, `cartas`, `cegas`, `duo`, `primeira` for «Posso votar?» (start, finish, share, again only), `dia` for the home page card, a step name; the journey's steps are one per chapter, `p-temas`, `p-cartas`, `p-duelos`, `p-linhas`, `p-revelar`, `p-dossie`, `p-final`, `p-boletim`, with no answers); it is never an answer, a party, a theme or a score, and the Worker drops any `g` that does not match that shape. **Never collected or stored:** IP, user agent, full referrer (host only), any cookie, localStorage/sessionStorage/IndexedDB entry (except the user-initiated follows of M4), any visitor or session id, anything linking two visits. **Search:** never the raw text; only the NIF of the matched page or "(sem resultado)", aggregated per day.
- **Feedback:** ≤500 characters, the line "Não escreva dados pessoais", no e-mail field; **redacted server-side before storage** with the R15 patterns; stored with path + day + text only; rate-limited by Cloudflare rules; read access: one account with 2FA.
- **Retention:** raw events and feedback **90 days**, then deleted by a scheduled trigger; only daily aggregates kept.
- **Page "Privacidade"** (footer link): what is counted and why, "não usamos cookies; não guardamos o seu IP", legal basis (legitimate interest, art. 6(1)(f); feedback = the visitor's own submission), 90 days, Cloudflare as processor with a DPA (and that Cloudflare as CDN still handles IPs technically to deliver pages), controller contact, rights (access, erasure, objection) and how to use them, the **removal-request line**.
- **Tests (gate 8):** (i) a clean headless browser loads an entity page, a search and the feedback form: **zero cookies, empty localStorage/sessionStorage/IndexedDB, requests only to our origin + the analytics endpoint**; (ii) stored rows contain no IP, user agent, referrer path or search text; (iii) a feedback with an e-mail, a phone and a 9-digit number is stored redacted; (iv) the retention job deletes a test row older than 90 days; (v) the privacy page lists the items above; (vi) a content-security-policy with `script-src 'self'` plus the one analytics origin.
- **Takedown:** R19, with its five-place test.
- **Best-effort:** analytics must **never block or break a page**; on any error or quota the event is dropped silently (D1 / Analytics Engine free-tier write limits, ~100k writes a day, **UNVERIFIED**, can be exceeded by one viral day: sample or drop). **Rate-limit `/api/event` as well as `/api/feedback`**, or a script can inflate the counts.
- **No metadata:** the Worker **never reads `CF-Connecting-IP`** or logs request metadata; set `observability.enabled: false` for it in `wrangler.jsonc`; **test (ii) also checks this.** Cloudflare itself still sees IPs (stated on the privacy page).
- **Retention:** D1 may keep restore points after deletion (Time Travel, ~30 days, **UNVERIFIED**): if so, "deleted after 90 days" is really up to ~120. **VERIFY and say so on the privacy page.**
- **Gate 6 again with the Worker present:** adding `main` changes the host; the not-found + noindex test (gate 6) is re-run. The `run_worker_first` array form is a recent option: **VERIFY** in Cloudflare's documentation.

---

## 13. Do not build (cut or parked, with reason)

| Item | Reason |
|---|---|
| SME share (B5), `adjudicatarioPMEs` figures | Failed verification (field artefact) |
| Any cause for B1 / "o limite é €20.000" | The in-force limits are in the consolidated CCP, not retrieved (D-3) |
| Weekly leads email / Radar / alerts / accounts / payments | Killed by the data (median ~3 open leads a month); everything is free |
| Supplier-page direct-award share; direct-award or single-bidder per named company | Rule 8–9; v1 decision |
| Anything that **ranks or orders named bodies/companies by a pattern metric**; watchlists of bodies | Rules 8–9 (CUT 100%) |
| Joining Diário da República acts to buyers | No official key (rule 3) |
| Tender outcomes (annulled, deserted) | Not in the data |
| Price benchmarking for buyers; due-diligence / "red flag" reports | Rule 8, defamation |
| Lobbying meetings | No standard format yet (a monthly watcher only) |
| History features: weekly change registry, certified copies, time series | oparlamento.pt holds the history; thin content |
| Head-to-head between two named companies | Legal read first (kept in mind) |
| Consórcios, network view, value-per-category per body | BASE cannot tell a consortium; insinuation; price benchmarking |
| Open tenders board; map by concelho (polygons) | A commodity; polygons need a licence |
| EU-fund sections, SIOE content in downloads | Licence answers pending (D-1, D-2) |
| School pack, "O preço certo", budget amendments by party, consultations | **Wanted, later**; not in this spec |

---

## 14. Decisions and defaults (you are never blocked)

| Id | Decision | Owner | Default until answered |
|---|---|---|---|
| D-1 | **DGAEP licence for SIOE** (blocks M5, B8/B9 buyer-type cuts, ministry/sector) | user (letter) | **Decided 22 Oct 2026 (user): not awaited.** `VP_SIOE` is on by default (`=0` switches it off); M5 is exposed |
| D-2 | AD&C and Recuperar Portugal licence letters (PT2030, PRR) | user | Not needed for M0–M5 |
| D-3 | The consolidated Código dos Contratos Públicos (DRE) to state a cause for B1 | user (optional) | Observation only |
| D-4 | Where built shards are cached | builder + user | GitHub Actions cache keyed on `rulesVersion` + resources' `last_modified`; the preview has its own cache; **no sample mode** |
| D-5 | Years displayed in the Barómetro | user | 2024–2026; older years read only to state stability |
| D-6 | Split `/orcamento`: keep "Quem aprovou" and "Para onde vai o dinheiro"; replace the contracts section with a compact block (M0b) | user | Recommended **yes**; **do not change live content before the user confirms**; until then leave `/orcamento` as it is |
| D-7 | Branch | user | A new branch off `master` named `dinheiro`; never push to `release` |
| D-8 | Wording review of "Porque sem concurso" and "Modificações" before **public** launch | user | Deferred (the site is live for 3 testers); a gate before any public launch |
| D-9 | Name of the menu items | PO | As §7 M6 |
| D-10 | **Formulas confirmed by 001 (22 Oct):** R9 (excluded from both), R10 (largest contract), R12 (+≥1 day), the Municípios subsector (`S131322`), Agenda source years (all five files). **Still to confirm:** nothing | 001 | – |

---

## 15. Reference numbers (use them to self-check; recompute, never copy into code)

**Snapshots:** figures are from the **Oct-18 2026 zips unless noted**; the 247,478 (2025 contracts, €23.73bn) and the Agenda base are older (Oct-11/15). 2025 drifts about +0.06% a week and 2026 +2.6% a week, so **compare with 001's recomputation on the SAME zip, never with these numbers**. The "16.6%" of the Unipessoal pages and the "16.6%" of Agenda rows whose holder has no NIF (13,773 of 83,022) are **two different things**.

BASE 2025 (deduplicated): **247,478 contracts, €23.73bn**; 248k rows before dedupe (247,828). Buyer NIF 100%; suppliers with a NIF 89.4% (no-NIF 9.7–11.7%). 2025+2026: **441,528 contracts, 47,213 pageable entities, 20,003 with ≥3 contracts** (28,521 with ≥2; 13,124 with ≥5), 99.8% of contracts touch a page; buyer-side money on a page 98.9%, supplier side 85.5% / 89.0% / 84.6% (A/B/C denominators). Page mix: buyer-only 3,172, supplier-only 15,893, both 938. 2024–26: 55,351 entities, 26,328 with ≥3. Shards: 42 MB raw / ~13 MB gzip; median 42 KB, max 75 KB; name index 1.05 MB.
Procedures 2025: 62,778 competitive with a bidder list, 28.0k with >1 bidder, 8.5k with a list without NIF; pageable companies entering ≥10 procedures 2,694. Publication lag 2025: median 9 d, p75 39, p90 111; 36% after 20.
Agenda (planned end +30…+365 d from 22 Oct 2026, ≥€5k): all types 83,027 (€12.10bn; no-NIF holder 16.6%; specific 63,710 → open 28,729, renewed 34,981); services+leases 44,763 (€4.22bn) → specific 28,975 → open 17,319, renewed 11,656. Concelho: one 83.4%, none 14.7%, several 1.9%.
Raio-X: 308 municípios, 104,060 contracts, €9.28bn, municípios 75.9% of local-government euros.
Barómetro: see B1–B4, B10 above.

---

## 16. Glossary

**BASE** Portal BASE, the public contracts portal (IMPIC). **NIF/NIPC** tax number of a company/body (9 digits). **CPV** Common Procurement Vocabulary (8-digit code; division = first 2 digits). **Ajuste direto** direct award. **Consulta prévia** invitation procedure. **Concurso (público)** open tender. **Acordo-quadro** framework agreement. **Adjudicante / adjudicatário** buyer / supplier. **Concelho / distrito** municipality / district. **Município** the municipality as a public body (308). **SIOE** register of public-sector entities (DGAEP). **Receipt / `fonte`** the file, field, rule and SHA-256 behind a number. **Shard** one of the 1,000 files that split the entity pages. **Pageable** a NIF that may get a page (R4). **Open / renewed** an ending contract without / with a visible successor (R12). **Gate** a verifier check that blocks a release.
