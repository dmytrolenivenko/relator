# Relator.pt: how it is built

How the parts fit, today and once the paid side exists. **What Relator is:** [`produto.md`](produto.md). **What it
does:** [`funcionalidades.md`](funcionalidades.md). **Where the data comes from:** [`fontes.md`](fontes.md). **How
every value is proved:** [`verificabilidade.md`](verificabilidade.md).

Updated 22 Oct 2026. Sections 1–3 describe what runs today. Sections 4–9 are the **proposed** backend for alerts,
emails, SMS, notifications and subscriptions: nothing there is built yet, and section 10 lists the decisions still open.

---

## 1. The whole picture

```
                       official sources (fontes.md)
                                  │
                    tools/  pipeline, daily at 08:17 UTC     ← the only thing that reads sources
          download → receipt (URL, SHA-256, check time) → fixed-rule parse
                                  │
              ┌───────────────────┼─────────────────────────┐
              ▼                   ▼                         ▼
     web/public/data/*.json   events/*.ndjson (R2)     history/<date>.json (R2, locked)
              │                   │
              ▼                   ▼
   relator.pt  (Angular,      engine/  (Worker: cron + queues)      app/  (Next.js)
   static, Cloudflare)        match → deliveries → send             accounts, profiles,
   Parlamento · Dinheiro ·     email · SMS · push · Slack           packs, billing, API
   Influência · Profissionais      │                                     │
                                   └──────────── Postgres ───────────────┘
```

Three rules hold across all of it:

1. **One producer.** Only `tools/` reads official sources. The site, the engine and the app read what `tools/`
   wrote, never a source directly. A receipt therefore always points to a file the pipeline fetched and fingerprinted.
2. **The civic site stays static.** The data is the same for everyone, visitors write nothing, the scoring is meant to
   be public. A server in front of it would add latency and a deploy target for nothing.
