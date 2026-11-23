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
- `publish` is not yet wired into the deploy workflow (Stage D).
