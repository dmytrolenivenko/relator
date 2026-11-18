# RUN-PLAN: explicações for the Vota tu laws, on the subscription, restartable

The user's whole instruction, in any session, at any time of the week, is: **"Read c:/repos/relator/docs/ToDo/RUN-PLAN-explicacoes.md."** Everything else is in this file.
Nothing is lost when tokens run out. Progress lives in files, not in the chat.

## STANDING ORDERS (apply from the first second, no confirmation needed)
- **Do not ask the user anything.** Every decision you need is below. If something is not covered, pick the safest option, note it in `run/NOTES.md`, and carry on.
- **Start working immediately** with "The session loop" below. The user has already approved this whole job, subscription mode, Sonnet sub-agents. There is no API in this plan, so there is no API money to ask about.
- **Setup, once per session, silently:**
  1. `cd c:\repos\relator`. Switch to the branch `explicacoes` (`git checkout explicacoes`, or `git checkout -b explicacoes` if it does not exist yet). Plain checkout, **never a worktree**. Do not commit, merge or push anything. `tools\explicacoes-votatu\run\` is git-ignored anyway.
  2. All sub-agents use `model: sonnet`, `effort: medium`. **Never Opus.** (If this session itself is not on Sonnet, carry on anyway: only the sub-agents matter.)
  3. `cd tools\explicacoes-votatu` and start the loop. On a fresh machine (or after a clean-up) run `node queue.cjs prep` once first: it downloads the PDFs and rebuilds `run\`.
- If `queue.cjs` fails on its first real run (`ingest`, `status`, `next` were never run before), fix the bug yourself, test it with `status`/`ingest` only (they cost no tokens), then continue. Do not spawn agents against broken code.
- Run until a usage limit, the end of the queue, or a stop condition below. A limit is not an error: finish the cleanup (`ingest`, backup), say where it stopped in one line, and end.
- Keep the user informed with one short line after every wave, never a question.

---

## What this solves
- **Token shortage:** the job is cut into small batches (about 6 laws each). Work stops at any point and the next session carries on from the same place.
- **No repeated work:** a law only moves forward when its output file exists and passes validation (`ingest`). A batch that was cut off writes nothing for the unfinished laws, and they are simply issued again.
- **Nothing is spent unless you start a session.** There is no API and no loop. Only Sonnet sub-agents run, and only while you tell Claude to work.

## Scope (already decided)
525 laws in the Vota tu pool. 514 get an explanation (6 sections plus the card text). 11 are over 100 pages and stay **title-only**. Briefs (in `tools/explicacoes-gemini/briefs/`): `BRIEF-writer-v5.md`, `BRIEF-checker-v2.md`, `BRIEF-fix-v5.md`. Do not re-open the format decisions in `docs/ToDo/continue-laws-interpretation.md` §2 and §4.

## Current state (2026-11-17)
- Nothing written yet. The script now lives in `tools/explicacoes-votatu/queue.cjs` (tracked in git). Its work folder `run/` is git-ignored and **empty**: run `node queue.cjs prep` first (downloads the 514 PDFs, extracts text; laws whose text has glued numbers are flagged and sent in PDF mode).
- `prep` seeds laws 377218 and 315163 as `publish` from `tools/explicacoes-gemini/ready/`.
- **`ingest`, `next`, `status` and `export` have never been run yet.** Their first run is the real test of the code. If one fails, fix `queue.cjs` before spending any agents.
- The v5 briefs have never been run on a law either.

## The session loop (Claude does this; the user only says go)
Work in `c:\repos\relator\tools\explicacoes-votatu`.

1. `node queue.cjs ingest`, then `node queue.cjs status`. Always do this first. It collects any files a cut-off session left behind.
2. `node queue.cjs next --count 3`. It prints up to 3 batches. Each is a ready prompt with exact file paths.
3. Spawn one sub-agent per batch, **all in parallel, in the background**, with `model: sonnet` and `effort: medium`. The prompt is the printed text, unchanged. Never use Opus. Never use the API.
4. When they return, go to step 1. Do not read the agents' replies as truth. `ingest` and the files are the truth.
5. After every wave, post one short line: laws finished, publish rate so far, what is stuck.
6. **Stop** when any of these happens:
   - `next` prints `NOTHING TO ISSUE`.
   - A usage-limit message appears. Do not retry. Run `ingest` once if you still can, say where it stopped, and end.
   - The user says stop.
   - The "fewer than 40% publish" checkpoint below is hit.

`next` serves laws in this order: fix, then check, then write. Started laws always finish before new ones begin, so a cut-off never leaves a mountain of half-done work.

## Rules that keep it safe
- **One session at a time.** There are no locks, so two sessions at once would issue the same laws twice.
- Never edit `state.json` by hand.
- A law that gets 3 attempts at the same step with no valid file is marked `review (stuck)` and shows up under `attention` in `status`. It is never retried forever.
- Rejected files go to `run/bad/` with the reason in `state.json` (`badLog`). Look at them if `status` shows repeats.
- Writer, checker and fixer are always **separate agents**, and the checker never sees the writer's thinking.
- Word counts, card limits, party names and tooling words are checked by script, not by the agents.
- Nothing in `run/` touches production. `export` writes `run/explicacoes.draft.json` only. It is not the site file. To publish, the Vota tu packages must reach `buildPackages` (tools/lib/explicacoes.mjs) with the same fields, including `tituloSimples` (plan `docs/ToDo/plano-textos-ia.md`).

## Checkpoints (reports for the user to read later, never questions)
1. **When about 20 laws are finished** (once only): run `export`, then write `run/REPORT-first20.md` with the publish rate, words per tier, the most common remaining issue, and 5–6 full examples side by side (explanation, card text, open issues). Then **keep going**. The one exception: if fewer than about 40% reached `publish`, do not scale a weak prompt. Write the probable cause and a proposed change to `BRIEF-writer-v5.md` in `run/NOTES.md` and end the session. The user decides.
2. **When the queue is empty:** run `export`, write `run/REPORT-final.md` (totals: `publish` / `review` / `title-only` / `parked`, plus the laws that were stuck and why), do the backup, and end. Do NOT start the review tool, the UI or the daily job. Those are separate work that the user starts.

## Pace for the week
- About 380 batch runs in total (write, check, and up to 2 fix + check rounds). That is about 55 a day if spread over 7 days.
- `status` prints "rough work left" in batch runs. Compare it to the days left and tell the user plainly if the pace will miss the week.
- Every unused window is lost capacity. Start a session whenever you have quota, and run until it stops.

## If something goes wrong
| Symptom | What to do |
|---|---|
| `ingest` rejects many files for the same reason | Read 2–3 files in `run/bad/`. Fix the brief wording or the validator, not the laws. |
| An agent writes the wrong shape | The validator rejects it. Nothing is lost except that batch's tokens. |
| Session died mid-wave | Start again with the paste prompt. Step 1 picks up whatever was written. |
| A PDF-mode law keeps failing | It stops after 3 tries and goes to `review (stuck)`. The user decides. |

## Backup (`run\` is git-ignored, so this is the only copy of the work)
At the end of EVERY session, automatically, copy to `c:\repos\EngineeringVault\vault\Relator\explicacoes-backup\`:
- `tools\explicacoes-votatu\run\` without `pdf\` and `txt\` (they can be rebuilt with `prep`),
- `docs/ToDo/` (RUN-PLAN-explicacoes.md and continue-laws-interpretation.md are tracked there; copy anyway).

Use `robocopy <src> <dst> /E /XD pdf txt` (exit codes 0–7 are success). Copy files only. Do not commit anything in the vault.

## After the queue is empty
The same outputs feed Steps D–H of `docs/ToDo/continue-laws-interpretation.md`: the review tool, the UI, the daily job and the docs. All of that is separate work the user starts. The daily job for new laws is the only part that uses the API.