3. **Nothing by hand** ([`produto.md` §2](produto.md#2-rules-for-every-feature)). Every job is scheduled; a source
   changing shape stops the run, it is never patched by a person.

---

## 2. Today: the pipeline (`tools/`, Node, runs at build time)

| Script | Output | What it does |
|---|---|---|
| `run.mjs` | `.data-next/` → `web/public/data/` | Runs every data script into staging and swaps it in. A step that fails, for any reason, keeps its published outputs (`outputs`) and turns the job red after the deploy; a source read from its last copy is a warning until that copy is over 7 days old, unless the same job downloaded that copy less than 2 hours earlier (its first pass: `deploy-prod.yml`, data job, asks again after 10 minutes), which counts as today's data. Only a required step with no published copy, or the cross-file checks, stop the run; the job then deploys the code with the committed data |
| `lib/official.mjs` | – | Finds the current legislature on parlamento.pt (never hard-coded), downloads with retry (a refused or timed-out connection, 403/408/429/5xx, or parlamento.pt's "Caminho não encontrado" outage page after every retry = "unreachable", exit 4; a host that refused everything is not asked again for 3 min). An unreachable source falls back to the copy the published data cites (`fetchOrKept`: only from local raw/, checked by SHA-256), the same copy for every script of the run; on CI there is no raw/, so the step fails and run.mjs keeps its published data. Keeps an untouched copy named by its fingerprint, records the receipt and keys every `source` reference to it |
| `parties.mjs` | `parties.json`, `logos/` | Tribunal Constitucional party register joined with Parliament's groups, deputies and leaders |
| `votes.mjs` (+ `lib/activity.mjs`, `lib/stages.mjs`, `lib/initiative-links.mjs`) | `votes.json`, `activity.json`, `percurso.json` | Every first-reading vote; each group's initiatives, approval and agreement; each initiative's stage (short form on every vote and initiative) and its whole route (`percurso.json`, ~105 KB gzipped, read only by `/iniciativa/:id` and `/votacao/:id`: plenary and committee votes, rapporteurs, joint initiatives). Committee votes live only there: votes.json and activity.json never read them. A committee vote line with a code we do not know: shown without positions, one `unreadable` flag. Initiatives the rules cannot read are left out with `unreadable`; over 1% (min 10) stops the run. A phase name the stage rule does not know: one `unreadable` flag per name, the phase shown without a stage |
| `deputies-activity.mjs` | `deputados/<id>.json`, `deputados/shared.json` (2.6 MB: also each initiative's vote and committee, copied from `votes.json` / `activity.json` of the run, `lib/deputies-shared.mjs`), `deputados/perguntas-documentos.json` | Each deputy's initiatives, questions, speeches, roles; the deputy page needs neither `votes.json` nor `activity.json` |
| `glossary.mjs` | `glossary.json` | The official AR glossary, word for word; stops under 100 definitions |
| `primeira-vez.mjs` (+ `lib/primeira-vez.mjs`) | `primeira-vez.json` | First-vote facts and swipe cards from the CNE FAQ and the Portal do Eleitor, question and answer word for word; the numbers come from a fixed rule per fact. Read by the explainer's Part 4 (its clock, candles and calendar are drawn from it) and by the «Posso votar?» game. Optional step; a changed page stops it and the last good file stays. CNE asks for 10 s between requests (`lib/official.mjs`) |
| `influence.mjs` (+ `lib/influence.mjs`) | `influencia.json` | Influência: committee hearings and audiences (AR Atividades), opinions requested and received and public consultations (Iniciativas); joined only on official ids; optional step, over 20 unreadable records stops it |
| `eu-register.mjs` (+ `lib/influence.mjs`) | `registo-ue.json` | The EU Transparency Register's Portuguese organisations; individuals and personal fields dropped by rule; optional step, stops under 150 rows or on a count mismatch |
| `budget.mjs` | `budget.json` | State Budget: Entidade Orçamental files and Parliament's amendments |
| `derived.mjs` (+ `lib/base.mjs`, `barometro.mjs`, `entities.mjs`, `agenda.mjs`) | `web/public/derived/` (not committed) | Barómetro figures, 20 003 company and body pages, the Agenda de contratos, built from the Portal BASE zips (contracts 2022–26 and their modifications) with a receipt on every number; refreshed weekly, on the first run of each Monday (UTC). (`contracts.mjs` and its `contratos/<ano>.json` year totals were retired on 1 Nov 2026: nothing on the site read them; the history's year totals come from `derived/categorias.json`); the Raio-X do município is built too (SIOE export, on by default; `VP_SIOE=0` switches it off; the DGAEP licence answer is not awaited, user 22 Oct 2026) |
| `resumos.mjs` (+ `lib/resumos.mjs`) | `resumos.json` | **Since 2026-11-18: no AI call** (Haiku off): registers each new official text (link, SHA-256, pages, receipt) for the Gemini explanation job and keeps the older summaries. Before that, E3: plain-language summaries of the official text of every initiative with a published text (laws, resolutions, deliberations, inquiries, reviews), by `claude-haiku-5-5` over the PDF with citations on; each sentence carries the PDF page the model cited. One call per initiative with a text and no summary (prompt r11) and the answer is published as the summary: no content checks, no review, no attempt counter. An answer cut off or empty is not stored and the next run asks again. Daily caps: 300 texts, 3 USD, 25 minutes; over 100 pages = not summarised. Incremental: an unchanged link is never downloaded again, a replaced or vanished link removes its summary. Optional step, last in the run, the only one that gets `ANTHROPIC_RELATOR_API_KEY`; no key, credit or service = a warning. No batch mode: a first fill spreads over the daily runs under the caps. Choice of model and prompt: [`arquivo/ai-bakeoff.md`](arquivo/ai-bakeoff.md) |
| `explicacoes.mjs` (+ `lib/explicacoes.mjs`; not in `run.mjs`) | `web/public/ia/explicacoes.json` (built by `publish`, never committed, outside `data/`) | E3b: the explanation package of every initiative, the Vota tu pool included since 23 Nov 2026 (simple title, card text, six sections), Gemini write → check → fix with no human review; `run` in deploy step 8b, `publish` (no AI call) in steps 6c and 8b; see «AI texts about a law» below |
| `ideias-atos.mjs` | `ideias-atos.json` | The law proposals read by «O que defendem» (first made for the game «Diz e faz», retired 24 Nov 2026) (every projeto and proposta de lei with authors, committee, title, number, date and outcome), read from `votes.json` of the same run so the game does not load its 4.7 MB; nothing is attributed to a party here |
| `candidaturas.mjs` | `candidaturas.json` | The lists of the 2025 ballot and the parliamentary groups each became (AD = PSD + CDS-PP; PCP ran as CDU; the coalition had another name in the Açores). No download: reads `tools/frozen/eleicoes/ar-2025.json`, kept by hand once per election next to the official map it was read from (sha256 checked), and `votes.json`; stops when a group of the vote line belongs to no candidacy or to two, or when `tools/programas/sources.json` disagrees about who ran together. The games read it through `core/data/candidaturas.service.ts` and `vota-tu/candidaturas.ts` (pure); without the file every group is its own candidacy |
| `programas/game-cards.mjs` (by hand, with the frozen programmes) | `web/public/programas/ideias-frases.json` | Programme quote cards, read by the dossier of «O teu percurso» (first made for «Diz e faz», retired 24 Nov 2026), made from `tools/frozen/programas/*.json`; outside `web/public/data/`, which `run.mjs` replaces whole |
| `worker/index.mjs` | `POST /api/event`, `POST /api/feedback` | The only server code: counts of what is read (name, path, day) and feedback lines, redacted, in Analytics Engine; no IP, no cookies; only `/api/*` runs it |
| `worker/follow.mjs` + `mail.mjs`, `digest.mjs`, `dispatch.mjs`, `webhook.mjs` (built 24-12-2026, not live yet) | `POST /api/subscribe`, `confirm`, `eu`, `follow`, `unsubscribe`, `delete`, `resend-link`; `dispatch` (the data run, with a secret) and the 14:00 UTC cron; `email-events` (Resend's signed bounces) | The email alerts of «Seguir» (`ToDo/plano-seguir-email.md`): D1 `relator-avisos` (`worker/migrations/`) keeps the email, the list (codes and ids), consent and sending dates; tokens only as SHA-256; parties only with the separate consent; Resend (EU) sends |
| `events.mjs` (+ `lib/events.mjs`; not in `run.mjs`) | `events/<day>.json`, `events/index.json` | «Seguir»: what changed in the Parliament data since the copy in git (new initiative, route ended, stage moved, new plenary vote, each party's votes of the day), the last 90 days, no personal data; run by the PROD data job after the data and committed with it. Read by `/seguir` (`core/data/events.service.ts`, `core/reader/follow-rules.ts`) |
| `summary.mjs`, `history.mjs`, `sitemap.mjs`, `check-flags.mjs` | `summary.json`, `history.json`, `sitemap.xml` | Home numbers, the day's numbers in R2 (`history/<date>.json`, locked; the full data of each day is in git) and the list of saved days, the sitemap, data flags |
| `lib/health.mjs` | – | Numbers that only fall when a parser broke (records read, share of changes joined, share with a documents link…). `run.mjs` measures each passed step against the published copy; a fall over 30% keeps the published file like a failed step. Not for steps with their own flags (parties, votes, glossary, deputies); `accept_data_drop` accepts a fall |
| `change-report.mjs` (+ `lib/shape.mjs`) | `.data-changes.md` (not published) | When a step fails or its numbers fell: the step's last error lines (long quoted text cut) and what changed in the shape of each official file it reads against the last copy (field kinds, masked value patterns, emptier fields, new or gone fields; never the values). In the report job's log and the run summary |

**The explainer's first data load.** Parts 1 to 3 are static scripts. Part 4 (`explicador/4-voto.html`) is the first that reads a data file before it builds (`loadFacts` and `window.DEFER_BOOT` in `explicador/engine.js`); with no readable file it shows its no-data ending and guesses nothing.

**Dependencies.** Until 28 Oct 2026 the pipeline had none (Node built-ins only). It now has one: `@anthropic-ai/sdk`,
pinned to an exact version in the root `package.json`/`package-lock.json`, installed in CI with `npm ci --ignore-scripts`
(no package's install script ever runs), and imported only by `resumos.mjs`. The tests do not load it.

Receipts are keyed by dataset **and exact bytes** (`ar-base:da13f3f1e596`), and each raw copy is named by its
fingerprint, so files built at different moments never stand in for each other.

Deploy: `deploy-master.yml` uploads a preview version from `master` (test, `noindex`); `deploy-prod.yml` runs the
pipeline daily at 08:17 UTC and deploys `release` to relator.pt (Cloudflare Workers, static assets, SPA fallback,
`wrangler.jsonc`).

**No self-healing.** An AI bot that tried to fix a broken parser on its own (built 9 Nov 2026) was removed on 12 Nov 2026: it cost
money and fixed nothing. When a step fails, the job keeps yesterday's data, deploys, and then fails loudly (the report job); a person
fixes the parser.

**January.** `concursos.mjs` reads the previous year's file too until day 182. The new year's file appears some days into January:
while it is missing or empty during the first `TENDERS_NEW_YEAR_GRACE_DAYS` (31) days, that is a warning and the previous year's file is
read alone, not a failed step (and not the bot's attempt). A missing previous-year file still stops the step.

---

## 3. Today: the civic site (`web/`, Angular 18, standalone, static)

```
web/src/app/
  core/            what every screen shares (no screen of its own)
    data/          one loader service per data file (votes, parties, derived, influence…) + load-error
    models/        Fact<T>, SourceRef and the data types
    reader/        what the reader keeps in their own browser: the Vota tu voting record (+ its pure rules), follows, the deck
    site/          site-wide definitions: sections and menu, themes, page titles + SEO text, party colours, organisation types, list size, analytics
    ui/            small shared pieces: <vp-icon>, (i) info, theme/org chips, section nav, clamp, bar reveal, tap peek, back
    util/          pure helpers: accent-free search text, CSV, rank, entity names, percurso steps
    flags/         the data-flag catalogue, its wording and the notice
    provenance/    fonte chip, receipt panel, receipts service
    glossary/      <vp-term> pop-up + glossary service
  features/        home, parties, party, deputies, deputy, vota-tu, votes, vote, initiatives, budget, search, about…
    vota-tu/       the games. Pure rules, no DOM, tested by tools/test: scoring.ts, candidaturas.ts (candidacies vs groups), dossier.ts,
                   percurso-rules.ts (nine bill duels, the result with its two truths, Frente a frente, save format, programme quotes);
                   game modules: vota-tu-percurso/funil/cartas/cegas/quem/claras.ts (Às claras: the module, with its pure rules in claras-rules.ts; ideias/ideias-scoring.ts stays for «O que defendem»); percurso-card.ts (canvas share picture)
  shared/
```

Every value on screen is a `Fact<T>` with its `SourceRef`; the `fonte` chip opens one side panel, the same on phone
and desktop. Computed values show their arithmetic.

**Prerender (28 Oct 2026).** No SSR and no server. `tools/prerender.mjs` runs after `ng build` and `sitemap.mjs`
(`web/package.json` "build", so both deploy workflows run it) and writes each public page as `<path>.html` next to the app:
every party, deputy, vote, initiative, hearing, audience and EU register organisation, the sections, and the 10,000 biggest companies and bodies. Each file carries the
page's title, description, canonical address, share tags and its main facts inside `<vp-root>`, which Angular clears when it
starts. The words come from `core/site/seo-text.ts`, shared with the page components, so a crawler and a browser read the same
text. Cloudflare serves `partido/psd.html` at `/partido/psd`; an address with no file still gets `index.html`, which carries
the generic site text and no canonical tag. Cloudflare's Free plan takes 20,000 files per version, so the build **fails above
19,500** (`FILE_LIMIT`); on Paid, raise `ENTITY_PAGES` toward every entity. It also writes `/llms.txt` (what Relator is, how
to cite it). Tests: `tools/test/prerender.test.mjs`. A pure TypeScript module from `web/` is tested with `tools/test/lib/ts.mjs` (transpiled by the `typescript` package under `web/node_modules`); such a module may import only types.

**Build-time slices (`tools/slices.mjs`, WP1).** The web build (`ng build && sitemap && slices && prerender`) cuts four kinds of small files out of big ones, into the build output only (nothing committed): `data/sources.json` (68 KB: the `sources[]` of the 14 files the Fontes tab lists, each id once; the tab reads this instead of the files), `data/resumos/<00-63>.json`, `ia/explicacoes/<00-63>.json` (the law explanations, same cut) and `derived/agenda/onde/<00-99>.json` (contract id → agenda shard). `ng serve` has none of them, so every reader falls back to the big file on a 404. 165 more files count against `prerender.mjs`'s `FILE_LIMIT`. Tested in `tools/test/slices.test.mjs`. **The check of the result is `npm run smoke`** (`tools/test/e2e/smoke.mjs`, by hand, see `tools/README.md`): 43 routes at 390 and 1280 px plus the JSON bytes per screen against a budget.

**Resumos per shard.** The AI summaries (`data/resumos.json`, 6 MB) are not read whole by the pages: `tools/slices.mjs` cuts them in the web build into `data/resumos/<NN>.json` (NN = initiative id % 64), and `ResumosService.for$(iniId)` fetches only that shard (about 90 KB), cached per shard. A shard carries only the `sources` its own items cite (one receipt per text), not all 2,230: with all of them each shard was 2.2 MB. `ng serve` has no shards, so a 404 falls back to the full file.

**Who owns `cardText` (the short text of a Vota tu card).** `tools/resumos.mjs` does **not** write it: it was made once, by a separate Sonnet job (1.36), and sits inside each item of `resumos.json`. The daily run starts from the committed file and copies every kept item whole, so `cardText` survives a daily refresh; only a law whose official text changed is re-made, and it comes back without one (right: the old short text described the old law) and falls back to its plain title until the job is run for it. What can lose all of them is a hand-resolved merge of two branches that both changed this file (`release` and `master`, 14 Nov 2026: one `},` lost, then a copy with no `cardText`). Two tests stand guard: `json-valid.test.mjs` (every JSON under `web/public/data` and `programas` parses, naming the first that does not) and `vota-tu-card-text.test.mjs` (at least 500 laws carry a `cardText`). When resolving a conflict in `resumos.json`, take the whole file from the side that has the `cardText` entries, then run `npm test`.

**AI texts about a law: one system (18 Nov 2026, plan `docs/ToDo/plano-textos-ia.md`).** Every initiative has at most **one AI package**, and every screen reads it; nothing else is generated:

| Field | What | Shown |
|---|---|---|
| `tituloSimples` | what the initiative would do, 4–22 words, infinitive verb first | closed list rows (from `ia/titulos.json`, the official title as tooltip), law page (top of the explanation), opened list row; the official title always stays: the law page's heading, the opened row's title line, the tooltip |
| `cardText` | one sentence, the main effect, 12–45 words | law page lead, opened list row (instead of the summary's first sentences) |
| `hoje` · `oQueMudaria` · `quemSeriaAfetado` · `porque` · `quando` · `naPratica` | the six fixed sections («Na prática» is a worked example, or null) | law page («✦ Explicado com IA», `vp-resumo`): «O que mudaria» shown, the other five folded as «Explicação completa» |

- **Three folders, one format** (7 Dec 2026; `tools/explicacoes/`, plan `docs/ToDo/plano-organizar-explicacoes.md`). `votatu-opus/<id>.json` = the Vota tu laws rewritten by Claude Opus in plain Portuguese (556; `tools/explicacoes-claro.mjs`, brief `motor/briefs/BRIEF-claro.md`); `gemini/<id>.json` = every other law Gemini finished; `por-fazer/<id>.json` = a stub or Gemini's draft in progress, **not on the site** (so a law in the old format, without «Na prática», waits there, `redo`, first in the queue, and its page shows the old summary meanwhile); `motor/` = `state.json`, the briefs, `trabalho/` (reports and drafts of laws in progress) and the git-ignored `.cache/`. Every law of the state is in exactly one of the three folders (`opus` → votatu-opus, `publish` → gemini, `null`/`review` → por-fazer).
- **Who writes.** Gemini 3.5 Flash-Lite writes every law that has no package: write → check → fix (at most 2 fix rounds), **no human review**: plain language is checker section O, and `budgetIssues` sends a draft over the published cap (300/450/600 by tier) or with no simple title to a fix round while one is left. **Vota tu laws** (~566) get stricter game rules on top of the shared briefs (`BRIEF-votatu.md`: card 15–35 words with the change against today, neutral words, author secret; the checker's **blind test** guesses the proposer's side from the card and title alone, and every word that gave it away is a medium issue); Opus then rewrites them by hand. **The games read the package first**: `withPackage` (`vota-tu-data.ts`) lays it over the summary entry, so the card leads with its card text («Explicado com IA»), the first fold is «Explicação», and the back of the card opens with the simple title and the author; laws without one keep `resumos.json` `plainTitle`/`cardText` (paragraph above).
- **The E3 summary is not replaced, it is folded.** On a law with a package the page shows the explanation on top and the page-cited summary folded underneath as «Resumo do texto, com páginas»; a law without one shows the summary alone, as before. `resumos.mjs` keeps running for now.
- **Publishing.** `tools/explicacoes.mjs publish` (`buildPackages`, tested) reads `state.json`, `votatu-opus/`, `gemini/` and `resumos.json` and writes `web/public/ia/explicacoes.json`, only when a package changed: the Opus package wins over the Gemini one; a package whose law text changed since (SHA-256 differs from `resumos.json`) is left out; a missing title falls back to `plainTitle`; builder notes (`duvidas`, `notas`, `revisao`) never go out; a stub or draft in `por-fazer/` is never read. It lives outside `data/` because `run.mjs` replaces that folder whole. `ExplicacoesService.for$(iniId)` reads the shard `ia/explicacoes/<NN>.json`, falling back to the whole file under `ng serve`.
- **The daily job.** Step 6c `publish` before the build (a law finished yesterday is live today) · step 8b `run` after the deploy (`continue-on-error`, own 50-minute limit: never holds back a release) · step 8c commits `tools/explicacoes/` to `release` (`web/public/ia/` is never committed since 2026-11-19; the master test site and `npm start` build it too). Finished laws move `por-fazer/` → `gemini/` by themselves. No step needs a person.
- **Closed list rows** read `web/public/ia/titulos.json` (id → simple title, ~100 KB for every law, also written by `publish`), not the packages (~4–5 MB). The card text opens with the effect, never with «A Assembleia da República recomendaria…» (writer brief, checker Q).
- **Retired 18 Nov 2026:** the daily review by hand (skill `relator-gemini-review`, `BRIEF-review-v1.md`).

**What a screen loads first (WP10).** Three screens fetch their big file only when it is needed. **/procurar**: `parties.json` only; `votes.json` (4.7 MB) and `deputies.json` come on the reader's own focus of the field, a first character or a chosen theme (the automatic focus on arrival does not count); the company index, `tutelas.json` and `influencia.json` still wait for 3 characters or a NIF. **/seguir**: the company-name index (~1 MB) is fetched only when a followed entity has a contract published after the last visit; with no follows it is never requested. **/entidades**: the 40 KB head (`entidades-top.json`) paints the page; `entidades-lista.json` (5 MB) follows only on a search or filter, on «Ver mais» past the head's rows, or when the CSV asks (`wantFull`). **CSV (WP12).** `web/src/app/core/util/csv.ts` builds every spreadsheet (BOM, `;`, `
`, quoted cells, decimal comma) and is pure, so `tools/test/csv.test.mjs` tests it under Node; the five screens (`painel`, `ministerios`, `categorias`, `municipios`, `entidades`, `entity`, `budget`) only map their filtered rows to columns and hand over their `sources[]`. The Agenda's rules file (`painel/agenda.rules.ts`) keeps its column list and the `.ics`. Measured by `npm run smoke`: procurar before typing 0.12 MB, entidades before any filter 0.23 MB.

### Design rules

The site must look the same everywhere. **The design system is owned by [`design.md`](design.md)**: principles,
foundations, colour, symbols, navigation, components, charts, motion, the phone layer, words and accessibility. The rules below
are its short summary. Where they differ, design.md wins.

1. **Same element, same look, everywhere.** A shared look is one class in `web/src/styles.css`, never re-styled
   inside a component. A new kind of element: add its class there and a line here. New shared UI goes to
   `web/src/app/shared/ui/`, formatters to `web/src/app/core/format/`; the catalogue is design.md §7.0.
2. **Colours:** white surface, deep-green ink (`--ink`), thin lines (`--line`). Green (`--green`) means "you can
   click this". Information you can't click sits on the tint (`--band`), with no border. Every colour role: [design.md §2](design.md#2-colour-roles).
3. **Clickable controls** (buttons, filters, toggles): white, with a border and green text.
4. **List rows:** the five lists of initiatives and votes (Leis, Em discussão, Publicadas, Iniciativas, Votações) use one table row, `vp-list-row` (`.ltab`/`.lrow`, `shared/list-row/`): spine, Estado block, title, theme chip, one number, chevron; it opens in place (`?abrir=`) and ends in «Ver página completa ›». Elsewhere (detail headings, home, search, party pages) it is one row everywhere, `.items` — a meta line (`.item-meta`: type ·
   number · date · theme, sources on the right), the title (`.item-title`: ink, semibold, 15px; green and underlined
   on hover), the result and who proposed it (`.item-line`), each party's position, the links (`.item-links`). Rows
   are split by a thin rule, never boxed. A vote row is `vp-vote-card` (compact outside /votacoes), an initiative row
   `vp-initiative-card`. The title opens our own page (`/votacao/:id`, `/iniciativa/:id`), the official page is the
   "Página oficial ↗" link, and every row has "Copiar ligação".
5. **External links** open in a new tab and end with ↗, plus the hidden text "(página oficial, abre noutro separador)".
6. **Vote colours** (`--pos-f` green, `--pos-c` red, `--pos-a` grey) are for positions and results (`.result`) only,
   and are always written in words too, never colour alone. **Party colours** (`party-colors.ts`, "cores
   indicativas") mark parties only: a party named next to data is a `.ptag` (colour dot + code). The two never mix: the double system, [design.md §3](design.md#3-the-double-system-who--what-happened).
7. **No emoji or icon glyphs** in buttons and labels: plain text.
8. **Form fields** (`select`, `input`) are styled once, in `styles.css`.
9. **New pages** reuse the existing components and go in the header menu, under one of the three data tabs (Parlamento, Dinheiro, Influência), or in the Vota tu hub (`produto.md` §4). Every page uses
   the full width; long paragraphs keep ~70 characters per line.
10. **Our own text:** pt-PT (AO90), dates as DD-MM-YYYY. Official text stays exactly as the source writes it.
11. **Long official text is folded, never cut or reshaped.** A title over ~200 characters shows 3 lines
    (`.clamp-3`) and a "Mostrar tudo" toggle (`.clamp-toggle`), shown only when the screen really hides text
    (`ClampDirective`).
12. **Long lists get filters, not new pages.** Over 10 rows: a search box and the list's own filters, options in
    the file's own words with their counts, and "N de M" when filtered. The filter panel is a `.panel`: search on
    top, then the filters in named groups (`.group-label`).
13. **Pick one of a few options:** `.choice` buttons, the chosen one `.on`; on a phone, the site's dropdown
    (`vp-pick`, `.drop`).
14. **Ranked lists:** `.rank-list` rows — position, who, a bar, the value. Ties share a position; a missing value goes
    last as "—", never 0. Bars without a position: `.hbars`.
15. **Section headings:** `.section-head` — the title, a thin rule under it, the sources on the right edge. No
    glossary term inside a heading.
16. **Switching what a section shows:** underline tabs (`.view-tabs`, or `vp-switch`, a dropdown on a phone).
    Moving between the **screens** of Parlamento or Dinheiro is not a tab: it is the card strip
    (`vp-section-nav`, in the app shell, fed by `core/site/sections.ts`) — one card per screen with its symbol, the chosen one in the section's tint ([design.md §5, §7, §8](design.md#8-navigation)),
    sliding to the next. Each section opens on its landing page (`/parlamento`, `/dinheiro`: `.hub-cards`), one
    big card per screen with its number and a small chart from real data (`vp-mini-viz`), never decoration.
17. **Key numbers:** `.strip`, only through `vp-stat-strip` — symbol, number, short label on one line; two to a row on a phone (design.md §7.4).
18. **Boxes only where they mean something:** the filter panel, a pop-up (an opened row is an `.od` on the row's band, never a box) (`.panel`).
19. **Weekly charts:** `.wk-*` — vertical bars, rounded tops, the newest column darker; on a phone every other date.
    Every other bar chart is built the same way (HTML bars, the site's green and grey): `vp-chart-bars` for grouped
    columns, `vp-bar-list` for one value per category, `.hbars` / `.rank-list` for lists. A table of numbers is a
    last resort, not the default.
20. **SEO in every change.** Anything people may search for gets its own page with a shareable address, a title that
    names it and a description (`pageTitle`); lists link to those pages. **A page is never removed once its address
    may have been shared** (moving it under a tab keeps the address). No server rendering. Since 28 Oct 2026 the build also writes each public page as its own HTML file (prerender, below) so a
    crawler that does not run JavaScript reads it too.
21. **Motion is the same everywhere: every bar rises.** On every page, old and new, each bar grows in from its base the
    first time it scrolls into view, neighbours one after another (the whole chart within ~0.7 s). This is automatic:
    `core/ui/auto-reveal.service.ts` (started by the app shell) finds every bar with a shared bar class (`.rank-bar`,
    `.hbar-track`, `.wk-stack`, `.vb`/`.vbar` segments, `.mv-*`…). **A new chart must use those classes, or mark
    its bars `data-grow="x"` (grows from the left) / `data-grow="y"` (rises from the base)**; a chart that needs its own
    choreography uses `[vpReveal]` on the block with `.grow-x` / `.grow-y` / `.pop` / `.fade` and `--i`. One ease,
    `--ease-grow` (a touch of overshoot). A bar that changes because a filter changed glides to its new size
    (`--ease-move`). Hover lifts or darkens, never jumps. Reduced motion and no JavaScript show everything at once.
    Moving from a section's landing page to one of its screens morphs the clicked card into its card on the strip
    (View Transitions, `view-transition-name: vt-<screen>`), so the reader sees it is the same thing, smaller.
22. **Every page leads on.** A screen ends by linking to the screen that answers the next question (Barómetro ⇄ Agenda
    ⇄ Orçamento ⇄ Parlamento: `.hub-also`, `.go`), and every filter that changes what a page shows is in its address.
23. **A value beside its reference:** `.vs-bar` — the bar is the thing, the dark tick the reference (all categories, or
    their median), and the comparison is written in words (`.vs-word`: "acima / abaixo / perto da referência"), never colour
    alone. Used by the lenses on `/dinheiro` and by every answer of a category.
24. **Questions answered by the data:** `.answers` rows — the question, one sentence built from the numbers, the value beside
    its reference. A page that holds many figures leads with them, and the lists come after. A question that folds open is
    `.ask` (the question in green, its answer in one line); a figure inside it is a `.fig-row` (name, number, sentence, small
    chart, chevron); three levels since 9 Nov 2026: the row opens in place, one at a time, in the address (`?figura=`), to the
    reading, the number and the data day (`.od`), and leads to the figure's own page (`/concorrencia/:id`) with the whole chart. The Barómetro is three questions, not a wall of cards. A section landing page (`/parlamento`, `/dinheiro`) stays cards only.
25. **A list row that opens in place:** the shell `li[vp-orow]` (shared/orow, with `vp-orow-name` for the name and the chevron right after it) or, for the seven Parliament lists, `vp-list-row`; the head is a `div` (it may hold a link to our page, so it cannot be a button) with a chevron `button[aria-expanded]` as the keyboard's way in. The opened part is an `.od` on the row's own band, never a boxed `.panel`. The opened row and the list's lens are in the address (`?abrir=`, `?ver=`; named exceptions `?area=`, `?parte=`, `?figura=`; the amendments and `vp-bar-list` keep theirs local). Everything opened in place also has its own page, except Plenário, Orçamento parts and the amendments.
    For `vp-list-row` a click elsewhere on the head toggles it too. The rows sit in an `ol.lrows`. One `ListRow` model (`shared/list-row/list-row.ts`) and **one pure adapter per list** (`*-row.ts`) feed it; the row and its opened part read nothing else. Only one row is open (`?abrir=`), and each has its own page.
    Accessibility of the lists (design.md §12): the count line is a polite live region, the phone filter sheet moves focus in and back (`vp-filters`, `shared/filters/`), and `npm run smoke` checks names, ids, one `h1` and aria targets on every route.
26. **Few words.** A number carries a label of a few words; the sentence that explains it sits behind a click (a fold,
    a row that opens, a `<details>`), never above the number. An intro is one line.
27. **The picture first, the list on demand (Dinheiro).** Every Dinheiro screen opens with an **answer** (a sentence computed from the
    data, never a question), then the money drawn as a flow, a calendar, a map or cards, then a list behind a button. Shared charts in
    `web/src/app/shared/viz/`: `vp-flow` (ribbons from who pays to where it goes; hidden under 640 px, the page's own list carries the
    phone), `vp-month-stack` (when it ends, by way of awarding), `vp-tile-map` (districts on a grid) and `vp-rank-card` (a finding as a
    sentence plus its rows as bars; a row is a filter or opens in place). No plain vertical bar charts and no treemaps: the user rejected both. Exception (26 Oct): Concorrência's chart is
    stacked columns in all four tabs (`.wk-chart`, as /partidos); with names under the columns (`named`) they stand upright on a phone.
    `/mercado` is one panel (`features/painel/`) whose four charts cross-filter each other from `derived/agenda/painel.json` (district,
    category, way of awarding, month in the address as `?d= ?c= ?k= ?m= ?lens= ?p=`). Colour means something ([design.md §2](design.md#2-colour-roles)): green is size, brick
    (`--warn`) is a rate to look at twice, the four `--kind-*` colours are the ways of awarding. **A named company or body is never
    coloured, scored or ranked by a rate** (R16): ribbons between named buyers and holders are always plain green, ordered by amount.
    Aggregates (categories, ministries, districts, months) may carry a rate colour. Charts draw themselves in once and glide when
    the lens changes; reduced motion switches it all off.
28. **Finanças is one system of five pages** (2026-10-26). **Influência uses the same skeleton** (26 Oct 2026: Leis · Em discussão · Audições · Registo UE · Lei do lobby; public consultations are a view of Em discussão; `vp-fin-head` / `vp-fin-next` take `section="influencia"`, a tab may be a route). Orçamento · Contratos · Entidades · Concorrência · Oportunidades, each built from the
    same parts in the same order: `vp-fin-head` (name, question from `core/site/sections.ts`, Contratos' four lists as tabs `?lista=`) →
    `vp-stat-strip` (replaced `vp-fin-counts` on 07-12-2026), two or three key numbers (number, a few-word label, (i) beside it; the
    explanation behind the (i); the user rejected sentence cards above the numbers, 26 Oct) → one chart (its form
    is the screen's own; its "how to read" behind *Como ler* ⓘ; the filters that change it, as Deputados: underline tabs and .choice buttons inside the chart section) → the sticky `vp-filters` bar (search · narrowing · order · Limpar) →
    `.hits` → rows that open in place (name + `.caret`; a name that leads to a page ends in `›`) → `vp-fin-next` (the other screens
    as their questions, then the sources). Every block shows under every filter: an empty slice says so, it never disappears.
    **Finanças detail pages:** `/entidade/:nif`, and since 9 Nov 2026 an Orçamento area (`/orcamento/area/:code?ano=`, `features/budget/budget-area.component.ts`, its numbers shared with the opened row through `budget-area.util.ts`; the parts' years come from `budget.json` `groupMoney.history`), a Barómetro figure (`/concorrencia/:id`, all the figure's
    tabs, sources and Incorporar) and a contract ending (`/contrato/:id?d=<district>`, `features/contrato/`: the contract, who
    buys and holds it with `agenda/perfis.json`, then this buyer's other contracts ending, this buyer with this holder, and similar
    contracts of other buyers, all from the district's `agenda/<slug>.json`; without `?d=`, or not found there, `derived/agenda/onde/<last two digits of the id>.json`
    (built by `slices.mjs`, a few KB) names the district file, so every Agenda contract opens at `/contrato/:id`; last, it tries
    `sem-local`, `portugal` and `distrito-nao-determinado`, which hold the contracts the national list has no district for. Not in
    the sitemap and not prerendered: the 20,000-file cap).
    A category, a ministry and a município open in place only; their old addresses (`/categoria/:cpv`, `/municipio/:nif`,
    `/ministerios`, `/categorias`, `/empresas`, `/municipios`, `/agenda`) redirect to the open row, and `/barometro/b1` to
    `/concorrencia/b1`. The sitemap lists the four pages and the prerendered `/entidade/:nif` only: no HTML is written for the
    figure and contract pages (this replaces rule 20's "own page" and rule 25's "also has its own page" for Finanças). The Agenda is Oportunidades' list: with a district chosen it lists every
    contract of that district, with CSV (also on a phone) and `.ics`.

---

## 4. The paid side: what the backend has to do

| Job | Examples | Notes |
|---|---|---|
| **Accounts** | Sign up, magic-link sign-in, organisations with members, roles | No passwords |
| **Profiles** | A pack + filters: topics, initiatives, NIFs, CPV, municípios, committees, keywords | A profession is not a political opinion: profiles may live on the server |
| **Subscriptions** | Plans, trials, pilots, annual billing, association licences, invoices | Stripe + a certified invoicing service (section 8) |
| **Matching** | New events × profiles → deliveries | Scheduled, after each pipeline run |
| **Channels** | Email (instant / daily / weekly), SMS (urgent only), web push, Slack / Teams webhooks, Telegram later, RSS | One delivery log for all |
| **Generated documents** | Weekly dossier, monthly report (PDF / Word), briefings, sector reports | Built from data + labelled AI, never written by a person |
| **Public follows** | A citizen follows parties, laws, themes and companies by email, **free**, no account: the private page `/eu/<token>` is the identity | Built (24-12-2026) as the Worker's «Seguir» alerts (`ToDo/plano-seguir-email.md`, risk page [`avisos-riscos.md`](avisos-riscos.md)), not on this paid backend. Party and deputy follows reach the server **only with a separate explicit consent** (GDPR art. 9(2)(a), owner's decision 23-12-2026); without it they stay in the browser |
| **Data API** | `/api/v1/…` for licensed clients | Later (P10), serving our normalised data |

---

## 5. Proposed stack

| Part | Choice | Why |
|---|---|---|
| **App** (`app/`) | **Next.js** (App Router, TypeScript) on Cloudflare via the OpenNext adapter, at `app.relator.pt` | Pages that need a server: sign-up, profile editor, billing portal, pack landing pages rendered for SEO, webhooks, the data API. Same vendor as the civic site and the R2 bucket |
| **Engine** (`engine/`) | A Cloudflare **Worker** with Cron Triggers + Queues | Matching and sending are background work: they must not run inside page requests, retry on their own, and scale with the number of deliveries |
| **Database** | **Postgres** in an EU region (e.g. Neon), Drizzle ORM, migrations in the repo | Relational data (accounts, profiles, deliveries), unique constraints for idempotency, point-in-time restore |
| **Event store** | NDJSON files in R2, written by `tools/` | Same bucket as the history, same receipts as the data; the engine reads them, never the sources |
| **Auth** | Magic link by email (Auth.js or Better Auth) | No passwords to leak; email is the identity anyway |
| **Payments** | **Stripe**: Checkout, Customer Portal, webhooks | Plans, trials, annual, cards and SEPA |
| **Invoices** | A Portuguese AT-certified invoicing API (e.g. InvoiceXpress, Moloni, Vendus), triggered by the Stripe webhook | Invoices in Portugal must come from certified software; Stripe's invoices are not. Confirm the obligation with the accountant |
| **Email** | One transactional provider with a DPA (Postmark or Amazon SES), separate streams for alerts and digests | Deliverability, bounces and complaints handled by the provider |
| **SMS** | One EU-friendly provider (e.g. Twilio, Vonage), alphanumeric sender "Relator" | Costly: only paid plans, only urgent alerts (a tender or consultation closing) |
| **Push** | Web Push (VAPID), service worker on `app.relator.pt` | Free, no provider |
| **Chat** | Slack / Teams incoming webhooks; Telegram bot later | The client pastes a webhook URL; no app review needed |
| **Errors, logs** | Sentry (or Cloudflare logs) without personal data in messages | – |

### Repository layout

```
relator/
  tools/              pipeline (exists) + events.mjs (new: writes events/*.ndjson)
  web/                civic site, Angular, static (exists)
  app/                Next.js: accounts, profiles, packs, billing, webhooks, API
  engine/             Worker: cron + queues (match, send, digest)
  packages/contracts/ the event schema (JSON Schema + TypeScript types), shared by tools, engine and app
  docs/
```

One repository, npm workspaces. `packages/contracts` is the only code shared between the pipeline and the backend.

---

## 6. Events: the contract between the pipeline and the backend

Every fact that can trigger an alert is **one event**: one dated record with its receipt. `tools/events.mjs` writes
them after each successful run, comparing the new data with the previous run.

```jsonc
{
  "id": "ini-761-XVII:vote-generalidade:2026-10-16",   // stable: same fact → same id, so replays are harmless
  "type": "initiative.voted",                         // initiative.filed | initiative.voted | law.published |
                                                      // consultation.opened | consultation.closing |
                                                      // tender.published | contract.awarded | funds.paid |
                                                      // subsidy.granted | meeting.published | dr.act | …
  "occurredAt": "2026-10-16",                         // when it happened, per the source
  "publishedAt": "2026-10-17T05:12:00Z",              // when our pipeline first saw it
  "keys": {                                           // official keys only: what profiles match on
    "initiative": "761/XVII", "committee": "6.ª Comissão",
    "nif": ["500000000"], "cpv": ["45000000"], "municipio": ["1106"], "dr": null
  },
  "title": "…official title, word for word…",
  "url": "https://relator.pt/votacao/…",              // our page; the official link is in the receipt
  "receipt": { "source": "ar-iniciativas:da13f3f1e596", "field": "…", "sha256": "…" }
}
```

- Files: `events/YYYY-MM-DD.ndjson` in R2, append-only, never edited.
- A **schema change** is a new version in `packages/contracts`; the engine reads every version it knows and stops on
  one it does not.
- Personal data never enters an event: the pipeline has already dropped individuals' rows ([`fontes.md` §6](fontes.md#6-identity-personal-data-licences)).

---

## 7. The engine: match, deliver, digest

```
cron (after the 08:17 UTC pipeline, and hourly for urgent types)
  → read new events from R2
  → match: SQL over profile_filter (key + value), per event
  → insert deliveries  UNIQUE (event_id, profile_id, channel_id)   ← idempotent: a rerun sends nothing twice
  → enqueue instant deliveries; leave daily / weekly ones for the digest jobs
queue consumers, one per channel
  → render (fixed templates + one labelled AI line) → send → status (sent / bounced / failed, retries with backoff)
digest jobs (daily 07:00, weekly Monday 07:00)
  → group a profile's pending deliveries into one email or document
```

- **Quiet hours** for SMS and push: 21:00–08:00 Lisbon; held until morning.
- **Rate limits** per channel and account; a burst (e.g. 300 DR acts in one day) becomes a digest, not 300 messages.
- **One-click unsubscribe** in every email (`List-Unsubscribe` + `List-Unsubscribe-Post`), "STOP" for SMS.
- **Generated documents** (P3–P5) are rendered by the engine from the same deliveries and stored in R2; the app links
  to them.

### Data model (first cut)

| Table | Holds |
|---|---|
| `account` | An organisation or a person who pays: name, billing NIF, plan, Stripe customer id |
| `user`, `membership` | People, and their role in an account |
| `subscription` | Plan, status, period, trial / pilot, Stripe subscription id |
| `profile` | A pack inside an account, with a name ("Obras no Algarve") |
| `profile_filter` | `(profile_id, kind, value)`: kind = topic, initiative, nif, cpv, municipio, committee, keyword |
| `channel` | Where to send: email, sms, push, slack, telegram; address, verified at, **consent at** |
| `delivery` | `(event_id, profile_id, channel_id)`, status, sent at, error |
| `public_follow` | Not needed: the free follows live in the Worker's D1 `relator-avisos` (`worker/migrations/`: subscriber, follow, consent_log, delivery), double opt-in; a paid account may later read them only with the reader's own link |
| `consent_log` | Every opt-in and opt-out with time and wording shown (proof under GDPR) |
| `api_key` | Licensed data API clients (later) |

---

## 8. Billing

- **Stripe** holds plans and prices (section 7.3 of [`produto.md`](produto.md)), trials (the 30-day pilot), annual
  discounts and SEPA debit.
- On `invoice.paid`, the app calls the **certified invoicing API** to issue the legal invoice with the client's NIF,
  and stores its number.
- **Association licences** are one account with a sending profile and a member list, billed monthly.
- Access is checked on every request from `subscription.status`; a lapsed plan stops alerts, never deletes data.

---

## 9. Privacy and security

- **Data in the EU**; a DPA with every processor (database, email, SMS, payments, invoicing, errors), listed on the
  privacy page.
- **No political opinion on the server without explicit consent:** no stored quiz answers, ever. Party and deputy follows
  only through the email alerts, behind their own unticked, logged checkbox (GDPR art. 9(2)(a); decided 23-12-2026,
  [`avisos-riscos.md`](avisos-riscos.md)): withdrawing it deletes them at once. Laws, topics, companies and professions
  need no such box.
- **Retention:** deliveries 12 months, consent log as long as the law requires, an account deleted on request with
  all its profiles and channels.
- **Secrets** only in Cloudflare and GitHub environments, never in a bundle or the repo. Webhooks (Stripe, providers)
  verify their signature. Every query is scoped to the caller's account.
- **Backups:** Postgres point-in-time restore; the published data of every day is in git; R2 keeps the day's numbers (locked).

---

## 10. Open decisions

| Decision | Proposed | Alternative |
|---|---|---|
| App framework | Next.js on Cloudflare (OpenNext) | Next.js on Vercel; a plain Worker API (Hono) if the app needs no pages |
| Database | Postgres (Neon, EU) | Cloudflare D1 (SQLite) for a smaller start |
| Email provider | Postmark | Amazon SES |
| Invoicing | One AT-certified API | Manual invoices for the first pilots (breaks "nothing by hand": temporary only) |
| Domain and brand of the paid side | `app.relator.pt` | A separate brand ([`produto.md`](produto.md), open question) |
| Phase 1 scope | Email only, profile form, Stripe Checkout; no login beyond the magic link | – |

29. **One meaning per Finanças word** (2026-10-26). «Sem concurso» is always the share of contracts by ajuste direto over the
    contracts without a framework agreement (R9), in tutelas, categorias, municípios, entities and B2 alike; the national figure
    (categorias `total`, `ofContracts`) is the one the hub, Concorrência and Contratos print. Every number names its period
    ("2025", "2025–26", "até out 27"). A named company, body, ministry or câmara is ordered by amount or count, never by a rate.
    A chart node is a whole total: what the named rows do not hold goes to one grey "Todos os outros" node, which is never
    clickable and never ranked (`FlowNode.passive`, colour `FLOW_REST`). A cut category name is never cut at ":" or ",":
    `catShort(code, name)` (`features/financas/fin-format.ts`) names every CPV division in a few words, everywhere.
    The hub `/financas` is cards only (as Parlamento); the two flows live on the screens they belong to, never in one pipe,
    because the budget (plan, newest year) and the contracts (signed, `categorias.flow` year) are different years and scopes:
    `/orcamento` opens with "De onde para onde" (the total → its ten areas, `vp-flow` in `budget.component`), and `/contratos`
    (Ministérios tab) with "Quem compra e a quem paga" (`contracts-flow.component.ts`: two columns, buyers → sellers, from the 60 biggest buyers of the year, `FLOW_BUYERS` in
    `tools/lib/categorias.mjs`, each with its 3 biggest sellers, `FLOW_SELLERS`). The contracts flow draws only the named buyers and says
    what share of all contracts they are: thousands of small buyers as one grey node would be three quarters of the chart.
    What each buyer sends to the sellers not drawn goes to one grey "Outros fornecedores" node. The chart has three stages
    (`STAGES`): 10 buyers × 2 sellers, 20 × 3, 30 × 3; «Mostrar mais» under it opens the next, the last turns it into «Mostrar
    menos». There is no total column in front (10 Nov 2026): the buyer names sat over the crossing ribbons; the note under the
    chart says what the drawn buyers add up to. The Ministérios list below it carries the split bar (tender · direct award ·
    framework) that a separate bar chart used to show: one list, not a chart and a list of the same ministries.
    `vp-flow` takes an optional `middle` column (total → buyers → sellers), draws its ribbons in from left to right on reveal;
    on a phone the diagram is hidden and up to three facts computed from the same `flow` say what it shows (the biggest ribbon by amount, the seller most buyers share, the named buyers' share of all contracts), then a link to Entidades. On a phone every control has a 40 px tap area
    (`styles.css`, "Tap targets on a phone").
