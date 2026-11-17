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

1. **List the work.** `node tools/explicacoes.mjs todo` (from `c:\repos\relator`). If it says 0, say so and stop. Do not touch git (no fetch, no merge, no commit): the user merges
   `release` themselves and commits later. Work only on what is in the local `draft/`.

2. **Free number check.** `NODE_OPTIONS=--use-system-ca node tools/explicacoes.mjs numbers` (all pending laws). It downloads each original once into `.cache/` and prints, per law,
   the numbers written in the draft that are NOT in the original. Nothing is sent to any model.

3. **For each pending law**, read `draft/<id>.json` and, if it exists, `report/<id>.r<round>.json` (`round` is in `state.json`; the last report is the one that counts).
   Decide whether there is a **doubt**. Any of these is one:
   - the checker left an issue of any severity, or there is no verdict, or the law is `review`/stuck in `state.json`;
   - the draft has `duvidas`, or "oQueOTextoNaoDiz" reports a contradiction, a typo or an unclear passage of the source;
   - the number check printed a number that was not found;
   - a vague sentence that hides the rule ("a nova fórmula", "nos termos do texto", "conforme previsto"), or a number that looks odd, glued or doubled;
   - the law is over 10 pages, or a legislative authorisation with an attached decree.

   - **Doubt:** `node tools/explicacoes.mjs src <id>` prints the path of the law's text. Open only the passage that settles the doubt (grep the number, the article, the phrase);
     read the whole text only if the law is broken or the draft is missing. Set `revisao.fonte` to `"parcial"` (passage) or `"lida"` (whole text).
   - **No doubt:** do not open the original. Do the **full plain-language check below (step 4)**, never a skim. `revisao.fonte` = `"nao"`.
   - **No draft file** (a law stuck with 3 refused answers, listed by `todo` as "no draft"): write it from the original, `fonte: "lida"`.

4. **Write `ready/<id>.json`**: same shape as the draft (`id`, `hoje`, `oQueMudaria` list, `quemSeriaAfetado`, `porque`, `quando`, `oQueOTextoNaoDiz`, `cardText`, `duvidas`) plus
   `revisao: { em: <today>, por: "Claude (Sonnet)", origem: <what was wrong or hard in the draft, one line>, alteracoes: <what you changed, one line>, fonte }`.
   Plain-language rules (from the brief): short sentences, everyday words, every technical term explained the first time (IAS, ISP, taxa de esforço, spread, majoração,
   CAOP, portaria...), effect first. **Readability never costs a fact**: keep every number, condition, exception and deadline. Never guess: if the source is unclear, say so
   in "oQueOTextoNaoDiz". Keep the proposal voice ("passaria a") and attribute reasons ("Quem propõe diz que…"). Neutral words; no party or person names; card text 12 to 45 words.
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

5. **Move it.** Once the ready file is written, delete `draft/<id>.json`. Leave `history/`, `report/` and `state.json` alone (`state.json` is written only by the daily job).

6. **Validate.** `node tools/explicacoes.mjs validate` (every file in `ready/`): it must say `0 refused`. Fix and re-run until it does. Then `node tools/explicacoes.mjs todo` must say 0.

7. **Report to the user**, short, in this shape:
   - how many laws were reviewed, how many in each `fonte` (nao / parcial / lida), and how many Gemini got wrong in a way that changed the content (not just wording);
   - how many laws you **reworded** and how many you **left unchanged after the plain-language check** (so a shortcut shows up); if more than a few were left unchanged, say why;
   - for each law where you changed content or opened the source: id, title, one line on what was wrong;
   - the readable before/after is optional: offer it, do not build it unless asked.
   Do not commit. Say that nothing was committed.

## Do not
- re-read the original for every law (that defeats the point of the Gemini pass);
- edit `state.json`, run the Gemini job, fetch/merge/commit, or touch the Vota tu laws;
- name a party or a person in any explanation, even if the source does;
- leave a draft in `draft/` once its ready file exists, or a ready file that `validate` refuses.
