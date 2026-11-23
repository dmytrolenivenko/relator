# NOTES (decisions taken without asking, per RUN-PLAN-perguntas.md)

- 2026-11-23 (Stage A): **resolutions need no committee theme.** The plan says «the same rule except the kind», but 316 of 631 resolutions have no
  `theme.id`; with the condition only 133 would fit the cards, while the plan's measured 292 (§1, §15 Q3) is without it. Plan numbers win:
  wave 2 = 289 (3 fewer than 292: the games' fuller `REGIONAL` regex also drops «continuidade territorial» / «Madeira-Continente»).
- Wave 1 = 321 laws by title rule (plan: 325) + 49 committee fallback (plan: ~50). The 4 missing are laws the games' cut drops (text too long, or no
  card text and no simple title). Playable cut = `!tooLong` and a card text (package or summary) or a simple title; for resolutions a summary or package.
- Wave-2 items are ordered by their **first** matching card; an item in two cards is counted once (status shows its first card).
- `check` accepts `check.blind` = `ok` or `yes`. Numbers written as words («dois anos») are not checked by the script, only digits.
- A `check` failure written to `check.script` is `fail: …`; `ingest` moves such files to `review/` with `reviewReason`. A rewritten file in `done/` replaces the
  review copy. An owner mark only counts for the exact `q` the owner saw.
- Party-name check: `Chega` / `Livre` / codes are case-sensitive («livre escolha» is fine); «Governo» is case-insensitive.
- `owner-marks.json` is saved by the browser as a download: move it to `tools/perguntas/` (or `ingest --marks <path>`).
- `publish` is wired into deploy-master.yml (5/8) and deploy-prod.yml (6c), continue-on-error (Stage D).
- Resolutions are asked in the game but NOT written to the voting record (R16: the record and seat were built for laws); decide at the owner's review.

- Playtest 2026-11-23 (5 testers): scoring in the mini game is proposer 2 / vote 1 (mini-rules.ts), at most 2 questions per proposer, one sub-topic once. Open: questions that bundle several changes (naturalização, IVA obras, rendas antigas) and no-direction ones (IRS escalões): owner review.
- Round 2 (2026-11-23): 14 more excluded (bundled or unreadable), fuel questions share tema «combustíveis»; picker soft rules: ≤3 recommendations, no shared subject word (mini-rules.ts keywords). Authorship stays ±2 (owner: a proposer is more «my party» than one that only voted). Open: 21 questions whose card text says «e ainda outras mudanças» (scan in NOTES history) and the owner review.
- Quality pass 2026-11-23 (Opus main session, read all 548 against the card): 108 files revised, each with a `revisto` field ({by, at, why, antes}) —
  the old wording stays in `antes`. Fixed: hidden/reversed direction (315160 nationality now asks the 7/10-year rule — the old wording read as
  widening it; IRS/IRC/deduction numbers replaced by plain direction), insider jargon (reposicionamento, remuneração de referência, contrato de
  associação, quociente, pilar de capitalização, agregado…), the hidden deciding part (356233 «prioridade a cidadãos portugueses»), 25 situation
  lines added (there were none; brief asks ~1 in 3) on everyday alcance-3 items. 14 excluded: report/inventory/study/debate-only recommendations,
  two technical items, one with no direction (315232). self/blind redone per question in that pass; still no owner marks. Imigração coverage stays thin
  (13/126 four-party sets under 10 groups) — that is the pool, not the wording.
- Second pass same day: 18 vague «reforçar / plano / estratégia» questions made concrete (what more, of what); 77 more situation lines
  (103 of 536 now; 102 of the 340 alcance 2–3 — about one in three where the picker draws most); 32 questions got glosses from a short
  everyday list (despejo, caução, senhorio, inquilino, prestação, descontos, sem penalização, inflação, precários, ação social, cuidados
  continuados), at most 3 per question. Not touched: the law cards' text (shared with the other games) — still long legal Portuguese for an A2 reader.
