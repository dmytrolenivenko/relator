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
A script refuses a draft over 450 / 600 / 800, and sends anything over 300 / 450 / 600 back for a fix round. Never drop a condition to be short:
cut background, statistics and repetition.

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
Same rules as the shared brief (4 to 14 words, infinitive verb first), and the neutral-word rules above. It is shown after the vote, in lists and
on the law page. It must match the card: the same change, shorter.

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

### U. Do not judge
Length and the card's word count are script rules: do not report them. Do not report legal words on the card that the script already lists;
report the ones it would miss.

---

## FIXER
- Fix every issue with `"by": "script"` too: the script added them after the checker (card length, legal words, card opening, blind-test tells,
  the published length cap, a missing simple title).
- A blind-test tell is fixed by replacing those words with the neutral, factual ones, never by dropping the fact.
- Rewrite the card LAST, from your finished sections, with the card rules above (15 to 35 words, change against today, then what a voter would weigh).
- The output carries "tituloSimples".
