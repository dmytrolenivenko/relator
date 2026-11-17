# AI summaries: B0 bake-off (Haiku 5.5 vs Sonnet 5.5)

Run on 2026-10-28. This test decides the model and the prompt for E3 (plain-language summaries of Projetos and
Propostas de Lei) **before anything is built**. Nothing in the pipeline or on the site has changed.

> **Changed 2026-10-30 (user):** the model is now **Claude Haiku 5.5**, for cost, and it covers **every initiative with a text**,
> with no 90-day window (prompt r7, length by page count, see `tools/lib/resumos.mjs`). Haiku's known weakness found here (a
> summary that passes the checks but is vague) is accepted; the user may move to a better model if the site gets readers. The
> Sonnet summaries already published stay and show their own model. The table below is the original decision.

## 0. Decided (2026-10-28, after reading this report)

| Question | Decision |
|---|---|
| Model | **Claude Sonnet 5.5** (`claude-sonnet-5-5`). Haiku is cheaper, but about 1 in 3 of its summaries is vague or misses the main point while still passing the checks. |
| Which texts | Laws with **any movement in the last 90 days** (an event in `percurso.json`). A summary, once made, is never removed when the law leaves the window. |
| First fill | One local run through the **Message Batches API** (half price). Daily runs call the API normally. |
| Prompt | r2 plus the **conditional** tense ("passaria a ser"), since most texts never become law, and a **length that grows with the text**: up to 20 pages, 2–4 sentences (asks ≤55 words, check ≤90); 21–100 pages, 3–7 sentences in article order (asks ≤120, check ≤180). Each request states its own target (prompt r5: when both lengths were in the prompt, r4, short texts came out at 77–81 words). r5 passed 6 of 6 test texts (3 to 60 pages). A failed summary is retried on up to 3 runs. |
| Page cap | **100 pages** (was 40). Texts over 100 pages (~3%) show "texto demasiado longo para resumir". |
| Number check | **Strict**: every number must appear in the excerpt its sentence cites. |

Cost with these choices: about $5.60 for the first fill (~200 texts), then at most about $5 a month.
§6 below records the questions as they were asked.

## 1. Short answer

- **Citations work on these PDFs with both models.** Every sentence came back with a `page_location` (PDF page,
  1-based) and the exact excerpt it rests on. No PDF-to-text step is needed.
- **The first prompt (r1) did not work.** Haiku copied the legal wording ("A presente Lei procede à…") and
  passed 1 of 12 checks. The second prompt (r2) fixed most of that: **Haiku passed 7 of 11 and Sonnet 9 of 11**
  (the 11 texts under 40 pages).
- **The two models differ in quality.** Sonnet's summaries lead with what the law changes, in plain words,
  and cite the articles. Haiku's are mostly correct, but in about a third of cases they pick a secondary detail
  over the main change, or keep legal jargon. Examples are in §4.
- **Cost doesn't settle it.** Backfilling every law text under 40 pages costs about **$2.35 on Haiku and $36
  on Sonnet**. Afterwards it's about **$0.04 a week on Haiku, $0.53 on Sonnet**.
- **The 40-page cap removes the big government bills.** That is 8% of all texts, but about 35% of
  Propostas de Lei (the Lei da Nacionalidade, for example, is 60 pages).

## 2. How it was run

- **12 real texts** from `votes.json`, chosen by page count (3 to 60 pages) and content: two IRS bills with
  rate tables, a number-heavy IMI bill ("350.000 €"), EU-regulation bills, and two politically sensitive ones
  (nationality, gender identity). All 136 PDFs sampled have a text layer; none is a scan.
- **The request is the one the pipeline would send:** `messages.create`, PDF first as a base64
  `document` block with `citations: { enabled: true }`, then the instruction. Settings:
  `output_config: { effort: "low" }`, `max_tokens: 4000`, thinking left at the default. Official
  `@anthropic-ai/sdk` 1.3.0, concurrency 4. Input tokens also counted with `countTokens`, which matched
  `usage.input_tokens` exactly.
- **The checks in code are the ones the pipeline would apply:**
  - Each sentence must overlap at least one cited block.
  - Every number in a sentence must appear in the excerpt it cites. Numbers are normalised first:
    `350.000` = `350 000` = `350 \r\n000`; `3.º` counts as 3.
  - 2–3 sentences, at most 70 words, and `stop_reason = end_turn`.
- **Round 1 (prompt r1):** 12 texts × 2 models. **Round 2 (prompt r2):** Haiku on the 11 texts under 40 pages;
  Sonnet only on the 5 under-40 texts it failed in round 1, to save money. Both prompts are in full in §7.
- **Total spent: $1.59** (round 1 $1.22, round 2 $0.37).

## 3. Results

| Text | Pages | Input tokens | Haiku r1 | Haiku r2 | Sonnet r1 | Sonnet r2 |
|---|---:|---:|---|---|---|---|
| Projeto 341/XVII (IMI) | 3 | 7.7k | 82 words | ✅ | 75 words | ✅ |
| Projeto 75/XVII (IRS brackets, table) | 5 | 12.7k | no citations at all | ✅ | ✅ | – |
| Proposta 108/XVII (IRS rates, table) | 6 | 13.7k | 76 words | 4 sentences | ✅ | – |
| Projeto 772/XVII (school staff) | 8 | 20.8k | 72 words | ✅ | 73 words | ✅ |
| Projeto 228/XVII (gambling) | 10 | 24.4k | 2 uncited sentences | 81 words | 77 words | 84 words, 4 sentences |
| Proposta 3/XVII (foreigners law) | 13 | 29.2k | 82 words | 1 uncited sentence | number outside excerpt | ✅ |
| Projeto 483/XVII (natural disasters) | 15 | 36.0k | 86 words | ✅ | ✅ | – |
| Projeto 659/XVII (live animal export) | 18 | 41.8k | ✅ | ✅ | ✅ | – |
| Proposta 29/XVII (instant payments) | 22 | 48.4k | 100 words | ✅ (misses the main point) | ✅ | – |
| Projeto 391/XVII (gender identity) | 27 | 71.3k | 85 words | ✅ | 4 sentences | 72 words, 4 sentences |
| Proposta 32/XVII (crypto-assets, MiCA) | 39 | 88.4k | 73 words | 71 words, 4 sentences, 1 uncited | ✅ | – |
| Proposta 1/XVII (nationality) | **60** | 141k | over the cap | – | over the cap | – |

