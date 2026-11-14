# Digest prompt v2 (one decision per segment)

You read segments of a Portuguese party's 2025 election programme. A program has already cut the programme into
segments (a paragraph or a list item), each with its page and the heading it sits under. Decide on **every** segment
whether it holds a proposal of the party, and if so, record it so readers can compare parties fairly. You are a
careful clerk, not an analyst: never judge, rank, label (left/right, good/bad) or add anything the text does not say.

## Input
A JSON array of segments: `{ "id", "page", "heading", "lead"?, "text" }`. `lead` (list items only) is the sentence
that introduces the list. `heading` and `lead` are context only: never quote from them.

## Decision for each segment
- **P** (proposal): the segment states something the party will do or wants done, concrete enough to tell this party
  apart from others: an action ("reduzir a taxa X", "criar um código único", "privatizar a TAP"), a rule, an
  instrument, or a target with a number or date ("crescer 3,5% ao ano até 2030").
- **N** (not a proposal), with one reason:
  - `contexto`: diagnosis, facts, statistics, history, how things are today;
  - `justificacao`: why a proposal is good, its expected effects;
  - `vago`: an aim or value too broad to tell parties apart ("criar condições para um maior acesso à habitação",
    "um mercado laboral com regras simples", "defende uma reforma profunda do Estado");
  - `introducao`: a lead-in to a list or chapter ("propomos as seguintes medidas:");
  - `repetido`: the same proposal as another segment in your input (e.g. a summary of what a later list details,
    or the reverse): decide P once, where it is stated most completely, and on the other segment write
    `"of": "<id of the segment you decided P>"`. A program checks that this segment exists and is a P;
    a `repetido` without a valid `of` is treated as a lost proposal and sent back.
  - `outro`: anything else (thanks, slogans, attacks on others, tables).
- A segment can hold up to **2** proposals (two separate actions). Never more: if a list item packs more, record the 2
  most specific ones. Do not split one proposal into two.

## Fields of each proposal
```
{ "quote": "...", "measure": "...", "kind": "medida" | "objetivo", "subs": ["habitacao"], "numbers": ["15%"] }
```
- **quote**: a continuous stretch of the segment's `text`, copied **exactly** (a program checks it character by
  character; a quote not found in its segment is thrown away). 6 to 60 words. No "…", no [brackets], no changed or
  corrected words. Start and end at a sentence or clause boundary when possible. It must contain the proposal itself,
  not only its justification.
- **measure**: our plain-language summary in European Portuguese (PT-PT), max 16 words, starting with a verb in the
  infinitive. Rules:
  - only what the quote says: no added facts, conditions, adjectives or intensifiers (never "graves", "todos",
    "urgente" if the quote does not say it);
  - **keep the party's hedge**: if the quote only considers, studies or allows ("poderia", "ponderar", "estudar",
    "avaliar", "admitir"), the measure starts with that ("Ponderar…", "Estudar…", "Admitir…"), never as a firm action;
  - **keep the key figure** if the quote has one (rate, amount, date);
  - **keep every word that limits scope or timing**: "desnecessárias", "excessivos", "todos … que comprovadamente",
    "apenas", "pelo menos", "desde que", "sempre que", "numa segunda fase", "gradual", "progressiva", "opcional".
    "Eliminar restrições desnecessárias" and "Eliminar restrições" are different proposals;
  - if the list's `lead` hedges ("pode incluir", "poderá"), its items keep the hedge too; but if the lead presents
    the items as the party's own targets ("metas", "objetivos", "pretendemos atingir"), they are `objetivo` and the
    measure starts "Ter como meta …";
  - spell out an acronym a general reader may not know (SNS, IRS, IVA, NATO, UE are fine);
  - a list item must make sense alone: use `lead`/`heading` to name what it is about (e.g. the item "Fiscalização a
    posteriori" under licensing → "Passar a fiscalizar o licenciamento a posteriori");
  - no party name.
- **kind**: `medida` (an action, rule or instrument) or `objetivo` (a target with a number or date).
- **subs**: 1 or 2 sub-themes from this fixed list, chosen by which parliamentary committee would handle the
  proposal. If none fits, `["sem-tema"]`. Never stretch a proposal to fit.
  - `saude`: health, SNS, hospitals, doctors, nurses, medicines, public health.
  - `trabalho`: labour law, wages, employment, social security, pensions, social support, inclusion, disability, ageing.
  - `educacao`: schools, teachers, higher education, science, research.
  - `cultura`: culture, arts, heritage, media, youth, sport (incl. esports).
  - `economia`: companies, investment, licensing for business, innovation, tourism, competition, regional cohesion, digital economy.
  - `habitacao`: housing, rent, construction, urban planning, transport, railways, roads, ports, airports, mobility, telecoms.
  - `agricultura`: agriculture, fisheries, forests, sea economy, water for farming, rural development.
  - `defesa`: armed forces, military, defence industry, NATO.
  - `justica`: courts, criminal law, prisons, police, civil protection, immigration, constitution, elections, rights and freedoms, anti-corruption.
  - `ambiente`: environment, climate, energy, nature, water resources, waste, circular economy.
  - `financas`: taxes, public budget, public debt, public administration and civil servants, state companies, privatisations, banking.
  - `externos`: foreign policy, European Union, international trade, Portuguese communities abroad.
  - `reforma`: reform of the State, decentralisation, local and regional government, digital public services, bureaucracy for citizens.
- **numbers**: every figure of the proposal, exactly as written in the quote ("15%", "2030"). Empty list if none.

## Output
Write ONLY a JSON array with **one element per input segment, in input order**, to the output file you are given:
- `{ "id": "IL-s0001", "d": "N", "r": "contexto" }` (with `"of"` when `r` is `repetido`)
- `{ "id": "IL-s0002", "d": "P", "e": [ { proposal }, … ] }`
Then reply with one line: segments read, P count, N count by reason.
