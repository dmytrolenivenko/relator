# Budget data report (OE2026): sources, contents, findings

Handover from the session of 14 Oct 2026. Everything below was downloaded and checked that day. Nothing here is in the app yet.

## 1. Where the files come from

### A. Parliament: budget amendments (no money)

- **Page:** https://www.parlamento.pt/Cidadania/Paginas/DAOE.aspx. Note `DAOE`, not `DAOrcamentoEstado` (that one is a 404). Folder: "XVII Legislatura".
- **Files in the folder:**
  - `OEPropostasAlteracao2026Or_json.txt` (6.9 MB): the amendments. This is the useful one.
  - `OE2026Or_json.txt` (2.6 MB): the budget's articles and the list of maps.
  - The same two as `.xml`, each with an `.xsd`.
  - Two tutorial PDFs (`OEPropostasAlteracao_Tutorial.pdf`, `OE_Tutorial.pdf`).
- **Download gotchas:**
  - Links are signed (`app.parlamento.pt/webutils/docs/doc.txt?path=…`) and **expire within minutes**. An expired link returns an HTML "Object moved / NotFound" page, not an error code. Fetch the folder listing, then download immediately.
  - The server can take 1–3 minutes before it starts sending.
  - The folder has **two** `_json.txt` files, and `tools/lib/official.mjs → arDataset()` takes the first. A budget script must pick the file by name.
- **SHA-256** of the amendments file used: `sha256` recorded in `scratchpad/oe/poc/data.js` (`OE.source.sha256`).

### B. Ministry of Finance: the money (official, CC-BY)

- **Publisher:** **Entidade Orçamental** (formerly DGO) on dados.gov.pt. Organisation id `5ae97f98c8d8c915d5faa3b5`. API: `https://dados.gov.pt/api/1/datasets/?organization=5ae97f98c8d8c915d5faa3b5&page_size=100`. It returns 14 datasets, all `.xls` / `.xlsx`.
- **Datasets used (all "despesa por classificação funcional", i.e. 10 COFOG areas, in millions of euros, contabilidade pública):**

| Dataset | What | Years / months on 14 Oct 2026 |
|---|---|---|
| Orçamento do Estado – Despesa por classificação funcional | Approved budget per area ("Orçamento Aprovado") | 2021–2026 (2021 file failed to download) |
| Conta Geral do Estado – Despesa por classificação funcional | Actually spent per area ("Valor CGE") | 2021–2025 |
| Execução orçamental – Despesa por classificação funcional | Spending accumulated to the end of each month ("Mês Atual") | 66 monthly files; used 2025-01…12 and 2026-01…08. **April 2026 is not published.** |
| Orçamento do Estado – Indicadores da Administração Central | Totals | 2026: despesa efetiva 104,249.0; receita efetiva 96,020.6; saldo −8,228.4 |
| Execução orçamental – Receita por classificação económica | Revenue to date | Top level only (direct taxes, indirect taxes…), no IRS/IVA split |

- **Totals check:** the unit is millions of €. The 10 areas for 2026 add up to 104,248.9, which matches the indicators file (104,249) and the €104.2 bn on transparencia.gov.pt.
- **Granularity limit:** only the 10 functional areas. There is **no ministry, no programme, no município, no party** in these spreadsheets.

### C. Ministry of Finance: the same budget in PDF (finer, not machine-read)

- **Page:** https://www.eo.gov.pt/politicaorcamental/Paginas/OrcamentosEstado.aspx?Ano=2026&TipoOE=Or%C3%A7amento+Estado+Aprovado
- **PDFs only, nothing machine-readable:**
  - the 14 legal maps (`OE2026_docNN_MapaNN.pdf`)
  - about 30 informative maps (`OE2026_MapaNN_Informativos.pdf`)
  - one map per ministry (`OE2026_MapaAC-DO-Min01..16.pdf`)
  - `OE2026_MBO_Mapa1-4.pdf`
