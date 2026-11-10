# tools

Build-time scripts. They download the official files, keep an untouched copy in
`web/public/data/raw/`, and write the JSON the site reads, with a receipt for every value.
None of this runs in production.

| Script | Output |
|---|---|
| `run.mjs` | Runs `parties`, `votes`, `summary`, `glossary`, `deputies-activity` into `.data-next/` and swaps it in for `web/public/data` only when all five passed. A failure leaves the site's data untouched (the partial run stays in `.data-next/` to inspect). Each URL is downloaded once per run (`.data-cache/`), so scripts sharing a file cite the same version. **A new copy is kept only when the data we publish changes**: a file whose fingerprint changed but whose JSON output is the same keeps the previous copy as its receipt (`copiedAt`), so the data does not count as changed (no commit, no history day). Raw copies no receipt points to are deleted after the swap |
| `derived.mjs` | Run by `run.mjs`, from the Portal BASE zips: contracts 2022–26 and the modifications of every one of those contract years (`MODIFICATION_YEARS`), the CPV list once per run. Writes `web/public/derived/` (**not committed**, built at deploy, kept in the Actions cache for the week, key `derived-v<DERIVED_RULES_VERSION>-<week>` from `derived-key.mjs`, rebuilt on the first run of each Monday (UTC); exit 3 = already built this week): `barometro.json` (figures B1–B4, B6–B16; B14 also compares the reported close with the planned end; B16 = award criterion; an unknown award criterion or `tipoFimContrato` value stops the build; B16 and the buyer tile count contests only). The contract rows are read in **both shapes** of the BASE file (the one of 8 Nov 2026 has the parties as objects, `CPV` as a list and the criterion per lot: `normaliseContract` in `lib/base.mjs`), and a third shape stops with "the file's shape changed (…)"; the derived cache falls back to the newest older `derived-v…` entry (`restore-keys`) and the workflows stop before the build when `web/public/derived/index.json` is missing, `entidades/<NNN>.json` + `entidades-index.json` (a page for every NIF in a company/body range with 3+ contracts in 2025–26: 20 003; rows carry the framework's name and the tender documents link, buyers the price-only share, both sides the contracts resolved, revoked or annulled), `agenda/` (services and leases ending in the next year, by district, plus `painel.json`: district × category × kind × month cells and the 4 000 biggest open contracts), `categorias.json` (one market per CPV division: totals 2024–26, direct awards, the wall at 20 000 €, the share of the 3 biggest suppliers, repeat buyer–supplier pairs, top 10 suppliers and buyers by amount, the 5 biggest contracts; medians across divisions; and `flow`, the Finanças hub's "Para onde vai o dinheiro": the 60 biggest buyers of the year, each with its 3 biggest sellers, the rest kept as euros so every node is a whole total), and, only with `VP_SIOE=1` (off until the DGAEP licence answer), `municipios.json`. Also `derived-sources.json` in the data folder so the zips' raw copies are kept and the site shows their receipts. Rules R1–R20 in `lib/base.mjs`, thresholds in `lib/constants.mjs`, one figure per function in `lib/barometro.mjs`; stop checks (spec §9) fail the build and the published copy stays. `VP_DERIVED_REFRESH=1` rebuilds, `VP_DERIVED_DIR` moves the output. `tools/takedown.json` lists NIFs removed on request (empty at launch) |
| `lib/base.mjs`, `lib/constants.mjs`, `lib/barometro.mjs`, `lib/entities.mjs`, `lib/agenda.mjs`, `lib/categorias.mjs`, `lib/municipios.mjs`, `lib/sioe.mjs`, `lib/elections.mjs` (B15: the CNE's election dates, read from its pages and cross-checked; B11–B15 are in `lib/barometro.mjs`, see docs/dinheiro/build-spec-b11-b16.md) | The Dinheiro core (docs/dinheiro/build-spec.md). Pure functions, covered by `npm test` (`tools/test/`, `node --test`, synthetic rows only) |
| `concursos.mjs` | `web/public/data/concursos.json` (D8, Oportunidades): the open tenders, from the Portal BASE notices (IMPIC, dataset id pinned in `lib/constants.mjs`), the current year and, in the first half of the year, the previous one. Daily, optional step after `derived.mjs` (reads its `entidades-index.json` to link buyers to their page). Rules T1–T8 in `lib/concursos.mjs` (T8: the days for proposals of each tender, `PrazoPropostas`, and the median per listed buyer and for the country, `windows`); stops on >1% unreadable or unknown notices, or fewer than 100 open |
| `lib/xlsx.mjs`, `lib/fundos.mjs` | The .xlsx reader (no package, row by row: the PRR sheet is 300 MB of XML) and the EU funds rules F1–F8 (D4: F5 PRR project dates, F6 project amounts and loans, F7 PT2030 execution, F8 PRR by head-office concelho on `municipios.json`; a head-office join that misses over 2% of the names is left off and listed in `partial`). `derived.mjs` reads the PRR entities and projects and the PT2030 operations as a stage of its own: a failure builds the pages without funds, lists it in `derived/index.json` `partial`, and `run.mjs` turns the job red after the deploy (the cache is not kept, so the next run retries). Writes `derived/fundos.json` and `funds` on each page, and a funds-only page (`fundsOnly`, no supplier or buyer side) for every named recipient without a contract page; its person-shaped-name stop check has its own baseline (`personShapedFundsBaseline`) |
| `lib/official.mjs` | Shared helpers: find the current legislature, download (5 min timeout, retries, shared within a run via `VP_CACHE_DIR`), keep the raw copy, build receipts (`fact()`), write output (to `VP_OUT_DIR` when `run.mjs` sets it) |
| `deputies-activity.mjs` | `web/public/data/deputados/<id>.json` + `shared.json`: each current deputy's initiatives, speeches, questions, rapporteur roles, hearings, trips and votes against their group. Also `deputados/respostas.json` (how each recipient answered the questions, ANSWERS_RULE in `lib/respostas.mjs`) and `deputados/respostas-documentos.json` (each question's answer PDFs, ~1.4 MB, loaded only when a question list opens) |
| `parties.mjs` | `web/public/data/parties.json` + `logos/`: every registered party, seats, parliamentary leader, deputies |
| `votes.mjs` | `web/public/data/votes.json` + `activity.json` + `percurso.json` (every phase and vote of every initiative, by stage: `lib/stages.mjs`; each phase's committee votes, kept apart from the plenary ones; each initiative's rapporteurs and the initiatives debated together with it: `lib/initiative-links.mjs`): every first-reading plenary vote with its official description and notes, each party's position, named deputies, source contradictions and repeated records flagged |
| `history.mjs` | Run after `run.mjs` (the PROD job does). A day the data changed: that day's numbers (`lib/pulse.mjs`) go to R2 as `history/<date>.json` = `{ date, savedAt, commit, format: 3, missing, pulse }` (create-only, first run of the day wins; the bucket lock forbids overwrite and delete). Nothing else goes to R2: the full data of each day is in git. Older days keep their format 2/1 contents. Writes `web/public/data/history.json`. Bucket in `tools/r2.config.json`; keys only in `VP_R2_ACCESS_KEY_ID` / `VP_R2_SECRET_ACCESS_KEY` |
| `lib/s3.mjs` | S3 request signing for R2, no dependency (checked against the AWS test vector) |
| `summary.mjs` | `web/public/data/summary.json` (~50 KB, ~7 KB gzipped): the home page's numbers, the 5 latest first-reading votes, the 5 projetos/propostas de lei most recently approved in the final overall vote, and the votes per theme (the 15 permanent committees + "no competent committee", the same counts as the /votacoes theme filter with type «Todas»; stops unless they add up to the votes total, minus votes of non-permanent committees, which have no filter option). No download: derived from `votes.json`, `parties.json` and `activity.json` of the same run, citing their receipts; stops if a count disagrees with the file it repeats. `node tools/summary.mjs` alone rebuilds it from the data in `web/public/data` |
| `glossary.mjs` | `web/public/data/glossary.json`: the AR glossary, every paragraph and cross-reference, word for word |
| `budget.mjs` | `web/public/data/budget.json` (D1, D6, D1.2): each budget's money by area (approved, spent, month by month), the final vote of each budget law with the seats of the day, the COFOG groups with what each cost (Eurostat `gov_10a_exp`, central government: one headline year, and every year from `FIRST_YEAR` in `groupMoney.history` for `/orcamento/area/:code`), and each year's State account (Conta Geral do Estado) as Parliament voted it, from AR Atividades (`AtividadesGerais.Relatorios[]`, `Tipo` "CGE"; rules in `lib/accounts.mjs`, the vote line read by `lib/vote-line.mjs`). Downloads Atividades with the shared helper, so the run keeps one copy with `influence.mjs` |
| `amendments.mjs` | `web/public/data/orcamento-alteracoes.json` (D1.1): counts per proposer and the approved amendments; and `orcamento-alteracoes/<ano>.json` (compact, one per budget year): every other amendment (rejected, not voted, still to vote), loaded by the site only when the list opens. Each row: official number, titles, state, `Tipo`, date, PDF, `Tema`, every vote as published (`Votacoes`), and the avocation requests (`Requerimentos`). Rules in `lib/amendments.mjs`; an empty year file (`null`) is skipped |
| `influence.mjs` | `web/public/data/influencia.json` (Influência): committee hearings and audiences from AR Atividades (`DAatividades`), committee names from Atividade dos Deputados (`CmsAb` → `CmsNo`), opinions requested / received and public consultations from Iniciativas. A hearing joins an initiative only by the id the Iniciativas file cites. Also `plenario.json` from the same Atividades download (motions, Government programme, interpelações, elections to bodies: `lib/plenario.mjs`), for `/votacoes`. Optional step in `run.mjs` (a failure keeps both published copies); over 20 records it cannot read in part stops it |
| `lib/plenario.mjs`, `lib/respostas.mjs` | The rules of `plenario.json` (MOTIONS_RULE, ELECTIONS_RULE) and of the answers by recipient (ANSWERS_RULE, ANSWER_DOCS_RULE). Pure functions, covered by `tools/test/plenario.test.mjs` and `respostas.test.mjs` |
| `eu-register.mjs` | `web/public/data/registo-ue.json`: organisations with a Portuguese head office in the EU Transparency Register (daily XML, 118 MB). Drops by rule the "Self-employed individuals" category, addresses, phones and `infoMembers` names. No `exportDate` in the output, so a new raw copy is kept only when a Portuguese entry changes. Optional step; stops on a `numberOfIR` mismatch, a non-€ amount or under 150 rows |
| `lib/influence.mjs` | The rules of both, pure functions, covered by `tools/test/influence.test.mjs` |
| `slices.mjs`, `lib/slices.mjs` | Run in the web build (`web/package.json` `build`: after `sitemap.mjs`, before `prerender.mjs`), into the build output only, nothing committed: `data/sources.json` (every `sources[]` entry of the files the Fontes tab lists, once per id, earliest `fetchedAt`, plus the party logos), `data/resumos/<00-63>.json` (`resumos.json` by initiative id % 64, same shape) and `derived/agenda/onde/<00-99>.json` (contract id → agenda shard, by the id's last two digits; a contract in two districts keeps the first shard). Pure functions covered by `tools/test/slices.test.mjs`. The dev server (`ng serve`) does not have these files, so every reader falls back to the big file when a slice answers 404. 165 more files in the deploy count against `prerender.mjs`'s `FILE_LIMIT` |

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
4. **13:00 UTC catch-up run**: whatever was still on yesterday's data at 05:00.

A failed step is deployed with its published copy and listed in `.data-skipped.md`: the job turns red after the deploy.
A source read from its last copy (a local run) is only a warning, until that copy is more than 7 days old (`COPY_STALE_DAYS`).
On the daily job an unreachable site is a failed step ("site unreachable, no last copy"): its published data is kept, as above.
A step that opens another step's raw copies (`needs` in `lib/steps.mjs`: `budget.mjs` reads the Iniciativas and
Informação Base copies of `votes.mjs`) is not run when that step did not pass: those copies exist only when it downloaded
in this run. Its published data is kept and the list says "not run: votes.mjs kept yesterday's data"; the autofix job
leaves it alone (nothing to fix), and it runs again in the next run in which `votes.mjs` passes.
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
