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
| M19 | Raw files ~103 MB (one 96 MB): over some hosts' per-file limit; doc says 5.5 MB. Raw copies not in version control, no timestamped public record. | deploy, `/dados` | `docs/estrategia-negocio.md` | open: hosting decision (96 MB raw file vs host limits) and first commit are yours |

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
