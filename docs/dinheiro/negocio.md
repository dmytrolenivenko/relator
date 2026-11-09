# Dinheiro: whose problem, and what might be sold

What the money side could one day be paid for, and how we find out. Written by the PO (agent 002) with numbers measured by
001, 22 Oct 2026. **Nothing here is built or sold: everything is free until it has been tested** (user, 22 Oct 2026: "first
we build the product people need, then we start selling it; first all free"). Every "would pay" below is a **hypothesis**;
the only way to turn one into a fact is to ask people what they did last time.

Merged on 2026-11-09 from `problemas-a-resolver.md` and `produto-radar.md`; the full originals (the Radar's email, prices
and test plan as first written) are in git history: `git show 7370136:docs/produto-radar.md`.

---

## 1. The order

1. **Build the free product and learn.** Dinheiro v1 ([`plano.md`](plano.md) §8b) with two ways to learn built in:
   cookie-free analytics and one feedback question on every page ("Que informação lhe falta?"). Nothing is gated.
2. **Read the signals**: who comes (companies finding their own page, newsrooms, associations), what they search for and ask for.
3. **Build what the signals ask for, still free**, as a pilot with real users.
4. **Only then sell**, and only what people said they would pay for.

**When free ends (proposal, numbers to calibrate with the user).** A review is fixed in advance, **3 months after v1
launches**: decide in writing to charge for X, keep free and change course, or stop. Any one of these starts charging:
the same request in 20+ feedback messages, 5 companies agree to a pilot, one association asks for it for its members.
Charge early and small (the first 5 pilot companies pay a token price, e.g. €19 a month): a company that pays anything
tells us more than a thousand visitors. Say it up front: "gratuito durante a fase de testes; algumas funcionalidades
passarão a ser pagas".

## 2. Whose problem

The v1 pages answer "what has this company signed with the State? what does this body buy, and from whom?". That is a
**lookup**; base.gov.pt already answers it one contract at a time. A neater page earns links, trust and Google traffic: it
is the **shop window**. **Nobody pays for a lookup.**

| # | The person | The problem, in their words | Would they pay? | What we could offer |
|---|---|---|---|---|
| P1 | Owner or salesperson of a small company selling services to the State | "I don't know where my next public contract will come from, and I find out about tenders too late." | **Plausible**, unvalidated | Contracts in their field and area that end soon, who has them, how they were awarded (§3) |
| P2 | The same person, bidding | "I don't know who I'm up against or what price wins." | Plausible, but the data has no losing prices | Who usually bids, winning prices of similar contracts. Partial |
| P3 | Manager of a sector association (AICCOPN, ALEP…) | "I need to show members what is happening in our market." | **Plausible**: a budget and a reason | A market report under the association's name; also the channel to P1 |
| P4 | Journalist or researcher | "Who gets public money in my region, and is anything odd?" | Unlikely; they cite and link | Free pages and downloads: reach and trust |
| P5 | Citizen | "What does my municipality spend, and with whom?" | No | Free pages |
| P6 | Public buyer | "What do others pay? Is my procedure choice normal?" | Unclear, long sales cycle | Not now: contracts are too different to compare fairly |
| P7 | Bank or large company checking a supplier | "How dependent is this supplier on the State?" | Real, but defamation risk; rule 8 forbids judging a company | Out |
| P8 | A small supplier that wants to be found, and a public buyer choosing one for a direct award | "Ninguém sabe que existimos" / "quem são os fornecedores locais desta categoria?" | **Unknown; the most interesting** | Supplier discovery (§4) |

**Ranking.** P1 and P3 are the only ones with both a pain and a budget. P4 and P5 bring reach, trust and perhaps grants,
not revenue. P2, P6 and P7 are out until a real conversation says otherwise.

## 3. The Radar (P1): what the data said

The first idea was a **weekly email** telling a small company which public contracts in its line of work end soon, who
has them and how they were awarded. It rests on one measured fact: among services contracts of €20k or more ending in
the next 12 months, **~51% were awarded by invitation or directly** (concurso 31%, consulta prévia 32%, ajuste direto 19%,
other 18%), so tender alerts never show them; a company has to know the buyer and the end date.

**Verdict (001, 22 Oct 2026, BASE 2022–26 deduplicated): the weekly email is killed as specified.** Measured:

| Finding | Number |
|---|---|
| Same buyer signs a new contract with the same 8-digit CPV within 12 months after the end | 70.8% (the 2-digit figure, 93.6%, is meaningless) |
| The successor was already signed before the planned end | 48.5%: half the "leads" are already renewed |
| The same supplier signs again | ~35% of all leads |
| Best "still open" group | consulta prévia: 63% re-contract, only 40% already renewed |
| Open leads a month for a median services company (≥€5k, 4-digit CPV) | **3.6**; 44.7% of companies get fewer than 3. A weekly email would carry about one lead |
| Planned end (signature + term) within a month of the real end | 47% |
| Publication lag on Portal BASE | median 9 days, 36% after 20 |
| Base-rate "what usually happens next" | weak as a prediction (3–7% better than the category average); honest only as a plain rate with its N |

**What survives:** the free entity pages; the **Agenda as a page you visit** (it needs no weekly volume; now
Oportunidades); the base-rate line as context with its N, never a "probabilidade"; a competitor feed for competitors the
user names; possibly **"Seguir um comprador"** (pick 3–10 buyers, be told when each signs in your codes), still to test.

**Rules learned from three real samples** (a tiny cleaning firm, a health & safety firm, an IT firm): the subscriber picks
the codes and a value range (history is only a suggestion); the subscriber names the competitors; never match on a bare
division code (xx000000); the window starts ~30 days ahead; open leads first, already-renewed ones in a second list; the
value is in consulta prévia, ajuste direto and the long tail; no gloss we cannot source; it tells whom, not how (BASE has
no contact, SIOE's contacts are staff personal data). Check every sample for a person's name before showing it.

**Price, if it is ever sold (a hypothesis):** about €49 a month for one company, €99 for a team, €500–1,500 for an
association report to every member. The test is not the price: it is whether 1 in 4 pilot users says they would pay.

## 4. Supplier discovery (P8)

User, 22 Oct 2026: "like Omnibees, we can connect someone". Companies claim their page and add what they sell, where, and
a contact; public buyers search for suppliers by category and area. Each profile shows two separate layers: **"Oficial
(BASE)"** (contracts from the receipts) and **"Declarado pela empresa"** (always labelled, never presented as verified).
Hard to copy because claimed profiles and searching buyers are not downloadable; the supply side already exists (20,003
unclaimed pages).

**Rules:** every match listed alphabetically or at random, never ranked or scored; we do not recommend or award; a legal
read of how a public buyer may choose a supplier (Código dos Contratos Públicos) before any buyer meets any supplier;
contacts with consent, business contacts only; ownership verification is unsolved, so the first version says "não verificado".

**Cheapest test (in Dinheiro v1, no backend):** an "É a sua empresa?" button on every entity page that only counts clicks
(event `claim`) and says "Estamos a testar. Ainda não é possível editar o perfil. Diga-nos o que gostaria de mostrar."
A few hundred clicks in the first month = real demand; almost none = learned before building accounts.

## 5. How to find out (no code, 2 to 3 weeks)

Talk to **10 people**: 5 owners or salespeople of small service companies (P1), 3 association managers (P3), 2
journalists (P4). A person does this, not a script. **Ask about the past, never the future** ("would you use…?" always
gets a polite yes):

1. "Tell me about the last time you looked for a new public contract. What did you do, step by step?"
2. "How long did it take? What tools or subscriptions did you use? What did it cost?"
3. "What did you miss, or find too late? What did that cost you?"
4. "Who else is involved? Who decides to pay for a tool?"
5. "What would you do on Monday morning if you had the list of contracts ending in your area?"
6. Show a **real sample** (one page from BASE: the contracts in their category and district ending in the next 6 months,
   and what their competitors signed) and ask "which row would you call? what is wrong or missing?". "Interesting" and
   nothing more is a **no**.

**Strong signals:** they already pay or spend hours on this; they describe losing money or a contract; they ask "can I
get this next week?". **Weak:** "nice", "interesting", "send me the link".

## 6. What we do not sell, and the risks

Not sold: raw data or an API; history; plain tender alerts (a commodity); head-to-head between two named companies (legal
read first); reports that judge a company (defamation risk, rule 8 of [`../produto.md`](../produto.md) §2); price
benchmarking for buyers.

Risks: **copyable** (a developer rebuilds an expiry calendar in weeks; what we have is clean Portuguese data, the wording,
the pilot users, the associations); **planned end dates are wrong half the time** (said on every line); **direct-award
leads need a relationship** (we state facts, never suggest anything improper); **willingness to pay is unmeasured**.

## 7. Decisions this unlocks

- **P1 is real** → build the smallest version as a free pilot (20 companies, 6 weeks), then charge.
- **P3 is real** → build the association report first; it reaches P1 through the association.
- **Neither** → the product is the free reference (reach, citations, grants), and we say so honestly.
- **Until then** build only what the free pages' own usage asks for.
