# Dinheiro: addendum B11–B14

**Version 0.2, 23 Oct 2026 (built; 001 has not yet verified it). Adds four Barómetro items to [`build-spec-dinheiro.md`](build-spec-dinheiro.md) v1.1. For the builder and for 001 (verifier).**
Read the main spec first. Everything there applies here: §0.2 non-negotiables, rules R1–R20, §8 wording style, §9 stop checks, §10 gates.
This file only **adds**; where it differs from the main spec on these four items, this file wins. Nothing here touches B1–B10.

Items are market-wide counts and sums with a published rule, shown side by side. **No cause, no ranking of named bodies or companies,
no percentage beside a name.** Every figure prints its rule text and cites the zip by SHA-256 (R14). Same years as the Barómetro (D-5):
2024, 2025, 2026 (2026 labelled "ano em curso").

Marked **VERIFY** = ask 001 or measure on the real file before relying on it; never guess. **Status 23 Oct 2026:** B11–B15 are built in `tools/lib/barometro.mjs`, `tools/lib/elections.mjs` and `web/src/app/features/barometro/figure-b11…b15`; the VERIFY items below were measured by the builder on the cached zips (results in each section and in §14) and **001 still has to recompute every figure and confirm them before any release** (gate §10.2).

**Why these four** (web research, 23 Oct 2026; indirect evidence, no survey exists): publication gaps and late publication are a standing
complaint of the Commission's anti-fraud centre, Transparência Internacional Portugal and press investigations; the Tribunal de Contas reports
contract changes only for public works, every few years; competition and single-bid tenders are the EU's own diagnosis of its 2014 directives.
B14 has **no demand evidence**: it is a bet, built last.

**B15 (contracts around the local elections)** was parked while an election-date source was found; the source exists (CNE), see **B15** below. Its wording is the most
sensitive of the set and is **gated by D-8 and D-11 before any public launch**. B11–B14 do not depend on it.

---

## B11 Publication: how much arrives after the year closes, and after the end

**Question.** The total quoted for a year in January: how much of that year's contracts were not yet published? And how many contracts are
published only after they were due to end?

**Fields.** `dataCelebracaoContrato`, `dataPublicacao`, `prazoExecucao`, `precoContratual` (R1 first). Both dates parsed as `dd/mm/yyyy` dates (§4).

**Definitions** (all per contract year = zip year, R6):
- *Published late in the year sense* = `dataPublicacao` is **after 31 December of the contract's year**. Count, euros (full price, not split: R5 is for
  supplier totals only) and share of the year's contracts and euros.
- *Publication lag* = `dataPublicacao` − signing date, in days. Shown as median, p75, p90, and the share above 20 days (the main spec already prints
  median 9 d / 36% after 20 in the freshness line; **B11 must reuse the same function**, so the two never disagree).
- *Published after planned end* = R7 end exists and `dataPublicacao` > end. Count and euros. Same "fim previsto" caveat (`END`).
- Contracts with a missing or unparseable date on either side go to a counted-apart line; they are never dropped silently.
- **Contracts never published are not in the file and cannot be counted.** Every B11 figure says so (`B11c`).

**Shown.** Per year 2024, 2025, 2026; and per CPV division where N ≥ 30. 2026 is part-year: the "after 31 December" figure is not defined for it and is **not drawn**.

**Not built.** Anything per named body (a late-publisher list is a ranking by a pattern metric, rule 4).

