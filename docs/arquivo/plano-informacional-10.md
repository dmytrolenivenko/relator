# Plan: Informational to 10/10 (Parlamento, Finanças, Influência; Follow aside)

Written 10-11-2026 from three QA reviews (about 8/10). Every finding was checked in the code and the data before it went
into this plan; §1 says which ones held. Work happens on the **existing branch `list-standard`** in `c:\repos\relator`
itself (no worktree, no new branch). Commits stay local; the owner merges.

## 0. Before starting (every work package, every session)

1. `cd c:\repos\relator && git branch --show-current`. If it is not `list-standard`, **stop and ask the owner**. Do not
   run `git checkout` on your own: the working tree carries another session's uncommitted work, and a checkout would
   carry it along or fail.
2. `git status --short` and keep the list. On 10-11-2026 it held **40 modified + 4 untracked files that are not ours**
   (the "row shell" work of `docs/arquivo/plano-row-shell.md`): `docs/design.md`, `docs/arquitetura.md`,
   `docs/funcionalidades.md`, `docs/arquivo/handoff-l3.md`, `docs/arquivo/plano-row-shell.md`, `web/src/styles.css`,
   `web/src/app/shared/list-row/*`, `web/src/app/shared/orow/`, `web/src/app/shared/l3/l3-head.component.ts`, and in
   `web/src/app/features/`: `barometro/*`, `budget/*`, `contrato/contrato.component.ts`, `entity/*`,
   `financas/{categorias,category-detail,entidades,ministerios}.component.ts`, `financas/rows.phone.css`,
   `follow/follow.component.ts`, `influencia/{eu-org,hearing,lobby-law-page}.component.ts`,
   `initiatives/{joint,percurso}.component.ts`, `municipios/*`, `painel/painel.component.ts`,
   `search/search.component.ts`, `temas/tema.component.ts`, `votes/plenary.component.ts`, `votes/plenary-row.ts`,
   `votes/votes.component.html`.
3. **Never** stage, commit, stash, restore or reformat a file you did not change yourself. Stage with explicit paths
   (`git add <file> <file>`), never `git add -A` / `git add .` / `git commit -a`.
4. **A file that is already in that list is blocked** for you until the owner has committed it (decision D0, §4).
   Editing it would mix your change with someone else's in one uncommitted diff, and `git add -p` is not available here
   (no interactive git). Packages are split into **Phase A** (touches no blocked file) and **Phase B** (needs D0).
5. Docs rule of the repo: a change to features/data/pipeline/workflow updates `docs/`, `docs/fluxos/*.html` and
   `tools/README.md` in the same work. `docs/design.md`, `docs/arquitetura.md` and `docs/funcionalidades.md` are blocked
   until D0. **In Phase A, write the exact doc text you would add into §6 ("Doc ledger") of this file** and commit the
   unblocked docs (`tools/README.md`, `docs/fluxos/*.html`, `docs/verificabilidade.md`, `docs/auditoria.md`)
   normally. WP16 applies the ledger once D0 is done. If D0 is already done when you start, skip the ledger and edit the
   docs directly.
6. Checks used by every package (run from the repo root):
   - `npm test` (= `node --test "tools/test/*.test.mjs"`), all green.
   - `cd web && npx tsc -p tsconfig.app.json --noEmit` and `npx ng build` with no new warnings.
   - `node tools/check-colours.mjs` (no new hex).
   - Screens: `cd web && npx ng serve` (**restart it after adding a new file under `web/public` or a new component**: a
     known trap, the new file is otherwise served as `index.html`). Phone = 390px, PC = 1280px.
7. One commit per package, message `feat(info10): WPn <what>` (or `fix(...)`), ending with
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**What is already merged and what this depends on.** `list-standard` (HEAD `d455776`) is the same commit as
`quem-aprovou-open`; it is already in `origin/master` (PR #49/#50, merge `7889d58`; the local `master` ref is stale at
`4d7a588`). So the seven-list row (`shared/list-row`), the L3 pages (`/audicao`, `/audiencia`, `/organizacao`), their
prerender/sitemap, the deep-link fix `5c75f38` and the weekly derived refresh (`7c7cb6b`) are all in the base. The
**row shell** (`shared/orow`, `plano-row-shell.md`) is **not committed anywhere**: Phase B packages that touch
Finanças rows depend on it (D0).

## 1. Verified findings

