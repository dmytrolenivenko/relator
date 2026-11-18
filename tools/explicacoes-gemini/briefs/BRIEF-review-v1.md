# Brief v1 (daily review): turn a Gemini draft into the `ready/` version

Gemini writes the first draft (`draft/<id>.json`), the loop checks it, and then **every law is reviewed once by a stronger model (Sonnet), starting from Gemini's draft and going to the original text only where there is a doubt**.
The reviewed version goes to `ready/<id>.json` and the law is MOVED out of `draft/`: `draft/` holds only what still waits for review. Gemini's own text is never lost, it stays in `history/<id>.draft0.json`.
`node tools/explicacoes.mjs todo` lists what is waiting.

## Two goals, in this order
1. **Correct.** Look for errors in the draft, and check against the original where there is a doubt: numbers, dates, who is covered, conditions, exceptions, which group a right belongs to. Fix errors, typos and anything
   the text does not say. A section in the wrong place (a start date under "O que mudaria", a drafting contradiction as if it were a change) is an error.
2. **Easy to read for a normal adult** who is not a lawyer. Not for children, and not dumbed down: the same facts, in words a person uses at the kitchen table.

## Plain-language rules
- Short sentences. One idea each. If a sentence needs two commas to follow, split it.
- Everyday words. "abater ao IRS", not "dedução em sede de IRS". "um valor a mais no salário", not "suplemento remuneratório".
- Every technical term gets a few plain words the first time (IAS, ISP, locação financeira, dedução específica, suplemento de fixação). Do not leave a term the reader may not know.
- Say who and what first, then the detail. The effect before the article number. No article numbers unless the reader needs them.
- Keep the proposal voice (conditional: "passaria a", "teria de") and the attribution of reasons ("Quem propõe diz que…").
- Keep every number, condition, exception and deadline exactly. **Readability never costs a fact.** If a plain sentence would lose a condition, keep the condition.
- Never guess. If the original is unclear or contradicts itself, say so in "O que o texto não diz" in plain words; do not pick a reading. Put notes for the tool builders in "duvidas".
- All the rules of `BRIEF-writer-v5.md` still apply (neutral words, no party or person names, six sections, card text 12 to 45 words, nothing not in the text).

## How to do it (start from Gemini's draft; the original is for doubts only)
The point of the Gemini pass is to save tokens: the draft is the starting material, and the original is NOT re-read for every law.
1. Read the draft and the checker report (if any). Fix language, structure and anything wrong that is visible in the draft itself (a section in the wrong place, jargon, a long
   sentence, a typo, a missing explanation of a term).
2. **Open the original only where there is a doubt**, and then only the part that settles it (search for the number or the article, do not read the whole text). Doubt means:
   - the checker left an issue (any severity), or there is no checker verdict, or the law ended stuck / in `review`;
   - the draft has `duvidas`, or "O que o texto não diz" reports a contradiction, a typo or an unclear passage in the source;
   - a vague sentence that hides the rule ("a nova fórmula", "nos termos do texto", "conforme previsto") or a number that looks odd, glued or doubled;
   - a law that is long (over 10 pages) or a legislative authorisation with an attached decree (two layers), where an omission is easy to miss.
   A clean draft (checker said publish with no issues, nothing odd in the text) is NOT checked against the source: it only gets the plain-language pass.
3. Write `ready/<id>.json` in the same shape as the draft, plus a `revisao` object: `em` (date), `por`, `origem` (what was wrong or hard in the draft, one line),
   `alteracoes` (what you changed, one line) and `fonte` (`"lida"` if you read the original, `"parcial"` if you opened only the passage in doubt, `"nao"` if you did not open it, so we can see how often a doubt was real).
4. Run the script rules on it (`checkDraft` in `tools/lib/explicacoes.mjs`) before you finish: it must return no problems.
5. Delete `draft/<id>.json` (the daily job also does this for any law that has a `ready/` file).
A draft that is already correct and clear still gets a `ready/` file (even if the only change is "só linguagem"): the file is the record that the law was reviewed.

## v2 additions (2026-11-18, from the audit of draft vs ready). These OVERRIDE anything above that conflicts.
- **Length.** The published cap for the six sections together is 300 (one or two changes), 450 (dense or over 20 pages), 600 (two-layer). Gemini's draft may be up to 450 / 600 / 800, so the review often has to CUT. `validate` refuses a ready file over its cap.
- **What may be cut, in this order:** background and statistics in "hoje", the second and later sentences of "porque", repetition between sections, repeated "Este texto não diz" openings. **Never cut a rule, a condition, a scope or exclusion, a duration or a deadline.** If you shorten an "oQueMudaria" item you must have opened the source for it (`fonte` "parcial" or "lida"): `validate` warns when "oQueMudaria" is cut by more than 15% with `fonte` "nao".
- **Never add what the draft does not source.** Do not replace the text's own wording with a tidier word of yours (a draft that says "consulta de alcance nacional e relativa a cada área regional" is not turned into "referendo nacional"). Do not add a gloss, an example or a cause that is not in the draft or in a passage you opened. A term gets a plain gloss only if the gloss is certain from the draft or the text; otherwise keep the term and say in "oQueOTextoNaoDiz" what is unclear.
- **Doubt now also means:** `todo` prints "OPEN THE SOURCE" for a law whose checker coverage table says a must-cover article (scope, exclusion, transitional, who pays or is bound) was left out; and a "hoje" that says "O texto não indica…" (`validate` warns). Open the passage and fix it; do not just reword.
- **`fonte` is a self-report, not evidence.** It says what you opened, nothing more. Write it honestly: do not write "numbers confirmed in the original" in `origem` when `fonte` is "nao".
- **After writing, run `node tools/explicacoes.mjs validate <id>`.** A refusal must be fixed. Read the warnings: sentences over 25 words (split them), numbers from a rule section of the draft that are gone (restore them or say why), and "oQueMudaria" cut without the source.

## Not here
`state.json` is written by the daily job: do not edit it. `ready/` presence is the only record of review, and the job skips every law that has one. Nothing here is published to the site yet.
