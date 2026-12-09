# Brief: «Claro» — the plain-Portuguese pass over the Vota tu explanations (2026-12-04)

Owner's order (2026-12-04): the explanations of the Vota tu laws must read like a person wrote them for a person: no lawyer's or Parliament's
jargon, simple, short, easy to play with. **We improve the existing package; we do not redo the law.** The law's own text is opened only when the
package leaves something important unclear. Done by Claude Opus in the main session, law by law (`tools/explicacoes-claro.mjs`), stored as the final package in `tools/explicacoes/votatu-opus/<id>.json`, shown as «revista por Claude Opus».

Every rule of `BRIEF-votatu.md` still holds: **votable, fair (neutral words), secret author**, keep the strength
(«passaria a», «poderia», «teria de», «recomendaria»), never invent: every rule, condition and number comes from the package.

## Reader
A Portuguese adult with no law training, perhaps reading on a phone, perhaps not a native speaker. pt-PT, Acordo Ortográfico, never English.

## What to change
1. **Everyday words.** Say what the legal word means. Examples:
   | Instead of | Write |
   |---|---|
   | progenitores | pais (mães e pais) |
   | período normal de trabalho semanal | horário de trabalho da semana |
   | entraria em vigor / vigoraria / vigente | começaria a valer / valeria / em vigor hoje → que se aplica hoje |
   | produziria efeitos com o Orçamento do Estado seguinte | só teria efeito com o Orçamento do Estado do ano seguinte |
   | sem prejuízo de | mas / sem impedir que |
   | por despacho do Governo | por decisão do Governo |
   | diploma, regime jurídico, quadro legal | lei, regras |
   | entidade empregadora | empregador, patrão, empresa |
   | trabalhadores em funções públicas | funcionários públicos |
   | impenhorável | não poderia ser penhorado (tirado para pagar dívidas) |
   | no âmbito de, nos termos de, mediante, designadamente | em, segundo, com, por exemplo |
   | respetivo | o seu / o desse |
   | consagra, salvaguarda | dá o direito a, protege (only when describing a fact, never as praise) |
2. **No legal references.** No «Lei n.º 112/2009», «artigo 54.º», «alínea c)», «Decreto-Lei n.º…». Name the law by its subject («a lei de
   proteção das vítimas»), or not at all.
3. **No notes to a lawyer.** Cut «o texto não diz…», «o texto não mostra…», «segundo a exposição de motivos…». A gap stays only when it changes
   what a reader would understand, said once and plainly («A lei não diz quanto custaria.»).
4. **Abbreviations.** IVA, IRS, IRC, IMI, SNS, GNR, PSP, UE, IAS (explain once: «o valor de referência dos apoios sociais») may stay. Any other
   is spelled out, or followed once by what it is.
5. **Short sentences.** Aim for 20 words, never more than 25. One idea per sentence.
6. **Shorter sections** (targets, not gates; never cut a condition that changes who gets what):
   - `tituloSimples` 6–14 words, infinitive first, neutral verb (not «Garantir», «Proteger», «Combater» about the measure).
   - `cardText` 15–35 words, at most 2 sentences: what would change against today, then who it touches or the one condition that matters.
   - `hoje` ≤ 50 words · `oQueMudaria` ≤ 5 points of ≤ 35 words each (merge small ones, drop repetition) · `quemSeriaAfetado` ≤ 35 ·
     `porque` ≤ 45, always «Quem propõe diz que…» · `quando` ≤ 30 · `naPratica` ≤ 70.
7. **What stays, always:** every amount, rate, age, deadline and limit that changes something for a person; who is in and who is out; the
   strength of the measure; neutral wording. Background statistics and secondary procedure may go.
8. **«Na prática»** keeps its shape, lines separated by a line break: the case («Uma trabalhadora com um filho de 10 anos…»), «Hoje: …»,
   «Com esta lei: …», «Diferença: …». Sums are recomputed. A stated assumption stays stated («(suposição)»).

## Open the law's text only when
The package is unclear or self-contradictory on something that decides the vote (who gets it, how much, from when), and the answer is not in
the package. Note it in `notas` (never published).

## File (the batch given to `save`, UTF-8 without BOM; `save` writes `votatu-opus/<id>.json`)
`{ "id", "sha256" (the package's, from `explicacoes-claro.mjs next`), "doneOn", "tituloSimples", "cardText", "hoje", "oQueMudaria": [...], "quemSeriaAfetado",
"porque", "quando", "naPratica", "notas"? }`. `node tools/explicacoes-claro.mjs save <file>` and `check <id...>` must pass; then the next law.
