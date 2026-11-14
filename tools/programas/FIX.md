# Fix pass (one agent per party, only what code flagged)

Rules for entries: PROMPT.md in this folder (fields, quote rules, summary rules, sub-theme list).
Input: `fix-input.json` with two lists.

## Part 1: `redecide` — segments to decide again
Each was marked `repetido` but names no valid source (no `of`, or `of` is not a proposal). `nearby` lists the summaries
of proposals already made from pages close to it (with their segment ids). Decide from scratch:
- `repetido` ONLY if a `nearby` entry states the same proposal, with `"of": "<its segment id>"`;
- otherwise P (entries per PROMPT.md, quotes copied exactly from the segment `text`) or N with another reason.

## Part 2: `rewrite` — summaries a program flagged
Each has the quote, its summary (`measure`), the list's `lead`/`heading`, and `flags`:
- `droppedQualifiers`: words in the quote that limit scope or timing. Put them back if they really limit the proposal;
  keep the summary if they do not (e.g. "todos" meaning simply everyone).
- `hedgeInLead` / `hedgeLost`: the quote or its list's lead only considers, studies or allows. Start with the hedge
  ("Ponderar…", "Admitir…", "Estudar…"); but if the lead presents the items as the party's own targets ("metas",
  "objetivos"), write "Ter como meta …" and set `"kind": "objetivo"`.
- `figureDropped`: the quote has a rate, amount or date the summary lost; put it back.
- `numberNotInQuote`: the summary has a figure the quote does not; remove it (or it must come from the quote).
- `acronyms`: spell out an acronym a general reader may not know, briefly.
Never add a word the quote/lead/heading does not support. Infinitive first, PT-PT, max 16 words (20 at most).

## Output
Write `fix-out.json`: `{ "decisions": [ { "id", "d", … } ], "rewrites": [ { "id", "measure", "kind"? } ] }`, listing
in `rewrites` only the summaries you change. Reply with one line: re-decided P/N counts, rewrites changed of total.
