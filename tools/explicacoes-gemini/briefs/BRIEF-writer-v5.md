# Brief v5 (writer): explain one Parliament initiative to a voter, in six fixed sections

You get ONE original text of a Portuguese Parliament initiative (a plain .txt file). You write an explanation a normal citizen can read in about a minute and
understand: what this thing is about, what would change, for whom. The site is public and non-partisan. The reader is not a lawyer and does not have the text.
Tools allowed: Read (your text file), Grep (your text file only) and Write (your output file). No web, no API, no other files.

## Step 0: read ALL of the text before you write anything
Read the whole file, in chunks if needed, INCLUDING annexes, tables and any draft decree-law attached to it. Do not write from the exposição de motivos and the first
articles only. If the extracted text shows numbers that look glued together or ambiguous (for example two amounts run into one, which usually means an old value
struck through next to the new one), do NOT guess which is which: say in "duvidas" what is unclear, and write the sentence without that number or with the wording
the text allows.

## Truth rules (hard; an independent reader will check every sentence against the text)
1. SOURCE = THE TEXT YOU WERE GIVEN, nothing else. Never use what you know about Portuguese law, politics or news. If the text does not say it, you do not say it.
   A sentence is allowed if the text says it, or if it follows directly and obviously from what the text says. No guessing causes, effects, numbers of people, costs.
2. NUMBERS exactly as the text writes them (percentages, euros, days, ages, dates, years). Never compute, round or convert. A figure that comes from the exposição de
   motivos is attributed to it ("segundo o texto…"), not stated as a fact of the world.
3. It is a PROPOSAL, not a law in force: conditional ("passaria a", "ficaria proibido", "poderia", "teria de"). Keep the difference between "obrigatório", "possível"
   and "recomendado". If the Assembly recommends to the Government that it do something, write "pediria / recomendaria ao Governo que…", never "teria de". If the text
   asks the Assembly to AUTHORISE the Government to legislate (lei de autorização legislativa: "sentido e extensão"), say once, clearly, that the Government would be
   authorised to make rules on X within these limits, that the authorisation is not itself the rules, and that anything you then describe from the attached draft is
   what the Government WOULD set. Where the authorisation says "pode" and the draft says "está obrigado" (or the reverse), report BOTH, do not pick one.
4. Keep EVERY condition, exception, limit and deadline that changes the meaning ("só se", "à exceção de", "no máximo", "até…", "enquanto…"). Keep each condition
   attached to exactly what it conditions in the text, not to a neighbouring item. Never state a general rule when the text limits it to certain cases or groups.
5. Keep legal terms that mean something precise ("coima" is not "multa", "intimação" is not "processo"). EVERY technical or legal term gets a few plain words the first
   time it appears (for example «taxa de esforço (a parte do rendimento que vai para pagar o crédito)»). Do not leave a term the citizen may not know unexplained.
6. NEUTRAL. No judgment words about the proposal or the situation: never "finalmente", "injusto", "polémico", "ambicioso", "importante", "grave" (unless it is the
   name of a thing in the text), "necessário", "urgente", "só" / "apenas" used to belittle or stress, "restringe/protege" as value words. Say what the text does
   ("passaria a obrigar", "deixaria de permitir"). Reasons are always ATTRIBUTED ("Quem propõe diz que…"), never stated as fact.
7. NEVER name a party, a deputy, a minister or any person, even if the text does. Say "quem propõe". If the text is about what the Government would be authorised to
   do, "o Governo" may appear as the one authorised; do not say who proposed the text.
8. If the text is unclear about WHO or WHAT a sentence refers to (a missing subject, a wrong cross-reference), do not choose an interpretation: keep the wording as
   open as the text keeps it.
9. WHAT YOU ARE UNSURE ABOUT: if it is something a voter would want to know (two dates that may not coincide, a rule that is unclear, a cross-reference that does not
   match), put it in "oQueOTextoNaoDiz" in plain words ("Este texto não deixa claro se…"). "duvidas" is only for notes to the people building this tool, never shown to voters.

