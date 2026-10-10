# Relator.pt

Helps a citizen see which party they are closest to, by comparing what they think with **what the parties actually did** in Parliament, not with what they promised.

The voting record of the Assembleia da República is public. That is where everything comes from.

> This is not a voting recommendation. It is a count.

**Golden rule: everything is verifiable.** Every number, name, link and quote on the site has a `fonte` (source) button that shows the official file it came from, the field read, the rule applied, the file's SHA-256 fingerprint and a link to the official site. Nothing is typed by hand. See [`docs/verificabilidade.md`](docs/verificabilidade.md).

---

## Status (6 Oct 2026)

| Area | State |
|---|---|
| Party list and party pages | ✅ Live in the app, every value with a receipt. Party page now also shows what the group proposes (F5.1) and who it votes with (F5.2) |
| Receipts / provenance system | ✅ Live (`fonte` chip, receipt panel, `/dados` sources page) |
| Vote dataset (`votes.json`) | ✅ Built by `tools/votes.mjs`: all 10 parties, 15 themes, 1,171 first-reading votes |
| Vote list with filters (F1.8) | ✅ Live at `/votacoes`: grouped by month, filters, each party's vote, dissenting deputies, official vote line in every receipt |
| Glossary pop-ups | ✅ Official AR glossary (129 terms, every paragraph and "V." cross-reference), word for word, on hover / tap |
| "Vota tu" game (F1.1, F1.2, F1.4, F1.5, F1.9) | ✅ Live at `/vota-tu`: themes + period, 10 / 20 / all, proposer and result hidden until you answer, all 10 groups scored, calculation in every receipt. Questions picked at equal intervals over the period (no draw). Not yet: "count double" (F1.3), vote explanations (F1.6) |
| Programmes, values quiz, words vs deeds | ❌ Not started |
| Paid monitoring product | 💡 Strategy defined, not started. See [`docs/estrategia-negocio.md`](docs/estrategia-negocio.md) |
| Trust audit | ✅ Regular check, findings and status in [`docs/auditoria.md`](docs/auditoria.md) |
| Tests, git history | ❌ None yet |

---

## What is built

### The app (`web/`, Angular 18, standalone, static)

| Route | Screen | Data |
|---|---|---|
| `/` | **Parties:** hemicycle of the seats counted, parties in Parliament, parties registered without seats | `data/parties.json` |
| `/partido/:slug` | **Party page:** official name, logo, seats, parliamentary leader, deputies by electoral district (each linked to the official biography); initiatives by type, projetos de lei approved at first reading and final overall vote, themes; % of votes in the same direction as each other group, split by Government proposals | `data/parties.json`, `data/activity.json` |
| `/vota-tu` | **Vota tu:** pick themes and a period, answer 10 / 20 / all votes (official title as the question), see each group's vote after each answer, then % agreement per group and the per-question breakdown | `data/votes.json` |
| `/votacoes` | **Votações:** every first-reading vote, newest first, grouped by month; projetos and propostas de lei / projetos de resolução / all; filters by theme, month, result, proposer, unanimity and title; the official description and notes of each vote, each party's position, named deputies, links to the official page, full text and technical note | `data/votes.json` |
| `/votacao/:id` | **One vote:** the same card as on /votacoes on its own page, so it can be linked and shared; parties listed by column of the official line (A favor / Contra / Abstenção …), never by colour alone | `data/votes.json` |
| `/procurar` | **Search:** parties (code or name), deputies (name) and votes (official title or number), accent-insensitive; links to /votacoes?q= for the full list | `parties.json`, `deputies.json`, `votes.json` |
| `/dados` | **Sources:** every official file used, with URL, size, download time, SHA-256, and how to verify it | `sources[]` in each JSON |

Every value on screen has a receipt (`Fact<T>` + `SourceRef`), opened from the `fonte` chip into a single side panel that works the same on phone and desktop. A card with several values has one chip that lists them all; computed values (e.g. "24 − 10 = 14") show the calculation. Parliamentary terms carry the official glossary definition (`<vp-term>`).

Receipts are keyed by dataset **and exact bytes** (`ar-base:da13f3f1e596`), and each raw copy is named by its fingerprint, so files built at different moments never stand in for each other.

### The data pipeline (`tools/`, Node, runs at build time)

