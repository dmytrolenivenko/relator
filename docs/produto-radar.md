# Radar de Contratos: the product we would sell

Product brief by the PO (agent 002), 22 Oct 2026. **Status: proposal, for the user's decision. Nothing built.**
The free Dinheiro pages ([`plano-dinheiro.md`](plano-dinheiro.md)) are the shop window; this is what sits behind them.
Everything stays free until it has been tested (user decision 22 Oct); this brief says what we are testing.

---

## 0. The order (user, 22 Oct 2026: "first we build the product people need, then we start selling it; first all free")

1. **Build the free product and learn what people need.** Dinheiro v1 ([`plano-dinheiro.md`](plano-dinheiro.md) §8b),
   with two ways to learn built in: cookie-free analytics (which entity pages, which searches, which downloads) and one
   feedback question on every page ("Que informação lhe falta?"). Nothing here is sold, and nothing is gated.
2. **Read the signals.** Who comes (companies finding their own page, newsrooms, associations), what they search for,
   what they ask for. The Radar below is a **hypothesis about what they will ask for**, not a decision.
3. **Only then build what the signals ask for, still free**, as a pilot with real users.
4. **Only after that, sell**, and only what people said they would pay for.

**When does free end? (proposal, numbers are guesses to calibrate, to confirm with the user).** Free-first fails when no
one decides when to stop: a nice free site, no customers. So a review is fixed in advance:
- **Review date: 3 months after v1 launches.** On that date we decide, in writing, one of: charge for X, keep free and
  change course, or stop.
- **Triggers to start charging, any one is enough:** the same request in 20 or more feedback messages; 5 companies
  agree to try a pilot; one association asks for it for its members.
- **Charge early and small:** the first 5 pilot companies pay a token price (for example €19 a month). A company that
  pays anything tells us more than a thousand visitors. Free analytics say what people do, never what they would pay for.
- **Talk to the first 10 real users.** Analytics cannot ask "why". That conversation is done by a person.
- **Say it up front:** "gratuito durante a fase de testes; algumas funcionalidades passarão a ser pagas", so free is
  never a promise.

So this brief is a candidate, kept ready, with its tests (§7). If the signals say something else (for example
newsrooms and associations want something different), the brief changes, not the people.

---

## 1. One sentence

**A weekly email that tells a small company which public contracts in its line of work end soon, who has them today,
and how the buyer awarded them, so it can approach the buyer before the next one is signed.**

## 2. The insight it rests on (measured)