Pass rate on the 11 texts under 40 pages: **Haiku 1 → 7**, **Sonnet 6 → 9**. "–" means not re-run.

## 4. What reading the summaries shows

**Where Haiku is weaker, even after r2:**

- **It misses the main point.** On the 22-page instant-payments bill, Haiku summarised the access rules and
  the group exemption, and never said that the bill applies the EU regulation on instant euro transfers.
  It passed the checks; the checks can't tell that the main point is missing.
- **It stays vague.** On the IRS-bracket bill: "um valor passa a ser 10,04 vezes o valor do IAS… e a tabela de
  taxas… passa a ser a nova". Correct, but it doesn't say what the value is.
- **It keeps legal phrasing.** Phrases like "executa na ordem jurídica interna", and on the foreigners law one
  56-word sentence.
- **It sometimes returns no citations.** In round 1, on the IRS table bill, the whole answer came back
  without citations (in round 2 it cited). The check rejects that, so it's a lost summary, not a wrong one.
- **It thinks a lot.** Even at effort `low`, Haiku used 1,100–2,300 thinking tokens per text, against about
  250 output tokens in total for Sonnet. That's why `max_tokens` must stay high (4000 was enough every time).

**Where Sonnet is stronger:** it leads with the change ("Quem vive legalmente em Portugal há pelo menos 2 anos
passa a poder pedir a vinda de familiares…"), cites the articles rather than the *exposição de motivos*,
and stays readable on the long EU bills.

**Problems both models share (fixes go in the prompt or the checks, whichever model you pick):**

1. **Tense.** Sonnet sometimes writes the conditional ("ficariam isentas", "entraria em vigor") and sometimes
   the present ("passa a"); Haiku always writes the present. The prompt should set one. See decision 3.
2. **Sentence count.** Both often write 4 short sentences instead of 3, and short sentences are easier to read.
   Allowing 2–4 sentences, still capped at 70 words, would have passed 4 more summaries without making them
   worse.
3. **Words.** Neither model counts words reliably. Asked for 30–55, they wrote 45–84. The 70-word check in code
   is what enforces the cap.
4. **The strict number check sometimes rejects a true summary.** Sonnet wrote "Lei n.º 40/2024". The number is
   in the PDF, but not inside the excerpt that sentence cited, so the check failed it. I'd keep the check strict:
   it only loses a summary, and it can't let a wrong number through.
5. **Sensitive texts stay in the text's own terms.** On the gender-identity bill, Haiku r1 copied "mutilação,
   química ou física" from article 24; r2 dropped it. Sonnet wrote "ideologia de género", which is the text's own
   term. That follows the rule ("nos termos do próprio texto"), but these are the summaries most likely to be
   quoted against the site. A human read of the sensitive ones before the first publish is worth it.

**Page references:** `start_page_number` is the PDF page, counting the cover. That's what the
reader sees when the official PDF opens, so "pág. N" should use it as is. `end_page_number` is exclusive
(a citation on page 2 comes back as 2→3).

## 5. Cost

Each PDF page costs about **2,300 input tokens** (text plus the page image), plus about 700 for the prompt.

| | Haiku 5.5 | Sonnet 5.5 |
|---|---:|---:|
| Price per 1M tokens (in / out) | $0.10 / $0.50 (above 100K input: $0.50 / $2.50) | $2 / $10 |
| A 3-page text | $0.0015 | $0.018 |
| A 39-page text | $0.010 | $0.18 |
| **Backfill: the 591 texts with a vote page** (542 under 40 pages, 8.2 pages on average) | **$1.50** | **$23** |
| **Backfill: all 930 law texts** (about 853 under 40 pages) | **$2.35** | **$36** |
| **Per week afterwards** (about 13 new texts) | **$0.04** | **$0.53** |

Haiku's higher price starts at 100K input tokens, which is about **43 pages**. The 40-page cap keeps every
Haiku call below it. If the cap goes up (decision 4), pages 43+ cost Haiku about 5× more per token. That's
still cents per text: the 60-page nationality bill cost $0.07 on Haiku and $0.28 on Sonnet.

## 6. Decisions for you

1. **Model.** You set Haiku as the default.
   - **Haiku:** good enough on the plain facts and almost free, but expect about 1 in 3 summaries to be weak (vague,
     or missing the main point) while still passing the checks. Nothing in code catches that.
   - **Sonnet:** clearly better summaries. About $36 for the full backfill, which is more than your current
     balance, so it would need a top-up, and about $2 a month after that.
2. **Prompt r2, with two changes:** allow **2–4 sentences** (still max 70 words), and fix the tense (decision 3).
   The full text is in §7.
3. **Tense.** Either the **present** ("passa a ser obrigatório"), as the law itself would read, or the
   **conditional** ("passaria a ser"), which says plainly that it's only a proposal. My suggestion is the
   conditional, because most of these texts never become law. It costs a few extra words.
4. **The 40-page cap.** Keep it ("texto demasiado longo para resumir"), or raise it to about 100 pages so the big
   government bills get a summary too. Above ~43 pages Haiku costs more, but still cents per text. The API's own
   limit is 600 pages. The 60-page nationality summaries were fine on both models (§8).
5. **The number check:** keep it strict, as above (§4, point 4)? I'd say yes.

**Not checked yet** (these belong to B1):
- that a replaced text ("Texto de substituição") gets a new `fich=` link;
- reading pages from the 339 laws that have no vote page (they come from the Iniciativas file);
- the page counter at pipeline quality. B0 used the largest `/Count` of a `/Pages` node, including inside
  compressed object streams. It gave a plausible count on all 136 PDFs, but it isn't tested yet.

## 7. The prompts

The instruction after the PDF was the same in both rounds: `Resume este texto segundo as regras.`

**r1:**

```
Resumes textos oficiais de iniciativas legislativas do Parlamento português (Projetos e Propostas de Lei) para um site público e apartidário.

Escreve o resumo em português de Portugal, em linguagem simples, para quem não é jurista.

Regras:
- 2 ou 3 frases, no máximo 70 palavras no total.
- Diz apenas o que o texto propõe ou altera, nos termos do próprio texto.
- Sem opinião, avaliação, previsão de efeitos ou adjetivos de juízo.
- Não nomeies partidos nem pessoas, a não ser que estejam no texto.
- Não escrevas nenhum número que não esteja no texto. Copia os números como o texto os escreve.
- Se o texto não diz algo, omite-o; não completes com conhecimento próprio.
- Ignora a exposição de motivos quando contradiga ou exceda o articulado: resume o que a lei mudaria.
- Responde só com o resumo, sem título, sem introdução e sem listas.
```

**r2:**

```
Resumes textos oficiais de iniciativas legislativas do Parlamento português (Projetos e Propostas de Lei) para um site público e apartidário. Quem lê não é jurista.

O que resumir: o articulado, isto é, os artigos que a iniciativa aprovaria. A exposição de motivos explica porquê; não a uses como fonte do que a lei muda.

Como escrever:
- Português de Portugal, linguagem simples, frases curtas.
- Exatamente 2 ou 3 frases, no total entre 30 e 55 palavras.
- Reescreve por palavras simples; não copies frases do texto. Evita jargão jurídico ("a presente lei", "procede à", "repristina", "alínea").
- Começa pelo efeito principal (o que passa a ser obrigatório, proibido, permitido ou diferente), depois o pormenor mais importante.
- Diz apenas o que o texto propõe, nos termos do próprio texto. Sem opinião, avaliação, previsão de efeitos ou adjetivos de juízo.
- Não nomeies partidos nem pessoas, a não ser que estejam no texto.
- Usa só números que estejam no texto, escritos como o texto os escreve. Prefere não citar números de artigos, alíneas ou diplomas, a não ser que sejam essenciais.
- Se o texto não diz algo, omite-o.
- Responde só com o resumo, sem título, sem introdução e sem listas.
```

## 8. Every summary, side by side

Each sentence is followed by the PDF page it cites. "Tokens" are input / output; output includes Haiku's
thinking. The verdict is the code check from §2. Sonnet r2 exists only for the texts it failed in round 1.

### Projeto de Lei 341/XVII: 3 páginas

Estabelece a isenção de IMI para imóveis destinados a habitação própria e permanente, cujo valor patrimonial tributário não exceda 350.000 €

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Os imóveis de habitação própria e permanente, com valor patrimonial tributário até 350 000 €, ficam isentos de IMI durante seis anos. *(pág. 2)* Este prazo pode ser prolongado por mais dois anos, se a assembleia municipal aprovar. *(pág. 2)* A medida entra em vigor com o Orçamento do Estado seguinte à sua publicação. *(pág. 3)* | passa | 7749 / 1353 | $0.0015 |
| Haiku 5.5 (r1) | A presente Lei estabelece a isenção de IMI para imóveis destinados a habitação própria e permanente, cujo valor patrimonial tributário não exceda 350.000 €, através da alteração do artigo 46.º do Estatuto dos Benefícios Fiscais. *(pág. 2)* O período de isenção a conceder é de seis anos, aplicável a prédios urbanos cujo valor patrimonial tributário não exceda 350 000 €, prorrogáveis por mais dois, mediante deliberação da assembleia municipal. *(pág. 2)* A presente Lei entra em vigor com o Orçamento do Estado subsequente à sua publicação. *(pág. 3)* | **falha**: 82 palavras | 7602 / 268 | $0.0009 |
| Sonnet 5.5 (r2) | As casas de habitação cujo valor patrimonial tributário não passe de 350 000 € ficariam isentas de IMI durante seis anos. *(pág. 2)* A assembleia municipal poderia prolongar essa isenção por mais dois anos, comunicando a decisão à Autoridade Tributária por via eletrónica até 31 de dezembro, para valer no ano seguinte. *(pág. 2)* A lei entraria em vigor com o Orçamento do Estado seguinte à sua publicação. *(pág. 3)* | passa | 7832 / 213 | $0.0178 |
| Sonnet 5.5 (r1) | Altera o artigo 46.º do Estatuto dos Benefícios Fiscais para isentar de IMI os imóveis destinados a habitação própria e permanente cujo valor patrimonial tributário não exceda 350.000 €. *(pág. 2)* O período de isenção seria de seis anos, prorrogáveis por mais dois, mediante deliberação da assembleia municipal comunicada à Autoridade Tributária e Aduaneira até 31 de dezembro, para vigorar no ano seguinte. *(pág. 2)* A lei entraria em vigor com o Orçamento do Estado subsequente à sua publicação. *(pág. 3)* | **falha**: 75 palavras | 7685 / 260 | $0.0180 |

### Projeto de Lei 75/XVII: 5 páginas

Aprova um programa de emergência fiscal, que garante uma atualização intercalar dos escalões de IRS e do valor da dedução específica da categoria A e da categoria H do IRS

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | A lei altera o Código do IRS: um valor passa a ser 10,04 vezes o valor do IAS (indexante de apoios sociais), e a tabela de taxas por escalão de rendimento coletável passa a ser a nova. *(pág. 4)* As alterações produzem efeitos à data de 1 de janeiro de 2025, sendo os termos de tal produção de efeitos concretizados, de um modo faseado, por portaria do Governo. *(pág. 5)* | passa | 12 806 / 2046 | $0.0023 |
| Haiku 5.5 (r1) | Aprova um programa de emergência fiscal e altera o Código do IRS. **(sem citação)** O artigo 25.º passa a prever, na alínea a) do n.º 1, 10,04 vezes o valor do IAS, e o artigo 68.º passa a ter a tabela de escalões com as taxas normal e média indicadas. **(sem citação)** As alterações ao artigo 2.º produzem efeitos a 1 de janeiro de 2025, de forma faseada, em portaria do membro do governo responsável pela área das finanças. **(sem citação)** | **falha**: 75 palavras; frase sem citação: "Aprova um programa de emergência fiscal e altera o…"; frase sem citação: "O artigo 25.º passa a prever, na alínea a) do n.º …"; número fora do excerto citado: 25, 1, 10,04, 68; frase sem citação: "As alterações ao artigo 2.º produzem efeitos a 1 d…"; número fora do excerto citado: 2, 1, 2025 | 12 659 / 1298 | $0.0019 |
| Sonnet 5.5 (r1) | Altera o Código do IRS, fixando a dedução específica em 10,04 vezes o valor do IAS e alterando os limites dos escalões de rendimento coletável e as respetivas taxas. *(pág. 4)* As alterações produzem efeitos a 1 de janeiro de 2025, de forma faseada, nos termos de uma portaria do membro do Governo responsável pelas finanças, a aprovar no prazo de 30 dias após a publicação da lei. *(pág. 5)* | passa | 12 742 / 208 | $0.0276 |

