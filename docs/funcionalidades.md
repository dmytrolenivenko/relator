# Features

Agreed list of features, sub-features, and the questions each one answers.

**Rule:** every screen must answer one of these questions. If it answers none, it goes.

**Golden rule:** every number, name, link, quote and logo must be verifiable at the official source.
See [`verificabilidade.md`](verificabilidade.md). No feature ships without it.

Status: ✅ done · 🟡 partial · ❌ to do

---

## F1 · Quiz on real votes

*Wahl-O-Mat with real votes, not promises.*

Questions:
- "Which party votes the way I would?"
- "How did each party vote on this law?"
- "Why did they vote that way?"

> **2026-10-15:** `/vota-tu` is now a hub of three games (Funil, Cartas, Às cegas, in `features/vota-tu/`). The previous single quiz and its side pages (`/vota-tu/adivinha`, `/vota-tu/finalistas`, `/vota-tu/antigo`) were removed; those URLs redirect to `/vota-tu`. Rows below that describe the old quiz record what it did, not what is live.

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 1.1 | Pick themes and a period, see how many votes match, play 10 / 20 / all (most recent first) | ✅ page `/vota-tu` | Iniciativas (committee = theme) |
| 1.2 | Answer: agree / neutral / disagree / skip. Proposer and result hidden until you answer | ✅ | Iniciativas |
| 1.3 | "Count double" the questions that matter ("Importante para mim: conta a dobrar", before or after the reveal; lower-case letter in the share link) | ✅ | - |
| 1.4 | % agreement per party, no winner on a tie | ✅ all 10 groups, calculation in each receipt | Iniciativas |
| 1.5 | Per-question detail: your answer vs each party's vote | ✅ after each answer and at the end | Iniciativas |
| 1.6 | Party's vote explanation (declaração de voto) | ❌ on hold: only in the Diário text, matching it to vote and party would be parsing, not reading a field | Diário |
| 1.7 | Reproducible question selection (script, nothing by hand) | ✅ `tools/votes.mjs` → `votes.json` | Iniciativas |
| 1.8 | See results without playing: list of all votes, filters (theme, session, month, result, type, author), each party's vote, link to the official record | ✅ page `/votacoes` | Iniciativas |
| 1.9 | Toggle "Include recommendations (projetos de resolução)", off by default | ✅ | Iniciativas |
| 1.10 | "A última semana de votações": the last 12 weeks with votes as bars (Resultado / Tipo, theme filter); each part opens the list with those exact filters | ✅ top of `/votacoes` | Iniciativas |
| 1.11 | One vote on its own page, to link and share (same card and receipts as the list) | ✅ page `/votacao/:id` | Iniciativas |
| 1.12 | The first question on the home page: one tap answers it and the game goes on (`summary.json` gameFirst, same rule as the game) | 🗑️ removed 2026-10-15 with the old quiz (the home page links to `/vota-tu`) | Iniciativas |
| 1.13 | "O que é isto?" before answering: the official glossary entries (type, votação na generalidade), the full text and the Nota técnica; nothing that names the proposer | ✅ | Glossário + Iniciativas |
| 1.14 | Reveal: result stamp, proposer, every group as a tile (position, "Igual a ti", points), "O Parlamento decidiu como tu" tally; swipe on touch screens | ✅ | Iniciativas |
| 1.15 | Result: "Quão sólido é" (how many single answers would change the closest party, rule published), "Mais 10 perguntas" (10-set → 20-set, deterministic), where you agree / differ per party, the full grid, per theme (2+ answers), Government proposals counted | ✅ | Iniciativas |
| 1.16 | "Começa por ti": up to 3 themes → the proposal you'd most like to become law in each (one per author, the most recent, blind) → who proposed it and who proposes most there (all groups always shown, Government on its own row, seats beside) → the game on those themes → three lenses side by side, never added up. Optional focus on some parties (the rest dimmed, never hidden) | ✅ | Iniciativas + Informação Base |
| 1.17 | "A semana no Parlamento": every contested law vote of the 7 days up to the newest; "new since last time" from this browser only (localStorage) | ✅ | Iniciativas |
| 1.18 | Challenge: whoever opens a shared result can answer the same questions and see "N de M respostas iguais" | ✅ | - |
| 1.19 | "Adivinha": three short guessing games on 10 contested law votes each: how a party voted, approved or rejected, who proposed it (4 options: the author + 3 picked from the vote id, no draw; the type hidden until the guess) | 🗑️ removed 2026-10-15 (redirects to `/vota-tu`) | Iniciativas |
| 1.20 | "Duelo": two parties, only the votes where both have a single position and they differ; the result counts the questions closer to each (ties apart). Offered from the start page and from every result (the top two) | ✅ (`?duelo=PS,L` in the share link) | Iniciativas |
| 1.21 | In the reveal, "Votos diferentes do partido": the deputies the official line puts in another column than their group (the same wording as the vote pages) | ✅ | Iniciativas |
| 1.22 | The result as an image to share (canvas, 1080 × 1350): answered count, closest party, every group's %, and "Não é uma recomendação de voto" | ✅ | - |
| 1.23 | "Leis do Governo": only votes on the Government's bills (author «Governo») | ✅ (`so=governo`) | Iniciativas |
| 1.24 | "O que já é lei": only laws approved in the final overall vote (first-reading positions) | ✅ (`so=leis`) | Iniciativas |
| 1.25 | "Linhas vermelhas": mark deal-breakers instead of "conta a dobrar"; the result names who never voted the opposite way and who crossed which (score unchanged) | ✅ (`lv=` in the share link) | Iniciativas |
| 1.26 | "Torneio": a round of 10 → top 3 finalists → duel 1st v 2nd → winner v 3rd (a tied duel: the higher seed goes on) | ✅ | Iniciativas |
| 1.27 | "Este ou aquele": 10 blind pairs of real projetos de lei (one party author each), same theme; each party paired with the one 3 places after it, so every party is shown exactly twice; result = whose proposals you picked | ✅ | Iniciativas (activity.json) |
| 1.28 | Start page: the ten ways in three groups (Descobre quem vota como tu · Decide entre partidos · Aprende a ler o Parlamento) | ✅ `/vota-tu` | - |
| 1.29 | "Os teus finalistas": pick the 2 to 4 parties you are choosing between; 10 quick games only about them (Relâmpago, Quem votou assim?, Quem propôs?, Este ou aquele, Mais ou menos?, Passou?, Com quem vota?, Linha vermelha, Ordena, Verdadeiro ou falso), each leading to the next; the caderneta collects every game's result without adding them up. Linked from the start page and from every result (top 3, a duel's pair, a tournament's finalists) | 🗑️ removed 2026-10-15 (redirects to `/vota-tu`) | Iniciativas + activity + Informação Base |

