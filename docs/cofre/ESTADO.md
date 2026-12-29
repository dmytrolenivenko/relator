# Cofre: where the work stopped (2026-12-29)

Private repo only (dmytrolenivenko/relator-dossie). Never copy any of this into the public relator repo.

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

## Known limits / possible next steps

1. Budget: readers were not consistent about money moved from the dotação provisional or the Finance chapter (some despesa, some
   sem_custo with no amount). About 19% of counted spending is such moves; stated in the caveat. A second pass with one fixed rule
   (re-read only those items, record the amount even when sem_custo) would make «new money» exact.
2. Budget: only amendments that write their own amount count (279 of 5103). Amendments without a stated cost are not estimated.
3. Lobbies: small samples per type (companies 14 bills, unions 6). Grows as more opinions arrive; rerun lobby-pdfs.mjs → lobby-pack.mjs
   → agents → lobby.mjs.