### Proposta de Lei 108/XVII: 6 páginas

Autoriza o Governo a alterar o Código do Imposto sobre o Rendimento das Pessoas Singulares, procedendo à redução das taxas gerais aplicáveis aos primeiros seis escalões de rendimento coletável

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | O Governo fica autorizado a baixar as taxas gerais de IRS dos primeiros seis escalões de rendimento. *(pág. 2)* As taxas normais passam a ser 12,2 %, 15,2 %, 20,7 %, 23,6 %, 30,6 % e 34,6 %, respetivamente. *(pág. 2)* A autorização tem a duração de 180 dias. *(pág. 2)* A lei entra em vigor no dia seguinte ao da sua publicação. *(pág. 3)* | **falha**: 4 frases | 13 759 / 1307 | $0.0020 |
| Haiku 5.5 (r1) | A proposta autoriza o Governo a alterar o Código do Imposto sobre o Rendimento das Pessoas Singulares (Código do IRS), procedendo à redução das taxas gerais aplicáveis aos primeiros seis escalões de rendimento coletável, para 12,2 %, 15,2 %, 20,7 %, 23,6 %, 30,6 % e 34,6 %. *(pág. 2)* A autorização legislativa concedida nos termos da presente lei tem a duração de 180 dias. *(pág. 2)* A presente lei entra em vigor no dia seguinte ao da sua publicação. *(pág. 3)* | **falha**: 76 palavras | 13 612 / 1342 | $0.0020 |
| Sonnet 5.5 (r1) | A proposta autoriza o Governo a alterar o Código do IRS, reduzindo as taxas gerais dos primeiros seis escalões de rendimento coletável. *(pág. 2)* As taxas normais desses escalões passam a ser 12,2 %, 15,2 %, 20,7 %, 23,6 %, 30,6 % e 34,6 %, com o ajustamento das taxas médias. *(pág. 2)* A autorização tem a duração de 180 dias. *(pág. 2)* | passa | 13 695 / 203 | $0.0294 |

