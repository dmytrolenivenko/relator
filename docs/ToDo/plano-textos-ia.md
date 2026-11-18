# Plan: AI texts about laws, one system (2026-11-18)

**Update 2026-11-18 (late):** one standard for every law. Gemini's briefs (writer v8, checker v5, fix v8) write «Na prática» (a simplified example) as the sixth section, same as the Vota tu packages; «O que o texto não diz» is gone. Packages published before that get «Na prática» from the `examples` step (`examples.json`). Haiku is off: Vota tu = Sonnet by the owner, everything else = Gemini only.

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
3. **Vota tu: Sonnet on the subscription, run by the owner** (`RUN-PLAN-explicacoes.md`), with the game rules in `tools/explicacoes-votatu/BRIEF-votatu.md` (card 15–35 words, the change against today, neutral words, secret author, blind test). Until a law is done the games keep today's `cardText`/`plainTitle`.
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
| `queue.cjs` (Vota tu) | Run by the owner on the subscription; `ingest` exports to `tools/explicacoes-votatu/done/` (tracked), which `publish` puts first |

## 6. Steps

All built on branch `textos-ia` (2026-11-18, uncommitted): briefs v7 (plain language + `tituloSimples`), checker v4; `budgetIssues` (published cap and a missing title go to a fix round); `titles` step (`titulos.json`) for packages with no title; `publish` → `web/public/ia/explicacoes.json` (222 packages today), shards in `slices.mjs`; deploy steps 6c/8b/8c; law page (explanation on top, summary folded under it) and opened list row (title + card text); the review skill and `BRIEF-review-v1.md` removed; docs (tools/README, funcionalidades E3b, fluxos/job-diario, RUN-PLAN). Checked: 554/554 tests, web build, headless Chrome on /iniciativa/315235 at 1280 and 390 px (no console error, no failed request, no sideways scroll) and on a law without a package (old summary fold).

Left:
1. The owner commits and merges `textos-ia`; the first real Gemini run with the v7 briefs happens on release.
2. After that run: read ~20 new packages. If they still read like a lawyer wrote them, add one automatic language-only pass.
3. After the backfill (~4–5 weeks): `resumos.mjs` off for new laws (or kept: it is the page-cited fold).
4. Vota tu: ✅ 2026-11-18 (branch `vota-tu-ia`) the pipeline and the games are ready: `BRIEF-votatu.md`, `queue.cjs` on the shared library (`votaTuIssues`, `checkVotaTuReport`), export to `done/` → `buildPackages` (Vota tu first), the games read the package (`withPackage`: card text, «Explicação» fold, simple title + author after the vote). Left: the owner runs the RUN-PLAN for the ~525 laws and commits `done/`; then `resumos.json` `plainTitle`/`cardText` go for the laws with a package; then decide whether new pool laws get a Sonnet API step.
5. ✅ 2026-11-18: closed list rows show the simple title (`ia/titulos.json`, official title as tooltip and in the opened row); law page folds all but «O que mudaria»; card text opens with the effect (briefs).
