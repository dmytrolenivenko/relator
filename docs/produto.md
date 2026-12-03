# Relator.pt: what it is

What Relator is, how it differs, how it earns and what comes next. **The reference from 22 Oct 2026**: a decision not
written here, or in the three documents below, is not decided.

| Question | Document |
|---|---|
| What is it? | **this file** |
| What does it do? | [`funcionalidades.md`](funcionalidades.md): every feature by tab, status and decisions |
| Where does the data come from? | [`fontes.md`](fontes.md): every official source, how stable, how it is read |
| How is it built? | [`arquitetura.md`](arquitetura.md): pipeline, site, design rules, the backend |
| How is every value proved? | [`verificabilidade.md`](verificabilidade.md) |

Competitors last checked: **28 Oct 2026** (re-check monthly and update this date). The full comparison with oparlamento.pt (`concorrente-oparlamento.md`) was removed on 2026-11-09; see git history.

---

## 1. In one page

**Relator is the map of who decides, who pays and who influences in Portugal**, with a receipt for every number and
nothing done by hand.

| Layer | Question | Data |
|---|---|---|
| Who decides | Which law, who proposed it, how each party voted | Parliament (live) |
| Who pays | How much public money, to whom, with or without a tender | Budget, contracts (live); EU funds, subsidies (next) |
| Who influences | Who met whom, who was consulted, who represents whom | Lobbying law, from 2027 |

**The moat is one identity per organisation.** The same company appears as a NIF in contracts, EU funds and subsidies,
and from 2027 as a number in the lobbying register. Joining them on official keys, with a receipt for each link, is
work nobody has done in Portugal.

**The site has three data tabs and one game:** Parlamento · Dinheiro · Influência, plus the **Vota tu** button; the game keeps a voting record in the reader's browser and gives them a seat (the 231st). Businesses enter
through a separate door, **Para empresas** (section 4).

**How it earns:** free pages bring search traffic and trust (one page per organisation above all); companies pay for
**competitor and renewal intelligence**, not plain tender alerts; associations pay to send a pack to all their
members; newsrooms pay for data; grants and schools fund Vota tu and the explainer.

---

## 2. Rules for every feature

1. **Every screen answers a question.** If it answers none, it goes.
2. **Verifiable.** Every number, name, link, quote and logo has a receipt from the official source.
3. **Nothing by hand.** Sources are found by the machine from an official index; read by a fixed rule that stops when
   the source changes shape; organisations are joined **only on an official key** (NIF, RTRI number, SIOE code), never
   by matching names; client documents are generated, never written. People only sell, answer clients and fix code.
4. **Different from oparlamento.pt.** Never build what it already covers well (section 3.3).
5. **No new Parliament statistics** (decided 21 Oct 2026). What is live stays. **Exception (22 Oct 2026, user): budget amendments by party** (from the State Budget amendments file: approved or rejected), counts only, no party ranking: built first, placed afterwards. **Built 22 Oct 2026 as a section of `/orcamento`, without euros**: the file has no amount field.
6. **Official text word for word.** Our own text in pt-PT; long official text folded, never cut.
7. **AI is labelled**, official text beside it, never legal advice, and it **never scores or ranks parties**.
8. **No claims of ours.** Counts with a published rule only; facts side by side use fixed sentence templates, never a
   suggestion that one caused another.
9. **Neutral.** No party removed, hidden or favoured; no podium for people; sponsors and licences never shape content.
10. **Personal data by rule.** Individuals' rows are dropped before storage. Following a party or a deputy is a
    political opinion (GDPR art. 9): those follows stay in the browser.

---

## 3. Competitors

### 3.1 Who is there (checked 21 Oct 2026)