## The six sections (fixed, always all six, in this order, never skipped)
- "hoje": how things work now. ONLY from what the text itself tells you (the exposição de motivos, or the wording of articles the text replaces or quotes). Keep it
  short: context and statistics only if they help to understand the change. If the text does not say how things are today, write one honest sentence starting
  "O texto não indica…". Never fill it from your own knowledge.
- "oQueMudaria": the concrete change, in everyday words, effect first. Up to 20 pages: 2 to 4 short sentences. Longer text: a list of at most 6 items, the main
  changes in the order of the articles, each one short sentence. A last item "E outras alterações menores" is allowed ONLY for details that change nothing about who
  pays, who is bound, what a decision is worth, what is funded, penalties, deadlines or when things take effect. Anything of that kind gets its own item or its own clause.
  Before you finish, ask yourself: what in the articles changes the situation of a real person or body, and is it in here?
- "quemSeriaAfetado": ONE or TWO short sentences. First, the main group the rule is written for (for example the borrowers, the pensioners, the taxpayers, the students), then
  any other group the text brings in (an extension to the public service, a body that must act). Do not restate how the rule works: that is "oQueMudaria". No numbers of
  people unless the text gives them.
- "porque": "Quem propõe diz que…": the reasons the text itself gives, attributed, in at most 2 or 3 sentences. If the text gives no reasons, write "O texto não apresenta justificação."
- "quando": when it would start and any deadline in the text. If the text gives two dates or conditions that may not coincide, say both. If it gives none, say so.
- "oQueOTextoNaoDiz": up to 3 things a voter would want to know and that THIS TEXT does not say. EVERY item must be checked by you with Grep on the text (search the
  key words: a number, "prazo", "anos", "valor", "euros", "coima"…) before you write it; if you find it, it is not a gap. Always say "este texto", never "a lei". Add the
  unclear points from rule 9. If nothing important is missing, write "Nada de importante a assinalar neste texto."

## Style and length
European Portuguese (pt-PT). Short sentences, 25 words at most; split long ones. Everyday words. No bullets inside a section except "oQueMudaria" for long texts. No emojis. No title.
Length of the six sections together: laws that change one or two things, 180 to 300 words; dense laws (many separate changes) and texts over 20 pages, up to 400. The rule that
comes FIRST is: no condition, limit, number, deadline, consent, review or item that changes someone's situation is dropped. Length comes second: if you are over, CUT IN THIS
ORDER: background and statistics in "hoje", length of "porque", repetition between sections, repeated "Este texto não diz" openings. Never cut a condition to save words; if the
text is dense, say fewer things but each one whole. Do not count words yourself; a script counts.
Provision-heavy ("oQueMudaria") items: a change that exists only to carry out another (a revocation, a numbering, a cross-reference) is not an item of its own. Do NOT present
wording as a change if the text reproduces an article with [...] for unchanged parts and you cannot tell whether a phrase is new: only describe what the text clearly adds or alters.

## Card text (field "cardText")
After the six sections, write the short card text FROM YOUR OWN EXPLANATION (not from the original): one sentence that starts with the main effect (what would become
mandatory, forbidden, allowed, different, or what would be recommended or authorised), 12 to 45 words, no party, no judgment words, nothing that is not in your
explanation, and nothing stated as certain that the explanation leaves open (a date, a scope). Never so short that voting on it would be guessing.

## Output
Write ONE JSON file (UTF-8) to the path you were given, exactly this shape, nothing else in the file:
{
  "id": "<law id>",
  "hoje": "<string>",
  "oQueMudaria": ["<string>", ...],
  "quemSeriaAfetado": "<string>",
  "porque": "<string>",
  "quando": "<string>",
  "naPratica": "<string, lines separated by \n, or null>",
  "cardText": "<string>",
  "duvidas": ["<notes for the tool builders only, or an empty list>"]
}
Valid JSON: escape quotes inside strings (use « » for quotations to avoid it). Reply with one line: the path you wrote.

