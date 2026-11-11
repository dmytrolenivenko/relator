# Relator.pt: what it does

Every feature, by tab, with its status and the decisions behind it. **What Relator is** and why: [`produto.md`](produto.md).
**Where the data comes from:** [`fontes.md`](fontes.md). **How every value is proved:** [`verificabilidade.md`](verificabilidade.md).

**22 Oct 2026, note:** the menu is now Parlamento · Finanças (Dinheiro until 23 Oct 2026) · Influência · Sobre plus the Vota tu button (`produto.md` §4; Influência added 22 Oct 2026). The headings "Eleitores" and "Profissionais" below are **feature groups**, not menu tabs; Profissionais is on hold until the free product has been tested. The Dinheiro features and their release order are in [`dinheiro/plano.md`](dinheiro/plano.md) (§3, §8b); where the two differ, the plan is newer.

Updated 22 Oct 2026. Status: ✅ live · 🟡 partial · 🆕 to build · ⏳ waits for a source not published yet · 🗑️ cut

Feature numbers from the old list (1.x, 5.x, 6.x, 7.x) are kept, because code comments use them. New ones are
**D** (Dinheiro; D10–D14 now sit under Influência, numbers kept), **I** (Influência), **E** (Eleitores), **P** (Profissionais) and **X** (cross-cutting).

