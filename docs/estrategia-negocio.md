# Business strategy and review

Written 30 Sep 2026. Covers: technical review of the repo, the monetisation strategy, competitors, the paid features, and the architecture for the paid side.

---

## Summary

- **Idea:** keep the civic site (quiz, party pages) free. Use it as the showcase for a separate paid product that monitors Parliament for organisations.
- **Model to copy:** Parallel Parliament (UK). Small team, subscription alerts from £26 to £385/month, sold to law firms, trade associations, NGOs and councils.
- **Why now:** the lobbying law (Lei 5-A/2026) is in force. Public bodies publish their meetings with lobbyists since July 2026, and professional lobbyists must register by March 2027. A new professional group and a new dataset are appearing, and nobody offers tools for them yet.
- **Competition:** LegisMotion is cheap (€3 to €6/month) and aimed at individuals. Consultancies do monitoring by hand. There is no team-oriented monitoring product in Portugal.
- **Money:** plans at €29 / €149 / €349 per month. About 13 organisations plus a few small accounts gets to €3K/month; about 21 plus small accounts gets to €5K.
- **Investors:** not now. Bootstrap to €3K/month first.
- **Next step:** fix the quiz issues, interview 15 potential buyers, run free pilots, aim for 5 paying clients before the register opens on 1 Jan 2027.

---

## 1. Technical review

### What is strong

- **No backend was the right call.** Static JSON plus build-time `tools/` fits the problem: same data for everyone, nothing written, 15 KB file. Fewer moving parts, cheaper hosting.
- **The provenance system is the standout.** `Fact<T>` + `SourceRef`, the receipt panel with SHA-256, "ver no site oficial", computed values showing their arithmetic. `parties.mjs` is careful: it finds the legislature instead of hard-coding it, cross-checks row count against logo count, normalises `PPD/PSD` ↔ `PSD` by rule.
- **`verificabilidade.md` and the AI rules** are mature product thinking. "A IA nunca pontua nem classifica partidos" is the right line.
- `scoring.ts` is pure and small, and refuses to name a winner on a tie.

### Where the code contradicts the project's own rules

1. **Question selection is not in the repo.** `ingest.mjs` only outputs raw votes. Whatever picked the 30 questions, set `heat` and wrote the plain-language `text` happened outside the repo. Breaks rule 1 ("nada é escrito à mão") and item 1.7.
2. **Plain-language rewrites are unmarked editorial text.** AI rule 3 says automated summaries must be visibly labelled with the official title beside them. Today `text` is the headline and some rewrites add framing (e.g. "Rever todos os anos o dinheiro público dado a colégios" vs the official "Revisão anual dos valores de apoio aos contratos de associação").
3. **Only 3 parties scored, and the sample is skewed.** In every question PSD, PS and CH each voted differently (one F, one A, one C). That comes from sorting by "how much it divided". Results describe maximum-disagreement votes, not typical behaviour. Needs rethinking once all parties are added.
4. **Scoring does not match the spec.** `funcionalidades.md` says Wahl-O-Mat 2/1/0 with abstention as neutral; the code does exact match only. Pick one and document it.
5. **Unknown parties do not fail loudly.** `parseDetalhe` collects them in `out.unknown` and continues (against rule 10). `KNOWN` should come from `InformacaoBase`, not a hard-coded list.
6. **Split votes not handled.** In a roll-call vote where one party's deputies are in both "A Favor" and "Contra", the party lands in both buckets.
7. **The quiz shows the outcome before the user answers** ("resultado: Aprovado"). That anchors people. Move it to the reveal.
8. Housekeeping: no commits yet; no tests (`scoring.ts` is the obvious first); the quiz component uses inline styles; `web/public/data/raw/` adds about 5.5 MB to every deploy.

### Idea-level concerns

