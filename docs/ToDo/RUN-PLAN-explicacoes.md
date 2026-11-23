# RUN-PLAN: explicações for the Vota tu laws, on the subscription, restartable

> **RETIRED 2026-11-23 (user: no manual work, Gemini makes ALL the explanations).** Do not start a session from this file. The daily Gemini job
> (`tools/explicacoes.mjs`, deploy step 8b) now takes the Vota tu pool too, first in its queue, with `BRIEF-votatu.md` appended to the prompt and the
> same script checks (`checkVotaTuDraft`, `checkVotaTuReport` with the blind test, `votaTuIssues`). The 68 packages Sonnet made (`tools/explicacoes-votatu/done/`)
> are kept and still win at `publish`. The rest of this file is history.

The user's whole instruction, in any session, at any time of the week, is: **"Read c:/repos/relator/docs/ToDo/RUN-PLAN-explicacoes.md."** Everything else is in this file.
Nothing is lost when tokens run out. Progress lives in files, not in the chat.

## NO AGENTS. YOU DO IT YOURSELF, ONE LAW AT A TIME. CHEAP. (user, 2026-11-19, said loudly; overrides EVERYTHING below, including every mention of sub-agents, `--count`, batches and waves)
Why: a 10-law test with 5 Sonnet agents cost ~565k tokens for 2 published laws. The same 8 laws were then checked by the main session alone, with no agent, and all 8 published at a fraction of that cost.
- **Do NOT launch any sub-agent** (no Agent tool, no Workflow, no "just one agent") for writing, checking or fixing. Not even for a big batch. Only if the user says so in so many words.
- **You (the main session) do each step yourself, one law at a time:** read the law's text from `run/txt/<id>.txt` (a PDF-mode law: render the pages and read them), write the draft, check it against the text, fix it, and write the files `queue.cjs` expects. Read the briefs ONCE per session, not once per law. Do the cheapest step first: a law you can write well in one go skips a separate fix round.
- **How to use the queue without agents:** `node queue.cjs next --count 1 --laws 1` (or `status`) tells you which law and step is next, and each `next` call counts as an attempt, so call it only for a law you are about to do right now, never twice in a row (that re-issues the same laws). Write the files by hand where the printed prompt says (`run/draft/<id>.json`, `run/report/<id>.r0.json`, `run/fixed/<id>.r1.json`), then `node queue.cjs ingest`.
- **Write JSON files with NO byte-order mark.** PowerShell `Set-Content -Encoding UTF8` and `Out-File` add one and `ingest` rejects the file as invalid JSON (and moves it to `run/bad/`). Use the Write tool, or `[IO.File]::WriteAllText(path, text, (New-Object Text.UTF8Encoding($false)))`. If a file was rejected for this, restore it from `run/bad/` without the BOM.
- **Be your own strict checker.** Same rules as before: the card is plain words (no «prescrição», «coimas», «prestações», «reversão», «remuneração de referência», no unexplained abbreviations such as «TP»), does not narrow the scope, does not state as certain what the text leaves unclear, a sum is recomputed, a blind guess from card and title alone must find no wording tell. Say in the report `good` line that it was checked by the main session, not by an independent agent.
- **After each law (or each small group), one line:** which laws, published or not. At the end: tokens used and laws published. Stop when the session target is reached or when cost per law looks wrong.

## SPEND TOKENS GENTLY — NO AGENT SPAMMING (user, 2026-11-19, said loudly; overrides everything below)
The first session of 2026-11-19 spent about 2.2M sub-agent tokens on 23 laws (11 published, 12 left in `review`): roughly 200k per published law. That was too expensive and must not happen again.
- **Fewest agents that can do the job.** One agent per wave step, as many laws per agent as fit (up to the `--laws` cap), never one agent per law or per small group. Never launch a batch "to see what happens".
- **Cheapest step first, no extra rounds.** Rounds are capped at **one** fix round (`MAX_FIX_ROUNDS = 1` in `queue.cjs`). A law still failing after it goes to `review` and keeps its old card; **never start another round for it unless the user asks in so many words.** A fix that only touched wording is published by the script with no second checker (`needsRecheck`).
- **Length is a target, never a gate** (word caps and card length are `low` issues). Blind-test tells and content errors are what block.
- **Read before you spend.** Before launching anything beyond the planned wave, look at the files (reports, `status`) with scripts, which cost nothing, and say what the next agent run would buy.
- **Say the cost.** After every wave, one line: agents launched, rough tokens (the `subagent_tokens` of each notification), laws published, cost per published law. If the publish rate is low or the cost per law is rising, **stop and tell the user** instead of going on.
- **Session size is a ceiling, not a target** (20 / 50 / 100 laws): stop earlier if the cost per law looks wrong.
- PDF-mode laws are run last, in full-size batches (`next` already does this).
- Do not keep agents idle or poll them; one launch, then wait for the notification.