Decisions:
- **Question text:** official title, word for word. A plain-language AI summary comes later, labelled "automatic summary", with the official title always underneath.
- **Scoring:** Wahl-O-Mat style: same = 2 points, neutral vs one side = 1, opposite = 0. Agree = for, disagree = against, neutral = abstain. Skipped questions do not count. A group that was absent, split or not in the official line gets no points and no maximum for that question (the source gives no single position). % = points ÷ (2 × questions that count), rounded. Only one "closest" party if no other has the same %; equal % keep the official order. Code: `web/src/app/core/scoring.ts`.
- **Laws only, by default:** the quiz uses bills (projetos and propostas de lei), 527 contested votes in the XVII. Projetos de resolução are recommendations without force of law (official glossary: "de cariz político") and are excluded by default, with a toggle (1.9). The list (1.8) shows everything, labelled **Law** / **Recommendation**.
- **Themes:** the theme list is the standing parliamentary committees (from the Composição de Órgãos file). Each vote's theme is the competent committee named by Parliament. No competent committee (9% of laws, 30% of everything) → **"Voted directly in plenary (no committee)"**. **No AI**, see the AI rules in [`verificabilidade.md`](verificabilidade.md).
- **Time:** the official unit is the legislature and the legislative session; the quiz uses the current legislature (most recent first); the list (1.8) filters by session and month.
- **Count double (1.3):** a marked question's points and maximum count twice (Wahl-O-Mat). In the rule (`SCORE_RULE`) and in every receipt.
- **"Começa por ti" never removes a party (1.16):** proposal counts favour big groups and the opposition, and Government bills have no party author in the file, so activity is shown, never used to drop anyone. The reader may focus on some; the rest stay, dimmed. The three lenses (proposes / proposed your pick / votes like you) are never added up: weighting them would be our choice.
- **Blind picks (1.16):** the options are real law proposals, one per author per theme (the most recent: the first row of /iniciativas filtered by that author, "Leis" and the theme), newest first, type and author hidden until the reveal. No list of "changes" written by us.
- **No claims of ours in the result:** only counts with a published rule (`SWING_RULE`, `TALLY_RULE`, per theme); no sentence about why parties vote the way they do.

