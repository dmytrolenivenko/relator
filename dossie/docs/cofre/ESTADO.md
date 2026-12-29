# Cofre: where the work stopped (2026-12-29)

Lives in relator under dossie/ (joined 2026-12-29). Not part of the site: nothing here is built or deployed.

## Done (committed and pushed in 2b29bc1, 2026-12-29)

- **Promessa entregue**: tools/cofre/entregue-pack.mjs → .work/cofre/ai-in/entregue-*.json; AI brief tools/cofre/prompt-entregue.md;
  outputs .work/cofre/ai-out/entregue-*.json for all 8 parties; tools/cofre/verifica.mjs checks them (all OK).
- **By topic incl. religion**: tools/cofre/temas-regras.mjs + temas.mjs → .work/cofre/temas.json. "law" = published Lei/Decreto only
  (resolutions excluded); Government's own bills as unit GOV.
- **Page** (tools/cofre/painel.mjs → docs/cofre/cofre.html): new by-topic card (11 topic chips, yes% heatmap per period with a
  frame when in government, own proposals → approved → law incl. "Gov. PS" and "Gov. AD" rows, list of laws/approved/rejected
  with votes); "Promessa e voto" and "Promessa entregue" as 100% share bars, same layout for all; side-by-side list when a party
  is picked; years instead of XV/XVI/XVII on charts.
- **Findings** (docs/cofre/achados.json): years instead of legislature numbers; neutral titles (no cordão / fachada / montra /
  de propósito); promises finding as shares (AD 25%, CH 6%, PS 3% …); new finding "Das promessas, quantas já são lei?".
- **Portraits** (tools/cofre/retratos.mjs): Pedro's bugs fixed (PSD/CDS-PP committee line split, no "com a AD" for AD itself,
  blank line after title); new sections Promessa entregue and Por tema (Government bills counted for the governing party).
- **Checked, nothing to build**: corrected votes (flags.json: results never changed, only names added later); attendance (no
  presence data in AtividadeDeputado). Revolving door: only 4 of 16 ministers came from the private sector (Justiça law firm,
  real estate; Cultura Deloitte; Presidência Cuatrecasas; Saúde Ordem dos Farmacêuticos/ANF) and their ministries proposed almost
  nothing in those sectors (2 medicines bills, 1 rental authorisation): add as one «pista» finding saying exactly that.

## Done in the second session (2026-12-29)

- **Lobbies**: all 806 documents read (lobby-1 + packs 2–6 split into 15 packs of ~45 by tools/cofre/lobby-split.mjs, merged back).
  tools/cofre/lobby.mjs → .work/cofre/lobby.json: one stance per sender type and bill (a letter campaign counts once), party
  agreement per type on non-unanimous decisive votes, pass rate baseline (118/136: opinions reach bills that already passed in
  general, so «opposed but approved» is not influence), 24 exact matches in the EU Transparency Register. verifica.mjs checks every
  pack, incl. that no private sender's real name appears. Card on the page, lines in every portrait.
- **Budget in euros**: 5103 of 5112 amendment texts (9 PDFs fail every time). tools/cofre/oe-euros.mjs → 967 amendments whose
  largest amount ≥ 1 M€ → 25 AI packs (brief tools/cofre/prompt-oe.md) → tools/cofre/oe.mjs totals per party and kind
  (spend more / collect less / collect more / save), approved vs not, same money repeated in several amendments counted once
  (209 repeats). verifica.mjs re-reads every number in the full text and rejects any euro figure not built from them (single
  amount, or sum/difference of up to three). 279 distinct stated amounts. Card on the page, section in every portrait.
- **Findings**: new section «Quem escreve e quem governa»: what senders ask (prova), companies and unions vs party votes (pista),
  revolving door (pista, wording corrected: 2 bills touch pharmacy, 1 rental authorisation), budget spending (pista), taxes (pista).
- build.mjs now runs temas, lobby and oe. oe-euros.mjs and lobby-split.mjs are manual (they change AI inputs).

## Done in the third session (2026-12-29, not committed)