| Who | What it is | For us |
|---|---|---|
| **oparlamento.pt** | Independent, anonymous, since ~Sep 2026. 16,214 votes (XII–XVII), who votes with whom, 7,441 deputies, debates with video, petitions, agenda, free CSV and API | **Main competitor.** Owns Parliament data: we leave that ground |
| quemvotou.pt | One person, donations. AI summaries, attendance, one quiz, weekly newsletter | Civic only |
| LegisMotion | Parliament + Diário da República + contracts search; alerts at €2.99–5.99 | Sets the price ceiling for plain alerts |
| votacoes.pt | Party positions in Parliament's votes | Same ground as oparlamento.pt |
| portugal.vota.com, votometro-presidenciais.pt | Opinion quizzes | Not on real votes: Vota tu stays different |
| Consultancies (Political Intelligence, LLYC, Lift…) | Monitoring by hand inside consulting fees | Buyers or partners |
| E-procurement platforms (Vortal, acinGov…) and tender-alert services | Suppliers already get new-tender alerts there, often free with the platform | **Plain tender alerts are not a product for us.** Exact list, prices and what they show about winners: **to check by 15 Nov 2026**, before pack 1 is designed |

A competitor named like "teuvoto" / "oteuvoto" was searched on 22 Oct 2026: the domains do not resolve and no search
finds it. Add it with its address when known.

### 3.2 What only Relator has

Public money per organisation (contracts + EU funds + subsidies) · the State Budget · lobbying meetings and register
(2027) · **what a competitor won, from whom, at what price** · **contracts coming up for renewal** · alerts on
companies, municípios and consultation deadlines · generated dossiers and reports · profession packs · a receipt
with SHA-256 on every value, and certified copies · three games on real votes and the "Como funciona o Parlamento"
explainer.

Against oparlamento.pt in one line: **they have the Parliament data; we have the money, the joins, the experience
(Vota tu, the explainer) and the work done for the client.**

### 3.3 What we do not build (their ground)

Older legislatures · a paid vote database or vote CSV/API · more "who votes with whom" · deputy careers and statistics
· agenda pages · debates and video · petitions · attendance. Agenda data may be read only to trigger alerts.

**The history route in general (decided 22 Oct 2026).** oparlamento.pt holds a very large history, and we do not
compete on it: no time series of any source, no change registry, no certified-copy product. Dinheiro shows the
**current picture, the last one or two years** (2025 and 2026 on `/contratos`). Everything is free until all features
have been tested for some time; the paid side waits for that.

### 3.4 The lesson