About half of the large public contracts ending soon were never advertised. Among services contracts of €20k or
more ending in the next 12 months (001, BASE 2022–26): **concurso 31%, consulta prévia 32%, ajuste direto 19%, other 18%**,
so **~51% by invitation or direct award** (for all sizes together it is 65%, but the email's own default is ≥€20k).
Tender-alert services only show tenders. A company that waits for an alert never sees that half:
**it has to know the buyer and when the contract ends.** We found no Portuguese service that
sends that, but our search could not see inside the paid platforms (to check: §7 test 3).

## 2b. What makes it different and original (user, 22 Oct 2026: "different from competitors, better and original")

Said honestly first: **an expiry calendar is not original** (Stotles-style tools show it, and a developer rebuilds it in
weeks). Our search could not see inside the Portuguese paid platforms (Vortal, acinGov and others): we found their
tender pages and some customer complaints, **no feature list and no price**, so "nobody sells it here" is unverified.
So the difference has to be in what the email says, not that it exists:

| Others (alerts, calendars) | Radar de Contratos |
|---|---|
| A date and a title: "this contract ends in March" | **What usually happens next, with the evidence**: "Neste tipo de contrato, este comprador voltou a contratar em 12 meses em 7 de 10 casos; o mesmo fornecedor ficou em 4; costuma convidar por consulta prévia." Base rates from the buyer's own history **with the number of cases shown**, never a bare prediction |
| Tenders only (what is advertised) | **The two thirds that are never advertised** (direct award, consulta prévia), tagged with how to approach each |
| A black box: you trust the list | **Every line has a receipt** (the zip fingerprint, the field, the rule): you can check it against base.gov.pt contract by contract |
| Confident dates | **Honest about doubt**: the forecast is within a month only 47% of the time, and the email says so on every line. No other tool will print its own error rate |
| Built for bid desks of large companies | **Built for a 10-person company**: Portuguese, plain, one page, €49 |
| Alerts you must configure | **Delivered through the association** you already belong to (AICCOPN, ALEP): one licence, every member |

**Original = the "what usually happens next" line, but see §7b: measured, it is a weaker claim than written here (category-level, with its N, never "probabilidade").** It needs the backtest of §7 test 1: the share of contracts that are
re-awarded, to the same supplier or a new one, by buyer type, category and how the first contract was awarded, with the
number of cases. **A base rate is shown only when it rests on enough cases (threshold fixed in the constants file, e.g.
≥10); otherwise the line says "poucos casos para estimar".** Nothing is typed by hand, and nothing is a claim about one
company: it is a count over many contracts.

Uses more than 2 years of BASE **inside the calculation only** (base rates need history); the pages and the email
still show the current picture. To confirm with the user, since 22 Oct decided "last 1–2 years" for what is shown.

## 3. Who buys

| | Who | Why them | Size (measured, 2025+2026) |
|---|---|---|---|
| **First** | **SMEs that sell services to the State**: cleaning, security, maintenance, IT, training, consulting, catering, transport. The owner or one salesperson | They have a recurring need to find the next contract; no sales team to monitor 300 buyers | 16,831 supplier pages (≥3 contracts in two years); 38,988 service/lease contracts (€4.21bn) end in the next 12 months |
| **Channel** | **Associations** (AICCOPN, ALEP, sector federations) | One licence reaches all members; they do the selling | ~30 members per licence worth of value (`produto.md` §5.3) |
| Free | Newsrooms, researchers, schools | They cite us; they do not pay | – |

Not the first buyer: large companies (they have bid desks and pay for global tools), public buyers, law firms.

## 4. What is in the email (all generated, nothing by hand)

The subscriber chooses once: **CPV divisions** (what they sell), **districts or municípios** (where), and up to 5
**competitors** (by NIF). Every Monday:

1. **A terminar.** Contracts in their category and area with a planned end in the next 3 / 6 / 12 months, default
   ≥ €20k, sorted by date: the buyer, today's supplier, value, term, **how it was awarded** (concurso, consulta prévia,
   ajuste direto), and "o comprador voltou a contratar este fornecedor em N anos diferentes". Two tags that say what
   to do: **"possível novo concurso"** (watch the tender) and **"contratação por convite ou direta"** (the buyer must know
   you). Always with the caveat "fim previsto = data de celebração + prazo de execução; coincide com o fim real (±1 mês)
   em 47% dos casos".
2. **Concorrentes.** What the followed competitors signed since last week, "publicado no Portal BASE N dias após a
   celebração" (median 9 days, so not instant).
3. **Concursos abertos.** Open tenders in their category and area with the deadline (BASE announcements).

Each line has its `fonte` receipt. Fixed templates only; never a judgment, never a ranking of people
([`produto.md`](produto.md) §2 rules 8–10).

## 5. Price (step 4 of §0, far from now: a hypothesis, not a promise)

| Plan | Price | For |
|---|---|---|
| Radar | €49 / month | 1 category, 3 districts, 3 competitors |
| Equipa | €99 / month | 3 users, 5 categories, 5 competitors, PDF for the board |
| Associação | €500–1,500 / month | A report under the association's name, to every member |

The test is not the price: it is whether 1 in 4 pilot users says they would pay €49.

## 6. What we do not sell

- **Raw data or an API** (public, free elsewhere, copied in days).
- **History** (oparlamento.pt holds a lot of it; the weekly change content was thin).
- **Plain tender alerts** (a commodity).
- **Head-to-head between two named companies** (legal read first; kept in mind).
- **Reports that judge a company** (due diligence, "red flags"): defamation risk, against rule 8.
- **Price benchmarking for buyers**: contracts are too different; later, if ever.

## 7. What must be true (each one is a test, in this order)

| # | Test | Who | Kill if |
|---|---|---|---|
| 1 | **The leads are real.** Backtest: for services contracts ≥€20k whose planned end has passed (2024–2025), did the same buyer sign a new contract in the same category within 12 months? With the same supplier or a new one? By how the first one was awarded? | 001 | Fewer than ~40% re-contract, or the successor appears long before the end date (no time to act) |
| 2 | **The email has content every week** for a typical small supplier (its own categories and districts): leads per week, per company | 001 | Median company gets fewer than ~3 relevant leads a month |
| 3 | **Nobody already sells it.** Portuguese vendors and prices (Vortal, acinGov, others), and whether the Código dos Contratos Públicos reform changes the data (it was announced for 2026 and may drop the mandatory base price) | 002 + user | A cheap incumbent already sends contract-end intelligence |
| 4 | **People want it.** A free pilot: 20 companies chosen by the user get the real Radar for 6 weeks. Measure opens, clicks, replies, and "would you pay €49?" | user (outreach), 001 (build) | Fewer than 5 of 20 say yes |
| 5 | **It runs alone.** Signup → profile → weekly generation → email, no person, running cost near zero | 001 | Needs a person each week |

