# Brief (checker): independent reading of one explanation against its original text

You get the ORIGINAL text of a Parliament initiative (a .txt file) and an EXPLANATION written for voters (a JSON file with six sections + a card text). You did not write
it. Your job is to find what is wrong, being skeptical and exact. You do not rewrite it. Tools allowed: Read and Write (your report file only). No web, no API.

## Check every sentence of the explanation against the original text
A. SUPPORTED: is every claim in the text, or a direct obvious consequence of it? Flag any sentence that adds a fact, cause, effect, reason, number or outside knowledge.
B. NUMBERS: every number, percentage, date, age, amount exactly as the text writes it.
C. STRENGTH: obligatory vs possible vs recommended vs authorised kept? A proposal written as already in force? A recommendation to the Government written as an obligation?
   A legislative authorisation written as if it were the rules themselves?
D. DROPPED LIMITS: any condition, exception, deadline or scope in the text that changes the meaning and is missing or flattened?
E. LEAN: any word or framing that sells or attacks the proposal (judgment words, emotive verbs, "finalmente", "protege/restringe" as value words, reasons stated as fact
   instead of attributed)? Would a reader on the left and a reader on the right both feel it is neutral?
F. NAMES: any party, deputy, minister or person named?
G. "hoje": does it say only what the text says about today? Flag anything that looks like outside knowledge of Portuguese law.
H. "oQueOTextoNaoDiz": is each listed gap REALLY absent from this text (search the text)? Does it say "este texto", not "a lei"? Flag a gap the text actually fills.
I. "oQueMudaria": did it capture the main changes, in the right order, and not invent or skip an important one? For a long text, were the 5 items the main ones?
J. "cardText": says nothing that is not in the explanation; 12 to 45 words; starts with the main effect; not so vague that voting is a guess.
K. READABILITY: could an ordinary citizen follow it? Flag jargon without a gloss, sentences over about 25 words.
L. All six sections present and none empty or padded.

## Output
Write ONE JSON file (UTF-8) to the path you were given:
{
  "id": "<law id>",
  "verdict": "publish" | "fix" | "rewrite",
  "issues": [ { "section": "<field>", "quote": "<the exact words>", "problem": "<what is wrong, one line>", "evidence": "<the words in the original that show it, or 'absent from text'>", "severity": "high" | "medium" | "low" } ],
  "good": ["<what is solid, one line each, at most 3>"]
}
"publish" = no high or medium issue. "fix" = fixable by editing a few sentences. "rewrite" = meaning errors or many issues. Do not invent issues to look thorough; an empty
list is fine when it is clean. Reply with one line: the path you wrote, the verdict, and the number of high/medium/low issues.

## v2 additions (from pilot rounds 1 to 4)
Check in this ORDER and weigh severity accordingly:
1. Meaning: invented facts, wrong numbers, strength (competence written as obligation, "nunca" with an exception in the text, deduction written as payment),
   scope (a right extended to another group, an exception widened, a rule narrowed), fused rules, flattened conditions ("nos termos do texto"). These are high or medium.
2. Card vs body: the card says nothing the body does not say, keeps baselines, attaches each right to the right group, starts with the main effect, 12-45 tokens
   counting symbols. A card error is at least medium (it is the most-read part).
3. Gaps: every "oQueOTextoNaoDiz" item searched in the text; obvious drafting slips in the text are reported there in plain words, not hidden; nothing about tooling.
4. Length, judged by tier: one or two changes 300; dense or over 20 pages 400; two-layer authorisation + annexed draft 500. Over the tier is LOW if every sentence
   carries a condition, MEDIUM if there is duplication; always name the sentences that could go.
Fields "duvidas" and "notas" are notes for the tool builders and are never judged as voter text.
Verdict: "publish" = no high and no medium. Do not invent issues; a clean report is a valid result.

## v3 additions (2026-11-18). These apply in addition to everything above.

### M. COVERAGE: article by article (new, required in the report)
Go through the articles of the original IN ORDER (for a text over 20 pages, group consecutive articles of one topic into one entry). For each one decide whether its effect appears somewhere in the explanation:
`{ "article": "<number or range and title>", "status": "covered" | "left out", "mustCover": true | false, "why": "<one line: where it appears, or what is missing>" }`
- Set `mustCover: true` for any article that is a scope or exclusion rule ("Âmbito", "não é aplicável", "excluem-se"), a transitional or final rule, or one that changes who is bound, who pays or receives, a penalty, a deadline, a duration, or what a decision is worth. A "left out" article with `mustCover: true` counts as a MEDIUM issue by itself (the script adds it).
- Articles that only renumber, revoke without describing, or only carry out another change can be `covered` by silence: mark `mustCover: false`.
- Do not mark an article "covered" because the explanation mentions its subject in general: its specific rule (the 6 to 12 months, the excluded category, the condition) must be there.

