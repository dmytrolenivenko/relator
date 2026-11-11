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
                    tools/  pipeline, daily at 05:00          ← the only thing that reads sources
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
| `run.mjs` | `.data-next/` → `web/public/data/` | Runs every data script into staging and swaps it in. A step that fails, for any reason, keeps its published outputs (`outputs`) and turns the job red after the deploy; a source read from its last copy is a warning until that copy is over 7 days old. Only a required step with no published copy, or the cross-file checks, stop the run; the job then deploys the code with the committed data |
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
| `resumos.mjs` (+ `lib/resumos.mjs`) | `resumos.json` | E3: plain-language summaries of the official text of every initiative with a published text (laws, resolutions, deliberations, inquiries, reviews), by `claude-haiku-5-5` over the PDF with citations on; each sentence cites its page and is checked in code (citation, numbers in the cited excerpt, length by page count) before it is kept. Incremental: an unchanged link is never downloaded again, a replaced or vanished link removes its summary. Optional step, last in the run, the only one that gets `ANTHROPIC_RELATOR_API_KEY`; no key, credit or service = a warning. First fill: `resumos_batch` on a manual run (Message Batches, half price). Choice of model and prompt: [`notas/ai-bakeoff.md`](notas/ai-bakeoff.md) |
| `worker/index.mjs` | `POST /api/event`, `POST /api/feedback` | The only server code: counts of what is read (name, path, day) and feedback lines, redacted, in Analytics Engine; no IP, no cookies; only `/api/*` runs it |
| `summary.mjs`, `history.mjs`, `sitemap.mjs`, `check-flags.mjs` | `summary.json`, `history.json`, `sitemap.xml` | Home numbers, the day's numbers in R2 (`history/<date>.json`, locked; the full data of each day is in git) and the list of saved days, the sitemap, data flags |
| `lib/health.mjs` | – | Numbers that only fall when a parser broke (records read, share of changes joined, share with a documents link…). `run.mjs` measures each passed step against the published copy; a fall over 30% keeps the published file like a failed step. Not for steps with their own flags (parties, votes, glossary, deputies); `accept_data_drop` accepts a fall |
| `change-report.mjs` (+ `lib/shape.mjs`) | `.data-changes.md` (not published) | When a step fails or its numbers fell: the step's last error lines (long quoted text cut) and what changed in the shape of each official file it reads against the last copy (field kinds, masked value patterns, emptier fields, new or gone fields; never the values). In step 10's log and the run summary |
| `autofix.mjs` (+ `lib/autofix.mjs`, `lib/steps.mjs`) | a commit, or an issue | Self-healing, see below |

**The explainer's first data load.** Parts 1 to 3 are static scripts. Part 4 (`explicador/4-voto.html`) is the first that reads a data file before it builds (`loadFacts` and `window.DEFER_BOOT` in `explicador/engine.js`); with no readable file it shows its no-data ending and guesses nothing.