| Script | Output | What it does |
|---|---|---|
| `lib/official.mjs` | - | Shared: finds the current legislature on parlamento.pt (never hard-coded), downloads with retry, keeps an untouched copy in `data/raw/` named by its fingerprint, records the receipt (URL, SHA-256, bytes, time) and keys every `source` reference to it |
| `parties.mjs` | `data/parties.json` + `data/logos/` | Joins the Tribunal Constitucional party register with Parliament's groups, deputies and leaders. Every value is `{ value, src }` |
| `votes.mjs` | `data/votes.json`, `data/activity.json` | Every first-reading ("na generalidade") plenary vote of the legislature: official title word for word, competent committee as theme, each group's position, split groups, dissenting deputies, final vote, links to the official page and technical note. An initiative the rules cannot read (no phases yet, no author, a vote result other than Aprovado / Rejeitado, a vote-line token it does not know…) is left out with an `unreadable` flag; more than 1% of them (min 10) stops the run. From the same download, `lib/activity.mjs` writes each group's initiatives, law approval and agreement with the other groups |
| `glossary.mjs` | `data/glossary.json` | The Assembleia da República's official glossary, definitions copied word for word. Stops if fewer than 100 definitions parse |

Current numbers (XVII Legislature, official files of 2 Oct 2026): **1,171** first-reading vote records, **567** on laws, **544** contested laws counted once (497 with an official theme, 194 with a technical note), **10** parties in the AR group list, **15** standing committees as themes, **24** registered parties, **229** seats with a current status in the file (2 deputies have none, shown as such), **129** glossary terms. These are printed by the scripts on every run.

How a vote line is read (the rule is also in every receipt): a party's position is the column where its acronym appears **without** a number; `5-PSD` in another column means 5 PSD deputies are listed there, and named deputies (`Name (PARTY)`) are shown in the column where they appear. When an acronym appears bare in two columns the line gives no single position: it is shown as "em mais de uma coluna", never as "dividido" (4 votes in XVII, each with another party missing from the line).

Where the source contradicts itself or repeats itself, both are shown as they are: a vote flagged `unanime` whose line shows different positions (1 in XVII) is flagged and left out of scoring; a joint vote recorded under several initiatives (5 in XVII) is linked and counted once.

---

## What comes next

Build order (details in [`docs/funcionalidades.md`](docs/funcionalidades.md)):

1. **"Vota tu", part 2:** "count double" (F1.3). Vote explanations (F1.6) are on hold: they exist only in the Diário text.
2. **Party profile, part 3** (F5): Budget amendments (5.4), questions to the Government (5.5), who they are (5.6). Attendance (5.3) waits for the official legend of the status codes.
3. **Words vs deeds** (F4.1): plenary speeches vs the party's vote.
4. **Programmes** (F2) and **values questionnaire** (F3). Note: the Manifesto Project (MARPOR) forbids redistributing its data without written permission, so F3 cannot simply republish their coding.
5. **Deputy statistics** (F6): age, gender, education, professions, activity, from official data only. Attendance is blocked until Parliament's legend for the attendance codes is found.

Also pending: tests (the scoring was checked against the real data with a one-off script, no test runner yet), first commit, scheduled data refresh (the pipeline is fully automatic but nothing runs it on a schedule yet), deploy.

### The four core ideas

| # | Feature | Source | Bias risk |
|---|---|---|---|
| 1 | **Vote comparison:** vote on real laws, see which parties voted the same | parlamento.pt open data | Low: the score comes from recorded votes, never from wording |
| 2 | **Programme comparison:** pick themes, see each party's promises side by side, quoted word for word | party programmes | Low if quotes are literal |
| 3 | **Values questionnaire:** ideological statements vs party positions | academic coding of programmes | **High** |
| 4 | **Words vs deeds:** what they promised or said vs how they voted | 1 + 2 + 3 + Diário | **High**, and the most original: nobody in Portugal publishes it |

---

## Where this is going: free civic site + paid monitoring

The civic site stays **free and neutral**. The same data pipeline also feeds a **separate paid product** for organisations that must follow Parliament: public-affairs firms, sector associations, law firms, unions and newsrooms. The model to copy is Parallel Parliament (UK).

The timing comes from the new lobbying law (Lei 5-A/2026): public bodies publish their meetings with interest representatives since July 2026, and the transparency register opens on 1 Jan 2027.

```
                 tools/  (one engine)
     votes, initiative events, consultations, meetings
                 + receipts (source, SHA-256)
                              │
            ┌─────────────────┴─────────────────┐
            ▼                                   ▼
   Civic site (free)                    B2B product (paid, own brand)
   - parties, quiz                      - weekly digest by topic
   - vote list                          - public-consultation deadline alerts
   - sources                            - real-time alerts, saved filters
   static, no backend                   - lobbying meetings tracker, CSV/API
                                        small backend: clients, topics, billing
```

