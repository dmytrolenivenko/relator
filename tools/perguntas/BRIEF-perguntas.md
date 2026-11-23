brief v1

# BRIEF: how to write one mini-percurso question

You write **one question per law (or per resolution)** for the «Questionário · 10 perguntas» game. The reader answers Sim / Não / Não sei, then
sees the real card of the law. Everything the reader sees is **Portuguese only, level A2**. This file may be English; the product never is.

You get, per item: its kind, its life card(s), its **short source text** (the six-section package, else the card text + summary sentences),
the card's group slugs (`grupos.json`) and this checklist. **No PDFs, no official documents, no agents.** You are the main session (Sonnet).

Run: `node tools/perguntas/queue.cjs next` → write `tools/perguntas/done/<iniId>.json` with the Write tool (JSON, **no byte-order mark**)
→ `node tools/perguntas/queue.cjs check <iniId>` until `ok` → self-check → at the end of the card's batch the blind check.

---

## 1. Form

1. **One law, one question, one idea.** If the law does several things, ask about the **main** one: the first item of «O que mudaria», else the first clause of `cardText`. Never «X? E Y?».
2. **«Sim» = I want what the law does.** Always. Never a negative question («Não deve…?»), never «continuar a proibir» when the law ends a ban: ask «Deve acabar a proibição…?».
3. **Shape:** «Deve…?» / «Devia…?» / a direct «Queres que…?». One sentence, **at most 20 words**, ends with «?».
4. **Optional situation line** (`situacao`, about 1 in 3 questions, only where it makes it clearer): one short sentence (**at most 12 words**) before the question, a person and a fact. «A Joana paga 900 € de renda e ganha 1 200 €.» Then the question. Names from a fixed, varied list (Portuguese, Brazilian, Cape Verdean, Ukrainian, Indian, Nepali…). **Names only in money, family, school and health situations; never in crime, police, squatting or immigration-status situations** (a foreign name next to a crime is a stereotype, whatever the intent). Numbers in a situation line are examples and must be marked as such by the wording («por exemplo»), or come from the source.
5. **Second person and everyday nouns:** «a tua renda», «o teu salário», «a escola do teu filho», «o centro de saúde».

## 2. Words

6. **A2 Portuguese.** Short common words. Present tense. No subjunctive chains.
7. **Banned words** (`palavras-proibidas.json`, read by the script): legal words (regime, alínea, diploma, decreto, artigo, prescrição, coima, sub-rogação, mutuário, arrendatário → «inquilino»; «senhorio» is fine), procedure words (generalidade, especialidade, apreciação), and emotional or loaded words (invasão, ilegais, privilégio, ataque, «os ricos», «os pobres»). The `trocar` map says what to write instead.
8. **Abbreviations** (IMI, IMT, IRS, IVA, SNS, AIMA… — `abreviaturas.json`): allowed only with an entry in the question's `palavras` list, a gloss of **at most 12 words**, shown as a tap on the word. «IMI: imposto que se paga todos os anos por ter uma casa.»
9. **No party, minister or deputy names**, no «o Governo propõe». Who proposed is the reveal.

## 3. Truth

10. **Every number in the question must be in the source text** (55 %, 350 mil euros, 10 anos). The script checks it.
11. **No added claims.** The question may leave details out; it may not add a purpose, a cost or a consequence the source does not state.
12. **Same scope.** «Ocupar a casa de outra pessoa sem autorização deve poder dar prisão?» is fine for a law that creates that crime. «Ocupar casas deve ser crime grave?» is not («grave» is not in the law).
13. **Laws that only authorise the Government** («Autoriza o Governo a…»): ask about the substance the card describes. If the card describes no substance, the law is **excluded** (reason recorded in `excluded.json`).
14. **Laws whose own text contradicts its title** (the AI card says so): excluded.
15. **Resolutions** («Recomenda ao Governo que…»): ask about the substance, as for a law («O Estado deve contratar mais enfermeiros?»), and «Sim» = for the recommendation. Never say or imply it became law; the card says «Recomendação».

Excluded also: purely technical items (`alcance` 0). Add to `excluded.json` with the reason, write no question file.