## F2 · Election programmes

Questions:
- "What does each party promise on housing / health / migration?"
- "I'm worried about X: who says what?"

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 2.1 | Pick themes, see promises side by side, literal quote | ❌ | party programmes |
| 2.2 | "Write your concern" box → routes to a theme | ❌ | - (in the browser) |
| 2.3 | Link to the source + frozen copy of the programme | ❌ | party websites + Arquivo.pt |

## F3 · Values questionnaire

*The Wahl-O-Mat proper.*

Questions:
- "Which party shares my values?"
- "Where do I disagree with the party I like?"

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 3.1 | Neutral statements built from what the parties stand for | ❌ | programmes + manifestoberta |
| 3.2 | Each party's position with the quote that supports it | ❌ | programmes |
| 3.3 | % agreement + per-statement detail | ❌ | same engine as 1.4 / 1.5 |
| 3.4 | (optional) Parties answer themselves | ❌ | one email per party |

## F4 · Words vs deeds

Questions:
- "Do they vote the way they talk?"
- "They promised X: did they vote for it?"
- "They answered 'agree': what do the votes say?"

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 4.1 | Plenary speeches vs the party's vote on that initiative | ❌ | Iniciativas + Diário |
| 4.2 | Programme promises vs related votes | ❌ | F2 + F1 |
| 4.3 | Questionnaire answer vs actual votes | ❌ | F3 + F1 |

## F5 · Party profile

Questions:
- "Which parties exist, anyway?"
- "What does this party actually do in Parliament?"
- "Who are its real allies?"
- "Do its deputies show up?"
- "What did they try to change in the Budget?"
- "What do they ask the Government about?"
- "Who are these people?"

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 5.1 | What they propose: count, themes, approval rate | ✅ on the party page | Iniciativas |
| 5.2 | Closest parties, split by Government vs other initiatives | ✅ on the party page | Iniciativas |
| 5.7 | Latest initiatives; every count clickable to the list of initiatives behind it (type, theme, approved laws), each linked to its official page | ✅ on the party page | Iniciativas |
| 5.8 | How it votes: % for / against / abstention in contested votes, and on Government proposals; each colour clickable to the list of those votes. Every initiative in a list shows its first-reading vote (same data as /votacoes) | ✅ on the party page | Iniciativas |
| 5.9 | Election results (votes, %, seats) | ⏸ dropped for now: the legal result (CNE Mapa Oficial) is PDF only; the SGMAI data files are the provisional count and differ by a few hundred votes; AD (PSD + CDS-PP) has no separate figures | CNE / SGMAI |
| 5.3 | Attendance: % present, absences and reasons | ❌ | Composição de Órgãos |
| 5.4 | Budget: amendment proposals and how they voted | ❌ | Orçamento 2026 |
| 5.5 | Questions to the Government and answer rate | ➡ moved to F6.4 (signed by deputies; the party figure is the sum) | Requerimentos |
| 5.6 | Who they are | ➡ moved to F6 | Registo Biográfico |
| 5.10 | Deputies by district, each name opens the deputy page (F6) | ✅ on the party page | Informação Base |
| 5.11 | The party's week next to the others: one column per party (own initiatives, how it voted, votes with another party, new initiatives), every part clickable to its list | ✅ on the party page | Iniciativas |

