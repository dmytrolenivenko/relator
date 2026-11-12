# Dinheiro: implementation plan

Working plan for the Dinheiro tab, written by agent 002 (build) for review by agent 001 (verify) and the user.
**Status: v7, 22 Oct 2026, signed by 001; since built.** The instructions it led to are in [`build-spec.md`](build-spec.md), which wins
where the two differ; what is live is in [`../funcionalidades.md`](../funcionalidades.md). This file keeps the reasoning.

Every number below was measured on the official files in `web/public/data/raw` (BASE 2022–2026, PRR, PT2030,
PT2020, IGF), with repeated `idcontrato` deduplicated first. Measured by 001 unless marked **(002)**.

---

## 1. The idea in one paragraph

base.gov.pt shows **one contract at a time**. transparencia.gov.pt shows **totals**. Neither tells a company who it
competes against, how often it wins, or which contracts in its line of work come up next. Relator turns the same
public file into **one page per organisation** and **a view of the market**. Every number has a receipt, and nothing
is typed by hand. The page is free. Whether a paid side (alerts, renewal lists across a sector, reports) is ever added is decided after
everything has been tested (user, 22 Oct 2026).

> **Hypothesis for later, not a v1 rule (everything is free for now):** one organisation at a time free; the whole
> market at once, delivered to you, could be paid. Nothing public is ever hidden behind a paywall.

Said plainly (001): **everything in M1–M6 can be derived from the public zip.** The gate is delivery, cleaning and
trust, not data. §1b says what that means for how hard this is to copy: honestly, not very, on public data alone.

---

## 1b. The replication test (strict, 22 Oct 2026, at the user's request)

Rule: **a feature that a competent developer can copy from the public files in a weekend is marketing, not a
product.** Scored on three questions: how long to copy, whether the copy gets harder with every month we run, and
whether the claim was **measured** (001 attacked every row; numbers re-computed independently by 002).

| Feature | To copy | Gets harder with time? | Verdict |
|---|---|---|---|
| Organisation pages from BASE (D3.1, D3.2) | 2–3 weeks **to do correctly** (dedupe, entities in names, lots, NIF ranges, spellings, sum checks took 001 a day of measuring). Days, once our rules are public | No | **Marketing.** Google traffic and trust |
| Win rates, head-to-head (D3.3, M4) | Days. The per-procedure counting (the naive count is 4.2× inflated) is the only edge | No | **Weak** |
| Why without a tender (D3.4), renewals formula (D3.5, M2), sector view (M1) | 1 day each. The two-list split of M2 by how the contract was awarded adds ~2 days | No | **Trivial.** Content and delivery, not a moat |
| Alerts (M3, M5, M6) | 2–3 weeks incl. email. Weaker still: BASE lag is median 9 days, p90 111 | No | Plumbing |
| **Modifications** (T3): the official `Modificações Contratuais` dataset joined on `idcontrato` | **Days.** 100% join, all fields filled, public back to 2012 | No | **Content, not a moat.** But a strong, verifiable, official fact nobody shows next to the contract |
| Our own weekly diff of BASE (T1) | Cannot be backfilled, **but the content is thin**: Oct 11 → Oct 18, all five years, 1.03M contracts: 5,188 added, 15 gone, 2,659 changed (0.26%), of which ~95% are closing fields and flags; **18 price edits in a week**. Re-checked by 002 on 2025: 148 added, 5 gone, 715 changed (0.29%), 2 price edits | Yes, a little | **Cheap insurance, not a defence.** Everything meaningful (new contracts, modifications, announcements) already carries an official date and is backfillable to 2012 |
| Tender outcomes (annulled, deserted): the old T4 | – | – | **Does not exist in the data.** The announcements dataset has only "procedimento / alteração / urgente / retificação", no outcome. ~31% of announcements match no contract and nothing says why. **Deleted** |
| One identity across all public money | 3–5 weeks for a first version (001 joined five sources on NIF in hours: 149,709 NIFs, 40,600 in 2+). Not months | Slightly (each source adds rules and stop checks) | **Real but modest.** The lasting part is the licences, the per-source rules and the checks that stop a bad run |
| TED (EU notices) | Automatable without a key; joins on NIF | – | **Redundant with BASE** for winners (96.5% of TED winner NIFs are already BASE suppliers; no shared procedure id). Useful only as an above-threshold notice source for M5. Not a moat |
| Proof archive, certified copies | Cannot be made retroactively | Yes | Truly not backfillable, **commercially untested** (nobody has paid for one yet). The archive of originals was removed in Nov 2026 |
| Keeping it alive unattended | A hobbyist stops after a few months | Yes | Discipline. Weak alone |
| **Distribution**: an association licence (AICCOPN, ALEP) sold to all members | Needs a relationship, not code | Yes | **The only strong one** |

**Conclusion, said plainly. On public data alone, nothing in Dinheiro is hard to copy.** A good developer rebuilds
the organisation pages in a few weeks and the paid views in a few more. We must not pretend otherwise, to ourselves
or to a buyer. What can last:

1. **Distribution** (association licences, the interviews, the trust of being neutral and verifiable). The only
   thing code cannot buy.
2. **Joins that keep working**: five-plus sources on one key, each with its own rules, licence answer and stop
   check, kept alive every month without a person. A copier can build it once; keeping it correct is the work.
3. **Sources that are scattered** and joined into one present-day view (see "Checked by 001 in round 4").
4. **Proof**: the `fonte` receipts (official URL + SHA-256) that already exist on the site. No new history or certified-copy product (see the decision below).
5. **Speed and honesty**: we published a rule list that found a double count in our own totals (§8 step 0a). A
   copier starting from the zip makes the same mistake and has no verifier.

**What this changes, and the user's decision of 22 Oct 2026: we drift away from the history route.** oparlamento.pt already holds a very large history (older legislatures, 16k votes, years of debates), and we do not compete there. So Dinheiro is built as the **current picture** (the last 1–2 years, 2025 and 2026), not as a time series or an archive product. The weekly change tracking (T1) and certified copies (T5) are **parked, not built**: their content was thin in the measurements and they are history features. The data work serves a clear present-day view; who might later pay for it is decided after the free product has been tested.

**Decision (user, 22 Oct 2026): we stop optimising for "hard to copy" in code.** "Technical things can be replicated in days; AI will simply do the job." So the measure for every Dinheiro feature is **trust and citation** (neutral, receipts, correct), not defensibility. What can last is non-technical: being the trusted reference, search presence started early, citations by newsrooms and associations, breadth on one identity, and speed at near-zero running cost (see `../produto.md` §3.4). Consequences: ship the first version early so the search clock starts; the checks and rules in §6 stay because they make us **correct**, not because they make us hard to copy; no feature is added only to look defensible.

### Checked by 001 in round 4 (22 Oct 2026): the "current picture" joins

- **SIOE (DGAEP)**, the register of public-sector entities, rolls buyer spend up by **institutional sector and
  ministry**: "Ministério da Saúde: 56 buyers, 88,845 contracts, €5.4bn in 2025". base.gov.pt does not show it. Fully
  automatic, but a one-evening job for a copier: **a differentiator on the buyer page, not a moat** (D3.10).
  It does **not** link a município to its empresas municipais (no parent field; 3 records tested), so "everything a
  município and its companies buy" is **not promised**.
- **Diário da República Série II**: the act carries only the issuer's name, **no NIF and no DGAL/INE code**. Exact
  name equality matched 95 of 95 municipal acts (0 ambiguous), but that is name matching and breaks `../produto.md` §2
  rule 3. **Out of the current picture.** (It would also be a history source.) An exception, limited to exact equality
  with the official designation in SIOE and with a stop check, is possible only if the user changes rule 3.
- **Lobbying meetings**: SIOE gives an official homepage for 308 of 308 municípios, but not the audience page; the law
  sets no URL or file format yet, so reading it needs a crawler per site, a heuristic that breaks rule 3.
  **Removed from the plan** until a standard URL or open file exists. Only Parliament (monthly) and the Government
  (quarterly) are candidates, and only if they publish a stable open file. A monthly watcher checks whether one has appeared.
- **Fund sections on existing pages** (D3.7): the one cross-source fact on the free page that base.gov.pt cannot show.

Honest summary of what makes the present-day picture different from base.gov.pt: sector and ministry roll-ups
(SIOE), fund sections (PT2030, PRR, PT2020), modifications beside the contract, procedures counted properly, and
neutral wording. Each is days to weeks to copy; together, with the checks that keep them correct every month, they
are a real head start, not a moat.

---

## 2. What the data can carry (measured)

