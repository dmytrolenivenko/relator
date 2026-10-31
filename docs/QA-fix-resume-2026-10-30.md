# QA fixes after the 2026-10-30 audit: where we stopped

The audit is in `QA-audit-2026-10-30.md` (score 6.5/10, target 9). Six fix workstreams started in parallel. All six were
**stopped partway through** to save tokens.

**State of the working tree at stop:**
- Nothing is committed: 84 changed files, the owner's earlier uncommitted work included.
- The app type-checks with `npx tsc -p tsconfig.app.json --noEmit`.
- `npm test`: 152/152 pass.
- **Not done:** `ng build` (production), a visual check, and doc updates.
- **Not regenerated:** published data in `web/public/data` was not rebuilt, so pipeline changes take effect at the next daily job.

**New files from the fixes:**
- `web/src/app/shared/open-row.directive.ts` (scrolls an opened row into view on arrival)
- `web/public/manifest.webmanifest`

## Next session: in this order

1. `git diff --stat` and skim each area below. Finish or revert half-done edits.
2. `cd web && npx ng build --output-path <scratch>`, then a quick look at 1440 and 390 on the main routes.
3. Update `docs/design.md` (and `funcionalidades.md`) for these rule changes:
   - seats-first vote rows;
   - "sem concurso" shown as both shares;
   - "contratou" instead of "pagos";
   - Concorrência with 6 main figures plus a "Mais figuras" fold;
   - the open-row directive;
   - the sheet's swipe-to-close and Back behaviour;
   - the data colour replacing the brand green.
4. Commit by area.
5. Re-score.

## Where each workstream stopped

The last known step comes from each worker's final status line. Check each list against the diff.

### 1. Finanças (financas/*, municipios, entity, empresas, painel)

**Last step:** Contratos › Categorias (`?q=` in the URL, scope label, "sem concurso" wording, "Como ler", scroll to the opened row on arrival). Ministérios and Municípios were probably handled before that.

**Check and finish:**
- Both "sem concurso" shares everywhere.
- "contratou" instead of "pagos" / "gastou".
- A marker for multi-year contracts.
- One period, and the scope named in each tile.
- Ministry money as horizontal bars.
- `fin-next` carries the theme.
- Suppliers shown on the opened Municípios row.
- The double switch on entity pages (`entity.component.css:126`).
- The `/empresas` rewrite.
- `/mercado`: open on the picker, tenders with 7+ days left first, the 47% caveat, the newest notice date, "Falta 1 dia".
- `nested-interactive` on the `/contratos` svg.

### 2. Concorrência and Orçamento (barometro/*, budget/*, amendments pipeline)

**Last step:** checking the per-amendment party votes in the UI against a scratch output.

**Check:**
- **Pipeline:** party votes per amendment in `tools/amendments.mjs`, with tests; "Aguarda Voto em Comissão" treated as not yet voted.
- **Concorrência:**
  - embed links only for b1, b2, b3, b4, b10;
  - labels that match their columns;
  - B1 (threshold explained, typo fixed);
  - B13 (the 0,0% case);
  - B15 (baseline added);
  - the "Mais figuras" fold;
  - 48 px chips in the filter sheet.
- **Orçamento:**
  - the theme "Mês a mês" scale (`budget.component.html:37`);
  - the "Passou porque PS…" wording;
  - one name per area;
  - the second copy of the ten areas removed;
  - one main chart;
  - `nested-interactive`;
  - `?area=` scrolls to its row.

### 3. Parlamento (votes, vote, party, parties, deputies, deputy, initiatives, home, parliament)

**Last step:** `/partidos` (seat order, colours, views in the URL). The earlier tasks were probably done: seats-first rows, links from the vote page, the party chevron "›✓", the duplicated initiatives list.

**Still to check or do:**
- "Os mais ativos" reworded.
- 230 vs 192 deputies explained.
- Deputados: `?q=` in the URL, focusable rows, BE in the chart key.
- Deputy page tabs in the URL, and the hearings caveat.
- Votações: week chart labels, one default vote type.
- Vote and initiative rows without boxes.
- Home: the triple vote, the ticker, glyphs, "Falta 1 dia".
- Parlamento hub cards.
- Fold rows at least 44 px tall.
- "toca ou passa o rato" wording.
- The 3 custom filter sheets moved to the shared `vp-filter-sheet`.

### 4. App shell, navigation, global CSS (app.*, core/back, section-nav, list-page, shared/*, styles.css, index.html)

**Last step:** the type check was clean and testing on the dev server had started. Most tasks are coded but **untested**.

**Check:**
- Back restores the scroll position.
- "Mostrar mais" survives Back.
- Anchor scrolling, and the `open-row` directive.
- The tab bar `?voltar=` chain no longer nests.
- One back link per page.
- The right tab lit inside a theme and on `/empresas`.
- Phone strip chips have labels and are at least 44 px.
- Filter sheet: swipe to close, Back closes it, focus moves in, focus trap.
- `vp-info` sheet has a title and a close button.
- Search fields 16 px on phone.
- `.wk-chart.solid .ok` no longer uses brand green.
- One dropdown style.
- "Verificado" on every page.
- One 404 page.
- `theme-color`, the manifest, `<noscript>`.
- Tablet (coarse pointer) layout.
- Footer stays at the bottom on short pages.

### 5. Influência, Vota tu, Procurar, Seguir, Temas

**Last step:** adding the Registo UE PT translation map to `influencia.util.ts`. Probably done before that: the "81 leis" count and label, the causal wording, the "most heard" rankings removed, the Audições default and Government tab, the influence rule fix with its test, the tab labels.

**Still to check or do:**
- Registo UE: Portuguese labels, plus NG0600 and dropped parameters (`eu-register.component.ts:309`).
- Truncated minis on `/influencia`.
- The unlabelled column charts.
- Formal tone.
- Vota tu:
  - Às cegas with equal rounds;
  - the "Em 3 de 3" scores shown side by side, not summed;
  - the Funil abstention line;
  - touch targets;
  - "Abstenho-/me".
- Procurar ranking, true count and "Ver as N entidades" link.
- `/seguir` loads its index only when something is followed.
- Temas counts that match the other screens.

### 6. Engineering (entidades.component.ts, _headers, angular.json, tools/*, worker/*)

**Last step:** head tags and landmark for the explainer pages.

**Check:**
- `/entidades` heap (precomputed search keys) and its wording.
- `_headers`: immutable caching, nosniff, Referrer-Policy, Permissions-Policy, full CSP, embeds still allowed.
- Sitemap lists only prerendered entity pages; `lastmod`.
- "Contra: PSD" spacing.
- `https` for the parlamento links.
- `votes.mjs` committee tie-break (COFAP first).
- Flag for deputies' hearing counts being reshuffled.
- Orphan tender notices.
- EU register ETag.
- History keeps the last version of the day.
- Worker: `redact()`, body cap, `cleanPath`, rate limiting.
- Angular budgets, `.gitattributes`, the 2 dead files deleted.

**Not started:** phase 2, splitting the deputy, vote and initiative files per item (10 s to content on 4G).

## Parked by the owner (later)

- MX record / Cloudflare Email Routing for `privacidade@` and `contacto@`.
- Privacy page vs code (the Vota tu `localStorage` key), plus the retention and contact TODOs.
- Owner to confirm in Cloudflare: a rate-limit rule for `/api/*`, and Analytics Engine retention.

## Out of scope (new features, not fixes)

- "Quem me representa".
- A page per município with euros per inhabitant (D7).
- A final-vote view.
- The other data opportunities in audit §5 (PRR completion, debate speakers, committee votes…).