**Dependencies.** Until 28 Oct 2026 the pipeline had none (Node built-ins only). It now has one: `@anthropic-ai/sdk`,
pinned to an exact version in the root `package.json`/`package-lock.json`, installed in CI with `npm ci --ignore-scripts`
(no package's install script ever runs), and imported only by `resumos.mjs`. The tests do not load it.

Receipts are keyed by dataset **and exact bytes** (`ar-base:da13f3f1e596`), and each raw copy is named by its
fingerprint, so files built at different moments never stand in for each other.

Deploy: `deploy-master.yml` uploads a preview version from `master` (test, `noindex`); `deploy-prod.yml` runs the
pipeline daily at 05:00 and deploys `release` to relator.pt (Cloudflare Workers, static assets, SPA fallback,
`wrangler.jsonc`).

**Self-healing** (built 9 Nov 2026, after concursos kept the 3 Nov data for six days: IMPIC switched its notices to
`yyyy-mm-dd` dates). When the daily job fails because a step kept yesterday's data, the jobs `autofix-*` of
`deploy-prod.yml` try to fix the parser without anyone. On a normal day they are skipped and nothing is called.

1. `autofix-claude-1` picks the first failed step that is a parse failure (not an outage, not `resumos.mjs`, not
   `derived.mjs`) and gives `.data-changes.md` to Claude (Claude Code, `claude-opus-5-5`, the same
   `ANTHROPIC_RELATOR_API_KEY`), with file tools only: no shell, no web, no settings or hooks from the repository. Its work
   leaves the machine only as a patch.
2. `autofix-rails-1`, a clean machine with no secret, checks the patch with code Claude never touched: only the script,
   parsing helpers in `tools/lib` (not `constants`, `health`, `shape`, `official`, `flags`, `steps`, `autofix`) and tests;
   nothing deleted or made a symlink or executable; every test title kept and one new; the lines it adds reach for no
   process, network, environment or dynamic code and number at most 400 (a heuristic: it stops the plain version of code
   that passes the tests and then runs next to the daily job's keys); then `npm test`, the script on that day's official
   file, and its numbers against the published copy (`lib/health.mjs`). The files are judged from git's own list of what
   changed, not from the patch text.
3. Rails failed: one more round (`autofix-claude-2`, `autofix-rails-2`) with what they said. Failed again: an open issue
   "Autofix gave up", nothing pushed, and the bot stops for that script (see the stop rule below).
4. Rails passed: `autofix-push` (the only machine with the push token) applies the patch and checks what git says is staged,
   again, then commits it to `release` and `master` (a conflict on master, or a failed fetch, is said in the issue), starts
   the daily job again, and opens the issue "Autofix testing: `<script>`", whose body starts with the two fix commits
   (release, master). Every node command there runs from a second checkout of `release` made before the patch is applied,
   because a patch may change a parsing helper that `tools/autofix.mjs` imports; the repository is private, so master is
   fetched through the token URL.
5. The next run that runs the script gives the verdict (the bot's re-run, or a scheduled run that took its place in the queue):
   passed → the issue becomes "Autofix fixed" and closes (stays open if the fix never reached master); failed → exactly the
   commits the issue names are reverted (each checked to be a bot fix of that script on that branch), and the same issue
   becomes "Autofix reverted", open.

**The issue title is the bot's whole state** (rule A6): no timer, no search through commit messages. "Autofix testing" means a
fix waits for its verdict; "Autofix gave up | reverted | could not push | could not revert: `<script>`" means the bot stopped for
that script. Both block a new try, open or closed. Closing a stop issue by hand does not re-arm the bot, and neither does a
scheduled run passing. Only a run of the job started by hand on `release` (Actions, Deploy PROD, Run workflow, branch `release`)
in which the script passes does: the step "Autofix: settle" of `deploy-prod.yml`, which re-arms only on that case (the bot's own
re-run carries `autofix_rerun=true` and never counts), retitles it "Autofix re-armed: `<script>`" and closes it. So after a stop a
person fixes the script locally, commits to `release`, and runs the job by hand; when it succeeds, the bot is automatic again.
The issues are read as a plain list, not through GitHub search (its index lags by minutes; the re-run starts in seconds). An
issue list that cannot be read means no try; an issue that cannot be written fails the step loudly. Another script failing is
its own, separate attempt.

**Claude never ran is not an attempt.** The Claude job counts as having run only when the API billed something (`total_cost_usd` > 0 in
the `--output-format json` result): hitting the turn limit still counts, no credit, a bad key or an API outage does not. Then the
bot opens one open issue "Autofix could not run: `<script>`" (a comment on it for each later run), blocks nothing and tries again on
the next failing run; the first run in which the script passes closes it.

**January.** `concursos.mjs` reads the previous year's file too until day 182. The new year's file appears some days into January:
while it is missing or empty during the first `TENDERS_NEW_YEAR_GRACE_DAYS` (31) days, that is a warning and the previous year's file is
read alone, not a failed step (and not the bot's attempt). A missing previous-year file still stops the step.

The autofix machines install `@anthropic-ai/claude-code`, pinned, with its install script (it fetches its own binary): the
one install script the data job ever runs, and only on the machine that holds the API key and cannot push.

---

## 3. Today: the civic site (`web/`, Angular 18, standalone, static)

```
web/src/app/
  core/
    models/        Fact<T>, SourceRef and the data types
    provenance/    fonte chip, receipt panel, receipts service
    glossary/      <vp-term> pop-up + glossary service
    scoring.ts     "Vota tu" scoring (pure): answers + official positions → % per group
  features/        home, parties, party, deputies, deputy, vota-tu, votes, vote, initiatives, budget, search, about…
  shared/
```

Every value on screen is a `Fact<T>` with its `SourceRef`; the `fonte` chip opens one side panel, the same on phone
and desktop. Computed values show their arithmetic.

**Prerender (28 Oct 2026).** No SSR and no server. `tools/prerender.mjs` runs after `ng build` and `sitemap.mjs`
(`web/package.json` "build", so both deploy workflows run it) and writes each public page as `<path>.html` next to the app:
every party, deputy, vote, initiative, hearing, audience and EU register organisation, the sections, and the 10,000 biggest companies and bodies. Each file carries the
page's title, description, canonical address, share tags and its main facts inside `<vp-root>`, which Angular clears when it
starts. The words come from `core/seo-text.ts`, shared with the page components, so a crawler and a browser read the same
text. Cloudflare serves `partido/psd.html` at `/partido/psd`; an address with no file still gets `index.html`, which carries
the generic site text and no canonical tag. Cloudflare's Free plan takes 20,000 files per version, so the build **fails above
19,500** (`FILE_LIMIT`); on Paid, raise `ENTITY_PAGES` toward every entity. It also writes `/llms.txt` (what Relator is, how
to cite it). Tests: `tools/test/prerender.test.mjs`. A pure TypeScript module from `web/` is tested with `tools/test/lib/ts.mjs` (transpiled by the `typescript` package under `web/node_modules`); such a module may import only types.

**Build-time slices (`tools/slices.mjs`, WP1).** The web build (`ng build && sitemap && slices && prerender`) cuts three small files out of big ones, into the build output only (nothing committed): `data/sources.json` (68 KB: the `sources[]` of the 14 files the Fontes tab lists, each id once; the tab reads this instead of the files), `data/resumos/<00-63>.json` and `derived/agenda/onde/<00-99>.json` (contract id → agenda shard). `ng serve` has none of them, so every reader falls back to the big file on a 404. 165 more files count against `prerender.mjs`'s `FILE_LIMIT`. Tested in `tools/test/slices.test.mjs`. **The check of the result is `npm run smoke`** (`tools/test/e2e/smoke.mjs`, by hand, see `tools/README.md`): 43 routes at 390 and 1280 px plus the JSON bytes per screen against a budget.

**Resumos per shard.** The AI summaries (`data/resumos.json`, 6 MB) are not read whole by the pages: `tools/slices.mjs` cuts them in the web build into `data/resumos/<NN>.json` (NN = initiative id % 64), and `ResumosService.for$(iniId)` fetches only that shard (about 90 KB), cached per shard. A shard carries only the `sources` its own items cite (one receipt per text), not all 2,230: with all of them each shard was 2.2 MB. `ng serve` has no shards, so a 404 falls back to the full file.

**What a screen loads first (WP10).** Three screens fetch their big file only when it is needed. **/procurar**: `parties.json` only; `votes.json` (4.7 MB) and `deputies.json` come on the reader's own focus of the field, a first character or a chosen theme (the automatic focus on arrival does not count); the company index, `tutelas.json` and `influencia.json` still wait for 3 characters or a NIF. **/seguir**: the company-name index (~1 MB) is fetched only when a followed entity has a contract published after the last visit; with no follows it is never requested. **/entidades**: the 40 KB head (`entidades-top.json`) paints the page; `entidades-lista.json` (5 MB) follows only on a search or filter, on «Ver mais» past the head's rows, or when the CSV asks (`wantFull`). **CSV (WP12).** `web/src/app/core/csv.ts` builds every spreadsheet (BOM, `;`, `
`, quoted cells, decimal comma) and is pure, so `tools/test/csv.test.mjs` tests it under Node; the five screens (`painel`, `ministerios`, `categorias`, `municipios`, `entidades`, `entity`, `budget`) only map their filtered rows to columns and hand over their `sources[]`. The Agenda's rules file (`painel/agenda.rules.ts`) keeps its column list and the `.ics`. Measured by `npm run smoke`: procurar before typing 0.12 MB, entidades before any filter 0.23 MB.

### Design rules

The site must look the same everywhere. **The design system is owned by [`design.md`](design.md)**: principles,
foundations, colour, symbols, navigation, components, charts, motion, the phone layer, words and accessibility. The rules below
are its short summary. Where they differ, design.md wins.

1. **Same element, same look, everywhere.** A shared look is one class in `web/src/styles.css`, never re-styled
   inside a component. A new kind of element: add its class there and a line here.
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
    (`vp-section-nav`, in the app shell, fed by `core/sections.ts`) — one card per screen with its symbol, the chosen one in the section's tint ([design.md §5, §7, §8](design.md#8-navigation)),
    sliding to the next. Each section opens on its landing page (`/parlamento`, `/dinheiro`: `.hub-cards`), one
    big card per screen with its number and a small chart from real data (`vp-mini-viz`), never decoration.
17. **Key numbers:** `.strip` — big number, short label, sources; 2 × 2 on a phone.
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
    `core/auto-reveal.service.ts` (started by the app shell) finds every bar with a shared bar class (`.rank-bar`,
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
    Accessibility of the lists (design.md §12): the count line is a polite live region, the phone filter sheet moves focus in and back (`vp-filter-sheet`, or `sheetFocus()` in `shared/sheet-focus.ts` for the two lists that draw their own sheet), and `npm run smoke` checks names, ids, one `h1` and aria targets on every route.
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
    same parts in the same order: `vp-fin-head` (name, question from `core/sections.ts`, Contratos' four lists as tabs `?lista=`) →
    `vp-fin-counts`, two or three key numbers exactly as Deputados has them (`.strip.counts`: number + (i), a few-word label; the
    explanation behind the (i); the user rejected sentence cards above the numbers, 26 Oct) → one chart (its form
    is the screen's own; its "how to read" behind *Como ler* ⓘ; the filters that change it, as Deputados: underline tabs and .choice buttons inside the chart section) → the sticky `.filter-bar` (search · narrowing · order · Limpar) →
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
| **Public follows** | A citizen follows one **law** by email or push, no account | Party and deputy follows stay in the browser or RSS: never on the server (GDPR art. 9) |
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
cron (after the 05:00 pipeline, and hourly for urgent types)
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
| `public_follow` | Citizen follows of **one law**, by verified email or push endpoint, no account; double opt-in |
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
- **No political opinion on the server:** no stored quiz answers, no server-side party or deputy follows. Laws,
  topics, companies and professions only.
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
