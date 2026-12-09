# RUN-PLAN: mini-percurso questions — build the tools, then write the questions (restartable)

The owner's whole instruction, in any session: **«Read c:/repos/relator/docs/ToDo/RUN-PLAN-perguntas.md and do it. Session size: N.»**
Everything else is in this file. Progress lives in files, not in the chat. Nothing is lost when a session ends.

## What this is (read first, once per session)
1. `docs/ToDo/plano-mini-percurso.md` — the game, the owner's decisions, the pilots.
2. `docs/ToDo/plano-mini-percurso-perguntas.md` — **the plan you are executing**: the question standard (§3), the data (§4),
   the pipeline (§5), groups (§6), coverage (§7), owner checks (§8), picking (§9–10), the app (§12), docs (§13), phases (§14),
   decisions (§15) and the review (§16). Where this file and the plan disagree, **the plan's decisions win**; note it in `NOTES.md`.
3. The approved pilot: `.mini-percurso/mini-percurso-casa.html` (+ `casa-data.js`, `build-casa.mjs`, `play.mjs`). Its 45 Casa
   questions are **drafts written by Opus**; they are a style reference only and are rewritten in Stage B.

## Standing rules (owner's, all of them hard)
- **Where:** always `c:\repos\relator`, even if the session was opened in another repo. Never touch the other repo.
- **Branch:** first session: from `master`, `git checkout -b mini-percurso-perguntas` (plain checkout, **never a worktree**). Later
  sessions: `git checkout mini-percurso-perguntas`. Other sessions leave uncommitted work in this repo (Vota tu games files,
  `defendem`, tests): **never stash, revert, commit or edit files you did not create for this job.**
- **No commits** unless the owner says so in so many words. At the end of each session, list the files you created or changed.
- **NO AGENTS.** No Agent tool, no Workflow, no sub-agents, for anything. You (the main session, on **Sonnet**) do every step yourself.
- **Portuguese only.** No English anywhere in the product (questions, labels, glosses). This file and code comments may be English.
- **JSON files with NO byte-order mark** (use the Write tool; never PowerShell `Set-Content`/`Out-File`).
- **Spend gently.** Read with scripts (free) before reading with the model. After every 10 items: one line (items done, in review,
  excluded, rough tokens per item). **Above ~10k tokens per item, stop and tell the owner.**
- **Do not ask the owner anything** except at the gates marked **GATE** below. Anything not covered: pick the safest option, write it in
  `tools/perguntas/NOTES.md`, carry on.
- **Docs always updated** with the work: `tools/README.md` (the `perguntas` tools), and at Stage D `docs/funcionalidades.md`,
  `docs/design.md`, `docs/README.md`, the data map `docs/fluxos/*.html`.
- **Rules from the repo:** follow `CLAUDE.md`/`docs/design.md` of the relator repo; copy the nearest existing pattern
  (`the old Vota tu queue.cjs (git history, before 7 Dec 2026)`, `tools/explicacoes.mjs publish`) instead of inventing a new one.

## Where you are: read «Current state» at the bottom, then do the first stage that is not done.

---

## Stage A — the tools (plan F1). Claude builds; no question writing yet.

Create `tools/perguntas/` with:

| File | What |
|---|---|
| `BRIEF-perguntas.md` | The writer's rules: copy plan §3 (3.1–3.6) **in full**, the examples of §3.5, the metadata of §3.4 and the JSON shape of §4. Version line at the top: `brief v1`. |
| `palavras-proibidas.json` | `{ "legal": [...], "procedimento": [...], "carregadas": [...], "trocar": { "arrendatário": "inquilino", "mutuário": "quem pediu o crédito", ... } }` from §3.2 rule 7. |
| `abreviaturas.json` | Abbreviations that need a gloss (IMI, IMT, IRS, IVA, IRC, SNS, AIMA, IAS, SMN, …). |
| `queue.cjs` | Commands below. Node, no dependencies beyond the repo's. Uses `tools/test/lib/ts.mjs` to import `vida.ts` (`VIDA`, `isAbout`). |
| `done/`, `review/`, `excluded.json`, `grupos.json`, `NOTES.md`, `status.json` | State. `done/` and the JSON files are committed later; nothing secret. |

`queue.cjs` commands (all free, no model calls):

- **`prep`** — builds `status.json`: every item the game can ask, in order **wave 1 then wave 2, card by card, then by sub-topic**:
  - wave 1: laws that pass `isPoolLaw` (copy the rule from `web/src/app/features/vota-tu/vota-tu-data.ts`: `kind lei`, not
    `duplicateOf`, positions, `theme.id`, `dates.generalidade`, result Aprovado/Rejeitado, not `REGIONAL`, author grupo/outro) **and**
    `isAbout()` for at least one card; then the **committee fallback**: pool laws matching no card whose theme is Saúde, Infraestruturas
    Mobilidade e Habitação, Trabalho Segurança Social e Inclusão, or Educação e Ciência (the writer places or excludes each, §3.4
    `cardFallback`).
  - wave 2: resolutions (`kind recomendacao`) under the same rule except the kind, with `isAbout()` for a card.
  - one entry per `iniId`; for each: cards, kind, wave, title, source text (package from `web/public/ia/explicacoes.json` if any, else
    `cardText` + summary sentences from `web/public/data/resumos.json`), `textoSha` (official text SHA-256 from `resumos.json`), and the
    party positions + authors (for the group warning and coverage).
  - incremental and safe: re-running never drops written questions; new items are appended.