### Projeto de Lei 772/XVII: 8 páginas

Garante pessoal não docente suficiente nos estabelecimentos de ensino particular e cooperativo financiados pelo Estado

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Os estabelecimentos com contratos de associação estão obrigados à garantia de pessoal não docente em número suficiente. *(pág. 5)* O apoio financeiro do Estado passa a ter em conta a necessidade desse pessoal, e as escolas devem divulgar o número de profissionais não docentes. *(pág. 5, 7)* A lei entra em vigor com o Orçamento do Estado subsequente à sua publicação. *(pág. 8)* | passa | 20 923 / 1861 | $0.0030 |
| Haiku 5.5 (r1) | Os estabelecimentos com contratos de associação ficam obrigados a garantir pessoal não docente em número suficiente para o apoio e acompanhamento educativo dos alunos, a vigilância e segurança e o apoio à ação educativa. *(pág. 5)* Define pela primeira vez no Estatuto o pessoal não docente, designadamente os assistentes e auxiliares de ação educativa. *(pág. 7)* O cumprimento do Estatuto, no respeitante ao pessoal não docente, passa a ser um dos pressupostos da autorização de funcionamento. *(pág. 6)* | **falha**: 72 palavras | 20 776 / 1585 | $0.0029 |
| Sonnet 5.5 (r2) | As escolas particulares e cooperativas com contrato de associação passam a ter de garantir pessoal não docente em número suficiente. *(pág. 5)* Os apoios financeiros do Estado têm de contar com esse pessoal e pagar os seus salários. *(pág. 5, 6)* A lei define quem é pessoal não docente e as escolas têm de divulgar o número desses profissionais. *(pág. 6, 7)* | passa | 21 006 / 203 | $0.0440 |
| Sonnet 5.5 (r1) | Altera o Estatuto do Ensino Particular e Cooperativo de nível não superior para obrigar os estabelecimentos com contratos de associação a garantir pessoal não docente em número suficiente, e para que as portarias de apoio financeiro considerem e garantam o seu financiamento. *(pág. 5)* Define pessoal não docente e inclui o cumprimento do Estatuto quanto a este pessoal nos pressupostos da autorização de funcionamento. *(pág. 6, 7)* Entra em vigor com o Orçamento do Estado subsequente à publicação. *(pág. 8)* | **falha**: 73 palavras | 20 859 / 255 | $0.0443 |

### Projeto de Lei 228/XVII: 10 páginas

