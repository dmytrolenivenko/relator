# Plano: a biblioteca de componentes do site (inventário)

Written 2026-12-03. The site should be built from shared pieces in `web/src/app/shared/`, imported by every screen,
instead of the same markup + global classes copied by hand into each feature. This file is the **inventory** (what is
copied where) and the **order** in which pieces become library items. Each item gets its own plan when it starts.

> **Steps 1 («Ver mais»), 3 (section head, stat tiles) and 6 (KPI strip) moved to [plano-biblioteca-padrao.md](plano-biblioteca-padrao.md)** (07-12-2026). Steps 2, 4 and 5 stay here.

## Rules for the library

- **In the app, not a package.** One app → `app/shared/`, no ng-packagr, no versioning.
- **Rule of three.** A piece enters the library only when 3+ screens repeat it. One-off designs (Vota tu games, the
  explainer) stay custom.
- **Small inputs + slots, never mega-config.** A component takes a few inputs and projects the page's own content. No
  "page described as JSON".
- **docs/design.md first.** Each item is described in design.md (the catalogue) before or with the code.
- **One item at a time, across all screens**, each step shippable on its own, with before/after screenshots
  (PC 1280 px and phone 390 px).

## Inventory (2026-12-03, excluding Vota tu, explainer)

Line numbers: `web/src/styles.css`.

| # | Pattern | Global CSS | Hand-written in | Shared today | Saves |
|---|---|---|---|---|---|
| 0 | **Filter bar** | `.filter-bar` L633-680, `.choice` L86-92 | 15 screens (see [plano-filtros.md](plano-filtros.md)) | `vp-filter-sheet` (phone only; PC draws nothing) | most visible |
| 1 | "Ver mais / faltam N" | `main .more` L177-191 | 24 files, 34 uses; wording varies (Ver mais / Mostrar mais / Ver todas); singular «falta» in 3 places only | none (state helper `core/site/list-page.ts` only) | ~120 lines |
| 2 | Empty state «Nenhum… com estes filtros» + Limpar | `.fin-page .hint` L808 | ~8 dashboard screens; clear button is `.link` or `.reset` | none | ~50 |
| 3 | `.hint` / `.note` / `.empty` text lines | only under `.fin-page` | `.hint` re-declared in 9 components, `.note` in 14, sizes 12.5/13/13.5/14 px | none (breaks design rule 8) | ~60 CSS |
| 4 | Loading line «A carregar…» | `[data-loading]` L75, `.fin-page .loading` L809 | ~25 screens, `class="hint"` or `"loading"` | none | ~50 |
| 5 | Next screens + sources footer | `.hub-also` L616, `.updated` L848 | `vp-fin-next` lives in features/financas but is used by influencia + municipios; parliament-hub, tema, temas hand-write `hub-also` | `vp-fin-next` | move + variant |
| 6 | Count line `.hits` | L792-797 | 12 files; plural + «de M» hand-coded each time | none | ~40 |
| 7 | Summary tiles `.wk-sum/.wk-tiles/.wk-tile` | L312-327 | 9 files; entidades + municipios override locally | none | ~90 |
| 8 | KPI strip `.strip`, `dl.facts` | L262-286, L810-823 | 16 files | partly `l3-facts`, `fin-counts` | ~60 |
| 9 | Section head `.section-head` (+ note, `vp-src` slot) | L212-218 | 25+ files; painel re-declares global rules | none | ~40 |
| 10 | Screen head (h1 + lede + tabs) | none global | h1 in 17 files, `.lede` in 16 (15/17/18 px) | `vp-fin-head`, `l3-head` (partial) | ~120 |
| 11 | Underline tabs | `.view-tabs` L221-229 | about, tema, fin-head (`.fin-tabs`), ends, home-feed | `vp-switch` (31 screens use it) | ~50 |
| 12 | Legends | `.wk-legend` L405-412 | 9 files + 6 local look-alikes (`.legend`, `.ty-key`, `.th-key`, `.mv-key`, `.pt-key`, `.key`) | none | ~40 |
| 13 | Chart card frame | — | Finanças/Influência charts hand-assemble head + tiles + legend | `vp-figure` (Barómetro only) | via 7/9/12 |
| 14 | List rows `.items`, `.go-row`, `.er` | L237, L1091, L1114 | activity-list, vote/initiative lists, hearing, joint, search, tema, contrato… | `list-row`, `orow` | ~40/screen |

Already fine (no copy): «Fonte» lines (`vp-src`, `vp-checked`), `details.fold` (one global rule), chips (`core/ui`).

## Order

| Step | Item | Risk | State |
|---|---|---|---|
| 0 | **`vp-filters`**: compact filter bar on PC, same sheet on phone | medium | plan: [plano-filtros.md](plano-filtros.md) |
| 1 | `vp-more` (pagination footer, one wording, singular/plural) | low | open |
| 2 | `vp-empty` + `vp-loading` + one global `.hint`/`.note` | low | open |
| 3 | Dashboard kit: `vp-section-head`, `vp-count-line`, `vp-stat-tiles`, `vp-legend` (same 8 screens, one pass) | medium | open |
| 4 | `vp-screen-head` (fold in `vp-fin-head` + `.fin-tabs`) | medium-high | open |
| 5 | Move `vp-fin-next` to shared/ + a sources-only variant | low | open |
| 6 | KPI strip, local legend families | low value | later |