- **The name.** "Patriota" reads politically in Portugal. The whole defence is neutrality, and the name undercuts it before anyone clicks a receipt. Consider a neutral brand with votapatriota.pt redirecting.
- **Timing.** Civic traffic spikes before elections and is near zero between them.
- **Scope.** Finish F1 properly first, then F4.1. F3 is the riskiest and least aligned with the thesis.

---

## 2. Why now: the lobbying law

- **Lei n.º 5-A/2026:** published 28 Jan 2026, in force since 27 Jul 2026. First regulation of lobbying in Portugal.
- **Since 29 Jul 2026:** public bodies must publish the meetings they hold with interest representatives (who, and the subject).
- **RTRI (transparency register):** test platform planned for Sep 2026, fully operational 1 Jan 2027. Professional lobbyists must register by 2 Mar 2027.
- **Legislative footprint:** at the end of each legislative procedure, all consultations and interactions with interest representatives must be published.
- **Associação Public Affairs Portugal:** about 30 members; law firms are all publishing guides to the law.

A professional group is being formalised over the next six months, and a new public dataset (meetings and footprints) is appearing that nobody aggregates. That is exactly what the ingest + receipt pipeline is good at.

---

## 3. Competitors

### Portugal

| Who | What | Threat |
|---|---|---|
| **LegisMotion** | Portugal-only: Parliament, Diário da República, BASE contracts. Free / €2.99 / €5.99 per month | Real but priced for individuals, legal-text focused. No party-vote analysis, no lobbying data, no teams |
| **AssembLeia** (iOS, Jun 2026) | Free citizen app: initiatives, votes, deputies | Civic side only |
| **Hemiciclo / Central de Dados** | Older civic open-data projects | Look dormant |
| **Observador Votómetro** | Newspaper's own election quiz | Newsrooms build their own, so white-label quiz deals are a hard sell |
| **Consultancies** (Political Intelligence, LLYC, Lift...) | Monitoring as a service inside consulting fees | Potential customers or partners; they monitor by hand |
| **parlamento.ai** | AI monitoring: Chile, Spain, Peru, EU, US, Brazil | Not in Portugal today, could expand |

### International models

| Model | Example | Numbers | Copy it? |
|---|---|---|---|
| Alerts SaaS, small team | **Parallel Parliament** (UK) | £26 / £190 / £385 per month | **Yes, main model** |
| Enterprise GR platform | Quorum, FiscalNote | Custom, $10k+/year, ~3-month setup | No, too heavy |
| Freemium tracker | FastDemocracy (US) | Free tracking, paid real-time alerts and teams | Free-tier idea |
| Paid policy news | **Contexte** (FR) | €12.9M revenue 2025, 16,000 paying readers in ~1,700 orgs, 92% renewal, no ads | Later, needs journalists |
| Paid policy news | Politico Pro, Tagesspiegel Background | Priced per users and topics; Politico Pro US $10k to $300k/year | Same |
| Portuguese-language monitoring | **Sigalei** (BR) | Profitable from year one; R$1.3M from angels (2020); dozens of clients | Proof it works in Portuguese |
| Civic + commercial arm | **mySociety** (UK) | Commercial SaaS arm = 47% of income 2025/26 | Structure to copy |
| Donations only | abgeordnetenwatch (DE) | ~12,500 recurring donors; dropped paid services in 2018 | Small top-up only |

---

## 4. What B2B buyers pay for (pains)

From FiscalNote's 2026 State of Government Affairs survey and Brazilian players' marketing:

1. **Fear of missing something:** 58% name it as their top day-to-day concern. They buy certainty, not data.
2. **Volume:** 51% say the number of issues is a major concern (up from 29%); 29% track 20+ issues.
3. **Proving value internally:** 45% struggle to show impact. Forwardable reports are worth money.
4. **AI summaries:** 54% use AI for bill summaries (up from 30%), but organisations are more cautious. "Official text always alongside, AI output labelled" fits.
5. **Manual work in Portugal:** consultancies sell monitoring as a service done by juniors. An automated feed makes their work cheaper.

---

## 5. Features mapped to money