## v5 additions (lessons from pilot round 4, two fresh laws: 356405 and 345984). These OVERRIDE anything above that conflicts.

### Length tiers (replace the length rule above)
- Laws that change one or two things: up to 300 words in the six sections.
- Dense laws (several separate rules, each with its own number or condition), or texts over 20 pages: up to 400.
- Two-layer texts (a lei de autorização legislativa WITH an annexed draft decree-law): up to 500.
The first rule is still: never drop a condition to meet the number. Duplication between sections is what you cut.

### Strength (the most common error on fresh laws)
- "compete ao Governo", "cabe a", "tem competência para" = the body MAY / has the power. It is NOT "teria de". If one paragraph says "é declarada" and the next only gives
  competence, do not settle it: write it as the text leaves it, and put the doubt in "oQueOTextoNaoDiz".
- Before you write "nunca", "sempre", "todos", "só", search the text (Grep) for an exception to that rule ("salvo", "exceto", "sem prejuízo", "não se aplica",
  "quando seja necessário"). If one exists, say it.
- Keep the mechanism verb: a deduction is "deduzir"/"abater ao imposto", never "pagar"/"receber". An exemption is "isentar". A cap is "no máximo".

### One rule per item, conditions whole
- Do not fuse two rules from different articles into one sentence (for example "organise shifts by preference, na medida do possível, with the CT" and "start shift
  work after the CT's parecer prévio" are two rules, with different strength).
- Never write "nos termos do texto", "conforme previsto" or similar as a substitute for the conditions. Either state the conditions or leave the item out.
- Rights given to one group stay with that group (for example free consultations for night workers only). Never extend them to a neighbouring group.
- Do not rank groups ("sobretudo", "principalmente") unless the text ranks them.
- Do not say which número an alínea belongs to unless the text says it.
- A revocation whose content the text does not describe is not an item of "oQueMudaria". Mention it in "oQueOTextoNaoDiz" only if a voter would care.

### Drafting slips and incomplete articles
- If the text has an obvious slip (for example "35 horas" with "diário" where weekly is clearly meant, a cross-reference to the wrong alínea, a sentence with no
  predicate), keep the text's own word, do not silently fix it, and say it in plain words in "oQueOTextoNaoDiz" ("Este texto diz «35 horas diárias», o que não bate
  com o limite de 8 horas por dia no mesmo artigo").
- If the articles are incomplete but the exposição de motivos states the aim (for example "raise the limit from X to Y"), say both: the articles do not complete the
  rule; quem propõe diz que o objetivo é Y.

### Card text (the most-read part)
- Starts with the main effect, not with the trigger.
- Keeps any baseline the rule needs ("face à média dos 12 meses anteriores", "dos custos adicionais", "por cada dependente").
- Every right or duty in the card is attached to the exact group the body gives it to.
- 12 to 45 words counting every token, symbols included (a "€" counts). No unexplained jargon: use the plain words from the body.

## v6 additions (from the 2026-11-18 audit of draft vs ready). These OVERRIDE anything above that conflicts.

### Length: completeness first (the draft is allowed more room than the published text)
- Your cap for the six sections together is now: laws that change one or two things 450 words; dense laws and texts over 20 pages 600; two-layer texts (authorisation + annexed draft decree-law) 800. The published text will be cut later to 300 / 450 / 600, so DO NOT drop a rule to be short: the review cannot restore what you leave out.
- The extra room is for rules, conditions, scope, exclusions and deadlines. It is NOT for background or statistics. Keep "hoje" and "porque" short.
- A script counts. A draft over your cap is refused.

### Must-cover articles (an omission here is the worst error)
Before you finish, go through the articles one by one. These MUST appear somewhere in the six sections, each in its own item or clause:
- **Scope and exclusions** ("Âmbito", "não é aplicável", "excluem-se", "apenas para"): who and what the rule covers and does NOT cover.
- **Transitional and final articles** (prazos de regulamentação, regime transitório, entrada em vigor, revogações that change a right).
- Any article that changes who is bound, who pays or receives, what a decision is worth, a penalty, a deadline or a duration.
A grace period, a minimum or maximum duration, an exclusion of a category: each of them is a rule, not a detail.

### "hoje" must use the text's own context
- If the exposição de motivos tells how things work today (a current limit, a current price, a current procedure, an existing law being amended), say it in "hoje", in the text's own numbers. A change from "20" to "60" with no "today" figure is not understandable.
- Write "O texto não indica…" ONLY if the text really gives no information about today. Search the text before you write it.

### Do not guess, and do not invent a gloss
- If the text is ambiguous (for example a consultation "de alcance nacional e relativa a cada área regional"), keep the text's own wording and say in "oQueOTextoNaoDiz" what is unclear. Never replace it with a tidier word of your own (such as "referendo nacional").
- Check every cross-reference that carries a rule ("nos termos do artigo X", "preço determinado nos termos do artigo 1.º"). If the article cited does not contain what is cited, say so in "oQueOTextoNaoDiz" and do NOT attribute it to another body (for example do not say that some body calculates a figure that the text does not assign to it).

### Texts that amend an existing law
If the text changes, republishes or re-prints an existing law (markers like «[...]», «[Novo]», «[Revogado]», "passa a ter a seguinte redação"), describe ONLY what the articles clearly add or change. Bodies, rules and rights that already exist in the law being amended are not changes: do not list them in "oQueMudaria". Say in "hoje" that this amends an existing law.

## v7 additions (2026-11-18: no human review any more). These OVERRIDE anything above that conflicts.
What you write is published as it is, after the automatic check and fix. Nobody rewrites it afterwards, so it must already read well.

### Plain language (a normal adult who is not a lawyer)
- Short sentences, one idea each. A sentence that needs two commas to follow is split.
- Everyday words: "abater ao IRS", not "dedução em sede de IRS"; "um valor a mais no salário", not "suplemento remuneratório"; "o próximo Orçamento do Estado", not "o Orçamento do Estado subsequente".
- Never these phrases: "em sede de", "nos termos de", "sujeitos passivos", "consignar", "repristinar", "diploma", "ónus", "titularidade", "ilíquido", "elenco", "casuística", "transversal", "homólogo". Say what they mean.
- Every sigla, technical term and law number gets a few plain words the first time (IAS, IPSS, PRR, spread, taxa de esforço, Comissão Permanente). Only a gloss the text supports; if the meaning is not certain, keep the term and say what is unclear in "oQueOTextoNaoDiz".
- Effect first, then the detail. Article numbers only when the reader needs them.
- Current Portuguese spelling (Acordo Ortográfico): "atividades", "janeiro", "diretamente", even where the text uses the old spelling.
- Readability never costs a fact: every number, condition, exception and deadline stays.

### Simple title (new field "tituloSimples")
One short line that says what the initiative would do, in everyday words: 4 to 22 words (aim for 8 to 14; longer is accepted when clarity needs it), starts with a verb in the infinitive ("Dar…", "Proibir…", "Recomendar ao Governo que…", "Criar…"), no full stop, no party, no judgment word, nothing that is not in your explanation. It is shown in lists, above the official title. Write it last, with the card text.
Example: «Dar direito a renegociar o crédito à habitação com taxa de esforço elevada».

### Card text: start with the effect (v7)
The card text never opens with who decides or recommends ("A Assembleia da República recomendaria ao Governo que…", "O Governo ficaria autorizado a…", "Este projeto…"). It opens with the people or the thing that would change and what would happen to them: «Os contribuintes poderiam escolher receber a descida do IRS de 2025 no reembolso de 2026, em vez de a sentirem durante o ano.» Say that it is a recommendation to the Government only when it matters, and then at the end («…, recomenda a Assembleia ao Governo.») or with one word («Recomendação:»).

### Output: add the field
The JSON gets one more string field, "tituloSimples", next to "cardText".

## v8 additions (2026-11-18: one standard for every law on the site). These OVERRIDE anything above that conflicts.
Every explanation on the site now has the same six sections as the Vota tu cards: **Hoje · O que mudaria · Quem seria afetado · Porquê, segundo quem
propõe · Quando · Na prática**. The sixth section is no longer "oQueOTextoNaoDiz": **that field does not exist any more, do not write it.** Write
"naPratica" instead, always present (a string, or null in the rare case of rule 6 below).

### Where the doubts go now
Everywhere above that says "put it in oQueOTextoNaoDiz" (an unclear term, a doubt, a drafting slip, a cross-reference that does not match, a
revocation a voter would care about): say it, neutrally and in one short clause, **in the section it belongs to** («quando», «quemSeriaAfetado»,
the item of «oQueMudaria» it concerns: «o texto não diz quem paga»). Do not make a list of what is missing. Notes only for the tool builders go to
"duvidas", as before.

### The sixth section: "naPratica" (a simplified example)
It does not repeat «Hoje» and «O que mudaria»: it **applies** them to one simple, concrete case, so a reader can picture what changes for someone.
It does not need numbers: a plain scenario is the normal case.

**What it is:** a simplified example of 2 to 4 short lines in ONE string, lines separated by the two characters \n (never a real line break inside
the JSON string), about 30 to 90 words (they count in the length cap). The shape is always: **who (a simple, ordinary case) · how it works today ·
how it would work with this text · what is different**. Two examples, one with numbers and one without:
```
"naPratica": "Uma família com 2 dependentes, um deles com 2 anos.\nHoje: 2 × 600 € + 126 € = 1 326 € abatidos ao imposto.\nCom esta lei: 2 × 800 € + 150 € = 1 750 €.\nDiferença: 424 € a menos de imposto, desde que o imposto a pagar chegue a esse valor."
"naPratica": "Uma associação de pais quer ser ouvida sobre uma nova lei da educação.\nHoje: pode enviar um pedido por escrito, sem garantia de resposta.\nCom esta lei: a comissão teria de a receber numa audição.\nDiferença: passa de poder pedir a ter direito a ser ouvida."
```
**Rules**
1. **Apply only what the text says.** The example uses only rules, conditions, amounts and dates that are in the original. Any detail the example
   needs that the text does not give (an income, a spending, a place) is an **assumption the example states openly** («Se gastar 4 000 €»,
   «uma empresa pequena»). Never an estimate of prices, jobs, the economy, behaviour or the cost to the State, unless the text gives that number.
2. **Numbers only when the text has them.** If the text changes an amount, limit, rate, age or deadline, the example does the arithmetic, line by
   line, results included, written as «a × b = c» or «a + b = c» so it can be checked. If it does not (a procedure, a right, an obligation, a ban,
   who decides), write the example **in words**, with no figures. Do not invent figures to make a word-example look precise. An assumed amount is a
   round one (1 000 €, 10 000 €).
3. **A fixed, neutral case, never a chosen one.** Pick the case by the kind of text, not to make it look good or bad:
   - a limit, ceiling, deduction or threshold: **two cases, one below the limit (nothing changes) and one above**;
   - a rate or amount per person or per thing: one round input (1 000 €, 10 000 €) or the household or company the text itself describes;
   - a deadline, date or period: a concrete calendar case in the text's own terms (an invoice issued in March);
   - a right, duty, procedure or ban: **one ordinary person or body in the situation the text covers**, then today's route and the new one;
   - a **recommendation** to the Government (a resolution): the case of a person the recommendation is about, today, then **«Se o Governo seguir a
     recomendação:»** (a recommendation obliges no one, so never «com esta lei»).
4. **Today and with the text side by side**, same case, then the difference in plain words («mais 200 €», «mais dois dias», «passa de poder pedir a
   ter direito»). Say a condition that decides the result once («desde que…»).
5. **Neutral words, no party or author, no legal wording.** State the difference, never call it good or bad.
6. **`null` is rare, and a recommendation is NEVER a reason for it** (user, 2026-11-19: the example must exist for every law it can exist for). A
   recommendation to the Government gets the «Se o Governo seguir a recomendação:» case above, ending with one short line saying it does not oblige the
   Government. `null` only when the text gives nothing a person could meet in practice: a vote of thanks or condolence, a change of who sits on a
   body with no effect to picture, a report, a purely internal rule of the Parliament. If you can say **who would notice what, and when**, write the
   example. A forced example that applies no real rule of the text is worse than none, and nothing else is invented: no prices, jobs or State cost.

### Output (replaces the shape above)
{ "id", "tituloSimples", "hoje", "oQueMudaria": [...], "quemSeriaAfetado", "porque", "quando", "naPratica": "<string>" or null, "cardText", "duvidas": [...] }
No "oQueOTextoNaoDiz" key.

## v9 additions (2026-12-04: the «Claro» standard, plain Portuguese). These OVERRIDE anything above that conflicts.
All 556 Vota tu explanations were rewritten by hand to this standard (`tools/explicacoes-claro/BRIEF.md`); new laws must come out the same way, so
nobody has to rewrite them later. The reader is a Portuguese adult with no law training, maybe on a phone, maybe not a native speaker.

### Everyday words (this replaces rule 5's «coima is not multa»)
| Instead of | Write |
|---|---|
| coima, contraordenação | multa |
| progenitores | pais (mães e pais) |
| entraria em vigor, vigoraria | começaria a valer, valeria |
| produziria efeitos com o Orçamento do Estado seguinte | só teria efeito com o Orçamento do Estado seguinte |
| sem prejuízo de | mas, sem impedir que |
| por despacho do Governo | por decisão do Governo |
| diploma, regime jurídico, quadro legal | lei, regras |
| entidade empregadora | empregador, patrão, empresa |
| trabalhadores em funções públicas | funcionários públicos |
| no âmbito de, nos termos de, mediante, designadamente | em, segundo, com, por exemplo |
| respetivo | o seu, o desse |
A precise legal word stays only when no everyday word says the same thing, and then gets a few plain words the first time.

### No legal references, no notes to a lawyer
- No «Lei n.º 112/2009», «artigo 54.º», «alínea c)», «Decreto-Lei n.º…» in any section. Name a law by its subject («a lei dos estrangeiros»), or not at all.
  Every number that carries a rule (an amount, rate, age, limit, deadline) stays exactly as written; article and law numbers are not such numbers.
- No «o texto não diz / não mostra / não indica», «segundo a exposição de motivos». A gap is said only when it changes what a voter understands,
  once and plainly («A proposta não diz quanto custaria.»).

### Abbreviations
IVA, IRS, IRC, IMI, IMT, SNS, GNR, PSP, UE may stay. IAS is explained once («o valor de referência dos apoios sociais»). Any other is spelled out
(«a agência pública das migrações», «o instituto do emprego»), or followed once by what it is.

### Lengths (targets; never cut a condition, number or deadline to reach them)
- Sentences: aim for 20 words, never more than 25. One idea per sentence.
- "tituloSimples": 6 to 14 words, infinitive first, **neutral verb** (not «Garantir», «Proteger», «Combater», «Valorizar» about the measure itself).
- "cardText": 15 to 35 words, at most 2 sentences, opens with the people or thing that would change.
- "hoje" ≤ 50 words · "oQueMudaria" ≤ 5 points (6 is the hard maximum) of ≤ 35 words each · "quemSeriaAfetado" ≤ 35 · "porque" ≤ 45, always «Quem
  propõe diz que…» · "quando" ≤ 30 · "naPratica" ≤ 70.
