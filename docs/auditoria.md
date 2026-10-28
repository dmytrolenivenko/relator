# Trust audit

Regular check that everything on the site matches the official sources 100%.
Each finding says **where it shows on the site**, **the official evidence** (file + field + record) and **status**.

Status: `open` · `fixing` · `fixed` · `won't fix` (with reason).

---

## Audit 2026-09-30

Method: 6 independent checks, each with its own parser (not the site's code), against the raw copies in
`web/public/data/raw/` and against the live official sites on the same day.

### Verified OK

| What | Result |
|---|---|
| Raw copies vs receipts | 5/5 files identical (SHA-256 + bytes) |
| Raw copies vs live official files | identical, official data unchanged since download |
| Votes (1,141) | every party position (10,950), dissenter (108), date, result, link reproduced |
| README numbers | 1,141 / 549 / 527 / 480 / 189 / 4 all true |
| Party activity | 0 differences, all 10 groups, all 90 agreement pairs |
| Parties (24) | names, dates, acronyms verbatim; logos byte-identical to TC; seats = 230, match AR page |
| Leaders (9) | all correct; BE none (role ended 2026-08-31) |
| Glossary | 116 definitions verbatim; every `<vp-term>` linked to the right entry |
| Scoring | matches its published rule; no randomness; no-data shows "—", never 0% |
| Hand-typed data | none |

### Findings

Evidence references: **Ini** = `IniciativasXVII_json.txt`, **Glos** = `ar-glossario.html`, **TC** = `tc-partidos.html`, **Org** = `OrgaoComposicaoXVII_json.txt`.

#### Critical: false or misleading on screen

| # | Finding | Where on the site | Official evidence | Status |
|---|---|---|---|---|
| C1 | Vote shown as unanimous, but the official line shows PSD against and CDS-PP abstaining. Site adds its own sentence "todos os grupos votaram no mesmo sentido" and a hand-typed receipt "Aprovado por unanimidade", hiding the line. PSD's vote against disappears from its record. | `/votacoes` (`votes.component.html:97`), party page (`vote-summary.component.ts:18`), receipt (`vote-receipts.ts:31`) | Ini · PJR 1158/XVII · vote 182836 · `unanime = "unanime"` but `detalhe = "A Favor: CH, PS, IL, L, PCP, BE, PAN, JPP / Contra: PSD / Abstenção: CDS-PP"`. Official page shows the same contradiction | fixed: official flag and official line both shown as they are; the hand-typed "Aprovado por unanimidade" and our sentence are gone; contradiction flagged on screen and in the receipt; kept out of scoring |
| C2 | "todos os grupos votaram" is false where a group was absent. | same as C1 | Ini · vote 150529 (PPL 42) `ausencias = ["JPP"]`; vote 139633 (PPL 27) `Ausência: BE` | fixed: no "todos os grupos votaram" sentence anywhere; official `ausencias` shown |
| C3 | 21 votes on a committee substitute text are shown under the original initiative's title. Vote 140044 shows "Lei da Nacionalidade" but was on "perda da nacionalidade" (Código Penal). | `/votacoes`, "Vota tu" (question text), party page | Ini · `Votacao[].descricao` (9 votes) and `IniEventos[].ObsFase` (18 events), never copied by `votes.mjs:159-191`. E.g. vote 140044 `descricao = "Texto de substituição … – Altera o Código Penal, criando a pena acessória de perda da nacionalidade"`. Other ids: 139244, 139247, 171504, 172594, 171235, 171232, 171224, 171221, 171591, 171587, 171229, 171226, 172316, 172587, 172581, 171133, 171136, 172031, 171187 | fixed: `descricao` and `ObsFase` copied word for word and shown under the title (votes, game, receipts); final vote paired by the same description |
| C4 | Official correction notes dropped. | `/votacoes`, receipts | Ini · vote 170873 `descricao = "Nota: votação do PSD corrigida no dia 26/02/2026…"`; vote 172594 `"…Voto do PAN alterado no dia 20/07/2026…"` | fixed: shown with C3 (they live in `descricao`) |
| C5 | The 4 "dividido" votes are not splits: each line lists one group in two columns and leaves another group out. "Dividido" claims something the source doesn't say. | `/votacoes`, "Vota tu", party page; rule in `votes.mjs:78-80,187`, README | Ini · `detalhe` of 140044 (CH twice, PS missing), 171061 (PSD twice, PS missing), 171147 (PSD twice, PCP missing), 171475 (CDS-PP twice, PCP missing). Official page for 140044: "Contra: CH, L, PCP, BE, PAN" | fixed: label is "em mais de uma coluna", rule says it does not claim a split |
| C6 | One contested joint vote is counted twice (also 4 unanimous pairs). | "Vota tu" (asked twice), contested count 527, agreement % | Ini · votes 139244 / 139247: same `data`, `reuniao`, `descricao`, `detalhe`, different ids. Unanimous pairs: 171235/171232, 171224/171221, 171229/171226, 171133/171136 (same `ObsFase`) | fixed: linked records (`alsoRecordedAs`), counted once in game and party figures (5 pairs) |
| C7 | The site calls BE, PAN and JPP "grupos parlamentares", with the glossary pop-up attached, while the glossary says a single deputy cannot form one. | `game.component.html:10`, `game.component.ts:197`, `party.component.html:207`, `parties.component.ts` | Glos · "Deputado único representante de um partido": "não pode constituir um grupo parlamentar". Note: AR data does list them under `GruposParlamentares` | fixed: "partidos" in our text; receipts name the AR list `GruposParlamentares` |
| C8 | Old quiz file still published, with questions we paraphrased ourselves. | built site `/questions.json` | not official; `web/public/questions.json` copied into `dist/` | fixed: legacy quiz files deleted, not in the build |

#### High: claim without source, or our own label

| # | Finding | Where on the site | Official evidence | Status |
|---|---|---|---|---|
| H1 | "votado directamente em plenário" is our inference; false for PJL 386, misleading for 72 more. | `/votacoes`, "Vota tu", receipts (`votes.mjs:169`, `vote-receipts.ts:21`) | Ini · source only says no committee has `Competente = "S"`. Vote 172642 (PJL 386): "Nova apreciação comissão generalidade" in committee 8457 on 2026-01-23, before the vote | fixed: "Nenhuma comissão marcada como competente"; theme = most recent competent committee by the vote date |
| H2 | "Lei" / "Recomendação" are our labels. A rejected bill is labelled "Lei"; the glossary never says "recomendação". | `/votacoes`, "Vota tu" filters | Ini · `IniDescTipo`; Glos · "Projeto de resolução" definition | fixed: official initiative type (`IniDescTipo`) everywhere |
| H3 | Glossary "word for word" is false for 6 definitions (truncated or `&#58;` left in); 4 official terms missing; 1 entry not in the source. "Comissões Parlamentares Permanentes" is shown cut short. | `<vp-term>` pop-ups, `game.component.html:17`, `party.component.html:129` | Glos · second paragraph of "Comissões Parlamentares Permanentes"; "Voto" (339 of 835 chars); "Iniciativa popular de referendo"; missing: Apreciação de Decreto-lei, Conferência de Líderes, Conferência de Presidentes das Comissões Parlamentares, Conselho de Administração; invented: "V. Debate na Especialidade". Cause: regex in `tools/glossary.mjs` | fixed: new parser, 129 terms, every paragraph and line break, "V." cross-references kept, all entities decoded; matches an independent parse on all 129 |
| H4 | Two published laws count as not approved at the final vote (the source has no final-vote entry for them). | party page approval counts (IL, PSD, CDS-PP) | Ini · PJL 279/XVII (id 315727) and PJL 631/XVII (id 356809) have "Lei (Publicação DR)" but no "Votação final global" | fixed: shown as "publicados como lei no Diário da República sem votação final global no ficheiro oficial" (count + list), not counted as approved |
| H5 | Unanimous receipt cites the wrong field (`detalhe`) for a value built from `unanime` + `resultado`. | receipts (`vote-receipts.ts:31`) | Ini · see C1 | fixed: own receipt for the `unanime` field; the line receipt shows the line |
| H6 | Receipt links always serve the **latest** official file, so after AR's next update nobody can re-check our version. | every receipt, `/dados` | AR `doc.txt?path=` tokens: a token from 2025-12-10 still serves today's file | fixing: `tools/archive.mjs` for Cloudflare R2 (create-only upload signed over the SHA-256, read-back check, site links only to verified copies; signer matches the AWS test vector; tested against a stand-in). Waiting for the R2 bucket. Dates of each download = receipts in the committed data files |
| H7 | Name "Vota Patriota": "Patriota" is the self-label of one political camp. No meta description / share tags. | title, header, `index.html` | n/a (bias risk, already noted in README) | fixed 2026-10-02: renamed to Relator.pt; meta description added (factual) |

#### Medium

| # | Finding | Where on the site | Official evidence | Status |
|---|---|---|---|---|
| M1 | Joint committee texts count as an approved law for every contributing party; not disclosed. | party page approvals | Ini · e.g. one text covering PJL 46/48/86/110/114/119 | fixed: written in the laws rule |
| M2 | Theme = first committee marked competent; 2 initiatives moved before their vote, so their theme is wrong. Rule doesn't say "first". | theme everywhere | Ini · 172043 (482/XVII) shown 8457, moved to 8453 on 2026-04-01; 171457 (349/XVII) shown 8460, moved to 8451 | fixed: with H1 (172043 and 171457 now show the committee at the vote date) |
| M3 | 4 cross-party projects signed by deputies only show the author as "Deputados". | `/votacoes`, party page | Ini · 172628 (PJL 414, 32 deputies from 7 groups), 172634, 172631, 140283 | fixed: deputies listed with their party, rule in the receipt |
| M4 | "Every first-reading vote" leaves out 270 projetos de resolução recorded under "Votação Deliberação". | README, `/votacoes` intro | Ini · `Fase = "Votação Deliberação"` | fixed: disclosed in the /votacoes receipt, the party rules and the README |
| M5 | "Todas" agreement column has no denominator; the only number nearby (1092) is wrong for most pairs (1028–1092). | party page (`party.component.html:288-319`) | recomputed from Ini | fixed: "de N" on every agreement cell |
| M6 | "Como vota" sentence omits "sem posição única" (BE adds up to 95%, 81% on Government proposals). | party page (`party.component.html:235-238`) | recomputed from Ini | fixed: sentence includes "sem posição única" |
| M7 | Headings "Como vota" / "Com quem vota" sound broader than the data (first reading only). "Propostas do Governo" hint covers more than the data (Propostas de Lei only). | party page | Ini · phases used | fixed: scope written in the rules; "Iniciativas do Governo" = author "Governo" |
| M8 | Green approval-rate bar reads as a performance score. Red/green for against/for; on `/votacoes` position shown by colour only. | party page, `/votacoes`, "Vota tu" CSS | n/a (bias / accessibility) | fixed: no green/red for positions or results (neutral blue/orange/grey), approval bar removed, answer buttons identical, positions also in text (aria/title) |
| M9 | Default 10 questions are always the newest week, so that week's agenda drives the result. | "Vota tu" | n/a (selection rule) | fixed: equal intervals over the period, rule published in the pool receipt |
| M10 | "Neutro" scores as an abstention: all-Neutro gives "Mais perto: PCP 80%". | "Vota tu" | n/a (scoring label) | fixed: button says "Abstenho-me" (what it scores as) |
| M11 | AR's live deputy list still shows Miguel Matos (PS, Lisboa); the open dataset has him suspended since 2026-08-26, Maria Begonha in his place. Reader who clicks "verify" sees a different name. | party page deputies receipt | Org/InformacaoBase vs `Deputadoslista.aspx` (AR-side inconsistency) | fixed: seat counts verify on the group page; deputy rule says the status is the open-data file's |
| M12 | Undisclosed rules: how a deputy's group is picked; PSD↔PPD/PSD, BE↔B.E. matching (only in a code comment); TC spelling hidden when it differs only in capitals. | party pages, receipts | TC + Org; `parties.mjs:25-33,101-102`, `party-receipts.ts:206` | fixed: group pick and acronym matching in the receipts; TC spelling and TC acronym shown whenever they differ |
| M13 | Logo fingerprints recorded but never shown; `/dados` doesn't list logos. | logo receipt, `/dados` | `parties.json` `logo.sha256`, `logo.sourceUrl` | fixed: logo receipt shows origin URL and SHA-256; /dados lists every logo |
| M14 | Glossary hash can never be re-checked (page changes on every request), so `/dados` would wrongly call it "uma versão diferente". | `/dados` | live Glos: SharePoint per-request tokens | fixed: /dados and the receipt explain that HTML pages can change in technical parts |
| M15 | "0 seats / no deputies" for parties outside Parliament is our inference ("no group"). | party page (`party.component.html:21-23,271`) | Org | fixed: "A sigla … não consta da lista de grupos parlamentares do Parlamento" with its receipt; no "0 seats" |
| M16 | `/dados` says "Nada neste site é escrito à mão" (overclaims); licence texts are our own wording with no link. | `/dados` (`sources.component.ts:17,32`) | n/a | fixed: /dados text says data, not "nothing"; AR licence quoted word for word with link; TC and glossary say the page states no licence (checked) |
| M17 | Google Fonts sends visitor IPs to Google (GDPR on a political site). | `index.html:8-9` | n/a | fixed: Google Fonts removed, system fonts |
| M18 | "Named deputies voted differently from their group" is our reading of the line format; no official legend. (0 violations in data.) | every vote receipt | Ini · `detalhe` format | fixed: rule only says where named deputies appear in the line |
| M19 | Raw files ~103 MB (one 96 MB): over some hosts' per-file limit; doc says 5.5 MB. Raw copies not in version control, no timestamped public record. | deploy, `/dados` | `docs/estrategia-negocio.md` (since merged into docs/produto.md) | open: hosting decision (96 MB raw file vs host limits) and first commit are yours |

#### Low

| # | Finding | Where on the site | Official evidence | Status |
|---|---|---|---|---|
| L1 | 215 titles trimmed of leading/trailing spaces while we claim "word for word". | `/votacoes`, "Vota tu" | Ini · `IniTitulo` (`votes.mjs:165`) | fixed: titles not trimmed |
| L2 | Ties keep the file order, so PSD always comes first. | "Vota tu" result, party allies | n/a | fixed: tie order (official file order) written in the scoring and agreement rules |
| L3 | `votes.mjs` accepts up to 2% unreadable vote lines instead of stopping (rule 10). 0 today. | pipeline (`votes.mjs:203`) | n/a | fixed: any unreadable token stops the build |
| L4 | "Em Portugal há 24 partidos" → should be "24 partidos registados no Tribunal Constitucional". | home (`parties.component.html:5-7`) | TC | fixed: "24 partidos registados no Tribunal Constitucional" |
| L5 | Receipt says "Tema com mais iniciativas: Saúde: 11 (seguinte: 11)" while the page hides tied themes. | party receipt (`activity-receipts.ts:57-59`) | recomputed | fixed: receipt reports the tie |
| L6 | "Últimas iniciativas" breaks same-day ties by an undisclosed id. | party page | Ini · `IniId` | fixed: tie-break written in the rule |
| L7 | 6 cross-party deputy initiatives count for no group (implied, not stated). | party page | Ini · 315885-7, 356114-6 | fixed: written in the proposals rule |
| L8 | Glossary: 15 trailing "V. …" cross-references dropped; paragraph breaks merged in 5; "Primeiro- Ministro". | `<vp-term>` | Glos | fixed: with H3 |
| L9 | Former-name notes from TC dropped (e.g. PAN "[ex-Partido pelos Animais e pela Natureza]"). | party page | TC | fixed: TC note shown word for word (e.g. PAN "[ex-Partido pelos Animais e pela Natureza (PAN)]") |
| L10 | Same source shows two download times / two URLs depending on load order. | receipts | `sources[]` in each JSON | fixed: same bytes keep the earliest download time |
| L11 | Date shown in two formats (1975-01-17 vs 17-01-1975); "Com deputados = 10" rule says "grupos parlamentares". | party receipts | TC | fixed: TC date format everywhere; home rule text corrected |
| L12 | Some values have no receipt: ids, links, type number; committee name receipt cites `ar-iniciativas` instead of `ar-orgaos`. | receipts | `votes.mjs:98,163-190` | fixed: type+number receipt cites IniNr/IniLeg; links receipt; theme name cites Composição de Órgãos |
| L13 | Parser safeguards missing: party row without logo skipped silently; acronym collision overwrites silently; deputy leaving a group would make the page say "229 lugares" with only a warning. | pipeline (`parties.mjs:57,144,214`) | n/a | fixed: unreadable register row, acronym collision and seat holder without group all stop the build |
| L14 | README says 122 glossary terms; file has 126 entries. | README | `glossary.json` | fixed: README updated (129 terms) |

### Found while fixing (2026-10-01)

| # | Finding | Where on the site | Official evidence | Status |
|---|---|---|---|---|
| N1 | Today's official deputy file gives no current situation for 2 deputies (the PS seat for Lisboa), so the seat count is 229. | home, PS page | InformacaoBase · DepCadId 6706 Miguel Matos: last entry "Suspenso(Eleito)" ending 2026-09-29; DepCadId 6893 Maria Begonha: "Efetivo Temporário" ending 2026-09-29; no newer entry. Yesterday's file had none of these | fixed: not counted, and named on screen with their last official situation and end date (nothing guessed) |
| N2 | Official data was updated overnight: the rebuild uses today's Iniciativas file (`f41a51dbbae1…`, 96,430,983 bytes). | all vote pages | receipts on /dados | info: counts above are from the new file and are printed on every run |

### Decisions

- **Source contradicts itself (C1):** we don't choose. Show the official flag and the official line as they are, plus a note that they disagree. Not used for scoring until the source agrees with itself ("when in doubt, don't show it").
- **Source typos (C5):** shown as the source has them, labelled for what they are ("aparece em mais de uma coluna"), never "fixed" by us.
- **Source gaps (N1):** never filled in. What the file lacks is said on screen, with the last thing the file does say.
- **Our own words:** only interface text and rules. Any statement about the world is the source's, word for word, or a count with its calculation.

---

## Audit 2026-10-06: production readiness

Before the first automatic PROD run. Method: 4 independent checks, none using the site's own code as the oracle.

1. **Live pages:** a real browser (Chrome, Playwright) on the TEST site (`master-relator…workers.dev`, commit `1f4726f`), every route at 1366×768 and 375×812.
2. **Data and links:** receipts, copies, cross-file consistency, 10,854 external links (sampled per pattern).
3. **Pipeline and deploy:** `tools/*.mjs` and both workflows, traced through first run, day 2, source change, same-day rerun and failures.
4. **Words and claims:** every user-visible sentence against `docs/verificabilidade.md`.

Status: `fixed*` = fixed in the working tree, not yet committed or deployed.

### Verified OK

| What | Result |
|---|---|
| Page loads | 262 routes × 2 viewports = 524 loads (229/229 deputies, 24/24 parties): 0 console errors, 0 failed requests, 0 broken images, 0 "undefined/null/NaN", 0 mojibake |
| Internal links | 258 unique paths valid; deep links and hard reloads work on every route; bad slug/id shows "não encontrado" |
| Receipts on screen | 496 `fonte` buttons on 38 pages, 1,692 receipt items: each has the source link and field; 928 have "Ver no site oficial"; Escape and the mobile sheet work |
| Receipts in data | 17,008 `src` objects: 0 dangling `source`, 0 missing `field`, 0 `value` without `src`; 702 `sources[]` entries in 235 files all point to an existing copy with matching SHA-256 and bytes |
| Copies and logos | 8/8 raw copies and 24/24 logos match their receipts; logos byte-identical to the live TC files |
| Counts | seats add up; vote profiles (10 parties × 2 scopes) and agreement (90 pairs × 2 scopes) recomputed with 0 differences; 1,171/1,171 vote rows match on screen |
| /votacoes | 70 filter states match an independent count; "Mostrar mais" reaches all 1,171 rows |
| Vota tu | 3 games recomputed by hand from `SCORE_RULE`: same scores, ties and verdict; question pick matches the published rule |
| External links | 144 checked (all single URLs, 25 per large pattern): 143 OK, 1 bot-blocked site that only appears as text in a biography; no 429 from either official site |
| Hand-typed data | none in `web/src` |
| Wording | no "Vota Patriota" / "Pages" leftovers; glossary verbatim (14/14 keys); C1–C8 and H1–H5 from 2026-09-30 still hold, except the regressions listed below |

### Findings

#### Blockers: must be fixed before Deploy PROD is enabled

| # | Finding | Where | Evidence | Status |
|---|---|---|---|---|
| B1 | "A nossa cópia" opens the home page, not the file. The production build leaves `data/raw/` out, so the link falls back to `index.html`. A reader checking the SHA-256 gets a different value and may think we altered the file. | receipt panel on every page, `/dados` (8 links) | `/data/raw/0b6a5b770f37-InformacaoBaseXVII_json.txt` → `200 text/html`, 1,462 bytes; `receipt-panel.component.ts:57`, `sources.component.ts:51` fall back to `s.copy` | fixed*: the link only shows when the archive copy exists; texts about "a nossa cópia" only appear then |
| B2 | Archive would store the big files again every day. An unchanged file keeps no `copiedAt`, so its date folder became "today" on every run: about 148 MB a day of permanent duplicates in a bucket where nothing can be deleted. Introduced by the date-folder layout of `1f4726f`. | `tools/archive.mjs` | `run.mjs:138` ("same" branch) keeps the fresh receipt; `copiedAt` is only set at `run.mjs:167` | fixed*: before uploading, the script lists `original/` and reuses the address of a file already there, under any day |

#### High

| # | Finding | Where | Evidence | Status |
|---|---|---|---|---|
| H1 | Original HTML pages would be served as live pages on `arquivo.relator.pt`, with the source's scripts running on our domain, permanently. | `tools/archive.mjs` | `tc-partidos.html` has 11 `<script>` tags, `ar-glossario.html` 50 | fixed*: stored as `text/plain`, bytes and SHA-256 unchanged |
| H2 | A history upload that fails halfway blocks every deploy for the rest of the UTC day (each rerun hits the lock and throws). | `tools/history.mjs` | `putChecked` threw on 412 with other bytes | fixed*: the day is skipped with a warning and the deploy goes on |
| H3 | Empty official records are counted as activity: 50 deputies show "1 intervenção em plenário" that is an empty row, and 94 deputies' hearing counts include 101 empty entries. | `/deputado/:id` | AtividadeDeputado: 326 `Intev`, 553 `Audicoes`, 52 `Audiencias` with every field null, e.g. `deputados/1992.json` | fixed*: records with every field empty are skipped, and the speech and hearing rules say so |
| H4 | Published data is from 2026-10-02 and is out of date: BE shows 0 seats and the total is 229, while today's file has Fabian Figueiredo "Efetivo Definitivo" since 2026-10-01 (230, BE 1). | home, BE page | InformacaoBase today vs receipt `0b6a5b77…` | open: the first PROD run refreshes it |
| H5 | Seat wording states a number the source doesn't give: "Os 229 lugares"; BE "0 lugares" on its card and page reads as "BE has no seats". | `parties.component.html:18,63-64`, `party.component.html:27-28` | Parliament has 230 seats; 229 = deputies whose current status we can read (N1) | fixed*: "lugares contados"; a party whose deputies have no current status shows "situação atual dos deputados não indicada no ficheiro", not 0 |
| H6 | "Seguir uma votação" calls an edited vote line "real", and explains `5-PSD` with a reading the source has no legend for (M18). | `how.component.ts:128-143` | vote 172249 also has "3-PS" and eight names | fixed*: called an abbreviated example of vote 172249 with its link; "5-PSD" reading labelled as the site's rule (no legend in the file) |
| H7 | Readers are pointed to the code ("no código, em tools/", "histórico do repositório"), but the repository is private. | `sources.component.ts:88-89` | GitHub returns 404 to the public | fixed*: mention removed; publishing the code is a later decision |
| H8 | "Sempre possível ver o que a fonte oficial dizia num dado dia" and "confirmar que são iguais" overclaim: copies exist only when our data changed, nothing before the first run, and official files change. | `sources.component.ts:73`, `how.component.ts:55-56` | `run.mjs` step 3 | fixed*: "continua a ser possível descarregar a versão de cada ficheiro oficial que produziu os dados do site"; how page says the official file of today may be newer |
| H9 | Branch protection on `release` (if any) would reject the bot's daily data push. | `deploy-prod.yml` | repo settings not visible to the audit | checked: no protection on `release` (owner) |

#### Medium

| # | Finding | Where | Status |
|---|---|---|---|
| M1 | `arquivo.relator.pt` was never checked before the first upload: a file uploaded while it doesn't answer stays forever, never read back. | `tools/archive.mjs` | fixed*: checks the public address answers 404 before the first upload of a run |
| M2 | `npx --yes wrangler` unpinned, running with the Cloudflare token. | both workflows | fixed*: `wrangler@4.147.0` |
| M3 | The write token stays in `.git/config` while npm runs third-party install scripts. | `deploy-prod.yml` | fixed*: `persist-credentials: false`, token passed only to the push |
| M4 | TEST site can be indexed by search engines. | `deploy-master.yml` | fixed*: `X-Robots-Tag: noindex` on the TEST build only |
| M5 | Healthchecks ping URL inlined in the shell command. | `deploy-prod.yml` | fixed*: passed through `env` |
| M6 | Glossary pop-ups run off the screen on phones (21 terms, page gains sideways scroll). | `term.component.ts` | fixed*: pinned to the bottom of the screen below 600 px; checked at 375 px |
| M7 | Deputy pages say "votou de forma diferente do seu grupo", but the code only counts where the name appears in the line (M18 regression). | `deputy.component.html:65`, `deputy-activity.ts:176,208`, `deputies-activity.mjs:92` | fixed*: "aparece nomeado na linha oficial", column of the name and of the party's sigla |
| M8 | "grupo (parlamentar)" in our own text, also for BE/PAN/JPP deputies (C7 regression). | `deputy.component.html:8,65`, `game.component.ts:207-216`, `party.component.html:111,240` | fixed*: "partido" in our text |
| M9 | How-it-works text still says "concordo, neutro ou discordo" and "lei" for bills (M10 and H2 regressions). | `how.component.ts:147-158`, `game.component.ts:108,207` | fixed*: "Concordo, Abstenho-me ou Discordo"; "projetos e propostas de lei" |
| M10 | Smaller overclaims: "de cada projeto" on /votacoes (270 resolutions excluded), tie sentence wrong when only some tie, "Mais/Menos vezes" ranked by %, "Dados abertos" for non-open sources, "copiar e contar, mais nada", "sem deputados". | `votes.component.html:6-10`, `game.component.html:153`, `party.component.html:230-231`, `app.component.ts:29-31`, `how.component.ts:65-67`, `parties.component.html:10` | fixed* |
| M11 | Out-of-date "A seguir nesta página" box (questions already exist; shows on 14 parties outside Parliament). | `party.component.html:306-308` | fixed*: removed |
| M12 | Accessibility: vote positions conveyed by colour + `title` only (M8 incomplete), radio/toggle buttons without state, a link label hides a percentage. | `vote-summary.component.ts:25`, `votes.component.html:18-21,111`, `game.component.html:21-25,199`, `party.component.html:255` | fixed*: sr-only position text, aria-pressed on filters, hemicycle and agreement links named by their visible text |
| M13 | Green/red for "Com resposta" / "Sem resposta registada" on deputy pages. | `activity-list.component.ts:58-59` | fixed*: neutral badges |
| M14 | Page titles have no party/deputy name; no og: tags, no favicon (`/favicon.ico` → index.html); unknown URLs silently go home. | `app.routes.ts`, `index.html` | fixed*: name in the tab title, og: tags, favicon, "Página não encontrada" |
| M15 | No operator/contact/privacy note. No cookies, analytics or third-party requests (good); Cloudflare sees visitor IPs. | site-wide | decision: consider a short "Sobre" page (DL 7/2004 art. 10 may apply: check) |
| M16 | `deputados/shared.json` (3.1 MB, 352 KB brotli) loads on every deputy page; data JSON revalidated on every visit. | `web/public/data` | open (performance, not correctness) |

#### Low

| # | Finding | Status |
|---|---|---|
| L1 | "N relatórios, as mais recentes primeiro" (gender). | fixed*: "mais recentes primeiro" |
| L2 | Spelling norm mixed: ~25 pre-AO90 forms in our text ("actual", "exacta", "actualizar") next to AO90 ("atividade", "projeto") and official data ("Efetivo"). | fixed*: AO90 everywhere in our text, as the official data |
| L3 | Locale `pt` is pt-BR formatting ("96.430.983"); `lang="pt"`. | fixed*: pt-PT formats, `lang="pt-PT"` |
| L4 | "Símbolo do Iniciativa Liberal", "deputados do IL" (gender agreement with party names). | fixed*: "Símbolo: {nome}", "de {sigla}" |
| L5 | Same file shows two download times in different JSON files (L10 regression: `keepRaw` stamps a new time per call). | fixed*: one time per file per run; verified 0 of 8 files with two times |
| L6 | "A carregar…" stays under the error banner when a data file fails. | fixed* |
| L7 | Receipt says "—" where the page says "Nenhum registado" (BE leader); mixed date formats (1983-03-02 vs 02-03-1983). | fixed*: same text in page and receipt; dates stay in each source's own format |
| L8 | Vota tu shows the initiative type before the answer, which hints at the proposer (Proposta de Lei = Government). | decision |
| L9 | Search is accent-sensitive ("habitacao" 0, "habitação" 42); themes with 0 votes selectable. | fixed*: accent-free search; 0-vote themes hidden; inverted period explained |
| L10 | Some glossary terms inside buttons can't be opened on touch; Back with the receipt panel open leaves the page. | touch: definition already shown in the opened list (no change); Back: won't fix for now (a fix needed history tricks against the router, too fragile for the gain) |
| L11 | 4,657 official links use `http://` (all redirect to https). | won't fix: the link is copied as the source gives it |
| L12 | README numbers and "Status (30 Sep 2026)" out of date; `verificabilidade.md` rule 6 still says copies are published in `data/raw/`. | fixed* |
| L13 | GitHub may disable scheduled workflows after 60 days without repo activity (summer recess is close to that). | covered: Healthchecks alerts if the daily run stops |

### Earlier items updated

- **H6** (receipt links serve the latest official file): archive ready (R2 bucket `relator-arquivo`, lock `keep-forever`, `arquivo.relator.pt`); closes with the first PROD run.
- **M19** (hosting): decided. Site on Cloudflare Workers (`relator.pt`), raw copies in R2 (not in the site build), so the 96 MB file is no longer a problem.
- **N1**: the PS case is gone; today's gap is BE (see H4/H5).

### Re-test after the fixes (2026-10-06)

- **Pipeline, end to end** against a fake R2 (same S3 calls, signer checked against the AWS test vector): first run from an empty machine (fresh downloads → 32 files archived under `original/2026-10-06/`, 237 files in `history/2026-10-06/`); day 2 with `raw/` wiped → 0 uploads, nothing to commit; archive address down → stops before any upload; history day broken halfway → skipped with a warning, deploy goes on; a new version of a file → stored under the day it enters the archive.
- **Fresh data:** 230 seats (BE 1), 0 empty activity records, 1 download time per file, 32/32 archive links match the stored bytes, 0 pre-AO90 spellings in rule texts.
- **Pipeline re-review:** no blocker; hardening applied (partial listings stop the run, XML keys decoded, SigV4 query encoding, today's date for new archive keys, address check against an archived file, warnings shown in Actions, TEST checkout without token).

### Found while re-testing

| # | Finding | Where on the site | Official evidence | Status |
|---|---|---|---|---|
| N3 | Today's official Atividade dos Deputados file is valid in form but wrong in content: plenary speeches moved to other deputies (same text under new ids, one speech attached to up to 7 deputies). Published as is, André Ventura would show 199 → 0 speeches, Inês de Sousa Real 303 → 0, Rui Rocha 78 → 0; 15 deputies with 20+ speeches → 0, and many hearing counts collapse. | deputy pages | `ar-atividade:3e2444acd013` (2026-10-06) vs `7c99db1dce94` (2026-10-02); e.g. IntId 505088 (deputy 6537) reappears as 505079–505085 on 6 other deputies | fixed*: `deputies-activity.mjs` stops the run when a deputy with 20+ speeches or hearings drops to less than half; the site keeps the last good data. Override after checking parlamento.pt: "Run workflow" → *accept_data_drop* (`VP_ACCEPT_DATA_DROP=1`) |
| N5 | Today's official Iniciativas file drops a whole initiative that parlamento.pt still shows: Projeto de Lei 642/XVII (approved in the final vote on 2026-07-17, published). Published as is, its vote 172423 would vanish from /votacoes and from its authors' party pages. | /votacoes, party pages | `ar-iniciativas:20a5915c118c` has no IniId 356854; `4f1b38754948` (2026-10-02) and DetalheIniciativa.aspx?BID=356854 have it | fixed*: `votes.mjs` stops the run when a published vote is no longer in the file; same override (*accept_data_drop*, `VP_ACCEPT_DATA_DROP=1`) |
| N6 | Small display bugs found in the last pass: two date formats on one line ("entrada 27-09-2026 · última fase: Anúncio (2026-09-30)"), birth dates as 1978-08-31, tab title on "não encontrado" pages, "nomeado" for women, toggles without `aria-expanded`, a missing full stop on /dados. | party and deputy pages, /dados | final browser pass | fixed* |
| N4 | A file archived again on a later day keeps the earlier day's address, and the published copy of an unchanged glossary page points at the first day's bytes (the receipt note explains it). | archive, `/dados` | sandbox day-2 run | info: by design |

### Final round (2026-10-06, evening)

Four whole-app checks again, on the final code: pipeline and deploy (all code, not only the changes), every sentence against the rules, every page in a browser (TEST-like and PROD-like data), data and links against the raw official files.

**Pipeline:** GO with conditions, no blocker. Fixed*:

- a third stop in `parties.mjs` when a valid file looks wrong against the published data (total seats move by more than 5, a party by more than max(3, 25%), the TC register loses more than 2 parties, or no parliamentary leader found); same override;
- an overridden run prints every accepted change as a `::warning::` line in Actions;
- a logo is kept only if it really is an image (PNG/GIF/JPEG signature, content type); an HTML error page can never be archived as a logo;
- `deputies-activity.mjs` writes the deputy files only after its checks pass (a stop no longer leaves half the files written);
- two rule claims now checked on every run: every first-reading vote is a plenary vote (`tipoReuniao` "RP"), and PER = Pergunta / REQ = Requerimento for every question in both files;
- names and acronyms from the TC page go through the entity check;
- `archive.mjs` checks `arquivo.relator.pt` on every run, not only when uploading; "folder" keys ignored; rule texts say "com uma regra que impede alterar ou apagar";
- the PROD workflow has a **skip_data** option: deploy the site code with the committed data (no download, archive or history), for when an official file is wrong;
- `tools/README.md` has a runbook: "When the daily PROD job stops".

Re-tested end to end (fake R2, fresh downloads): without override the run stops on today's files before any upload; with override it completes and prints 72 warnings; day 2 changes nothing.

**Wording:** no blocker. Fixed*: "Votos apresentados" (it also counted "Debates Diversos") → "Votos e outras atividades"; text that assumed a man on women deputies' pages ("nomeado", "Relator"); words the source doesn't use ("assinadas", "participou", "em representação da Assembleia"); "Lugares no Parlamento" → "Lugares contados"; "grupos parlamentares" left in rule texts; dates in DD-MM-YYYY everywhere in our text (incl. "Verificado na fonte a …"); overclaims on the how page; "nas contagens" where only the percentages are meant; singular/plural ("1 publicados", "1 iniciativas"); rule texts aligned with the code (same-vote fields, initiative order, empty records, ties at the end of the score list).

**Pages:** GO, no blocker or high. ~1,050 loads in both modes, 0 console errors, 0 failed requests; 3,550 receipts opened; 195 filter states and 11,230 party positions match an independent count; 6 Vota tu games recomputed by hand. Fixed*: role codes without a legend (**CGP**, **Vice-CGP**) no longer shown on deputy pages (rule 9; parlamento.pt's biography page writes "Coordenador GP" — showing that would be a hand-typed translation; owner decided 2026-10-06: keep hidden, less risk); score receipt singular/plural; month format in the Vota tu rule; the initiatives list says its real order; headings on "não encontrado" pages; the vote example keeps the official spacing ("Contra:PSD").

**Data and links:** independent parser against the raw official files, both datasets: 0 differences in 11,710 party positions, 1,171 votes field by field, every profile, agreement, law and theme count, 229 biographies (14 fields each), 129 glossary definitions verbatim, 3,297 questions; archive and history byte-identical; links: every sampled URL returns the real page (25/25 biographies, 25/25 initiatives, groups page) and page 1 of every Diário issue we link to opens (111/112; debates.parlamento.pt is slow, up to ~2 min, also verified by the owner). The one exception is a source error: Diário I série n.º 62 (plenary of 04-03-2026, as the official file says) is filed on debates.parlamento.pt under 03-03, so the ~30 links built from the official date are 404. Left as the file gives it (a hand-typed address would break rule 9); to report to the AR. Fixed*: former-name notes written straight after the date in the TC register (ADN "[ex- PDR – Partido Democrático Republicano)", A)T "[ex-PURP]") were dropped — the whole date cell is now read; rule texts now name the question date fallback (DtEntrada), the whitespace merged in subjects, trimmed committee names, and how "última fase" is chosen; the deputy page ignores empty official records even in data built before the pipeline rule (committed 2 Oct data).

**Left on purpose:** until the first clean PROD run, the committed 2 Oct data keeps its old rule texts ("actual", "activo", "grupo"), BE at 0 seats and two download times for one file (the code already fixes all three; regenerating old data by hand would fake receipts); Back with the receipt open leaves the page; Vota tu shows the initiative type before the answer (decision); "Sobre"/privacy page (later); `shared.json` size; http:// official links (as the source gives them); Actions pinned by tag and npm install scripts allowed (supply-chain hardening, later); the archive grows with every new official version (by design).

---

## Audit 2026-10-08: changes after the 2026-10-06 audit

Scope: everything after `a228b8e`, the code the previous audit covered. In production: `3c3b04d` (header, footer, data-flow docs), `7199916` (redesign, home split, `summary.mjs`, flags instead of stops) and the data run `9879247` (2026-10-07). Not committed: the `/iniciativas` page, the new `/votacoes` filters, party page cards and in-place lists, header changes, info pop-ups, the back link.

Method: 4 checks, none using the site's own code as the oracle.

1. **Data:** the production data (`release` at `9879247`) and the raw official files it cites, downloaded back from `arquivo.relator.pt`; an independent parser for every new or changed value.
2. **Pipeline:** every changed script and the PROD workflow, read and run in a sandbox on the 2026-10-07 official files, in normal and override mode.
3. **Pages:** a real browser (Chromium, Playwright) on the working tree at 1366×768 and 375×812; filter counts against independent counts; receipts opened.
4. **Words:** every user-visible sentence added since `a228b8e`, against `docs/verificabilidade.md`.

Status: `fixed*` = fixed in the working tree, not yet committed or deployed. `decision` = for the owner.

### Verified OK

| What | Result |
|---|---|
| Archive | 8/8 official files cited by the production data, downloaded from `arquivo.relator.pt`: bytes and SHA-256 equal their receipts; 24/24 logos archived = local copy = receipt |
| Production numbers (`summary.json`, home page) | votes 1,171 (every row's id, initiative and result equal the raw file), seats 230, parties 10, contested 1,121 (= `activity.json`), approved laws 129, latest 5 votes, 16 theme counts: all equal an independent count; 0 receipts pointing to a missing source |
| Flags published on 2026-10-07 | 45 (37 hearings, 8 speeches): "was" = the count published before (`d66afd9`) in 45/45, "now" = the published count in 45/45, the flag is stored on the deputy's page in 45/45 |
| Pipeline, normal mode (sandbox, 2026-10-07 files) | `votes.mjs`: `votes.json` rows identical to production; `byParty` identical (nothing lost on party pages). `deputies-activity.mjs`: 231/231 deputy files identical to production apart from times and the daily download address; same 45 flags |
| `/iniciativas` data (new) | 2,319 initiatives = 2,319 records of the official file; type, number, title, entry date, last phase, authors, first-reading result, final overall vote: 0 differences against an independent read |
| Party links → full lists | `/iniciativas` reproduces every party's total, type and first-reading counts (10 parties); `/votacoes` reproduces "Como vota" (10 parties × 4 positions × 2 scopes = 80 states) and "Com quem vota" (90 pairs × same / different = 180 states): 0 differences, each also equal to the party page |
| `/iniciativas` filters | 22 filter states = independent count; "Mostrar mais" reaches every row (IL 142/142) |
| Pages | 316 routes × 2 viewports = 632 loads (229 deputies, 24 parties, 47 votes, filtered lists, not-found pages): 0 console errors, 0 broken images, 0 horizontal overflow, 0 "undefined/NaN/null"; the only failed request is the expected 404 behind `/deputado/0` ("não encontrado" shown) |
| Receipts on new and changed pages | 260 opened on 11 pages (incl. open in-place lists): 1,902 items, each with a value, a field and a link to the official source; every file listed has its official link |
| Back link, header, info pop-ups | chains walked forward and back (up to 12 steps), reload keeps the chain, a `voltar` pointing outside the site is ignored |
| Stale data after a clean run | the run swaps the whole data folder, so `flags.json` is removed when there are no flags (`git add -A` records the deletion) |

### Findings

| # | Finding | Where | Evidence | Status |
|---|---|---|---|---|
| A1 | Since `7199916`, the four checks the previous audit made stop the run (N3, N5, the third stop in `parties.mjs`, biographies) publish the data with a flag instead. The 2026-10-07 run published 45 flagged counts, 11 of them now 0 (e.g. Hugo Soares speeches 159 → 0, Paulo Núncio 226 → 0, Pedro Pinto 209 → 0, Cristóvão Norte hearings 66 → 0). | deputy pages, home notice | `ar-atividade:0529f05c7698` (2026-10-07): for the 8 flagged speech counts the file has one record with every field empty; of their 797 earlier speech ids (`7c99db1dce94`, 2026-10-02), 767 are absent from the new file and 30 appear under other deputies; the file as a whole has more speech records (6,069 vs 5,503) | kept (owner, 2026-10-08): daily updates never stop because an official file is broken; the data is published as the file gives it, with automatic notes that say which data looks wrong. Fixed*: the notice now names the affected lists and how many deputies each (e.g. "Audições e audiências: 37 deputados; Intervenções em plenário: 8 deputados") |
| A2 | `/sobre` said that a file that "parecer errado" is not published. Since `7199916` it is published with a flag. | `/sobre` | `about-text.component.ts:26`; behaviour in A1 | fixed*: two sentences, one for unreadable files (nothing published) and one for large changes (published as the file gives it, with a note and the previous value) |
| A3 | `/sobre` said the site "não guarda nada no teu navegador". The home page keeps the last chosen district in `localStorage`. | `/sobre`, home | `district-deputies.component.ts:16-17` | fixed*: the sentence now says what is kept |
| A4 | `/procurar` said "deputados em funções": our term. The data is the deputies with current status "Efetivo…". | `/procurar` | `search.component.ts:72`; rule in `summary.json` seats | fixed*: "deputados com situação atual "Efetivo…"" |
| A5 | An override run (*accept_data_drop*) no longer left a trace: `warnAccepted` was removed with the stops, so accepted changes were dropped silently (previous audit, final round: "an overridden run prints every accepted change as a `::warning::` line"). | `tools/*.mjs`, Actions log | `git diff a228b8e -- tools/lib/official.mjs` | fixed*: the changes are still found in override mode and printed as `::warning::` lines (sandbox: 45 lines, 0 flags; normal mode unchanged, 45 flags) |
| A6 | On production, the deputy summary sentence gives a flagged count without a mark ("0 intervenções em plenário"); the tile and the note below do mark it. | `relator.pt/deputado/4300` | live page text | fixed* (before this audit, in the working tree): the sentence no longer repeats the counts |
| A7 | "Aprovado na votação final global" now also appears on 203 Projetos de Resolução and 3 Apreciações Parlamentares (before: laws only). The source has a "Votação final global" phase with result "Aprovado" for each. | `/iniciativas`, party lists | `Votacao[].resultado` in phase "Votação final global" | kept (owner, 2026-10-08): show everything the source gives |
| A8 | Author shown as the file writes it: "PAR" on 81 initiatives. The file gives no legend for it (rule 9). | `/iniciativas` | `IniAutorOutros.nome = "PAR"`, `sigla = "R"` | kept (owner, 2026-10-08): shown as the file writes it; rule 9 squared with it in A14 |
| A9 | Two sentences are our own judgement about the world: "Uma descida tão grande é invulgar…" (deputy flag note) and "Uma votação não costuma mudar depois de publicada" (changed-vote note). | deputy pages, `/votacao/:id` | `deputy.component.html:81`, `vote.component.ts:24` | fixed* (owner, 2026-10-08: nothing of our own): both now say "Pode ser uma mudança real ou um erro no ficheiro oficial."; the notice and `/sobre` no longer say "mais do que o habitual" but "mais do que os limites que o programa verifica" |
| A10 | A published vote that leaves the official file is removed from `/votacoes` and the party pages, and is only named in the notice (flag `vote-gone`). None on 2026-10-07. | pipeline | `votes.mjs` flags block | kept (owner, 2026-10-08): publish the available data; a vote that leaves the file is named in the notice |

### Not changed by this audit

Raw-file evidence for A1 is in the archive: `original/2026-10-07/ar-atividade/7c99db1dce94-AtividadeDeputadoXVII_json.txt` (the 2026-10-02 version) and `…/0529f05c7698-AtividadeDeputadoXVII_json.txt` (2026-10-07). Checked against parlamento.pt's own pages in the second round (below): they still list the speeches.

### Severity (both rounds)

Same scale as the earlier audits: **Critical** = false or misleading on screen; **High** = claim without source, or our own label; **Medium**; **Low**.

| # | Severity | Live on relator.pt until the next deploy |
|---|---|---|
| A1 | High (published counts the official file got wrong): accepted by the owner, shown with notes | yes, with notes |
| A2 | Critical (`/sobre` said suspicious files are not published) | yes |
| A3 | Critical (`/sobre` privacy sentence false) | yes |
| A4 | High (our own label "em funções") | yes |
| A5 | Medium (override left no trace) | pipeline |
| A6 | High (flagged count in the deputy summary sentence, unmarked) | yes |
| A9 | High (our judgement: "invulgar", "não costuma", "habitual") | yes |
| A11 | Critical | yes |
| A12 | Low | yes |
| A13 | Medium | no |
| A14 | High (code without a legend, rule 9 inconsistent) | no (/iniciativas is not deployed yet) |
| A15 | Medium (a wrong file could stop the daily run) | pipeline |
| A16 | Low (wording drift between the places that describe a flag) | yes (vote note spacing) |

### Remaining checks (2026-10-08, second round)

| What | Result |
|---|---|
| Vota tu | 6 games played in the browser (default 10, 20 all "Concordo", with resolutions, almost all skipped, 1 theme over 6 months, 2 themes + "sem comissão" over the whole term): questions picked, points, percentage, order and "mais perto" (incl. a tie) equal an independent calculation from `votes.json` and the published `SCORE_RULE`; every share link reopens the same result; a link with a wrong fingerprint, too many answers, an unknown theme or a bad month is refused with the message |
| Archive list (`/sobre#historico`) | 38/38 entries (285.6 MB): address works, size = listed, fingerprint in the name = the real bytes; the 32 files the data cites are all in the list |
| History snapshot 2026-10-07 | 239 files in the manifest; 235 byte-identical to the published data; `archive.json`, `flags.json`, `glossary.json`, `parties.json` have the same content with different formatting; sampled files read back = manifest fingerprint |
| GitHub issue step | the step's script run with a stand-in for `gh`: opens the issue on the first flagged run, nothing while the list is the same, edits + comments when it changes, closes when it is empty, nothing on a *skip_data* run. Not checked: the real issue on GitHub (no `gh` here, private repository) |
| External links | 36/36 open the expected page (deputy activity pages, initiative pages of every non-party author, Sobre, footer sources) |
| Home values | seats, 230 seat dots, legend per party in the official order, "Mais 14", every district's deputy list, 16 theme counts, the latest votes in order, the 4 numbers shown: all equal the data; a theme chip opens `/votacoes` with the same count |
| Worked example on Como funciona (typed, labelled "encurtado") | still equal to the official line of vote 172249 |
| A1 against parlamento.pt's own pages | checked 2026-10-08 (plain HTTP fetch; the page only rejects automated browsers) for 2 of the 8 flagged speech counts. Hugo Soares (`ActividadeDeputado.aspx?BID=4300`): latest 5 speeches listed, newest 2026-07-17 "Sobre “Exames Nacionais”"; we publish 0. Paulo Núncio (BID=8723): latest 5 listed, four on 2026-07-17; we publish 0. Both speeches are in the 2026-10-02 file (`7c99db1dce94`) and missing from the 2026-10-07 file (`0529f05c7698`): the open-data file is wrong, not the deputies' activity. The flags are right |

| # | Finding | Where | Evidence | Status |
|---|---|---|---|---|
| A11 | "Como funciona" said "Se o formato oficial mudar, ou um valor não for o esperado, o programa para com um erro." Since `7199916` an unexpected value is published with a note. | `/sobre#como-funciona` | `how.component.ts:73` | fixed*: unreadable file → stops, nothing published; value beyond the limits → published as the file gives it, with a note |
| A12 | The `fonte` button stuck to the word before it in 6 places ("ficheiro oficialFontes (12)", "Mais 14Fontes (3)", "Lugares não contadosFontes (2)"): Angular drops a space between two elements. | home, `/partidos`, `/deputados`, party page | rendered text of every page | fixed*: `&ngsp;` (the space Angular keeps) in all 6 |
| A13 | Starting a Vota tu game, or reaching its result, removed the page's back link: the game rewrote the address without `?voltar`. Introduced by the back link (working tree only). | `/vota-tu` | browser: "← Início" before "Começar", none after | fixed*: the game keeps `?voltar` when it rewrites the address; the shared link stays without it |
| A14 | "PAR" (A8) was shown without a legend while `verificabilidade.md` rule 9 hides codes without one, the rule used on 2026-10-06 to hide CGP. | `/iniciativas`, rule 9 | `IniAutorOutros.nome = "PAR"` on 81 initiatives (46 Projetos de Resolução, 35 Projetos de Deliberação, none with a party); the official initiative page shows "Autor: PAR" too (e.g. DetalheIniciativa.aspx?BID=315149); no legend in the file or the glossary | fixed* (owner, 2026-10-08): rule 9 reworded (a code the official page itself shows is shown as written, never expanded; CGP stays hidden, parlamento.pt only shows "Coordenador GP"); the initiatives rule says "PAR" has no legend in the file |
| A15 | New stops in `lib/activity.mjs` (working tree) for all 2,319 initiatives, not listed in this audit: events out of date order, and final overall votes with different results now also for non-law types. Both are content errors, against the A1 decision that a wrong file does not stop the daily run. 0 cases in the 2026-10-02 and 2026-10-07 files. | pipeline | `initiativeRef`, `phaseVote` | fixed* (owner, 2026-10-08): no stop on date order, "última fase" = the most recent date (same date: the later one in the file), same rule in `votes.json`; final votes that disagree no longer stop the run for any type (owner, 2026-10-08: not a format change, flag it): flag `final-results-differ`, no final result shown, and a projeto de lei is left out of the final-vote counts and of "publicados sem votação final global" (laws rule says so). Still stop (format): no author, no "Entrada", a result other than Aprovado / Rejeitado. Tested: same "última fase" as before on both files; synthetic cases for each path (a conflicting projeto de lei: out of `finalVoted` and `publishedNoFinal`, flag raised; a conflicting resolução: flag, no result); runbook in `tools/README.md` |
| A16 | Flag sentences were written in five places (site notice, deputy note, vote note, GitHub issue lines in `run.mjs`, each script's log) and had drifted: issue lines printed "null", logs mixed English and Portuguese, the vote note had a space before the full stop ("«…» ."). | site notice, `/deputado/:id`, `/votacao/:id`, GitHub issue, Actions log | code | fixed* (owner, 2026-10-08): one catalogue, `web/src/app/core/flags/flag-catalog.ts` (words only, template per use, one entry per flag code), one renderer (`flag-text.ts`, also read by Node); `tools/check-flags.mjs` fails the TEST build when a sentence would have a hole. Checked in a browser with one sample flag of every kind and every vote-changed variant: notice, deputy notes and vote notes have the same text as before, bold and links included, except the space fixed; issue lines the same except "?" / "—" where they printed "null" |


## Audit 2026-10-10: production readiness after the 2026-10-08 work

Scope: the whole working tree on master since `8c1ed5a` (initiative pages, `/deputados` ranking and cards, weekly charts on /votacoes, /iniciativas and /partidos, `counts.json`, `unreadable` flags), plus the SEO changes of the same day (`docs/seo.md`).

Method: 4 independent checks run in parallel, none using the site's own code as the oracle.

1. **Frontend:** a code review of every changed or new file under `web/src`.
2. **Pipeline and CI:** a review of `tools/` and both workflows. `check-flags.mjs` was run, the new flag rule was replayed over the committed history of `deputados/`, and the `unreadable` limits were replayed on the local raw files. Nothing was downloaded.
3. **Pages:** headless Edge on a production build at 360×780 and 1280×900, about 700 loads. It covered every list page, all 24 parties, 25 deputies, 30 votes, 30 initiatives, bad addresses and redirects. It also checked 197 "Ver todas (N)" links against their destination counts, 3-hop back chains, every filter, a full Vota tu game, the burger menu and keyboard focus. The fixes were then re-checked in the browser on a new build.
4. **Data:** referential integrity, receipts, sanity and cross-file counts on `web/public/data`, with 6 external requests.

Status: `fixed*` = fixed in the working tree, not yet committed. `decision` = for the owner. `data run` = goes away with one full `npm run data`.

### Verified OK

| What | Result |
|---|---|
| Pages | 128 routes × 2 viewports: 0 console errors, 0 failed requests, 0 horizontal overflow, 0 "undefined/null/NaN", no page stuck loading |
| "Ver todas (N)" | 197 links (79 to `/iniciativas`, 118 to `/votacoes`): N on the button = the count on the list in 197/197 |
| Back link, filters, Vota tu | 3-hop chains walk back step by step and survive reload. All 14 selects on /votacoes and /iniciativas write the URL. A Vota tu share link reopens the identical result; a tampered link falls back to the setup screen |
| SEO head tags | canonical = `https://relator.pt` + path on every page, never a query or fragment. `noindex` only on the 5 not-found states, and it clears after client-side navigation |
| Receipts | every cited source key resolves in its own file, with no duplicate ids and every source carrying sha256, url and fileName. `data/raw/` is never linked. Archive copies answer 200 |
| Referential integrity | 1,171/1,171 vote `iniId`s exist. 230 deputies have 230 files and no orphans. Seats add up to 230. Summary ids, flag ids and logos all resolve |
| Cross-file counts | contested 1,121, Government votes 62 and theme counts 1,171 are the same in `summary.json`, `activity.json` and the frontend logic |
| Pipeline | the all-or-nothing swap is intact, there is no commit loop, and `counts.json` / `shared.json` carry every receipt they cite. Real files stay far below the `unreadable` limits |

### Findings

| # | Sev. | Finding | Where | Status |
|---|---|---|---|---|
| B1 | High | The data in the tree comes from 3 different runs. `activity.json` is from 10-02 (rewritten by `64b52a7`), votes, parties and summary are from 10-08, and `deputados/*` is from 10-09 (built by `deputies-activity.mjs` run on its own). Effects: 170 links on 153 deputy pages go to "Iniciativa não encontrada" (10 newest initiatives); `flags.json` (88) contradicts the deputy pages (127); "Verificado" shows 02-10; the /iniciativas Deputado filter is hidden; 5 receipts are not in `archive.json` | `web/public/data` | data run: refresh only with `npm run data`, never one script at a time |
| B2 | High | The `deputy` flag rule compares with the previous version only, so a count recovering to its correct value was flagged too (163→1, then 1→163). Replayed on real history: 119, 119, 109 and 127 flags a day | `deputies-activity.mjs` `flagsFor` | fixed*: back within half/double of the previous flag's "was" = no flag. Replayed: 119, 57, 82, 80. The rest are real back-and-forth swings in the official file. **decision:** is ~60–80 deputy flags a day acceptable? |
| B3 | Medium | A real drop is flagged on its first day only. The next day the low count is the baseline, so the note goes away while the count is still wrong (e.g. 2026-10-06/07 speeches) | `deputies-activity.mjs` `flagsFor` | decision |
| B4 | High | "Partido do Governo" is our inference: the party that most often votes for Government initiatives. No official file says it, and with a two-party government it names only one | `party-week.component.ts` `govParty` | fixed* (owner, 2026-10-10: "if no official source says it, we don't either"): the "Como o Governo" view is removed; the other three views are unchanged |
| B5 | High | `/votacoes` dropped `?voltar` on load and on every filter change (no `queryParamsHandling: 'merge'`); `/procurar` too | `votes.component.ts`, `search.component.ts` | fixed* |
| B6 | High | Every filter change or keystroke on /votacoes and /iniciativas jumped the page to the top (router `scrollPositionRestoration: 'top'` also fires on query-only navigation) | `app.config.ts`, `app.component.ts` | fixed*: the app scrolls to the top only when the path changes |
| B7 | High | The skip link "Saltar para o conteúdo" loaded the home page (`href="#conteudo"` resolves against `<base href="/">`) | `app.component.ts` | fixed*: focuses `<main>` |
| B8 | Medium | The last crumb was empty ("Partido Socialista ›") on list pages, which set no page name | `back.service.ts` | fixed*: falls back to the menu name |
| B9 | Medium | Home "Ver todas as votações ›" opened /votacoes on laws only, while the list above it includes resolutions | `latest-votes.component.ts` | fixed*: `?tipo=todas` |
| B10 | Medium | The /deputados table broke between 721 and ~1000 px: fixed 96px columns overlapped the names, and the 7-column sort caused a sideways scroll | `deputies.component.ts` | fixed*: the compact layout now applies up to 1023px |
| B11 | Medium | Values on the deputy card without a receipt: the "Última atividade" dates had none, and the trips count shared the hearings-only receipt | `deputy-card.component.ts` | fixed*: "Fontes (N)" for the dates ("Último relatório", "Última pergunta"…); hearings and trips each with their own receipt |
| B12 | Medium | "Verificado na fonte a …" left out `counts.json`, which /deputados and the deputy page show | `deputies.component.ts`, `deputy.component.ts` | fixed* |
| B13 | Medium | "Projetos aprovados / rejeitados" on /partidos counts first-reading results, but the home page's "aprovados" means the final vote | `parties.component.ts` | fixed*: "Aprovados / Rejeitados na generalidade", the wording its receipt already used |
| B14 | Medium | Navigating in the app kept the previous page's description and `og:title` | `page-title.ts` | fixed*: reset when the path changes; `og:title` read from the route (the tab title is set after NavigationEnd). Re-checked in the browser, direct and in-app |
| B15 | Medium | The `unreadable` notice said "não seguem o formato habitual", a judgement word the A9 decision rules out | `flag-catalog.ts` | fixed*: "não têm o formato que as nossas regras leem" |
| B16 | Medium | Phone payloads: `/sobre` loads about 10.5 MB (1.1 MB gzipped) only to read `sources[]`; `/deputado/:id` loads about 9.2 MB (1 MB gzipped), including the 3.5 MB `shared.json` and `votes.json` | services | decision: later (a small `sources.json`, a per-deputy split) |
| B17 | Low | `/iniciativa/:id` opened directly had no back link; a `?voltar` pointing to an initiative showed "Voltar" | `back.service.ts` | fixed* |
| B18 | Low | Party links in the weekly chart were built from the lowercased code, not the slug | `party-week.component.ts` | fixed* |
| B19 | Low | A `matchMedia` listener was never removed, so destroyed charts were kept | `ends.component.ts` | fixed* |
| B20 | Low | A Diário link could be published as `…/null/…` when `PubDtreu` is unreadable | `deputies-activity.mjs` `darLink` | fixed* |
| B21 | Low | Docs still said the pipeline stops on unknown vote tokens, non-RP votes, `ReqPerTp` and dates; it now flags `unreadable` and goes on. The flag table had no `unreadable` row | `README.md`, `tools/README.md`, deploy-prod comment, `iso()` comment | fixed* (`docs/data-flow*.html` not updated) |
| B22 | Low | Wording: "do IL" / "o IL" (IL is feminine), "12 deputados sem nenhuma" (no noun), "quase todas ainda sem votação" (not computed), and a "Como o Governo" tooltip that counts a different list from its link | `deputy-card`, `party-week`, `ends`, `months` components | fixed* (owner, 2026-10-10): "do seu partido (IL)", "o partido: …", "IL: propostas votadas…", "N deputados com 0 …"; the uncomputed claim is removed; the tooltip went with the view (B4) |
| B23 | Low | An initiative unreadable for one day leaves votes.json and activity.json, so its pages 404 that day and its `vote-changed` baseline is lost | `votes.mjs` | kept: carrying yesterday's record would mix two versions of the official file in one data file (its receipt would point to a file that no longer holds it). Rare (0–1 per file so far), and the notice names the initiative with its official link |
| B24 | Low | Two rules for "aprovado na votação final global" (`summary.mjs` / `finalVoteFor` vs `lib/activity.mjs`). Both give 129 today | `summary.mjs`, home | fixed* (owner, 2026-10-10): one rule, the initiative-level one of `lib/activity.mjs`; the home count also excludes final votes that disagree, and "Ver todos" opens `/iniciativas?tipo=leis&resultado=final-aprovado` (same count: 129 = 129, checked on a copy of the data) |
| B25 | Low | Smaller pipeline items: a rollback that fails twice hides its error (Windows only); the bot's push fails if release moves during the run; `check-flags.mjs` doesn't run in PROD; `ar-orgaos` is never cited in theme receipts | `run.mjs`, `deploy-prod.yml`, `votes.mjs` | open (low) |
| B26 | Low | Official-source anomalies shown as given: 93 `http://` document links, trailing spaces in 11 committee names, 11 trips with future dates, the "A)T" acronym | data | kept (as the source gives it) |