- **Para que lado** (direction on 8 dividing lines: imigração, impostos, habitação, trabalho, segurança, saúde e escola, clima,
  costumes). New topic «costumes» in temas-regras.mjs. tools/cofre/rumo-regras.mjs (lines, ends a/b), rumo-textos.mjs (official
  texts of the 1270 initiatives with no Relator summary: 989 fetched, first 4 pages, .work/raw/ini), rumo-pack.mjs (2288 items in
  51 packs, BLIND: party names and group headers removed, start of reasons + start of articles; second-reader sample of 99),
  brief tools/cofre/prompt-rumo.md, Sonnet readers → ai-out/rumo-*.json. verifica.mjs checks labels and agreement (84% equal,
  1 opposite; fails under 75%). rumo.mjs → .work/cofre/rumo.json: where each party proposes, where its votes take it, laws per
  side and Government (merged bills = one law, by the publication's OevTextId), who let them pass, questions vs own initiatives
  (one subject counts once per party). rumo-textos.mjs and rumo-pack.mjs are manual (they change AI inputs); rumo is in build.mjs.
- **Page**: «Para que lado puxam» strips are the first card (one strip per line: propõe / vota / lei por Governo; click a line for
  its laws with each party's vote and «pergunta vs propõe»); responsive on phone. Written findings are now collapsed questions.
- **Findings**: new first section «Para que lado» (8 items). **Portraits**: «Para que lado puxa» table.
- **Follow-up (same day)**: «Saúde e escola» split into two lines (Saúde, Escola e filhos; both reuse the «publico» AI reading;
  an item tagged health and children counts only in health). All 78 sided laws checked by hand: sides and lines hold, 1 line
  error fixed in rumo-regras.mjs. Law weight: tools/cofre/rumo-peso.mjs → one Sonnet pack (alto/médio/baixo, brief at the end of
  prompt-rumo.md; 15/37/19), checked by verifica.mjs; hand overrides with reasons in docs/cofre/rumo-revisao.json (1: VAT-zero
  extension). On the strips each law is a block sized by its weight.

## Known limits / possible next steps

1. Budget: readers were not consistent about money moved from the dotação provisional or the Finance chapter (some despesa, some
   sem_custo with no amount). About 19% of counted spending is such moves; stated in the caveat. A second pass with one fixed rule
   (re-read only those items, record the amount even when sem_custo) would make «new money» exact.
2. Budget: only amendments that write their own amount count (279 of 5103). Amendments without a stated cost are not estimated.
3. Lobbies: small samples per type (companies 14 bills, unions 6). Grows as more opinions arrive; rerun lobby-pdfs.mjs → lobby-pack.mjs
   → agents → lobby.mjs.
4. Para que lado: 281 initiatives have only a title (no text link): most end «incerto» or «neutro». «Propõe» is one-sided on some
   lines (everyone proposes worker protection, tax cuts, more public health): there «vota» is the row that tells parties apart.

## Fourth pass (2026-12-29, not committed)
- Votes on the strips are weighted by the law's weight (alto 3, médio 2, baixo 1; a bill that did not pass = 1). `vote.flat` keeps the old unweighted mean.
- Thin data is drawn hollow: propõe with fewer than 8 items, vota with fewer than 15.
- State Budget 2026–27 on the same lines: `oe-rumo-pack.mjs` (manual, blind, amendment number and signatures removed, withdrawn left out) → 68 Sonnet packs `oerumo-*` (3,393 items) → `rumo.mjs` `budget` per line (own, votes on others', approved). Second reader on 110 items: 90% the same, 0 opposite.
- «Tu vs a IA» on the page: 35 blind items (≈5 per line); the user's answers download as `docs/cofre/rumo-calibra.json`, and `verifica.mjs` and the page then report the hand agreement.
- Page text cut: written findings are off the page (achados.json stays, for us), subtitles are one line, and the text lists fold into «Listas em texto».
- Police rule (same day): in budget amendments, money for police, prisons or courts (pay, hiring, equipment, buildings) is neutro on «seguranca»; only changes to penalties, crimes, powers or surveillance get a side (prompt-rumo.md, «oerumo» task). The 203 security items were re-read (`ai-in/oeseg-1/2.json`, plus `oeseg-dupla` for the 7 sample items) and merged by key into `ai-out/oerumo-*.json` and `oerumo-dupla.json`. 56 labels changed; 6 items keep a side (video surveillance, stun guns, cameras in detention rooms).

## Fifth pass (2026-12-29, not committed)
- The page is split into 10 sections, one question each (tiles at the top, one section shown at a time, `#id` in the URL, «next →» at the bottom). The old cards are unchanged inside them; text lists are folded.
- New «E tu, para que lado?»: 18 real split votes, one per side per line (rumo.json `quiz` pool; the page picks the vote whose split best matches how parties usually divide on that line). Answers Sim / Tanto faz / Não. Result: economy (Estado ◄ ► mercado) and society (aberto ◄ ► conservador) words with what they mean here (the line ends), a map of you ★ vs parties (party vote means stretched per line), and a ranking by how many of the same votes went your way (abstention = ½). Labelled pista.
- «Tu vs a IA» moved to the last section, «Dá para confiar na leitura da IA?».

## Sixth pass (2026-12-29, not committed)
- One visual language: one row per party in its colour, sorted, one bold number, a one-line answer on top of each chart. Comparisons are arrows «○ before → ● after».
- Redrawn: the seat (opposition → Government), the deciding vote, who backs whom (one party at a time, two bar lists), budget partners (segments in the partner's colour), over time (one small row per pair), dissent (bubbles + «never» chips + the islands number), own bills (green/red/grey 100% bars), promises (green/grey/red, sorted).
- New first section «Cada partido num ecrã»: the same 13 tiles for every party (direction on 9 lines, promises, laws, «sim» to others, deciding vote, allies, dissent, own bills, budget, questions, lobbies, U-turns, author bias), each with its value, a strip of all parties and the rank, labelled prova/pista.
- Not redrawn yet: budget in euros, topics, questions, lobbies.
- «E tu» is no longer a vote game: 16 everyday value dilemmas (8 economy, 8 society), no laws or parties named; the left answer alternates between A and B and some pairs ask the same value from opposite framings. Answers: full, «mais ou menos» (half), «depende». Result: esquerda / centro-esquerda / centro / centro-direita / direita, one left–right line with you ▼ and the parties (placed by how they vote, stretched per line), what it means on each axis plus the two answers that pulled hardest, and the 3 nearest parties on that same line. Labelled pista.

## Seventh pass (2026-12-29, not committed): the four last charts and the tester fixes
- Euros: one choice at a time (gastar mais / cobrar menos / cobrar mais), asked in grey, approved in the party colour, «aprovado X milhões € (Y%)», no «mil M€». Topics: % «sim» to all bills of the topic (any author) per party, own bills that became law with «0 leis» chips, list folded. Questions: per deputy and answered, no word chips. Lobbies: one sender type at a time, «what they ask» folded.
- Tester review (Mika 5/10, Jimmy 4/10) applied: line chart over time removed; budget partners in neutral greys with «com CH 122» written on the bar; rejected bills in grey, not red, plus «who governs passes more»; own bills and questions moved to a new section «As propostas deles passam?»; dossier strips name their ends (◄ menos · mais ►) with only the party in colour; tags say «✓ contado» / «≈ leitura IA»; values test has three equal answers (no «mais ou menos») and five reworded options that read as loaded.
- Kept on purpose: «Para que lado puxam» (both testers found it the hardest; the owner likes it).
- «Para que lado puxam» kept whole (owner's favourite); only clearer: each lane has its own colour band, icon and name (✍️ propõe violet, 🗳️ vota teal, 💶 Orçamento gold; «OE» no longer used), dot rings take the lane colour, law rows read «📜 lei · Gov. X» and «💶 aprovado», and the legend names each lane.

## Eighth pass (2026-12-29, not committed): «E tu» questions and party placement
- New set of 16 values questions (8 economy, 8 society); every rumo line has at least one (work, school and climate were missing). Dropped as weak: same pay, vague tradition, factory bailout, progressive tax (everyone agrees), cameras everywhere (not left/right in PT). Reworded: immigration, third theft («a mesma pena»), rents, charro (adult, not «jovem»). The left answer is A 8 times and B 8 times. Storage key is now `cofre-valores-v2`.
- Parties in this test are no longer placed by votes: the vote lines put CH at the centre on economy (cheap tax cuts on the tax line, animal-cruelty penalties on security, CH voting like the left on work and health). They now come from the Chapel Hill Expert Survey 2024 (lrecon → economy, galtan → society; AD = PSD+CDS by seats; JPP not in the survey). Result: BE, PCP and L esquerda · PAN and PS centro-esquerda · IL centro (right on economy, liberal on society) · AD centro-direita · CH direita. Nearest parties use the distance on both axes. «Para que lado puxam» still uses votes.
- Same day, after Magdalena and Jimmy played it (both side labels right; both nearest-party lists wrong: coordinates put any left-leaning voter next to BE/PCP, never PS, and pushed IL away from right-wing voters who are liberal on drugs/euthanasia): nearest parties now come from each party's own answer to each question (`PANS` in painel.mjs: a / b / 0, our reading of programmes and votes), scored 1 same · ½ if either is depende/0 · 0 opposite, shown as «X / 16». The line itself still uses Chapel Hill. Reworded after their notes: #2 no «só há dinheiro», #4 no quotas, #6, #9 shorter, #10 no «provar mais», #16 neutral; poverty replaced by «sobra dinheiro: dívida ou investir» (splits PS from BE/PCP); pollution replaced by «carros a combustão até 2035». Key `cofre-valores-v3`. L and BE have the same 16 answers, so they always tie.
- Then (owner's ask): 5 answers per question, written from radical left (−2) to radical right (+2) but shown in a fixed mixed order, plus «Tanto faz» (leaves the question out). Seven labels: esquerda radical · esquerda · centro-esquerda · centro · centro-direita · direita · direita radical. Q16 is «Educação sexual e temas LGBT nas aulas» (5 answers, from «para todos desde a primária» to «ficam fora da escola»). Parties answer on the same 5 points (PANS, A…E, «.» = split; our reading). The line and the match now both use those answers; Chapel Hill 2024 is the outside check and is shown on hover. Same side for every party except L (ours −0.84 radical, experts −0.53). Match = 1 − |you − party|/4, as %. Key `cofre-valores-v4`.

## Eighth pass (2026-12-29): fewer screens, sharper dossier

- **12 → 9 sections.** Cadeira, Rompem and Juntam are gone as screens:
  - «sim» to others, dissent and allies live in the dossier tiles
  - budget partners («quem precisou de quem») moved to 💶 Dinheiro
  - Viragens and «Mesma ideia» moved to 📜 Prometem
  - the deciding-vote chart and the dissent bubble grid were removed
- **Dossier 13 → 8 tiles:** direction · promises (voted as promised + met by law) · «sim» to others · allies (+ the dissent line) · do the bills pass (own bills + budget) · questions · lobby · U-turns.
  - Out: the deciding vote, author bias and the question words.
- **Lobby floor of 20 votes.** Only ONGs (27) pass it today. The other sender types are listed as «ainda com poucas» with their counts.
- **Label fix.** «Promessas que já têm lei» became «promessas cumpridas por lei · X no todo + Y em parte, de N». Some promises have a law that does something else, so «têm lei» was wrong.
- **Values test: 16 → 18 questions.** Added 💶 borrowing to invest and 🏛️ touradas, to separate PS from PAN. Party answers: PS C/C, PAN B/A. Wording was fixed after the playtest («contas certas» read as a slogan).
- **Playtest result** (exact match scores):
  - Magdalena: PAN 88.9 · PS 87.5. Left ✓, but PS is not first. She answers like PAN on public money for bullfights and on borrowing.
  - Pedro: PS 84.7 · PAN 80.6.
- I did not tune the party answers to get the expected order.