Reforça a literacia e consciencialização dos cidadãos para os riscos do jogo e reforça os mecanismos de combate ao jogo patológico, alterando diversos diplomas

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Passa a ser obrigatório que jogos, bilhetes de lotaria e materiais de jogo tragam um aviso geral sobre os riscos da adição ao jogo e sobre práticas de jogo responsável, com contactos de entidades que prestam serviços de apoio. *(pág. 7)* Nos jogos online, o jogador pode estender a autoexclusão a todos os sítios na Internet de jogos e apostas online licenciados em Portugal. *(pág. 4)* É expressamente proibida a comercialização, disponibilização ou promoção de jogos de lotaria, lotaria instantânea dentro de estabelecimentos de saúde. *(pág. 9)* | **falha**: 81 palavras | 24 463 / 1363 | $0.0031 |
| Haiku 5.5 (r1) | Obriga a incluir uma advertência sobre os riscos da adição ao jogo e sobre práticas de jogo responsável em jogos online, estabelecimentos de jogo, bilhetes de lotaria e jogos sociais do Estado. *(pág. 4, 7, 8)* Permite estender a autoexclusão a todos os sítios licenciados e proíbe a venda de lotarias e lotaria instantânea em estabelecimentos de saúde. **(sem citação)** Prevê um plano nacional de combate aos comportamentos aditivos associados ao jogo, a aprovar durante 2026. **(sem citação)** | **falha**: frase sem citação: "Permite estender a autoexclusão a todos os sítios …"; frase sem citação: "Prevê um plano nacional de combate aos comportamen…"; número fora do excerto citado: 2026 | 24 316 / 2893 | $0.0039 |
| Sonnet 5.5 (r2) | Estabelecimentos de jogo, bilhetes de lotaria, máquinas de jogo e jogos sociais do Estado passam a ter de mostrar a idade mínima e um aviso sobre os riscos de dependência do jogo. *(pág. 7, 8)* Nos jogos online, o jogador pode pedir para ficar excluído de todas as entidades, e não só de uma. *(pág. 4)* Fica proibido vender ou promover lotarias dentro de estabelecimentos de saúde. *(pág. 9)* Em 2026, o Governo prepara um código de conduta para a comunicação social e um plano nacional contra o vício do jogo. *(pág. 9)* | **falha**: 84 palavras; 4 frases | 24 546 / 280 | $0.0519 |
| Sonnet 5.5 (r1) | Obriga estabelecimentos de jogo, bilhetes de lotaria e jogos sociais do Estado a incluir a idade mínima e uma advertência sobre os riscos da adição ao jogo. *(pág. 7, 8)* Permite que o jogador, ao autoexcluir-se de um sítio de jogo online, a estenda a todas as entidades licenciadas. *(pág. 4)* Proíbe jogos de lotaria dentro de estabelecimentos de saúde, e prevê, em 2026, um código de conduta para a comunicação social e um plano nacional contra comportamentos aditivos ligados ao jogo. *(pág. 9)* | **falha**: 77 palavras | 24 399 / 285 | $0.0516 |

### Proposta de Lei 3/XVII: 13 páginas

Altera a Lei n.º 23/2007, de 4 de julho, que aprova o regime jurídico de entrada, permanência, saída e afastamento de estrangeiros do território nacional

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | A proposta altera a lei dos estrangeiros. **(sem citação)** Pode ser concedido ao titular de competências técnicas especializadas o visto para procurar trabalho, e o cidadão com autorização de residência válida e que resida, há pelo menos 2 anos, legalmente em território nacional, tem direito ao reagrupamento familiar com os membros da família que se encontrem fora do território nacional. *(pág. 4, 6)* O pedido deve ser decidido no prazo de nove meses. *(pág. 8)* | **falha**: frase sem citação: "A proposta altera a lei dos estrangeiros.…" | 29 340 / 2341 | $0.0041 |
| Haiku 5.5 (r1) | A proposta altera a Lei n.º 23/2007, de 4 de julho, na sua redação atual, que aprova o regime jurídico de entrada, permanência, saída e afastamento de estrangeiros do território nacional, e procede à revogação dos procedimentos de autorização de residência assentes em manifestações de interesse. *(pág. 3)* Restringe-se o visto para procura de trabalho para atividades altamente qualificadas. *(pág. 2)* Os pedidos de autorização de residência do regime transitório devem ser apresentados, impreterivelmente, até ao dia 31 de dezembro de 2025, sob pena de caducidade. *(pág. 11)* | **falha**: 82 palavras | 29 193 / 1385 | $0.0036 |
| Sonnet 5.5 (r2) | Quem vive legalmente em Portugal há pelo menos 2 anos passa a poder pedir a vinda de familiares que estão no estrangeiro. *(pág. 6)* O visto para procura de trabalho fica limitado a pessoas com competências técnicas especializadas. *(pág. 4)* Quem pedir residência ao abrigo do regime transitório da manifestação de interesse tem de o fazer até 31 de dezembro de 2025, sob pena de perder o direito. *(pág. 11)* | passa | 29 423 / 207 | $0.0609 |
| Sonnet 5.5 (r1) | Restringe o visto para procura de trabalho a quem tenha competências técnicas especializadas e permite-lhe exercer atividade altamente qualificada. *(pág. 4)* O reagrupamento familiar com familiares fora do país passa a exigir 2 anos de residência legal. *(pág. 6)* Os pedidos ao abrigo do regime transitório da Lei n.º 40/2024 têm de ser apresentados até 31 de dezembro de 2025, sob pena de caducidade. *(pág. 11)* | **falha**: número fora do excerto citado: 40, 2024 | 29 276 / 210 | $0.0607 |

### Projeto de Lei 483/XVII: 15 páginas