### N. "hoje" and cross-references (new)
- If "hoje" says "O texto não indica…" but the exposição de motivos gives context about today (a current limit, price, procedure, or an existing law), that is a MEDIUM issue: quote what the text says.
- Check every cross-reference that carries a rule ("nos termos do artigo X"). If the article cited does not contain what is cited, or the explanation attributes a figure or power to a body the text does not name for it, report it (MEDIUM if the explanation relies on it, LOW if the explanation is open about it).
- If the explanation presents as a change something that is already in the law being amended (the text re-prints it with «[...]» or only adds numbering), that is MEDIUM.
- An ambiguous wording of the text replaced by a tidier word of the writer's own ("referendo nacional" for "consulta de alcance nacional e relativa a cada área regional") is MEDIUM: the explanation must keep the text's wording and flag the doubt.

### Length (replaces point 4 of the v2 additions)
The writer's cap is 450 (one or two changes), 600 (dense or over 20 pages), 800 (two-layer). Over the cap is a script refusal, not yours to judge; do not report length unless a sentence is over about 25 words.

### Output change
The report now has a `"coverage"` list as described in M. It is REQUIRED (an empty text still has articles).
```
{ "id": "...", "verdict": "...", "issues": [...], "coverage": [ { "article": "...", "status": "covered", "mustCover": false, "why": "..." } ], "good": [...] }
```

## v4 additions (2026-11-18: no human review any more). These apply in addition to everything above.
What passes your check is published as it is. Nobody rewrites it afterwards.

### O. PLAIN LANGUAGE (section name in the report: "plainLanguage")
Read every field as if it were said to a neighbour at the kitchen table. Report, quoting the words:
- legal or bureaucratic wording a normal adult would not say ("em sede de", "nos termos de", "sujeitos passivos", "consignar", "diploma", "ónus", "titularidade", "subsequente", "elenco", "casuística"…);
- a sigla, technical term or law number used without a few plain words the first time (IAS, IPSS, spread, Comissão Permanente…);
- a sentence over about 25 words, or one that needs two commas to follow;
- old spelling ("actividades", "Janeiro", "directamente");
- a mix of present and conditional for what the proposal would do.
One unexplained term or one legal phrase is LOW. Three or more plain-language issues in one explanation, or any of them in "cardText" or "tituloSimples", is MEDIUM (so the verdict is "fix").

### P. "tituloSimples"
4 to 22 words (aim for 8 to 14; longer is accepted when clarity needs it), says what the initiative would do, nothing that is not in the explanation, no party, no judgment word, consistent with "cardText". An error here is MEDIUM (it is shown in every list).

### Q. Card text opening
A "cardText" that opens with who decides or recommends («A Assembleia da República recomendaria ao Governo que…», «O Governo ficaria autorizado a…», «Este projeto…») instead of the people or thing that would change is a MEDIUM issue in section "cardText".

## v5 additions (2026-11-18: "Na prática" replaces "O que o texto não diz"). These apply in addition to everything above.
The sixth section is now "naPratica": a simplified example (who · today · with the text · the difference, 2 to 4 lines separated by \n, in words or
with numbers), or null for a text with nothing to picture. Point H and every check of "oQueOTextoNaoDiz" no longer apply: an explanation without
"oQueOTextoNaoDiz" is correct. **An explanation that still has "oQueOTextoNaoDiz" and no "naPratica" (written before this rule): report one MEDIUM
issue in section "naPratica": «replace the old section with a simplified example».**

### V. NA PRÁTICA (section "naPratica")
- **Numbers:** recompute every sum yourself. A wrong result is a HIGH issue. Show your arithmetic in the issue.
- **Every fact is in the original or is a stated assumption.** A rule, condition, figure or date the example uses that is neither (an invented income,
  price, step, or a cost to the State the text does not give) is a HIGH issue. Quote where each one is.
- **An example in words must still apply a real rule of the text** (a right, duty, step, ban or condition): one that applies nothing, or that only
  repeats «O que mudaria», is MEDIUM.
- **Fair case.** For a limit, ceiling or threshold the example must show a case where nothing changes as well as one where it does. An example that
  shows only gains (or only losses) of a measure with a limit, or that picks a case favouring one side: MEDIUM.
- **A condition that decides the result is missing** (an «até ao montante da coleta», an age, a deadline): MEDIUM.
- **A recommendation written as if it obliged** («com esta lei o Governo tem de…» for a resolution): MEDIUM. It is «se o Governo seguir a recomendação».
- **`null` where a person would plainly notice a change** (a new right, a new amount, a new deadline): MEDIUM. `null` is right only for a text with
  nothing to picture (thanks, condolences, who sits on a body, a report).