- **`status`** — counts per wave and card: waiting / done / review / excluded; and «N itens sem pergunta».
- **`next [--count k]`** — prints the next k items: source text, kind, cards, the card's `grupos.json` slugs with their one-line
  meaning, and the brief's checklist. Does not change state.
- **`check <iniId|--all>`** — the script checks of plan §5 step 4: ≤ 20 words (situation line ≤ 12), ends in «?», one «?» only (no
  «? E»), no negative opening (`^Não deve|^Não devia|^Não`), banned words, abbreviations without a `palavras` gloss, party/deputy
  names (party codes and names from `web/public/data/parties.json`, «Governo», «Chega», «Livre»…), every number in `q`/`situacao`
  present in the source (allow «por exemplo» numbers in `situacao`), required fields and types, `alcance` 1–3, `tipo`, `cartao` present
  for wave-2 items without a package and its own checks (length, banned words, party names, numbers), duplicate `q` text in another group.
  Prints `ok` or each failed rule.
- **`ingest`** — moves files: passing (`check.script ok`, `check.self ok`, `check.blind ok`) → stays in `done/`; failing after one fix →
  `review/` with the reason; updates `status.json` and `grupos.json`; prints one line.
- **`groups`** — the warning of plan §6: groups where a party voted for one law and against another; and near-identical slugs.
- **`coverage [--wave 1|all]`** — plan §7: per card, all 126 sets of 4 parties (AD, CH, PS, IL, L, PCP, BE, PAN, JPP; AD = PSD+CDS,
  not measured when they split) → groups that split at least one pair (proposed 3 / for 1 / abstain 0 / against −1, difference ≥ 2).
  Prints min / median / max and the sets below 10.
