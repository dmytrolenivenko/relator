# RUN-PLAN: explicações for the Vota tu laws, on the subscription, restartable

The user's whole instruction, in any session, at any time of the week, is: **"Read c:/repos/relator/docs/ToDo/RUN-PLAN-explicacoes.md."** Everything else is in this file.
Nothing is lost when tokens run out. Progress lives in files, not in the chat.

## STANDING ORDERS (apply from the first second, no confirmation needed)
- **Do not ask the user anything.** Every decision you need is below. If something is not covered, pick the safest option, note it in `run/NOTES.md`, and carry on.
- **Start working immediately** with "The session loop" below. The user has already approved this whole job, subscription mode, Sonnet sub-agents. There is no API in this plan, so there is no API money to ask about.
- **Setup, once per session, silently:**
  1. `cd c:\repos\relator`. Switch to the branch `vota-tu-ia` (`git checkout vota-tu-ia`); if it was already merged and deleted, stay on `master`. Plain checkout, **never a worktree**. Do not commit, merge or push anything: the user commits `tools/explicacoes-votatu/done/` when they want the cards live.
  2. All sub-agents use `model: sonnet`, `effort: medium`. **Never Opus.** (If this session itself is not on Sonnet, carry on anyway: only the sub-agents matter.)
  3. `cd tools\explicacoes-votatu` and start the loop. On a fresh machine (or after a clean-up) run `node queue.cjs prep` once first: it downloads the PDFs and rebuilds `run\` (needs `pdftotext`).
  4. Check `pdftoppm -v` works (see *Lessons*, 2). Then read *Current state* and *Lessons* below before the first `next`.
- If `queue.cjs` fails, fix the bug yourself, test it with `status`/`ingest` only (they cost no tokens), run `npm test` from the repo root, then continue. Do not spawn agents against broken code.
- Run until a usage limit, the end of the queue, or a stop condition below. A limit is not an error: finish the cleanup (`ingest`, backup), say where it stopped in one line, and end.
- Keep the user informed with one short line after every wave, never a question.

---

## What this makes
For each Vota tu law, **one AI package**: simple title (`tituloSimples`), card text (`cardText`) and the six sections. The games and the site read it:

| Where | Shows |
|---|---|
| Vota tu card, before the vote | `cardText` big, «Explicado com IA», fold «Explicação» (the six sections), fold «Ver título original e texto» |
| Vota tu card, after the vote | `tituloSimples`, who proposed it and the result, who voted like you; «Detalhes» = party grid + link; «Explicação» again |
| Lists and law page | the same package (same as every other law) |

The card is the question a player votes on, so the Vota tu rules are stricter than the rest: **15–35 words, the change against today, neutral words, author secret.** They live in `tools/explicacoes-votatu/BRIEF-votatu.md` and are checked by script and by the checker's **blind test** (it reads only the card and title, guesses the proposer's side, and lists any words that gave it away by *how* they say it).

## What this solves
- **Token shortage:** the job is cut into small batches (about 6 laws each). Work stops at any point and the next session carries on from the same place.
- **No repeated work:** a law only moves forward when its output file exists and passes validation (`ingest`). A batch that was cut off writes nothing for the unfinished laws, and they are simply issued again.
- **Nothing is spent unless you start a session.** There is no API and no loop. Only Sonnet sub-agents run, and only while you tell Claude to work.

## Scope (already decided)
The Vota tu pool: **about 525 laws** (`prep` prints the exact count from votes.json). Laws over 100 pages stay **title-only** (about 11). Briefs, read by every agent in this order:
1. the shared brief for its role, in `tools/explicacoes-gemini/briefs/` (`BRIEF-writer-v5.md`, `BRIEF-checker-v2.md`, `BRIEF-fix-v5.md`; the file names are old, the content goes up to v7/v4: plain language, simple title, coverage table);
2. `tools/explicacoes-votatu/BRIEF-votatu.md`, which **overrides** them: no later cut (write to the published length 300 / 450 / 600), the card rules, neutral words, secret author, the blind test.
`queue.cjs next` puts the paths in every prompt. Do not re-open the format decisions in `docs/ToDo/continue-laws-interpretation.md` §2 and §4.

## Script rules (`ingest`, from `tools/lib/explicacoes.mjs`, the same library as the Gemini job)
- **Refused** (file goes to `run/bad/`, the step is issued again): wrong shape, no `tituloSimples`, card outside 12–45 words, a party or tooling word, six sections over 450 / 600 / 800; a checker report without `coverage` or without `blind`.
- **Added to the checker's issues as medium** (written into the report with `"by": "script"`, so the fixer sees them): six sections over the published 300 / 450 / 600, card outside 15–35 words, legal words on the card or title, a card that opens with who decides, every blind-test tell, every must-cover article left out. Length and card form are let go at the last round (a long but correct card beats none); **a tell never is**.
- **publish** = no high and no medium issue. **review** = still issues after 2 fix rounds: that law gets **no package** and keeps its old card text. Nothing half-done is ever published.

## Current state (2026-11-18, end of the first real session) — START HERE
- `run\` exists and holds `state.json`. **Do NOT run `prep` again** (only on a fresh machine or after a clean-up). Start with `ingest` + `status`.
- **Done:** the first wave of 19 laws went through the whole loop. Totals now: **17 publish** (15 new + the 2 seeds), **4 review, since requeued (see below)** (315164, 315169, 315354, 315551: card wording after 2 fix rounds — legal words on the card, two number ranges run together, drafting mechanics instead of the effect), **11 title-only**. 15 packages are in `done/`.
- **The 4 `review` laws were requeued (user, 2026-11-18)** and are back at `write` for a fresh card: 315164, 315169, 315354, 315551. Their old cards ran two number ranges together, used legal words, or described the drafting instead of the effect — the new writer should start from the effect for the voter. If one ends in `review` again, leave it (it keeps its old card).
- **Left:** 497 laws at `write` (23 of them PDF-mode, plus the 4 above). `status` says ~231 batch runs.
- **Not committed yet:** `tools/explicacoes-votatu/done/` (untracked) and the `requeue` change in `queue.cjs`. The user commits them.
- **Wiring checked end to end on 2026-11-18:** `node tools/explicacoes.mjs publish` took the 15 `done/` packages into `web/public/ia/explicacoes.json` (222 → 237) and `titulos.json` (94 → 109, none lost). The games lay the package over `resumos.json` (`withPackage` in `web/src/app/features/vota-tu/vota-tu-data.ts`): card text + simple title replace the old ones, and a law with a package becomes playable. Nothing else to wire.
- Publish rate on real laws: 15/19 (79%), above the ~50% the plan expected. The four `review` ones were real catches, not script noise.

## Lessons from the first session (read before the loop)
1. **`next` counts as an attempt.** Every `next` call adds a try to each law it prints. Only call `next` when you will launch *every* batch it prints, right away. Calling it to "look" three times marks laws `review (stuck)`. To look without cost, use `status`. If it happens anyway: `node queue.cjs requeue <id...>` resets them (it also clears `stuck`/`note`).
2. **PDF-mode needs `pdftoppm`** (poppler) on PATH, or the Read tool cannot render PDF pages and agents fall back to pdftotext, guessing glued amounts (`8001000` = 800 → 1000?). Installed on this machine on 2026-11-18 with `winget install oschwartz10612.Poppler` (restart VS Code after). Check with `pdftoppm -v` at the start of a session; if missing, **skip PDF batches** (do not launch them) rather than let them guess numbers.
3. In PDF batches, add one line to the agent prompt: *"Read every page visually with the Read tool (pages parameter) and take every amount from the page image, not from pdftotext."* The checker gets the same line ("verify every amount against the page image").
4. Spawning: the prompt can be just *"Your complete task prompt is in the file <batch file path>. Read it and carry it out exactly as written."* — same text, fewer tokens in the main session. Only the batches of one `next` call, all in parallel.
5. A law that a step did badly can be redone from scratch: `node queue.cjs requeue <id...>` (back to `write`, deletes its draft/report/fixed/bad/done files). Used for 356404, 356892, 356893, which were first read without page images.
6. Backup with robocopy from **PowerShell**, not Git Bash (Bash mangles the `/E /XD` switches into paths and copies nothing).
7. To see new cards locally: `node tools/explicacoes.mjs publish` (from the repo root), then `cd web && npx ng serve`. That rewrites the tracked `web/public/ia/*.json`; the daily job does the same on deploy, so either commit them or `git checkout web/public/ia` afterwards.

## The session loop (Claude does this; the user only says go)
Work in `c:\repos\relator\tools\explicacoes-votatu`.

1. `node queue.cjs ingest`, then `node queue.cjs status`. Always do this first. It collects any files a cut-off session left behind, and exports every finished law to `done/`.
2. `node queue.cjs next --count 3`. It prints up to 3 batches. Each is a ready prompt with exact file paths. **Call it only when you launch all of them now** (each call counts as an attempt, see *Lessons*, 1).
3. Spawn one sub-agent per batch, **all in parallel, in the background**, with `model: sonnet` and `effort: medium`. The prompt is the printed text, unchanged. Never use Opus. Never use the API.
4. When they return, go to step 1. Do not read the agents' replies as truth. `ingest` and the files are the truth.
5. After every wave, post one short line: laws finished, publish rate so far, what is stuck.
6. **Stop** when any of these happens:
   - `next` prints `NOTHING TO ISSUE`.
   - A usage-limit message appears. Do not retry. Run `ingest` once if you still can, say where it stopped, and end.
   - The user says stop.

`next` serves laws in this order: fix, then check, then write. Started laws always finish before new ones begin, so a cut-off never leaves a mountain of half-done work.

## Rules that keep it safe
- **One session at a time.** There are no locks, so two sessions at once would issue the same laws twice.
- Never edit `state.json` by hand. Never edit files in `done/` by hand (the next `ingest` rewrites them from `run/draft/`).
- A law that gets 3 attempts at the same step with no valid file is marked `review (stuck)` and shows up under `attention` in `status`. It is never retried forever.
- Rejected files go to `run/bad/` with the reason in `state.json` (`badLog`). Look at them if `status` shows repeats.
- Writer, checker and fixer are always **separate agents**, and the checker never sees the writer's thinking.
- Word counts, card limits, legal words, party names and tooling words are checked by script, not by the agents.

## How the cards reach the site
- `ingest` (and `node queue.cjs export`) writes `tools/explicacoes-votatu/done/<id>.json` for every law at `publish`. `done/` is **tracked in git**; `run/` is not.
- The user commits `done/` and merges to `release`. The daily job's `node tools/explicacoes.mjs publish` (deploy step 6c, before the build) puts them in `web/public/ia/explicacoes.json` and `titulos.json`, **ahead of** reviewed `ready/` files and Gemini's packages. The games read them from there; laws without one keep the old `cardText`/`plainTitle` from `resumos.json`.
- A package is published only for the PDF bytes it was made from: if Parliament replaces a law's text, its package drops out until it is redone.
- Commit in pieces whenever you like (after a good session, for example): the site picks up whatever is in `done/` on the next deploy.

## Report (for the user to read later, never a question)
**When the queue is empty:** write `run/REPORT-final.md`: totals (`publish` / `review` / `title-only` / `parked`), the most common remaining issue among the `review` laws, the laws that were stuck and why, and 5 laws side by side (old `cardText` from `resumos.json`, new card, new title). Do the backup and end. Do NOT start the UI or the daily job: those are already built.

## Pace for the week
- About 380 batch runs in total (write, check, and up to 2 fix + check rounds). That is about 55 a day if spread over 7 days.
- `status` prints "rough work left" in batch runs. Compare it to the days left and tell the user plainly if the pace will miss the week.
- Every unused window is lost capacity. Start a session whenever you have quota, and run until it stops.

## If something goes wrong
| Symptom | What to do |
|---|---|
| `ingest` rejects many files for the same reason | Read 2–3 files in `run/bad/`. Fix the brief wording (`BRIEF-votatu.md`) or the validator, not the laws. |
| Many laws end in `review` with blind-test tells | Read the tells in their reports. If the checker flags content, not wording, sharpen rule R of `BRIEF-votatu.md`. Note it in `run/NOTES.md`. |
| An agent writes the wrong shape | The validator rejects it. Nothing is lost except that batch's tokens. |
| Session died mid-wave | Start again with the paste prompt. Step 1 picks up whatever was written. |
| A PDF-mode law keeps failing | It stops after 3 tries and goes to `review (stuck)`. It keeps its old card. |

## Backup (`run\` is git-ignored, so this is the only copy of the work)
At the end of EVERY session, automatically, copy to `c:\repos\EngineeringVault\vault\Relator\explicacoes-backup\`:
- `tools\explicacoes-votatu\run\` without `pdf\` and `txt\` (they can be rebuilt with `prep`),
- `tools\explicacoes-votatu\done\` (until the user commits it, this is its only other copy),
- `docs/ToDo/` (RUN-PLAN-explicacoes.md and continue-laws-interpretation.md are tracked there; copy anyway).

Use `robocopy <src> <dst> /E /XD pdf txt` (exit codes 0–7 are success). Copy files only. Do not commit anything in the vault.

## After the queue is empty (the user's steps, not this session's)
1. Commit `done/`, merge to `release`; the next daily run publishes the packages.
2. Delete the old `cardText` and `plainTitle` from `resumos.json` for the laws that now have a package (plano-textos-ia.md step 4). The games already prefer the package.
3. Decide about new laws entering the pool: Gemini only (as now: they are skipped and keep the summary) or one Sonnet API check-and-fix step in the daily job.