Anything built only from public files can be rebuilt in weeks, and was (oparlamento.pt did it with Parliament's).
**Updated 22 Oct 2026, after measuring Dinheiro:** joins on official keys and "proof" are *not* hard to copy either.
A developer, or an AI, rebuilds them in days to a few weeks. Nothing technical on public data is a moat, and we do
not pretend it is, to ourselves or to anyone else. What a copier cannot simply download:

1. **Being the trusted reference**: neutral, every number with a receipt, and a record of being right (we found and
   are fixing our own double count before anyone else did).
2. **Search presence started early**: indexed, trusted pages take months to earn.
3. **Citations and embeds** by newsrooms, associations and schools.
4. **Breadth on one identity**: Parliament, public money and, later, lobbying, side by side.
5. **Speed**: build cheaply and often, with running costs near zero, so a copy cannot hurt us.

So we ship early, keep the cost near zero, and judge every feature by whether people trust and cite it, not by
whether it is hard to copy. Whether a paid business is wanted is decided after the free product has been tested.

---

## 4. The site: two tabs, one game, one separate door

Decided 22 Oct 2026. The menu names **places**, not audiences: everyone is a voter, so a tab called "Eleitores" told
nobody what was inside.

```
Início · Parlamento · Dinheiro · Influência · Sobre                      [Vota tu]   🔍
│
├── Início          this week: one block from Parlamento, one from Dinheiro, one from Vota tu
├── Parlamento      what Parliament does                 free · trust
│     partidos · deputados · votações · iniciativas · later: follow a law (E2), the weekly email (E4)
├── Dinheiro        where public money goes              free pages · the moat
│     organizações (one page per NIF, D3) · contratos · orçamento · later: EU funds, subsidies
├── Influência      who is heard and consulted           free (added 22 Oct 2026)
│     audiências · audições · pareceres · consultas · registo UE · from 2027: RTRI, lobbying meetings (D10–D13)
├── Sobre           how it works, sources, history
└── [Vota tu]       the button: O teu percurso, O que defendem (to consult), the six games in one grid (Rápido e simples, Linhas vermelhas, Às cegas, Faz maioria, Dizem e fazem?, A dois; renamed 3-12-2026 from Questionário, Maioria and Palavras e votos, which were Funil and Às claras until 28-11-2026 for the last two; Quem escreveu isto? was retired 3-12-2026), the explainers   free · grants, schools, donations
      Funil · Maioria · Às cegas · "Como funciona o Parlamento" · later: school pack (E5)

Footer only:  Para empresas  →  /empresas: a landing page, a real sample report, "join the pilot"
```

| Was | Now | Why |
|---|---|---|
| Partidos, Deputados, Parlamento as three menu items | One **Parlamento** tab with four sub-tabs | One place for what oparlamento.pt also covers; we keep it, we do not grow it |
| Orçamento | **Dinheiro**, led by the **organisation page** | Totals exist on base.gov.pt and transparencia.gov.pt; the page per NIF exists nowhere |
| Eleitores (tab) | **Vota tu** hub, behind the existing button | The games and the explainer already had their door; follow and email read Parliament data, so they go there |
| Profissionais (tab) | **Para empresas**, footer link and `/empresas` | An empty tab promises a product we don't have, and "we sell to businesses" next to party pages is the risk in section 8 |

- **No address changes**: every live address keeps working; new pages live under `/dinheiro/…` and `/empresas/…`.
- **Free pages are never gated.** Paid means alerts, detail, export and reports, never hiding a public fact.
- **Para empresas enters the menu only when pack 1 has paying clients.** Until then it is a landing page for the
  interviews, nothing more.
- **`/empresas` is live, footer link only (user, 22 Oct 2026).** It lists what a company can use today, each as the
  question it answers (Agenda, company and buyer pages, Seguir, Barómetro, JSON and embeds), the planned free releases
  without dates (`dinheiro/plano.md` §8b), a search box for "your own page", and the feedback box. No packs, no prices,
  no sign-up: everything is free until tested.
- **Open question:** whether the paid side sells as "Relator" or under its own name. The `/empresas` page is where it
  is tested: same address, the name shown can change.

---

## 5. Business

### 5.1 What sells

Plain alerts are worth a few euros and anyone can build them. What sells is what is inside them:

1. **The map** (free): pages per law, organisation, ministry and município.
2. **Watching it** (paid, cheap): follows and alerts. Keeps clients, does not win them. A new-tender alert alone
   is worth nothing: the procurement platforms send it for free.
3. **Intelligence on the market** (paid, what wins the client): what a competitor won, from which buyer, at what
   price and by what procedure; which buyers in your sector go by direct award or get a single bidder; **which
   contracts like yours end in the next months** (renewal leads). All from BASE, joined on NIF and CPV.
4. **Work done for the client** (the real money): generated dossiers, briefings, reports, consultation drafts.
5. **Proof** (unique): certified copies of what was published and when, for lawyers and compliance.

### 5.2 Who pays

- **Associations first, where they exist**: one licence (AICCOPN for Construção, ALEP for AL) is ~30 clients sold in
  one meeting, and the association does the selling to its members.
- **Companies that sell to the State**: what competitors win, which contracts come up for renewal; new tenders only
  as part of that.
- **Builders, landlords, AL owners**: a PDM or AL rule changing in their município.
- **Other associations** (ALP, APEMIP, confederations, unions): a licence (€500–1,500 / month) to send a pack to all
  members.
- **Public-affairs and law firms**: fear of missing something, forwardable reports; lobbying data from 2027.
- **Newsrooms and researchers**: money and influence data with receipts.
- **Grants and schools** (CERV, Gulbenkian, Fundação Francisco Manuel dos Santos): the civic side.

### 5.3 Plans (to test in interviews)

| Plan | Price | Includes |
|---|---|---|
| Cidadão | free | Follows in the browser, the weekly email, RSS |
| Individual | €9–19 / month | One small pack (e.g. Senhorios e AL) |
| Profissional | €49–99 / month | One business pack (e.g. Fornecedores do Estado), dossier, report |
| Equipa | €149 / month | 3 users, several packs, workspace |
| Organização | €349 / month | Unlimited users, briefings, AI questions, export, Slack |
| Associação | €500–1,500 / month | A pack under the association's name for all members |

Free 30-day pilot for the first 10 clients. **Target: 5 paying clients by end of March 2027. If fewer than 3 pilots
convert, stop and reconsider before building more.** Bootstrap; investors only after ~€3K / month.

---

## 6. The lobbying law (Lei 5-A/2026), in dates

| Date | What happens |
|---|---|
| 27 Jul 2026 | In force: public entities publish the audiences they grant; legislative footprint applies |
| 29 Jul 2026 | Lei 37-A/2026 in force: the RTRI's Conselho de Gestão (3 members, at the AR) and the transitional calendar below |
| 30 Nov 2026 | Public entities must have approved their publication rules |
| 1 Jan 2027 | The transparency register (RTRI) is fully operational |
| 2 Mar 2027 | Last day for existing professional lobbyists to register |
| 30 Apr 2027 | Municípios, municipal companies and intermunicipal entities approve their rules |
| 1 Jun 2027 | Sanctions start; municípios covered |
| 30 Nov 2027 | Freguesias approve their rules |
| 1 Jan 2028 | Freguesias covered |

Meetings are published by each entity on its own site, with no central list; public entities face no sanction for not
publishing. Lobbying is a **2027** feature: nothing sold today depends on it. Details in [`fontes.md`](fontes.md).

---

## 7. What comes next

**Rewritten 22 Oct 2026 after the Dinheiro planning rounds** (details: [`dinheiro/plano.md`](dinheiro/plano.md), [`dinheiro/negocio.md`](dinheiro/negocio.md)). Principles: everything free until tested; build what
people need, then sell; current picture, not history; no claim we cannot receipt.

**Now, in this order:**

1. **Fix the contract double-count on `/contratos`** (decided): 2025 −€38.9M, 2026 −€341.5M; rewrite the receipt text so a
   reader can reproduce a total.
2. **The Barómetro**: monthly, automatic, market-wide insights (flagship: "A parede dos €20 mil"), each re-computed
   independently before it is published.
3. **Dinheiro v1**: a page per company and public body (20,003), citable (Como citar, JSON), with the privacy-safe analytics and the
   one-question feedback form that tell us what people need. It also carries the cheapest test of the bet that could turn this into a product: an "É a sua empresa?" button that only counts clicks (supplier discovery, `dinheiro/negocio.md` §4).
4. **Raio-X do município** and **Agenda de contratos** (as a page you visit), once 001's sizing is in.
5. **The new menu** (Parlamento · Dinheiro · Sobre, Vota tu hub), with Para empresas only once there is something to sell.
6. **Learn**: ten conversations (5 small service companies, 3 associations, 2 journalists), showing real samples; review 3
   months after launch (see `dinheiro/negocio.md` §1).

**Parked or cut:** history features, paid packs, the weekly leads email (killed by the data), head-to-head (kept in mind), lobbying
meetings and the Diário da República join (no official key or format), plain tender alerts.

**Business, only after the review:** an association licence (AICCOPN, ALEP) as the first channel; written requests to Recuperar Portugal,
AD&C and DGAEP about licences (needed before their data is downloadable); grant applications for Vota tu and the explainer (CERV,
Gulbenkian, FFMS), with the school pack (E5) as the deliverable.

---

## 8. Risks

- **Copied in weeks.** Defence: joins on official keys, generated work, proof, speed.
- **Sources change or vanish.** Pinned ids, fixed rules, a loud stop.
- **Defamation** in "who won what": fixed templates only, never a causal claim.
- **"Relator sells to lobbyists".** Separate front door, public client policy, no sales to parties.
- **GDPR**: no political opinion on the server; individuals' rows dropped by rule.
- **Spread too thin**: one pack at a time; the next only after the previous has paying clients.
- **Sales need presence in Portugal**: the first clients come from meetings.
