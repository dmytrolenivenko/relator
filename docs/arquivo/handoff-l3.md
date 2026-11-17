# Handoff: the seven lists and their L3 pages (10-11-2026)

For whoever improves the **L3 screens** next. Everything here is on branch `list-standard` (from master `4d7a588`), not pushed. The user merges to master themselves.
Read first: `docs/design.md` §7.3 (the list row), `docs/arquitetura.md` rule 25, this file. Plan that was executed: `docs/arquivo/plano-list-standard.md`.

## 1. What was done

Seven lists that looked and behaved differently now draw **one row**, with three levels:

| Level | What | Where |
|---|---|---|
| **L1** | the row: date, kicker (id · state), title with the chevron right after it, one chip, one number | `shared/list-row/list-row.component.ts` |
| **L2** | the same row opened in place (one at a time, in the address as `?abrir=<key>`) | `shared/list-row/list-row-open.component.ts` |
| **L3** | the item's own page, reached by the title or by «Ver página completa ›» | five routes, see §3 |

| List | Route | Adapter (builds a `ListRow`) | L3 |
|---|---|---|---|
| Votações | `/votacoes` | `features/votes/vote-row.ts` | `/votacao/:id` (existed) |
| Iniciativas | `/iniciativas` | `features/initiatives/initiative-row.ts` | `/iniciativa/:id` (existed) |
| Leis, Em discussão | `/leis`, `/em-discussao` | `features/influencia/law-row.ts` | `/iniciativa/:id` |
| Audições | `/audicoes` | `features/influencia/hearing-row.ts` | `/audicao/:id` (**new**) |
| Audiências | `/audiencias` | `features/influencia/hearing-row.ts` | `/audiencia/:id` (**new**) |
| Registo UE | `/registo-ue` | `features/influencia/eu-row.ts` | `/organizacao/:id` (**new**) |

Design decided with the user (prototype "A · Linha"): no coloured spine, no Estado block, no sticky header row; date column | main | number; on a phone (list container ≤600px) the date joins the kicker, the chevron goes to the right edge (44px) and the number sits under the chip. Chip = `vp-theme-chip` (theme only, no committee) for the Parliament lists, `vp-org-chip` (new, `core/ui/org-chip.component.ts`, coloured by organisation type, design.md §4.7) for Registo UE.

Commits (oldest first): `1ca2ad2` docs · `4ef7d65` shared row + 4 lists · `80a3c32` hearings + EU lists · `88006d8` the 3 new L3 pages · `130113e` prerender/sitemap/llms.txt for them · `5c75f38` QA fixes. Commit `47d5ad7` (steps/autofix, `tools/run.mjs`…) is **not part of this work**: it is another session's, committed onto this branch. Leave it or move it before merging.

## 2. The row model (what an L3 improver should not break)

`shared/list-row/list-row.ts`: `ListRow { key, link, official[], date, kicker, title, more, sub, label, num, open }`. The row and its opened part read nothing else. One pure adapter per list builds it; add a field there first, then draw it in the two shared components. L2's `open` is a union (`initiative | hearing | org`); each kind has its own block and the order is fixed: Percurso (initiative only) · text · one block · facts (≤6) · actions.
Row `link` is the L3 address (`hearingLink`, `orgLink` build the new ones).

## 3. The L3 pages as they are now

All use `:host { display: grid; grid-template-columns: minmax(0, 1fr); gap }` (the `minmax(0,…)` matters: without it a long chip widens the page on a phone), `pageTitle()` + `noIndex()` for not-found, `vp-checked` for the "verificado a" line, and `vp-copy-link`.

### `/votacao/:id` and `/iniciativa/:id` (existed before; unchanged)
`features/vote/vote.component.ts`, `features/initiatives/initiative.component.ts`. Built from the **cards** (`vp-vote-card`, `vp-initiative-card`, `.items` family, design.md §7.3 first row), then `vp-resumo` (AI summary, labelled), `vp-percurso` (full route), `vp-joint` (debated together), `vp-law-footprint` (opinions, hearings, consultation: initiative page only). Not-found state, `noindex`. These are the **richest** L3s and the model the new ones lack.

