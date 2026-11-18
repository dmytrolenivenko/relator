---
name: relator-gemini-review
description: Review the Gemini law explanations waiting in tools/explicacoes-gemini/draft/: fix errors against the original only where there is a doubt, rewrite everything in plain language a non-lawyer can read, write each law to ready/ and remove it from draft/. Use when the user says "review the drafts", "do the daily review", "/relator-gemini-review" or asks to process the Gemini explanations.
---

# relator-gemini-review: turn Gemini drafts into `ready/` versions

Everything is in `c:\repos\relator`. The full rules are in `tools/explicacoes-gemini/briefs/BRIEF-review-v1.md` (read it first, every run) and the writing
rules it points to in `BRIEF-writer-v5.md`. This skill is the routine; the briefs are the law. Reviewing is done by you, directly, in this session: no subagents.
If you ever do use an agent for it, it is Sonnet, never Opus.

## What the user wants (do not ask again)
Gemini explanation => `draft/`. Reviewed => `ready/`. The reviewed law is **moved**: `draft/` holds only what still waits. Save tokens: start from Gemini's draft and
open the original **only where there is a doubt**. Goal: no errors, no typos, and plain language a normal adult who is not a lawyer can read (not for children, not dumbed down).

## Steps

0. **Work on `master` (or a branch made from `master`), never on `release`.** The Gemini job commits its drafts to `release`; the review is done off `release`, and `release` only ever receives `ready/` through the usual merge of `master` into `release`.
   - Run `git branch --show-current`. If it is `release`, stop and tell the user. Any other branch is fine (`master`, or one made from it).
   - Run `git status --porcelain`. If any tracked file is modified or staged (untracked files such as `ready/` are fine), stop and tell the user to commit or stash first: a merge must not run on a dirty tree.
   - Run `git fetch origin release`, then `git merge-base --is-ancestor origin/release HEAD`. If that succeeds (exit 0), `HEAD` already has what the job wrote: go on. If it fails, run
     `git merge --no-edit origin/release`. If the merge reports ANY conflict, run `git merge --abort`, tell the user which files conflicted, and stop. Never resolve a conflict yourself and never push.
   - That merge is what brings `draft/`, `report/`, `history/` and `state.json` (`todo` and `validate` read each law's page count and word cap from `state.json`). Those files are tracked and equal to `release`;
     do not modify them (no deleting drafts, no editing `state.json`): a dirty tree blocks the next merge. The only files the skill creates or changes are in `ready/`.
   - The merge is the only commit the skill ever makes (a local merge commit, never pushed). The user commits `ready/` and pushes by hand.

1. **List the work.** `node tools/explicacoes.mjs todo` (from `c:\repos\relator`). If it says 0, say so and stop. Work only on what is in the local `draft/`. Besides step 0 (`git fetch`, the checks and the one merge of `origin/release`), do not touch git at all (no add, no push, no commit, no other merge):
   the user commits `ready/` later, by hand.

2. **Free number check.** `NODE_OPTIONS=--use-system-ca node tools/explicacoes.mjs numbers` (all pending laws). It downloads each original once into `.cache/` and prints, per law,
   the numbers written in the draft that are NOT in the original. Nothing is sent to any model.

3. **For each pending law**, read `draft/<id>.json` and, if it exists, `report/<id>.r<round>.json` (`round` is in `state.json`; the last report is the one that counts).
   Decide whether there is a **doubt**: the list is in `BRIEF-review-v1.md` ("How to do it" step 2, and the v2 additions). On top of it, these count too:
   - `todo` printed **OPEN THE SOURCE** for the law (the checker says a must-cover article was left out), or "hoje" says "O texto não indica…": open that passage and fix it, do not just reword;
   - you cannot fit the published cap without shortening an `oQueMudaria` item: open the source for that item first.

   - **Doubt:** `node tools/explicacoes.mjs src <id>` prints the path of the law's text. Open only the passage that settles the doubt (grep the number, the article, the phrase);
     read the whole text only if the law is broken or the draft is missing. Set `revisao.fonte` to `"parcial"` (passage) or `"lida"` (whole text).
   - **No doubt:** do not open the original. Do the **full plain-language check below (step 4)**, never a skim. `revisao.fonte` = `"nao"`.
   - **No draft file** (a law stuck with 3 refused answers, listed by `todo` as "no draft"): write it from the original, `fonte: "lida"`.

4. **Write `ready/<id>.json`**: same shape as the draft (`id`, `hoje`, `oQueMudaria` list, `quemSeriaAfetado`, `porque`, `quando`, `oQueOTextoNaoDiz`, `cardText`, `duvidas`) plus
   `revisao: { em: <today>, por: "Claude (Sonnet)", origem: <what was wrong or hard in the draft, one line>, alteracoes: <what you changed, one line>, fonte }`.
   Plain-language rules, the cap and what may be cut: `BRIEF-review-v1.md` (Plain-language rules + v2 additions). Drafts may be over the published cap (300 / 450 / 600 by tier):
   cut in the brief's order, never a condition. Explain a term (IAS, ISP, taxa de esforço, spread, majoração, CAOP...) **only if the gloss is certain from the draft or the text**;
   otherwise keep the term and say what is unclear in "oQueOTextoNaoDiz". Do not swap the text's own wording for a tidier word of yours.
   A clean draft still gets a `ready/` file: the file is the record that the law was reviewed.

   **Plain-language check: on EVERY law, one by one, the goal is a nice human explanation.** "Saving tokens" applies to opening the original, never to this check. Gemini's
   wording stays close to the legal text and often sounds like a lawyer, so never assume a draft is already plain: read each field and test it.
   - Read each sentence as if explaining it to a neighbour at the kitchen table. If a person would not say it out loud, rewrite it.
   - Replace legal phrases: "em sede de", "nos termos de", "sujeitos passivos", "Orçamento do Estado subsequente" (say "o próximo Orçamento do Estado"), "titularidade histórica"
     (say what it means), "suplemento remuneratório", "consignar", "repristinar", "diploma", "ónus", "devassa", "ilíquida" and the like. Explain every term, sigla and law number
     the first time, in a few plain words.
   - One idea per sentence; no sentence that needs two commas to follow. Effect first, article numbers only if the reader needs them.
   - Tenses: the whole explanation in the proposal voice ("passaria a", "teria de"), no mix of present and conditional.
   - Each field has its job: "hoje" says how it is now, "oQueMudaria" only changes, "quando" only dates; nothing sits in the wrong section.
   - Check "hoje", "porque" and the card text too, not only the bullets. The card must read well on its own.
   - **Rewrite whatever fails this test; leave whatever passes it.** Do not reword text that is already plain (that only adds risk of errors), but never mark a law
     "already clear" without having applied every point above. Never lose a number, condition, exception or deadline while simplifying.
   - In `revisao.alteracoes` say what you actually checked and changed ("explicados IAS e majoração; frases partidas; tempos no condicional"). If you changed nothing, say what
     you verified ("lido: termos explicados, frases curtas, tempos coerentes"). "Rascunho correto" alone is not acceptable.

5. **Settle it.** Once the ready file is written, do NOT delete `draft/<id>.json` on `master` (it is a tracked file; deleting it would dirty the tree and block the user's next merge from `release`). `todo` and `pending`
   already skip every law that has a `ready/` file, and the daily job removes that draft on `release`. Leave `history/`, `report/` and `state.json` alone (`state.json` is written only by the daily job).

6. **Validate.** After each ready file: `node tools/explicacoes.mjs validate <id>`. Fix every refusal (including over the cap) and act on the warnings (sentences over 25 words,
   rule-section numbers lost, `oQueMudaria` cut without the source). At the end `validate` on the files you wrote must say `0 refused`, and `node tools/explicacoes.mjs todo` must say 0.

7. **Report to the user**, short, in this shape:
   - how many laws were reviewed, how many in each `fonte` (nao / parcial / lida), and how many Gemini got wrong in a way that changed the content (not just wording);
   - how many laws you **reworded** and how many you **left unchanged after the plain-language check** (so a shortcut shows up); if more than a few were left unchanged, say why;
   - for each law where you changed content or opened the source: id, title, one line on what was wrong;
   - the readable before/after is optional: offer it, do not build it unless asked.
   The skill commits nothing. Say that nothing was committed, and remind the user that when they commit on `master`, only `tools/explicacoes-gemini/ready/` goes in.

## Do not
- run `git add`, `git commit`, `git push`, `git reset`, `git checkout` or any git command that changes history or the index, EXCEPT the step 0 merge of `origin/release` (and its `git merge --abort` on a conflict). The user commits, by hand, and only `ready/`; the skill never pushes;
- re-read the original for every law (that defeats the point of the Gemini pass);
- edit `state.json`, delete or edit any `draft/`, `report/` or `history/` file, run the Gemini job, commit, or touch the Vota tu laws;
- name a party or a person in any explanation, even if the source does;
- leave a ready file that `validate` refuses (a draft that still sits in `draft/` after its ready file exists is fine on `master`: `todo` skips it and the job clears it on `release`).