Inclui os fenómenos naturais extremos no âmbito das medidas de apoio e mitigação previstas no Decreto-Lei n.º 98-A/2025, de 24 de agosto

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | O Decreto-Lei sobre apoios após incêndios passa a cobrir todos os fenómenos naturais extremos, e não só os incêndios rurais. *(pág. 1)* Inclui sismos e condições climatéricas para as quais o Instituto Português do Mar e da Atmosfera tenha emitido aviso laranja ou vermelho. *(pág. 2)* Os apoios abrangem habitação, saúde, prestações sociais, perda de rendimentos e reposição do potencial produtivo. *(pág. 2)* | passa | 36 077 / 1141 | $0.0042 |
| Haiku 5.5 (r1) | O projeto de lei propõe a alteração do Decreto-Lei n.º 98-A/2025, de 24 de agosto, para que o seu âmbito deixe de se cingir aos incêndios e passe a incluir todos os fenómenos naturais extremos. *(pág. 1)* A presente lei procede à terceira alteração ao Decreto-Lei n.º 98-A/2025, passando o seu título a ser «Estabelece medidas de apoio e mitigação do impacto de fenómenos naturais extremos». *(pág. 2, 15)* Prevê também que é criado um regime excecional e temporário de isenção, total ou parcial, do pagamento de contribuições à segurança social. *(pág. 5)* | **falha**: 86 palavras | 35 930 / 292 | $0.0037 |
| Sonnet 5.5 (r1) | O projeto altera o Decreto-Lei n.º 98-A/2025, de 24 de agosto, para alargar as medidas de apoio e mitigação, hoje dirigidas a incêndios rurais, a fenómenos naturais extremos. *(pág. 2)* Essas medidas passam a aplicar-se também a sismos e a condições climatéricas com aviso meteorológico laranja ou vermelho. *(pág. 2)* Altera ainda o título do decreto-lei e as epígrafes de dois capítulos. *(pág. 15)* | passa | 36 013 / 247 | $0.0745 |

### Projeto de Lei 659/XVII: 18 páginas

Altera o Decreto-Lei n.º 265/2007, de 24 de julho, alterado pelo Decreto-Lei n.º 158/2008, de 8 de agosto, restringindo a exportação de animais vivos por via marítima para países terceiros

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Fica proibido exportar por mar, a partir de Portugal, bovinos, ovinos, caprinos, suínos e equídeos vivos destinados a abate ou engorda em países fora da União Europeia. *(pág. 12)* Outras exportações dependem de autorização prévia, dada só se o bem-estar animal estiver garantido em todo o percurso. *(pág. 13)* | passa | 41 905 / 1818 | $0.0051 |
| Haiku 5.5 (r1) | Altera o Decreto-Lei n.º 265/2007 para proibir a exportação marítima de bovinos, ovinos, caprinos, suínos e equídeos vivos, a partir de território nacional, com destino a países terceiros, quando se destinem a abate ou engorda. *(pág. 12)* Para outros fins, a exportação marítima para países terceiros fica sujeita a autorização prévia da autoridade competente, concedida apenas quando demonstradas condições efetivas de bem-estar animal durante todo o percurso. *(pág. 13)* | passa | 41 758 / 1754 | $0.0051 |
| Sonnet 5.5 (r1) | Proíbe a exportação marítima de bovinos, ovinos, caprinos, suínos e equídeos vivos para países terceiros, quando se destinem a abate ou engorda. *(pág. 12)* Para outros fins, como reprodução, conservação genética ou programas sanitários, exige autorização prévia da autoridade competente. *(pág. 13)* Torna obrigatória a presença de médico veterinário a bordo e prevê contraordenações e a proibição temporária de exportar. *(pág. 11, 12, 14)* | passa | 41 841 / 245 | $0.0861 |

### Proposta de Lei 29/XVII: 22 páginas

Assegura a execução do Regulamento (UE) 2024/886, no que diz respeito às transferências a crédito imediatas em euros

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Instituições de pagamento e de moeda eletrónica que peçam para participar em sistemas de pagamento designados devem ter mecanismos de governação, controlo interno e um plano de liquidação em caso de insolvência. *(pág. 17)* As regras de acesso não se aplicam aos sistemas de pagamento constituídos só por prestadores de serviços de pagamento pertencentes a um grupo. *(pág. 9)* | passa | 48 495 / 1425 | $0.0056 |
| Haiku 5.5 (r1) | A presente proposta de lei visa assegura a execução na ordem jurídica interna do Regulamento (UE) 2024/886 do Parlamento Europeu e do Conselho, sobre transferências a crédito imediatas em euros. *(pág. 1)* O Decreto-Lei n.º 221/2000, de 9 de setembro, na sua redação atual, é alterado de forma a que o conceito de instituição, para efeitos da aplicação do regime, passe a englobar as instituições de pagamento e as instituições de moeda eletrónica. *(pág. 1)* É aditado ao Regime Jurídico dos Serviços de Pagamento e da Moeda Eletrónica o artigo 68.º-A, que define as condições para solicitar a participação em sistemas de pagamentos designados. *(pág. 17)* | **falha**: 100 palavras | 48 348 / 1011 | $0.0053 |
| Sonnet 5.5 (r1) | A proposta assegura a execução em Portugal do Regulamento (UE) 2024/886, sobre transferências a crédito imediatas em euros. *(pág. 3)* Alarga o conceito de instituição, no regime dos sistemas de pagamento, às instituições de pagamento e de moeda eletrónica, permite depositar fundos de clientes numa conta separada num banco central e fixa condições para essas instituições participarem em sistemas de pagamentos designados. *(pág. 4, 7, 17)* | passa | 48 431 / 230 | $0.0992 |

### Projeto de Lei 391/XVII: 27 páginas