| # | Reviewer claim | Verdict | Evidence (HEAD = `d455776`) |
|---|---|---|---|
| 1a | `/sobre` loads ~10.5 MB only to read `sources[]` | **Confirmed, narrower**: only the **Fontes** tab (`@case ('fontes')`, `about.component.ts:34`) loads 14 files to register their receipts | `sources/sources.component.ts:134-148` |
| 1b | `/deputado/:id` ~9 MB | **Confirmed.** shared.json 3.88 MB (633 KB gz) + votes.json 4.69 MB (307 KB gz) + activity.json 1.83 MB + the deputy file (up to 444 KB). In shared.json, question `file` URLs are 1.6 MB of the 3.1 MB of `questions` | `deputy/deputy.component.ts:93,102,104`; `core/data/deputy-activity.service.ts:19` |
| 1c | Search eagerly loads votes.json + deputies.json + influencia.json | **Partly.** votes.json and deputies.json load on open; influencia.json and entidades-index.json load only after 3 typed characters | `search/search.component.ts:184-185` (eager), `:263` and `:238` (lazy) |
| 1d | `/entidades` loads entidades-lista 5.2 MB + entidades-index 3.1 MB | **Partly.** It loads the 40 KB head first, then **always** the full lista (1.6 MB gz) behind it. entidades-index is **not** loaded there; it is loaded by **`/seguir` even with zero follows** (1.1 MB gz) | `financas/entidades.component.ts:336`; `follow/follow.component.ts:162` |
| 1e | resumos.json 6.4 MB | **Confirmed, and worse than stated**: the first opened row of any initiative list (`vp-list-row-open`) downloads all of it (1.05 MB gz) to show one summary | `shared/list-row/list-row-open.component.ts:107` |
| 1f | votes.json 4.7 MB, split index vs detail | **Not worth it now.** 307 KB gz; 13 consumers incl. Vota tu (out of scope). Only remove it where it is not needed (Search before typing, the deputy page) | `git grep VotesService` |
| 1g | Is JSON compressed by Cloudflare? | **Not in our config, and not checkable offline.** `web/public/_headers` sets no encoding and no `Cache-Control` for `/data/*`, `/derived/*`; `wrangler.jsonc` serves `web/dist/.../browser` as Workers assets. Cloudflare compresses JSON at the edge by default; WP4 verifies with `curl` | `web/public/_headers`, `wrangler.jsonc` |
| 2a | `/contrato/:id` without `?d=` is "not found" for a contract with a district | **Confirmed.** Without `?d=` only the three no-place shards are searched | `contrato/contrato.component.ts:20,127` |
| 2b | Only linked from painel | **Confirmed** (`painel.component.ts:197`). The entity page's «A terminar» list (the same contracts) links only to BASE | `entity/entity.component.html:115` |
| 2c | "Any contract id should resolve" | **Wrong scope.** `/contrato` only covers the 34,685 Agenda contracts (services and leases ending in the next year, not renewed). Other contracts (entity's biggest, category top 5) have no data file of ours: they keep the BASE ↗ link (D4) | `tools/lib/agenda.mjs`, `derived.mjs:446-449` |
| 2d | Add contracts to sitemap/prerender | **Wrong.** 34,685 HTML files would break Cloudflare's 20,000-file cap (`FILE_LIMIT = 19_500`); they are left out on purpose | `tools/prerender.mjs:23`; `tools/sitemap.mjs:52` |
| 3 | Only Mercado exports (CSV/.ics), hidden on phone | **Confirmed** for CSV (`painel.component.ts:165`, `!phone`). The entity page also has «Descarregar JSON» | `entity/entity.component.ts:489`; CSV helper `painel/agenda.rules.ts:16-36` (`;` + BOM already) |
| 4 | Tooling for browser QA | `web/package.json`: no test runner, no Playwright/Puppeteer. Root `npm test` = `node --test`. One manual browser test: `tools/test/e2e/privacy.mjs` (raw DevTools protocol, system Chrome/Edge, no dependency) | `package.json`, `web/package.json` |
| 5 | 367 of 1238 votes have no theme; add a "sem comissão" option | **Count confirmed; the option already exists** on Votações and Iniciativas («Nenhuma comissão marcada como competente», `?tema=none`, with its count). Leis/Em discussão/Audições have «Outras comissões». **No work** | `votes/votes.component.ts:159,162`; `votes/vote-receipts.ts:10`; `initiatives/initiatives.component.ts:120` |
| 6a | No "as of" date on every screen | **Partly.** Finanças screens show «Verificado na fonte a…» via `vp-fin-head` → `vp-checked`. Missing on: Influência hub, Leis, Em discussão, Audições, Audiências, Registo UE, Lei do lobby, Parlamento hub, Finanças hub (which has its own «Dados de») | `git grep "<vp-checked"` |
| 6b | Finanças hub shows only the older date | **Confirmed**: oldest of `base-2025`/`base-2026`; concursos (daily) and budget dates are not shown | `financas/financas.component.ts:80,196` |
| 6c | "derived is monthly" | **Wrong**: weekly since `7c7cb6b` (rebuilt each Monday). The local `web/public/derived` is a stale mix (categorias 08-11, the rest 25-10); not committed, so prod differs | `tools/README.md` (derived row) |
| 7a | Leading `*` in registo-ue `7062397100150-68` | **Confirmed**, the only such row | `data/registo-ue.json`; shown by `influencia/eu-row.ts:40` |
| 7b | Hearings with empty `who` show 0 | **Confirmed: 14 audições + 2 audiências.** The official `Entidades` field is empty (not a privacy drop). Row says "0 entidades"; page says "Ouvidos 0" and an empty list | `influencia/hearing-row.ts:36`; `hearing.component.ts:59,145` |
| 7c | ~20 M€ gap 23.77 vs 23.75 mil M€ | **Confirmed in local data; cause not proven.** `categorias.total[2025].euros` 23,771,907,942 vs `index.accounting[0].total` = barometro B3/B11 23,751,624,528. Local categorias was built from a newer BASE file (asOf 08-11 vs 25-10). WP7 rebuilds and adds a stop check | `derived/categorias.json`, `derived/index.json` |
| 7d | Hub lead "assinou 23,8 mil M€ em 2025" while 2026 is partial | **Mostly wrong**: the lead names 2025, the last complete year. Small fix only: say so in its (i) | `financas/financas.component.ts:38` |
| 8 | Seguidos card "0 seguidos: ainda não segues ninguém" is a dead end | **Partly**: the card links to `/seguir`, which has a CTA. But the card itself gives no next step, and its register ("segues") differs from `/seguir` ("segue") | `acompanhar/acompanhar.component.ts:37-48`; `follow.component.ts` empty state |
| 9 | Accessibility | Landmarks exist (skip link, `header`, `nav`×4, `main#conteudo`, `footer`: `app.component.ts:121-288`). Per-screen gaps need a measured pass (WP4 + WP15) | — |
| 10 | B2, B3, L8 | Owner decisions, §4 | `docs/auditoria.md` |

## 2. Work packages

Effort = one Sonnet session at medium effort, in hours of work. "Docs" lists what must change in the same commit (or the
§6 ledger while blocked).

### Phase A (runs now: touches no blocked file)

#### WP1. Build-time slices: `sources.json`, resumos shards, contract lookup (tools only) · 3 h

**Goal.** Small files cut from the big ones **at build time** (like `sitemap.mjs`), so nothing new is committed and every
receipt is the published one.

**Files.** New `tools/slices.mjs`; new `tools/lib/slices.mjs` (pure functions); new `tools/test/slices.test.mjs`;
`web/package.json` (`build`); `tools/README.md`; `docs/fluxos/site.html`.

**Steps.**
1. `tools/lib/slices.mjs`, three pure functions:
   - `sourcesIndex(files)`: `files` = array of parsed JSON files; returns `{ generatedAt, sources }` with every
     `sources[]` entry of every file, deduplicated by `id` (keep the earliest `fetchedAt` for the same id, as
     `provenance.service.ts:57` does), plus `logos` = `parties.json` `parties[].{code, logo}` where `logo` exists.
   - `resumosShards(file, n = 64)`: returns `Map<shardNo, ResumosFile>`. Shard of an initiative id =
     `Number(id) % n`. Each shard is the same shape as `resumos.json` (`generatedAt, legislature, sources, model,
     modelLabel, promptVersion, prompts, src, noText, waiting`) with `items` holding only its ids and `noText`
     filtered to its ids. `waiting` stays whole (it is small: check its size; if it is a list of ids, filter it too).
   - `agendaLookup(shards, n = 100)`: `shards` = `[{ slug, rows }]` of `derived/agenda/<slug>.json` (not `index`,
     `painel`, `perfis`); returns `Map<NN, Record<id, slug>>` with `NN` = last two digits of the id
     (`id.slice(-2).padStart(2, '0')`). Throw if an id appears in two shards with different slugs.
2. `tools/slices.mjs` (same `OUT` rule as `tools/sitemap.mjs:19`): reads from `OUT` (the build output, which holds the
   copies of `web/public`), writes:
   - `OUT/data/sources.json` from `data/*.json` (top level), `data/deputados/shared.json`, `data/deputados/counts.json`,
     `data/orcamento-alteracoes.json`, `derived/index.json`, `derived/barometro.json`, `derived/fundos.json`,
     `derived/categorias.json`, `derived/agenda/index.json`, `data/derived-sources.json`. A file that is absent is
     skipped (derived may be missing locally) and listed in the log line.
   - `OUT/data/resumos/<NN>.json` (00-63), only when `data/resumos.json` exists.
   - `OUT/derived/agenda/onde/<NN>.json` (00-99), only when `derived/agenda/index.json` exists.
   - One log line: `slices: N sources, 64 resumos shards, 100 agenda lookups (M ids)`.
3. `web/package.json`: `"build": "ng build && node ../tools/sitemap.mjs && node ../tools/slices.mjs && node ../tools/prerender.mjs"`
   (slices **before** prerender, so `FILE_LIMIT` counts the 165 new files). The deploy workflows call this script
   (`deploy-master.yml:95`, `deploy-prod.yml:194`): no workflow change.
4. Tests (`tools/test/slices.test.mjs`, synthetic data only): dedup keeps earliest `fetchedAt`; a shard holds exactly
   its ids and the full metadata; every agenda id lands in exactly one lookup file with the right slug; duplicate id
   with two slugs throws.

**Test.** `npm test`; `npm --prefix web run build`, then check `web/dist/relator-web/browser/data/sources.json` exists
and its `sources.length` equals the number of distinct ids on today's `/sobre#fontes`; prerender's file count line is
still under 19,500.

**Acceptance.** Build passes; 165 new small files in `dist`; nothing new under `web/public` in `git status`.

**Docs.** `tools/README.md`: new row for `slices.mjs` (what it writes, that it runs in the web build, that the dev server
does not have these files so the site falls back to the full files). `docs/fluxos/site.html`: the build step. Ledger:
`arquitetura.md` §3 (site build steps).

**Risks.** `ng serve` has no `dist` slices: every consumer (WP2, WP9, WP11) must fall back to the big file on 404.

#### WP2. `/sobre` → Fontes reads `data/sources.json` · 1.5 h · after WP1

**Files.** `web/src/app/features/sources/sources.component.ts`; `web/src/app/core/provenance/provenance.service.ts`
(read only, to reuse `register`).

**Steps.**
1. In `SourcesComponent`, replace the 15 `toSignal(inject(X).file$)` (lines 134-148) by one
   `http.get<{ sources: Source[]; logos: {code: string; logo: Logo}[] }>('data/sources.json')` that calls
   `provenance.register(file.sources)`; on error (404 on `ng serve`), fall back to the current 15 loads (keep them in a
   private method `loadAll()` called from `catchError`).
2. `logos` reads from the slice file (fallback: `parties.json` as now). `loaded()` = the slice file arrived, or all of
   the fallback files arrived.
3. Keep the grouping (`SOURCE_GROUPS`) and the template unchanged.

**Test.** Production build served locally (the static server in `tools/test/e2e/privacy.mjs`, or WP4's): open
`/sobre#fontes`, DevTools Network: one `sources.json` (expect < 60 KB), no votes/resumos/shared. Same list of sources as
before (compare count). `ng serve`: the tab still works (fallback).

**Acceptance.** Fontes tab transfers < 100 KB of JSON in production. Audit row B16 (the `/sobre` half) can be closed.

**Docs.** Ledger: `funcionalidades.md` (Sobre: Fontes reads one index file); `verificabilidade.md` "How it is
implemented" table: sources page now reads `data/sources.json` built from the same `sources[]` (unblocked, edit now).

#### WP3. Deputy page without the 9 MB (pipeline + page) · 5 h · independent

**Goal.** `/deputado/:id` stops loading `votes.json` and `activity.json`, and `shared.json` loses the PDF links of
questions. Target: under 2.5 MB raw / 350 KB gz for the page's JSON.

**Files.** `tools/deputies-activity.mjs`; its tests (`tools/test/respostas.test.mjs` or a new
`tools/test/deputies-shared.test.mjs`); `web/src/app/core/models/deputy-activity.models.ts`;
`web/src/app/core/data/deputy-activity.service.ts`; `web/src/app/features/deputy/deputy.component.ts` and the activity list
that shows a question's PDF (find with `git grep -n "\.file" web/src/app/features/deputy`).

**Steps.**
1. Pipeline, `shared.json` `questions[id]`: drop `file`. Write it to a new
   `deputados/perguntas-documentos.json` = `{ generatedAt, sources, files: { [questionId]: url } }`, loaded lazily like
   `respostas-documentos.json` (`deputy-activity.service.ts` `answerDocs$` is the model to copy).
2. Pipeline, `shared.json` `initiatives[iniId]`: add `committee` (the competent committee name the page now takes from
   `activity.json` via `iniCommittee`, `deputy.component.ts` ~line 117) and `vote` (the fields the page reads from
   `votesByIni`, ~line 124: find every use of `votesByIni()` and copy exactly those fields, with the same "latest
   generalidade date wins" rule). Each added value carries `src` pointing at the same `ar-iniciativas:*` source id the
   values had in `votes.json` / `activity.json`, and those sources go into `shared.json` `sources[]` (rule 5 of
   verificabilidade: a repeated value keeps its receipt).
3. The script reads `votes.json` / `activity.json` from **the same run's output dir** (`VP_OUT_DIR`), not from the
   published copy. Check `run.mjs` step order: `deputies-activity` must run after `votes`; if it does not, compute
   the two fields from the same Iniciativas download the script already has, with the same rules
   (`lib/stages.mjs`, `lib/activity.mjs`), and test that they agree with `votes.json` on today's data.
4. Page: remove `votesFile` and `iniFile` (lines 102, 104) and read the two new fields from `shared()`. Keep
   `voteParties` (needs `parties.json`, which the page already loads, or the party list now in `shared.json`). Update
   `checkedFiles`. A question's PDF link reads `perguntas-documentos.json` when the question list opens.
5. Do not change `deputados/<id>.json`.

**Test.** `npm test`; `npm run data` is heavy: instead run `node tools/deputies-activity.mjs` with `VP_OUT_DIR` set to
a scratch folder and compare: same tiles, same lists, same vote chips on 3 deputies (one per big party) before and
after (screenshots at 390 and 1280). Network on `/deputado/<id>`: no `votes.json`, no `activity.json`.

**Acceptance.** Same page, same receipts (open 3 `fonte` buttons), JSON for the page < 2.5 MB raw.

**Docs.** `tools/README.md` (`deputies-activity.mjs` row: new file, removed field); `docs/fluxos/parlamento.html`;
`docs/ToDo/checklist-lancamento.md` line 49 (tick or reword); ledger: `arquitetura.md` (data files list).

**Risks.** Data is committed daily: the first run after this rewrites `shared.json` (one big diff, expected). Vota tu
does not read `shared.json` (check with `git grep "deputados/shared"`).

#### WP4. Browser smoke test (`tools/test/e2e/smoke.mjs`) · 4 h · independent

**Goal.** The audit's "Pages" check (auditoria.md step 3) as a script anyone can run before a merge. No new
dependency: the raw DevTools-protocol pattern of `tools/test/e2e/privacy.mjs`.

**Files.** New `tools/test/e2e/cdp.mjs` (move the static server + CDP client out of `privacy.mjs`, lines ~22-60, and
import them back there); new `tools/test/e2e/smoke.mjs`; root `package.json` script
`"smoke": "node tools/test/e2e/smoke.mjs"`; `tools/README.md`; `docs/auditoria.md` ("How an audit is run" step 3:
name the script).

**Steps.**
1. `cdp.mjs` exports `serve(dist)` (with the `_headers` CSP and the SPA fallback, as now) and
   `browser({ width, height, mobile })` returning `{ send, evalJs, goto(url), events, close }`. Use
   `Emulation.setDeviceMetricsOverride` for 390×844 (mobile, touch) and 1280×900.
2. `smoke.mjs` builds its route list from data in `dist`: every static route of `tools/sitemap.mjs`'s first array,
   plus one id each of `/votacao`, `/iniciativa`, `/audicao`, `/audiencia`, `/organizacao`, `/deputado`, `/partido`,
   `/entidade` (first of `derived/entidades-top.json`, when present), `/contrato` (first row of
   `derived/agenda/lisboa.json`, **without** `?d=`), `/orcamento/area/01`, `/concorrencia/b1`, `/tema/social`,
   `/seguir`, `/acompanhar`, `/procurar?q=saude`.
3. For each route at both sizes: wait for network idle (no pending request for 800 ms, cap 15 s) and fail the route on
   - any `Runtime.exceptionThrown` or `Log.entryAdded` with level `error`, or a CSP violation;
   - `document.documentElement.scrollWidth > innerWidth + 1` (sideways scroll);
   - a `[data-loading]` still in the page, or the not-found component on a route that should exist;
   - not exactly one `h1`; no `main`; duplicate `id`s; an `aria-controls` / `aria-labelledby` target that does not exist;
   - a `button` or `a[href]` with no accessible name (trimmed `textContent`, `aria-label`, or `aria-labelledby`), or an
     `img` with no `alt`.
4. Count checks against the JSON (read the numbers from the page's `.hits` / lede; find the selector with
   `git grep -n 'class="hits"'`): `/registo-ue` total = `registo-ue.json rows.length`; `/audicoes` =
   `influencia.json audicoes.length`; `/audiencias` = `audiencias.length`; `/votacoes?tipo=todas&tema=none` = votes
   with no `theme.id` (367 on 10-11-2026). Find the exact query names in `votes.component.ts` `queryParams` (~line 320).
5. Flows (PC and phone): (a) deep link past page one: `/votacoes?abrir=<id of the 120th vote in list order>` → the row
   with that key has `aria-expanded="true"` and its top is inside the viewport; (b) back: on `/registo-ue?q=a` click the
   first row title → L3 page → `history.back()` → URL is again `/registo-ue?q=a` and the filter input holds `a`;
   (c) keyboard: first `Tab` focuses the skip link; focusing the first `.lrow-chev` and pressing `Enter` flips
   `aria-expanded`.
6. Output: one line per route × size (`ok` / the failures), a total, exit code 1 on any failure. Optional
   `SMOKE_ONLY=/votacoes` to run one route.
7. Also print, for 5 routes (`/deputado/<id>`, `/sobre#fontes`, `/procurar`, `/entidades`, `/votacoes` with one row
   opened), the sum of JSON bytes transferred (`Network.loadingFinished.encodedDataLength`) as a payload budget report.
   Fail when over: deputado 3 MB, sobre 150 KB, procurar before typing 300 KB, entidades before any filter 300 KB,
   votacoes + one open row 5.5 MB raw. (These budgets pass only after WP2, WP3, WP9, WP10: until then print them as
   warnings with `SMOKE_BUDGETS=warn`, the default.)
8. Once, by hand (needs network): `curl -sI -H "Accept-Encoding: br, gzip" https://relator.pt/data/votes.json` and
   note `content-encoding` in `tools/README.md` (finding 1g).

**Test.** `npm --prefix web run build && CHROME="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run smoke`.
`privacy.mjs` still passes after the move.

**Acceptance.** The script runs end to end on a fresh build and lists today's real failures; its list is the input of
WP15. It is **not** added to `npm test` (it needs a browser and a build).

**Docs.** `tools/README.md` (how to run it, what it checks); `docs/auditoria.md` step 3.

#### WP5. An "as of" date on every Informational screen · 2 h · independent

**Files.** `web/src/app/features/influencia/{influencia,leis,hearings,eu-register}.component.ts`;
`web/src/app/features/parliament/parliament.component.ts` (the Parlamento hub; check the name with
`ls web/src/app/features/parliament`); `web/src/app/features/financas/financas.component.ts`.

**Steps.**
1. Add `<vp-checked [files]="[file()]" />` (import `CheckedTagComponent`) to each Influência screen, with the file(s) it
   reads: Leis/Em discussão and Audições/Audiências = `influencia.json`; Registo UE = `registo-ue.json`; Influência hub =
   both; Parlamento hub = the files its cards read. It draws nothing itself: the date appears in the top line, as on
   Votações (`votes.component.html`, see how it is placed there). Lei do lobby (`lobby-law-page.component.ts`) is
   blocked: note it for WP13.
2. Finanças hub, line 80: replace the single «Dados de» by one line per source, oldest file date first, from the files
   the hub already loads (`index().sourceDates['base-2025'|'base-2026']`, `concursos.asOf`, the budget file's newest
   `sources[].fetchedAt`): exact text
   `Contratos: ficheiro do Portal BASE de {{dd-mm-aaaa}} · Concursos abertos: {{dd-mm-aaaa}} · Orçamento: {{dd-mm-aaaa}}`
   (a part whose file is missing is left out). Keep the «♡ Seguidos ›» link. Load `ConcursosService.file$` only if the
   hub does not have it yet (check imports first; it is 150 KB gz, acceptable).
3. Lead (i), line 38, append: ` 2025 é o último ano completo; 2026 ainda está a decorrer.`

**Test.** Each screen at 390 and 1280: the top line shows «Verificado na fonte a …». Hub: three dates.

**Acceptance.** Every screen of the three sections shows a date; the hub shows each source's own date.

**Docs.** Ledger: `design.md` §6.5 (every screen of a section reports its files to `vp-checked`);
`funcionalidades.md` Finanças hub line.

#### WP6. Seguidos card: a way in instead of a zero · 1 h · independent

**Files.** `web/src/app/features/acompanhar/acompanhar.component.ts`; `web/src/app/app.component.ts` (line 183 only);
`web/src/app/core/site/seo-text.ts` (line 60 only).

**Steps.** (Register: the `/seguir` page addresses the reader in the third person, "segue"; align to it. If the owner
prefers "tu", D7, swap the verbs only.)
1. Card ask (line 39): `O que mudou no que segue?`
2. When `following() === 0`, the whole card links to `/entidades` (not `/seguir`) and shows:
   - `hub-n`: `<b>Ainda sem seguidos</b>`
   - `hub-use`: `Abra a página de uma empresa ou de um organismo e escolha «Seguir»: os contratos novos aparecem aqui. A lista fica só neste navegador.`
   With one or more follows: unchanged (link to `/seguir`).
3. `app.component.ts:183`: `O que segue`. `seo-text.ts:60` and the `pageTitle` description (line 62): `… e o que segue.`
4. The two hex colours in `tint`/`band` (lines 65-66) are not ours to move in this package; leave them.

**Test.** Clear localStorage → card text and link to `/entidades`; follow one entity → card shows `1 seguido`.

**Acceptance.** No dead "0" state; the copy matches `/seguir`.

**Docs.** Ledger: `funcionalidades.md` (Acompanhar: Seguidos card's empty state).

#### WP7. Finanças totals agree (pipeline check) · 3 h · independent

**Goal.** One year's contract total is the same number on the hub, Categorias and Concorrência (B3/B11), or the
difference is explained by a written rule.

**Files.** `tools/derived.mjs`; `tools/lib/categorias.mjs` (read); `tools/lib/entities.mjs` (`accounting`, line 255,
read); `tools/test/categorias.test.mjs`; `tools/README.md`.

**Steps.**
1. Rebuild derived locally from one BASE download: `VP_DERIVED_REFRESH=1 VP_DERIVED_DIR=<scratch> node tools/derived.mjs`
   (downloads the BASE zips: slow). Compare, per year, `categorias.total[y].euros`, `index.accounting[y].total`,
   `barometro.items.B3.values[y].euros`.
2. If they are equal: the 20 M€ was the stale local mix (finding 7c). Add a **stop check** in `derived.mjs` after
   `categorias.json` is built: for each year in both, `|categorias − accounting| > 1 €` stops with
   `categorias total ≠ accounting total for <year>`. Also stop when `categorias.asOf !== index asOf` (one run, one
   file).
3. If they differ: find the rows counted by one and not the other (likely rows with no CPV division: today
   `total.contracts` 248,192 vs the divisions' sum 248,188). Make both follow one written rule (prefer the accounting
   one, R-number in `lib/base.mjs`), add the same stop check, and a test with a synthetic row that has no CPV.
4. Add a test in `categorias.test.mjs` for the check itself.

**Acceptance.** A rebuild shows one number per year everywhere; a future drift stops the build.

**Docs.** `tools/README.md` (derived row: the new stop check); `docs/dinheiro/build-spec.md` §9 (stop checks); ledger:
nothing else.

### Phase B (needs D0: the row-shell work committed by its owner)

#### WP8. (dropped) No-committee option on Votações

Already built (finding 5). Nothing to do. WP4's count check guards it.

#### WP9. One summary, not 6 MB · 2 h · after WP1

**Files.** `web/src/app/core/data/resumos.service.ts`; `web/src/app/features/initiatives/resumo.component.ts`;
`web/src/app/shared/list-row/list-row-open.component.ts` (line 107, blocked until D0).

**Steps.**
1. `ResumosService.for$(iniId)`: `data/resumos/<NN>.json` (`NN` = `Number(iniId) % 64`, two digits), cached per shard
   (`Map<string, Observable>` with `shareReplay`); on error, fall back to `optional$` (the full file, as now, for
   `ng serve`). Registers the shard's `sources`. Returns the same `ResumosFile | null` shape, so `resumoSentences(file,
   id)` and the template do not change.
2. `resumo.component.ts`: `file = toSignal(toObservable(this.iniId).pipe(switchMap(id => svc.for$(id))))`.
3. `list-row-open.component.ts:107`: the same, keyed on `row().open.iniId` when `open.kind === 'initiative'`.

**Test.** Production build: open one row on `/leis` → one `resumos/NN.json` (< 40 KB gz). `ng serve`: summaries still
show (fallback). Same sentences as before on 3 initiatives.

**Docs.** Ledger: `arquitetura.md` (resumos are read per shard).

#### WP10. Lazy loads: Search, Seguir, Entidades · 3 h · independent of WP9

**Files.** `web/src/app/features/search/search.component.ts`; `web/src/app/features/follow/follow.component.ts`;
`web/src/app/features/financas/entidades.component.ts`.

**Steps.**
1. Search (lines 184-185): load `votes.json` and `deputies.json` only once the query has 1+ character or a theme is
   chosen (copy the `wantEntities` → `toObservable` → `filter` → `take(1)` → `switchMap` pattern of line 238). Start
   the load on the input's first `focus` too, so typing feels instant. `loading()` (line ~195) is true only while a
   wanted file is pending. Empty query: the page shows its intro without a spinner.
2. Seguir (line 162): `pages` loads `entityIndex$` only when `follows().length > 0` **and** some followed entity has
   `recent` rows newer than `seenDay` (the names are only needed to label new contracts).
3. Entidades (line 336): `fullFile` loads the lista only when `needsFull()` is true, or the reader asks for more rows
   than the head holds («Mostrar mais» past `head().by[papel].rows.length`; read the head's shape in
   `core/models/derived.models.ts`), or the CSV of WP12 is asked for. Add a signal `wantFull` set by those three.
   `total()` already handles the head-only state.

**Test.** Network panel: `/procurar` before typing has no `votes.json`; `/seguir` with zero follows has no
`entidades-index.json`; `/entidades` with no filter has no `entidades-lista.json` until «Mostrar mais» or a search.
Counts on `/entidades` identical before and after (Todos / Compram / Vendem / Recebem fundos).

**Acceptance.** WP4 budgets for procurar and entidades pass.

**Docs.** Ledger: `arquitetura.md` (what each screen loads first).

#### WP11. Every Agenda contract resolves, and is linked · 2.5 h · after WP1

**Files.** `web/src/app/core/data/derived.service.ts`; `web/src/app/features/contrato/contrato.component.ts`;
`web/src/app/features/entity/entity.component.html` (+ `.ts` if a helper is needed).

**Steps.**
1. `DerivedService.agendaWhere$(id)`: `derived/agenda/onde/<last two digits>.json` → slug or null; cached per file;
   404 → null.
2. `contrato.component.ts` `found` (line ~125): when `d` is empty or the first try misses, ask `agendaWhere$(id)`; if
   it gives a slug, read that shard first. Keep the current `NO_PLACE` walk as the last fallback (dev server).
3. Entity «A terminar» rows (`entity.component.html:115`): the title link goes to `['/contrato', r.id]` as an
   `.ours` link (`b.out.ours > a.er-go`, the `›` form of design §7.3 `.er-list`). The BASE ↗ stays on the contract
   page. Only this list: other entity lists keep BASE ↗ (finding 2c).
4. Not in sitemap/prerender (finding 2d). Add one sentence to the comment at `tools/sitemap.mjs:52`: `34 685 contract
   pages would pass Cloudflare's 20 000-file cap.`

**Test.** `/contrato/<id of a Lisboa contract>` with no `?d=` opens (production build); the same with `?d=porto` still
opens (wrong hint → lookup). On an entity with «A terminar» rows, a row opens our page.

**Acceptance.** No "não encontrado" for any id in `derived/agenda/*.json`; WP4's `/contrato` route passes.

**Docs.** Ledger: `funcionalidades.md` (Contrato page reached from the entity page; any Agenda id resolves);
`design.md` §7.3 `.er-list` (A terminar rows go to our page).

#### WP12. CSV on the Finanças lists, on phone too · 4 h · after WP10 (Entidades) and D0

**Goal.** «Folha de cálculo (CSV)» on Mercado (phone too), Contratos (each tab), Entidades, the entity page and
Orçamento. Plain CSV with `;` and a BOM (already what `agenda.rules.ts` does; Excel pt-PT opens it). **No .xlsx**:
`tools/lib/xlsx.mjs` is a reader only, and a writer would be a new dependency or a hand-rolled zip: not worth it.

**Files.** New `web/src/app/core/util/csv.ts` (move `csvCell` and `save` out of `painel/agenda.rules.ts:16-30`, keep
`downloadCsv` there calling the shared one); `painel/painel.component.ts`; `financas/{ministerios,categorias}.component.ts`
and `municipios/municipios.component.ts` (the Contratos tabs); `financas/entidades.component.ts`;
`entity/entity.component.{html,ts}`; `budget/budget.component.{html,ts}`; `privacy/privacy.component.ts` (line 23).

**Steps.**
1. `core/util/csv.ts`: `downloadCsv(opts: { file: string; screen: string; url: string; filters: string[]; sources: Source[];
   head: string[]; rows: (string | number)[][] })`. File text = BOM +
   ```
   "Relator.pt · <screen>"
   "Endereço: https://relator.pt<url>"
   "Filtros: <filters joined by ' · ', or 'nenhum'>"
   "Fonte: <source name> · ficheiro de <dd-mm-aaaa> · SHA-256 <sha256> · <source url>"   (one line per source)
   "Descarregado em <dd-mm-aaaa>"
   (empty line)
   <head>
   <rows>
   ```
   Cells quoted (`csvCell`), `;` separator, `\r\n`. Euros with a decimal comma and no grouping (`1234,56`), so a pt-PT
   Excel reads them as numbers. File name: `relator-<screen>-<filters slug>-<aaaa-mm-dd>.csv`.
2. Mercado: drop `&& !phone` (line 165). The .ics stays PC + full list as now.
3. Each list: a `button.link` «Folha de cálculo (CSV)» after the `.hits` line (same place as Mercado), exporting **the
   rows as filtered, all of them, not just the page shown**. Columns = the list's own columns, plus NIF where the row
   has one. Entidades: if the full file is not loaded, set `wantFull` (WP10) and export when it arrives (button shows
   «A preparar…»). Entity page: one CSV of the open list (`?ver=` tab), beside «Descarregar JSON». Orçamento: the areas
   table (area, approved, spent, % spent) of the chosen year.
4. Analytics: reuse the existing `download` event (no new data sent). Privacy page line 23: `download (ficheiro
   descarregado: JSON ou CSV)`.

**Test.** Each CSV opens in Excel (or LibreOffice) with accents intact and numbers as numbers; the header lines name the
filter and the source with its SHA-256; at 390px the button is a 44px target and the download starts (Edge mobile
emulation is enough).

**Acceptance.** Five screens export; the file always carries filter + source; works on phone.

**Docs.** Ledger: `funcionalidades.md` (export per screen); `design.md` §7.3 (`.hits` line may end with the CSV
button), §11 (verb «Folha de cálculo (CSV)»); `verificabilidade.md` (an export carries its receipts) now.

#### WP13. Honesty fixes: empty "who", the asterisk, Lei do lobby date · 2 h · after D0

**Files.** `web/src/app/features/influencia/hearing-row.ts`; `hearing.component.ts`; `eu-row.ts`;
`eu-org.component.ts`; `eu-register.component.ts` (sort, if it sorts by name); `lobby-law-page.component.ts`;
`tools/lib/prerender.mjs` (`hearingPage` line 115, `orgPage`).

**Steps.**
1. Empty `who` (16 records). Row (`hearing-row.ts:36`): when `h.who.length === 0`, use the existing kind
   `{ kind: 'money', text: '—', label: 'sem nomes no ficheiro' }` (no change to `list-row.ts`); title stays the subject
   (already). Page (`hearing.component.ts`): the facts value `—` with sub `não indicado no ficheiro`; the «Quem foi
   ouvido» section shows, instead of an empty list, `<p class="note">O ficheiro oficial não diz quem foi ouvido nesta
   audição.</p>` (audiência: `… não diz quem pediu para ser recebido.`). Prerender: `Quem foi ouvido: não indicado no
   ficheiro oficial`.
2. Leading `*` (`7062397100150-68`). First open the official register page of that id (the `Página no registo ↗`
   link). **If the official page also shows the `*`**: keep the name word for word (rule 6) and only make sorting ignore
   leading punctuation. **If it does not**: add one display rule shared by the site and prerender,
   `orgDisplayName(raw) = raw.replace(/^\*+\s*/, '')`, written in the receipt rule of the name
   (`Nome tal como no registo, sem o asterisco inicial do ficheiro.`); the `fonte` panel still shows the raw value.
   Either way, write which case it was in the commit message.
3. Lei do lobby: the `vp-checked` of WP5 step 1.

**Test.** `/audicao/180380` (empty who) on phone and PC; `/audicoes` row of it shows `—`; `/organizacao/7062397100150-68`;
`node --test tools/test/prerender.test.mjs` with a fixture for an empty `who`.

**Docs.** Ledger: `funcionalidades.md` (Audições: records without names); `verificabilidade.md` only if the display
rule is added.

#### WP14. (folded) Hub lead and as-of: in WP5.

#### WP15. Accessibility pass on the list screens · 4 h · after WP4, D0

**Screens.** Votações, Iniciativas, Leis, Em discussão, Audições, Audiências, Registo UE, Contratos (3 tabs),
Entidades, Mercado, Orçamento, Concorrência, Influência hub, Finanças hub, Parlamento hub, Acompanhar.

**Steps.**
1. Run WP4's smoke; fix every a11y failure it lists on these screens (names, ids, h1, landmarks).
2. By hand on each screen (PC keyboard only, then a phone at 390 with VoiceOver/TalkBack if available, else the
   accessibility tree in DevTools):
   - Tab order follows the reading order: filters → `.hits` → list → «Mostrar mais»; nothing focusable is hidden
     (`display:none` sheets must be `inert` or removed).
   - Lists are `ol`/`ul` with `li` (never `div` soup); tables have `th scope`; a list's count is announced
     (`.hits` gets `aria-live="polite"` once, on the shared class if it exists, else per screen).
   - Every icon-only control (chevron, ✕, (i), `fonte`) has a name in pt-PT; toggles use `aria-pressed`, rows
     `aria-expanded` + `aria-controls` (design §12).
   - Filter sheet: focus moves into it on open, returns to «Filtros» on «Feito»/Escape.
   - Contrast: `node tools/check-colours.mjs`; then DevTools' contrast check on muted text over `--band` (opened rows)
     and chip text: ≥ 4.5:1 for text.
3. Fix with the existing classes and tokens only (design §15).

**Acceptance.** Smoke a11y checks green on all listed routes at both sizes; a written list of what was checked by hand in
the commit message.

**Docs.** Ledger: `design.md` §12 (any new rule, e.g. `.hits` live region); §15 checklist line for it.

#### WP16. Apply the doc ledger, close the audit rows · 1.5 h · last

**Steps.** Apply §6 to `design.md`, `arquitetura.md`, `funcionalidades.md`. `docs/auditoria.md`: B16/M16 →
`fixed` with the commits; add `open` rows for anything WP4/WP15 found and did not fix. Run the whole of §0.6 and
`npm run smoke` with `SMOKE_BUDGETS=fail`. Update `docs/ToDo/checklist-lancamento.md` line 49.

## 3. Order, parallel work and file conflicts

| Package | Phase | Needs | Files that collide with another package |
|---|---|---|---|
| WP1 slices | A | — | `web/package.json`, `tools/README.md` (WP3, WP4, WP7 also edit README: different rows, sequential commits) |
| WP2 Fontes | A | WP1 | — |
| WP3 deputy | A | — | `tools/README.md` |
| WP4 smoke | A | — | `tools/test/e2e/privacy.mjs`, root `package.json`, `tools/README.md`, `auditoria.md` (WP16) |
| WP5 as-of | A | — | `financas.component.ts` (only WP5) |
| WP6 Seguidos | A | — | `app.component.ts` (only WP6) |
| WP7 totals | A | — | `tools/derived.mjs` (only WP7) |
| WP9 resumos | B | WP1, D0 | `list-row-open.component.ts` |
| WP10 lazy | B | D0 | `entidades.component.ts` (WP12, WP15) |
| WP11 contrato | B | WP1, D0 | `entity.component.html` (WP12) |
| WP12 CSV | B | WP10, WP11, D0 | many Finanças files (WP15) |
| WP13 honesty | B | D0 | `hearing.component.ts`, `eu-org.component.ts`, `tools/lib/prerender.mjs` |
| WP15 a11y | B | WP4, D0, best after WP12 | everything on the list screens: run alone |
| WP16 docs | B | all | the three blocked docs |

- **In parallel (Phase A):** WP1, WP3, WP4, WP5, WP6, WP7 touch disjoint code. They all add a row to
  `tools/README.md` or `auditoria.md`: whoever commits second rebases the text by hand (no shared lines). WP2 after WP1.
- **Phase B:** WP9, WP10, WP11, WP13 in parallel; then WP12; then WP15 alone; then WP16.

**Recommended order (one implementer):** WP1 → WP2 → WP4 → WP3 → WP5 → WP6 → WP7 → (D0) → WP9 → WP10 → WP11 → WP13 →
WP12 → WP15 → WP16. Total ≈ 38 h.

## 4. Decisions needed from the owner

| # | Question | Recommendation |
|---|---|---|
| D0 | The 44 uncommitted files of the row-shell work on `list-standard`: commit them (or tell their session to) before Phase B? | **Yes, first.** Phase B and the three main docs are blocked until then; nothing in Phase A needs them. |
| D1 (B2) | The `deputy` flag raises 60–80 flags a day, mostly real day-to-day swings | Flag **drops only** (a list at 20+ falling below half), not rises, and only when the drop is still there on the **second** file version in a row. Expect ~5/day. |
| D2 (B3) | A real drop is flagged on day one only; the next day the low count is the baseline | Give `deputy` the same sticky baseline as the other flags (kept until the count is back within tolerance or `accept_data_drop`), **together with D1**, or the noise of B2 doubles. |
| D3 (L8) | Vota tu shows the initiative type before the answer (hints at the proposer) | Hide the type until the answer (show «Iniciativa»), then reveal it with the result. Tiny change, but Vota tu is out of this plan: do it in the Vota tu work. |
| D4 | `/contrato` exists only for the 34,685 Agenda contracts. Extend to every contract? | **Not now.** It needs a per-contract store (100k+ rows/year) and cannot be prerendered (20,000-file cap). Other contracts keep BASE ↗. |
| D5 | Deputy page: WP3's "slim the shared file" vs. a per-deputy split (each deputy's file carries its own questions/initiatives) | **WP3 (slim).** The per-deputy split measured **43.7 MB** across 230 files (max 1.16 MB) because group co-signing repeats rows; the data is committed daily, so that churn is a cost every day. |
| D6 | The `*` in one EU-register name | Follow the official page (WP13 step 2): keep it if the register shows it. |
| D7 | Register for the reader: "segues" (tu) on the hub vs "segue" on `/seguir` | Third person ("segue"), as `/seguir` and most of the site; WP6 does that. |

## 5. Definition of done: Informational = 10/10 (Follow aside)

- Every route of Parlamento, Finanças and Influência passes `npm run smoke` at 390 and 1280 with `SMOKE_BUDGETS=fail`:
  no console error, no sideways scroll, counts equal the JSON, deep link past page one, back keeps filters, keyboard
  reaches and toggles rows.
- JSON per screen in production: `/sobre#fontes` < 150 KB; `/deputado/:id` < 3 MB raw; `/procurar` before typing <
  300 KB; `/entidades` before a filter < 300 KB; one opened initiative row adds < 100 KB.
- Every Agenda contract id opens `/contrato/:id` with no `?d=`, and the entity page links to it.
- CSV with filter + source (SHA-256) on Mercado, Contratos, Entidades, entity page and Orçamento, on phone too.
- Every screen of the three sections shows the date of its files; the Finanças hub shows each source's date.
- One contract total per year across hub, Categorias and Concorrência, guarded by a stop check.
- No "0" where the file says nothing (16 hearings), no stray markup in names, no dead empty state on Acompanhar.
- Smoke a11y checks green and the manual §WP15 list done on the list screens.
- `npm test`, `ng build`, `check-colours` green; docs (`design.md`, `arquitetura.md`, `funcionalidades.md`,
  `verificabilidade.md`, `tools/README.md`, `docs/fluxos/*.html`) describe what was built; `auditoria.md` B16/M16
  closed; D1–D3 answered by the owner.

## 6. Doc ledger (Phase A writes here; WP16 applies it)

| WP | File | Section | Exact text to add or change |
|---|---|---|---|
| | | | |
