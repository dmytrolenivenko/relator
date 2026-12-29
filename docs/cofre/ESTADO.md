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

## To continue, in order

1. **Lobbies**: tools/cofre/lobby-pdfs.mjs downloaded 931/941 docs to .work/raw/lobby (index.json). tools/cofre/lobby-pack.mjs
   made 6 packs of 135 (.work/cofre/ai-in/lobby-1..6.json; private persons shown only as «pessoa singular?»). Brief:
   tools/cofre/prompt-lobby.md. **lobby-1 is done** (135/135, keys ok). Packs 2–6 still to read: the agents struggled with 135
   long items; split into smaller packs (~30–45 items) and run Sonnet agents. Then: add lobby checks to verifica.mjs; build
   tools/cofre/lobby.mjs: per initiative, final result and party votes vs each sender's stance; per type (empresa, sindicato,
   ordem, ong, autarquia, publico…) how often each party voted with it; did bills opposed by a type pass; match org names
   to ../relator/web/public/data/registo-ue.json (EU register, costs). Add a card to the page and lines to the portraits.
2. **Budget in euros**: tools/cofre/oe-pdfs.mjs (resumable, skips done files): 2514 of 5112 texts in .work/raw/oe. Run it again
   (`node tools/cofre/oe-pdfs.mjs`, ~1 h). Then extract € amounts (regex on text), classify spending vs revenue/tax, AI-check the
   largest, aggregate per proposer and topic (who proposes spending, who proposes cuts), joined with orcamento-alteracoes.json
   votes.
3. New findings (lobbies, budget €, revolving door) in achados.json, every number checked against the data.
4. `node tools/cofre/build.mjs` (add temas.mjs before painel if not yet in build), verifica, headless-Chrome screenshots of
   cofre.html (topic card, share bars, new cards), fix layout.
5. Commit and push to relator-dossie only; update the memory note relator-party-dossier.md.