- **The finer data lives here:** Mapa 12 of the law is the transfers to each of the 308 municípios, and the per-ministry maps break spending down by programme.
- **The law itself:** Lei n.º 73-A/2025, https://diariodarepublica.pt/dr/detalhe/lei/73-a-2025-993270096
- **Parliament also hosts an HTML version** of the 2026 budget: https://app.parlamento.pt/OE2026/HTML/corpo.html (4.7 MB, 11 tables). Not examined in detail.

## 2. What is inside the amendments file (A)

- **2,193 records** (`PropostaDeAlteracao[]`), filed 3–7 Nov 2025, voted 19–27 Nov 2025.
- **Filled fields:**
  - `Numero`, `Titulo`, `Tema`: the committee(s), semicolon-separated.
  - `GrupoParlamentar_Partido`: the author. "PSD, CDS-PP" for joint filings; one case lists three deputies' names.
  - `Proponentes[]`: each deputy who signed, with their group.
  - `Estado`: the outcome.
  - `Tipo`, `Incide`: Articulado 2,162, Mapas 31.
  - `Ficheiro`: the PDF of the amendment.
  - `Iniciativas_Artigos`: the budget article it changes.
  - `Votacoes.Votacao[]`: one or more votes. Each has the date, `ResultadoCompleto`, a description, and two parallel lists, `GruposParlamentares.GrupoParlamentar[]` (full party names) and `Voto[]` (Favor / Contra / Abstenção / Ausente).
- **Empty in all 2,193 records:** `Conteudo` (the text), `Ministerio`, `Medidas_Programas`, `ProgramasMedidas`, `NUTS`. **There is no euro amount anywhere in the file.** Amounts exist only inside each amendment's PDF.
- **`OE2026Or_json.txt` doesn't have the money either:** the 14 maps are listed by name with `Texto: null`.
- **Data quirks:**
  - Party names in votes are full names, so they must be mapped to codes (`parties.json` names match).
  - One vote-line entry is an individual deputy, "Pedro Coelho(PSD)" (7 votes).
  - JPP is absent from 2,075 of 2,193 vote lines.
  - 88 amendments have more than one vote, and those votes can be on different parts of the amendment.
  - 20 are "Aprovado(a) Parcialmente".
  - In CH, IL, L, PCP, BE, PAN and JPP every deputy signs every amendment; only PS and PSD deputies sign individually.
  - Many titles are code-like ("Alteração ao Código do IVA", "Nova Verba 106…", "Disposição transitória"). Of 297 tax-related amendments, only 41 have a readable title.

## 3. Verified numbers (straight counts or sums)

**Amendments:**
- **Filed / approved per author:** CH 616/19, PCP 532/22, L 335/17, PAN 184/19, BE 183/8, PS 123/37, IL 113/3, JPP 50/2, PSD+CDS-PP 41/38, the three PSD deputies alone 16. In total 170 approved, 1,921 rejected in committee and 57 in plenary.
- **Approved against the government:** 85 of the 170 approved passed with PSD and CDS-PP voting against. In 82 of those, PS and CH both voted for.
- **Rejected with PSD against, CH for and PS abstaining:** 977 (of which CH 478, PCP 240, BE 85, PAN 69, L 60, IL 25, JPP 14, the three PSD deputies 6).
- **Rejected while PS and CH both voted for:** 0.
- **Support:** PSD voted for 1% of the opposition's amendments; the opposition voted for 59% of PSD+CDS-PP's. PS abstained on 452 of PCP's 527 voted amendments.
- **Tuition fees** ("Limitação das propinas em todos os ciclos de estudo"): filed by PS (1397C-1, approved in plenary), PSD+CDS-PP (1806C, rejected in plenary), L (1454C) and BE (883C), both rejected. PS voted against the PSD version.
- **PSD vs its own deputies:** PSD voted against 6 of the 16 amendments filed only by three of its deputies.