### `/audicao/:id` and `/audiencia/:id` (new): `features/influencia/hearing.component.ts`
One component, route `data.kind` (the two kinds have separate id series, so two paths). Data: `InfluenceService.file$` (`influencia.json`), found by id in `audicoes` / `audiencias`.
Shows: breadcrumb kicker (list › kind · number · date · status) · h1 = first name heard + «e mais N» · theme chip with committee + group label · the **whole subject** · «Quem foi ouvido» (every name, one per line) · «Sobre» (the laws its record cites, linking to `/leis` or `/em-discussao?abrir=`; **note: not to `/iniciativa/:id`**) · «Na mesma comissão, nesse dia» (up to 8 other hearings as the same `vp-list-row`, opened locally) · «Página oficial ↗» + copy link.
Everything is the file's own words. **Rule: an organisation's name links nowhere** (design.md §6.6 / the list's own info text).

### `/organizacao/:id` (new): `features/influencia/eu-org.component.ts`
Data: `InfluenceService.eu$` (`registo-ue.json`), found by the register's own id (**not a NIF**: nothing links to Dinheiro). Shows: kicker (Registo UE › N.º id · legal form) · h1 name · `vp-org-chip` + acronym · what it represents · facts panel (costs, revenue, budget, people/FTE, EP passes, declared year, registered, updated: only what it states) · all areas of interest · **clients, consultancies and EU grants as plain lists** (these moved here from the old list rows) · register link ↗, site ↗ (only a full http(s) address, `rel=nofollow`), copy link · a note "declared by each organisation, not verified by Relator.pt".

### Wiring shared by the new pages
- Routes: `app.routes.ts` (`audicao/:id`, `audiencia/:id`, `organizacao/:id`).
- Nav stays lit: `core/site/sections.ts` (`segments` of Audições and Registo UE).
- Wording for tab title, description and prerender: `core/site/seo-text.ts` (`hearingName/Description`, `orgName/Description`). The component and `tools/lib/prerender.mjs` both use it, so a crawler and a browser read the same.
- Static HTML for crawlers: `tools/lib/prerender.mjs` (`hearingPage`, `orgPage`), written by `tools/prerender.mjs`; `tools/sitemap.mjs` lists them; counts in `llms.txt`. 1,547 pages added; the site is 16,886 files (limit 19,500, `FILE_LIMIT`). Tests: `tools/test/prerender.test.mjs`.

## 4. Known gaps and ideas for the L3 work

**Done in the L3 session (10-11-2026, mock option A «Documento», design.md §7.9):** all five L3 pages now share `shared/l3/` (head, four key facts as `.strip.facts`, sections with a self-built index on the left, «Ligado a» last); the vote and initiative pages no longer use the cards; the Percurso draws one committee table per stage and says a repeated phase once; «Sobre» on the hearing page opens `/iniciativa/:id`; the organisation page collapses a subject all clients share and links each area of interest to the list. Still open from the list below: the deep link that draws every row up to it, and per-organisation hearings (no link in the files).

- The two new pages are **plainer than the vote and initiative pages**: no chart, no cross-links beyond «Sobre», no «Percurso». Hearing page idea: show the cited law's route (`vp-percurso`) and its other hearings/opinions (`vp-law-footprint` already exists, initiative-keyed).
- «Sobre» on the hearing page links to the list card (`/leis` / `/em-discussao?abrir=`), not to `/iniciativa/:id`. Decide which is right.
- Organisation page: no way to compare with its category, and no per-organisation hearings (the files do not link them; do not invent a link by name).
- L2 → L3 inconsistency: the vote and initiative L3s open from a **card**, the new ones from a plain layout. Consider giving the new pages the same header block (kicker, h1, chips, actions).
- Registo UE rows show `*` at the start of some names (the register writes it); kept word for word.
- A link `?abrir=<id>` to a row far down draws every row up to it (e.g. 1,015). Works; paging up to the row would be lighter.
- Dates are `dd-mm-yyyy` everywhere in the row, `dd mmm` only in the deadline flag.

## 5. Rules and traps for this repo (from the project's own notes)

- **Docs are part of the change**: any change to a page, data or pipeline updates `docs/design.md`, `docs/funcionalidades.md`, `docs/arquitetura.md`, `docs/fluxos/*.html`, `tools/README.md` in the same work. Design.md owns the design system: add there first.
- Copy the nearest sibling component; no one-off styles; tokens only; run `node tools/check-colours.mjs` (it flags `#4A7F63` in `acompanhar.component.ts` already on master).
- **No git worktree**; plain branch in `c:\repos\relator`. Another session shares this checkout: stage only your own files (`git add <paths>`), never `-A`.
- **NG0600**: never write a signal from an `effect` (a link-to-row crashed this way once). Derive instead.
- `ng serve` does not pick up **new files** in `web/public`: restart it.
- Files here are mixed LF/CRLF and Python is not installed: edit with the Edit tool or small Node scripts that normalise line endings.
- Every page needs a real not-found state with `noIndex`, a `pageTitle`, and a phone check at 390px.

## 6. How to check

`cd web && npm run build` (runs `ng build`, sitemap, prerender) · `npm test` from the repo root (233 tests) · look at it: `ng serve --port 4399`, then for each page PC (1200px) and phone (390px, emulated, because headless Edge has a ~500px minimum window), closed and opened, plus a not-found address. The QA scripts used (a DevTools-protocol driver that clicks rows, emulates a phone, reads console errors and horizontal overflow) are in the old session's scratchpad, not in the repo; rewrite from `docs/arquivo/plano-list-standard.md` §7 if needed.