| Feature | Role |
|---|---|
| F1 vote quiz | **Free.** Audience, press, credibility |
| F1.8 list of all votes with filters | **Core of the paid product** with alerts, saved searches, export |
| F5 party profiles | Free on site; **paid** topic dossiers |
| F4.1 speeches vs votes | Free headlines; **paid** datasets for newsrooms/consultancies |
| F2 programmes | Free |
| F3 values quiz | Low priority, high bias risk, weak commercial case |
| Estatísticas agregadas | Drop |
| **New, B2B only:** lobbying tracker, consultation alerts, weekly digest, CSV/API | **Where the money is** |

The civic site is the marketing. When a consultancy asks "why should I trust your data?", the answer is the receipt button with its SHA-256.

---

## 6. The paid features, explained

### 6.1 F1.8: list of all votes with filters

A searchable database of every vote, not just the 30 in the quiz.

> Filter: theme "Habitação", session 2025-2026, type "Lei", result "Rejeitado"
> → 23 votes. Each row: date, title, author party, result, how each party voted, link to the official record.
> Click a party → "Chega voted with PSD in 61% of housing votes, with PS in 22%."

- **Why they pay:** before meeting a party, a consultant instantly answers "how has this party actually voted on our topic?". Client reports need exactly this.
- **Free vs paid:** browsing free on the civic site. Saved searches, all parties/sessions, export and "who votes with whom" per topic are paid.
- **Data:** already have it (`ingest.mjs`).

### 6.2 Weekly digest by topic

Monday email per client with everything that happened last week in their topics.

> **Alojamento local · semana 22 a 28 set**
> - New: 2 bills filed (BE: limits on new licences; IL: tax simplification). Links.
> - 1 bill sent to Comissão de Economia
> - Voted: PS proposal on condominium veto → rejected (PSD, CH, IL against; PS, L, BE, PCP in favour)
> - Next week: plenary debate Thursday, item 4
> - Consultation closing in 6 days

- **Why they pay:** addresses "fear of missing something". An association manager forwards it to the board, which also covers "prove our value". Cheapest to build, probably most valued.
- **Data:** `IniEventos` already has every step (filed, admitted, committee, discussion, vote). Match by committee + title keywords.
- **Alerts** = same engine in real time (email or Slack). Profissional plan.

### 6.3 Public-consultation deadline alerts

Parliament opens some initiatives to public consultation; organisations submit a *parecer* before a deadline (labour legislation, for example, must be opened to workers' and employers' organisations).

> **Consulta pública aberta:** Projeto de Lei XXX (Código do Trabalho, teletrabalho). Prazo: 15 out (14 dias). Comissão: Trabalho. Documento e formulário: link.

- **Why they pay:** for associations and unions, missing a deadline is a real failure. Urgent and concrete.
- **Data:** the "Iniciativas em Consulta Pública" page on parlamento.pt, scraped daily and matched to topics.

### 6.4 Lobbying meetings and footprint tracker

Since 29 Jul 2026 public bodies publish each meeting with an interest representative. At the end of each law, the footprint lists every interaction. Collect it all into one searchable place.

> **Quem está a fazer lobby sobre habitação?**
> Last 90 days: 14 meetings. APPII met Ministério da Habitação twice (licensing). ALEP met Comissão de Economia (AL rules). Two real-estate funds met Secretaria de Estado dos Assuntos Fiscais.
> Footprint of Lei X/2026: 9 entities consulted, with dates.

- **Consultancies/companies:** competitive intelligence.
- **Associations:** "the other side had 5 meetings, we had 1".
- **Newsrooms:** steady source of stories.
- **Compliance:** checking their own meetings appear correctly.
- **Risk:** publication format not yet clear (likely scattered pages and PDFs). That is also the opportunity: whoever makes it searchable first owns it. Build after the digest, once the real data is visible.
- **Advantage:** every meeting links to its official publication with a hash.

### 6.5 CSV/API

