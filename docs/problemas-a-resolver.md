# Problems to solve (before any more features)

PO note, 22 Oct 2026, after the user's challenge: "doesn't seem very attractive; will people pay? What question does
this answer, what problem does it solve? If we sell something it HAS to be a solution." The user is right: the plan so
far started from **what the data can show**, not from **someone's problem**. This file starts from the problem.

**What is true today:** no one has told us they have any of these problems, or that they would pay. Every row below is
a **hypothesis**. The only way to turn one into a fact is to ask people about what they did last time.

---

## 1. What the Dinheiro v1 pages answer

"What has this company signed with the State? What does this public body buy, and from whom?" That is a **lookup**.
base.gov.pt already answers it, one contract at a time. A neater page earns links, trust and Google traffic, so it is the
**shop window**, and it serves journalists and citizens for free. **Nobody pays for a lookup.** v1 is not what we sell.

## 2. Candidate problems (hypotheses)

| # | The person | The problem, in their words | How they solve it today (to check) | Would they pay? | What we could offer |
|---|---|---|---|---|---|
| P1 | Owner or salesperson of a small company that sells services to the State | "I don't know where my next public contract will come from, and I find out about tenders too late." | Search base.gov.pt and platform alerts by hand; relationships; word of mouth | **Plausible**: finding sales is a core business pain. Unvalidated | A weekly list of contracts in their field and area that end soon, who has them, how they were awarded (the **Radar**) |
| P2 | The same person, bidding | "I don't know who I'm up against or what price wins." | Guess; ask the buyer | Plausible, but the data has no losing prices | Who usually bids in this category and area, winning prices of similar past contracts. **Partial: limits to check** |
| P3 | Manager of a sector association (AICCOPN, ALEP…) | "I need to show members what I do for them and what is happening in our market." | Surveys, INE tables, their own sources | **Plausible**: associations have a budget and a reason | A market report under the association's name, sent to all members |
| P4 | Journalist or researcher | "Who gets public money in my region, and is anything odd?" | base.gov.pt, hours of manual work | **Unlikely to pay**; they cite and link | Free pages and downloads: our source of reach and trust |
| P5 | Citizen | "What does my municipality spend, and with whom?" | Nothing easy | **No** | Free pages |
| P6 | Public buyer | "What do others pay for this? Is my procedure choice normal?" | Own experience, peers | Unclear, long sales cycle | Not now: contracts are too different to compare fairly |
| P7 | Bank or large company checking a supplier | "How dependent is this supplier on the State, any problems?" | Credit-information providers | Real, but **defamation risk** and rule 8 forbid judging a company | Out |
| **P8** | **Two sides:** a small supplier that wants to be found, and a public buyer (câmara, junta, school, hospital) that must pick a supplier for a direct award | Supplier: "ninguém sabe que existimos". Buyer: "quem são os fornecedores locais desta categoria, e já trabalharam com o Estado?" | Suppliers: word of mouth, relationships. Buyers: ask around, the incumbent, a few quotes | **Unknown; the most interesting hypothesis**: half of public contracts are direct awards, so the match is real and the supplier side already exists as 20,003 unclaimed pages | **Supplier discovery** (see §7): claimed profiles + a track record verified from BASE, listed neutrally, never ranked |

## 3. The honest ranking

1. **P1 and P3** are the only ones where we can see both a pain and a budget. **Update (001 measured, 22 Oct): P1 answered with a weekly email fails on content** (about one open lead a week for a median services company); **a page they visit when they need it (the Agenda) does not**, and it tells us what they look for. P3 is also the channel to reach P1.
2. P4 and P5 are the free audience: they bring reach, trust and citations (and perhaps grants), not revenue.
3. P2, P6, P7 are out until a real conversation says otherwise.

## 7. Hypothesis H1: supplier discovery (a platform that connects, user 22 Oct 2026: "like Omnibees, we can connect someone")

**Idea.** Companies claim their page and add what they sell, where, and a contact; public buyers search for suppliers by category and area. Each profile shows two clearly separated layers: **"Oficial (BASE)"** (contracts of this kind with public bodies in the region, from the receipts) and **"Declarado pela empresa"** (self-declared, always labelled, never presented as verified).

**Why it could be hard to copy:** claimed profiles and buyers who come to search are not downloadable; the supply side already exists (20,003 unclaimed pages) so there is no cold start on that side.

**Rules:** list every match **in alphabetical or random order, never ranked or scored by us**; facts only; we do not recommend and do not award. A **legal read of how a public buyer may choose a supplier** (Código dos Contratos Públicos) before any buyer is connected to any supplier. Contacts are personal data (sole traders): consent at claim; business contacts only. **Verification of ownership is unsolved** (nothing automatic): first version is labelled "não verificado".

**Cheapest test (built into Dinheiro v1, no backend):** an **"É a sua empresa?" button** on every entity page that only **counts clicks** (event `claim`, no email asked) and says honestly: "Estamos a testar. Ainda não é possível editar o perfil. Diga-nos o que gostaria de mostrar.", pointing to the feedback box. **Signal:** a few hundred clicks in the first month = real demand; almost none = we learned it before building accounts. Buyer side is tested later, by asking 3 buyers.

## 4. How to find out (no code, 2 to 3 weeks)

Talk to **10 people**: 5 owners or salespeople of small service companies (P1), 3 association managers (P3), 2
journalists (P4). The user's network and the AICCOPN / ALEP meetings are the way in. A person does this, not a script.

**Ask about the past, never the future.** "Would you use…?" always gets a polite yes. Ask:
1. "Tell me about the last time you looked for a new public contract. What did you do, step by step?"
2. "How long did it take? What tools or subscriptions did you use? What did it cost?"
3. "What did you miss, or find too late? What did that cost you?"
4. "Who else is involved? Who decides to pay for a tool?"
5. "What would you do on Monday morning if you had the list of contracts ending in your area?"
6. At the end, **show a real sample** (§5) and ask: "What is wrong with this? What is missing? Would you change what you do because of it?" If they say "interesting" and nothing more, that is a **no**.

**Strong signals:** they already pay or spend hours on this; they describe losing money or a contract; they ask "can I
get this next week?" without being asked. **Weak signals:** "nice", "interesting", "send me the link".

## 5. The prop: a real sample for each interviewee

For each company interviewed, generate **one page from real BASE data**: the contracts in their category and their
district ending in the next 6 months (who has them, value, how awarded), and what their competitors signed recently.
It is produced by a script once, for the interview (a person may sell and show; the product itself stays automatic,
`produto.md` §2 rule 3). This tests P1 without building the Radar. It needs 001's pipeline for a handful of NIFs.

**Built (001, 22 Oct): three samples** (a tiny urban-cleaning firm, a health & safety firm, an IT firm). Use the first two
in interviews and ask "which row would you call?"; the IT one is a flood and shows why the interviewee must pick the codes.
Findings are in `produto-radar.md` §7b. **Before showing any sample, check it for a person's name**: some company names
carry the owner's name.

## 6. Decisions this unlocks

- If **P1 is real**: build the Radar as a free pilot, then charge (`produto-radar.md` §0).
- If **P3 is real**: build the association report first; it reaches P1 through the association.
- If **neither**: the product is the free reference (reach, citations, grants), and we say so honestly.
- **Until then, build only v1 of Dinheiro** (the shop window and the learning tools). Hold v1.1 and later: which block
  matters is decided by what the 10 people say, not by what the data allows.