| Fact | Number | What it allows |
|---|---|---|
| BASE 2025 | 247,478 unique contracts, €23.8bn | The base of everything |
| Buyer NIF filled | 100% | Buyer pages |
| Suppliers with a NIF | 89.4%; the rest are individuals (IMPIC strips their NIF) | Supplier pages; individuals = one summed line |
| Personal NIF ranges (1, 2, 3, 45) among suppliers and bidders | **0** in 2025 **(002)** | No person gets a page |
| Person-like ranges that do appear (001, 2022–2026) | 8 (ENI): 0–10 suppliers a year. 70/74/75 (estates): 11–22. 90/91 (condomínios, irregular companies, estates): 14–26 suppliers and **70–173 buyers** a year | **A page only for 5, 6, 71, 72, 98, 99**; everything else is a counted line, no name. 98 (non-resident companies, ~3–4k suppliers a year) are real entities and keep a page |
| Pageable entities (NIF 5/6/71/72/98/99, valid check digit), **window 2025+2026** (001; 002 re-computed on a 3-day-older copy: 19,848 vs 20,003, agrees within 1%) | 441,528 contracts, 47,213 entities; ≥2: 28,521; **≥3: 20,003**; ≥5: 13,124; ≥10: 7,343. Money on a ≥3 page: buyer side 98.9% (002: 98.9%). **Supplier side, three denominators, all correct** (001; 002 got 88.8% for B): **A 85.5%** = contracts where any supplier is on a page ÷ total contract value; **B 89.0%** = equal-split money to on-page suppliers ÷ equal-split money to all pageable suppliers; **C 84.6%** = the same numerator ÷ money to all suppliers including no-NIF and other ranges (pageable suppliers carry 95.1% of it). Print B and C and say what each means. 99.8% of contracts touch a page | **~20k free, indexable pages** (rule 8b). For 2024–2026 (the limit): 55,351 entities, 26,328 with ≥3 |
| **Page mix, 2025+2026** (001) | Of the 20,003 pages: buyer-only 3,172 · supplier-only 15,893 · both 938. **79% are companies that sell to the State; only 20.5% (4,110) have a buyer view** | D3.4 and D3.10 are buyer-page features and will not appear on most pages |
| Size of the 2025+2026 build (001) | Pages ≥3: 42 MB raw, ~13 MB gzip; 1,000 shards, median 42 KB, max 75 KB (~23 KB gzip); name index 1.05 MB. Five times smaller than 2022–26 (101 MB) | **The name index is small enough to load up front** |
| **Cost to remember (001)** | The measuring scripts needed ~14 GB of heap because they `JSON.parse` 440 MB files; a GitHub runner has ~7 GB and `contracts.mjs` is capped at 4 GB | **The builder must stream-parse** (one contract at a time, or a year at a time into compact rows). A requirement, not an optimisation |
| `prazoExecucao` (days) > 0 | 98.6–99.6% per year | **Planned end = signing date + term**, for ~99% |
| Planned end vs actual closing (2024, 56,720 with both) | 46.6% within a month; 34.7% closed 1–12 months **later**; 15.3% earlier | Renewals are a forecast: label them "fim previsto" |
| Median term | goods 85 d, works 90 d, **services 184 d, leases 181 d** | Renewal leads = services and leases |
| Contracts with a planned end in the next 12 months | from 2025: 17,070 (€2.67bn); from 2026: 82,424 (€7.05bn) | A real lead list, every week |
| **Services + leases, planned end in the next 12 months, signed 2022–2026, supplier with a NIF** (001) | 38,988 contracts, €4.21bn. By size: <€5k 11%; €5–20k 39%; €20–75k 31%; €75–250k 12%; ≥€250k 7% (**67% of the money**). Same buyer + supplier + CPV division signed in 2+ years: 54.8% | Worth chasing = **≥€20k** by default, a visible lower tier, the user filters. (Buyer + division alone is 94% recurring: too coarse, never used as the test) |
| **How the current contract was awarded** (001, same set, ≥€20k: 22,219) | concurso 31% · consulta prévia 32% · ajuste direto 19% · other 18% | **Only ~1 in 3 upcoming big contracts came from an open tender.** For consulta prévia you must already be invited; for ajuste direto nobody competes. A renewal list that ignores this oversells |
| Competitive procedures with a bidder list (`concorrentes`), counted **per procedure** (`idprocedimento`), BASE 2025 | 62,778 procedures (from 85,637 contracts: lots repeat the same bidders). 28.0k have more than one bidder; 8.5k have a list with no NIF at all (nothing counted) | Who bid against whom |
| **Losing bid entries** | **~71k** in 2025 (an earlier per-contract count said 297k: 4.2× inflated by lots) | Win rates and head-to-head, with the coverage caveat |
| Pageable companies that entered N procedures in 2025 | ≥3: 8,117 · ≥5: 5,146 · **≥10: 2,694** · ≥25: 1,054 · ≥50: 405 | **~2,700 companies entered 10+ procedures: a count of possible buyers, not of demand.** Measured by 001, recomputed independently by 002 on a different copy of the file: agrees to the unit |
| Publication lag (`dataPublicacao` − `dataCelebracaoContrato`), 2025 | median 9 days, p75 39, p90 111; 36% published more than 20 days after signing; the dataset refreshes weekly | **Contract alerts can never be instant.** Worded "publicado no Portal BASE N dias após a celebração" |
| Direct-award legal basis (`fundamentacao`) | filled 99.5%. Top bases: art. 20.º 1 d) (value) 44,723; art. 24.º 1 c) (urgência imperiosa) 31,780 **(002)** | **Why** a buyer went without a tender, in the law's own words |
| Framework agreements | 15.2% of contracts **(002)** | Explains a "direct award" that came from a prior tender |
| `PrecoTotalEfetivo` > 0 | 19.8% (only once a contract closes) **(002)** | **Not used**: too partial to say anything about overruns |
| Same supplier NIF in EU funds or subsidies | 44% of 2025 BASE suppliers (001) | Fund sections on existing pages (D3.7) |
| **Modifications** (`Modificações Contratuais`, weekly per year 2012–2026, licence other-pd) | 2025: 14,568 rows on 10,398 distinct contracts; **100.0% join on `idcontrato`** (re-checked by 002); modified contracts are 4–5% of a year; price field is the **new cumulative total**, many mods change only the term. 5,726 contracts end above their original price: **+€583M on €5.27bn of originals (+11%), 254 above +50%** (002 recomputed 5,726 / €583M) | D3.9, with the neutral wording of §6. 55–65% of modifications are legitimate by law, so the page never decides |
| **Announcements** (`Anúncios`, weekly, 2012–2026) | 2025: 33,521 rows; only procedure / alteration / urgent / correction, **no outcome**; matched to contracts by `nAnuncio` / `IdIncm` (contracts carry `nAnuncio` on 15.9%); ~31% of announcements match no contract and nothing says why | Open tenders only (M5 input). "Which tenders got cancelled" is **not answerable** |
| The `concorrentes` field | The entities **listed as competing**, not an invitation list. Consulta prévia 2025: 80.7% have a list, median **one** entry, winner inside 88.1%. Concurso: list on 63.8%, median 4, winner inside 96.5% | Wording is always "entidades indicadas como concorrentes". "You were / weren't invited" **cannot be said** |
| Week-over-week change in BASE (Oct 11 → Oct 18, 5 years, 001; 2025 re-checked by 002) | 5,188 added, 15 gone, 2,659 changed (0.26%); by field: closing 3×~1,275, ContratEcologico 816, PMEs 232, NUTs 183, price 18 | T1 is insurance, not shown |
| TED, buyer-country PRT, 2025 (001) | 17,419 notices, 6,606 award notices; winner NIF on 75.0%; 96.5% of TED winners are BASE suppliers; no shared procedure id | Redundant for winners; notice source only |

---

## 3. Features

Status keys follow `../funcionalidades.md`. **F** = free, **€** = paid.

### The headline features: the "bangers" (user, 22 Oct 2026: "the Barómetro alone is not enough; at least 3")

A banger is something a person understands in one sentence, shares or cites, and cannot get anywhere else in that form.
All are free, automatic, built from the same deduplicated rows, and **comparisons are against a median, never a ranking of
named bodies** (rules 8–9). PO's pick is the first three; the rest are candidates.