Raw clean data (votes, events, meetings) as files or a simple API. For newsroom data desks, researchers, universities, consultancies with their own dashboards. Organização plan or a newsroom licence. Easy: it exposes files already generated.

### Build order

1. Digest + consultation alerts
2. Vote database with filters
3. Real-time alerts
4. Lobbying tracker
5. CSV/API (when someone asks)

---

## 7. Pricing and targets

| Plan | Price | For | Includes |
|---|---|---|---|
| Básico | €29/month | Freelancers, small NGOs, journalists | 1 user, 3 topics, weekly digest |
| Profissional | €149/month | Associations, small consultancies | 3 users, 10 topics, daily alerts, consultation deadlines, party-vote dossiers |
| Organização | €349/month | Consultancies, law firms, large associations | Unlimited users/topics, lobbying tracker, CSV/API, monthly report |

Two months free on annual plans. Free 30-day pilot for the first 5 clients.

- **€3K/month:** 10 Profissional + 3 Organização + 15 Básico ≈ €2,970
- **€5K/month:** 15 Profissional + 6 Organização + 25 Básico ≈ €5,050

The constraint is sales, not technology.

### Who to sell to first

1. **Public-affairs firms:** Associação Public Affairs Portugal members; Lift, Loyal Ecosystem, Political Intelligence, LLYC.
2. **Housing / short-term rental associations:** ALEP, APEMIP, APPII, AICCOPN, ALP.
3. **Law firms with public-law/compliance practices:** Cuatrecasas, Fieldfisher, Ecija (all published lobbying-law guides).
4. **Business confederations and unions:** labour and tax legislation, public consultations.
5. **Newsrooms:** data-feed licence for the lobbying data (ECO, Observador, Público).

---

## 8. Architecture: one engine, two front doors

```
                 tools/  (the engine - mostly exists)
     ingest.mjs → votes, initiative events, consultations, meetings
                    + receipts (source, SHA-256)
                              │
            ┌─────────────────┴─────────────────┐
            ▼                                   ▼
   votapatriota.pt (free)               B2B product (paid)
   - quiz                               - weekly digest email
   - party pages                        - alerts
   - public vote list                   - saved filters, export
   static site, no backend              small backend: clients,
                                        topics, billing
```

- **Shared (~80%):** pipeline, parsing, receipts, repo.
- **Separate:** name, landing page, a small backend that knows clients and topics.
- **Why a separate brand:** organisations won't put "Vota Patriota" on an invoice, and the civic site stays clean ("the quiz is not a sales funnel for lobbyists").

### Phase 1: an email service, not an app (first 5 to 10 clients)

1. Landing page under the B2B name: what it does, 3 plans, "pedir piloto grátis".
2. Clients table: name, email, topics (keywords + committees), plan. JSON or a small SQL table.
3. Weekly Azure Function (Timer Trigger): reads new events, matches topics, sends the digest.
4. Invoices by hand or Stripe payment links.

A few weeks of evenings. Clients never log in.

### Phase 2: proper SaaS (around 10+ clients, when they ask)

- Login to manage their own topics
- Real-time alerts, Slack
- Filterable vote database behind login, export
- Lobbying tracker
- API

ASP.NET Core + SQL Server + Azure, built for paying clients who said what they need.

---

## 9. Investors and funding

- Portugal alone is too small for VCs; Brazil already has established players (Sigalei, Inteligov).
- An investor story exists only after ~€3K MRR plus proof the pipeline works in other countries with new lobbying registers. Then angel money is realistic (as with Sigalei).
- Until then: bootstrap (costs near zero).
- Grants, civic side only: EMIF (European Media and Information Fund, Gulbenkian) funds media literacy / anti-disinformation; the quiz might fit a future call. No call open at time of writing.

---

## 10. Risks

