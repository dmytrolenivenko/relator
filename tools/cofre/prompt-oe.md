# Cofre: budget amendments in euros (AI check)

Same rules as tools/cofre/prompt-verifica.md (read it first: only your input file, your own scratch folder, valid JSON, one output
per input item in the same order, `key` copied exactly, pt-PT notes, neutral, weaker label when unsure, go through ALL items). Judge
every item yourself after reading it: never set labels or amounts with a keyword or regex script.

Each item: one amendment to the State Budget (2026 or 2027): number, title, subject, proposers, the euro amounts found in its text
(each with the text around it) and an excerpt of the amendment (start and end, where the «Objetivos» or «Nota justificativa» is).

Output {"key": "<key>", "kind": "...", "eur": <number or null>, "basis": "...", "what": "..."}:
- kind, what the amendment does to the State's money:
  - despesa: the State spends more (new or bigger programme, investment, transfer, subsidy, pay rise, hiring)
  - menos_receita: the State collects less (tax cut, exemption, deduction, lower rate, lower fee)
  - mais_receita: the State collects more (new or higher tax, fee or contribution, ending an exemption)
  - poupanca: the State spends less (cut, cancelled programme, money moved out of a line)
  - sem_custo: no money effect of its own (the amount is a threshold, a cap, a per-person value, a reference, an authorisation to
    borrow or to move money between lines with no new total)
  - incerto: cannot tell from the text
- eur: the money effect of THIS amendment for one year, in euros, as a plain number (e.g. 25000000), ONLY when the text states it
  (a stated cost, «reforço de X», «dotação de X», «até X euros», «impacto estimado de X»). If the text gives the new total of a line
  and the old one, use the difference. A per-person amount (a 90 € benefit, a 1 020 € wage) is NOT a total: eur = null.
  Never estimate from outside knowledge; never multiply by guessed numbers of people. If several years are given, use one year.
  For sem_custo and incerto, eur = null.
- basis: "declarado" (the text states the amount as the cost or the effect), "deduzido" (you took it from a table or a difference of
  two amounts in the text), "nenhum" (eur is null).
- what: what it does, in plain pt-PT, at most 15 words, no names of persons.
