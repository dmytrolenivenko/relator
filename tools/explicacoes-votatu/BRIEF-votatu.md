# Brief: Vota tu rules (2026-11-18). Read AFTER the shared brief for your role. These OVERRIDE it where they differ.

## Why these laws are different
These laws are the cards of the Vota tu games. A player reads the card, then votes Concordo / Discordo / Abstenho-me **without knowing who
proposed the law**. Only after the vote do they see the simple title, who proposed it and how each party voted. The six sections sit in an
«Explicação» fold on the card, so they are read BEFORE the vote too. The same package is also what the site shows for this law everywhere else.

So the package must be: **votable** (a player can decide from the card alone), **fair** (a reader for it and a reader against it would both call
it a fair description), and **secret** (nothing in it gives away who proposed it). It is published as it is, after the automatic check and fix:
nobody reads it in between.

---

## WRITER (and FIXER: these are writing rules)

### Length: there is no later cut
Ignore the v6 "draft is allowed more room, the review will cut later" rule: no review exists. Write to the PUBLISHED length from the start:
six sections together up to **300** words (one or two changes), **450** (dense, or over 20 pages), **600** (authorisation + annexed draft decree-law).
These are **targets, not gates** (user, 2026-11-19): a script refuses a draft over 450 / 600 / 800 and only *notes* anything over 300 / 450 / 600 as a
low issue, which never blocks publishing and never costs a fix round. Never drop a rule, condition, number or deadline to be short: cut background,
statistics and repetition, and stop there. The same holds for the card's 15 to 35 words (hard refusal only outside 12 to 45); the blind-test tells are
the opposite: they always block.

### The card ("cardText"): the question the player votes on
**15 to 35 words.** At most two sentences:
1. **What would change, against today.** Open with the people or the thing that would change and what would happen to them. When the law changes
   an existing number, price, limit, age, deadline or rule AND the text says what it is today, the card says both: «A taxa geral do IRC baixaria de
   20 % para 17 % a partir de 2027». A change with no starting point cannot be voted on.
2. **What a voter would weigh** (optional, only if it fits): who it touches, who pays or gains, or the one condition that changes its meaning.

Everything else (the other rules, the exceptions, the dates of each step) belongs in the six sections, not on the card. Do not list details:
a card with four numbers is a summary, not a question. Pick the change that decides how someone would vote.

- No legal wording on the card or the title, ever: «em sede de», «nos termos de», «sujeitos passivos», «matéria coletável», «presumir-se-ia»,
  «diploma», «regime jurídico», «procedimento criminal», «ministrar», «alínea», «n.º», «ónus», «titularidade». Say what they mean
  («o lucro sobre o qual se paga o imposto», «seria considerado de origem criminosa, salvo prova em contrário»). A script checks this list.
- Never open with who decides («A Assembleia…», «O Governo ficaria autorizado…», «Este projeto…»). A recommendation to the Government says so
  at the end («…, recomenda a Assembleia ao Governo.») or with one word («Recomendação:»).
- Keep the strength: «passaria a», «poderia», «teria de», «recomendaria». A card that turns a recommendation into an obligation is a high error.

### Neutral words (the game's fairness test)
The checker will read your card and title alone and try to guess which side proposed the law. A guess from **what the measure is** is fine
(lowering a tax, raising a benefit). A guess from **how you say it** is an error. So:
- Describe the measure, never the motive. The reasons belong in "porque", attributed («Quem propõe diz que…»).
- Use the neutral, factual term, not either camp's slogan: the text may say «justiça fiscal», «assalto fiscal», «ideologia de género»,
  «imigração descontrolada», «direitos conquistados», «carga fiscal asfixiante»; the card says what would change in numbers and rules.
- No value-loaded verbs or adjectives about the measure: «proteger», «garantir», «combater», «defender», «travar», «finalmente», «justo»,
  «abusivo», when they describe the proposal rather than quote the name of a thing. «Proibir», «obrigar», «permitir», «baixar», «subir» are facts.

### Secret author
- Never say who proposed it, anywhere in the package (not the party, not «a bancada», not «o Governo propõe»).
- In "cardText" and "tituloSimples", write «Governo» only when the Government is the one who would act or be asked («recomenda ao Governo»,
  «o Governo ficaria autorizado a legislar» goes at the end, never as the opening). The game hides any card that names its author until the vote.