Every feature follows the rules in [`produto.md` §2](produto.md#2-rules-for-every-feature): a question it answers, a
receipt, nothing by hand, nothing oparlamento.pt already covers.

---

## Parlamento (free)

| # | Feature | Status | Data |
|---|---|---|---|
| 1.8 | `/votacoes`: every first-reading vote, filters (theme, session, month, result, type, author, deputy), each party's position, dissenting deputies, links to the official record | ✅ | Iniciativas |
| 1.10 | "A última semana de votações": last 12 weeks as bars (Resultado / Tipo, theme filter), each part opens the list | ✅ | Iniciativas |
| 1.11 | `/votacao/:id`: one vote on its own page | ✅ | Iniciativas |
| 5.1 | Party: what it proposes (count, themes, approval rate) | ✅ | Iniciativas |
| 5.2 | Party: closest parties, Government initiatives apart | ✅ | Iniciativas |
| 5.7 / 5.8 | Party: latest initiatives; how it votes; every count opens its list | ✅ | Iniciativas |
| 5.10 / 5.11 | Party: deputies by district; the party's week next to the others | ✅ | Informação Base, Iniciativas |
| 6.1 / 6.2 | `/deputados` and `/deputado/:id`: every official biography field, official headings | ✅ | Informação Base, Registo Biográfico |
| 6.4 / 6.5 / 6.6 | Deputy: questions to the Government, votes against the group, "O que faz no Parlamento" | ✅ | Atividade dos Deputados, Requerimentos |
| 6.8 | "Os mais ativos" on `/deputados` | ✅ (kept as is) | Atividade dos Deputados |
| 6.10 | **Respostas às perguntas** (fold at the end of `/deputados`): per recipient as the file names it (no merging; a renamed ministry shows twice), questions sent, deadline over, answered, without answer, median days to the first answer. Deadline = 30 days (+ extension days) judged on the file's own newest date, since it lags weeks. Government first, other bodies behind a switch, alphabetical, never ranked. About the recipients, not the deputies (`lib/respostas.mjs`, ANSWERS_RULE) | ✅ | Perguntas e Requerimentos (`Destinatarios[]`) |
| 6.11 | Deputy page, Perguntas list: each answered question links its answer PDFs and annexes ("Resposta, 20-05-2026 ↗"), from `deputados/respostas-documentos.json`, loaded only when that list opens | ✅ | Perguntas e Requerimentos (`respostas[].ficheiroComTipo[]`) |
| 1.13 | **Moções e programa do Governo** (fold at the end of `/votacoes`): motions (rejection of the programme, censure), the Government programme and interpelações: date, official type word, number, author group, subject word for word, result; a party's position only when the file has the vote line, else one line saying it does not | ✅ | AR Atividades (`AtividadesGerais`, MOC/PRG/ITG) |
| 1.14 | **Eleições e composições de órgãos** (fold at the end of `/votacoes`): who Parliament elected or designated to which body (CNPD, CSM, Conselho de Estado…), names and roles as the file writes them, never linked by name; a record without names says so | ✅ | AR Atividades (`AtividadesGerais`, OEX) |
| 7.1–7.3 | `/iniciativas`, "O que acontece às leis propostas", `/iniciativa/:id` | ✅ | Iniciativas |
| X1 | `/procurar`: parties, deputies, votes; official text only | ✅ | – |
| 7.4 | On each initiative page, "Quem foi ouvido": opinions requested and received, the hearings and audiences that cite it, its public consultation (as Parliament writes them) | ✅ | AR Atividades + Iniciativas (I1–I4) |
| 7.5 | Public consultations open now, with deadlines | 🟡 apreciação pública only (I4); the AR consultation pages and ConsultaLEX are not read | Iniciativas |
| 7.6 | Each law's path to the end: final vote, promulgation or veto, Diário da República | 🆕 | Iniciativas, Presidency RSS, DR RSS |

Decisions:

- **Laws vs recommendations:** projetos and propostas de lei are laws; projetos de resolução are recommendations
  ("de cariz político", official glossary) and are labelled so.
- **Themes = the competent committee** named by Parliament. None named → "no competent committee named" (shown last;
  not "voted in plenary").
- **Who votes with whom:** % of contested first-reading votes where both groups took the same position; absent,
  split or not in the line don't count; Government-authored initiatives apart (author field, never our label).
- **Approval rate:** projetos de lei only, first reading and final overall vote side by side. Resolutions are counted
  but get no rate (voted in several different phases).
- **Party and vote pages come from the same download** (`tools/votes.mjs` + `lib/activity.mjs`), so they never
  describe different files.
- **Deputies listed** = current status starting "Efetivo", same run as `parties.json`. Fields word for word; coded
  fields without an official legend are not shown; missing → "A fonte não indica". No podium for people.
- **Hearings (7.4) are shown unjoined**: organisations as Parliament writes them, no link to an organisation page
  until an official key exists.

---

## Eleitores (free)

### Vota tu (`/vota-tu`: three games, Funil, Cartas, Às cegas)

| # | Feature | Status |
|---|---|---|
| 1.1 / 1.2 | Themes and period; 10 / 20 / all; agree / neutral / disagree / skip; proposer and result hidden until you answer | ✅ |
| 1.3 / 1.25 | "Conta a dobrar"; "Linhas vermelhas" (who never voted the opposite way) | ✅ |
| 1.4 / 1.5 | % agreement for all 10 groups, no winner on a tie; per-question detail | ✅ |
| 1.7 | Question selection by script (`tools/votes.mjs`), at equal intervals over the period | ✅ |
| 1.9 / 1.23 / 1.24 | Toggles: include recommendations; only Government bills; only what became law | ✅ |
| 1.13 / 1.14 / 1.21 | "O que é isto?" (official glossary, full text, technical note); the reveal; deputies voting apart | ✅ |
| 1.15 | Result: "Quão sólido é", "Mais 10 perguntas", agree / differ per party, per theme | ✅ |
| 1.16 | "Começa por ti": blind picks of real proposals, three lenses never added up | ✅ |
| 1.18 / 1.20 / 1.26 / 1.27 | Challenge a friend; Duelo; Torneio; Este ou aquele | ✅ |
| 1.22 | **Image to share (Nov 2026)**: the seat card, a 1080×1920 PNG drawn in the browser from the home chart's own geometry (`home/hemicycle-geometry.ts`, `vota-tu/seat-card.ts`): the seats in the parties' colours, the reader's outlined dot, «O meu lugar: ao lado de X», «N% de votos iguais em N leis», the fixed sentence and `relator.pt/vota-tu`. Offered only after the reader has chosen to show their seat (home line «Partilhar», record page), shared with the system sheet or saved as a file. No per-law answers, no ranking. Before Nov 2026 this row was marked done but only the link was shared; the proof card still shares text and the link only | ✅ |
| 1.28 | Start page: the ways in, in three groups (since Nov 2026 the hub is behind the journey, see 1.30) | ✅ |
| 1.30 | **O teu percurso (Nov 2026)**: `/vota-tu` opens one journey, no hub: door → temas → cartas → funil → linhas vermelhas → final → "Onde discordaste" (the cards where the party you ended with voted the opposite of you, up to 3) → "A tua prova" (who; "Em n leis reais … votou como eu em m"; the red lines; the decisive lines and the card that separated the finalists, each with its source; "Onde discordámos"; the fixed sentence; "Solidez: n leis", "Mais 10 cartas" up to twice). **Adaptive cards (C2):** 3 fixed cards, then each next card is the unused law that most divides the parties closest to you (your themes first, approved/rejected alternating, a new author when possible), up to 10; a sentence under the dots says how many cards can still change who enters the funnel (never a party name: round 1 is blind) and offers "Saltar para o funil" when none can (`scoring.fieldLocked`); "Isto afeta-te?" (Estudo, Trabalho, Pago renda) only reorders cards, is never stored or sent; the bar shows minutes from the cards on; "Descarregar as minhas respostas (JSON)" builds the proof as a file in the browser; "Guardar o Vota tu no telemóvel" appears only where the browser offers an install prompt. The hub (Funil, Cartas, Às cegas, unchanged) is at `?jogo=hub` and behind the bar's "Vota tu" link and "Jogar outro jogo". Scoring unchanged | ✅ |
| 1.32 | **O registo de votos (Nov 2026)**: every answer given in the journey, the Funil and Cartas (not «não sei», not Às cegas) is written to one record in this browser (`relator.votaTu.registo`, `core/registo.service.ts`; rules in `core/registo-rules.ts`, tested in `tools/test/registo.test.mjs`): one entry per official vote id (a later answer replaces the earlier one) with the answer, the day, the game and a snapshot of how each party voted. Never sent; removed when empty; named on the privacy page. Read by the seat (1.33), the home card (1.34) and the record page (1.35) | ✅ | votes.json |
| 1.33 | **A regra do lugar (Nov 2026)**: `scoring.seatOf`: the party with the highest agreement over the whole record; not measurable with fewer than 10 counted answers (`poucos`), on a tie for first (`empate`) or with a lead under 5 points (`curto`). Pure and tested. **On the home page (R3):** one quiet line above the seats and the reader's own dot (the 231st, the only outlined dot): grey in the middle of the floor until they tap «Mostrar o meu lugar», then it moves in front of that party's bench and the line names the party and the percentage («Esconder» hides it again). The party is never shown without that tap and the choice is not remembered, because the screen may be seen by others. The record page and the rule text behind a "Regra" follow (R6) | 🟡 | votes.json |
| 1.34 | **Votações recentes na página inicial (Nov 2026)**: the home card now asks the 10 newest contested votes of laws in the game pool (`summary.json` `deckVotes`, written by `tools/summary.mjs`; short titles first, none left out), so the seat and the record page count the same votes and only the ones not yet answered; each answer goes to the record (1.32, `via: dia`). Fixed for the visit; at the end «Já votaste nas leis mais recentes» with a link to the journey. «N novas desde <dia>» counts votes after the last answer given here (`relator.votaTu.visto`, this browser only). Events `start:dia` / `finish:dia`. **Not the plan's "last 7 days":** the summary holds only recent votes and the newest is days old in recess, so the deck is "the latest ones", each card dated | ✅ | votes.json |
| 1.35 | **O meu registo (page) (Nov 2026)**: `/vota-tu/registo` (`features/vota-tu/registo.component.*`, noindex, not in the sitemap), the voting record read back to the reader, all in the browser. **O teu lugar** (hemicycle with the reader's dot, party shown directly, the sentence of 1.33 and the seat rule behind «Regra»), **O teu Parlamento vs. o real** (over the record laws that are in the pool: how many would pass if Parliament voted like the reader, how many really passed, and the three parties that most often voted against the reader on what they wanted and failed / did not want and passed: `scoring.countsAgainst`, tested), **Onde discordas de <código>** (up to 5 laws, only when the seat is measurable), **Todos os teus votos** (newest first by the law's date: date, title, answer, official result, link, and where it was answered: percurso, jogo, semana, a dois) and **Os meus dados** (`Descarregar (JSON)`: the record joined to titles and links, built in the browser, nothing sent; `Apagar o meu registo` with a second tap, `Confirmar: apagar tudo` for 4 s). Empty record: «Ainda não votaste.» and a link to the games. Linked from the hub (quiet row under the caderneta), the home seat caption and the privacy page | ✅ | votes.json |
| 1.36 | **«O que é isto?» on every card (Nov 2026)**: a closed fold with the E3 summary of the law (`resumos.json`, same AI label, «Pode conter erros. Só o texto oficial faz fé.», page links), fetched only when the fold is opened. A summary that names a party (exact name or code, case-sensitive), a parliamentary group, the Government when it is the author, or a deputy is held back on the front («nomeia quem a propôs») and shown on the back of the card after the answer. This is a text check, not a guarantee: a summary can still hint at its author in other words. Since the 6 MB file is the only form on this branch, the first open downloads it; the per-initiative shards of the list work replace it | ✅ | resumos.json |
| 1.37 | **«Os teus deputados» (Nov 2026)**: under the journey's proof, an optional closed fold: an optional district (`relator.votaTu.circulo`, this browser only, never sent) and, for the party you ended with, its sitting deputies of that district (official id, link to `/deputado/:id`) and the party's recorded position on up to five of your cards, with the official vote note word for word when there is one, and the fixed sentence about group positions. The deputies file (0.9 MB) is fetched only when the fold is opened. Once a district is chosen the proof card names the deputies as plain text. A fold, not a step as the plan had it, so it never delays the result | ✅ | Informação Base |
| 1.38 | **A dois (Nov 2026)**: a second quiet button on the journey door, «Jogar a dois (um telemóvel)»: themes picked together, then the same 8 cards, each answered by Pessoa 1, a hand-over screen («Passa o telemóvel à Pessoa 2»), then Pessoa 2, and only then the votes. The result: «Concordaram em k de 8», the cards where they split (both answers and the parties that voted like each), and «Mais perto da Pessoa 1 / 2» (top 3 each). No funnel, red lines or final. Only Pessoa 1 can save their answers to the record (via `duo`); Pessoa 2 is never stored. Events `start:duo`, `finish:duo`. | ✅ | votes.json |
| 1.39 | **«Posso votar?» (Nov 2026)**: a quiet link under the hub's explainer link («Primeira vez a votar? Testa: posso votar?»; `?jogo=primeira`), not a fourth game. Six swipe cards, each one **official CNE question word for word**; right = Sim, left = Não (two buttons too), then the card turns to the **official answer word for word**, with a closed «Fonte» fold (page link, «Verificado a <dia>»). End: «Sabias N de 6.», the six questions each opening in place, and the fixed end buttons. A round is 3 Sim + 3 Não drawn from `primeira-vez.json` (`tools/primeira-vez.mjs`; a card is a first-person question whose official answer starts «Sim» or «Não», `fontes.md` §3), so nobody scores by swiping one way. The verdict is the card's, never computed from its text. Not in the caderneta, not in «Em 3 de 3», not featured, nothing stored; no file → «As perguntas oficiais não estão disponíveis agora.» and a link to the CNE, never a question of ours. Events `start:primeira`, `finish:primeira` (and the generic `share:` / `again:`) | ✅ | primeira-vez.json |

Game decisions:

- **Question text:** official title, word for word. The plain-language summaries (E3) appear only as the closed fold «O que é isto?» on each card (1.36); they never change the question or the score.
- **Scoring (`web/src/app/features/vota-tu/scoring.ts`, pure, tested in `tools/test/vota-tu-scoring.test.mjs`):** same = 2, neutral vs one side = 1, opposite = 0; agree = for,
  disagree = against, neutral = abstain; skipped questions don't count; a group absent, split or not in the line gets
  no points and no maximum; % = points ÷ (2 × questions that count). Count double: points and maximum twice. One
  "closest" party only if no other has the same %.
- **Counting:** `game` events (started, step reached, finished, shared, again; «Posso votar?» sends `start:primeira` and `finish:primeira` and the generic `share:` / `again:`, never an answer or «Sabias N de 6») with no answer, party, theme or score; the journey's `finish:percurso-5|10|15|20|mais` carries a duration bucket in the name; `docs/dinheiro/build-spec.md` §12.
- **Laws only by default** (1.9 toggles recommendations in).
- **"Começa por ti" never removes a party:** activity is shown, never used to drop anyone; the three lenses are never
  added up (weighting them would be our choice).
- **No AI in the games**, no claims of ours in the result.

### Also in Eleitores

| # | Feature | Status | Data |
|---|---|---|---|
| E0 | "Como funciona o Parlamento", the animated explainer (4 parts); Part 3 ends by handing over to the journey (1.30) | ✅ | – |
| E0b | Explainer Part 4 «Como se vota»: registration, the document, the school and its hours, the queue, early voting, in 14 steps; its numbers (the hours, the age, the early-voting days) are drawn from the data and its «fonte» chips show the official text | ✅ | CNE FAQ, Portal do Eleitor (`primeira-vez.json`) |
| X2 | Official glossary on hover / tap (`vp-term`), word for word | ✅ | AR glossary |
| E1 | "Quem me representa": the deputies of your district (now on the home page) | ✅ | Informação Base |
| 1.17 | "A semana no Parlamento": the week's contested law votes, "new since last time" in this browser | ✅ | Iniciativas |
| E2.0 | **Percurso (26 Oct 2026)**: where every initiative is on its route, free. Every list that shows an initiative or its vote (vote and initiative rows: /votacoes, /iniciativas, home, party pages, search) has one line: a block per stage, the stage in words, "etapa 4 de 7 · último passo há N dias", or the day it ended. The initiative's page and its vote's page show the whole route, stage by stage, every official phase and every vote with each group's position. One fixed rule (`tools/lib/stages.mjs`, STAGE_RULE in the receipts): the ~70 official phase names by exact name to 7 stages, one route per type (laws 7 stages, resolutions 4, treaties 5, deliberations 3, apreciações 4); ended = withdrawn, not admitted, published (DR/DAR) or rejected in the latest deciding vote. A new phase name: an `unreadable` flag, shown without a stage. **1 Nov 2026**: the route also shows each phase's **committee votes** ("Votação na comissão", the committee's name, the official description word for word, each group's position in words without deputy counts; COMMITTEE_VOTE_RULE: never in /votacoes, Vota tu or any party count, never ends the route), the **rapporteurs** in the committee stage ("Relator: name (GP)", linked to the deputy's page only by official id; RAPPORTEUR_RULE), and, under the route on the initiative and vote pages, **"Discutida em conjunto com"** (IniciativasConjuntas: author as the file writes it, official title, its own stage, linked by official id; first 5, then "Mostrar mais"; JOINT_RULE). Daily, from the Iniciativas file alone | ✅ | Iniciativas |
| E2 | Follow a law (from filing to the Diário da República): free, kept **in the browser**; the stage changes it shows come from E2.0. Then **paid**: an SMS or email when a followed initiative changes stage | 🆕 | Iniciativas |
| E3 | **Plain-language summary (28 Oct 2026)** of the official text of every initiative with a published text (laws, resolutions, deliberations, inquiries, reviews; Haiku 5.5 from 30 Oct 2026, no time window; the first summaries were made by Sonnet 5.5 and stay): a closed fold "Resumo em linguagem simples" under the official title on `/iniciativa/:id` and `/votacao/:id`, "pág. N" after each sentence (links to the PDF page), the label "Resumo automático, feito por IA (<model that made it>). Pode conter erros. Só o texto oficial faz fé.", the receipt with model, prompt version, the exact prompt and the PDF's fingerprint; in the prerendered HTML too, never in the description or share tags. Made in the daily run (`tools/resumos.mjs`, at most 300 a run and 25 minutes), checked in code (every sentence cites a page, every number is in the cited excerpt, no notes from the model, at most 3 article numbers a sentence, length grows with the page count: asked `35 + 1.6 × pages` words, ceiling twice that and never under 120; 2–5 sentences up to 20 pages, then 3 to at most 12); fails = no summary, retried up to 3 times. Every initiative without a summary says why in one line: no text published, failed the check, unreadable PDF, not made yet, or outside the current legislature. Over 100 pages: "texto demasiado longo para resumir". A replaced text loses its old summary at once. Not for votes, debates, hearings, contributions or budget amendments. In Vota tu (1.36) it is the closed fold «O que é isto?» on every card, with the same label and page links; it never changes the question (the official title) or the score. Model and prompt chosen in [`notas/ai-bakeoff.md`](notas/ai-bakeoff.md). Live once the `ANTHROPIC_RELATOR_API_KEY` secret is set and the first fill has run | 🟡 | AI over the official text (Iniciativas: IniLinkTexto) |
| E4 | "A semana no Parlamento" as a free weekly email, the same for everyone | 🆕 | Iniciativas |
| E5 | School pack for Cidadania e Desenvolvimento: lesson plans around the explainer and games | 🆕 | – |

---

## Dinheiro → Finanças (free pages, paid detail)

**23 Oct 2026, the section was renamed Finanças and cut to four screens, one question each; Entidades came back as the fifth on 26 Oct 2026** (`core/sections.ts` is the list) (user: "not even I understand
it; if it answers no question, cut it"). The rows below keep their history; where they name an old screen, this is where
it went:

| Screen | Question | Made of | Cut or folded |
|---|---|---|---|
| `/financas` (was `/dinheiro`, redirects) | — | the year's answer, one search box, one card per screen (question, number, small chart) | the ministry → category Sankey (repeated Contratos) |
| Orçamento `/orcamento` | Quanto dinheiro tem o Estado, e para onde vai? | areas first, 3 levels (9 Nov 2026): the row → opened in place (`?area=`, `.od`: what it is mostly, approved · spent · even pace · last year, the ministries as cards, its 5 biggest parts, «Ver área completa ›») → `/orcamento/area/:code` (the year with chips for every budget year, ano a ano approved and spent 2022–26, mês a mês against the year before, every part opening in place to its Eurostat years `?parte=`, the ministries and their biggest bodies), then «Quem aprovou e o que mudou» (the final vote, then each party's amendments, D1.1, in one fold), then the year's Conta Geral do Estado vote (D1.2) when there is one | the area Sankey (repeated the bars); the separate «Propostas de alteração» fold (joined to «Quem aprovou», 9 Nov 2026); each opened area's month columns (a staircase that said what «% gasto» says, 9 Nov 2026); the "Contratos públicos" block (repeated Contratos) removed, so `data/contratos/*.json` is no longer read by the site |
| Contratos `/contratos` (`?lista=` ministerios · categorias · empresas · municipios) | Quem gasta, em quê, e a quem paga? | one page, four tabs, one shared head (`fin-head.component.ts`, 26 Oct 2026); a category or município opens in place (its old page redirects there); the entity page lights this card | the four-number strips; Ministérios' "Ver" views; Categorias' group tabs (all lenses now one row of buttons) |
| Concorrência `/concorrencia` (was `/barometro`, redirects; `/barometro/:id` → `/concorrencia/:id`; embeds keep `/barometro/embed/…`) | O Estado compra com concorrência? | one chart (B2), then all 15 figures grouped by subject (Sem concurso, Concorrentes, Depois de assinar, Quando acabam, Valores e prazos, Calendário), each subject with one line on what it looks at; one chip per subject with its count (`?tema=`) and a search. Since 9 Nov 2026 three levels: a figure's row → opened in place (`?figura=`: the reading, the number, the data day) → the figure's page `/concorrencia/:id` (the whole chart, its tabs, sources, Incorporar) | the three-question grouping, the Tema and Ver por selects; the whole figure opened inside the list |
| Entidades `/entidades` (was `/empresas`) | Quem recebe o dinheiro? | every company and body with a page; «Recebem fundos» (D4) beside Compram and Vendem. Since 9 Nov 2026 three levels: the row → opened in place (`?abrir=<nif>`: what it buys and sells, the direct-award share, EU funds, the 3 it deals with most, its 3 biggest contracts) → `/entidade/:nif` (the name's link) | the row as a link straight to the page |
| Oportunidades `/mercado` | Que contratos públicos posso disputar no meu setor? | O meu mercado, renamed; since 26 Oct 2026 one panel whatever the filters, the Agenda folded in as its list (a district: every contract; CSV on a phone too, .ics on a PC), and the open tenders (D8) under it. Since 9 Nov 2026 a contract has three levels: the row → opened in place → the contract's page `/contrato/:id` (`?d=<district>` is only a hint: without it, or when it is wrong, the id's lookup `derived/agenda/onde/NN.json` finds the file, so every Agenda contract resolves; also reached from the entity page's «A terminar» rows; not in the sitemap or prerender, 34 685 pages would pass Cloudflare's 20 000-file cap) (the contract, who buys and holds it, this buyer's other contracts ending, this buyer with this holder, similar contracts of other buyers; Seguir o comprador moved there) | the Agenda as a separate tab |

**Folha de cálculo (CSV), 10 Nov 2026 (WP12).** Five screens take their list away: Oportunidades (phone too), Contratos (each tab: Ministérios, Categorias, Municípios), Entidades, the entity page (the open side, `?lado=`, with its lists in one table) and Orçamento (the areas of the chosen year). Plain text with `;`, a BOM and `
`; euros with a decimal comma and no grouping, so a Portuguese Excel reads numbers. It exports **every row as filtered**, not only the page shown. Its first lines name the screen, the address, the filters and each source file with its date and SHA-256 (see [`verificabilidade.md`](verificabilidade.md)). On Entidades the full list is fetched on the click («A preparar…»). No .xlsx. The event is the existing `download`.

Seguidos (`/seguir`) is no longer a card: a "♡ Seguidos" link beside the strip. Since 10 Nov 2026 the page is a digest: one hairline-separated row per followed body (name `›` and «Deixar de seguir»), its new contracts as `.er` rows, no boxes.

| # | Feature | Status | Data ([`fontes.md`](fontes.md)) |
|---|---|---|---|
| D1 | `/orcamento`: State Budget, where the money goes, who approved | ✅ | Entidade Orçamental, AR amendments |
| D1.1 (was 5.4) | Budget amendments by party on `/orcamento`: proposed, approved, in part, rejected, not voted. **Since 1 Nov 2026 every amendment is listed, one by one** (2,193 for OE 2026), not only the approved: each with who proposed it, its official type (`Tipo`: Aditamento, Substituição, Eliminação…), state, date, PDF and each group's vote on each of its votes, so a reader sees who voted a proposal down; one never voted shows no positions and its official state as the reason; "Pedido de avocação" on the row when Parliament lists a request to bring it to a plenary vote (each request's title, date, Aprovado and PDF when the row opens). Filters: search, result (official state, with counts), proposer, Tema (Parlamento). The approved ones come with the page; the rest (~2 MB a year, ~190 KB compressed) are in `orcamento-alteracoes/<ano>.json`, loaded only when the list opens. **No euros** (user, 22 Oct 2026: the file has no amount field). Seat order, never a ranking. **Since 9 Nov 2026 in the same fold as the final vote** («Quem aprovou e o que mudou»): one row per proposer with how it voted the Budget and its amendments as one split bar; a row opens the list filtered to it | ✅ | AR "Orçamento do Estado" (`tools/amendments.mjs`) |
| D1.2 | The State account (Conta Geral do Estado) on `/orcamento`, folded under its year after "Quem aprovou": the plenary vote with date and result, each group in the column of the official line (seat order, words beside every colour), the committee's report vote, the rapporteur and the official documents, with a receipt. Each year's account appears by itself when Parliament's Atividades file has it (`#conta-geral` opens it) | ✅ | AR Atividades (`tools/budget.mjs`, `lib/accounts.mjs`) |
| D2 | Public contracts: who buys, what, from whom, how much without a tender (totals) | ✅ | Portal BASE |
| D2.3 | **Quem decide (`/ministerios`, built 23 Oct 2026)**: every public buyer joined to its ministry by NIF (SIOE «Ministério/Secretaria Regional»); per ministry, by amount only: money, % without a tender, % of tenders with one bidder, € added after signing (B10's rule), each beside the whole government (Governo · Açores · Madeira tabs); a row opens into its bodies, categories (open in place) and suppliers, and links to who approved the Budget. The same € after signing is a lens and an answer on `/categorias`. 9 Nov 2026: one list (the bar chart that repeated it was folded in: each row has the split bar), and «Quem contrata com quem» above it draws buyers → sellers in two columns, the rest as one grey «Outros fornecedores», in three stages («Mostrar mais»: 10 buyers × 2 sellers, 20 × 3, 30 × 3) | ✅ | BASE + SIOE (`tools/lib/tutelas.mjs` → `derived/tutelas.json`; `derived/categorias.json` flow) |
| D2.4 | **Barómetro B11–B15 (built 23 Oct 2026)**, five more figures on `/barometro`: B11 when contracts reach the Portal BASE (after the year closes, after the planned end, days to publish); B12 when contracts are first modified and whether the term changed; B13 the discount below the base price by number of bidders listed (single-contract tenders only); B14 the total price of contracts already signed by the year their planned end falls in; B15 the municípios' contracts in the 90 days before the 2025 local election against the same days of 2024 and 2023 (the election date is read from the CNE). Market-wide counts with a receipt each; no named body ranked, no cause stated. Spec: [`dinheiro/build-spec-b11-b16.md`](dinheiro/build-spec-b11-b16.md) | ✅ | BASE + modifications + SIOE + CNE (`tools/lib/barometro.mjs`, `tools/lib/elections.mjs` → `derived/barometro.json`)
| D2.4b | **Fields already downloaded, now read (1 Nov 2026, rules version 14; the contract files' new shape of 8 Nov 2026 is read too):** B10 and B12 cover every contract year read (2022–26: the 2022 and 2023 modification files are downloaded too, so older, mostly finished contracts count; year switch 2022–26); B14 adds «Fim previsto e fecho indicado», the close a contract reports (`dataFechoContrato`) against its planned end, per contract year, with the share that report one (2025: 19.9% of 245,039; of those, 37.7% closed more than 30 days after the planned end); **B16 «Como se escolhe o vencedor»** (under Concorrentes): contracts awarded in a contest (no direct award, no framework, no «contratação excluída» or special-sectors exemption) on price alone (monofator) or on several factors (multifator; lots that disagree counted apart), in contracts and euros, per year 2024–26 and per CPV division (2025: 17.1% of the contracts, 51.3% of the euros by several factors). B10, B12 and the B14 closes say on screen that recent contracts had less time and years are not compared. Spec: addendum, B14 and B16 | ✅ | BASE + modifications |
| D2.2 | **O meu mercado (`/mercado`, first card of Dinheiro, built 22 Oct 2026)**: the supplier's question "onde está o meu próximo contrato público?". Pick what you sell (CPV division or 4-digit group, searched by its official name) and a district; the page answers from the Agenda's files: contracts ending in the next 12 months not yet renewed (count, value), as ONE list the reader filters and sorts (24 Oct 2026, after the Mika/Jessica/Jimmy playtest): chips with live counts for how it was awarded, value band (fixed: 25 mil, 150 mil, 1 M€) and end window (3/6/12 months), sort by value or end date, a buyer filter, "Guardar" for a local shortlist (localStorage `relator.alvos.v1`, never sent), every state in the address (`?proc=&valor=&fim=&ordem=&comprador=&guardados=`); the views are on the first screen (Dinheiro's card strip is one row of names; the form becomes two chips once a category and district are chosen; a company search by name or NIF opens the entity page); the landing has one "Ver por" list (categoria, distrito, compradores, fornecedores, maiores contratos), the answer opens on Termina primeiro; a shared filter bar (award way and end window, then Mais filtros: value band, buyer type, one or several suppliers) over three grouped views (Contratos, Compradores, Fornecedores atuais): "Contratos", "Quem compra" (each buyer's type and award history since 2024: % direct award and tender, counts under N_CELL; sort by value, direct award, contracts or end; "Ver os contratos") and "Quem os tem hoje" (value split equally between joint holders, said on screen; each holder's public-contract volume since 2024). Buyer type = SIOE subsector code (+ Saúde by ministry; the rest "fora do SIOE"), history and volume are counted from the same BASE rows, all in `agenda/perfis.json` (rules version 5); company size is NOT shown: no open official file has it; the national landing also ranks the top buyers and holders (`outlook.buyers/holders`) and links to Procurar; an entity page opened directly goes back to `/mercado`; and the national market of the category opened in place. Before a choice (23 Oct 2026) it shows the national outlook from `agenda/index.json` (`outlook`, rules version 4): total not renewed, share by tender and direct award, what opens by category or by district (rows open in place to the top districts/categories, each leading into the answer), and the 8 biggest ending; with only a category, where it opens most; with only a district, what opens most there. Free preview of `dinheiro/plano.md` M1 + M2; alerts and the Monday report (M5) are the paid step | ✅ | BASE (Agenda shards) |
| D2.3 | **Empresas e organismos (`/empresas`, second card of Dinheiro, 24 Oct 2026)**: every company and public body that has a page (3 contracts or more in 2025–26) in one list: search by name or NIF, what they do (compram, vendem), ministry and kind of unit as SIOE writes them (Direção-geral, Instituto Público, Tribunal, Estabelecimento de ensino…, plus «Fora do SIOE»), sorted by value, contracts or share of direct awards (from 30 contracts); each row shows what it buys and sells and opens its page. Data: `entidades-lista.json` (rules version 6). The entity page also gets **A terminar** (the contracts it holds or buys that end in the Agenda window, not renewed, with the next six), **Em que mercados** (its top five CPV divisions, each leading to O meu mercado), the buyer type with its SIOE source, and a note on names without a page (under 3 contracts) | ✅ | BASE, SIOE |
| D2.8 | **Dinheiro as a platform (24 Oct 2026, after the Mika/Jimmy/Jessica rounds on `docs/design-dinheiro-1…7.html`)**: every Dinheiro screen opens with a computed answer and the money drawn, lists one button away. `/dinheiro`: the Government's money as a flow from the six biggest ministries to the categories (a node opens its screen). `/mercado` (`features/painel/`): one panel of linked charts, a calendar of when contracts end, a map of districts, a card of categories and ribbons from buyers to holders, all cross-filtering each other (district, category, way of awarding, month; shareable address) from `agenda/painel.json` (rules version 9); a name opens its holders or buyers in place with **Seguir**. `/ministerios`: flow ministry → category plus two finding cards (direct awards, price rises after signing). `/categorias`: four finding cards; a row opens who buys and who sells as two fans. `/empresas`, `/municipios`: finding cards, list on demand. `/orcamento`: the ten areas flowing to spent and still to spend. `/entidade`: a fan of its counterparts, opened on the side with more money, on every page with money (10 Nov 2026: also with one counterpart, or none named, then «Pessoas singulares e sem NIF»); a funds-only page fans its EU funds instead (PRR and each Portugal 2030 programme → the entity). `/seguir`: when the followed ones' contracts end and with whom they trade. Charts: `web/src/app/shared/viz/` (arquitetura.md rule 27). No named company or body is coloured or scored by a rate | ✅ | BASE, SIOE, COFOG |
| D2.1 | **Categories (markets) on `/categorias` (first card and screen of Dinheiro) and `/categoria/:cpv`** (free part of `dinheiro/plano.md` M1, built 22 Oct 2026): the 45 CPV divisions in one list, read by one lens at a time (value, growth, no tender, one bidder, few companies, the wall at 20 000 €) against all categories; a row opens into answers (how much and how it moved, who takes the money, tender and competition, repeat buyer–supplier pairs, the wall, when it is bought), who sells and who buys **by amount only**, the biggest contracts. The Barómetro's nine figures regrouped as three questions; every CPV division in a figure links to its page | ✅ | BASE (`tools/lib/categorias.mjs` → `derived/categorias.json`) |
| D3 | **Organisation page, one per NIF:** contracts + PRR + PT2030 + subsidies + EU direct funding; later meetings and register entry | 🆕 (the moat) | BASE, PRR, PT2030, IGF, FTS |
| D3.10 | Organisation page (1 Nov 2026): a contract row's second line names the framework agreement (`DescrAcordoQuadro`, beside its number) and links the tender documents (`linkPecasProc`, «Peças do procedimento ↗», only a plain http(s) address with no login or session id in it; the framework's name is dropped when it may name a person, and both are dropped for a counterpart removed on request); buyer tile **«Só pelo preço»**: the share of its euros in contests (same set as B16) awarded on price alone, from 30 contracts, rounded down; tab **«Resolvidos ou anulados»** on both sides: contracts whose end was a resolution, revocation, annulment or refused visa (`tipoFimContrato`), counted by the official term and the 10 biggest listed, no cause stated (said in a visible line) | ✅ | BASE |
| D3.4 | Organisation page, buyer side: «Porque sem concurso», direct awards by the exact legal ground written in BASE (top 10, rest in one line); the direct-award share back on supplier pages | ✅ (v1.1; wording review before public launch) | BASE `fundamentacao` |
| D3.9 | Organisation page: each listed contract's published modifications (count, initial and latest price, date, ground), fixed template, footnote "N de M" | ✅ (v1.2; wording review before public launch) | BASE modifications |
| D4 | **EU funds by NIF (26 Oct 2026)**: PRR (final or direct beneficiary only: the file repeats each euro on the intermediary) and PT2030 (EU fund part), contracted/approved and paid, the 5 biggest projects or operations, on the entity page (tab «Fundos europeus»), on Entidades («Recebem fundos») and on the Finanças landing card. **A company or body with funds but no contract page gets a page of its own, funds only** (`fundsOnly`: same /entidade/:nif, in the index, the sitemap, the search and Entidades). People and sole traders one line, never named. Weekly (each Monday), with derived/; a failed funds stage builds the pages without funds and turns the job red. PT2020 not read. **Since 1 Nov 2026:** each PRR project shown with the whole project's approved and paid, «empréstimo» when it is a loan, and its dates as a fact («concluído N dias depois do previsto», «prazo previsto passou há N dias, sem conclusão»), with the counts over all the recipient's projects (F5–F6); PT2030 execution (eligible cost executed ÷ approved) per operation and per recipient (F7; no lateness from PT2030 dates, the actual end is rarely filled); Entidades «Recebem fundos» shows the country's counts as its key numbers; PRR money by the beneficiary's head-office concelho on each opened município (Contratos › Municípios, F8: the head office, not where the money is spent) | ✅ | Recuperar Portugal (entities + projects), AD&C (`lib/fundos.mjs`, rules F1–F8) |
| D5 | Public subsidies and benefits to private entities (Lei 64/2013) | 🆕 | IGF |
| D6 | **Budget execution month by month (26 Oct 2026)**: on Orçamento, the spending accumulated each month over the approved total, by the same ten areas, the chosen month against the same month a year before; each opened area says its pace in one line (spent by the chosen month, the even pace of the months gone by, the same month a year before). **By area, not by programme**: the per-programme table is only in the eo.gov.pt annex, behind a link that changes, so it is not read (rule: automation only) | ✅ (by area) | Entidade Orçamental, execução funcional (dados.gov.pt, one .xls per month) |
| D7 | Município page: money received and spent, contracts, tenders | 🆕 | BASE, INE, DGAL |
| D8 | **Open tenders (26 Oct 2026)** on Oportunidades: every procedure notice whose deadline (or its latest change) has not passed, filtered by the panel's category, sorted by deadline, base price or fewest days for proposals; each row shows the days the notice gave (PrazoPropostas) and opens in place with the DR notice, the procedure documents, the buyer, and the buyer's median days beside the country's (T8, 10 procedures or more; never a ranking of buyers). Daily (`tools/concursos.mjs`, rules T1–T8). TED not read: a Portuguese tender above the EU threshold is also in the DR, so already here. The notices never say how a tender ended: the site says so | ✅ | BASE announcements (IMPIC) |
| D9 | Direct-award watch by entity and sector | 🆕 | BASE |

Decisions:

- **D2 publishes totals; D3 shows organisations by name** as the file gives them. Individuals are never named: their
  rows are dropped, leaving "N individuals, €X".
- **D2.1 orders markets, never names by a pattern metric.** Categories are CPV divisions, not named bodies, so they may be
  ordered by a rate; companies and bodies inside a category are listed by amount only, people and removed NIFs never named.
- **D3 joins on NIF only.** Meetings join D3 only through an official key (the RTRI number, from 2027).

---

## Influência (free)

Who influences: built 22 Oct 2026 from what is already published, before the lobbying law's own lists exist
(Lei 5-A/2026 and Lei 37-A/2026, [`produto.md` §6](produto.md)). **Rebuilt 26 Oct 2026 on the Finanças skeleton** (arquitetura
rule 28): five cards, each led by its question: **Leis** (in force: published, by STAGE_RULE, with who was heard before the vote) · **Em discussão** (on their way, consultations included; the stopped ones one click away) · **Audições** (cross-linked with Em discussão as Votações with Iniciativas: a hearing row names its law and stage, a law's footprint links to its hearings, `?ini=`) · **Registo UE** (same chart section as Entidades: one bar per organisation by declared costs or people) · **Lei do lobby** (its card says «o que vem aí»), and a landing page
built as `/financas` (an answer, a search, one card per screen with a chart from its data) (`core/sections.ts`). Pipeline: `tools/influence.mjs` → `influencia.json`, `tools/eu-register.mjs` → `registo-ue.json`,
rules in `tools/lib/influence.mjs` (tested).

| # | Feature | Status | Data ([`fontes.md`](fontes.md)) |
|---|---|---|---|
| I3 | `/leis` (in force) and `/em-discussao` (one component, route `mode`; each law's stage in `influencia.json` from `stageOf`): every law someone was heard on, its **partial legislative footprint** opened in place (`law-footprint.component`, also on `/iniciativa/:id`): opinions asked and received (with the PDF), hearings and audiences citing the law, the consultation, as one dated line. Chart: the laws by how many were heard (a bar opens its row). Search covers every name heard. `/pareceres` and `/consultas` redirect to Em discussão; a search matching the other card says «+N em …» | ✅ | Iniciativas + Atividades |
| I1–I2 | `/audicoes` and `/audiencias`: one screen, two tabs. Who spoke, by **GROUP_RULE** (fixed rule on titles/words, `hearingGroup`): Governo · Peticionários · Parlamentos e embaixadas · Organizações e pessoas. Tiles and a monthly stacked chart filter the list (`?quem= ?mes=`); everything stays listed (user, 26 Oct). Private citizens shown as Parliament publishes them (user decision, 26 Oct) | ✅ | AR Atividades (`Audicoes`, `Audiencias`) |
| I4 | Public consultations: Leis under «Consulta aberta», whose chart becomes a calendar (`consult-calendar.component`: each window, today marked, days left), closing first; the footprint's consultation step links to the official page to take part. `/consultas` redirects there (26 Oct: its rows were the same laws) | ✅ | Iniciativas (`DatainicioApreciacaoPublica`, `DatafimApreciacaoPublica`) |
| I5 | `/registo-ue`: the organisations with a Portuguese head office in the EU Transparency Register; one bar per organisation by declared costs or people (by amount only, R16), tiles open the top 10 / 50 (`?medir= ?top=`) | ✅ | EU Transparency Register XML |
| I6 | `/lei-do-lobby`: the calendar of Lei 5-A/2026 + Lei 37-A/2026 (`lobby-law.ts`), the three lists the law creates (fields, who publishes, state), what Relator shows meanwhile, what the law does not say | ✅ | Diário da República |
| I7 | **Outcome** of each law, in its footprint (`tools/lib/law-outcome.mjs`, tested): written contributions («Contributo…», spontaneous flagged), amendments with the party in their title, substitute text, quadro comparativo, final text, the plenary votes (vp-vote-bar; on `/iniciativa` the Percurso draws them, not repeated) and the diploma «Lei n.º 58/2026» with its DR link. Leis rows lead with the diploma number; «Mudaram na comissão» filter | ✅ | Iniciativas (documents, votes) + Diplomas Aprovados |
| I8 | **Watch for the law's lists**: Parliament's open-data catalogue checked on every run; a new dataset is listed on `/lei-do-lobby` and warned in the run. The RTRI and the meetings join the day they appear, with a rule of their own | ✅ watch · ⏳ data | Dados Abertos catalogue |
| I9 | **One list row (10 Nov 2026):** the seven lists (Votações, Iniciativas, Leis, Em discussão, Audições, Audiências, Registo UE) draw the same row, opened in place, with its own page ([`design.md`](design.md) §7.3). New pages: `/audicao/:id`, `/audiencia/:id`, `/organizacao/:id` (prerendered, in the sitemap). **One L3 page (10 Nov 2026):** those three and `/votacao/:id`, `/iniciativa/:id` share one skeleton (`shared/l3/`, [`design.md`](design.md) §7.9): head, four key facts, sections with an index on the left, «Ligado a» last; the Percurso draws a committee table (one row per committee vote, rapporteurs, one square per party) and says a repeated phase once. **Records without names (10 Nov 2026):** a hearing or audience whose file gives no names shows «—» (row) and «não indicado no ficheiro» (page, prerender), never an empty list; the one EU-register name that starts with «*» is kept as the register has it and only sorts without the asterisk | ✅ | `influencia.json`, `registo-ue.json` |
| D10 | Lobbying meetings, one search, with receipts: Parliament's monthly lists, the Government's quarterly lists, later each entity | ⏳ | Lei 5-A/2026 |
| D11 | "Quem já publica?": which **centrally listed** bodies (Government cabinets, Parliament's committees and groups) published on time | ⏳ | Portal do Governo, AR |
| D12 | Legislative footprint on each law's page | ⏳ | Each body's footprint publication |
| D13 | RTRI mirror: who represents whom, declared clients, revenue, public funding | ⏳ 1 Jan 2027 | RTRI |
| D14 | Timelines for newsrooms: dated facts of one organisation side by side, fixed templates, never a causal claim | 🆕 after D3 + D10 | join |

Decisions:

- **Lists, not statistics** (`produto.md` §2 rule 5): counts of what each list holds, no ranking of who was heard
  most, no charts.
- **Organisations as the file writes them, never joined by name.** The only joins are official ids: a hearing to an
  initiative by the hearing's id cited in the Iniciativas file, a committee by its code (`CmsAb` → `CmsNo`). The EU
  register's id is not a NIF: I5 does not link to Dinheiro. From 2027 the RTRI number is the key (D3, D13).
- **A request for an opinion with no opinion received** is shown as "nenhum registado", never as "did not answer".
- **Hearings list people by name when Parliament does** (Government members, officials heard by inquiry committees,
  and some private citizens who asked for an audience), as on the deputy pages (6.6). **Open decision for the user:**
  no fixed rule can tell a private person from an organisation in this free-text field.
- **EU register: personal data dropped by rule** — the "Self-employed individuals" category, addresses, phones and the
  names in `infoMembers` are never stored. Categories and interests stay in the register's own words (English).
- **D10 links a meeting to a law only through an official reference**; anything else is labelled "mesmo tema", never
  "influenced".
- Left out: AR "Reuniões e Visitas" (international meetings of Parliament, not influence); Entidade para a
  Transparência declarations (fontes.md §3: personal NIF, Cloudflare).

---

## Profissionais (paid)

**Live today: `/empresas`** (footer), the free page for companies: what they can use now and what is planned. The
packs and features below are not on it; they wait until the free product has been tested.

**One engine, many packs.** A pack is a set of tag rules plus its own landing page and weekly email, not a separate
product:

```
sources (Parliament, DR I + II, BASE, TED, PRR, PT2030, IGF, consultations, later RTRI)
  → events: one fact = one dated record with its receipt
  → tags from official keys only: CPV, INE município code, NIF, type of act, committee, keywords per pack
  → match each subscriber's profile (pack + municípios + CPV + topics)
  → send instant / daily / weekly, with one labelled AI line "o que muda para si"
```

### The packs (one at a time; the next only after the previous has paying clients)

| Order | Pack | Who pays | What triggers an alert | Data ready? | Price to test |
|---|---|---|---|---|---|
| 1 | **Fornecedores do Estado** | Companies selling to the State | New tender in your CPV and district; who won what in your sector; a competitor's contracts and EU funds | ✅ BASE announcements + TED + BASE contracts, all automatable now | €49–99 / month |
| 2 | **Construção** | Builders, developers, architects | Pack 1 for CPV 45 + PDM changes and public discussions in your municípios + licensing and construction-VAT laws | 🟡 PDM needs DR Série II (collect from now) | €49–99 / month |
| 3 | **Senhorios e AL** | Landlords, AL owners, managers | Your câmara opens a discussion on an AL rule or containment zone; rent and tax laws at every step | 🟡 DR Série II + Parliament | €9–19 / month |
| 4 | **Jurídico** | Law firms, accountants | Laws changed by area; consultation deadlines; certified copies | 🟡 DR + Parliament | €49–149 / month |
| 5 | **Jornalistas** | Newsrooms, researchers | New money or meetings for organisations you follow; timelines; data licence | 🟡 after D3 / D10 | licence |

Later packs, each only a set of tags: suppliers to municípios, energy, health and pharmacy, agriculture.

### Paid features shared by all packs

| # | Feature | Notes |
|---|---|---|
| P1 | Follow a topic, initiative, organisation, município, CPV | The engine above. Profile on the server (a profession is not a political opinion) |
| P2 | Alerts: instant / daily / weekly by email; RSS; calendar file; Slack / Teams on the top plan | – |
| P3 | Weekly pack dossier; monthly report (PDF / Word) that clients forward to their board | Generated |
| P4 | Briefing before a meeting: an organisation's or a party's record on one topic | Generated |
| P5 | Self-serve sector report: pick sector + period, generated on the spot (€99–299 one-off) | Generated |
| P6 | Consultation deadline alerts (7 and 2 days left) | Parliament + Government consultations |
| P7 | Team workspace: shared watchlists, notes and tags ("we support / oppose"), who follows what, export with receipts | Once 3 paying clients ask |
| P8 | Labelled AI: questions over the data with receipts; draft consultation response (*parecer*); compare versions | – |
| P9 | Certified copy: proof of what was published, when, unchanged (SHA-256 of the official file; our published data is in git) | Also an add-on to every pack |
| P10 | Data licence (money and influence, not votes), embeddable widgets, API when someone asks | Newsrooms, researchers |

---

## Cross-cutting

| # | Feature | Status |
|---|---|---|
| X3 | Receipt on every value (`Fact<T>` + `SourceRef`), one side panel, computed values show their arithmetic | ✅ |
| X4 | Fingerprint on every official file (URL, SHA-256, check time in each receipt). No copy of the originals is kept: the archive of originals (`tools/archive.mjs`, "Histórico" tab) was removed in Nov 2026; R2 keeps only the day's numbers (`history/<date>.json`), the full data of each day is in git | ✅ |
| X5 | Daily automatic refresh at 05:00 (`deploy-prod.yml`) | ✅ |
| X6 | SEO: canonical URLs, sitemap, a page per record ([`arquitetura.md`](arquitetura.md) design rule 20); **28 Oct 2026: every Parliament page and the 10,000 biggest companies written as HTML at build time (`tools/prerender.mjs`), plus `llms.txt`** | ✅ |
| X7 | Methodology: "Como funciona" and **Método** (28 Oct 2026: when each source is read, the main counting rules, what the data cannot say, the AI rules, errors found and fixed; `/metodologia` opens it) in `/sobre`, formulas in each receipt; Fontes lists every area's files, grouped | ✅ |
| X8 | Tests, starting with `scoring.ts` | 🆕 |
| X9 | Cookie-free analytics and a feedback link | 🆕 |
| X11 | **Accessibility pass on the list screens (10 Nov 2026, info10 WP15):** the browser smoke (`npm run smoke`) is green on every route at 390 and 1280 px (one `h1`, a `main`, no duplicate ids, every button and link named). Added: the count of Votações, Iniciativas and Orçamento is announced (`role="status"`); the phone filter sheet of Votações and Iniciativas moves focus in and back; Método tables have `th scope`. What only a person with a screen reader can judge is listed in `design.md` §12 | ✅ |
| X10 | **Temas (29 Oct 2026):** six themes and 13 sub-themes (a committee + its budget area + ministries, [`design.md`](design.md) §4.4) as **one filter on every screen** (`?tema=&sub=`, `vp-theme-pick`, carried between screens; old committee links still read), `/temas`, and `/tema/:key`: "Agora" + nine cards (Votações, Iniciativas, Quem propõe, Leis, Em discussão, Audições, Orçamento, Contratos, Quem recebe), each opening its screen inside the theme (`/tema/:key/<screen>`). Ways in: TEMAS in the menu, the theme list in Procurar, every theme chip. Screens with no official subject show the control switched off with why (Deputados, Registo UE, Categorias, Municípios, Concorrência). Still to do: Partidos and Concorrência per theme (needs a per-theme count in the daily run), following a theme (with the alerts) | ✅ |

---

## Cut

| What | Cut on | Why |
|---|---|---|
| F2 election programmes, F3 values questionnaire, F4 words vs deeds | 21 Oct 2026 | No new Parliament statistics; oparlamento.pt shows speeches; F3 had the highest bias risk |
| 1.6 / 6.7 vote explanations | 21 Oct 2026 | Only in the Diário text: parsing, not reading a field |
| 5.3 / 6.9 attendance, 6.3 deputy charts | 21 Oct 2026 | No new statistics; attendance codes have no official legend |
| 5.9 election results | dropped | Legal result is PDF only; data files are the provisional count |
| 1.12, 1.19 Adivinha, 1.29 Os teus finalistas, the old quiz | 15 Oct 2026 | Replaced by the three games; old URLs redirect to `/vota-tu` |
| Paid vote database, vote CSV / API, older legislatures | 21 Oct 2026 | oparlamento.pt gives them away |
| Aggregate "X% of visitors voted…" statistics | earlier | Political opinions are special-category data; could read as a poll (Lei 10/2000) |
| Per-entity meeting pages without an official index | 21 Oct 2026 | Would need a person to find each page |

**10 Nov 2026, as-of dates (info10 WP5):** the Parlamento, Influência and Finanças hubs now report their files to `vp-checked` like every other screen. The Finanças hub's «Dados de» line became one part per source with its own date, oldest first: `Contratos: ficheiro do Portal BASE de dd-mm-aaaa · Concursos abertos: dd-mm-aaaa · Orçamento: dd-mm-aaaa` (a missing file leaves its part out); its (i) says 2025 is the last complete year.

**10 Nov 2026, lighter screens and one lookup (info10 WP1-3, 9-11).** Fontes (`/sobre#fontes`) reads one 68 KB `data/sources.json` instead of 14 files; an initiative's summary comes from its own shard (`data/resumos/NN.json`, about 90 KB, not the 6 MB file); `/deputado/:id` loads neither `votes.json` nor `activity.json` (its `shared.json` carries each initiative's vote and committee; question links are in `perguntas-documentos.json`, loaded when a list opens); Procurar loads `parties.json` only until the reader starts typing; Seguidos fetches the company index only when a followed body has a new contract; Entidades paints from the 40 KB head and fetches the full list only on a search, a filter, «Ver mais» or the CSV. Every contract of the Agenda opens at `/contrato/:id` without `?d=` (a lookup file by the id's last two digits); the entity page's «A terminar» rows link to it. A stop check: the Finanças weekly build fails if the Categorias total and the entity accounting total differ for any year (WP7). Measured with `npm run smoke`; what is still over budget is in [`notas/auditoria.md`](notas/auditoria.md) (B16/M16).

**10 Nov 2026, Acompanhar (info10 WP6):** the Seguidos card has no dead «0» state: with no follows the whole card links to `/entidades` and says «Ainda sem seguidos» plus how to start (open a company or body page and choose «Seguir»); with follows it is unchanged (links to `/seguir`). The copy is in the third person, as `/seguir` («O que mudou no que segue?», menu «O que segue»).