Decisions (5.1, 5.2):
- **Built from the same download as `votes.json`** (`tools/votes.mjs` + `tools/lib/activity.mjs` → `activity.json`), so the party page and the vote pages never describe different files.
- **Proposals:** initiatives where the group is an author (`IniAutorGruposParlamentares`), by official type. Co-authored initiatives count for each author.
- **Approval rate (option C):** projetos de lei only, both phases side by side: first reading (voted / approved / rejected / not voted, % approved of voted) and final overall vote (voted / approved / rejected). Projetos de resolução are counted but get **no** approval rate: they are voted in several different phases ("Votação Deliberação", "Votação final"…) and a two-phase rate would misrepresent them.
- **Themes:** competent committee; none → "no competent committee named" (shown last). This is **not** "voted directly in plenary": many of these were never voted.
- **Who votes with whom:** % of contested first-reading votes (laws and resolutions) where both groups took the same position; absent / split / not in the line don't count. Split by initiatives authored by the Government vs the rest (author field, never our own label of who governs).

## F6 · Deputies

*People, not parties. The party page lists its deputies; each name opens the deputy page.*

Data: `tools/deputies-activity.mjs` (run after `parties.mjs` and `votes.mjs`) writes `data/deputados/<id>.json` per deputy plus `deputados/shared.json` (each initiative and question once: a group's deputies co-sign the same ones, so per-deputy copies were 55 MB). The `ReqTipo` code (EI/AL/AC) has no legend and is not shown.

Questions:
- "Who are these people?"
- "What did they do before, and what else do they do now?"
- "Which committees are they on?"
- "What do they ask the Government about?"

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 6.1 | List `/deputados`: every current deputy, grouped by party (same order as the home page), with district and status | ✅ | Informação Base |
| 6.2 | Deputy page `/deputado/:id`: every field of the official biography, with the official page's own headings | ✅ | Registo Biográfico |
| 6.3 | Charts, grouped by party only: sex, and any other field the source gives in a form that can be counted without our own grouping | ❌ | Registo Biográfico |
| 6.4 | Questions to the Government, each with recipients and answer dates; "com resposta" = at least one recipient answered; questions not yet in the Requerimentos file are labelled so | ✅ deputy page | Perguntas e Requerimentos + Atividade dos Deputados |
| 6.5 | Votes where the deputy is named voting differently from their group, with the official vote line; matched by exact parliamentary name + group, never fuzzy | ✅ deputy page | Iniciativas (`votes.json`) + Atividade dos Deputados |
| 6.6 | "O que faz no Parlamento": counts + clickable lists of initiatives signed (with their vote), plenary speeches (linked to the Diário page), rapporteur roles, hearings, votos, official trips | ✅ deputy page | Atividade dos Deputados |
| 6.7 | Declarações de voto as the deputy's own speeches (Intev with type "Declaração de voto") could feed F1.6 without parsing the Diário | 💡 to discuss | Atividade dos Deputados |
| 6.8 | "Os mais ativos": one bar per efetivo deputy for each activity count (initiatives, questions, speeches…), the top 10 and those with 0 clickable to the list | ✅ on `/deputados` | Atividade dos Deputados |
| 6.9 | Attendance (was 5.3, listed as a second 6.6 before) | ❌ blocked on the absence-code legend | Composição de Órgãos |

Decisions (6.1, 6.2):
- **Who is listed:** the same rule as the party page seats: current status starting with "Efetivo". Built in the same run as `parties.json` (`tools/parties.mjs` + `tools/lib/deputies.mjs` → `deputies.json`), from the same Informação Base download, so the two pages never disagree.
- **No grouping of our own.** Grouped by party only. Profession, education, roles are shown word for word, never put into categories.
- **Headings are the official page's own:** "Nome completo", "Data de nascimento", "Profissão", "Habilitações literárias", "Cargos que desempenha" (`FunAntiga = N`), "Cargos exercidos" (`FunAntiga = S`), "Títulos académicos e científicos", "Condecorações e Louvores", "Obras Publicadas", "Comissões Parlamentares a que pertence". The N / S split was checked against the official biography page.
- **Coded fields without a legend are not shown:** `HabTipoId` (education level) and `HabEstado` in the file are codes with no legend. The official page writes "Doutoramento em Finanças" where the file only says "Finanças"; we show "Finanças" and link the official page. Level charts wait for an official legend.
- **Sex:** shown as the file writes it (`CadSexo`: M / F). The official biography page does not show it.
- **Missing field** → "A fonte não indica", never a guess.
- **Not in the source:** nationality, place of birth, photo (the official photo exists at a stable URL; adding it means keeping a copy and hash per person, left for later).
- **No rankings of people.** Official order or alphabetical; numbers without a podium.

## F7 · Initiatives

*Everything Parliament receives, not only what reaches a vote.*

Questions:
- "What has been proposed lately, and by whom?"
- "What happens to the laws that are proposed?"

| # | Sub-feature | Status | Data |
|---|---|---|---|
| 7.1 | List of every initiative in the official file, any author, filterable | ✅ page `/iniciativas` | Iniciativas |
| 7.2 | "O que acontece às leis propostas": laws entered per week or month, and their first-reading result so far (aprovadas / rejeitadas / sem votação); every part opens the list | ✅ top of `/iniciativas` | Iniciativas |
| 7.3 | One initiative on its own page, to link and share | ✅ page `/iniciativa/:id` | Iniciativas |

## Later / maybe

- **Follow a law:** from filing to becoming law. "Did this become law?" (Iniciativas + Diplomas)
- **Aggregate statistics:** needs a backend
- **Upcoming votes:** "What are they voting next week?" (Agenda)

## Cross-cutting

Status: glossary ✅ · search ✅ · archive history ✅ · automatic refresh ✅ · methodology 🟡 (in `/sobre`) · tests ❌

- **Hover explanations (glossary)** ✅ (`vp-term`): terms like *generalidade*, *plenário*, *projeto de resolução*
  are underlined; on hover (or tap, on mobile) the **official** definition appears, word for
  word, from the [Assembleia da República Glossary](https://www.parlamento.pt/Paginas/Glossario.aspx)
  (126 terms), with a link. Read automatically by `tools/glossary.mjs`, with a receipt. Terms not in the official
  glossary get no explanation until there is an official source (e.g. the Regimento). Later: a simple AI sentence,
  labelled, with the official text underneath.
- **How Parliament works:** link to the official guide
  ([PDF](https://www.parlamento.pt/ArquivoDocumentacao/Documents/Como-funciona-o-Parlamento.pdf)).
- **Search** ✅ page `/procurar`: one box for parties, deputies and votes (official title or number, e.g. "761/XVII"); matches the official text only, newest vote first.
- **Archive history** ✅ page "Histórico": every file in the permanent archive, by the day it entered it, then by source (`tools/archive.mjs` → `archive.json`).
- Methodology page: sources, formulas, selection rules, attendance codes. 🟡 "Como funciona" lives in `/sobre`; formulas sit in each receipt.
- **Automatic data refresh** ✅: daily at 05:00 (`.github/workflows/deploy-prod.yml`), a scheduled pipeline, not a backend.
- Tests, starting with scoring ❌ (no test files yet)

## Build order

Done: F5 (except 5.3 / 5.4), F1 (except 1.6), F6 (except 6.3 / 6.9), F7.

Next: 6.3 → scoring tests → discuss 6.7 and 5.4 → F4.1 → F2 → F3 → F4.2 / 4.3

Verified data sources: [`ar-data-map.html`](ar-data-map.html).
