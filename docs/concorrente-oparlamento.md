# Relator vs oparlamento.pt

Checked **28 Oct 2026** on the live sites (oparlamento.pt: home, Votações, a vote page, Iniciativas, Assembleia,
a party page, a deputy page, an intervention, Afinidades, Temas, Debates, Petições, Agenda, Pesquisar, Metodologia;
relator.pt: one page fetched as a crawler sees it). It adds detail to [`produto.md` §3](produto.md#3-competitors),
whose rules still hold: **we do not build their ground** (rule 4, rule 5).

---

## 1. In one line each

- **oparlamento.pt**: an archive of Parliament. Six legislatures (XII–XVII), 16,214 votes, debates with
  transcripts and video, petitions, a live agenda, party affinities, free CSV and API. Anonymous, no money data, no
  alerts, no AI summaries, no games.
- **Relator**: the current picture of who decides, who pays and who influences. Parliament (XVII only) beside public
  money (budget, contracts, EU funds, tenders) and influence (hearings, consultations, EU register, lobbying law),
  a receipt on every value, Vota tu and the explainer.

**The overlap is Parliament's current legislature:** votes, initiatives and their route, parties, deputies, themes,
"who votes with whom", search. Everything else is one side's alone.

---

## 2. Feature table

✅ has it · 🟡 partial · ❌ no · **bold** = the clear lead

| Area | oparlamento.pt | Relator | Note |
|---|---|---|---|
| **Coverage** | **XII–XVII, 16,214 votes** | XVII only | History is their ground (decided 22 Oct) |
| Votes list and filters | ✅ text, result, theme, dates, category, phase, unanimities on/off | ✅ theme, session, month, result, type, author, deputy | Same depth |
| Vote page | ✅ party table, official PDF, linked debate, "similar records" | ✅ party positions, dissenting deputies, official record, receipt | |
| Per-deputy dissent | 🟡 "divergência confirmada" section, mostly empty | ✅ dissenting deputies on votes; votes against the group on deputy page | Same source; we show it more |
| Hypothetical "E se outros se abstivessem?" | ✅ on each vote | ❌ | See §5, idea 6 |
| Initiatives and route | ✅ last phase as filter, "Ver percurso" | **✅ Percurso: stage N of 7 on every row, full route, days since last step** | Our route is clearer |
| Who was heard on a law | ❌ | **✅ hearings, opinions, consultation, outcome (I3, I7)** | Ours alone |
| Parties | ✅ seats, leaders, affinities, co-authorship, votes, CSV | ✅ proposals, approval rate, closest parties, deputies by district, the week | |
| Affinities | **✅ matrix of all pairs, by theme, −1…+1 score, recurring majorities, co-authorship** | 🟡 closest parties | Their ground; formula not published |
| Deputies | ✅ bio, career across legislatures, roles, 60 interventions, initiatives | ✅ full official bio, questions to the Government, votes against the group, "Os mais ativos" | Each has one the other lacks (speeches vs questions) |
| Debates, transcripts, video | **✅ 740 sessions, interventions from the Diário, video links** | ❌ | Their ground |
| Petitions | ✅ 246, signatures, status | ❌ | Their ground |
| Agenda | ✅ list/week/month, every 15 min | ❌ (read only to trigger alerts) | Their ground |
| Themes | ✅ 16 themes, 3 context guides ("Abrir guia") | ✅ theme filter | |
| Search | **✅ 8 types: votes, initiatives, interventions, petitions, deputies, sessions, documents, videos** | ✅ parties, deputies, votes, companies and bodies, people heard | Theirs is deeper on Parliament, ours spans money |
| Public money | ❌ | **✅ budget and execution, contracts, ministries, categories, companies and bodies, EU funds, open tenders, Barómetro** | Ours alone |
| Influence / lobbying | ❌ | **✅ EU register, lobbying-law calendar and watch; RTRI from 2027** | Ours alone |
| Games, explainer, glossary | ❌ | **✅ Vota tu (3 games), "Como funciona o Parlamento", official glossary on tap** | Ours alone |
| "Who represents me" | ❌ | ✅ deputies of your district on the home | |
| Follow / alerts | ❌ | 🟡 follow companies and bodies in the browser; follow a law (E2) not built | Nobody has law alerts yet |
| Plain-language summaries | ❌ ("pontos principais ainda não disponíveis") | ❌ (E3 not built) | Open for both |
| Weekly email | ❌ | ❌ (E4 not built) | Open for both |
| Proof per value | 🟡 official PDF link, "Cobertura completa / Posições reconstruídas" label | **✅ receipt: file, field, rule, SHA-256; permanent archive** | |
| Methodology | ✅ one page: sources, cadence per source, limits | 🟡 "Como funciona" in /sobre, formulas in receipts (X7) | |
| Open data | **✅ CSV per legislature, `/api/votes`** | ❌ | Votes are their ground; money data is not (P10) |
| Freshness | **✅ votes daily, agenda 15 min, debates 30 min** | ✅ daily 05:00, tenders daily | Enough for us |
| **Pages readable by search engines** | **✅ content in the HTML** | ❌ relator.pt/votacoes returns only "Relator.pt" | See §4 |
| Who runs it | Anonymous | Named project | Trust lever for us |
| Money / price | Free | Free (paid later, after testing) | |

---

## 3. Strengths and weaknesses

### oparlamento.pt

| Strengths | Weaknesses |
|---|---|
| Depth and history: six legislatures, debates, petitions, agenda, all linked to each other | **Parliament only**: no money, no influence, nothing about who pays |
| Honest coverage labels: "cobertura parcial", "reconstruído", "isto não mede proximidade ideológica" | **Reconstructed numbers look exact.** A unanimous vote shows "PSD 89 for, 0 absent" built from seat counts, not from who was in the room |
| Fast refresh (agenda every 15 min) | **Anonymous**: no name, no licence, no contact a newsroom can cite |
| Free CSV and API: the default source for researchers | Affinity score (−1…+1) shown without its formula |
| Server-rendered pages: indexed by Google and AI crawlers, shareable | Visible data slips: a deputy's term "ends 21 Oct 2026" and is "em curso" on the same page; unexplained author badges "R", "M", "V" |
| Text links between a vote and debates ("similar records") | Dense, statistics-first: 10 menu items, matrices, scores; little for a citizen who wants one answer |
| | **Nothing for the next visit**: no follow, no alerts, no email, no summaries, no games |

### Relator

| Strengths | Weaknesses |
|---|---|
| **The join**: Parliament, public money and influence side by side, on official keys | **Invisible to search engines**: every page is an empty shell until JavaScript runs (no SSR, no prerender, decided 8 Oct). This undercuts moat #2 in produto.md, "search presence started early" |
| Receipt on every value (file, field, rule, SHA-256) and a permanent archive | Only XVII: anyone asking about the last government goes to them |
| Percurso and "Quem foi ouvido": a law's whole life, including who was heard and what changed in committee | No speeches: a vote page cannot show what was said |
| Vota tu, explainer, glossary: the only civic-education layer in the market | No open data at all, not even for money, where we are alone |
| Built for the citizen: one question per screen, "who represents me", "the week" | Retention features designed but not built (E2 follow a law, E3 summaries, E4 weekly email) |
| Neutral by rule, named, no claims of our own | Analytics and feedback exist (X9) but are not yet read into decisions |
| Daily automatic refresh, near-zero running cost | Breadth: many screens to keep correct with one developer |

---

## 4. Where the data overlaps, and what to do with it

Both read the same Parliament open-data files (Iniciativas, Informação Base, Atividades). On the overlap a visitor
compares us directly, so the overlap must be **at least as correct and clearer**, never deeper:

- **Keep**: votes, vote page, initiatives with Percurso, parties, deputies, search. They are the entry to the money and
  influence layers and to Vota tu.
- **Do not add**: more affinity statistics, co-authorship, agenda pages, petitions, debates, older legislatures, vote
  CSV/API (produto.md §3.3 stands).
- **Win on clarity and proof**: one answer per screen, the route in words, a receipt they do not have. And state what
  we do *not* know: we never print a reconstructed count as if it were a roll call.

---

## 5. What we should implement

Ordered by value for the effort. None of them enters their ground.

| # | What | Why | They have it? | Size |
|---|---|---|---|---|
| 1 | ✅ **Built 28 Oct 2026** (`tools/prerender.mjs`, seo.md §6). **Prerender the public pages at build time** (the data is already a daily static build; write each page's HTML with its title, description and main text) | Search and AI crawlers see nothing today; they see all of oparlamento. The moat "trusted pages indexed early" does not start until this is done. Revisits the 8 Oct no-SSR decision: prerender at build is not a server | ✅ | M |
| 2 | **E2 Follow a law** (browser, free) and **E4 the weekly email** | The one thing neither site gives: a reason to come back. Their visitor has to remember to check | ❌ | M |
| 3 | **E3 Plain-language summary**, labelled AI, official title underneath | Their vote page literally says "main points not yet available". Feeds Vota tu and the email too | ❌ | M |
| 4 | **Theme pages that cross the three layers**: Saúde = health votes + the Saúde budget area + SNS contracts + who was heard on health laws | Their 16 theme guides are Parliament-only. This page is the join made visible, and only we can build it | 🟡 Parliament only | M |
| 5 | **Open data for money and influence** (CSV per screen with the receipt fields; API when someone asks: P10) | They became the researchers' default for votes because of a CSV link. Nobody gives the BASE + SIOE + EU funds join as a file | ❌ (votes only) | S |
| 6 | **Vota tu game "Faz uma maioria"**: build 116 seats from real party positions on a real vote | Their "E se outros se abstivessem?" is a table; ours would be the game. Stays in Vota tu, not a new statistic | 🟡 as a table | S |
| 7 | **Finish X7 Methodology**: one page, cadence per source, what we cannot say, our known errors and fixes | They have it on one page and it reads as trustworthy. Ours is spread over receipts | ✅ | S |
| 8 | ~~X9 cookie-free analytics + feedback link~~: **already built** (`worker/lib.mjs`, `analytics.service.ts`); read it before choosing between 1–7 | – | – | – |
| 9 | **On a vote page, a link to the official debate record** (the DAR page the Iniciativas file already cites) | Covers "what was said" without building debates: one official link, not their transcript work | ✅ (full) | S |
| 10 | **Name the project clearly** on Sobre (who, contact, licence of our data) | Their anonymity is the easiest gap to beat for newsrooms and schools | ❌ | S |

### What they have that we should *not* copy

Older legislatures, the affinity matrix and −1…+1 scores, co-authorship, debates and video, petitions, agenda pages,
vote CSV/API, a 15-minute refresh. Each is their ground or a new Parliament statistic (rules 4 and 5). Where a
visitor needs one of them, a link to the official source is enough.

### What we have that they cannot easily follow

The money and influence layers on official keys, the receipt, Vota tu and the explainer. Per produto.md §3.4 none of
this is technically hard to copy; what holds is being indexed, cited and trusted first, which is why #1 and #10 lead
the list.

---

## 6. Watch

Re-check monthly (with produto.md §3). Signs that they are moving onto our ground: any contract, budget or
lobbying data; alerts or email; AI summaries; a named team or a funder.