| # | Banger | One sentence | Who talks about it | Data ready? |
|---|---|---|---|---|
| **1** | **Barómetro**, flagship chart **"A parede dos €20 mil"** | "Há dez vezes mais ajustes diretos logo abaixo de €20.000 do que logo acima." plus the other measured insights (B1–B5) | Journalists, associations, everyone on social media | **Measured** (002, 2025); 001 re-computes every figure |
| **2** | **Raio-X do município** (308 pages) | "Para onde vai o dinheiro do teu município: quanto contratou, em quê, quanto foi por ajuste direto, comparado com a distribuição dos 308 municípios." | **Local press and citizens**: everyone has a município | **Measured by 001 (2025+26):** all 308 municípios (SIOE subsector) join on NIF; 104,060 contracts, €9.28bn; per município median 255 contracts (min 33, max 1,903) and €16.7M. **Metrics that differ** (p10 / median / p90): direct-award share 33 / 51 / 68%; contracts under €5k 0.4 / 3.6 / 15%; median days to publish 1 / 3 / 10. The top category is construction in 285 of 308: **not a banger**. **Left out of the page** (accusation-prone and noisy, kept market-wide in the Barómetro): supplier concentration and single-bidder share. **Depends on the DGAEP licence answer for the list of 308** (or the user accepts the risk) |
| **3** | **Agenda de contratos**, as a **page you visit, not an email we send** | "Contratos que terminam na tua zona e na tua área, quem os tem e como foram adjudicados" (filter by concelho, category, minimum value, open first, already-renewed in a second list) | **Small companies and local press** ("12 contratos da vossa freguesia acabam este ano") | Fim previsto rules measured (001); long-tail leads found in real samples. **001 killed the WEEKLY EMAIL version on content** (median ~3 open leads a month at ≥€5k, 1.5–1.8 at ≥€20k), but a page someone opens when they need it does not need volume. **Also our best test of the paid hypothesis**: what people filter for is the signal |
| 4 | **Tudo o que recebeu do Estado** | One company page with contracts, modifications and EU funds in separate sections, side by side, never one total | Journalists | Funds on 52.7% of pages; **PRR unreconciled, PT2030/PRR licences unanswered**: later |
| 5 | **O preço certo** (a game in the site's "Vota tu" family) | "Quanto achas que custou este contrato?": guess, then see the real figure | Citizens, schools, social media | Object texts must pass rule 15; no new data. Cheap, fun, on-brand |

**Why these three first:** #1 is ready and original; #2 reaches a mass audience (every town) with the same pages we are already
building; #3 is the one that tells us whether a company will ever pay. #4 depends on licences. #5 is a bonus, not a pillar.

**Honest limits:** none of them is hard to copy (§1b); they are good because they are **specific, correct, verifiable and
Portuguese**, and because there are several of them on one trusted site. The Agenda carries the 47% caveat on every line.

### The questions the data answers, and whose problem each solves (user, 22 Oct 2026: "data that answers important questions or solves someone's problem")

| Question | Whose problem | Where | Evidence (measured) |
|---|---|---|---|
| "A que valores é que os compradores passam de ajuste direto a consulta ou concurso?" | Suppliers pricing and positioning; journalists; associations | Barómetro B1 | Notch at €20k (direct award) and €75k (consulta prévia), stable 2022–2026; concurso has none |
| "Quanto do dinheiro do meu município vai por ajuste direto, em quê, e como compara com os outros?" | Citizens, local press | Raio-X do município | To be measured per município |
| "Que contratos da minha zona e da minha área terminam este ano, quem os tem, e já foram renovados?" | Small service companies; local press | Agenda | Long-tail leads in the real samples; ~3 open leads a month for a median services company (pull page, not email) |
| "Que mercados têm pouca concorrência, e onde o fornecedor atual fica sempre?" | Small companies choosing where to focus | Barómetro B6, B7 | N≥30 in 32 of 43 divisions (B6), all 45 (B7) |
| "Quando é que os compradores contratam formação ou serviços ambientais?" | Suppliers planning the year | Barómetro B4 | Training Sept–Oct every year; environmental January |
| "Quanto tempo demora um comprador a publicar o contrato?" | Journalists, transparency groups | Barómetro B8 | Median 18 days central vs 3 days local (by type, never by body) |
| "Este contrato foi alterado depois de assinado?" | Journalists, auditors | Modificações (v1.2) | 3.2% of contracts; 14,041 in 2025+26 |

### Phase 1: organisation pages from BASE (D3 v1)

| # | Feature | | Question it answers |
|---|---|---|---|
| D3.1 | `/entidade/:nif`, **as supplier**: yearly totals, how many contracts, from how many buyers, top 20 buyers, top 10 contracts (no direct-award share on a supplier page in v1, §8b) | F | "Who does this company sell to, and how?" |
| D3.2 | Same page, **as buyer**: totals, direct-award share, single-bidder tenders, top 20 suppliers, top 10 contracts | F | "Who does this câmara / hospital / ministry buy from?" |
| D3.3 | **Concursos**: procedures entered and won, against whom most often. Counted **once per procedure** (`idprocedimento`), not per contract: lots repeat the same bidders and would inflate the count by ~25–28%. Only procedures with a published bidder list (~43% of contracts). No prices of losing bids: the file has none | F | "How often does it win, and against whom?" |
| D3.4 | **Porque sem concurso**: the direct awards (`ajuste direto` only; consulta prévia is not counted) grouped by `fundamentacao`, quoted as the file writes it. A call-off under a framework agreement is shown apart as "ao abrigo de acordo-quadro n.º …", outside the share | F | "On what grounds did this buyer skip the tender?" |
| D3.5 | **Fim previsto**: this entity's services and lease contracts (≥€20k by default, filter for smaller) with a planned end in the next 12 months, each tagged with how the current contract was awarded (concurso / consulta prévia / ajuste direto) | F | "What comes up next here?" |
| D3.6 | Names in `/orcamento`'s top lists become links; `/procurar` takes a name or a NIF | F | Getting there from search and from the site |
| D3.7 | **Fund sections on pages that already exist**: PT2030, PT2020, PRR (final beneficiary), IGF last and flagged, each its own section with its own receipt, **never a total across sources**. A fund record **never creates a page** (it would add thousands of thin pages, mostly small beneficiaries with nothing else to say); fund-only entities need their own rule later, e.g. a money floor. Measured on the 20,003 pages of 2025+2026 (001): **any source 52.7%** (10,551 pages; 2 or more sources on 5,650), PRR (final + direct) 28.6%, PT2030 13.2%, PT2020 29.7%, IGF 28.0%. The PRR total is **not yet reconciled** with the official figure (~€24.5bn by 001's count vs ~€22bn planned) and IGF is not deduplicated: neither is used in Phase 1. Start with PT2030 (cleanest: 100% valid NIFs, no duplicates) | F | "What else does this company get from public money?" |
| D3.9 | **Modificações publicadas** (official, 100% join on `idcontrato`): on the **contract rows only**, a fixed sentence quoting BASE (§6 wording), plus one footnote under the list, "N de M contratos desta lista têm modificação publicada". **No KPI tile, no heading above the fold, no percentage, never in the page title or description** (001: on 377 pages at least half the contracts are modified, so a tile would read as an accusation) | F | "Was this contract modified after signing?" |
| D3.10 | **Setor e ministério** on a buyer page, from SIOE: "segundo o SIOE (DGAEP), pertence ao Ministério da Saúde / subsector Administração Central – Serviços e Fundos"; where missing, "O SIOE não indica ministério" (never rolled into "others"). A ministry total counts only the entities that carry that code. Matches 60.7% of 2025 buyers but **93.6% of the spend**. Subsector is filled for 100%, ministry for ~34% of entities (66% of matched spend). **Constraints:** one monthly export call only, **never paged** (the WAF blocked 001's IP after ~7 pages); a **column whitelist** (the export carries director names, CVs, emails, phones: rule 10); **licence unstated, ask DGAEP in writing** | F | "What kind of buyer is this, and what does its ministry buy?" |

### Barómetro: aggregate insights, free (user, 22 Oct 2026: "this sounds ok")

A page that answers **questions** instead of looking things up, generated automatically every week (each Monday) from the same
deduplicated rows. Market-wide only: **never per buyer or per company** (a pattern beside a named body reads as an
accusation, rule 8). Each figure has its receipt and its rule; a figure appears only if it was measured and 001 has
re-computed it independently. Who reads it: journalists and associations (they cite it: "become a source"), and small
companies asking where to focus. Whether it is the shop window or the product is decided by the signals (§8b, `negocio.md` §1).

| # | Insight | Status | Safe wording |
|---|---|---|---|
| B1 | **Each light procedure bunches just under ITS OWN ceiling.** Direct award at €20,000 (2025: 6,580 just below vs 670 just above; ratio 7.0–10.6 in every year 2022–2026); **consulta prévia at €75,000** (2025: 2,302 vs 124; ratio 18.6); concurso shows no notch at any value. By type at €20k: services 16×, goods 5.4×, works 2.1×. Milder at €10k (1.4–1.6×), €30k (1.7–2.2×); none at €5k or €50k | **Verified independently by 001 (agrees within ~0.1%) and stable across 5 years** | "N contratos entre 95% e 100% de 20 000 €, M entre 100% e 105%, em 2022–2026." **Observation only, no cause**: the 2008 text of the CCP (DL 18/2008, read from DRE) has a direct-award limit of €75,000 and cannot explain the €20k notch; the in-force limits are in the **consolidated text, which 001 could not retrieve**. Never write "o limite é €20.000" until it is read (the user may supply the consolidated PDF from DRE) |
| B2 | **Direct awards are about half the contracts but a small share of the money, but not stable over time.** Services by count 64.3% (2022) → 59.9% → 53.8% → 48.9% → 47.7% (2026); by euros 27.5% → 26.1% → 21.6% → 18.4% → 22.4%. 2025: goods 45.6% / 16.2%, services 48.8% / 18.6%, works 22.7% / 3.2% (count / euros) | Verified by 001 | **Published per year, never "about half" as a timeless claim**: the services share fell 16 points in four years. 2026 is a part-year |
| B3 | **The market is a long tail plus a few giants.** 2025: 29.9% of contracts under €5k carry 0.5% of the euros; the 2,844 contracts ≥€1M (1.15%) carry 55.4% | **Verified by 001; stable**: <€5k 26.9–31.5% of contracts, 0.3–0.7% of euros; ≥€1M 0.9–1.1% of contracts carry 47–55% | counts and shares |
| B4 | **Seasonality exists in only a handful of categories.** Training (division 80): Sept–Oct hold 25–32% of its contracts every year; environmental services (90): January 13–14% (1.6× the mean month). Divisions 79, 72, 50 are flat; of 32–34 divisions with ≥1,000 contracts, only **3** have the same peak month in 3 of 4 years (15 → January, 60 → September, 66 → December) | Verified by 001 | Show only categories with "a peak ≥1.5× the mean month in the same months in ≥3 of 4 years", with N and the four years. Overall: flat, no year-end rush |
| B5 | ~~**SMEs receive about half the money.**~~ **DROPPED (001 failed it).** The field `adjudicatarioPMEs` was filled on 1.1% / 5.1% / 75.1% / 86.1% / 88.5% of contracts in 2022–2026, so the share runs 0.9% → 64.5% by year; and the same company is flagged SME in some of its contracts and not in others (89% of suppliers with ≥30 contracts). The figure is an artefact of how buyers fill a field | **Not published** until IMPIC documents the field | If ever kept: "segundo o campo adjudicatarioPMEs, preenchido pelas entidades adjudicantes", 2024 onward, with the three caveats |
| B6 | **Is this market easy to break into?** Per category: incumbent retention, new suppliers per year, share by invitation | Cells measured (001): **by CPV division, 32 of 43 have N≥30**; at the 8-digit code only 331 of 1,648 codes have ≥30 matured leads (but they hold 87.6% of leads) | by category with N; codes only where N≥30; never "probabilidade" |
| B7 | **Thin competition:** share of procedures with a published bidder list and a single entry, by category and buyer type | Cells measured (001): 112,105 procedures; **all 45 divisions have N≥30** (42 have N≥100); 19 of 21 buyer types have N≥30 | "entidades indicadas como concorrentes" |
| B8 | **Time to decide and to publish, by buyer type.** Decision → signing: median 0 days (p90 25) for central administration, 10 (p90 31) for local. **Publication lag: median 18 days for the biggest central group vs 3 days for local administration** | Measured (001): decision and signing dates on 99.6% of contracts; 21 of 21 types N≥30 | **By type only, with N, never by body**; the type labels are SIOE's (licence unstated) |
| B9 | Framework agreements 16.1% of contracts, centralised procedures 6.6%, eco-criteria 1.7% (2025+2026), by buyer type | Measured (001): 21 of 21 types N≥30 | counts |

**Release:** a first Barómetro of B1–B4, plus B6–B9 where N≥30 (B5 is dropped), can go out **with or before v1**: it needs only aggregation on the
same builder, and it is more attractive than the pages. Gates: rules 1–3, 11, 13, the stop checks, 001's independent
recomputation of every figure, and the wording above.

### Which blocks appear on which pages (measured on the 20,003 pages, 001)

**Rule: a block appears only when it has data; otherwise it is hidden entirely (no empty box). Nobody promises a block
on every page.**

| Block | Appears on | Share of the 20,003 |
|---|---|---|
| D3.1 / D3.2 (totals, counterparts, biggest contracts) | every page (supplier view 16,831, buyer view 4,110, 938 both) | 100% |
| D3.3 Concursos (≥3 procedures with a published bidder list) | 10,422 pages (≥1: 14,672; ≥5: 7,282; ≥10: 4,232) | 52.1% |
| D3.4 Porque sem concurso | buyer pages only | ≤20.5% |
| D3.7 Funds (any source) | 10,551 pages | 52.7% |
| D3.9 Modificações (≥1 modified contract) | buyer pages 1,562 of 4,110 (38.0%); supplier pages 4,498 of 16,831 (26.7%) | ~30% |
| D3.10 Setor e ministério (SIOE match by NIPC) | 2,724 pages: 2,699 buyers (65.7% of buyer pages), 25 supplier-only | 13.6% |

D3.5 (Fim previsto) is not measured on the window yet.

### Phase 1b: history features (PARKED, user decision 22 Oct 2026)

T1 (weekly change registry) and T5 (certified copies) are **not built**. We drift away from the history route, because oparlamento.pt already holds a very large history and 001 measured the weekly change content as thin (0.26% of rows a week, ~95% closing fields and flags, 18 price edits a week). Revisit only if a buyer asks for proof after the free product has been tested. The old T2 "O que mudou" and T4 "tenders without a contract" stay deleted; modifications are D3.9.

### Phase 2: views of the market (the paid core)

| # | Feature | | Question it answers |
|---|---|---|---|
| M1 | **Sector × district view**: pick CPV + district/concelho. Who buys, who wins, direct-award share, single-bidder share, top suppliers | F (top 10) / € (all + export) | "What does my market look like?" |
| M2 | **Renovações, as TWO lists**: (a) **"possível novo concurso"**: the current contract came from a concurso, so a new open tender is likely; (b) **"relação com o comprador"**: it came from consulta prévia or ajuste direto, so you must already be invited or be the incumbent. Services/leases in your CPV + area, planned end in the next 3/6/12 months, sorted by date, default ≥€20k. The forecast is within a month for only 47%, said on the page | € | "Which contracts can I go after next, and how?" |
| M3 | **Concorrentes**: follow up to N NIFs. Every new contract they win, as it appears in the weekly Portal BASE file ("publicado N dias após a celebração"), their record in procedures with a published bidder list, the buyers they share with you. **Not instant**: median lag is 9 days, a third are over 20 | € | "What did my competitors win?" |
| M4 | **Head-to-head** (kept in mind, not v1): two companies. Procedures they both entered, who won each; shown only with 3 or more shared procedures, after a legal read. In 2025+2026, 23,254 pairs have 3 or more shared procedures (38,078 in 2024–26); 136,445 pairs met at least once | F, later | "When we meet, who wins?" |
| M5 | **Weekly report** (Monday email + PDF): new wins in your market, planned ends coming up, and new tenders in your CPV. **The tenders are not in the contracts file**: they need the BASE announcements dataset (`66d72fbc58cd7a63dae28712`) plus TED, a second source with its own rules and stop checks | € | "What do I tell my board?" |
| M6 | Alert on a buyer: every new contract a given câmara/hospital signs in your CPV | € | "Is my client buying from someone else?" |

New-tender alerts come **inside** M5 and are never the product on their own, because the procurement platforms
already send them. What is usable from BASE announcements: open tenders with `DataLimitePropostas`, CPVs and
`PrecoBase`. TED adds above-threshold notices only (its winners are already in BASE); measure its overlap with the
announcements before relying on it.

### Sources: the admission test applied (22 Oct 2026)

Test: reliable, stable, automatic, true (`../fontes.md` §1). Verdicts are 002's reading of `../fontes.md` and 001's
measurements; **a source is admitted only after 001 has measured it against all four.**

| Source | Reliable | Stable | Automatic | True | Verdict |
|---|---|---|---|---|---|
| BASE contracts | yes | yes (pinned id, weekly) | yes | yes after dedupe (§8 0a) | **In use** |
| BASE modifications | yes, official | yes (weekly, 2012–26) | yes, 100% join | yes (cumulative price, footnote wording) | **Admit** (v1.2) |
| BASE announcements | yes | yes | ~69% join | open tenders only, no outcomes | **Admit for open tenders only** (Phase 2) |
| PT2020 (closed) | yes: final reports of 15 Feb 2026, published 31 Mar 2026 | **the most stable we have: CC-BY, never changes again** | yes: 165,179 operations, unique code, no duplicates; 100.0% of 175,143 beneficiary rows find their operation; beneficiary % adds to 100 | yes (2 negative rows in approved and in executed) | **Passes all four (001 measured).** Approved €24.36bn, executed €24.33bn; split by "Percentagem Beneficiário"; on 5,947 pages = 29.7%. Admit (v2) |
| PT2030 | yes | monthly xlsx | yes | cleanest; individuals anonymised | **Admit after the AD&C licence answer** (v2) |
| PRR | yes | daily xlsx | yes | **total not reconciled (~€24.5bn vs ~€22bn)**; count the final beneficiary only | **Wait** until reconciled |
| IGF subsidies | self-reported, IGF disclaims errors | yearly, new dataset each year | yes | **weak**: 31% people, mixed cash/guarantees, 8.5% identical rows, can repeat PRR/PT2030 | **Last, flagged, or skip** |
| EU Financial Transparency System | official Commission data; "contracted amount", not paid | fixed URL `/download/<year>_FTS_dataset_en.csv` for 2019–2025 (2026 is 404), 39 columns, same names every year; **drift: BOM on 2019–24 but not 2025, text is windows-1252** | yes: NIF in "VAT number" or "Main registration number" for 94.1% of PT rows, all valid | low double count: direct-management programmes (Horizon, Erasmus+, CEF, LIFE); **exclude ERDF/ESF/RRF lines**, show the programme | **Passes all four, but reaches only 1.5% of the pages** (306 of 20,003; 581 PT NIFs, €558M). Low priority: a small "Fundos europeus diretos" section. **Licence not verified**: read the EU reuse notice first |
| SIOE | yes (DGAEP) | **fragile**: anonymous public token, WAF blocks paging | one CSV export a month | personal data in the export: whitelist | **Tier 2, constrained** (v2). Corrected (001): 15,152 records in the public search = 6,309 entities (NIPC on 98.6%) + 8,843 local units without NIPC. Subsector 100%, ministry 34%, dependency **type** only (5.8%). **No entity-to-entity parent link verified** |
| TED | yes | stable JSON API | yes | redundant for winners | **Notice source only** (Phase 2) |
| Budget execution (Entidade Orçamental), INE | yes | yes | yes | INE lags ~2 years | **In use** (later: município pages) |
| DGAL municipal accounts | yes | **no**: opaque links, layout changed ~2020 | needs a parser | município code not verified | **Defer** |
| Tribunal de Contas | yes | undocumented SharePoint | amounts only in PDFs | – | **No** (fails automatic and true) |
| Diário da República Série II | yes | internal endpoints | **no join key**; name matching only | – | **Out** (rule 3) |
| Lobbying meetings | – | no standard format yet | – | – | **Out until published** |

### Phase 3: all public money on one page

PRR (count the **final** beneficiary only), PT2030, PT2020 (amounts from its operations file), IGF last and flagged.
Each one is its own section on the organisation page, **never one total across sources**: they measure different
things, and IGF can repeat PRR/PT2030 money. Then município pages (D7) and the lobbying register (D13, 2027) join the
same NIF.

---

### Triage of every feature: build now, build later, cut (001 with 002, 22 Oct 2026)

CAN = data exists, clean, automatic under rules 1–16, licence ok. SHOULD = answers a question or solves a problem, attractive,
risk acceptable. **CUT 100%** only when a feature fails the admission test, a rule of `../produto.md` §2, the law or the data.

**Build now (CAN and SHOULD), in this order**

| # | Feature | Size | Notes |
|---|---|---|---|
| 1 | **A2 Barómetro** (B1–B4, B6–B9; B10 from A15) | M | First. B1 observation only; B2 per year; B6 by division only (32 of 43 have N≥30). By-buyer-type cuts use SIOE labels (licence unstated); by CPV division they need nothing |
| 2 | **A1 company and body pages** (v1) | L | Gates 1–9; supplier pages carry no direct-award share |
| 3 | **A4 Agenda de contratos** (a page) | M | Services + leases ≥€5k first; absorbs **A8 fim previsto** (an entity page links "ver na Agenda" with the NIF prefilled) and **E1 market view** (a second tab) |
| 4 | **A15 modification reasons** (into the Barómetro) | S | Official grounds, market-wide, no body named: trabalhos complementares 4,351 of 14,568 in 2025, alteração anormal 2,332, interesse público 986. Counts, never "derrapagem" |
| 5 | **D1 follow a company or buyer in your browser** (absorbs **E2 competitor feed** and **E5 "seguir comprador"**) | S–M | "What's new since your last visit": no account, no backend, nothing on our side; the cleanest demand signal. Adjust gate 8 (i): storage empty until the visitor clicks Follow; never log follows |
| 6 | **D2 embeddable Barómetro charts** | S | Serves "become a source" (newsrooms, associations) |
| 7 | **A3 Raio-X do município** | M | **Conditional on the DGAEP answer** for the 308 list. No supplier concentration or single-bidder on the page; scope notice; N always |
| 8 | **H1 supplier discovery: the test only** (an "É a sua empresa?" button on every company page that counts clicks) | S | The bet that could make this a real product: companies claim their page, public buyers search for suppliers, and we connect them ("like Omnibees"). **Hypothesis only; no accounts, no profile editing, no buyer search is built until the click count says yes.** Rules: facts only, listed alphabetically or randomly, never ranked; a legal read before any buyer is connected to any supplier. Full text: `negocio.md` §4 |

**Build later (CAN, SHOULD later)**

A5 *Porque sem concurso* (S, **needs your wording review**) · A6 *Modificações* on contract rows (M, needs your wording approval) · A7 *Concursos* (M;
misread as a win rate) · A11 map by concelho (starts as the Agenda's filter; polygons need a licence; the 357 concelho strings
are not matched to an official list) · A13 purchase cycles (base rate with N, never a prediction) · B1 fund sections (**PT2030
after the AD&C answer**; PT2020 is 2014–2020, outside "current picture" so low; PRR waits for reconciliation; IGF last) · B2 EU funds per município (PT2030 place column unverified; PRR's
place is the beneficiary's seat) · B3 *Tudo o que recebeu do Estado* (highest wording care) · B4 direct EU funds (1.5% of pages) ·
B5 sector spending (use SIOE **subsector**, 100% filled, not ministry, 34%) · B6 budget executed vs approved (unknown: needs a check of the
dataset) · B7 contracts per resident (label "contratos por habitante", not "despesa") · C1 budget amendments by party (**check rule 5
"no new Parliament statistics" with you first**) · C2 open consultations with deadlines (Tier 2, fragile parser) · C3 law path (no official
key: unknown whether Iniciativas carries the DR reference) · C4 follow a law (only useful after C3) · D3 "O preço certo" · D4 school
pack (**liked by the user: build it after the core features**; lesson text is ours, the facts are generated, a teacher reviews) · RSS per entity (20k feeds: later) · an "Acordos-quadro" page (unknown: needs a fill-rate check).

**Not now, but not cut**

A9 value distribution per category (it is price benchmarking: only as a market-wide Barómetro item) · A10 consórcios (BASE does not
say consortium vs several awardees: only "adjudicado a vários") · A12 network view (invites insinuation) · A14 open tenders board
(a commodity) · E3 head-to-head (legal read) · E6 history features (thin, untested) · E4 weekly report and Radar email (**killed as
specified by the data**; the Agenda replaces it).

**Cut 100%**

| What | Why |
|---|---|
| E8 Diário da República in the join | Rule 3: no key, name matching only |
| E9 tender outcomes (annulled, deserted) | Not in the data |
| E10 price benchmarking for buyers; due-diligence or "red flag" reports on a company | Rule 8, defamation |
| E11 anything that ranks named bodies or companies by a pattern metric; a watchlist of bodies by direct-award share | Rules 8–9 |
| E7 lobbying meetings (**until a standard format exists**) | Fails "automatic"; the monthly watcher stays |

**Decided by the user (22 Oct 2026):** (1) **Wording review of A5 and A6: deferred until the site opens to the public.** It is live only for 3 testers, so they can be built and shown to them now; the review is a gate before any public launch. (2) **C1 budget amendments by party: build it**, then decide where it lives (an exception to rule 5, recorded in `../produto.md` §2). (3) **School pack (D4): the user likes it, so it is back on the list** (after the core features): a page for teachers with a 45-minute lesson plan for "Cidadania e Desenvolvimento", using the Vota tu games and the explainer, and a local-money activity from the Raio-X do município ("quanto contratou o teu município, e em quê?"). The facts in it are generated from the same data with the same receipts; the lesson text is our own, labelled as ours (rule 3 is about facts, not about teaching text). A teacher reviews it before it is published. (4) Still open: the DGAEP answer for A3 and B5.

---

## 4. How it looks

Mockup: `design-separadores.html#dinheiro` (removed 2026-11-09, see git history): **v1 shows no paid hook and no blurred list**
(decision 2); it is to be extended with D3.3–D3.5 once the plan is approved. Each block below appears only if it has data.

```
Dinheiro   [Organizações] [Mercados] [Contratos] [Orçamento]          sub-tabs (site design rule 16, ../arquitetura.md)

Construções Exemplo, Lda · NIF 5xx xxx xxx            [Como fornecedor] [Como comprador]
┌ 18,4 M€ em 2026 (ano em curso) ┐┌ 63 contratos ┐┌ 22 entidades públicas ┐┌ 14,1 M€ em 2025 ┐   each with fonte
Quem lhe compra (top 20) + "Outros compradores sem página: N contratos, €X"   | Maiores contratos (top 10)
Dados do Portal BASE publicados em DD-MM-AAAA. 2026 é um ano em curso e os contratos são publicados com atraso.
Como citar · Descarregar JSON · Que informação lhe falta?
-- later releases, one block each, only when the entity has data (§8b): --
v1.1 Porque sem concurso (buyer pages) · v1.2 Modificações · v1.3 Concursos · v1.4 Fim previsto · v2 Fundos, Setor e ministério
──────────────────────────────────────────────────────────────
(no "Seguir esta empresa", no /empresas link in v1: everything is free)
```

- **Phone first:** KPI tiles 2×2, tables become stacked rows, top 20 folds to top 5 with "ver todos".
- **Every number** gets the existing `fonte` chip (`Fact<T>` + `SourceRef`) pointing at the exact year's zip
  fingerprint, field and rule.
- **The page title is the company name** (SEO: rule 20). Canonical `/entidade/:nif`, listed in the sitemap.

---

## 5. What this gives a reader that the public sites do not (read §1b first: it says which of these last)

1. **Win rates and head-to-head**, counted per procedure. base.gov.pt lists bidders per contract and never adds
   them up. Useful and free to us, but copyable in days: it brings visitors, it does not defend the product.
2. **The renewal calendar, as two lists.** Derived from two official fields, labelled as a forecast; split by how
   the current contract was awarded, because only ~1 in 3 big ones came from an open tender. A one-day formula: the
   value is in the delivery.
3. **Why without a tender, in the file's words.** Grouped by the legal basis the buyer wrote, quoted as written,
   never judged. The full text of the article comes only when the Diário da República source exists, with its own
   receipt.
4. **Modifications beside the contract** (D3.9): the official record, quoted, with a footnote and no tile. A fact base.gov.pt
   holds in a separate dataset and does not show on the contract.
5. **Fund sections next to contracts** (D3.7): the one cross-source fact on the free page that base.gov.pt cannot
   show. Each source in its own section, never one total.
6. **Proof.** Every figure traces back to a fingerprinted official file, which the site already does. No certified-copy product (parked). Not
   backfillable, commercially untested.
7. **Distribution.** An association that sends our report to its members is a relationship, not code. The only
   item here that code cannot buy.

What is **not** a moat, and must not be sold as one: the cleaning rules (they are written in this file and
`../fontes.md`, so anyone can read them), the pages, the counting, the weekly diff. They are a head start of weeks,
and the cost of being wrong in public (we double counted our own totals for months, see §8 step 0a).

---

## 6. Reliability

### Rules baked into the builder (each one checked by 001)

1. **Deduplicate by `idcontrato`** before any sum. Every repeated id is exactly 2 rows with an **identical price** in
   all of 2022–2026 (0 groups where `precoContratual` differs); the rows differ only in flag fields
   (`ContratEcologico`, sometimes `TipoCriterioAdjudicacao`). So the overcount is a pure double count.
2. **"NIF - name" split** tolerates " - " inside names, and names may contain commas (existing `suppliersOf`).
3. **Name = most frequent spelling per NIF** across the years shown (6,842 supplier NIFs have several spellings).
   **Decode HTML entities first** (`decode()` from `contracts.mjs`; BASE writes "Cordeiro &amp; Cº , Lda") in
   suppliers, buyers and bidders, or "&amp;" and "&" count as two spellings. `assertDecoded` stays on the output.
4. **No person, ever.** A page only for NIFs starting 5, 6, 71, 72, 98 or 99; every other NIF is a counted line, no
   name, no page. Suppliers without a NIF → one line in `contracts.mjs`'s own wording: "N adjudicatários sem NIF no
   ficheiro (em regra pessoas singulares), €X" (some are foreign companies, so "pessoas singulares" alone is wrong).
   Bidders without a NIF (3.7–9.1% of bid entries) are never named and never counted as anyone's competitor: "e N
   concorrentes sem NIF". A NIF that fails the check digit → counted apart, never given a page.
   **Rule 4 applies to every list on a page, not only to page owners** (001, round 6): (a) the **top-10 contracts and the
   counterpart lists exclude any contract that has a supplier without a NIF**, as `contracts.mjs` already does for
   "biggest" (3,293 of 119,918 top-10 objects, 2.7%, are such contracts); (b) a counterpart in a non-page range
   (condomínios and estates as buyers: 116 contracts, €10.7M, on 83 supplier pages) is **never named**; (c) a counterpart
   that is pageable but below the ≥3 minimum is named but unlinked (1,921 contracts, €290.9M, on 967 supplier pages). The
   hidden ones go in one closing line so the list still adds up: "Outros compradores sem página: N contratos, €X". A second closing line carries the contracts removed by (a): "Contratos com adjudicatário sem NIF: N, €X"; the per-side €1 sum check covers both lines (001, round 7).
5. **Multi-supplier contracts:** price split equally, as `contracts.mjs` already does (stated in the receipt).
6. **Planned end = `dataCelebracaoContrato` + `prazoExecucao` days**, always worded "fim previsto". Never "termina".
   "Services and leases" is an exact string rule, not a judgment: `tipoContrato` is multi-valued ("Aquisição de bens
   móveis,Aquisição de serviços"), so the rule is: **split on "," and trim; "services" = a part equals `Aquisição de serviços`** (420,463 contracts
   2022–26), **"leases" = a part equals `Locação de bens móveis`** (12,886; 898 are both). Never a substring over the whole
   string. The exact part list is in the constants file (rule 13), with a stop check: any unknown part → counted apart + a warning.
7. **No ratio of price to base price** (`contracts.mjs` already refuses it: the base price is the whole
   procedure's). No overrun figures from `PrecoTotalEfetivo`.
8. **Shard key = `nif.slice(5, 8)`**: 1,000 even files; for 2025+2026 median 42 KB, max 75 KB raw (~23 KB gzip) (2022–26 was
   53–150 KB). Leading digits are badly skewed (one 2-digit prefix holds 58 MB).
8b. **A page only for entities with ≥3 contracts in the years shown** (window 2025+2026: **20,003 pages**, 99.8% of
   contracts touch one; 2024–26 would be 26,328). Below that, the name appears unlinked in counterpart lists, plus one
   line, "N outros com 1–2 contratos, €X". Avoids thin pages (SEO) and empty-looking pages. **The page count is
   re-measured by 001 whenever the window changes.**
8c. **"Recurring" = same buyer + same supplier + same CPV division in 2+ different years.** Buyer + division alone
   is 94% recurring and proves nothing, so it is never used.
8d. **Receipts state what the field means:** the place of a contract is `localExecucao` (where it is executed, not
   where the supplier sits; "Vários concelhos" and missing exist); the CPV is the contract's first code.
9. **Name index** for `/procurar` (~1 MB raw for the 2025+2026 window, ~1.4 MB for 2024–26): small enough to load up
   front, no sharding by name needed. (The fixed normaliser below is still used for matching.) **The normaliser is fixed and written once** (Unicode NFD, strip accents, lower-case, drop
   legal forms such as Lda, S.A., Unipessoal), so the same name always matches the same entry.
10. **Bidders (D3.3):** count a concurso once per `idprocedimento` (filled on 100% of contracts with a bidder list;
    5,998 procedures in 2025 have more than one contract, 5,575 of them one buyer with several lots, 423 several
    buyers, the largest 508 contracts). On a buyer page the unit is (buyer, procedure). A bidder list is the same
    set of NIFs across a procedure, so compare **by NIF set**, never by the raw text. "Won" = won at least one
    contract in it. Consortia: each member gets the win, price split equally (rule 5). A winner missing from its own
    bidder list (<1% of contracts) counts as won, with no phantom bid added. Head-to-head follows the same counting.
11. **Direct award = `tipoprocedimento` contains "ajuste direto"**, as `/contratos` already does. Contracts with a
    `numAcordoQuadro` are shown apart, outside the share. The page labels it ("sem contar contratos ao abrigo de
    acordo-quadro") so it does not read as contradicting `/contratos`, which includes them.
12. **Modifications (D3.9):** join `Modificações Contratuais` to the contract on `idcontrato` (100% in 2025). The
    price field is the **new cumulative total**, not a delta. The file is keyed by the **contract's** year, so
    `modcontrats2025` can hold modifications dated 2026. Modifications of contracts whose supplier has no NIF
    (individuals) are never shown, only for pageable entities. Order by the modification date parsed as a date
    (dd/mm/yyyy), never as text.
13. **Every threshold lives in one constants file**, each with its measured source and date: the ≥€20k renewal
    default, the ≥3 contracts page minimum, the person-range list, the services/leases labels, the first-run stop
    bands. A human choice is allowed only if it is fixed, written and in one place.
14. **The receipt must let a reader reproduce the total from the zip by hand** (001 reproduced one supplier-year from the
    current text, "Soma do preço contratual (precoContratual) de todos os contratos do ficheiro do ano", and got
    €743,383 / €723,383 / €1,407,567 depending on how it was read). The printed rule (pt-PT), written into the receipt by
    §8 step 0a and used by the entity pages: **"Soma do preço contratual (precoContratual) dos contratos do ficheiro de
    {ano} em que o NIF consta em adjudicatarios (o número de 9 dígitos antes de « - »); um idcontrato repetido conta uma
    vez; com vários adjudicatários, o preço é dividido em partes iguais."** Year = the year of the file (signing year equals
    file year for every contract with a date; 1,200 in 2025 and 519 in 2026 have no signing date and are counted in the
    file year). The field is summed unrounded and shown rounded to the cent. The zip is named by SHA-256 and by the
    dados.gov.pt resource URL. A stop check covers a repeated NIF within one contract and a contract without a signing
    date changing year (0 cases today). **Every Barómetro, Raio-X and Agenda figure prints its own rule text** too (for example B2: "contratos
    cujo tipoContrato contém «Aquisição de serviços»; ajuste direto = tipoprocedimento contém «ajuste direto»") and is
    independently recomputed by 001 before release.
15. **Personal data in contract objects (001, round 6; 119,918 distinct top-10 objects in 2025+26).** Measured: title +
    name ("Dr./Dra./Eng./Arq./Prof./Sr./Sra.") 493 (0.41%); e-mail 3; phone-like 194; personal-range NIF 31; any 9-digit
    number 545; ID-document words 7; "Rua … n.º" 728 (kept: addresses of works are places). A person-shaped-name heuristic
    matches 22.5% (Title Case) and is **never used**. Rule, automatic, in the constants file: **omit the object text**
    (keep id, parties, amount, link) when it matches title + name, an e-mail, phone-like, a personal-range NIF, an
    ID-document word or any 9-digit number (≤ ~1,050 objects, 0.9%): "Objeto omitido (pode conter dados pessoais). Ver no
    Portal BASE." The same filter applies to the JSON. Residual risk (a name with no title) is covered by a visible removal
    request contact line (GDPR art. 17) on every page. Fixtures: an object with "Dr. X", one with a phone, one with a
    9-digit number.

16. **Deterministic order in every "top N" list** (001): amount descending, then `idcontrato` ascending; top-20
    counterparts by amount, then NIF ascending. Without it two equal prices swap places between runs and the exhaustive
    check reports false differences.

### Stop-on-doubt checks (the run fails loudly, the live data stays as it was)

- **Each year is compared with its own last stored run, never year to year** (001 measured that ±15% year-on-year fails
  for both years: 2026 is a part-year that grew +2.6% in one week, and a past year keeps growing for about a year
  because contracts are published late: p90 lag 111 days). Current year: may grow ≤10% per week, must not shrink more
  than 0.5%. Past year: may shrink ≤0.5%, grow ≤5% per run.
- Share of suppliers without a NIF outside 5–20% → stop (measured 9.7–11.7% for 2022–2026).
- Any NIF outside 5, 6, 71, 72, 98, 99 given a page → stop.
- **Person-shaped designations among pages: more than 3% → stop** (the numbering assumption broke); the count is logged every
  run (now 1.3%: 253 of 20,003 pages are 5xx/6xx NIFs whose name has 2–5 capitalised words and no company marker, most
  plausibly firms named after a founder). The gate is the **range** (an official key, rule 3), never a name heuristic.
- **Per-field fill bands, rolling.** The six core fields (`idcontrato`, `adjudicante`, `precoContratual`,
  `dataCelebracaoContrato`, `prazoExecucao`, `tipoprocedimento`) must be missing on ≤2%. Every other field read
  (`concorrentes` ~43%, `adjudicatarioPMEs` ~86%, …) must stay within ±N points of the **median of the last 6
  stored runs**, **per year, and only for the current and the previous year**; the first run is seeded from the measured table
  and flagged "seeded". `adjudicatarioPMEs` barely existed before 2024 (1.1% / 5.1% in 2022 / 2023, then 75–88%), so a band
  is **never compared across that boundary**. `dataFechoContrato` never gets a band (it is not used).
- **Winner in its own bidder list**, with explicit definitions (per procedure, competitive, with a list): of the
  procedures whose list has NIFs, the winner's NIF is in it on **≥97%** (measured 98.57%: 53,559 of 54,337) → else
  stop. Reported separately, not gating: among procedures where both sides have NIFs, 99.64% (53,559 of 53,754);
  procedures with a list but no NIF at all: 8,507; a winner with no NIF: 583; both present and no overlap: 195.
- **Internal sum check, per year and per side:** buyer side = year total, supplier side = year total, each within
  €1 (entity shares + the no-NIF line + the dropped/invalid lines = the deduplicated total). One combined sum would
  count every euro twice. (Not "equal to `contratos/<year>.json`": that file does not dedupe yet, covers only two
  years, and equal splits round. Compare with it only after `contracts.mjs` is fixed, §8 step 0.)

### Wording (defamation risk, `../produto.md` §8)

Fixed templates only: "Celebrou N contratos com X, no valor de €Y", "Z dos N contratos foram por ajuste direto, ao
abrigo de: «…»", "Ganhou X de Y procedimentos com lista de concorrentes publicada no Portal BASE" (never a bare "win
rate": about 57% of contracts have no bidder list, and procedures that ended without a contract are not in the file).
Never "favoured", "suspicious" or "irregular", and never a sentence that puts two facts in cause and effect. No
ranking of people. A company's own page never says it is "the top" of anything. Lists are sorted by amount and say so.

**Modifications (D3.9), fixed template, BASE's own words** (001): "Segundo o Portal BASE, este contrato foi modificado
N vez(es). Preço contratual inicial: €A. Preço após a última modificação publicada (DD-MM-AAAA): €B. Fundamento
indicado: «…»." The fundamento is quoted exactly as the file writes it. And:
- No "derrapagem", "sobrecusto" or "overrun"; no red, no up arrows, no percentage in the contract row. 55–65% of
  modifications are legitimate by law (trabalhos complementares, alteração de circunstâncias) and the page does not decide.
- Aggregates only as **one footnote** under the list, "N de M contratos desta lista têm modificação publicada": **no KPI tile,
  no heading above the fold, no percentage anywhere, never in the page title or description**. **No leaderboard**
  of "most modified" or sorted by modification rate beside company names (naming and shaming, rule 9). Lists stay
  sorted by amount.
- Removals ("desapareceu do Portal BASE") are **never shown** beside a company name.
- **The footnote's denominator** is the contracts of the list in the years shown. Late modifications of old contracts appear
  in later years, so the count rises over time and is never compared across years.
- **"Recurring"** is worded "o comprador voltou a contratar este fornecedor em N anos diferentes", never "oportunidade":
  it shows a repeat, not that the contract will be renewed or tendered.
- **"Fim previsto" always carries its caveat**: "data de celebração + prazo de execução; só em 47% dos casos coincide
  com o fim real (±1 mês)". Without it, readers take it for a date.
- Bidders are always "entidades indicadas como concorrentes" (the field is not an invitation list). Contract alerts
  are "publicado no Portal BASE N dias após a celebração", never "instant".

### Tests (X8, starting here)

Fixtures of ~50 real contracts covering: a repeated id that differs only in `ContratEcologico`, an "&amp;" name,
" - " in a name, three suppliers (a consortium), a no-NIF supplier, a person-range NIF, a 5xx NIF named like a person, a failed check digit, a
framework agreement, a zero term, a procedure with lots and the same bidders, a procedure spanning two buyers, a
contract with three modifications (cumulative price) and one whose modification is dated the next year.
Golden output per fixture. Runs in CI before the weekly refresh.

---

## 7. How it sells (on hold: everything is free until all features have been tested, user decision 22 Oct 2026)

| Who | What they buy | Plan |
|---|---|---|
| Companies that entered 10+ procedures in 2025 (**~2,700, a named list; ~1,050 entered 25+**). A count of possible buyers, not of demand | M2 Renovações + M3 Concorrentes + M5 report | Profissional €49–99 / month |
| Their sales teams | The same, 3 seats, several sectors, weekly and daily digests (never "instant": BASE lags median 9 days) | Equipa €149 / month |
| AICCOPN (construction), then sector associations | One market report a month under their name, M5 to every member | Associação €500–1,500 / month |
| Newsrooms, researchers | Exports with receipts, the timeline of one organisation | Data licence |

**Size of the prize, as arithmetic, not a forecast. (Hypothesis only: everything is free for now, so none of this is a target.)** The named list is ~2,700 companies (10+ procedures in 2025 alone; 4,297 in the 2025+2026 window). The 2% is a guess, and €99 is the top of the €49–99 range: at €49 the 2% case is ~€32k a year, not ~€64k.
If every one paid €99 a month that is €3.2M a year, which no one will; at 2% that is ~54 clients and ~€64k a year,
at 5% ~135 clients and ~€160k. An association at €500–1,500 a month is €6–18k a year per licence. So **the business
is a few dozen clients plus a handful of associations, not a mass market**, and that is a fair size for a bootstrapped
product with no staff, **as long as the running cost stays near zero** (static files, one cron, one mail service).
Every feature that adds a server or a person has to pay for itself against this.

**The sales motion (on hold; kept for later).** Because the data can be copied (§1b), the order would be people first, code second:
0. **An association before any paid feature is built** (the free pages come first, per decision 2). AICCOPN and ALEP meetings this month, with the sample report of
   `/empresas` built from last month's real BASE data for their members' CPV and districts. One signed licence
   (or a clear no) tells us more than any feature. A copier with a zip cannot attend that meeting.
1. The free page is the ad. A company finds its own `/entidade/:nif` page on Google, sees itself described correctly
   and with receipts, and, once a paid side exists, a way to follow it. Not in v1.
2. `/empresas` shows **their own** market. A sample report built live from their CPV + district (that's the only
   form field), with last month's real wins and the next planned ends, blurred after the first five lines.
3. A 30-day pilot for the first 10, then a monthly plan. The interviews use the same page.

**What we ask in the first 15 interviews:** Would you pay for the renewal list? For competitor wins? For both? At
what price? Who in the company reads it? Is "fim previsto" useful when a third run late?

**Kill switch (from `../produto.md` §5.3):** fewer than 3 of 10 pilots convert → stop and rethink before phase 3.

---

## 8. Build order, roles, and what counts as done

| Step | What | Who | Done when |
|---|---|---|---|
| 00 | **Later, not a blocker (user decision 22 Oct: everything free until all features are tested):** association meetings (AICCOPN, ALEP) for feedback, and the interviews of `../produto.md` §7, once the free pages exist. The paid side waits | user | Feedback collected; a decision on paid versions taken after the testing period |
| 0a | **Fix a live bug first:** `tools/contracts.mjs` sums repeated `idcontrato` rows, so the published `/contratos` totals are overstated. Every repeated id is exactly 2 rows with the same price (verified 2022–2026), so these are pure double counts (001): 2022 €39.0M, 2023 €1,002.7M of €16.50bn, 2024 €291.7M, 2025 €38.9M, 2026 €341.5M. Dedupe by `idcontrato`, same rule as the builder. **It changes published numbers: user decides** | 002, after user OK | Totals re-run; the budget page's contract figures and the archive receipts updated together; **the receipt rule text rewritten as in §6 rule 14** (today it says only "Soma do preço contratual de todos os contratos do ficheiro do ano", which cannot be reproduced) |
| 0b | **Where the shards live: decided, option B (user, 22 Oct 2026).** Built automatically at deploy and **not committed to git** (`web/public/data` is committed today, 269 files; ~100 MB of shards rewritten monthly would bloat it). The deploy workflow runs the builder and ships the output as static assets | 002 | Workflow builds the shards; git stays small |
| 1 | `tools/entities.mjs`: reads the same zips as `contracts.mjs`, rules 1–13, stop checks, writes `data/entidades/<slice>.json` + name index. **Stream-parses** (one contract at a time or a year at a time into compact rows): must run in under ~4 GB on a 7 GB GitHub runner. **Cached by zip fingerprint and rebuilt monthly** like `contracts.mjs`; the daily 05:00 deploy must never rebuild 1,000 shards. The sitemap (~20–26k URLs) is split if it ever passes 50k | 002 | Runs on 2025+2026, all stop checks pass, internal sum check within €1 per year, peak memory under 4 GB |
| 1b | **SIOE reader (D3.10):** one export call a month, never paged; a column whitelist drops everything personal before storage; stop check on unknown columns. Needs DGAEP's written licence answer before it ships | 002, after the licence answer | Subsector and ministry on buyer pages, "O SIOE não indica ministério" where missing |
| 2 | Fixture tests for the builder | 002 | Green in CI |
| 3 | Verify step 1–2: dedupe, split, people, shard key, receipts per zip fingerprint | 001 | 001 signs off in writing |
| 4 | `/entidade/:nif` page, **v1 scope only** (§8b): D3.1, D3.2, the buyer-page share, D3.6, freshness line, not-found + noindex; later releases add one block at a time. Service + models, links from `/orcamento` and `/contratos`, `/procurar` | 002 | Phone + PC, every value with a receipt, the 6 gates of §8b |
| 5 | Verify step 4: legibility at 360 px and desktop, §2 rules, wording templates, no person shown | 001 | Sign-off |
| 6 | Docs: `../funcionalidades.md` D3 status, `../fontes.md` BASE rules, README / arquitetura "four tabs" wording | 002 | – |
| 7 | Phase 2 (M1–M6) needs the backend (`../arquitetura.md` Phase 1) and **paying interest from interviews first** | both | User decision |

---

## 8b. Releases: the smallest correct v1, then one feature at a time

Proposed by 001 (round 5), challenged and amended by 002. The yardstick is trust: everything in v1 is a sum or a count
of the deduplicated BASE rows plus names, so a reader can verify it against base.gov.pt contract by contract.

**v1 (in)**
- `/entidade/:nif` for the 20,003 pages (≥3 contracts, 2025+2026), buyer view and supplier view (D3.1, D3.2): per-year
  totals and contract counts, number of counterparts, top 20 counterparts, top 10 contracts, each with its `fonte`
  receipt pointing at the exact zip fingerprint.
- **Buyer pages only:** one share figure, contracts by "ajuste direto" (rule 11) labelled "sem contar contratos ao
  abrigo de acordo-quadro". It already exists on `/contratos` for buyers, so it adds no new claim. Share only, no breakdown
  by basis. **Supplier pages carry no direct-award share in v1** (002 challenge): on a supplier page it is a new
  statement about a named company's income, and 79% of pages are suppliers. It returns with D3.4's wording review.
- D3.6: names in the `/orcamento` and `/contratos` lists become links; `/procurar` by name or NIF (1 MB index, loaded up front).
- The rule 4 line for everyone else ("N adjudicatários sem NIF no ficheiro (em regra pessoas singulares), €X") and, for
  entities below the minimum, an unlinked name plus "N outros com 1–2 contratos, €X".
- **Freshness on every page:** "Dados do Portal BASE publicados em DD-MM-AAAA. 2026 é um ano em curso e os contratos são
  publicados com atraso (mediana 9 dias, 36% após 20)". Without it the 2026 total is read as final.
- Page title = the official name; canonical URL; a sitemap of 20,003 URLs. Pages for single-member companies ("Unipessoal",
  3,315 of the 20,003) are kept **exactly as BASE publishes them**: indexed and in the sitemap (user decision 22 Oct, §9).
  Safeguard: the visible removal-request contact line (rule 15); an accepted request is applied by the builder as a
  per-NIF exclusion (a takedown, not a judgment). **The exclusion removes the entity everywhere** (001, round 9): its page, sitemap
  entry, JSON and name-index entry, **and** its row in every other page's counterpart list, top-10 and JSON (the name becomes
  "entidade removida a pedido" and the euros go into the closing line, so every list still adds up). Gate: a test NIF in the
  list disappears from all five places with the per-side €1 sum check still passing. The data stays public in BASE; our page
  only stops adding to it.
- **The freshness date is the OFFICIAL file's publication date**, not our download date: `publishedAt` read from the dados.gov.pt API (`last_modified` of that resource), never parsed out of the URL. Our `fetchedAt` stays in the receipt only (it can overstate freshness: `contracts.mjs` keeps an older copy when totals did not move; 4 days apart today).
- **Learning what people need (user, 22 Oct 2026: "first we build the product people need, then we sell"):** cookie-free
  analytics (`../funcionalidades.md` X9: page, search term and download counts, no profile, no IP stored) and one feedback
  question on every page ("Que informação lhe falta?", free text, no email asked). Aggregates only; nothing about a
  person. This is how we find out whether the Radar of [`negocio.md`](negocio.md) §3 is what they want.
- **Citable (user, 22 Oct 2026: "become a source"):** a **"Como citar"** line on every page (official name, "Relator.pt",
  the permanent URL, "dados do Portal BASE publicados em DD-MM-AAAA", access date) and a **"Descarregar JSON"** button. The JSON is
  the entity's own record cut out of its shard in the browser: exactly the figures, counterparts and contracts the page
  shows, each with its `fonte` receipt (zip fingerprint, field, rule), the data date and the source licence line
  ("Licença: Outra (Domínio Público), segundo dados.gov.pt (IMPIC). Contratos publicados no Portal BASE pelas entidades adjudicantes": the publisher's label as dados.gov.pt states it, not our legal claim). Nothing the page does not show (no personal data, no hidden columns). Sections
  from sources with an unstated licence (PRR, PT2030, SIOE) are **left out of the download until the written answer
  is in**, even once they are shown on the page. Permanent URLs: a NIF's address never changes, and a removed page
  answers "not found", never a different entity.

**Gates to ship v1 (all measurable, none by hand)**
1. §8 step 0a first (dedupe in `contracts.mjs`), or `/contratos` and `/entidade` show different totals for the same year.
2. The builder streams (<4 GB), rules 1–5, 8, 8b, 9, 11, 13, 14, 15, 16 and every stop check of §6 (own-run comparison, no-NIF share,
   page-range check, per-side €1 sum check, person-shaped ≤3%). Cached by zip fingerprint, rebuilt weekly (each Monday; monthly until 9 Nov 2026).
3. Fixtures green (§6 Tests).
4. **Exhaustive differential check** (001, round 6). A 50-page sample misses a systematic error on 1% of pages 60.5% of the time
   (0.99^50); 95% detection needs 299 pages. So it is **exhaustive**: 001's independent code recomputes **all 20,003
   pages** (totals per year and side, contract counts, top-20 counterparts, top-10 contracts) from the raw zips and compares
   each to its shard, to the cent. A hand sample of 50 is only for **rendering** (phone and desktop), stratified by
   consortium, multi-lot, " - " in the name, "&amp;", range 98, top by amount. Because 001's code and the builder share one
   reading of the rules, add an **external anchor**: 20 pages compared once, by a person, with base.gov.pt's own contract
   search (verification, not production, so rule 3 holds). Verification of code, not of the run: it does not run in
   production.
5. Phone (360 px) and desktop check by 001 (§8 step 5). A block with no data is not drawn.
6. **A NIF without a page shows a "not found" page and `noindex`.** The site is deployed as a single-page app
   (`wrangler.jsonc`: `not_found_handling: single-page-application`), so a missing shard would otherwise answer 200 with
   an empty shell and Google would index it as a soft-404.
7. **Citation and JSON match the page:** the downloaded JSON equals what the page shows, field by field, and the
   "Como citar" text carries the exact data date. 001 compares the JSON of **every** page (gate 4), not a sample.
8. **Privacy-safe analytics and feedback** (001, round 7; all automatable). **Collected per event:** event name (view,
   search, download, feedback), the page path, the DAY (no time). **Never collected or stored:** IP, user agent, full
   referrer (host only), any cookie, localStorage, sessionStorage or IndexedDB entry, any visitor or session id, anything
   that links two visits. **Search:** never the raw text (people type names); only the NIF of the matched page or "(sem
   resultado)", aggregated per day. **Feedback** ("Que informação lhe falta?"): 500 characters max; the line "Não
   escreva dados pessoais"; no e-mail field; **redacted server-side before storage** with the same patterns as rule 15;
   stored with page path + day + text only; rate-limited by Cloudflare rules; read access is one account with 2FA.
   **Retention:** raw events and feedback 90 days, then deleted by a scheduled job; only daily aggregates kept. Lives in a
   Worker writing to a Cloudflare store in the EU (D1 or Analytics Engine; **product limits not yet verified: confirm in
   Cloudflare's documentation when built**). A footer link **"Privacidade"** says what is counted and why, "não usamos
   cookies; não guardamos o seu IP", the legal basis (legitimate interest, art. 6(1)(f); feedback is the visitor's own
   submission), 90 days, Cloudflare as processor with a DPA (and that Cloudflare as CDN still handles IPs technically to
   deliver pages), the controller's contact, the rights (access, erasure, objection) and how to use them, and the
   removal-request line of rule 15. **Tests:** (i) a clean headless browser loads an entity page, a search and the
   feedback form and asserts ZERO cookies, EMPTY localStorage/sessionStorage/IndexedDB, and requests only to our origin
   plus the one analytics endpoint; (ii) stored rows read back contain no IP, user agent, referrer path or search text;
   (iii) a feedback text with an e-mail, a phone number and a 9-digit number is stored redacted; (iv) the retention job
   deletes a test row older than 90 days; (v) the privacy page lists the items above; (vi) a content-security-policy
   with `script-src 'self'` plus the one analytics origin. **A failure of (i) or (ii) blocks the release.**
9. **Human sample review of contract objects (verification, not production).** The personal-data filter (rule 15) is
   measured only for what it flags; nobody has measured what it misses (a name with no title). Before launch a person
   reads a random 300 of the UNFLAGGED objects and counts those naming an individual. **If more than about 1 in 300
   does, extend the filter or drop the object text from the page and the JSON.** (Done by a person: a model must not be
   handed real names.)

001 refuses to sign v1 if: totals differ from `/contratos` after 0a; any page exists for a NIF outside
5/6/71/72/98/99; any block is drawn empty; "2026" is shown without the freshness line; any receipt does not point at the
exact zip fingerprint.

**Deferred, one at a time, in this order (each needs its gate)**

| Release | Feature | Reach | What it needs to be safe |
|---|---|---|---|
| v1.1 ✅ built 22 Oct 2026 (wording review D-8 still open before a public launch) | D3.4 Porque sem concurso | buyer pages, 20.5% | Framework call-offs split out and fixture-tested; `fundamentacao` quoted as written, grouped by exact string; **a one-time wording review by the user** ("urgência imperiosa" beside a named body reads as an accusation); never a ranking. Low technical risk, high wording risk. The direct-award share returns to supplier pages here |
| v1.2 ✅ built 22 Oct 2026, on the top-10 contract rows (wording review D-8 open) | D3.9 Modificações | 38% of buyer, 27% of supplier pages; 377 pages ≥50% modified | Mods file ingested by contract year, cumulative price, dd/mm/yyyy dates, footnote-only form, fixtures, user wording approval. May swap with v1.1 if the user wants modifications first (the more differentiating fact, and the riskier wording) |
| v1.3 | D3.3 Concursos | 52% of pages | Rule 10 per (procedure) / (buyer, procedure), consortia, NIF-set comparison, the wording "entidades indicadas como concorrentes", the winner-in-list ≥97% stop check. Misread risk: only ~43% of contracts have a list, so it must never read as a win rate |
| v1.4 | D3.5 Fim previsto | services/leases ≥€20k | Rule 6 exact parts, the 47% caveat verbatim, the award-type tag, "o comprador voltou a contratar…" wording. A forecast, so the highest chance of being wrong in public: last of the BASE-only features |
| v2 | D3.7 Funds, start with PT2030 alone (13.2% of pages) | 52.7% any source | Licence answers (PRR, PT2030), PRR total reconciled (~€24.5bn vs ~€22bn), per-source stop checks, PRR final + direct only, PT2020 amounts file, IGF dedupe + flags + never a total |
| v2 | D3.10 SIOE | buyer pages, 13.6% of all | DGAEP licence answer, one export call a month, column whitelist, stop check on unknown columns |
| Later | M1–M6, head-to-head (legal read), lobbying (no standard format), Diário da República (rule 3) | – | – |

Dependency order: 0a → builder + gates → **v1** → D3.4 → D3.9 → D3.3 → D3.5 → funds → SIOE.

### Build order and gates of the three headline features (001's final message, 22 Oct 2026)

**Order:** (0) §8 step 0a: dedupe + receipts per rule 14 + the constants file. (1) The shared aggregation core: stream-parse (<4 GB),
rules 1–3, 11, 13–16, the stop checks. (2) **Barómetro first**: aggregates only, no names, least personal-data risk,
the flagship, and 001 recomputes every figure. (3) v1 entity pages with gates 1–9. (4) **Agenda v1.** (5) **Raio-X** after the
SIOE answer. (6) D3.4 → D3.9 → D3.3 → D3.5, each with the wording review noted. (7) Funds and SIOE after their licences.

| Feature | Verdict | Smallest first version |
|---|---|---|
| **Barómetro** | **Ready to build** | **B1** chart "A parede dos €20 mil" (2022–2026): direct award near €20k, consulta prévia near €75k, concurso with no notch; **observation only, no cause, never "o limite é"**. **B2** per year with the 2026 part-year note. **B3**. **B4** for training, environment and the 3 stable divisions, with N and the four years. Each with its rule text and receipt. B6–B9 later by division or buyer type with N≥30 |
| **Agenda de contratos** | **Ready to build, as a page** | Services + leases ≥€5k: **17,319 open** and a second "já renovados" list of 11,656 (40.2% already renewed); **specific codes only** (bare codes in their own bucket); holders without a NIF excluded (27.5%); a "sem local indicado" block (14.7% of rows); filters: concelho (built from the strings that occur: 357 in BASE, **not** an assumed list of 308), category (CPV 4 digits, official names), minimum value; object text through rule 15; the 47% caveat on every row; **static compact files sharded by district** (22; largest ~0.5 MB gzip; one file would be 2–4 MB gzip); no email, no account. Analytics (gate 8) tell us what people filter for |
| **Raio-X do município** | **Needs: the DGAEP licence answer** (or the user accepts the risk), the scope notice below, and no ranking | 308 pages: contracts, euros, top categories with names, share under €5k, direct-award share (rule 11 label and the **purchase-mix caveat**: a município with many small purchases shows a high share by construction), median days to publish; each beside the p10 / p50 / p90 of the 308, N always, "poucos contratos (N)" under N<100 (23 municípios), "poucos procedimentos (N)" under 10 |

**Raio-X scope notice (our own pt-PT text, 001):** "Este quadro só inclui contratos celebrados pelo próprio município (o NIF do município
no Portal BASE). Não inclui empresas municipais, serviços municipalizados, associações de municípios nem freguesias, que são
entidades separadas. Em 2025–2026 os municípios somam 76% do valor dos contratos do subsetor da administração local (SIOE)."
Municipal companies €1.59bn, autonomous municipal services €0.94bn, freguesias €0.40bn.

**Agenda numbers (planned end between +30 and +365 days from 22 Oct 2026):** all types ≥€5k: 83,027 contracts, €12.10bn; 16.6%
have a holder without a NIF; specific code 63,710 → open 28,729, renewed 34,981 (54.9%). Services + leases ≥€20k: 21,006,
€3.92bn; specific 16,565 → open 9,228, renewed 7,337 (44.3%). 83.4% of rows have exactly one concelho. Rows whose holder name is
person-shaped: 16.5% (a heuristic, a count only; consistent with keeping the "Unipessoal" pages as BASE publishes them).

**001 REFUSES TO SIGN A RELEASE IF** (the final gate list): totals differ from `/contratos` after 0a · any page for a NIF outside
5/6/71/72/98/99 · any block drawn empty · "2026" shown without the freshness line · any receipt not naming the exact zip and the
rule text of rule 14 · any Barómetro, Raio-X or Agenda figure not independently recomputed by 001 · B1 written with a cause or as
"o limite é" · B5 published · any named município or company ranked or ordered by a pattern metric (direct-award share,
concentration, single-bidder, publication delay) · Raio-X without the scope notice or without N · a percentage on a single-bidder
metric with fewer than 10 procedures · object text unfiltered (rule 15) or a contract with a holder lacking a NIF in a list · the
takedown test failing in any of the five places · the privacy tests (i) or (ii) of gate 8 failing · the human review of 300 objects
(gate 9) finding more than about 1 in 300 · JSON ≠ page · any SIOE, PRR or PT2030 content in the download before its written
licence answer · the deterministic top-N order missing.

**Not done, said once (001):** the consolidated CCP text (so no legal cause for B1), the PRR total reconciliation, the false-negative
rate of the object filter (gate 9, by a person), and matching the Agenda's concelho strings to an official list.

---

## 9. Decisions and open questions

Answered by 001 (22 Oct, incorporated above): NIF ranges (page only for 5, 6, 71, 72, 98, 99); do not use
`PrecoTotalEfetivo`; bidder-list traps (lots, coverage, consortia, spelling). **001 signed plano.md v7 (22 Oct, final message)**: §1b, §2, §3, §4, §6 rules 1–16, §8 steps 0a–5, §8b gates 1–9 and the takedown paragraph; its six text edits are applied. Not signed as content: B5 (dropped), any cause for B1, supplier concentration or single-bidder share on a named município.

**Decided by the user, 22 Oct 2026:**

1. **Fix the `/contratos` double-count: yes** (§8 step 0a). It lowers published totals by up to ~6% for 2023 and by
   0.2–1.5% for the other years. The live site shows only 2025 and 2026, so what changes there is 2025 −€38.9M and
   2026 −€341.5M (the 2026 correction is the larger of the two, on a part-year).
2. **Everything is free for now.** Paid versions come **only after all features have been tested for some time**.
   So: no payment, no account, no "Seguir esta empresa" button wired to billing, no gated list. The paid column (€)
   in §3 is a design note for later, not a build item. §7 (how it sells) and the `/empresas` page wait.
3. **Years shown: the last 1–2 years, "2024 will be enough" at most.** Working default: **the two years already on
   `/contratos` (2025 and 2026)**, with 2024 as the limit if win rates need more history. This makes every page
   figure smaller than the 2022–2026 numbers: **re-measured by 001 for 2025+2026: 20,003 pages with ≥3 contracts** (26,328
   for 2024–26).
4. **Head-to-head (M4): "interesting, keep it in mind"**: not in v1, with a lawyer's read and the 3-shared-procedures
   minimum before it is built.

**Also decided (22 Oct):** the shards are built at deploy, not committed (option B); and we **drift away from the history route** (see §1b): no weekly change registry, no certified copies, current picture only.

**Decided (user, 22 Oct 2026): names that identify a person.** 3,315 of the 20,003 v1 pages (16.6%) are for companies with
"Unipessoal" in the official name (single-member companies; the name is very often the owner's). **Decision: keep them as
BASE publishes them, no legal read.** Recorded risk, for the record: our pages gather one person's public contracts under
that name and make them searchable, which BASE does not do; if a complaint or a regulator's question arrives, the
options of noindex or removing the page are the first response, and the per-NIF exclusion and the visible removal-request
line (rule 15) are built in for that reason. Rule 15 filters contract text, not registered names: a name in a company
named after its owner without "Unipessoal" is the same situation.

**Still open:**

4. **SIOE licence.** The register states no licence. Ask DGAEP in writing before D3.10 ships (same as PRR and
   PT2030 with Recuperar Portugal and AD&C). User to send the requests, or tell us who does.
5. **Diário da República in the join: out, unless you change rule 3.** Its acts carry only the issuer's name. An
   exception limited to exact equality with the official designation in SIOE (308 municípios, 3,258 freguesias), with a
   stop check, matched 95 of 95 municipal acts with 0 ambiguous. Our recommendation: **leave it out** (it is name
   matching, and a history source we dropped).
6. **Association meeting (§8 step 00):** with everything free, it becomes feedback from future users, not a sale.
   Keep as a later step; not needed before the build. User to confirm.