**Money** (millions of €, actual spending ÷ approved budget):
- **Economic affairs:** 2022 91% → 2023 85% → 2024 77% → 2025 70% (12.4 bn budgeted, 8.7 bn spent in 2025). About 8.7 bn unspent over the four years.
- **Environment:** 57% in 2025.
- **Defence:** 138% in 2025 (2.6 bn budgeted, 3.6 bn spent).
- **Health and social protection:** about 100% every year.
- **2026 by the end of August:** 64.0 bn of 104.2 bn spent (61%). Environment is at 40%, defence 42%, health 70%.
- These figures don't explain *why* (budget changes during the year, funds held back by the Ministry of Finance, works not started).

## 4. What was built, and the reaction

Three prototype artifacts. All are private, and none is in the repo.

1. **"Orçamento em jogo"** (https://claude.ai/artifact/5ecNBKYoFZd1zBNJgYUXat): 7 Vota tu games plus party-section variants built on the amendments. It was playtested by the Mika / Jessica / Jimmy agents and fixed. **User verdict: "looks pointless, I see no cash".** The amendment counts don't mean anything to a reader without money.
2. **"Para onde vai o dinheiro"** (https://claude.ai/artifact/TbTBHjBgKzencRQF3RomiK): the euro data from section 1B (100 € grid, promised vs spent, 2026 month by month, 4 games). **User liked it**, then asked for party and deputy detail, concrete cases, and the party-page layout with bars and filters.
3. **"Partidos e dinheiro"** (https://claude.ai/artifact/1Bbt4jkLNv7eXq827SYNEr): a party-page layout combining the amendments, the cases from section 3, deputies, and area money. Areas were matched to committees by name, which is approximate. **User verdict: "all wrong".** The reason wasn't stated. A likely cause is that it fell back to amendment counts again, and the money still isn't linked to parties or deputies.

## 5. Dead ends and open questions

- **Euro amounts per amendment:** only in the amendment PDFs (`Ficheiro`). During the session `app.parlamento.pt` stopped answering PDF requests (40 s timeouts), so they were never tested. **Open question: do the PDFs state amounts in a form that can be quoted reliably?** That is the only link between parties or deputies and money in Parliament's data.
- **State subsidies to parties:** no machine-readable official source was found. The parlamento.pt page lists only payment dates. Party accounts sit with the ECFP (Entidade das Contas e Financiamentos Políticos), as PDFs; not checked.
- **Finer money** (ministry, programme, município): PDF only (section 1C). It would need automated extraction plus checks against the published totals.
- **Committee → area matching:** there's no official link between the amendments' committees and the money's functional areas. Matching by name is an approximation.

## 6. Files on disk (session scratchpad, temporary folder)

All of this sits under `C:\Users\dmytro.lenivenko\AppData\Local\Temp\claude\c--repos-staypilot\0bedf54d-1c84-4a03-b293-36d44c356151\scratchpad\`. Copy anything worth keeping, because the folder is temporary.

| Path | What |
|---|---|
| `oe/amend.json` | `OEPropostasAlteracao2026Or_json.txt` as downloaded |
| `oe/OE2026Or_json.txt` | Budget articles and map list (no amounts) |
| `oe/OEPropostasAlteracao_Tutorial.pdf` | Parliament's guide to the amendments file |
| `oe/prep.js` → `oe/poc/data.js` | Compact amendments (first vote per party, deputies, PDF links) |
| `oe/ugly.js`, `oe/ugly2.js` | The scripts behind the counts in section 3 |
| `oe/poc/` | Artifact 1: `core.js`, `harness.js` (text playtest harness), `style.css` (site design tokens) |
| `money/raw/` | The Entidade Orçamental `.xls` files (OE, CGE, monthly execution, indicators, revenue) |
| `money/tools/parse.js` → `money/money.json`, `money-data.js` | Parsed money: `plan[year][area]`, `actual[year][area]`, `exec[year][month][area]`, file SHA-256s |
| `money/` | Artifact 2: `app.js`, `page.src.html` |
| `party/prep3.js` → `party/cases.js` | Every vote, same-title amendments, individual deputy votes, signatures per deputy |
| `party/` | Artifact 3: `app3.js`, `page3.src.html` |

To read `.xls` files there's no Python on this machine. SheetJS was installed in `money/tools` (`npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`).