- **Sales need presence in Portugal.** First 10 clients come from meetings. If relocating abroad, do this first or find a Portuguese sales partner.
- **"Vota Patriota sells to lobbyists" headline.** Separate brands, public client policy, no sales to parties.
- **LegisMotion moving upmarket, or Parliament publishing the register data well itself.** Defence: team features, party-vote analysis, verified data, being first.
- **Quiz issues (section 1)** must be fixed before any press coverage.

---

## 11. 90-day plan

1. **Weeks 1 to 2:** fix the F1 issues, launch the civic site. Pick the B2B name, one-page landing with pricing.
2. **Weeks 2 to 4:** interview 15 potential buyers (5 consultancies, 5 associations, 5 law firms/newsrooms). What do they track, how, what does it cost them? Offer the free pilot.
3. **Weeks 4 to 8:** build the minimum: initiative events feed, topic subscriptions, weekly digest email, consultation deadline alerts. Ingest meetings once the format is clear.
4. **Weeks 8 to 12:** convert pilots to paid. **Target: 5 paying clients by end of 2026, before the register opens on 1 Jan 2027.** If fewer than 3 convert, stop and reconsider before building more.

---

## Sources

- [ECO: Associação Public Affairs Portugal / Lei 5-A/2026](https://eco.sapo.pt/2026/06/09/goncalo-boavida-assume-presidencia-da-associacao-public-affairs-portugal/)
- [Fieldfisher: Nova Lei do Lóbi](https://www.fieldfisher.com/pt-pt/locations/portugal/insights/nova-lei-do-lobby-transparencia-obrigatoria-na-rep)
- [Parlamento: início do funcionamento do RTRI](https://www.parlamento.pt/Paginas/2026/agosto/Informacao-sobre-inicio-funcionamento-do-Registo-de-Transparencia-Representacao-Interesses-RTRI.aspx)
- [Conjur: pegada legislativa e Lei 5-A/2026](https://www.conjur.com.br/2026-mai-19/pegada-legislativa-representacao-de-interesses-e-a-recente-lei-5-a-de-2026-portuguesa/)
- [Parlamento: Iniciativas em Consulta Pública](https://www.parlamento.pt/Cidadania/Paginas/IniciativasConsultaPublica.aspx)
- [LegisMotion](https://www.legismotion.com/)
- [AssembLeia app](https://mwm.ai/apps/assembleia/6779358001)
- [Central de Dados: parlamento](https://github.com/centraldedados/parlamento)
- [Observador Votómetro](https://observador.pt/especiais/como-funciona-o-votometro-do-observador-para-as-legislativas-2024/)
- [parlamento.ai](https://parlamento.ai/p/products)
- [Political Intelligence Portugal](https://political-intelligence.com/markets/portugal)
- [Parallel Parliament information pack](https://parallelparliament.co.uk/information-pack)
- [G2: Quorum pricing](https://www.g2.com/products/quorum-us-quorum/pricing)
- [FastDemocracy](https://fastdemocracy.com/)
- [FiscalNote 2026 State of Government Affairs](https://fiscalnote.com/reports/2026-state-of-government-affairs-report)
- [CB News: Contexte 2025 results](https://www.cbnews.fr/node/100719)
- [Press Gazette: Politico Pro Europe](https://pressgazette.co.uk/archive-content/politico-introduces-paid-professional-subscription-services-europe-five-months-after-launch/)
- [Tagesspiegel Background 2026](https://impact.tagesspiegel.de/wp-content/uploads/2026/02/Tagesspiegel_Background_2026_Stand_012026.pdf)
- [Startupi: Sigalei funding](https://startupi.com.br/2020/04/startup-que-monitora-atividade-de-parlamentares-sigalei-recebe-aporte-milionario/)
- [Inteligov: clipping vs monitoramento](https://www.blog.inteligov.com.br/clipping-ou-monitoramento-legislativo-qual-usar)
- [mySociety funding](https://www.mysociety.org/about/funding/)
- [abgeordnetenwatch funding](https://www.abgeordnetenwatch.de/node/17)
- [Gulbenkian: EMIF](https://gulbenkian.pt/en/european-media-and-information-fund)