- **Phase 1:** an email service, not an app. Landing page, clients table, weekly Azure Function that sends each client a digest of their topics.
- **Phase 2:** login, alerts, dashboards and API, only once paying clients ask for them.
- Plans: €29 / €149 / €349 per month. Target: 5 paying clients before 1 Jan 2027.

Full analysis (competitors, pricing, customers, risks, 90-day plan): [`docs/estrategia-negocio.md`](docs/estrategia-negocio.md).

---

## Architecture

The civic site has no backend, on purpose:

- the data is **the same for everyone**
- nothing is written by visitors
- the scoring formula is **meant to be public**

A server in front of static files would add a deploy target, CORS and latency, for nothing. The real "backend" is `tools/`: it runs at build time, not in production.

```
relator/
  tools/
    lib/official.mjs                download + receipt, shared
    parties.mjs                     -> web/public/data/parties.json, logos/
    votes.mjs                       -> web/public/data/votes.json, activity.json
    lib/activity.mjs                party activity (F5.1, F5.2), same download as votes
    glossary.mjs                    -> web/public/data/glossary.json
  web/                              Angular 18 (standalone)
    public/data/                    generated data, served as static files
    public/data/raw/                exact copies of the official files, named by fingerprint (published, not committed)
    src/app/core/
      models/                       Fact<T>, SourceRef, party, vote and glossary types
      provenance/                   fonte chip, receipt panel, receipts service, party receipts
      glossary/                     <vp-term> pop-up + glossary service
      scoring.ts                    "Vota tu" scoring (pure): answers + official positions -> % per group
    src/app/features/
      parties/  party/  game/  votes/  sources/
  docs/                             features, verifiability rules, data map, business strategy
```

A backend is only needed for:
- **aggregate statistics** (*"63% of visitors would have rejected the Budget"*): one endpoint that increments anonymous counters. Political opinions are special-category data (GDPR, art. 9): never store one person's set of answers.
- **the paid product** (clients, topics, billing), kept separate from the civic site.

---

## Design rules

The site must look the same everywhere. These rules come first; a new page or component follows them.

1. **Same element, same look, everywhere.** A shared look is one class in `web/src/styles.css`, never re-styled
   inside a component. A new kind of element: add its class there and a line here.
2. **Colours:** white surface, deep-green ink (`--ink`), thin lines (`--line`). Green (`--green`) means "you can
   click this". Information you can't click sits on the tint (`--band`), with no border.
3. **Clickable controls** (buttons, filters, toggles): white, with a border and green text.
4. **List rows** (votes, initiatives, activity): one row everywhere, `.items` — a meta line (`.item-meta`: type ·
   number · date · theme, sources on the right), the title (`.item-title`: ink, semibold, 15px; green and underlined
   on hover), the result and who proposed it (`.item-line`), each party's position, the links (`.item-links`). Rows
   are split by a thin rule, never boxed. A vote row is `vp-vote-card` (compact outside /votacoes), an initiative row
   `vp-initiative-card`. Votes and initiatives work the same way: the title opens our own page (`/votacao/:id`,
   `/iniciativa/:id`), the official page is the "Página oficial ↗" link, and every row has "Copiar ligação".