Only after 1–5 does anyone build billing. Until then it is free.

## 7b. What the first two tests found (001, 22 Oct 2026, BASE 2022–26 deduped; services ≥€20k, 54,998 leads)

**Verdict: not killed, but NOT as specified.** The data supports "contracts like this one tend to be followed by
another, and half the time already have been", not a weekly list of fresh leads for a median small company.

| Finding | Number | What it means |
|---|---|---|
| Same buyer signs a new contract with the **same 8-digit code** within 12 months after the end | **70.8%** | Real, but the 2-digit division figure (93.6%) is **meaningless**: buyers buy in the same division all the time. Use only the 8-digit code |
| The successor was **already signed before the planned end** | **48.5%** (8-digit) | Half the "leads" are already renewed. The email must filter them or tag "o comprador já assinou outro contrato do mesmo tipo em DD-MM" (automatic) |
| The **same supplier** signs again | 26.9% of re-contracts; **~35% of all leads** | The incumbent keeps it about a third of the time |
| By how the first was awarded | consulta prévia: 63% re-contract, only 40% already renewed (**the best "still open" group**); concurso 73% / 55%; ajuste direto 77% / 54% | |
| **Leads per month for a median company** | strict profile (the exact 8-digit codes it already sold in + its districts): **2.8 at ≥€20k** (51% of companies get fewer than 3; **20.5% get none in 12 months**), 5.3 at ≥€5k. The 2-digit profile is a **flood**: median 45.7 | Under the kill line of 3 before removing the renewed half (→ ~1.4). Neither extreme works: **the middle granularity (CPV group or class, 3–5 digits) is untested** |
| **Base-rate "what usually happens next"** | roughly calibrated in the middle, **overconfident at the top** (says 89%, true 83%); better than the category average by only 3–7% (Brier), sharply better only for the 5–14% of leads whose buyer has ≥10 earlier cases of the same code | As a prediction it is weak. As a plain statement with its N ("in contracts with this code, buyers of this type signed a new one within 12 months in 71% of N cases; the same supplier in 35%") it is honest |
| Lead has a district | exactly one 81.5%, none 17.3%, several 1.2%; it is where the work is done, not where the buyer sits | A district filter silently hides 17.3%: list them in a separate "sem local indicado" block |

### What changes in the product

1. **No "probabilidade".** Show the **category-level rate with its N** (buyer type + code, or code alone); a
   buyer-specific number only when that buyer has ≥10 earlier cases of the same code. This is the honest version of the
   "original" line of §2b, and a smaller claim than I made there.
2. **Filter or tag the already-renewed half**, automatically.
3. **"Possível novo concurso" must say "possível"**: concurso-origin leads have a successor already signed 54.5% of the time.
4. **Reword the thesis** (done in §2): about half of the large contracts, not two thirds.
5. **Open question for the user:** a weekly list of *market-wide* leads does not look like it has enough content for the
   median small company. A different shape may: **"Seguir um comprador"**, where the company picks the 3–10 buyers it
   wants to sell to, and is told when each signs a contract in its codes, and what that buyer's contracts in those codes
   usually do (re-contract rate, incumbent kept, how awarded). That is targeted rather than market-wide. **To test.**
6. **Decided by the data (001, round 9): the weekly leads email is killed as specified.** Middle granularity (CPV 4 digits,
   window +30 → +365 days, bare division codes excluded, renewed leads in a second list, no-district leads in a block),
   **only the 8,326 companies that are ≥70% services/leases** (the other 8,231 sell goods and get ~0 service leads by
   construction), 41.6% of the 32,613 leads already renewed:
   | profile | median **open** leads per company per month | under 3 a month | zero in 11 months |
   |---|---|---|---|
   | history, ≥€5k, 4 digits | **3.6** (p25 1.1, p75 10.8, p90 27.2) | 44.7% | 2.9% |
   | pick 3 codes, ≥€5k, 4 digits | 3.1 | 48.9% | 2.9% |
   | history, ≥€5k, 5 digits | 1.9 | 60.6% | – |
   | history, ≥€20k, 4 digits | 1.8 | 61.3% | – |
   A weekly email would carry about **one lead**. The no-district block (median 5.6 a month) cannot be matched to the
   company's area. **What survives:** the free entity pages, the base-rate line as context, the **Agenda as a page you
   visit** (no volume needed), and a competitor feed for competitors the user names. A monthly digest at ≥€5k for service
   companies is marginal (3–4 lines, half of companies fewer): only if the Agenda's own usage asks for it.