- **`review [--card x] [--sample n] [--ids …]`** — writes `tools/perguntas/review.html`: the pilot's look (`.mini-percurso/
  mini-percurso-casa.html` styles), one block per question: the question (+ situation, glosses), then the card the reader will see
  (package card text / `cardText` / `cartao`, «Recomendação» label for wave 2), the `leituras`, the party votes, and ✓ / ✗ / nota
  buttons. The owner's marks are saved with a «Descarregar marcas» button to `tools/perguntas/owner-marks.json`; `ingest` reads that
  file into `check.owner` and moves ✗ items to `review/`.
- **`publish`** — merges `done/` into `web/public/ia/perguntas.json` (check `web/public/ia/` is git-ignored, as for
  `explicacoes.json`); holds back any item whose `textoSha` differs from `resumos.json` now (plan §4, R4) and lists them.

Tests: `tools/test/perguntas.test.mjs` (run by `npm test` at the repo root): the pool rule on fixtures, every `check` rule (one passing
and one failing example each), coverage maths on a tiny fixture, publish holding back a changed `textoSha`. **`npm test` must pass.**

Then: `node tools/perguntas/queue.cjs prep` and `status`; write the counts into «Current state». Update `tools/README.md`.
**Stage A is done when** all commands run, tests pass, and `status` shows ~375 wave-1 and ~292 wave-2 items (numbers may differ a
little from the plan as data changes; note the real ones).

---

## Stage B — Casa, wave 1, first 20 (plan F2). The calibration run.

The loop, one item at a time (never more than the session size):
1. `node tools/perguntas/queue.cjs next` → read the source.
2. **Write** `tools/perguntas/done/<iniId>.json` following `BRIEF-perguntas.md` exactly (fields of plan §4; `made.by` =
   `claude-sonnet-5-5`, `brief` = `v1`). Reuse a `grupo` slug from the list when the item asks the same thing; else add a new one.
   A committee-fallback law: set `cardFallback` (a card id, or `excluir` + reason → `excluded.json`).
   Excluded by rule (§3.3 rules 13–14, or alcance 0 = purely technical): add to `excluded.json` with the reason, no question file.
3. `queue.cjs check <iniId>` → fix until `ok` (script fixes do not count as the «one fix round»).
4. **Self-check** (§5 step 5): reread only `leituras` and the source: Sim = for the item? acceptable to someone against it? anything
   added? Write `check.self` = `ok` or the problem; fix once if needed.
5. After every 10 items, one progress line.

At the end of the card's batch (here: after item 20), the **blind polarity check** (§5 step 5b): for each of the 20, look **only** at
`q` (+ `situacao`) and the card text the reader will see, without rereading `leituras`: «A person who answers Sim — are they for this
item? yes / no / unclear». Write `check.blind`. Anything but `yes` → `review/` via `ingest`.

Then: `ingest`, `review --card casa --ids <the 20>`, and report: items done, review, excluded, **tokens per item (measured)**, and the
path of `review.html`.

**GATE 1 — stop here.** Tell the owner: «Abre tools/perguntas/review.html, marca ✓/✗/nota nas 20 e descarrega as marcas.» Wait for the
next session. **Next session:** `ingest` the marks; turn every ✗ and every note into a brief rule or a bad example; bump the brief to
`v2`; rewrite the ✗ items; write a «Lessons» line here.

---

## Stage C — the rest of wave 1 (plan F3, F4)

Same loop as Stage B, **card by card** in this order: **Casa (rest), Saúde, Trabalho, Impostos, Reforma, Filhos, Segurança, Imigração.**
Finish a card in one session where it fits (Filhos may take two). Blind check at the end of each card. At the end of each card:
`ingest`, `groups` (fix obvious slug duplicates; list the vote warnings for the owner), `coverage --wave 1`.

Owner checks (plan §8), each a **GATE** with a `review.html`:
- every **Imigração** and every **Segurança e justiça** question;
- `--sample 10` for each other card. A card with more than 1 ✗ in 10: fix the brief point and re-run `check --all` for that card.

**Stage C is done when** wave 1 has a question or an exclusion for every item, `coverage --wave 1` is reported (sets below 10 listed),
and the owner's checks are in.

---

## Stage D — the game in the app (plan F5) on wave 1. Claude builds.

Per plan §12, from the approved pilot: a mode inside `/vota-tu` (`?jogo=mini`), no new screen; `mini-rules.ts` (pure: pool, split,
picking §9–10, result) + `tools/test/vota-tu-mini.test.mjs`; `vota-tu-mini.ts` (screens); reuse `vida.ts`, `percurso-pontos.ts`,
`lawHead`/`cardFolds` from `vota-tu-shared.ts`, the registo; load `ia/perguntas.json`. Start screen: 1–3 life cards, ≥ 4 parties, «N
perguntas» live; thin-card message (§7). Run `publish`, the app (`npm start` in `web/`), play it on phone and PC widths, `npm test`.
Update the docs (standing rules). **GATE:** the owner plays it before anything else.

---

## Stage E — wave 2, resolutions (plan F6, F7)

Same loop, card by card, writing `q` **and** `cartao` (plan §3.6; skip `cartao` where a package exists), label «Recomendação».
Code: `isMiniItem` (resolutions as `Law`-shaped items for this mode only), the label on the card, and **check the registo, the seat and
the record page handle a resolution entry** before it ships (R16). Owner checks as in Stage C (Imigração and Segurança in full).
Then `coverage --wave all`, docs, and report to the owner for merge.

---

## Current state (each session updates this section at its end)

- 2026-11-23 (session 1, size 20): **Stage A done** and **Stage B written, waiting at GATE 1**, branch `mini-percurso-perguntas`, nothing committed.
  Stage A: `tools/perguntas/` (brief v1, banned words, abbreviations, `queue.cjs`, state files), `tools/test/perguntas.test.mjs`, `tools/README.md`; `npm test` passes (621). `prep`: **wave 1 = 370** (321 by title rule + 49 committee fallback), **wave 2 = 289** resolutions; decisions in `tools/perguntas/NOTES.md`.
  Stage B: the first **20 Casa** questions are in `done/` (script ok, self ok, blind `yes` for all 20; 0 review, 0 excluded). Cost per item: roughly 1.5–2.5k tokens (estimate from context growth; no exact meter in the session), well under the 10k stop line. Casa so far: 14 groups; `coverage` min 4 / median 13 / max 14, 17 of 126 sets below 10 (expected: only 20 of ~90 Casa items are written).
  Warnings for the owner: group «ocupacao-crime» (315066 vs 315269: PS voted against one and for the other — maybe split the group); 335929's card leads with the second-home exemption but the question asks about the idle-house tax (the law's clearest idea).
  **GATE 1:** open `tools/perguntas/review.html`, mark ✓/✗/nota on the 20, download the marks and put `owner-marks.json` in `tools/perguntas/`. **Next session:** `ingest`, turn every ✗/note into a brief rule or bad example, bump the brief to v2, rewrite the ✗ items, then continue Casa (71 left + 15 fallback).

## Lessons (each session adds one line when it learns something)

- 2026-11-23: a small helper that writes the question JSON from a short spec (id, q, glosses, group…) and fills `textoSha` from `status.json` cuts the cost of writing; keep `next` output short (it prints the whole source). Paste the `textoSha` from `status.json`, never retype it.
- 2026-11-23: never stamp `check.self`/`check.blind` in bulk: print each question with only its card, judge, fix wording that adds a claim (e.g. «só»), then write the verdicts. A bulk stamp was blocked.
- Committee-fallback laws of Infraestruturas are almost all transport/aviation: exclude by default, keep only what touches a life card (tolls → salario).
