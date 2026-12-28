# tools

Build-time scripts. They download the official files, keep an untouched copy in
`web/public/data/raw/`, and write the JSON the site reads, with a receipt for every value.
None of this runs in production.

| Script | Output |
|---|---|
| `run.mjs` | Runs `parties`, `votes`, `summary`, `glossary`, `deputies-activity` into `.data-next/` and swaps it in for `web/public/data` only when all five passed. A failure leaves the site's data untouched (the partial run stays in `.data-next/` to inspect). Each URL is downloaded once per run (`.data-cache/`), so scripts sharing a file cite the same version. **A new copy is kept only when the data we publish changes**: a file whose fingerprint changed but whose JSON output is the same keeps the previous copy as its receipt (`copiedAt`), so the data does not count as changed (no commit, no history day). Raw copies no receipt points to are deleted after the swap |
| `derived.mjs` | Run by `run.mjs`, from the Portal BASE zips: contracts 2022–26 and the modifications of every one of those contract years (`MODIFICATION_YEARS`), the CPV list once per run. Writes `web/public/derived/` (**not committed**, built at deploy, kept in the Actions cache for the week, key `derived-v<DERIVED_RULES_VERSION>-<week>` from `derived-key.mjs`, rebuilt on the first run of each Monday (UTC); exit 3 = already built this week): `barometro.json` (figures B1–B4, B6–B16; B14 also compares the reported close with the planned end; B16 = award criterion; an unknown award criterion or `tipoFimContrato` value stops the build; B16 and the buyer tile count contests only). The contract rows are read in **both shapes** of the BASE file (the one of 8 Nov 2026 has the parties as objects, `CPV` as a list and the criterion per lot: `normaliseContract` in `lib/base.mjs`), and a third shape stops with "the file's shape changed (…)"; the derived cache falls back to the newest older `derived-v…` entry (`restore-keys`) and the workflows stop before the build when `web/public/derived/index.json` is missing, `entidades/<NNN>.json` + `entidades-index.json` (a page for every NIF in a company/body range with 3+ contracts in 2025–26: 20 003; rows carry the framework's name and the tender documents link, buyers the price-only share, both sides the contracts resolved, revoked or annulled), `agenda/` (services and leases ending in the next year, by district, plus `painel.json`: district × category × kind × month cells and the 4 000 biggest open contracts), `categorias.json` (one market per CPV division: totals 2024–26, direct awards, the wall at 20 000 €, the share of the 3 biggest suppliers, repeat buyer–supplier pairs, top 10 suppliers and buyers by amount, the 5 biggest contracts; medians across divisions; and `flow`, the Finanças hub's "Para onde vai o dinheiro": the 60 biggest buyers of the year, each with its 3 biggest sellers, the rest kept as euros so every node is a whole total), and, only with `VP_SIOE=1` (off until the DGAEP licence answer), `municipios.json`. Also `derived-sources.json` in the data folder so the zips' raw copies are kept and the site shows their receipts. Rules R1–R20 in `lib/base.mjs`, thresholds in `lib/constants.mjs`, one figure per function in `lib/barometro.mjs`; stop checks (spec §9) fail the build and the published copy stays (among them: `categorias.json` and the entity accounting must give the same total for each year, `categorias total ≠ accounting total for <year>`). `VP_DERIVED_REFRESH=1` rebuilds, `VP_DERIVED_DIR` moves the output. `tools/takedown.json` lists NIFs removed on request (empty at launch) |
| `lib/base.mjs`, `lib/constants.mjs`, `lib/barometro.mjs`, `lib/entities.mjs`, `lib/agenda.mjs`, `lib/categorias.mjs`, `lib/municipios.mjs`, `lib/sioe.mjs`, `lib/elections.mjs` (B15: the CNE's election dates, read from its pages and cross-checked; B11–B15 are in `lib/barometro.mjs`, see docs/dinheiro/build-spec-b11-b16.md) | The Dinheiro core (docs/dinheiro/build-spec.md). Pure functions, covered by `npm test` (`tools/test/`, `node --test`, synthetic rows only) |
| `concursos.mjs` | `web/public/data/concursos.json` (D8, Oportunidades): the open tenders, from the Portal BASE notices (IMPIC, dataset id pinned in `lib/constants.mjs`), the current year and, in the first half of the year, the previous one. Daily, optional step after `derived.mjs` (reads its `entidades-index.json` to link buyers to their page). Rules T1–T8 in `lib/concursos.mjs` (T8: the days for proposals of each tender, `PrazoPropostas`, and the median per listed buyer and for the country, `windows`); stops on >1% unreadable or unknown notices, or fewer than 100 open |
| `lib/xlsx.mjs`, `lib/fundos.mjs` | The .xlsx reader (no package, row by row: the PRR sheet is 300 MB of XML) and the EU funds rules F1–F8 (D4: F5 PRR project dates, F6 project amounts and loans, F7 PT2030 execution, F8 PRR by head-office concelho on `municipios.json`; a head-office join that misses over 2% of the names is left off and listed in `partial`). `derived.mjs` reads the PRR entities and projects and the PT2030 operations as a stage of its own: a failure builds the pages without funds, lists it in `derived/index.json` `partial`, and `run.mjs` turns the job red after the deploy (the cache is not kept, so the next run retries). Writes `derived/fundos.json` and `funds` on each page, and a funds-only page (`fundsOnly`, no supplier or buyer side) for every named recipient without a contract page; its person-shaped-name stop check has its own baseline (`personShapedFundsBaseline`) |
| `lib/official.mjs` | Shared helpers: find the current legislature, download (5 min timeout, retries, shared within a run via `VP_CACHE_DIR`), keep the raw copy, build receipts (`fact()`), write output (to `VP_OUT_DIR` when `run.mjs` sets it) |
| `deputies-activity.mjs` | `web/public/data/deputados/<id>.json` + `shared.json`: each current deputy's initiatives, speeches, questions, rapporteur roles, hearings, trips and votes against their group. Also `deputados/respostas.json` (how each recipient answered the questions, ANSWERS_RULE in `lib/respostas.mjs`), `deputados/respostas-documentos.json` (each question's answer PDFs, ~1.4 MB, loaded only when a question list opens) and `deputados/perguntas-documentos.json` (each question's own document link, ~1.6 MB, the same). `shared.json` (~2.6 MB, was 3.8) no longer carries a question's `file`, and carries instead, copied from `votes.json` / `activity.json` of the same run (`lib/deputies-shared.mjs`, covered by `tools/test/deputies-shared.test.mjs`): per initiative `vote` (the brief of its latest generalidade vote: result, dates, final result, unanimity, each party's position), `committees` (iniId → competent committee, for every initiative a deputy page lists) and `voteParties`, with their rules in `src.vote` / `src.committee`. So `/deputado/:id` loads neither `votes.json` nor `activity.json` |
| `parties.mjs` | `web/public/data/parties.json` + `logos/`: every registered party, seats, parliamentary leader, deputies |
| `votes.mjs` | `web/public/data/votes.json` + `activity.json` + `percurso.json` (every phase and vote of every initiative, by stage: `lib/stages.mjs`; each phase's committee votes, kept apart from the plenary ones; each initiative's rapporteurs and the initiatives debated together with it: `lib/initiative-links.mjs`): every first-reading plenary vote with its official description and notes, each party's position, named deputies, source contradictions and repeated records flagged |
| `events.mjs` (+ `lib/events.mjs`) | Run after `run.mjs` by the PROD job (data job, «Events of the day for Seguir»; `continue-on-error`). Compares `activity.json` + `percurso.json` of git HEAD (the data committed in release) with today's and writes `web/public/data/events/<day>.json` (only on a day with a change) and `events/index.json` (the last 90 days; older day files are deleted): one item per initiative that changed (`nova`, `fim`, `fase`, `voto`, the first that applies), every new plenary vote on it, and per party the day's votes summed into one line (a burst of 30 votes is one line). Every sentence is written by `lib/events.mjs` (`itemText`, `partyText`). No person: initiatives, parties and votes only. A phase the stage rule does not know, or a stage that moved back, makes no event: it is in the file's `unreadable` and a `::warning` in the log. «Novo» = the day Relator saw it: what an earlier file reported is not reported again. run.mjs's swap removes the folder, so the script first puts the committed files back from git. Replay: `node tools/events.mjs --prev <rev> --today <rev> --day YYYY-MM-DD --out <dir>`. Test: `tools/test/events.test.mjs` |
| `dispatch.mjs` | Run last by the PROD job (deploy job, «Email alerts of the day»; `continue-on-error`), once the new data is live: asks the Worker to send the day's email alerts (`POST /api/dispatch`, `worker/dispatch.mjs`), batch after batch. Needs `DISPATCH_SECRET`; without it, does nothing. Safe to run again (one email per subscriber per day); the Worker's 14:00 UTC cron sends what it missed. Test: `tools/test/worker-dispatch.test.mjs` |
| `history.mjs` | Run after `run.mjs` (the PROD job does). A day the data changed: that day's numbers (`lib/pulse.mjs`) go to R2 as `history/<date>.json` = `{ date, savedAt, commit, format: 3, missing, pulse }` (create-only, first run of the day wins; the bucket lock forbids overwrite and delete). Nothing else goes to R2: the full data of each day is in git. Older days keep their format 2/1 contents. Writes `web/public/data/history.json`. Bucket in `tools/r2.config.json`; keys only in `VP_R2_ACCESS_KEY_ID` / `VP_R2_SECRET_ACCESS_KEY` |
| `lib/s3.mjs` | S3 request signing for R2, no dependency (checked against the AWS test vector) |
| `summary.mjs` | `web/public/data/summary.json` (~50 KB, ~7 KB gzipped): the home page's numbers, the 24 latest first-reading votes (the home list «O Parlamento agora»), the 24 projetos/propostas de lei most recently approved in the final overall vote, and the votes per theme (the 15 permanent committees + "no competent committee", the same counts as the /votacoes theme filter with type «Todas»; stops unless they add up to the votes total, minus votes of non-permanent committees, which have no filter option). No download: derived from `votes.json`, `parties.json` and `activity.json` of the same run, citing their receipts; stops if a count disagrees with the file it repeats. `node tools/summary.mjs` alone rebuilds it from the data in `web/public/data` |
| `glossary.mjs` | `web/public/data/glossary.json`: the AR glossary, every paragraph and cross-reference, word for word |
| `ideias-atos.mjs` | `web/public/data/ideias-atos.json` (~260 KB): every projeto and proposta de lei of the legislature (602 on 14 Nov 2026), one row each: authors as the file names them, committee, official title, number, day handed in, `outcome` (`lei` = published in the Diário da República, `rejeitada`, `curso`). «O que defendem» reads it, not `votes.json` (the game «Diz e faz» that it was made for was retired on 24 Nov 2026; «Às claras» reads `votes.json` through the Vota tu pool). Reads `votes.json` of the same run, no download, cites its receipt. Nothing is attributed to a party or a theme here: the game does that (`gameParty`, `buildActs`). A stage the script does not know stops the run. Optional step. Test: `tools/test/ideias-atos.test.mjs` |
| `primeira-vez.mjs` | `web/public/data/primeira-vez.json`: the facts and swipe cards of «A tua primeira vez a votar», read from three CNE FAQ pages (`cne.pt/faq2/95\|106\|108/3`), two Portal do Eleitor pages and the CNE's «Esclarecimentos · Dia da eleição» (a PDF, read by `lib/pdf-text.mjs`: who may vote when the name is not in the books, and who may go into the booth with you) and the gov.pt guide «Votar em eleições portuguesas» (HTML: blank and null votes, the early-vote letter and its day, the digital document). Questions and answers word for word; the numbers the art reads (opening and closing hour, registration age, early-voting days) by one fixed rule each; a card is a first-person question whose official answer starts «Sim» or «Não». Rules in `lib/primeira-vez.mjs`, covered by `tools/test/primeira-vez.test.mjs`. **Stops** (nothing written, the site keeps the last file) on a page with no FAQ rows, a question that is not on its page with its exact text or has no answer, a missing number or word, an unknown ordinal word, a renamed rich-text field, fewer than 8 cards or fewer than 3 of either verdict. An unreachable site keeps the last copy. Waits 10 s between CNE requests (its robots.txt `Crawl-delay`). Optional step |
| `budget.mjs` | `web/public/data/budget.json` (D1, D6, D1.2): each budget's money by area (approved, spent, month by month), the final vote of each budget law with the seats of the day, the COFOG groups, and each year's State account (Conta Geral do Estado) as Parliament voted it, from AR Atividades (`AtividadesGerais.Relatorios[]`, `Tipo` "CGE"; rules in `lib/accounts.mjs`, the vote line read by `lib/vote-line.mjs`). Downloads Atividades with the shared helper, so the run keeps one copy with `influence.mjs` |
| `amendments.mjs` | `web/public/data/orcamento-alteracoes.json` (D1.1): counts per proposer and the approved amendments; and `orcamento-alteracoes/<ano>.json` (compact, one per budget year): every other amendment (rejected, not voted, still to vote), loaded by the site only when the list opens. Each row: official number, titles, state, `Tipo`, date, PDF, `Tema`, every vote as published (`Votacoes`), and the avocation requests (`Requerimentos`). Rules in `lib/amendments.mjs`; an empty year file (`null`) is skipped |
| `influence.mjs` | `web/public/data/influencia.json` (Influência): committee hearings and audiences from AR Atividades (`DAatividades`), committee names from Atividade dos Deputados (`CmsAb` → `CmsNo`), opinions requested / received and public consultations from Iniciativas. A hearing joins an initiative only by the id the Iniciativas file cites. Also `plenario.json` from the same Atividades download (motions, Government programme, interpelações, elections to bodies: `lib/plenario.mjs`), for `/votacoes`. Optional step in `run.mjs` (a failure keeps both published copies); over 20 records it cannot read in part stops it |
| `lib/plenario.mjs`, `lib/respostas.mjs` | The rules of `plenario.json` (MOTIONS_RULE, ELECTIONS_RULE) and of the answers by recipient (ANSWERS_RULE, ANSWER_DOCS_RULE). Pure functions, covered by `tools/test/plenario.test.mjs` and `respostas.test.mjs` |
| `governo.mjs` | `web/public/data/governo.json`: the Government in office from portugal.gov.pt (the root redirects to the current `/pt/gcNN`; one page per «Área de Governo» of its menu, data in the page's `__NEXT_DATA__` block: holder, start/end dates, history, biography; the Prime Minister's page), joined with `deputados/respostas.json` (questions due, answered, open, median days, matched by post with both spellings Ministro/Ministra), `influencia.json` (committee hearings whose list of people heard starts with the post) and `votes.json` (Government bills). No `needs` (reads only JSON). Optional step; stops under 10 ministries, a page without `__NEXT_DATA__` or a holder, or fewer than half the ministries matched in `respostas.json` |
| `eu-register.mjs` | `web/public/data/registo-ue.json`: organisations with a Portuguese head office in the EU Transparency Register (daily XML, 118 MB). Drops by rule the "Self-employed individuals" category, addresses, phones and `infoMembers` names. No `exportDate` in the output, so a new raw copy is kept only when a Portuguese entry changes. Optional step; stops on a `numberOfIR` mismatch, a non-€ amount or under 150 rows |
| `lib/influence.mjs` | The rules of both, pure functions, covered by `tools/test/influence.test.mjs` |
| `web/src/app/core/util/csv.ts` | Not a script: the spreadsheet every Finanças list exports (BOM, `;`, CRLF, quoted cells, header lines with the filters and each source's SHA-256). Pure, so `tools/test/csv.test.mjs` runs it under Node |
| `slices.mjs`, `lib/slices.mjs` | Run in the web build (`web/package.json` `build`: after `sitemap.mjs`, before `prerender.mjs`), into the build output only, nothing committed: `data/sources.json` (every `sources[]` entry of the files the Fontes tab lists, once per id, earliest `fetchedAt`, plus the party logos), `data/resumos/<00-63>.json` (`resumos.json` by initiative id % 64, same shape) and `derived/agenda/onde/<00-99>.json` (contract id → agenda shard, by the id's last two digits; a contract in two districts keeps the first shard). Pure functions covered by `tools/test/slices.test.mjs`. The dev server (`ng serve`) does not have these files, so every reader falls back to the big file when a slice answers 404. 165 more files in the deploy count against `prerender.mjs`'s `FILE_LIMIT` |
| `test/e2e/cdp.mjs`, `test/e2e/privacy.mjs`, `test/e2e/smoke.mjs` | Browser checks of the production build, run by hand (not in `npm test`: they need a browser and `npm --prefix web run build`; no dependency, raw DevTools protocol over a headless Chrome/Edge: `CHROME=<path to chrome.exe or msedge.exe>`). `cdp.mjs` = the static server (the site's CSP, the SPA fallback) and the protocol client. `privacy.mjs` = no cookies, storage or foreign requests. `npm run smoke` = every route (the sitemap's static routes plus one id of each detail page) at 390 and 1280 px: no console error or CSP violation, no sideways scroll, nothing still loading, not the not-found page, one `h1` and a `main`, no duplicate ids, aria targets that exist, buttons and links with a name, images with `alt`; the counts of Registo UE, Audições, Audiências and Votações without committee against their JSON; three flows (deep link past page one, Back keeps the filter, keyboard); and the JSON bytes per screen against a budget (`SMOKE_BUDGETS=fail` fails over budget, default prints a warning; `SMOKE_FILES=1` lists the JSON files behind each budget on stderr). `SMOKE_ONLY=/votacoes` runs one route (in Git Bash set `MSYS_NO_PATHCONV=1`). **Not checked yet (needs network): whether Cloudflare serves `/data/*.json` compressed**: `curl -sI -H "Accept-Encoding: br, gzip" https://relator.pt/data/votes.json` and write its `content-encoding` here |
| `programas/` (by hand, once per election) | `tools/frozen/programas/<PARTY>.json`: a party's election programme as verified proposals (quote word for word + PDF page, an AI summary used only as a label, sub-themes from `core/site/themes.ts`). Not in `run.mjs`: programmes do not change after an election, and `run.mjs` replaces `web/public/data/` whole. Method, rules and cost in [`programas/README.md`](programas/README.md). Done: all eight (IL, PCP, PAN, PS, L, BE, CH, AD = PSD + CDS-PP; 8,734 proposals; JPP has no national programme). `programas/game-cards.mjs` turns them into `web/public/programas/ideias-frases.json`, the quote cards of «Diz e faz» (7,506 on 16 Nov 2026, 4,079 of them dealable: `play: 1`, list items marked `list: 1`, and 13 of 14 themes offered, a thin candidacy sitting out a theme (`sitsOut`), see `programas/README.md` step 9; test `tools/test/game-cards.test.mjs`). |

```bash
npm run data     # run.mjs (all or nothing, except the optional steps: on failure their published copy is kept), stops at the first error
npm run history  # the day's numbers to R2 (needs the VP_R2_* keys); the PROD job runs it after the data step
```

Both scripts find the files on parlamento.pt themselves; no manual download needed.
Every script stops with an error, and writes nothing, when it cannot read the whole source: any register row it cannot read in full, any glossary text before the first term, any HTML entity it cannot decode, an acronym matching two parties, a seat holder with no group, a logo that is not a PNG, GIF or JPEG. A single record the rules cannot read (an initiative with an unknown vote-line token, a first-reading vote outside a plenary meeting, a question whose `ReqPerTp` does not match its `Tipo`, a date in an unknown format) is left out, or published without the odd value, with an `unreadable` flag; too many of them (Iniciativas: more than 1%, min 10; Atividade / Perguntas: more than 20) stops the run.

## When the daily PROD job stops

A step that stops no longer stops the run. In order:

1. **Each download** retries (5 tries over 150 s on a refused connection). A site that refused every try is not asked
   again for 3 min (`DOWN_FOR_MS`).
2. **Each source** whose site cannot be reached is read from the copy the published data cites, when it is still in
   `raw/` (a local run), checked by SHA-256 and cited with its own download date (`fetchOrKept` in
   `lib/official.mjs`). Every script of the run then uses that same copy, so no two files cite two versions of one file.
   The daily job runs on a fresh machine with no `raw/`: there the step exits UNREACHABLE and goes to point 3.
3. **Each step** that still fails, for any reason, keeps its published outputs (`outputs` in `run.mjs`).
4. **A second try in the same run**: if `.data-skipped.md` says a site was "unreachable", the daily job (`deploy-prod.yml`, data job, «A site refused») waits 10 minutes and runs `npm run data` once more (derived pages are not rebuilt the same week; what passed is already published). A last copy downloaded by the same job less than 2 hours earlier (`FRESH_COPY_MS` in `run.mjs`) counts as today's data, not stale.
5. **The next day's run** (08:17 UTC, once a day; there is no other catch-up run): whatever is still on old data is asked again then, or by a manual run.

A failed step is deployed with its published copy and listed in `.data-skipped.md`: the job turns red after the deploy.
A source read from its last copy (the site was unreachable) turns the job red after the deploy, however recent the copy: the data was not updated today.
On the daily job an unreachable site is a failed step ("site unreachable, no last copy"): its published data is kept, as above.
A step that opens another step's raw copies (`needs` in `lib/steps.mjs`: `budget.mjs` reads the Iniciativas and
Informação Base copies of `votes.mjs`) is not run when that step did not pass: those copies exist only when it downloaded
in this run. Its published data is kept and the list says "not run: votes.mjs kept yesterday's data"; there is nothing to fix,
and it runs again in the next run in which `votes.mjs` passes.
Only a required step with no published copy (a first run) or the checks after the steps (one legislature, every
value backed by a receipt) stop the data step; the job then still deploys the code, with the committed data.

The script errors below therefore no longer stop the run on their own; they show up in that list, and the step keeps
yesterday's data until it is fixed:

| Stop | Meaning | What to do |
|---|---|---|
| `Logo … not kept` (parties.mjs) | The register served something that is not an image (e.g. an error page) | Wait for the next day; still failing → check the logo link on tribunalconstitucional.pt |
| `… records cannot be read (limit N)` (votes.mjs, deputies-activity.mjs) | Too many records the rules cannot read (unknown vote-line tokens, votes outside the plenary, `ReqPerTp` vs `Tipo`, unknown dates): the format may have changed | Code change: check the file, then the rule |
| `has no author` / `has no "Entrada" phase` / `Unexpected vote result` (lib/activity.mjs) | Backstops: votes.mjs leaves such initiatives out first (flag `unreadable`), so these only fire if that check is bypassed | Code change: check the file, then the rule |

## When the data is published with flags

A file that reads fine but changed much more than usual against what is already published, or that disagrees
with itself, does **not** stop the job: the data is published as the file gives it, with a flag (changes: same
legislature only):

| Flag | Meaning | Shown on the site |
|---|---|---|
| `unreadable` (votes.mjs, deputies-activity.mjs) | A record the rules cannot read: left out (initiative, question) or published without the odd value (e.g. a date), until the official file is corrected | Notice at the top of every page, one line per record |
| `vote-gone` (votes.mjs) | A vote we published is no longer in the Iniciativas file | Notice at the top of every page |
| `vote-changed` (votes.mjs) | A published vote's result or official line (every party's position) changed. A vote is a one-off event: any change is flagged | Note on the vote's page with the earlier values; notice |
| `deputy` (deputies-activity.mjs) | A deputy with 20+ entries in any activity list (initiatives, speeches, questions, reports, hearings, votos, trips) now has less than half, or a list now at 20+ is more than double. Compared with the previous version only | Note under that deputy's activity tiles, with the previous count; one notice line per list (how many down, how many up), names folded under it |
| `seats-total`, `party-seats`, `register`, `leaders` (parties.mjs) | Seats counted + deputies without a current status moved by more than 5; a party's seats by more than max(3, 25%); more than 2 fewer parties in the TC register; no parliamentary leader where some were published | Notice at the top of every page |
| `bios` (parties.mjs) | More than 10% fewer deputies with a biography in the Registo Biográfico file | Notice |
| `glossary` (glossary.mjs) | More than 10% fewer terms in the official glossary page | Notice |
| `final-results-differ` (votes.mjs, from lib/activity.mjs) | An initiative's "Votação final global" votes have different results in today's file. Not a change against the published data: raised on every run while the file says so, also with **accept_data_drop** | No final result shown; a projeto de lei is left out of the final-vote counts and of "publicados sem votação final global"; notice (second group, "o ficheiro oficial dá valores que não concordam entre si") |

Every sentence about a flag (site notice, page notes, GitHub issue, Actions log) is in
`web/src/app/core/flags/flag-catalog.ts`, with its template syntax. To add a flag: an entry there, a sample in
`tools/check-flags.mjs` (the TEST build fails when a sentence would have a hole), then raise it in the script.

A flag keeps its first baseline (the previous value and the day of that file version) until the value is back
within the tolerance, or the vote is back in the file. Except `deputy`: the official file moves activity counts
both ways from day to day, so it compares with the previous version only (a rerun on the same files keeps its flags). `run.mjs` gathers every flag into `web/public/data/flags.json`
(the site's notice) and `.data-flags.md`; the job keeps **one GitHub issue** "Dados suspeitos no ficheiro oficial"
open while there are flags (GitHub emails you), updates it only when the list changes and closes it when it is empty.

What to do: check on parlamento.pt / tribunalconstitucional.pt. The file is wrong → nothing, the flags stay until
it is fixed (worth telling the AR). The change is real → *Run workflow* with **accept_data_drop**: published without
flags, and the next runs compare against the new values.

To ship a code change while an official file is wrong: *Run workflow* with **skip_data** (builds and deploys
the data already committed; no download, no history).

## Weekly sources (lib/weekly.mjs)

Four sources change a few times a year and sit on sites that often refuse GitHub's runners, so they are asked **once a week**
(the week starts on Monday, like `derived/`): the **TC party register** (inside `parties.mjs`), **`primeira-vez.mjs`** (CNE +
Portal do Eleitor) and **`glossary.mjs`**. Everything else stays daily.

The failure rule is the same as for daily sources, with a week as the window:
- Not fetched yet this week = **due**: the run asks the site (2 connection tries, not 5: `WEEKLY_NETWORK_TRIES`, a refusal from these
  hosts lasts minutes to days). Refused → the last copy is read; tomorrow it asks again, every day, until it works.
  **Grace window:** while that copy is under 28 days old (`WEEKLY_GRACE_MS`) the job stays green with a `Weekly source refused`
  warning; from 28 days on it turns **red** (the report job) like any other source. These registers change a few times a year, so a
  short refusal leaves nothing stale. (Daily sources have no grace: any last copy older than 2 hours is red.)
- Fetched this week → not asked again, the published data stays, **not** a failure.

"Fetched this week" = a file per source in `.weekly/`, written only after a real download (never after reading a last copy).
Under `run.mjs` the mark is first held in `.weekly-pending/` and moved to `.weekly/` only if the step passed and the new data
folder was swapped in, so a page that answers 200 but empty (the TC has done this), numbers that fell, or a stopped run leave the
source due. CI
keeps it in the Actions cache (steps 3b restore, 4d save; saved even when the job is red for another reason).
`VP_WEEKLY_REFRESH=1 node tools/<script>.mjs` asks the site now; locally delete `.weekly/` for the same.

## resumos-report.mjs — did the register of law texts run? (step 4c/10)

**No AI since 2026-11-18 (Haiku off, owner's decision: no paid summaries).** `resumos.mjs` now only registers each new official
text (downloaded once: link, SHA-256, page count, receipt) and keeps the summaries made before that date as the fallback for laws
with no explanation package yet. The register is what the Gemini job (`explicacoes.mjs`, step 8b) picks new laws from. No API
key, no SDK (`package.json` has no dependency left).

**Blank text links (18 Nov 2026).** Parliament's export once left `IniLinkTexto` empty for 1,011 initiatives whose texts were still
online. Up to 20 blank links: the link already published is kept (`resumos.mjs` and `votes.mjs`). More than 20: `resumos.mjs`
fails with a message naming them, so the job is red (the report job) while the site keeps the published links; it turns green by itself once
the file has its links back. `accept_data_drop` = the links really went. `lib/health.mjs` also fails `votes.json` when votes with a
text link fall by more than 30%.

`resumos.mjs` runs inside step 4/10 (last of its scripts), so it has no step line of its own. Step **4c/10 · Law texts for
Gemini: what happened** runs `node tools/resumos-report.mjs` right after: read-only, never fails the job. It says whether
`resumos.json` was written today (ran and published) or is older (failed or skipped, published copy kept), how many texts are
registered (and how many today), and whether `.data-skipped.md` lists `resumos.mjs`. Same text goes to the run's Summary page.
Today's counts are the `resumos: sem IA. …` line in the 4/10 log.

## explicações: 3 folders (7 Dec 2026; plan `docs/ToDo/plano-organizar-explicacoes.md`)

The AI explanation of every law (a simple title, a card text, six sections) lives in three folders of `tools/explicacoes/`, plus one folder for the machine:

| Folder | What | On the site |
|---|---|---|
| `votatu-opus/<id>.json` | the final package of a Vota tu law, rewritten by Claude Opus in plain Portuguese (with `made`, `sha256` and, never published, `notas`) | yes |
| `gemini/<id>.json` | the final package written by Gemini, in the one format (six sections, «Na prática» last) | yes |
| `por-fazer/<id>.json` | a law still to do: a stub `{ porFazer: true, link, pages, sha256 }` (no `cardText`), or Gemini's draft in progress. `redo: true` in the state = a law that was in the old format (no `naPratica`) and is written again, first in the queue; while it waits it is **off the site** (the page shows the old summary) | no |
| `motor/` | `state.json` (the ledger of every law), `briefs/` (writer v5, checker v2, fix v5, `BRIEF-votatu.md`, `BRIEF-claro.md`), `trabalho/` (checker reports, refused answers and drafts, only of laws in progress), `.cache/` (PDFs and text, git-ignored) | no |

**One rule:** every law of `state.json` is in exactly one of the three folders, and every file has an entry in the state: `status` `opus` → `votatu-opus/`, `publish` → `gemini/`, `null` or `review` → `por-fazer/`. When a law's loop ends in `publish`, `run` moves its file `por-fazer/` → `gemini/` and deletes its files in `motor/trabalho/` (at the start and end of every run, also without a key). If a law's text changes (the SHA-256 in `resumos.json` differs from its Opus file), `run` deletes the Opus file (git keeps it) and Gemini writes the law again.

**Who writes what.** Gemini (`tools/explicacoes.mjs`, the daily job `explicacoes-gemini.yml`) writes every law that has no package; Claude Opus, in a session, rewrites the Vota tu laws Gemini wrote (`tools/explicacoes-claro.mjs`, below). No human review in the job.

### explicacoes.mjs — Gemini

`node tools/explicacoes.mjs [run|status|publish|numbers|validate]`. `gemini-3.5-flash-lite`, loop write → check → fix → check (2 fix rounds at most); rules in `tools/lib/explicacoes.mjs` (tested): word counts, card and title limits, party names and tooling words are judged by script. Plain language is part of the checker's job (section O), and before each verdict the script adds two issues while a fix round is left (`budgetIssues`): the six sections over the **published** cap (300 / 450 / 600 by tier) and a missing simple title. At the last round a law is published as it is. A law that ends in `review` stays in `por-fazer/` and the site keeps its summary.

- **Queue:** what is in flight first (fix, check, write), then `redo` laws, then Vota tu laws, then `lei` kinds, then the shortest. No page limit; laws over 10 pages always go alone in a call. A law parked as `stuck` (refused three times, or its text unreadable) gets a fresh set of tries the next day, three times, then once a week for good (`reviveStuck`), and the retry prompt says why its earlier answers were refused (lib `refusedBefore`); a plain `review` (the checker still found fault after every fix round) starts again from nothing a week later, for good. A law that fails never reaches `gemini/`: it stays in `por-fazer/` until it passes.
- **New and changed texts (automatic):** `resumos.mjs` (prod job, 08:17) registers every new official text in `resumos.json`; the next Gemini run adds it to the state with a stub in `por-fazer/`, writes it, and moves it to `gemini/`. When an official text changes (new sha256), the law goes back to `por-fazer/` as `redo` (its old Gemini package is deleted; an Opus one only on a real sha256 change, never when the law is just missing from that day's `resumos.json`). A law no longer in `resumos.json` is not called.
- **`publish`** (no key, no call) writes `web/public/ia/explicacoes.json` (outside `data/`, which `run.mjs` replaces whole) with `buildPackages`: first `votatu-opus/`, then `gemini/`; a package whose law text changed (SHA-256 differs from `resumos.json`) is left out; the title falls back to the summary's `plainTitle`; notes for the builders (`duvidas`, `notas`, `revisao`) never go out. A stub or draft in `por-fazer/` is never read. Rewritten only when a package changed. It also writes `web/public/ia/titulos.json` (id → simple title, for the closed rows of the lists). `slices.mjs` cuts it into `ia/explicacoes/<00-63>.json` in the build. In `deploy-prod.yml` the build job runs `publish` before the build; the Gemini `run` and its commit of `tools/explicacoes/` live in `explicacoes-gemini.yml`.
- **503 "high demand"** is the model being full for every key: backed off across calls (20 s, doubling to 5 min, reset by any accepted call), and the run ends after `VP_EXPL_GIVEUP_MINUTES` (15) with no accepted call; the laws stay queued. Every refused call is logged (`Gemini recusou a chamada N`) and kept in `state.json` → `runs[].rejected`.
- **Batches:** one call carries up to 3 short laws of the same stage (each at most 10 pages, at most 24 together; `planBatches`). Longer laws, laws sent as a PDF and any law that failed inside a batch go alone. The answer is `{"items":[…]}`, matched by `id` and judged law by law.
- **Vota tu laws** (`votaTu: true`, from `poolIds`) get the game's rules on top: `BRIEF-votatu.md` is appended to their prompt (card 15–35 words with the change against today, neutral words, author secret), their drafts must carry `naPratica` (`checkVotaTuDraft`), and their checker report carries the **blind test** (`checkVotaTuReport`), a call of its own before each check (`BLIND_SYSTEM` sees only the simple title and the card of up to 20 laws); `votaTuIssues` adds the card checks and every blind-test tell (medium). They never share a call with a plain law.
- A fix of wording-only problems (`needsRecheck` false) is published without a second check; the fixer is told to fix only high and medium issues; a law sent as a PDF takes every amount from the page as printed.
- `numbers [id…]` checks every number of a draft against its law (free); `validate` runs the script rules on `gemini/` and `votatu-opus/`; `status` counts the state by status and the files per folder.
- Env: any variable ending in `_GEMINI_API_KEY` is a key (repo secrets `JIMLEN_`/`DMYTRO_`/`MAGDALENA_GEMINI_API_KEY`; used in turn, a key refused for the day is retired, the run ends when none is left; one Google project per key), `VP_EXPL_MAX_CALLS` (no cap by default), `VP_EXPL_MINUTES` (40), `VP_EXPL_MODEL`, `VP_EXPL_BATCH` (3; 1 = off), `VP_EXPL_ONLY` (ids, for a trial). Locally behind a proxy with its own certificate: `NODE_OPTIONS=--use-system-ca`.

### explicacoes-claro.mjs — the Opus pass over the Vota tu laws

Claude Opus, in the main session and by hand, rewrites a Vota tu law Gemini wrote to `tools/explicacoes/motor/briefs/BRIEF-claro.md` (everyday words, no legal references, sentences ≤ 25 words, short sections; the law is not redone). Commands: `next N` (the next laws, as text, with their sha256), `save <batch.json>` (refuses a lost rule number, legal words on the card or title, a party name, a card opening with who decides, «O Governo diz»; writes the final package to `votatu-opus/<id>.json`, deletes `gemini/<id>.json`, sets the state to `opus`), `check` (every Opus file), `status`, `report` (writes `docs/claro-antes-depois.html`). A number dropped on purpose is listed in `notas`, never published. Tests: `test/explicacoes-claro.test.mjs`. No AI call in the job.

`tools/explicacoes-migrate.mjs` is the one-off script that made this layout from the three old folders; it is deleted after the merge to `release`.

## perguntas/queue.cjs — the questions of the mini-percurso game (Claude Sonnet writes, scripts check)

Plan: `docs/ToDo/plano-mini-percurso-perguntas.md`; run plan for each session: `docs/ToDo/RUN-PLAN-perguntas.md`. Nothing here calls a
model: Sonnet writes `tools/perguntas/done/<iniId>.json` by hand following `BRIEF-perguntas.md`; the scripts prepare, check, move and publish.

```
node tools/perguntas/queue.cjs prep                 every item the game can ask → status.json (wave 1 laws + committee fallback, wave 2 resolutions)
node tools/perguntas/queue.cjs status               waiting / done / review / excluded per wave and card
node tools/perguntas/queue.cjs next [--count k] [--card id]   source text, group slugs, checklist (changes nothing)
node tools/perguntas/queue.cjs check <iniId|--all>  script checks (length, «?», banned words, abbreviations, names, numbers, fields); writes check.script
node tools/perguntas/queue.cjs exclude <iniId> "reason"       an item with no question
node tools/perguntas/queue.cjs ingest [--marks file]          failing → review/, owner marks (owner-marks.json) applied, grupos.json rebuilt
node tools/perguntas/queue.cjs groups | coverage [--wave 1|2|all]   vote warnings per group; groups that split each set of 4 parties (target ≥ 10)
node tools/perguntas/queue.cjs review [--card x] [--sample n] [--ids a,b]   writes review.html (✓ / ✗ / nota → owner-marks.json)
node tools/perguntas/queue.cjs publish              done/ → web/public/ia/perguntas.json (git-ignored); holds back a changed official text (textoSha)
```

State is files: `done/`, `review/`, `excluded.json`, `grupos.json`, `status.json`, `owner-marks.json`. Tests: `tools/test/perguntas.test.mjs`.
`publish` runs in `deploy-master.yml` (build job) and `deploy-prod.yml` (build job) before the build, like `explicacoes.mjs publish`, and never fails the deploy. Browser play-through of the game: `node tools/test/e2e/mini.mjs` (see its header).

## job-report.mjs (the daily job, in plain words)

`node tools/job-report.mjs [reportsDir]` (09-12-2026): writes «What happened to the data today» on the run's summary page. Input: `.data-skipped.json` (tools/run.mjs writes one object per step that kept yesterday's data: script, kind `failed | unreachable | numbers-fell | not-run | kept-source | partial`, and the script's own error line) and `.data-changes.md`. Output, per kept step: what it is, what happened, why (the exact message plus a plain-words meaning for the known ones), what the site shows meanwhile (yesterday's copy), what to do (often nothing). Only reads, always exits 0; the red check stays in deploy-prod.yml «Fail if a data step kept yesterday's data». `resumos-report.mjs` is the same idea for the law-text register (no AI since 2026-11-18; its heading no longer says Haiku). Tests: `tools/test/job-report.test.mjs`.

## check-standards.mjs

`node tools/check-standards.mjs`: keeps the screens standard (docs/design.md §7.4). Fails on a half-pixel font size, a typed comparison or vote-count sentence, a long row meta line, a hub-card question line, or a retyped party colour note. Run it before every commit that touches `web/src`.

Besides the rules in the script, it loads every `tools/standards/*.mjs`: **one rule file per library piece** (dates/money/numbers, row number, more, section head, selectors, ...), so parallel phases never edit the same file. A rule file is `export default { banned: [[ruleText, regexPerLine, allowedFilesRegexOrNull], ...], check?(files, add, rel) }`; `check` is optional and calls `add(rule, file, line, text)` for anything a line regex cannot see. An empty folder is fine. Catalogue of the pieces and their guards: docs/design.md §7.0.

`standards/vota-tu.mjs` (09-12-2026, plan abertura-jogos F8): the first screen of every Vota tu game comes from the shell in `vota-tu-entry.ts`. Rules: the hint and CTA wording (`Escolhe pelo menos N`, `Jogar com todos`, `Seguir com N`…) only there; `S.fieldPicker(` only through `fieldBlock()` (O teu percurso, the documented exception); `class="ent-` and `data-act="en-` only in `vota-tu-entry.ts`, `entry-pickers.ts`, `entry-scenes.ts`; a game never calls the old entry API (`entryLegacy`, `extra:`, `wrap:`).

`standards/strip.mjs` (07-12-2026, F7): a row of key numbers is `<vp-stat-strip [cells]>`: no `class="strip`, no `<vp-l3-facts>`/`<vp-fin-counts>`, no `.strip`/`.counts`/`.strip-n`/`.strip-l` rule in a component (only `styles.css` styles it), and a `.wk-tile` is a `button` or `a`. No allowance is left (Governo moved onto the component in F10).

`standards/rows.mjs` (07-12-2026, F10): a row that opens is `<li vp-orow>` + `<vp-orow-name>`: no `stats-row` / `toggle` / `row-btn` / `pm-row` class, no `class="all"` button with `aria-expanded`, no `<span class="caret"`. `standards/format.mjs` has no Governo allowance any more.

`standards/l3.mjs` (07-12-2026, F9): every detail page file listed in it must contain `<vp-l3-head` with a `[src]=` (Tema excepted) and no own `<h1>` (the «… não encontrado» branch keeps one); a `[path]="'x'` without a leading «/» fails everywhere. Add a new detail page to its `PAGES` list.

`standards/tabs.mjs` (07-12-2026): tabs that switch which dataset or section a screen shows are `<vp-tabs>` (`shared/ui/tabs.component.ts`); no `.view-tabs` / `.fin-tabs`, no `role="tab"` / `role="tablist"`, no `<nav class="…tabs">`. A choice of how the same data is drawn is `vp-switch`.

`standards/min-font.mjs` (07-12-2026): no `font-size` / `font:` shorthand under 12px anywhere in web/src (docs/design.md §2.2). Icon boxes sized by width/height and em sizes are not text sizes and are not checked.