**Measured (builder, 23 Oct 2026):** 2025 median lag 9 d, p75 39, p90 111 (equals the spec's own figures); 22,819 of 247,621 contracts (€1.61bn) published after 31 Dec 2025; 133 contracts published before signing (0.05%).
**VERIFY.** (a) negative lags (published before signed): count them, report, do not hide; (b) that 2025's figure is stable between two runs a week
apart (the file keeps growing, so a past year may only *grow*, see §9 check 1).

## B12 Modifications: when contracts change and what changes

**Question.** B10 says why a contract is modified. B12 says when, and whether the term changed, not only the price.

**Fields.** Modifications file (§3, `base-mod-<year>`): `idcontrato`, `modifContratoData`, `modifContratoPrecoAlterado`, `modifPrazoExecucao`,
`modifContratoFundamento`; the contract's `dataCelebracaoContrato`, `prazoExecucao`, `precoContratual`, `tipoprocedimento`, `tipoContrato`.
Join on `idcontrato` only. Contract year, as B10.

**Definitions.**
- *First modification* = the earliest **parsed** `modifContratoData` of the contract. *Days to first modification* = that date − signing date.
  Median, p75, and the share with a first modification within 90 days. A modification dated **before** signing: counted apart.
- *Term changed* = the contract's last modification (B10 ordering) carries a `modifPrazoExecucao` strictly **greater** than the original `prazoExecucao`.
  **`modifPrazoExecucao` is the new total term, in days (measured on 14,568 modification rows of 2025: it equals the contract's original `prazoExecucao` on 41%, is larger on 57%, smaller on 2%; several rows of one contract repeat the same value, which a delta would not). 001 to confirm (D-12).** The term half is built on that reading and is dropped if 001 disagrees.
- *Term more than doubled* = new total > 2 × original, strict. Counted as an observation, with no cause.
- Cut by **procedure family** (direct award R9 / consulta prévia / concurso / other) and by **contract type** (R8 parts: goods, services, works), side by side,
  N ≥ 30 per cell. **Two rows side by side, never a sentence linking family to outcome.**

**Not built.** Per named body or company; "derrapagem", "sobrecusto", "atraso" in any sentence about a contract.

**Wording gate.** B12 is the "Modificações" wording of D-8: it is a **gate before any public launch**, as the main spec already says.

## B13 Price against the base price, by number of bidders

**Question.** In a tender with one contract, how far below its base price does the contract come out, by the number of bidders BASE lists?

**Fields.** `precoBaseProcedimento` (the main spec §4 leaves it out because it prices the **whole procedure**; this item restricts to where that equals one
contract), `precoContratual`, `concorrentes`, `idprocedimento`, `tipoprocedimento`, `numAcordoQuadro`.

**Population.** A procedure (R10) that, after R1, has **exactly one contract**; non-direct (R9 says the procedure is not a direct award); no `numAcordoQuadro`
(a call-off's base price is the framework's); `precoBaseProcedimento` numeric and > 0; a `concorrentes` list with at least one 9-digit NIF.

**Definitions.**
- *Bidders* = distinct 9-digit NIFs in `concorrentes` (R10); buckets **1, 2, 3–4, 5 or more**. "Entidades indicadas como concorrentes", never "propostas".
- *Discount* = (`precoBase` − `precoContratual`) / `precoBase`. Median and p25/p75 per bucket, per year.
- *At the base price* = |difference| < €0.005. Count and share per bucket. *Above the base price* (price > base): counted apart, never mixed into the discount.
- Per CPV division only where a bucket has N ≥ 30 procedures; else "poucos procedimentos (N)".

**Measured (builder, 23 Oct 2026, 2025 file):** (a) on 9,987 of 9,987 procedures with several contracts the base price is **identical on every contract**: it is the whole procedure's, so the single-contract restriction is needed; (b) of 66,418 single-contract, non-direct, non-framework procedures 62,899 have an empty `Lotes` field: **a contract that names lots (`Lotes` not empty) is excluded**, because it may be one awarded lot of a larger procedure; (c) 45% of single-contract tenders are priced exactly at the base price (so both prices are on the same VAT basis), and 173 are above it (counted apart). Medians: 1 bidder 0.0%, 2 bidders 3.1%, 3–4 bidders 5.6%, 5+ bidders 15.8% (2025). **001 to confirm (D-13); B13 is dropped if (a)–(c) do not hold on its recomputation.**

**Limits, said on the page.** `concorrentes` is filled on about 43% of contracts and lists entities that competed, not those invited; the figures describe the
procedures where BASE publishes a list. **No sentence says that more bidders lower the price**; the table puts the buckets side by side and stops.

## B14 Already contracted: planned ends by year

**Question.** Of the contracts already signed, how much money runs to each future year?

**Fields.** `precoContratual`, `dataCelebracaoContrato`, `prazoExecucao` (R7), CPV, `tipoContrato`. All five yearly files (2022–2026), as the Agenda reads them.
Contracts signed **before 2022 are not read**; the page says "contratos celebrados desde 2022".

**Definitions.**
- *Planned end year* = year of R7's end date. For each end year from the current year on, and by category (CPV division N ≥ 30; contract type R8): count and
  **sum of the full `precoContratual`** (R1; not split by supplier, since no supplier is named).
- Contracts with no planned end (`prazoExecucao` ≤ 0 or missing, or no signing date): a counted-apart line "sem prazo de execução indicado", so the table adds up.
- A planned end implausibly far away (a term in the tens of years) goes to its own line `TERM_MAX` instead of one year bucket. **Measured (builder, 23 Oct 2026, 656,871 contracts of 2024–2026 with a positive term): median 123 days, p90 547, p99.9 3,287; 544 above 10 years, 133 above 30 years, 39 above 100 years, one of 365,744,304 days. Cut: `B14_TERM_MAX_DAYS` = 10,950 days (30 years).**

**What it is not.** It is the **total contract price** whose planned end falls in a year, **not** what will be spent in that year, and contracts get modified (B10, B12).
The string says so in the same sentence.

**Pairs with.** Agenda (M3) and B6: the page may place beside each category's next-12-months figure the B6 re-contract rate **for that category**, as two numbers, no sentence between them.

**Status.** Built **last**; no demand evidence (see top).

## B15 Municipal contracts in the weeks around a local election

**Question.** In the 90 days before a general local election, did the municípios sign more, or differently, than in the same calendar days of the years without one?

**Election date: read from the CNE, never typed.** Source: Comissão Nacional de Eleições, index `https://www.cne.pt/content/eleicoes-referendos`. Observed 23 Oct 2026:
under **Autárquica → Gerais** each general election is a link whose text is the date (`dd/mm/yyyy`) and whose address is `/content/eleicoes-autarquicas-<ano>`
(2013, 2017, 2021, 2025 seen); the year page repeats it as `Eleição Autárquica Geral` followed by `Domingo, 12 Outubro, 2025`. Fixed rule:
1. `download` the index (`keepRaw` receipt, SHA-256, URL), collect the links under the "Gerais" group of "Autárquica" whose address matches `/content/eleicoes-autarquicas-(d{4})# Dinheiro: addendum B11–B14

**Version 0.2, 23 Oct 2026 (built; 001 has not yet verified it). Adds four Barómetro items to [`build-spec-dinheiro.md`](build-spec-dinheiro.md) v1.1. For the builder and for 001 (verifier).**
Read the main spec first. Everything there applies here: §0.2 non-negotiables, rules R1–R20, §8 wording style, §9 stop checks, §10 gates.
This file only **adds**; where it differs from the main spec on these four items, this file wins. Nothing here touches B1–B10.

Items are market-wide counts and sums with a published rule, shown side by side. **No cause, no ranking of named bodies or companies,
no percentage beside a name.** Every figure prints its rule text and cites the zip by SHA-256 (R14). Same years as the Barómetro (D-5):
2024, 2025, 2026 (2026 labelled "ano em curso").

Marked **VERIFY** = ask 001 or measure on the real file before relying on it; never guess. **Status 23 Oct 2026:** B11–B15 are built in `tools/lib/barometro.mjs`, `tools/lib/elections.mjs` and `web/src/app/features/barometro/figure-b11…b15`; the VERIFY items below were measured by the builder on the cached zips (results in each section and in §14) and **001 still has to recompute every figure and confirm them before any release** (gate §10.2).

**Why these four** (web research, 23 Oct 2026; indirect evidence, no survey exists): publication gaps and late publication are a standing
complaint of the Commission's anti-fraud centre, Transparência Internacional Portugal and press investigations; the Tribunal de Contas reports
contract changes only for public works, every few years; competition and single-bid tenders are the EU's own diagnosis of its 2014 directives.
B14 has **no demand evidence**: it is a bet, built last.

**B15 (contracts around the local elections)** was parked while an election-date source was found; the source exists (CNE), see **B15** below. Its wording is the most
sensitive of the set and is **gated by D-8 and D-11 before any public launch**. B11–B14 do not depend on it.

---

## B11 Publication: how much arrives after the year closes, and after the end

**Question.** The total quoted for a year in January: how much of that year's contracts were not yet published? And how many contracts are
published only after they were due to end?

**Fields.** `dataCelebracaoContrato`, `dataPublicacao`, `prazoExecucao`, `precoContratual` (R1 first). Both dates parsed as `dd/mm/yyyy` dates (§4).

**Definitions** (all per contract year = zip year, R6):
- *Published late in the year sense* = `dataPublicacao` is **after 31 December of the contract's year**. Count, euros (full price, not split: R5 is for
  supplier totals only) and share of the year's contracts and euros.
- *Publication lag* = `dataPublicacao` − signing date, in days. Shown as median, p75, p90, and the share above 20 days (the main spec already prints
  median 9 d / 36% after 20 in the freshness line; **B11 must reuse the same function**, so the two never disagree).
- *Published after planned end* = R7 end exists and `dataPublicacao` > end. Count and euros. Same "fim previsto" caveat (`END`).
- Contracts with a missing or unparseable date on either side go to a counted-apart line; they are never dropped silently.
- **Contracts never published are not in the file and cannot be counted.** Every B11 figure says so (`B11c`).

**Shown.** Per year 2024, 2025, 2026; and per CPV division where N ≥ 30. 2026 is part-year: the "after 31 December" figure is not defined for it and is **not drawn**.

**Not built.** Anything per named body (a late-publisher list is a ranking by a pattern metric, rule 4).

**Measured (builder, 23 Oct 2026):** 2025 median lag 9 d, p75 39, p90 111 (equals the spec's own figures); 22,819 of 247,621 contracts (€1.61bn) published after 31 Dec 2025; 133 contracts published before signing (0.05%).
**VERIFY.** (a) negative lags (published before signed): count them, report, do not hide; (b) that 2025's figure is stable between two runs a week
apart (the file keeps growing, so a past year may only *grow*, see §9 check 1).

## B12 Modifications: when contracts change and what changes

**Question.** B10 says why a contract is modified. B12 says when, and whether the term changed, not only the price.

**Fields.** Modifications file (§3, `base-mod-<year>`): `idcontrato`, `modifContratoData`, `modifContratoPrecoAlterado`, `modifPrazoExecucao`,
`modifContratoFundamento`; the contract's `dataCelebracaoContrato`, `prazoExecucao`, `precoContratual`, `tipoprocedimento`, `tipoContrato`.
Join on `idcontrato` only. Contract year, as B10.

**Definitions.**
- *First modification* = the earliest **parsed** `modifContratoData` of the contract. *Days to first modification* = that date − signing date.
  Median, p75, and the share with a first modification within 90 days. A modification dated **before** signing: counted apart.
- *Term changed* = the contract's last modification (B10 ordering) carries a `modifPrazoExecucao` strictly **greater** than the original `prazoExecucao`.
  **`modifPrazoExecucao` is the new total term, in days (measured on 14,568 modification rows of 2025: it equals the contract's original `prazoExecucao` on 41%, is larger on 57%, smaller on 2%; several rows of one contract repeat the same value, which a delta would not). 001 to confirm (D-12).** The term half is built on that reading and is dropped if 001 disagrees.
- *Term more than doubled* = new total > 2 × original, strict. Counted as an observation, with no cause.
- Cut by **procedure family** (direct award R9 / consulta prévia / concurso / other) and by **contract type** (R8 parts: goods, services, works), side by side,
  N ≥ 30 per cell. **Two rows side by side, never a sentence linking family to outcome.**

**Not built.** Per named body or company; "derrapagem", "sobrecusto", "atraso" in any sentence about a contract.

**Wording gate.** B12 is the "Modificações" wording of D-8: it is a **gate before any public launch**, as the main spec already says.

## B13 Price against the base price, by number of bidders

**Question.** In a tender with one contract, how far below its base price does the contract come out, by the number of bidders BASE lists?

**Fields.** `precoBaseProcedimento` (the main spec §4 leaves it out because it prices the **whole procedure**; this item restricts to where that equals one
contract), `precoContratual`, `concorrentes`, `idprocedimento`, `tipoprocedimento`, `numAcordoQuadro`.

**Population.** A procedure (R10) that, after R1, has **exactly one contract**; non-direct (R9 says the procedure is not a direct award); no `numAcordoQuadro`
(a call-off's base price is the framework's); `precoBaseProcedimento` numeric and > 0; a `concorrentes` list with at least one 9-digit NIF.

**Definitions.**
- *Bidders* = distinct 9-digit NIFs in `concorrentes` (R10); buckets **1, 2, 3–4, 5 or more**. "Entidades indicadas como concorrentes", never "propostas".
- *Discount* = (`precoBase` − `precoContratual`) / `precoBase`. Median and p25/p75 per bucket, per year.
- *At the base price* = |difference| < €0.005. Count and share per bucket. *Above the base price* (price > base): counted apart, never mixed into the discount.
- Per CPV division only where a bucket has N ≥ 30 procedures; else "poucos procedimentos (N)".

**Measured (builder, 23 Oct 2026, 2025 file):** (a) on 9,987 of 9,987 procedures with several contracts the base price is **identical on every contract**: it is the whole procedure's, so the single-contract restriction is needed; (b) of 66,418 single-contract, non-direct, non-framework procedures 62,899 have an empty `Lotes` field: **a contract that names lots (`Lotes` not empty) is excluded**, because it may be one awarded lot of a larger procedure; (c) 45% of single-contract tenders are priced exactly at the base price (so both prices are on the same VAT basis), and 173 are above it (counted apart). Medians: 1 bidder 0.0%, 2 bidders 3.1%, 3–4 bidders 5.6%, 5+ bidders 15.8% (2025). **001 to confirm (D-13); B13 is dropped if (a)–(c) do not hold on its recomputation.**

**Limits, said on the page.** `concorrentes` is filled on about 43% of contracts and lists entities that competed, not those invited; the figures describe the
procedures where BASE publishes a list. **No sentence says that more bidders lower the price**; the table puts the buckets side by side and stops.

## B14 Already contracted: planned ends by year

**Question.** Of the contracts already signed, how much money runs to each future year?

**Fields.** `precoContratual`, `dataCelebracaoContrato`, `prazoExecucao` (R7), CPV, `tipoContrato`. All five yearly files (2022–2026), as the Agenda reads them.
Contracts signed **before 2022 are not read**; the page says "contratos celebrados desde 2022".

**Definitions.**
- *Planned end year* = year of R7's end date. For each end year from the current year on, and by category (CPV division N ≥ 30; contract type R8): count and
  **sum of the full `precoContratual`** (R1; not split by supplier, since no supplier is named).
- Contracts with no planned end (`prazoExecucao` ≤ 0 or missing, or no signing date): a counted-apart line "sem prazo de execução indicado", so the table adds up.
- A planned end implausibly far away (a term in the tens of years) goes to its own line `TERM_MAX` instead of one year bucket. **Measured (builder, 23 Oct 2026, 656,871 contracts of 2024–2026 with a positive term): median 123 days, p90 547, p99.9 3,287; 544 above 10 years, 133 above 30 years, 39 above 100 years, one of 365,744,304 days. Cut: `B14_TERM_MAX_DAYS` = 10,950 days (30 years).**

**What it is not.** It is the **total contract price** whose planned end falls in a year, **not** what will be spent in that year, and contracts get modified (B10, B12).
The string says so in the same sentence.

**Pairs with.** Agenda (M3) and B6: the page may place beside each category's next-12-months figure the B6 re-contract rate **for that category**, as two numbers, no sentence between them.

**Status.** Built **last**; no demand evidence (see top).

## B15 Municipal contracts in the weeks around a local election

**Question.** In the 90 days before a general local election, did the municípios sign more, or differently, than in the same calendar days of the years without one?

**Election date: read from the CNE, never typed.** Source: Comissão Nacional de Eleições, index `https://www.cne.pt/content/eleicoes-referendos`. Observed 23 Oct 2026:
under **Autárquica → Gerais** each general election is a link whose text is the date (`dd/mm/yyyy`) and whose address is `/content/eleicoes-autarquicas-<ano>`
(2013, 2017, 2021, 2025 seen); the year page repeats it as `Eleição Autárquica Geral` followed by `Domingo, 12 Outubro, 2025`. Fixed rule:
; the date is read from the `content="YYYY-MM-DDT…"` attribute of the link's `<span>` (observed 23 Oct 2026 on the real HTML: 14 elections, 1976–2025; the CNE's own page repeats it in `field-eleicao-data`);
2. parse each link text as a date; its year must equal the address's year;
3. `download` the year page and parse the long-form date (Portuguese month names); **both dates must agree**, else **stop**;
4. a new election appearing is picked up on the next run; nothing is kept in a hand-made list (non-negotiable 1). The page is HTML only (no API, no dados.gov.pt dataset): so it is a
   **Tier 2 source, with a loud stop** when the shape changes (`fontes.md` §1). **VERIFY** the "Gerais" grouping and the fixed text on the real HTML, not on the text conversion used to find them.
5. The same index lists the other national ballots (legislativas, europeias, presidenciais). Read them by the same rule and print them as a **context line** under the figure,
   so a reader sees every election that fell in the compared years.

**Window, population, metrics.**
- *Election day* `E`. *Before window* = signing dates in `[E − 90 days, E)`. Constant `ELECTION_WINDOW_DAYS = 90` in `constants.mjs` (R13).
- *Comparison windows* = the same calendar days (`E − 90 … E`) shifted back **one and two years**. A comparison year is shown only when the files cover it (BASE years read: 2022–2026).
  **The 2021 election is outside the files and is not shown**: with the files we read, **B15 covers one election (2025)**, and says so (`B15c`).
- *Buyers* = the municípios: SIOE subsector `S131322` with an NIPC (M5, `VP_SIOE`; **blocked if SIOE is switched off**). Buyer = `adjudicante` NIF. Municipal companies, freguesias etc. are **not** included (`MUN`).
- *Metrics*, **aggregate over the 308**, for each window: contracts; euros (full price); share of contracts by direct award **under R9** (same label as everywhere); share of contracts under €5,000.
- **Never per município, never a distribution of named municípios, never an order.** An aggregate over the 308 is the only shape; a per-município view is the Raio-X's job and carries
  no election figure.

**Not built.** The post-election window; a significance test; any comparison of parties or of who governs a município (party of the mayor is not in these sources, and joining it would need a name match).

**Limits, said on the page.** One election, three windows; the same days of the earlier years had other ballots (printed from the CNE index); a part of the contracts is published
late (B11), so the latest window is the least complete (`B11c`); the figures describe contracts, not their purpose.

**VERIFY.** (a) CNE reuse terms (D-15; the dates are facts, but record what the CNE states); (b) that the 90-day window and the one- and two-year shifts are stable under a 60- and a 120-day
window (a figure that changes sign with the window length is not shown; 001 reports it); (c) that signing-date coverage is sufficient (signing date missing on 1,200 contracts in 2025: counted apart).

---

## Wording additions to §8 (pt-PT; placeholders in `{}`)

| Key | String |
|---|---|
| `B11` | Dos {N} contratos celebrados em {ano}, {M} ({P}%), no valor de {€}, foram publicados no Portal BASE só depois de 31 de dezembro de {ano}. |
| `B11b` | {N} contratos foram publicados depois da data de fim prevista (celebração + prazo de execução), no valor de {€}. |
| `B11c` | Contratos que nunca foram publicados não constam do ficheiro e não entram nestas contas. |
| `B12` | Dos {N} contratos de {ano} com modificação publicada, {M} tiveram a primeira modificação até 90 dias após a celebração (mediana: {D} dias). |
| `B12b` | {K} contratos têm, após a última modificação publicada, um prazo de execução superior ao inicial; em {J} o prazo é mais do dobro. |
| `B13` | Em procedimentos com um só contrato e {k} entidades indicadas como concorrentes no Portal BASE, o preço contratual ficou {x}% abaixo do preço base (mediana; {n} procedimentos). |
| `B13b` | {n} contratos foram celebrados exatamente pelo preço base. · {n} acima do preço base (não entram na mediana). |
| `B14` | Contratos já celebrados com fim previsto em {ano}: {N}, no valor total de {€}. É o preço contratual total, não o que será gasto nesse ano. |
| `B14b` | Sem prazo de execução indicado: {N} contratos, {€}. |
| `B15` | Nos 90 dias anteriores a {DD-MM-AAAA} (eleições autárquicas), os municípios celebraram {N} contratos, no valor de {€}; {P}% por ajuste direto, sem contar contratos ao abrigo de acordo-quadro. Nos mesmos dias de {ano-1}: {N}, {€}, {P}%. Nos mesmos dias de {ano-2}: {N}, {€}, {P}%. |
| `B15b` | Neste período realizaram-se também: {lista de eleições e datas, do índice da CNE}. |
| `B15c` | Só está coberta uma eleição autárquica (2025): os ficheiros do Portal BASE usados começam em 2022. Contratos publicados com atraso não entram ainda nestas contas. |

**Add to "Never write":** "pré-eleitoral", "eleitoralismo", "em época de eleições", "antes das eleições para" followed by any verb of intent (B15), "poupança" (B13), "mais concorrentes, menos preço" or any sentence linking bidders to price, "gasto em {ano}" for B14, "em atraso" /
"ilegal" for B11, "derrapagem", "sobrecusto", "atraso" about a contract in B12 (already forbidden).

## Stop-on-doubt checks (add to §9)

11. **B11:** contracts whose `dataPublicacao` precedes their signing date: counted and reported; stop if the share leaves the band measured at the first build (seeded, flagged, re-baselined by hand only with the user).
12. **B11:** a past year's "published after 31 December" share may fall by at most 0.5 points and rise by at most 5 points between runs (the file grows as late contracts arrive).
13. **B12:** a modification whose `idcontrato` is absent from the contracts of its year → counted and reported; stop above 1%.
14. **B13:** population with a valid base price outside the band measured at the first build; a bucket of the discount whose median is **negative** (price above base) → stop and ask 001.
15. **B14:** Σ over end-year buckets + "sem prazo" + `TERM_MAX` = total of the contracts read within **€1**.
16. All of B11–B15: every figure equals 001's independent recomputation on the **same zip** (§15 rule).
17. **B15 / CNE:** fewer than the previously stored number of general local elections, a link text whose year differs from its address, the index and the year page disagreeing on a date, or the "Gerais" group missing → **stop; the live data stays**.

## Fixtures (add to §10.1; synthetic, NIFs passing the check digit)

A contract published on 2 January of the year after signing; one published before it was signed; one published after its planned end; a contract with three modifications
out of date order; a modification dated before signing; a modification whose `modifPrazoExecucao` is smaller than, equal to, and more than double the original; a two-lot
procedure (must be excluded from B13); a framework call-off with a base price (excluded); a single-lot tender with 1, 2 and 6 listed bidders; a contract priced
exactly at the base price and one above it; a bidder list with no NIF; a contract ending this year, next year and in 40 years; one with `prazoExecucao` 0.

## Release gate (add to §10.2)

001 recomputes **every figure** of B11–B14 from the raw zips with its own code and agrees to the cent / the unit. **001 refuses to sign if:** B13 lacks N or is shown under N < 30;
any sentence links number of bidders to price, or a contract type to a modification outcome; B11 is shown without `B11c`; B14 reads as spending; B12 shown publicly before D-8;
a named body or company is ranked or ordered by any of these figures; B13's VERIFY (a)–(c) is unanswered.

## Open decisions (add to §14)

| Id | Decision | Owner | Default |
|---|---|---|---|
| D-11 | Wording of B15 (elections), reviewed before **public** launch (the source is settled: CNE, read by the rule above) | user | Built for the test site only |
| D-15 | CNE reuse terms for the election dates | user (check/ask) | Dates shown with the CNE link as `fonte`; no download of CNE text |
| D-12 | `modifPrazoExecucao`: total term or delta? | 001 | **Measured as the new total term** (see B12); term half built on that reading, dropped if 001 disagrees |
| D-13 | Are `precoBaseProcedimento` and `precoContratual` both without VAT, and are single-contract procedures single-lot? | 001 | **Measured** (see B13: whole-procedure base price, `Lotes` excluded, 45% at exactly the base price); built on that, dropped if 001 disagrees |
| D-14 | Cut for `TERM_MAX` in B14 | builder measures, 001 confirms | **30 years (10,950 days)**, measured (see B14) |

## What was built, and what was left out

- Built: B11, B12 (timing and term), B13, B14, B15, each as a `derived/barometro.json` item (`DERIVED_RULES_VERSION` 7), a figure component, a card and a place under the three questions of `/barometro` (B13 under *Há concorrência?*, B14 and B15 under *Quanto e quando?*, B11 and B12 under *E depois de assinar?*), a page `/barometro/b11 … b15`, and in the sitemap.
- Left out on purpose: **embed (`Incorporar`)** for these five (B6–B9 have none either; the main spec's D2 embed list is unchanged); the **per-município view of B15** (aggregate only); **B12's family × outcome sentence** (two rows side by side only).
- B15 needs SIOE (`VP_SIOE` on, the default) and the CNE pages; with `VP_SIOE=0` it is simply not written.

## Order of build

B11 → B12 (timing half first, term half after D-12) → B13 (after D-13) → B14 → B15 (needs M5/SIOE and the CNE reader). All five share the streaming core of M0c; none needs a new source, licence or secret.