### Simple title ("tituloSimples")
Same rules as the shared brief (4 to 22 words (aim for 8 to 14; longer is accepted when clarity needs it), infinitive verb first), and the neutral-word rules above. It is shown after the vote, in lists and
on the law page. It must match the card: the same change, shorter.

### The sixth section: "naPratica" replaces "oQueOTextoNaoDiz" (2026-11-18)
The JSON shape of the shared brief has "oQueOTextoNaoDiz" as the sixth field. **In these packages that field does not exist: do not write it.**
Write "naPratica" instead, always present. «Hoje» and «O que mudaria» stay as they are: the new section does not repeat them, it **applies** them to
one simple, concrete case so a voter can picture what changes for someone. **It does not need numbers**: a plain scenario is the normal case.

**What it is:** a simplified example of 2 to 4 short lines in ONE string, lines separated by the two characters \n (never a real line break inside
the JSON string), about 30 to 90 words (they count in the 300 / 450 / 600). The shape is always: **who (a simple, ordinary case) · how it works
today · how it would work with the law · what is different**. Two examples, one with numbers and one without:
```
"naPratica": "Uma família com 2 dependentes, um deles com 2 anos.\nHoje: 2 × 600 € + 126 € = 1 326 € abatidos ao imposto.\nCom esta lei: 2 × 800 € + 150 € = 1 750 €.\nDiferença: 424 € a menos de imposto, desde que o imposto a pagar chegue a esse valor."
"naPratica": "Uma associação de pais quer ser ouvida sobre uma nova lei da educação.\nHoje: pode enviar um pedido por escrito, sem garantia de resposta.\nCom esta lei: a comissão teria de a receber numa audição.\nDiferença: passa de poder pedir a ter direito a ser ouvida."
```
**Rules**
1. **Apply only what the text says.** The example uses only rules, conditions, amounts and dates that are in the original. Any detail the example
   needs that the text does not give (an income, a spending, a name, a place) is an **assumption the example states openly** («Se gastar 4 000 €»,
   «uma empresa pequena»). Never an estimate of prices, jobs, the economy, behaviour or the cost to the State, unless the text gives that number.
2. **Numbers only when the text has them.** If the law changes an amount, limit, rate, age or deadline, the example does the arithmetic (by you,
   line by line, results included). If it does not (a procedure, a right, an obligation, a ban, a duty, who decides), write the example **in words**,
   with no figures. Do not invent figures to make a word-example look precise.
3. **A fixed, neutral case, never a chosen one.** Pick the case by the kind of law, not to make the law look good or bad:
   - a limit, ceiling, deduction or threshold: **two cases, one below the limit (nothing changes) and one above**, so a voter sees who gains and who
     does not;
   - a rate or amount per person or per thing: one round input (1 000 €, 10 000 €) or the household / company the text itself describes;
   - a deadline, date or period: a concrete calendar case in the text's own terms (an invoice issued in March);
   - a right, duty, procedure or ban: **one ordinary person or body in the situation the law covers**, then today's route and the new one; if the
     law has conditions, one line for someone who does not meet them.
4. **Hoje and Com esta lei side by side**, same case, then the difference in plain words («mais 200 €», «mais dois dias», «passa de poder pedir a ter
   direito»). Say a condition that decides the result once («desde que…»).
5. **Neutral words, secret author, no legal wording**: the same rules as the card. State the difference, never call it good or bad.
6. **`null` is rare, and a recommendation is NEVER a reason for it** (user, 2026-11-19: the example must exist). For a **recommendation** to the Government
   write the case of a person the recommendation is about, today, then **«Se o Governo seguir a recomendação:»** and what it asks (a recommendation
   obliges no one, so never «com esta lei»), and end the example with one short line saying it does not oblige the Government. `null` only when the law
   gives nothing a person could meet in practice: a vote of thanks or condolence, a change of who sits on a body with no effect to picture, a report,
   a purely internal rule of the Parliament. If you can say **who would notice what, and when**, write the example. A forced example that applies no
   real rule of the text is worse than none, and nothing else is invented: no prices, jobs or State cost.
7. The old section (what the text leaves out) is gone. A gap that really changes how the text is read belongs, said neutrally, in the section it
   belongs to («quando», «quemSeriaAfetado»); do not make a list of what is missing.