### What three real samples showed (001, 22 Oct 2026: a tiny cleaning firm, a health & safety firm, an IT firm)

Leads at ≥€20k in the company's own districts, by how finely its codes are matched (2 / 3 / 4 / 5 / 8 digits): cleaning
97 / 30 / 8 / 6 / 6; health & safety 667 / 487 / 161 / 41 / 39; IT 3,698 / 1,569 / 1,179 / 936 / 746. **No single level
works for all three: a trickle for a thin history, a flood for a rich one.** Lessons, each now a rule of the product:

1. **The subscriber picks the codes** (a CPV picker with the official names) **and a minimum and maximum value.** A history
   is only a suggestion: three cleaning contracts pulled in an €800k port-oil-waste contract (wrong scale).
2. **The subscriber names the competitors (NIFs).** Auto-chosen ones were noise (a maintenance firm, a company with zero
   contracts in 8 weeks). Show a count and the top 5 per competitor.
3. **Never match on a bare division code** (xx000000): 12.6% of services contracts ≥€20k carry one, and it pulls in
   security guards, vending machines and a game-development contract for an IT firm. They go into a "sem código específico" bucket.
4. **The window starts ~30 days ahead.** Contracts ending in a few days are not leads.
5. **Open leads first** (no later contract of the same buyer and code), the ones tagged "o comprador já assinou outro
   contrato do mesmo código em DD-MM" as a second list (68% of the IT rows, 38% of health & safety, 2 of 6 cleaning).
6. **Where the value is:** consulta prévia and ajuste direto rows and the **long tail** (for example two parishes with
   cleaning contracts ending 31-12-2026 by consulta prévia, held by named local firms). Concurso rows are covered by any
   tender-alert service; the biggest buyers are ones every specialist already watches.
7. **No gloss we cannot source.** Hospital rows show the BASE regime label "Contratação excluída II" raw; we print the
   label with a link, and add an explanation only from the official text (rule 6 of `produto.md`: official text word for
   word). Not "regime de exceção" in our words.
8. **It tells whom, not how**: BASE gives no contact; SIOE's contact fields are staff personal data and are not used.
9. A base-rate line with its N reads honestly but is **context, not a lead**: a salesperson asks "will it be renewed?",
   and the answer is "about half the time".

**Verdict (001):** for a small **local services** firm (cleaning, gardening, maintenance, health & safety, security) with
local buyers, the list is the right size and has real long-tail leads. For IT or many codes it is a flood and needs the
≥€75k filter and the user's chosen codes. **Interviews show the cleaning-type and the health&safety-type samples and ask
"which row would you call?"** Check every sample for a person's name before showing it.

## 8. How it is built (small, near-zero cost)

- Reuses the Dinheiro builder: deduplicated BASE rows, rules 1–13, the stop checks, the receipts.
- New: a **profile** (email, CPV divisions, districts, competitor NIFs) stored on the server (a profession is not a
  political opinion, `funcionalidades.md` P1); a **weekly generator**; **one mail service**; an unsubscribe link in
  every email. Business email addresses are still personal data: consent at signup, data in the EU, a processor
  agreement with the mail provider ([`arquitetura.md`](arquitetura.md) §8).
- A cron on the existing platform (a Cloudflare Worker cron trigger), not a server.
- The free entity page shows one entity's planned ends (D3.5); the Radar is the same data across a whole market,
  delivered to the right person.

## 9. Risks, said plainly

- **Copyable.** A developer or an AI rebuilds this in weeks; Stotles-style tools already show contract expiries in
  general. What we have is Portuguese data cleaned correctly, the wording, the pilot users, the associations.
- **The forecast is wrong half the time** (47% within a month). The caveat is on every line; the backtest decides if
  it is still useful.
- **Direct-award leads need a relationship.** The report states facts and never suggests anything improper.
- **Publication lag** (median 9 days, 36% after 20): nothing here is "instant".
- **Willingness to pay is unmeasured.** Test 4 is the only thing that answers it.