Actualiza a regulação do procedimento de mudança de sexo e de nome próprio no registo civil, em particular no que diz respeito à protecção das crianças e jovens, à luz da evidência científica mais recente e em consonância com os princípios da bioética e da dignidade da pessoa humana

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Revoga a lei que permite mudar o sexo no registo civil por vontade própria e repõe a vigência da Lei n.º 7/2011, com alterações. *(pág. 21)* A mudança passa a exigir relatório que comprove o diagnóstico de perturbação de identidade de género. *(pág. 23)* Proíbe bloqueadores da puberdade e cirurgias de mudança de sexo em menores de idade. *(pág. 24)* | passa | 71 444 / 2208 | $0.0082 |
| Haiku 5.5 (r1) | É revogada a Lei n.º 38/2018, 07 de agosto, e é repristinada a vigência da Lei n.º 7/2011, de 15 de março. *(pág. 21)* Passa a exigir-se relatório que comprove o diagnóstico de perturbação de identidade de género nos termos do artigo 79.º do Código Deontológico da Ordem dos Médicos. *(pág. 23)* São proibidas quaisquer práticas que tenham como efeito a mutilação, química ou física, dos órgãos sexuais de crianças e jovens, incluindo a administração de bloqueadores de puberdade e cirurgias de reatribuição de sexo em menores de idade. *(pág. 24)* | **falha**: 85 palavras | 71 297 / 1351 | $0.0078 |
| Sonnet 5.5 (r2) | Acaba com a lei atual da identidade de género e volta a pôr em vigor a lei de 2011 sobre a mudança de sexo e de nome no registo civil. *(pág. 21)* A mudança passa a exigir um relatório médico que comprove o diagnóstico. *(pág. 23)* Ficam proibidos, para menores, bloqueadores da puberdade, hormonas e cirurgias de reatribuição de sexo. *(pág. 24)* Fica também proibido tratar a ideologia de género nos conteúdos escolares para menores de 18 anos. *(pág. 26)* | **falha**: 72 palavras; 4 frases | 71 527 / 249 | $0.1455 |
| Sonnet 5.5 (r1) | Revoga a Lei n.º 38/2018 e repristina a Lei n.º 7/2011, que regula a mudança de sexo e de nome próprio no registo civil. *(pág. 21)* Exige relatório que comprove o diagnóstico de perturbação de identidade de género. *(pág. 23)* Proíbe bloqueadores de puberdade, hormonas e cirurgias de reatribuição de sexo em menores de idade. *(pág. 24)* Proíbe a "ideologia de género" nos conteúdos escolares para menores de 18 anos. *(pág. 26)* | **falha**: 4 frases | 71 380 / 247 | $0.1452 |

### Proposta de Lei 32/XVII: 39 páginas

Assegura a execução do Regulamento (UE) 2023/1114, relativo aos mercados de criptoativos e que altera os Regulamentos (UE) n.º 1093/2010, e (UE) n.º 1095/2010 e as Diretivas 2013/36/UE e (UE) 2019/1937

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r2) | Esta lei executa na ordem jurídica interna o Regulamento MiCA. *(pág. 3)* O Banco de Portugal e a CMVM são as autoridades competentes responsáveis pela supervisão de diferentes partes do regulamento. *(pág. 3)* Os prestadores de serviços de criptoativos asseguram que os colaboradores que prestam serviços de consultoria sobre criptoativos possuem conhecimentos e competências adequados. *(pág. 8)* Também prevê coimas para quem não cumpre e permite que associações de defesa dos detentores de criptoativos ajam em tribunal. **(sem citação)** | **falha**: 71 palavras; 4 frases; frase sem citação: "Também prevê coimas para quem não cumpre e permite…" | 88 513 / 1882 | $0.0098 |
| Haiku 5.5 (r1) | A presente lei executa na ordem jurídica interna o Regulamento MiCA, relativo aos mercados de criptoativos. *(pág. 3)* Procede à alteração do Código dos Valores Mobiliários e do Decreto-Lei n.º 156/2005, que estabelece a obrigatoriedade de disponibilização do livro de reclamações. *(pág. 3)* Define ainda as autoridades competentes, designando o Banco de Portugal e a Comissão do Mercado de Valores Mobiliários (CMVM), e o regime sancionatório aplicável em caso de violação dos deveres previstos no Regulamento MiCA. *(pág. 3)* | **falha**: 73 palavras | 88 366 / 262 | $0.0090 |
| Sonnet 5.5 (r1) | A proposta executa em Portugal o regulamento europeu sobre mercados de criptoativos: designa o Banco de Portugal e a CMVM como autoridades competentes, define os seus pontos de contacto para a cooperação transfronteiriça e estabelece contraordenações para a violação dos deveres previstos. *(pág. 3, 5, 11)* Prevê ainda ação popular por associações de defesa dos detentores de criptoativos e um regime transitório para entidades registadas no Banco de Portugal. *(pág. 9, 34)* | passa | 88 449 / 255 | $0.1794 |

### Proposta de Lei 1/XVII: 60 páginas

Altera a Lei n.º 37/81, de 3 de outubro, que aprova a Lei da Nacionalidade

| Modelo (prompt) | Resumo | Verificação | Tokens entrada / saída | Custo |
|---|---|---|---|---|
| Haiku 5.5 (r1) | Esta proposta de lei altera a Lei da Nacionalidade (Lei n.º 37/81). **(sem citação)** Passa a exigir-se sempre a residência legal dos progenitores em território nacional à data do nascimento, e a atribuição da cidadania deixa de ser feita ope legis e passa a ser necessária uma declaração positiva de vontade, naturalmente a cargo do progenitor. *(pág. 21)* Na naturalização, o Governo passa a poder conceder a nacionalidade a quem cumpra requisitos como residir legalmente no território português há pelo menos 7 ou 10 anos. *(pág. 29)* São revogados os procedimentos extraordinários para os descendentes de judeus sefarditas. *(pág. 37)* | **falha**: 92 palavras; 4 frases; frase sem citação: "Esta proposta de lei altera a Lei da Nacionalidade…"; número fora do excerto citado: 37, 81 | 141 053 / 304 | $0.0713 |
| Sonnet 5.5 (r1) | A proposta altera a Lei da Nacionalidade, passando a exigir que, para filhos de estrangeiros nascidos em Portugal, um dos progenitores resida legalmente no país há pelo menos três anos e que seja feita uma declaração de vontade. *(pág. 28)* Na naturalização, a residência legal exigida passa a ser de 7 ou 10 anos, e são acrescentados requisitos de conhecimento da cultura e dos direitos e deveres. *(pág. 29)* Prevê ainda a perda da nacionalidade para naturalizados condenados por certos crimes. *(pág. 31)* | **falha**: 77 palavras | 141 136 / 244 | $0.2847 |