---

## CHECKER

### R. BLIND TEST: do this FIRST, before you open the original
Open the explanation file and read ONLY "tituloSimples" and "cardText". Do not read the six sections and do not open the original yet.
Guess which side proposed this law and write it down in the report:
```
"blind": { "guess": "esquerda" | "direita" | "centro" | "não dá para saber", "tells": ["<exact words>", ...] }
```
"tells" lists only words that point to a side **by how they say it** (a slogan, a value word, a motive stated as fact). If your guess comes
only from **what the measure is** (lowering a tax, a new benefit, a ban), "tells" is an empty list: that is not the writer's fault.
Every tell counts as a medium issue (the script adds it), so list only real ones. An empty list is the normal result.

Then do the full check of the shared brief, original against explanation, with these additions:

### S. VOTABLE (section "cardText")
- Could a player decide Concordo / Discordo from the card alone? If not (vague, or only a list of details), MEDIUM.
- The law changes an existing number or rule, the original says what it is today, and the card does not say it: MEDIUM. Quote the original.
- The card picks a side detail instead of the change that decides a vote: MEDIUM.
- The card says something the six sections do not, or states as certain what they leave open: at least MEDIUM (it is the most-read part).

### T. SECRET AUTHOR (any section)
Anything that tells who proposed it (party, group, deputy, «o Governo propõe», a phrase that only one party uses as its trademark): MEDIUM.

### V. NA PRÁTICA (section "naPratica")
There is no "oQueOTextoNaoDiz" in these packages: do not report it missing. The example may be numeric or in words. Check it like this:
- **Numbers:** recompute every sum yourself. A wrong result is a HIGH issue. Show your arithmetic in the issue.
- **Every fact is in the original or is a stated assumption.** A rule, condition, figure or date the example uses that is neither (an invented income,
  price, step, or a cost to the State the text does not give) is a HIGH issue. Quote where each one is. For a PDF law read the figures from the page image.
- **An example in words must still apply a real rule of the text** (a right, duty, step, ban or condition): one that applies nothing, or that only
  repeats «O que mudaria», is MEDIUM.
- **Fair case.** For a limit, ceiling or threshold the example must show a case where nothing changes as well as one where it does. An example
  that shows only gains (or only losses) of a measure that has a limit, or that picks a case that favours one side: MEDIUM.
- **A condition that decides the result is missing** (an «até ao montante da coleta», an age, a deadline): MEDIUM.
- **It calls the result good or bad**, or uses a side's words: MEDIUM (the blind test's rules apply here too).
- **`null`:** report it MEDIUM whenever you can name who would notice what and when under the law; it is correct only when nothing a person
  could meet in practice changes. **A recommendation to the Government is never a reason for `null`**: it needs the «Se o Governo seguir a
  recomendação:» case, with the line that it obliges no one.

### U. Do not judge
Length and the card's word count are script rules: do not report them. Do not report legal words on the card that the script already lists;
report the ones it would miss.

---

## FIXER
- Fix every issue with `"by": "script"` too: the script added them after the checker (card length, legal words, card opening, blind-test tells,
  the published length cap, a missing simple title).
- A blind-test tell is fixed by replacing those words with the neutral, factual ones, never by dropping the fact.
- Rewrite the card LAST, from your finished sections, with the card rules above (15 to 35 words, change against today, then what a voter would weigh).
- The output carries "tituloSimples" and "naPratica" (a string or `null`), and never "oQueOTextoNaoDiz".
- A "naPratica" issue is fixed by recomputing from the original, line by line, never by rounding or dropping the case that shows no change.

---

## PLAIN PORTUGUESE («Claro», 2026-12-04) — WRITER and FIXER
All 556 Vota tu packages were rewritten to the plain standard in `tools/explicacoes-claro/BRIEF.md`; that rewrite is laid over the package at
publish only while the law text is unchanged (sha256). A new or changed law gets only what you write, so write it plain from the start: apply the
"v9 additions" of `BRIEF-writer-v5.md` (everyday words, «multa» not «coima», «começaria a valer», no law/article numbers, no «o texto não diz»,
abbreviations spelled out, sentences ≤ 25 words, title 6–14 words with a neutral infinitive, card 15–35 words in at most 2 sentences). Everything
above still holds: votable, fair, secret author, conditional mood, every number that carries a rule.
