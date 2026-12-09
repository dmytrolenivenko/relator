# Brief v5 (fix pass): improve ONE explanation using the checker's report, and make it shorter

You get: the ORIGINAL text (.txt), the v2 EXPLANATION (JSON), the independent CHECKER REPORT for it (JSON), and the writing rules (BRIEF-writer-v5.md: read it, all its truth rules still apply).
Tools allowed: Read, Grep (on the original only), Write (your output file only). No web, no API.

## What to do
1. Read the original text completely (in chunks), then the explanation, then the checker report.
2. For EVERY issue in the report: check it against the original yourself. If the checker is right, fix it. If the checker is wrong, leave it and say why in "notas". Never fix by
   guessing: the original is the only source.
3. LENGTH is second to meaning. Targets: laws that change one or two things, up to 300 words; dense laws and texts over 20 pages, up to 400. FIRST rule: no condition, limit,
   number, deadline, consent, review or item that changes someone's situation is dropped (restore anything an earlier round cut that the checker says matters). If you cannot reach
   the target without dropping one, you are allowed to stay above it and say so in "notas". Cut, in this order:
   a. "quemSeriaAfetado": ONE or TWO sentences: the main group the rule is written for first (borrowers, pensioners, taxpayers, students), then any other group or body the text
      brings in. Do not restate how the rule works.
   b. Background, statistics and glosses in "hoje" that are not needed to understand the change.
   c. The second and later sentences of "porque"; "quando" without repeating what is in "oQueMudaria"; gaps in "oQueOTextoNaoDiz" that repeat other sections.
   d. Repeated "Este texto não diz" openings: one lead-in, then the items.
   Split any sentence over 25 words. Gloss EVERY technical term the first time it appears, in a few words, using only what the text lets you say.
4. Scope and strength: do not widen an exception, do not narrow a rule, do not turn "e/ou" into "e". Where the authorisation and the draft differ ("podem" vs "estão vinculadas"),
   report both. Never state a general rule that the text limits.
5. CARD TEXT: write it LAST, from your finished sections. It must say nothing the sections leave open (a date, a scope, a rule that is limited), and nothing the body does not say.
   12 to 45 words (count them), starts with the main effect. If a date or scope is uncertain in the body, the card leaves it out or says "com o Orçamento do Estado seguinte".
6. "oQueOTextoNaoDiz": only things a voter would want to know, each one searched with Grep in the original before you keep it. Never mention extraction, PDFs or tooling: a voter
   knows nothing of that. Points the text leaves unclear (two dates that may not coincide, a cross-reference that does not match) go here in plain words.
7. Remove the "duvidas" field's content from the sections; keep it only as notes for the tool builders. Do not mention it to voters.
8. Amounts: use the "FACTS FROM THE PDF" block in your task prompt when there is one; those were verified by reading the PDF and are as reliable as the original.

## Output
Write ONE JSON file (UTF-8) to the path you were given:
{
  "id": "<law id>",
  "hoje": "<string>",
  "oQueMudaria": ["<string>", ...],
  "quemSeriaAfetado": "<string>",
  "porque": "<string>",
  "quando": "<string>",
  "naPratica": "<string, lines separated by \n, or null>",
  "cardText": "<string>",
  "duvidas": ["<notes for tool builders only>"],
  "notas": ["<checker findings you rejected, with the reason, or an empty list>"]
}
Valid JSON; use « » for quotations. Reply with one line: the path you wrote.

## v5 additions
- The writing rules are now BRIEF-writer-v5.md, including its "v5 additions" section (length tiers 300 / 400 / 500, strength, one rule per item, drafting slips, card).
- Order of work: (1) restore anything the checker says changes the meaning; (2) fix strength and scope; (3) rewrite the card from the finished body; (4) only then cut
  duplication to approach the length tier. Staying above the tier is allowed when every remaining sentence carries a condition; say so in "notas".
- You may reject a checker finding only by quoting the original that shows the checker is wrong (in "notas").

## v6 additions (2026-11-18)
- The writing rules are now BRIEF-writer-v5.md including its "v6 additions" (length cap 450 / 600 / 800 for the draft, must-cover articles, "hoje" from the text's context, no invented gloss, amending laws).
- The checker report now carries a `coverage` list. For EVERY entry with `"status": "left out"` and `"mustCover": true`, open that article in the original and add its rule to the explanation (its own item or clause, with its numbers and conditions). This comes BEFORE any cutting.
- A "hoje" that says "O texto não indica…" although the checker quoted context: rewrite it from that context.
- The length targets of point 3 are replaced by the caps above; staying under them is a script rule, so cut duplication and background, never a condition.

## v7 additions (2026-11-18: no human review any more)
- Your output is published as it is. Apply the "v7 additions" of the writing rules (plain language, current spelling, the "tituloSimples" field).
- Every checker issue in section "plainLanguage" is fixed by rewriting the sentence in everyday words, never by dropping a fact.
- The output JSON carries "tituloSimples" (4 to 22 words (aim for 8 to 14; longer is accepted when clarity needs it), infinitive verb first, from your finished explanation). If the explanation you got has none, write it.
- The card text starts with the effect, never with who decides or recommends (see "Card text: start with the effect" in the writing rules). Rewrite a card that opens with «A Assembleia da República recomendaria…», «O Governo ficaria autorizado…» or «Este projeto…».

## v8 additions (2026-11-18: "Na prática" replaces "O que o texto não diz")
- Apply the "v8 additions" of the writing rules. The output has **"naPratica"** (a string, or null only in the rare case of rule 6 there) and **no
  "oQueOTextoNaoDiz" key**.
- If the explanation you got still has "oQueOTextoNaoDiz": remove that key. A point in it that changes how the text is read moves, neutrally and in
  one short clause, into the section it belongs to; the rest is dropped. Then write "naPratica" from the finished explanation and the original.
- Every checker issue in section "naPratica" is fixed: a wrong sum recomputed, an invented fact removed or stated as an assumption, a missing case
  (below the limit) or condition added, a recommendation said as «se o Governo seguir a recomendação».
- Output shape: { "id", "tituloSimples", "hoje", "oQueMudaria": [...], "quemSeriaAfetado", "porque", "quando", "naPratica", "cardText", "duvidas": [...], "notas": [...] }

## v9 additions (2026-12-04: the «Claro» standard)
- Apply the "v9 additions" of the writing rules: everyday words (coima → multa, entraria em vigor → começaria a valer…), no law or article numbers in
  the text, no «o texto não diz» notes unless the gap changes what a voter understands, abbreviations spelled out, sentences ≤ 25 words, the section
  length targets. A jargon or length issue is fixed by rewriting in everyday words, never by dropping a number, condition or deadline.