5. **External links** open in a new tab and end with ↗, plus the hidden text "(página oficial, abre noutro separador)".
6. **Vote colours** (`--pos-f` green, `--pos-c` red, `--pos-a` grey) are for positions and results (`.result`) only,
   and are always written in words too, never colour alone. **Party colours** (`party-colors.ts`, "cores
   indicativas") mark parties only: a party named next to data is a `.ptag` (colour dot + code). The two never mix.
7. **No emoji or icon glyphs** in buttons and labels: plain text.
8. **Form fields** (`select`, `input`) are styled once, in `styles.css`.
9. **New pages** reuse the existing components and go in the header menu. Every page uses the full width; long
   paragraphs keep ~70 characters per line.
10. **Our own text:** pt-PT (AO90), dates as DD-MM-YYYY. Official text stays exactly as the source writes it.
11. **Long official text is folded, never cut or reshaped.** A title over ~200 characters shows 3 lines
    (`.clamp-3`) and a "Mostrar tudo" toggle (`.clamp-toggle`), shown only when the screen really hides text
    (`ClampDirective`). No splitting on ";" or shortening: the words stay the source's.
12. **Long lists get filters, not new pages.** Over 10 rows: a search box and the list's own filters, options in
    the file's own words with their counts, and "N de M" when filtered. A page's filter panel is a `.panel`: the
    search on top, then the filters in named groups (`.group-label`).
13. **Pick one of a few options** (a party, "Ordenar por"): `.choice` buttons, the chosen one `.on`. On a phone,
    where the buttons would wrap, the same options in the site's dropdown (`vp-pick`, `.drop`).
14. **Ranked lists** (parties, deputies by one number): `.rank-list` rows — position, who, a bar, the value.
    Ties share a position; a missing value goes last as "—", never 0. Ranked bars without a position (themes):
    `.hbars` — the name, a bar, the value; on a phone the name sits above the bar.
15. **Section headings:** `.section-head` — the title, a thin rule under it, the sources on the right edge. No
    glossary term inside a heading.
16. **Switching what a section shows:** underline tabs (`.view-tabs`, or `vp-switch`, which becomes a dropdown on
    a phone). Bordered buttons only narrow a list (rule 13).
17. **Key numbers:** `.strip` — big number, short label, sources; thin rules between the cells; 2 × 2 on a phone.
18. **Boxes only where they mean something:** the filter panel, an opened list, a pop-up (`.panel`). Everything
    else sits on the page, separated by headings and thin rules.
20. **SEO: consider it in every change.** Google indexes this site page by page, so anything people may search for
    (a vote, an initiative, a party, a deputy) gets its own page with an address that can be shared, a title that names
    it and a description (`pageTitle`), and the site's lists link to those pages. A new kind of record gets a page
    the same way; a page is not removed once its address may have been shared. No server rendering for now (a data app,
    kept simple): the pages must work for a crawler that runs the JavaScript.
19. **Weekly charts** (Votações, Iniciativas, Partidos): `.wk-*` — vertical bars, rounded tops, the newest column
    darker; on a phone every other date.

## Running

```bash
# data (downloads the official files, ~250 MB); each script stops with an error if a source changed format
npm run data
#   = node tools/run.mjs      every data script into .data-next/; web/public/data is replaced only if all passed
#   + node tools/archive.mjs  permanent copy of every official file in the R2 archive (needs the R2 keys)
# A script run on its own (node tools/parties.mjs) writes straight to web/public/data: fine to debug, not to publish.

# app
cd web
npm install
npm start          # http://localhost:4200
```

## Data

Sources:
- [Assembleia da República, Dados Abertos](https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx): Iniciativas, Informação Base, Composição de Órgãos. Free reuse with attribution.
- [Assembleia da República, Glossário](https://www.parlamento.pt/Paginas/Glossario.aspx): official definitions of parliamentary terms.
- [Tribunal Constitucional, party register](https://www.tribunalconstitucional.pt/tc/partidos.html): every legally registered party, official name, logo, registration date.

What the 18 parliament datasets contain and which ones matter: [`docs/ar-data-map.html`](docs/ar-data-map.html).

Selection rules, published on purpose:

1. only **"na generalidade"** votes (first reading: the vote on whether Parliament wants the law at all)
2. projetos and propostas de lei by default; projetos de resolução behind a toggle (labelled with the official initiative type, never "law" or "recommendation")
3. not flagged `unanime` in the official file; a joint vote recorded under several initiatives is asked once
4. theme = the committee Parliament most recently marked as competent by the date of the vote, with its official name; none → "Nenhuma comissão marcada como competente"
5. the question is the official title, word for word, with the vote's own official description and notes next to it; any plain-language summary is labelled as automatic and shown with the official title
6. questions are picked at equal intervals over the chosen period, newest first, with no draw: the same choices always give the same questions

Not included: plenary votes of other phases (final overall vote, especialidade), and projetos de resolução voted only in the "Votação Deliberação" phase.

## Honest notes

- A vote is not always a conviction: there is party discipline and procedural tactics. Where a party explained its vote, that explanation should be shown.
- Only parties in Parliament's group list can be scored.
- Renamed from "Vota Patriota" to Relator.pt (2026-10-02) for a neutral brand.

## Documents

- [`docs/funcionalidades.md`](docs/funcionalidades.md): full feature list, status and build order
- [`docs/verificabilidade.md`](docs/verificabilidade.md): verifiability and AI rules
- [`docs/ar-data-map.html`](docs/ar-data-map.html): map of the parliament open datasets
- [`docs/estrategia-negocio.md`](docs/estrategia-negocio.md): business strategy, competitors, technical review