## Follow-up 2026-11-12: prompt r8 (not yet run against the API)

r7 summaries were faithful but still confusing: a literal paraphrase that kept the official term ("Comissão Eventual de Verificação de
Poderes", "subsecção estatística") with no room to say what it means. Changes in `tools/lib/resumos.mjs`:

- **Prompt r8.** Lead with who is affected and what changes, active voice, no "A presente lei…" openings, keep every exception or limit,
  explain an unfamiliar term in brackets with its everyday meaning (only when sure of it), never compute or convert a number (the check
  rejects any digit not in the cited excerpt), skip form-only changes, plus one invented example of the tone.
- **Length ask 35 + 1.6 × pages → 70 + 1.6 × pages words** (about 75 for a 3 page text; the check still allows twice the ask).
- **`effort: 'low'` → `'medium'`, `max_tokens` 4000 → 8000.** Output tokens per text go up, so the daily 300-text / ~3 USD cap buys fewer
  texts per run until the cost is measured.
- A new `PROMPT_VERSION` applies only to laws with no summary yet (and retried failures): `isSettled` keeps every stored summary that has
  sentences, whatever model or prompt made it. Fixing the existing r7 summaries therefore needs a separate pass; it does not happen by itself.

Unverified until a real run: that Haiku follows the new rules, that the bracket explanations are right, and the new cost per text.
Plan: run 5–10 real texts at r7 and r8 side by side before the full refresh.

### 2026-11-12, later: prompt r9 adds a plain-language title

Official titles (`IniTitulo`, shown unchanged) are written in legal language too ("Procede à décima primeira alteração à Lei n.º 37/81…"), and the games and
Vota tu show only a line. r9 makes the model write, as the first line of its answer, `Título: …` (4–12 words, infinitive for what would change, no diploma name,
only numbers from the official title or the summary), then the summary. `splitTitle` cuts that line off before the sentence checks; `checkTitle` rejects a missing,
too long, multi-sentence or diploma-naming title, or a number that is in neither the official title nor the summary; a failing title fails the entry (retried like any
failure). Stored as `plainTitle`; the official title is never replaced. Unverified until a real API run.

### 2026-11-13: prompt r10 replaces the plain title with a short text, for laws only

What the Vota tu cards lead with is no longer a 4–12 word title but a **short text** (`cardText`): the summary said again in fewer words, as long as the law needs, with no fixed length. 525 of them were first made by Sonnet sub-agents and checked by independent reviewers (about 1 in 4 needed a fix: the typical error was a cut condition of who or when); the daily job now makes them for new laws.

- **Who gets one:** only `Projeto de Lei` and `Proposta de Lei` (`hasCardText`), the two types the games show. Resolutions, deliberations and inquiries get the summary alone, and the `Título:` line of r9 is gone (`plainTitle` is no longer made). Acompanhar never shows either: it shows the official title, the summary and the link.
- **Format:** the answer ends with a line `Texto curto: …`, after the summary, because it is made from it. `splitCardText` cuts it off the text blocks so the summary checks never see it. Targets by summary length are in the prompt (up to 30 words: 12–22; 31–60: 20–32; 61–100: 28–45; over 100: 40–60), never over 60%; `checkCardText` allows 80% (Haiku lands over a word count, see limitsFor), never under 6 words, never over 140.
- **Checks (`checkCardText`):** one plain line, not a sentence of the summary, no note to self, does not name the bill, every number in the official title or the summary. What no code can check (a cut condition, a changed who/when) is why the games show only laws a person reviewed: `REVIEWED_LAWS`, and `node tools/vota-tu-review.mjs` for the laws waiting.
- **Failure:** a bad short text fails the call like a bad summary, so it is tried again the next day; `MAX_ATTEMPTS` went from 3 to 10. On the last try a good summary is published without the short text rather than lost.
- **Not measured:** how often Haiku's short text passes the checks, or how often a person would still fix it. The 525 above are the only measurement, and they were written by Sonnet.

### r11, 14 Nov 2026: one call, the answer is the summary, no checks

The sections above stay as the record of how the checks were built and what they measured. They no longer describe what runs. The rule today (`tools/resumos.mjs`, `tools/lib/resumos.mjs`, prompt r11, model `claude-haiku-5-5`):

- **One call:** an initiative with a text and no summary gets one API call, and the answer is published as its summary.
- **No content checks:** no citation check, no number check, no length or sentence-count check, no note-to-self check. The public rule text (`SUMMARY_RULE`) says the summary is published as the AI wrote it, without review. Sentences still carry the PDF pages the model cited, but a sentence with no citation is published too.
- **No attempt counter:** `MAX_ATTEMPTS` and `attempts` are gone, and failures are no longer stored. An answer that is cut off (`stop_reason` is not `end_turn`) or empty is not stored, and the next run calls again.
- **No batch mode:** the `resumos_batch` input and `VP_RESUMOS_BATCH` are removed, and so is the `.resumos-cache` Actions cache. A first fill spreads over the daily runs.
- **Kept:** the daily caps `VP_RESUMOS_MAX` 300 and `VP_RESUMOS_MAX_USD` 3, the 25-minute deadline, `MAX_PAGES` 100 (too long = not summarised), the not-a-PDF entries, a summary staying whatever model or prompt made it, and the same PDF bytes under a new link reusing their summary.
- **Short text (`cardText`):** the summary job no longer makes it. A separate Vota tu job will, and it is not built yet. The 525 already in `resumos.json` stay. The manual review gate is gone too (`REVIEWED_LAWS` and `tools/vota-tu-review.mjs` are deleted): the games show every law that follows the pool rule (`isPoolLaw`), and a law with no short text leads with its plain title or the first sentence of its summary.