## 4. Metadata you write with each question

- `alcance` 1–3: who it touches. 1 = a small group (one profession, one region), 2 = a large group (tenants, people with a disability, parents), 3 = almost everyone (taxes, rents in general, the doctor).
- `grupo`: a short slug naming **what is asked** («teto-rendas», «iva-construcao»). Laws asking the same thing share it; the game asks a group once. `next` prints the card's existing slugs: **reuse one when the item asks the same thing**, else add a new one.
- `tema`: a sub-topic word («imposto», «renda», «crédito») so the game never asks two of the same in a row.
- `palavras`: the glosses (rule 8): `[{ "palavra": "IMI", "texto": "imposto que se paga todos os anos por ter uma casa" }]`.
- `leituras`: two short lines, «Quem diz Sim quer…» / «Quem diz Não quer…» (write only what follows «quer»). Not shown to the reader; the neutrality and polarity checks read them.
- `tipo`: «lei» or «recomendacao».
- `cartao` (resolutions without a package only, rule 17).
- `cardFallback` (committee-fallback laws only): the life-card id it goes in, or `"excluir"` + the reason (then the item goes to `excluded.json` and gets no question).

## 5. Examples (from the approved pilot — models, not to copy)

- Good: «Se a prestação da casa custa mais de metade do teu salário, o banco deve ser obrigado a negociar contigo?»
- Good: «Um senhorio deve ser proibido de recusar um inquilino por ter um cão ou um gato?»
- **Bad (two ideas):** «O Estado e as câmaras devem ter casas para arrendar? E o alojamento local deve ter mais regras?»
- **Bad (jargon):** «Deve ser alargado o regime de crédito bonificado aos membros do agregado?»

## 6. The card text for resolutions (wave 2) — rule 17

Resolutions have a summary but no short card text. In the same pass as the question, write `cartao`: the **same standard as the laws'
`cardText`** (what would change, plain words, no party names, «e ainda outras regras» when it does more), starting «O Parlamento pediria
ao Governo que…». Script checks: length, banned words, party names, numbers in the summary. Where a resolution already has a six-section
package, the package's card text is used and `cartao` is **not** written.

## 7. The JSON file, one per item: `tools/perguntas/done/<iniId>.json`

```json
{
  "iniId": "377218",
  "tipo": "lei",
  "q": "Se a prestação da casa custa mais de metade do teu salário, o banco deve ser obrigado a negociar contigo?",
  "situacao": null,
  "palavras": [],
  "alcance": 3,
  "grupo": "renegociar-credito",
  "tema": "crédito",
  "leituras": { "sim": "quer que o banco tenha de renegociar quando a prestação pesa muito", "nao": "quer que o banco continue livre de recusar" },
  "fonte": "cardText",
  "textoSha": "<sha256 of the OFFICIAL law text, from resumos.json — `next` prints it>",
  "made": { "by": "claude-sonnet-5-5", "brief": "v1", "at": "2026-11-23" },
  "check": { "script": null, "self": null, "blind": null, "owner": null }
}
```

`fonte` = where the text you read came from: `pacote` (six-section package) or `cardText`. `check.script` is written by the script;
`check.self` by you (`"ok"` or the problem); `check.blind` by you at the end of the batch; `check.owner` by `ingest` from the owner's marks.

## 8. Self-check (after the script says `ok`)

Reread **only** `leituras` and the source. (a) Does Sim mean *for* the item? (b) Would someone against it accept the wording?
(c) Did I add anything the source does not say? Write `check.self` = `"ok"` or the problem; fix **once**.

## 9. Blind polarity check (end of each card's batch)

For each question look **only** at `q` (+ `situacao`) and the card text the reader will see — do **not** reread `leituras`: «A person who
answers Sim — are they for this item? yes / no / unclear.» Write `check.blind`. Anything but `yes` → `review/` via `ingest`.

## 10. Checklist printed by `next`

1 idea · ≤ 20 words · ends «?» · Sim = for · no «Não deve…» · A2 words · abbreviations glossed (≤ 12 words) · no party/person names ·
every number is in the source · nothing added · same scope · names only in money/family/school/health · group slug reused if same ask.
