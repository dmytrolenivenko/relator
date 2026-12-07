# Plan: AI texts about laws, one system (2026-11-18)

> **2026-12-07:** the folders below were reorganised into `tools/explicacoes/{votatu-opus,gemini,por-fazer,motor}` (see [plano-organizar-explicacoes.md](plano-organizar-explicacoes.md)); the old `titulos`/`examples` steps, the Sonnet folder and the «Claro» layer are gone. Paths in this plan are updated, the story is the 2026-11 one.

## STATE 2026-11-19 — START HERE (what the 18–19 Nov sessions did and decided)

**Owner's rules (keep them):** one standard for every law · Vota tu = Claude Sonnet run by the owner (`docs/arquivo/RUN-PLAN-explicacoes.md`), everything else = **Gemini only** (free tier), **no Haiku, no paid model for the rest** · a broken or incomplete official file must **turn the job red**, never pass silently · nobody moves or reviews files by hand.

**One standard, every law.** Every package = `tituloSimples` + `cardText` + six sections **Hoje · O que mudaria · Quem seria afetado · Porquê, segundo quem propõe · Quando · Na prática**. «O que o texto não diz» is gone everywhere.
- New Gemini laws: briefs in `tools/explicacoes/motor/briefs/` (file names are old): writer **v8**, checker **v5** (rule V checks «Na prática»), fix **v8**. A recommendation's example says «Se o Governo seguir a recomendação». The Vota tu agents read the same shared briefs, then `BRIEF-votatu.md`.
- Packages made before: `explicacoes.mjs run` first writes missing simple titles (`the retired titles file`) and «Na prática» (`the retired examples file`, from the package's own text, no PDF), **before** the write loop (they used to run after it and never ran while a backlog existed). `buildPackages` puts the example in and drops the old section.
- `acceptExamples` refuses an example whose sums are wrong or that has a figure not in the package (`exampleNumbersProblem`: recomputes every «a × b + c = d»; other figures must be in the package, ≤ 31, a multiple of 100 or a year).

**Folders.** `tools/explicacoes/por-fazer/` = Gemini still working · `ready/` = finished and on the site (the 222 reviewed by hand before 18 Nov + every law Gemini finishes; `promoteFinished` moves them at the start and end of every run). `history/` keeps Gemini's first text. `tools/explicacoes/votatu-opus/` = Vota tu packages (win over everything).

**`web/public/ia/` is not committed** (`.gitignore`). `node tools/explicacoes.mjs publish` builds it: prod step 6c (before the build), the master test site (step 5), and `npm start` in `web/` (`prestart`). Before, master and the bot both committed it and every master → release merge conflicted.

**Haiku off.** `tools/resumos.mjs` makes no AI call: it is the **register of law texts** (downloads each new text once: link, SHA-256, pages, receipt) and keeps the old summaries as the fallback for laws with no package. Gemini's pool is read from it, so it must keep running. `ANTHROPIC_RELATOR_API_KEY` removed from `deploy-prod.yml`, `@anthropic-ai/sdk` uninstalled (the GitHub secret can be deleted).

**Workflows.** Prod 8b has its own `timeout-minutes: 50`; Healthchecks gets the fail ping also on timeout/cancel; 8c commits only `tools/explicacoes/`. GitHub starts the 08:17 UTC schedule about **9 h late** (17:19–18:38 UTC seen): GitHub's queue, not our cron. Every push to `release` is a full run (data + Gemini), so several runs a day share Gemini's free daily quota (429 is normal on the later ones).

**Parliament's Iniciativas file (17–19 Nov 2026), still open.**
1. 17 Nov: the file held only the current session (198 of 2,358 initiatives). The shrink guard refused it; votes, summary, influence and resumos stayed at 16 Nov (job red 2 days, data kept, nothing lost).
2. 18 Nov ~23:30: the full file came back (2,363), but with `IniLinkTexto` empty for **1,015** initiatives (texts still online). `votes.mjs` had no guard and published it: ~490 voted laws lost their «texto oficial» link (750 of 1,237). `resumos.mjs` was refused by the 30% fall check.
3. Fixed (commits 1358dcb3, a1553e9d): `votes.mjs` and `resumos.mjs` keep the link already published when the file leaves it empty; `lib/health.mjs` fails `votes.json` when votes with a text link fall over 30%; **more than 20 blank links → `resumos.mjs` fails with a message naming them** (job red at step 10, the site keeps all links, green by itself once Parliament fixes it; `accept_data_drop` if the links really went).
4. **Expected now:** prod red at step 10 only, message «Parliament's file left the text link (IniLinkTexto) empty for 1015 initiatives». That red is correct. If it lasts days, tell Parliament (their open-data export is missing what their site shows).

**Numbers on 19 Nov 2026 (release):** 354 packages on the site (339 Gemini incl. the 222 reviewed, 15 Vota tu Sonnet), all with «Na prática» and a simple title · Gemini waiting 1,477 to write, 7 in check, 25 `review` (no package, old summary), 14 title-only (> 100 pages) · Vota tu 512 waiting for the owner's Sonnet run · at the free quota (~50–70 laws a day) about 3–4 weeks of backlog.

**Left:** Vota tu Sonnet run (owner, `docs/arquivo/RUN-PLAN-explicacoes.md`) · decide whether the 25 `review` laws get another try · Parliament's blank links · after the backlog, delete old `cardText`/`plainTitle` from `resumos.json` for laws with a package.

The owner asked for one firm answer: what AI text each law has, where it is shown, how it is made, how it runs unattended.
**Decided 2026-11-18.** Step 1 done; steps 2–5 open. Mock-up of the surfaces: https://claude.ai/artifact/CSkFfRyZN1SfyJegxF6Je3

## 1. What existed (measured 2026-11-18)

| Text | How many | Made by | Shown |
|---|---|---|---|
| Resumo (`resumos.json` `sentences`) | 2,347 | Haiku daily job + 784 rewritten once by Sonnet (696 from the old summary, not the law) | Law page, opened list row |
| `plainTitle` | 900 | Sonnet, one session | Vota tu card |
| `cardText` (in `resumos.json`) | 525 | Sonnet, one session, from the summary | Vota tu card |
| Explicação, rest of the laws | 222 reviewed in `ready/`, ~1,618 to go | Gemini (deploy step 8b) + daily review by hand (`/relator-gemini-review`) | Nowhere |
| Explicação, Vota tu | 0 of 512 | Subscription queue | Nowhere |

Problems: two card texts for one law; new laws get no title or card text; law pages would carry two AI texts; the review by hand.
What the review did (222 laws): ~73% language only, source not opened; ~5–7% a real content error.

## 2. Decisions

1. **One package per law**: `tituloSimples` + `cardText` + the six sections, written from the original. Every surface reads it. Nothing else is generated.
2. **Everything outside Vota tu is automatic**: Gemini write → check → fix, plain language checked inside the loop. **No review by hand**; the skill `/relator-gemini-review` is retired.
3. **Vota tu: Sonnet on the subscription, run by the owner** (`docs/arquivo/RUN-PLAN-explicacoes.md`), with the game rules in `tools/explicacoes/motor/briefs/BRIEF-votatu.md` (card 15–35 words, the change against today, neutral words, secret author, blind test). Until a law is done the games keep today's `cardText`/`plainTitle`.
4. **The summary leaves the law page once a law has a package**; the link to the original is the receipt. (Reopens «Site summaries untouched», continue-laws-interpretation.md §2.)
5. Quality accepted for the rest: the ~5–7% content errors the review used to catch are a known risk.

## 3. Where each text is shown

| Place | Shows |
|---|---|
| Lists (Leis, Iniciativas, Votações, party page) | `tituloSimples`, official title small under it; opened row adds `cardText` |
| Law page | `tituloSimples` → `cardText` → six sections → «Explicado com IA» → official title + link to the original |
| Vota tu card | `cardText` («Explicado com IA») → fold «Explicação» → vote; after the vote `tituloSimples` + author and result, who voted like you, «Detalhes» (party grid + link) — **built 2026-11-18** |
| No package yet | today's summary, as now |

Which version wins, per law: Vota tu (Sonnet) → reviewed `ready/` → Gemini → old summary (+ old `plainTitle`/`cardText`).

## 4. Reuse of what exists

| What | Fate |
|---|---|
| 222 `ready/` | Packages as they are; title from `plainTitle` where it exists, else one cheap Gemini call from the card text |
| 900 `plainTitle` | Become `tituloSimples` for those laws |
| 525 old `cardText` | Kept for the games until the Vota tu batch replaces them, then deleted |
| 2,347 summaries | Fallback only; no new ones after the backfill |
| Gemini drafts in progress (written before the v7 briefs) | Get the title from the fix round; a law that passed without one gets it at publish (same as `ready/`) |

## 5. The jobs

| Job | Becomes |
|---|---|
| Step 4, Haiku summaries (`resumos.mjs`) | **Off 2026-11-18** (owner: no Haiku, only Gemini for the rest): no AI call, it only registers new texts for Gemini; old summaries stay as the fallback |
| Step 8b, Gemini (`explicacoes.mjs run`) | The package job: write → check → fix with the v7 briefs, then publish |
| Step 8c, commit | Same, plus the published package file |
| `/relator-gemini-review` | Deleted |
| `queue.cjs` (Vota tu) | Run by the owner on the subscription; `ingest` exports to `tools/explicacoes/votatu-opus/` (tracked), which `publish` puts first |

## 6. Steps

All built on branch `textos-ia` (2026-11-18, uncommitted): briefs v7 (plain language + `tituloSimples`), checker v4; `budgetIssues` (published cap and a missing title go to a fix round); `titles` step (`the retired titles file`) for packages with no title; `publish` → `web/public/ia/explicacoes.json` (222 packages today), shards in `slices.mjs`; deploy steps 6c/8b/8c; law page (explanation on top, summary folded under it) and opened list row (title + card text); the review skill and `BRIEF-review-v1.md` removed; docs (tools/README, funcionalidades E3b, fluxos/job-diario, RUN-PLAN). Checked: 554/554 tests, web build, headless Chrome on /iniciativa/315235 at 1280 and 390 px (no console error, no failed request, no sideways scroll) and on a law without a package (old summary fold).

Left:
1. The owner commits and merges `textos-ia`; the first real Gemini run with the v7 briefs happens on release.
2. After that run: read ~20 new packages. If they still read like a lawyer wrote them, add one automatic language-only pass.
3. After the backfill (~4–5 weeks): `resumos.mjs` off for new laws (or kept: it is the page-cited fold).
4. Vota tu: ✅ 2026-11-18 (branch `vota-tu-ia`) the pipeline and the games are ready: `BRIEF-votatu.md`, `queue.cjs` on the shared library (`votaTuIssues`, `checkVotaTuReport`), export to `done/` → `buildPackages` (Vota tu first), the games read the package (`withPackage`: card text, «Explicação» fold, simple title + author after the vote). Left: the owner runs the RUN-PLAN for the ~525 laws and commits `done/`; then `resumos.json` `plainTitle`/`cardText` go for the laws with a package; then decide whether new pool laws get a Sonnet API step.
5. ✅ 2026-11-18: closed list rows show the simple title (`ia/titulos.json`, official title as tooltip and in the opened row); law page folds all but «O que mudaria»; card text opens with the effect (briefs).
