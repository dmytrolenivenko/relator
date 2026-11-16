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