## STANDING ORDERS (apply from the first second, no confirmation needed)
- **Do not ask the user anything.** Every decision you need is below. If something is not covered, pick the safest option, note it in `run/NOTES.md`, and carry on.
- **Start working immediately** with "The session loop" below. The user has already approved this whole job, subscription mode, Sonnet sub-agents. There is no API in this plan, so there is no API money to ask about.
- **Setup, once per session, silently:**
  0. **Where:** this job is always done in `c:\repos\relator`, even if the session was opened in another repo (for example StayPilot). Never touch the other repo's files or its git state.
  1. `cd c:\repos\relator`. **Create a NEW branch from `master`** (decided 2026-11-19): `git checkout master`, `git pull`, then `git checkout -b vota-tu-ia-<yyyymmdd>` (plain checkout, **never a worktree**). If a branch for this job from an earlier session exists and is not merged, continue on it instead of making another. Do not commit, merge or push anything: the user commits `tools/explicacoes-votatu/done/` when they want the cards live.
  2. All sub-agents use `model: sonnet`, `effort: medium`. **Never Opus.** (If this session itself is not on Sonnet, carry on anyway: only the sub-agents matter.)
  3. `cd tools\explicacoes-votatu` and start the loop. **Run `node queue.cjs prep` at the start of EVERY session**: it is incremental and safe (it adds the laws that entered the Vota tu pool since last time, downloads only the PDFs it does not have, never reopens a finished law and never resets one in progress). That is how a 526th, 527th… law gets in; nothing else wires them. It needs `pdftotext`; on a fresh machine it also rebuilds `run\`.
  4. `pdftoppm` (poppler) **is installed** on this machine (confirmed 2026-11-19), so PDF-mode batches are allowed. Still run `pdftoppm -v` once as a sanity check (see *Lessons*, 2); only if it fails, skip PDF batches. Then read *Current state* and *Lessons* below before the first `next`.
  5. **Session size (decided 2026-11-19):** work in sessions of **20, 50 or 100 laws**, chosen by the user from how much usage is left (the user says the number when starting; if no number is given, do 20). Count laws that reach a final state (`publish`, `review`, `title-only`) in this session; stop after the target is reached, finishing the batches in flight, then `ingest`, backup, one-line report. Waves are still `next --count 3`; only call `next` when the target is not yet reached.
- If `queue.cjs` fails, fix the bug yourself, test it with `status`/`ingest` only (they cost no tokens), run `npm test` from the repo root, then continue. Do not spawn agents against broken code.
- Run until a usage limit, the end of the queue, or a stop condition below. A limit is not an error: finish the cleanup (`ingest`, backup), say where it stopped in one line, and end.
- Keep the user informed with one short line after every wave, never a question.

---

## What this makes
For each Vota tu law, **one AI package**: simple title (`tituloSimples`), card text (`cardText`) and the six sections (**Hoje · O que mudaria · Quem seria afetado · Porquê, segundo quem propõe · Quando · Na prática**). The games and the site read it:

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
**New laws enter by themselves; a package makes them playable.** The pool is a rule applied to `votes.json` (a law voted in generalidade, decided, with an identified author, not regional: `poolIds`). A new law that meets it is in the pool the next day, but the games only play a law that has an AI package, so it waits unseen until a session writes it: `prep` picks it up, the loop writes, checks and fixes it, and `done/` is committed. The Gemini job never touches pool laws (`syncPool` marks them `vota-tu` and skips them), so nobody else writes them; until then the law keeps its old summary everywhere else on the site. To have new laws appear without a session, the open choice is the one at the end of this file (Gemini only, or a Sonnet API step in the daily job).

The Vota tu pool: **about 525 laws** (`prep` prints the exact count from votes.json). Laws over 100 pages stay **title-only** (about 11). Briefs, read by every agent in this order:
1. the shared brief for its role, in `tools/explicacoes-gemini/briefs/` (`BRIEF-writer-v5.md`, `BRIEF-checker-v2.md`, `BRIEF-fix-v5.md`; the file names are old, the content goes up to v7/v4: plain language, simple title, coverage table);
2. `tools/explicacoes-votatu/BRIEF-votatu.md`, which **overrides** them: no later cut (write to the published length 300 / 450 / 600), the card rules, neutral words, secret author, the blind test.
`queue.cjs next` puts the paths in every prompt. Do not re-open the format decisions in `docs/ToDo/continue-laws-interpretation.md` §2 and §4.

## Script rules (`ingest`, from `tools/lib/explicacoes.mjs`, the same library as the Gemini job)
- **Refused** (file goes to `run/bad/`, the step is issued again): wrong shape, no `tituloSimples`, card outside 12–45 words, a party or tooling word, six sections over 450 / 600 / 800; a checker report without `coverage` or without `blind`.
- **Added to the checker's issues** (written into the report with `"by": "script"`): **`low` (a note, never blocks, never costs a round, changed 2026-11-19):** six sections over the published 300 / 450 / 600, card outside 15–35 words. **`medium` (blocks):** legal words on the card or title, a card that opens with who decides, every blind-test tell, every must-cover article left out. **A tell is never let go.**
- **publish** = no high and no medium issue. **After the fix round, a fix that only touched wording** (the report had no high, no gap, no tell, and every checker medium is in `plainLanguage`/`tituloSimples`/script) **is published by the script with no second checker** (`needsRecheck` in `tools/lib/explicacoes.mjs`). **review** = still blocking issues after **1** fix round (`MAX_FIX_ROUNDS = 1`): that law gets **no package** and keeps its old card text. Nothing half-done is ever published, except a deliberate last pass the user asked for (see below).
- **Rescuing `review` laws is a user decision, never automatic.** If the user asks for it, use ONE agent for all of them (`node queue.cjs next --stage fix --mixed 1 --laws 12 --count 1` after putting them back at `fix` with `noRecheck: true` in state; see the 2026-11-19 session), told to fix only the blocking issues in the reports; the script validates and publishes, no checker. Cost seen: ~11k tokens per law. Its output has had **no independent read**, so say so.

## The sixth section is «Na prática» (decided 2026-11-18, replaces «O que o texto não diz»)
- Field `naPratica` in every Vota tu package: **a simplified example, numbers only when the text has them** (user, 2026-11-18: «not necessarily with numbers, just a simplified example»). Shape: who (an ordinary case) · today · with the law · what is different; 2 to 4 lines separated by the two characters `
`. `null` is **rare**: only when nothing a person could meet in practice changes. `oQueOTextoNaoDiz` must NOT be in a Vota tu file: `queue.cjs` refuses a draft without the `naPratica` key or with the old one.
- Rules (full text in `tools/explicacoes-votatu/BRIEF-votatu.md`, section «The sixth section»): apply only rules, conditions and figures that are in the text, anything else is a *stated* assumption; arithmetic by the writer when the law changes an amount, a limit, a rate or a deadline; for a right, duty, procedure or ban write it in words, no figures; a **fixed neutral case by law type** (limit/threshold → one case below it where nothing changes and one above); never an estimate of prices, jobs or State cost. The **checker** recomputes every sum, and checks that a word example applies a real rule of the text (high: wrong sum or invented fact; medium: one-sided case, missing condition, example that applies nothing, `null` where someone would notice a change).
- **A recommendation is never a reason for `null` (user, 2026-11-19).** A recommendation to the Government gets the case of a person it concerns, «Hoje», **«Se o Governo seguir a recomendação:»**, «Diferença», and a closing line saying it obliges no one (never «com esta lei»). The rule is in `BRIEF-votatu.md` (writer rule 6, checker V), in Gemini's `BRIEF-writer-v5.md` (rule 6) and in `EXAMPLE_SYSTEM` (`tools/lib/explicacoes.mjs`). `null` stays only for a vote of thanks/condolence, who sits on a body, a report, a purely internal Parliament rule. Of the 173 Gemini packages that had no example on 2026-11-19, 97 were recommendations, 23 organ/report, 1 a vote, 52 other. **They were filled by hand on 2026-11-19, not by Gemini** (user: do not make the Gemini job touch finished laws): 2 Sonnet agents read only the existing package text (no PDF, ~95 KB each, ~277k tokens in total), the results went through the same `acceptExamples` filter, 12 were repaired by hand (extra lines, «n.º», an unsupported year), and `examples.json` now has **143 examples and 30 honest `null`** (internal Parliament rules, committee calendars, urgency/single-vote procedures, review requests, international agreements). Gemini packages with «Na prática»: 309 of 339. `examples()` is unchanged: it never retries a `null`; the Gemini job only works new laws, start to finish, and writes them under the new rule (recommendation = «Se o Governo seguir a recomendação:»). Two examples assume facts the sections do not state (the Presidential-trip ones say the trip «aguarda esse acordo»; the committee-pause ones assume 20 days left, stated as a hypothesis) — acceptable, but look at them if you doubt them.
- **The example must exist (user, 2026-11-19):** «Na prática» is a feature the user wants on every law. If the brief or checker is too strict and writers answer `null`, **soften the brief** (an example in words, a fixed neutral case, stated assumptions). The only hard limit is that the example **follows the law's text and invents nothing**: every rule, condition and figure in it comes from the text, anything else is a stated assumption, and the checker still recomputes sums. A wrong-but-present example is worse than `null`; a `null` where a faithful example was possible is also a failure.
- **Trap seen on the first try:** the first brief said «numbers from the text», and 12 of 19 writers answered `null`. If many laws come back `null`, the brief is too strict again: loosen it, do not accept the `null`s.
- **Since 2026-11-19 every package has «Na prática»** (Gemini briefs v8; older packages get it from the job's `examples` step), see plano-textos-ia.md «STATE 2026-11-19». Shared code still accepts the old `oQueOTextoNaoDiz` (history). Shared code accepts both (`tools/lib/explicacoes.mjs` `checkDraft`: if the file has the key `naPratica` the old section is not required; `web`: the law page and the «Explicação» fold show «Na prática» when present, else the old section). «Hoje» was already one of the six sections and is unchanged.
- Why: «O que o texto não diz» read as a list of gaps (it sounded like criticism of the proposer); pros and cons were rejected (they are assumptions, not facts from the text, and break neutrality). Other ideas kept for a later wave, all grounded in data the site already has: «Já foi tentado» (related proposals and how they voted), «Quem foi ouvido» (hearings).

### The rest of the site gets the same six sections (2026-11-18)
Every package on the site must look the same: simple title, card, **Hoje · O que mudaria · Quem seria afetado · Porquê · Quando · Na prática**. Vota tu packages (this plan, Sonnet) carry `naPratica` from their own brief. **Gemini's packages and the 222 reviewed ones in `tools/explicacoes-gemini/ready/` were made without it**, so the Gemini job has a step for it, the same pattern as the simple titles: `examples()` in `tools/explicacoes.mjs` (after `titles()`, in the daily run) asks Gemini for one example per package from the package's own text (12 laws per call, no PDF), writes `tools/explicacoes-gemini/examples.json` (id → text, or `null`), and `buildPackages` then publishes `naPratica` **instead of** `oQueOTextoNaoDiz` for that law. `node tools/explicacoes.mjs examples` runs only that step (needs `GEMINI_API_KEY`). Nothing here costs Anthropic money. **Not run against the real API yet**: the first daily run is the test (check `examples.json` and the «na prática: N of M» line in the log; `acceptExamples` in `tools/lib/explicacoes.mjs` drops answers with legal wording, party names or the wrong length and they are asked again next run). The Vota tu packages are never touched by it.
**Filled on 2026-11-18 for the 222 reviewed laws** (by Sonnet agents on the subscription, no API money, through the same `acceptExamples` filter): `examples.json` has all 222 entries, 139 with a real example and 83 `null` (mostly pure recommendations to the Government, where nothing concrete changes for a person). Together with the 15 Vota tu ones, all 237 packages on the site now have the same six sections, and none still shows «O que o texto não diz». The Gemini step will only work on **new** Gemini laws from now on. The filter also refuses an example that says «o texto não diz…» (it is the old gap list again); the same rule is in the Gemini prompt.

## Current state (2026-11-18, end of the first session) — START HERE
- **Done: 15 laws published with the new sixth section.** 315157 315224 315243 315300 315301 315329 315351 315441 315549 315550 335942 356404 356892 356893 377273. They were first written with the old section («O que o texto não diz»); «Na prática» was then **added from the package itself** (`node queue.cjs adopt <id...>`: a Sonnet agent wrote the example from each package's own Hoje / O que mudaria / Quem seria afetado / Quando, no PDF read again; arithmetic checked by script and by hand; legal wording fixed). They are in `done/` and in `web/public/ia/*.json` (237 explanations, 15 with `naPratica`). This is the **cheap route for adding or changing one section on finished laws: do not requeue them** (a requeue is a full rewrite, about twice the cost, and can reword cards that were already fine).
- **`state.json`:** 17 `publish` (the 15 + the 2 seeds 377218 and 315163), 11 `title-only`, **497 at `write`** (23 of them PDF-mode). The 4 laws whose cards were refused twice (315164, 315169, 315354, 315551) are among the 497, fresh. Start with `prep` (incremental, see Setup 3), then `ingest` + `status`, then `next`.
- **The six sections of a Vota tu package:** **Hoje · O que mudaria · Quem seria afetado · Porquê, segundo quem propõe · Quando · Na prática** (section above: a simplified example, numbers only when the text has them, `null` rare).
- **The new brief has not been tested by a real writer batch yet.** The first try with the «numbers only» wording gave `null` for 12 of 19; the wording was loosened (an example in words is the normal case) and those writers were stopped before finishing. **The next write batch is the real test**: after it, count how many `naPratica` are `null` and read 3 examples. Many `null` = loosen the brief again; do not accept them. The checker (rule V in `BRIEF-votatu.md`) must also be seen working on a real example.
- **Wiring checked end to end** (2026-11-18): `node tools/explicacoes.mjs publish` takes `done/` into `web/public/ia/explicacoes.json` and `titulos.json`; the games lay the package over `resumos.json` (`withPackage` in `web/src/app/features/vota-tu/vota-tu-data.ts`). The law page and the «Explicação» fold show «Na prática» when the package has it. The app builds and `npm test` passes (562).
- **(Committed and merged since, 2026-11-19.) Uncommitted when this was written:** the new brief (`BRIEF-votatu.md`), `tools/lib/explicacoes.mjs`, `queue.cjs` (`requeue`, `adopt`, `naPratica` rules), the three web files, the test, the 15 `done/` files and `web/public/ia/*.json` (now with `naPratica`), and this file. The user commits.
- Quality seen on the first wave (old brief): 15 of 19 reached publish (79%); the 4 that did not had card-wording problems the checker was right about.
- `status` prints the rough number of batch runs left.

## Lessons from the first session (read before the loop)
1. **`next` counts as an attempt.** Every `next` call adds a try to each law it prints. Only call `next` when you will launch *every* batch it prints, right away. Calling it to "look" three times marks laws `review (stuck)`. To look without cost, use `status`. If it happens anyway: `node queue.cjs requeue <id...>` resets them (it also clears `stuck`/`note`).
2. **PDF-mode needs `pdftoppm`** (poppler) on PATH, or the Read tool cannot render PDF pages and agents fall back to pdftotext, guessing glued amounts (`8001000` = 800 → 1000?). Installed on this machine on 2026-11-18 with `winget install oschwartz10612.Poppler` (restart VS Code after). Confirmed still installed on 2026-11-19. Check with `pdftoppm -v` at the start of a session; if missing, **skip PDF batches** (do not launch them) rather than let them guess numbers.
3. In PDF batches, add one line to the agent prompt: *"Read every page visually with the Read tool (pages parameter) and take every amount from the page image, not from pdftotext."* The checker gets the same line ("verify every amount against the page image").
4. Spawning: the prompt can be just *"Your complete task prompt is in the file <batch file path>. Read it and carry it out exactly as written."* — same text, fewer tokens in the main session. Only the batches of one `next` call, all in parallel.
5. A law that a step did badly can be redone from scratch: `node queue.cjs requeue <id...>` (back to `write`, deletes its draft/report/fixed/bad/done files). Used for 356404, 356892, 356893, which were first read without page images. **To change one section on finished laws use `adopt` instead** (see Current state).
6. Backup with robocopy from **PowerShell**, not Git Bash (Bash mangles the `/E /XD` switches into paths and copies nothing).
7. To see new cards locally: `cd web && npm start` (its `prestart` runs `node tools/explicacoes.mjs publish`). `web/public/ia/` is not committed any more (2026-11-19): every place builds it.

## The session loop (Claude does this; the user only says go)
Work in `c:\repos\relator\tools\explicacoes-votatu`.

1. `node queue.cjs ingest`, then `node queue.cjs status`. Always do this first. It collects any files a cut-off session left behind, and exports every finished law to `done/`.
2. `node queue.cjs next --count 3`. It prints up to 3 batches (with `--laws 8` by default; raise it, e.g. `--laws 12`, to put more laws in one agent). Each is a ready prompt with exact file paths. **Call it only when you launch all of them now** (each call counts as an attempt, see *Lessons*, 1; a `next` that also prints a batch you do not want to launch still counts it, so use `--count` to match what you will launch, or `--stage`).
3. Spawn one sub-agent per batch, **all in parallel, in the background**, with `model: sonnet` and `effort: medium`. The prompt is the printed text, unchanged. Never use Opus. Never use the API. **Never more agents than the batches printed; no extra "to be safe" agents.**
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

## Pace
- The old estimate of 380 batch runs assumed 2 fix + check rounds and is out of date; `status` now prints the realistic number. **Cost, not speed, is the limit** (see the top section). Do not rush to "use up" a window.
- Real numbers (2026-11-19, first full test): old rules ≈ 200k tokens per published law; the single rescue pass ≈ 11k per law. Aim for the second, and report the cost per published law after every wave.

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
