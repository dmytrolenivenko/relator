# Plano: `vp-filters`, the one filter bar of the site

**State 2026-12-03: BUILT** (phases A–D, docs §5), uncommitted on `votatu-seis`. Deviations from this plan: see the end of the file.

Written 2026-12-03. Step 0 of [plano-biblioteca-ui.md](plano-biblioteca-ui.md). Owner's verdict on today's bar: **ugly
and giant**. On a PC the 19-Nov-2026 "panel" look stacks chips, search, every select with its name over it, group labels
and a switched-off Tema with a two-line explanation: ~330 px of controls over a list of 15 charts (Barómetro).

## 1. Goal

One shared component, `vp-filters` (`web/src/app/shared/filters/`), that every list screen imports. The page says
**which filters it has** (data); the component draws them the same way everywhere. Phone behaviour (search + «Filtros»
+ bottom sheet) stays exactly as today. The PC look becomes a compact toolbar.

## 2. The PC look (≥ 861 px)

```
[ Todos 15 ][ Sem concurso 2 ][ Concorrentes 3 ] …           ← chips row (only if the page has chips), one line
[ 🔍 Procurar um gráfico         ][ Primary ▾ ][ Primary ▾ ][ ⚙ Mais filtros 2 ]        [ Mais recentes primeiro ]
Resultado: Aprovada ×   Mês: Março ×   Limpar filtros         ← only when something is on
15 gráficos em 6 assuntos · Fonte                             ← the page's .hits line (projected), plain text
```

- **No box, no labels over fields.** Each select's first option already names it («Todos os resultados»). Controls are
  40 px high, selects size to their content (min 160, max 260 px).
- **At most 2 primary filters inline** (`primary: true` on the definition). Everything else lives behind
  **«Mais filtros»** with a green count badge of the hidden ones that are on. If the page has ≤ 3 filters in total, all
  are inline and there is no «Mais filtros» button.
- **«Mais filtros» on a PC is a popover panel** anchored under the button (not a modal): width min(640 px, 100vw-32px),
  2-column grid, here each field **does** show its name over it (and `group` headings), «Limpar» + «Feito» at the
  bottom. Closes on Feito, outside click, Escape; focus returns to the button.
- **Active-filter chips** («Nome: valor ×») show every filter that is on, primary or hidden; × clears that one.
  «Limpar filtros» (link style) sits at the end of that row. Row absent when nothing is on.
- **A switched-off filter is not drawn in the bar.** It appears only inside «Mais filtros»/the sheet, as a disabled
  control with its `offText` as one small muted line. (Theme filter off = `vp-theme-pick [off]`.)
- **The toolbar row is sticky again** under the site header (`top: var(--header-h)`), white background, hairline under
  it; it is short enough now. Chips row, active chips and hits scroll with the page.
- 561–860 px: chips row + search + «Mais filtros» (primaries move into the panel) + order.
- ≤ 560 px: phone, **unchanged** from today: search + «Filtros (n)» → bottom sheet with every control full width, chips
  rows wrap, «Feito», swipe-down, Back closes, focus trap. Active chips under the bar (as activity-list does today).

Colours, radii, fonts: only existing tokens (`--green`, `--green-soft`, `--line`, `--line-strong`, `--surface`,
`--muted`, `--ink`, `--radius`, `--hover-ring`). Chip style = the existing `.choice button`. Nothing new, no neon.

## 3. The API

```ts
// web/src/app/shared/filters/filters.model.ts
export type FilterOption = { value: string; label: string; count?: number; disabled?: boolean; color?: string };
export type FilterDef =
  | { kind: 'search'; key: string; placeholder: string; label: string; placeholderPhone?: string }
  | { kind: 'select'; key: string; label: string; options: FilterOption[]; primary?: boolean; group?: string;
      off?: boolean; offText?: string }          // options[0] is the "all" option, value ''
  | { kind: 'chips'; key: string; label: string; options: FilterOption[] }   // first option = "all"
  | { kind: 'toggle'; key: string; label: string; primary?: boolean; group?: string }
  | { kind: 'theme'; key: string; label: string; counts?: unknown; off?: boolean; offText?: string; group?: string };
export type FilterValues = Record<string, string>;   // '' = not on
export type FilterOrder =
  | { kind: 'toggle'; key: string; on: string; off: string }          // «Mais recentes primeiro» / «Mais antigas…»
  | { kind: 'select'; key: string; label: string; options: FilterOption[] };  // «Ordenar por»
```

```html
<vp-filters [defs]="defs()" [values]="values()" [order]="order" (changed)="onFilter($event)" (cleared)="clear()">
  <p hits> … the page's own .hits content (count, vp-src, vp-theme-active, CSV link) … </p>
  <div extra> optional escape hatch for one-off controls; goes into «Mais filtros» / the sheet </div>
</vp-filters>
```

- `(changed)` emits `{ key, value }`; the **page keeps its own state** (signals or `?query=` via its existing
  setters) and just maps the event to them. The component never touches the URL. This keeps each migration small.
- `defs` is a `computed()` on the page, so option counts and `disabled` stay live.
- The "on" count, active chips and «Limpar» visibility are computed from `defs` + `values` (no DOM scanning like
  `vp-filter-sheet` does today).
- Labels of active chips: `def.label` + the chosen option's `label` (without the count).
- The phone sheet logic (history step, focus trap, swipe, Escape, Back restoring the URL) **moves from
  `filter-sheet.component.ts` into the new component** (copy, then delete the old file in phase D). `sheet-focus.ts`
  stays for Votações/Iniciativas until they migrate.
- Accessibility: chips are `aria-pressed` buttons in a `role="group"` with `aria-label`; every select/input has a
  label (`sr-only` in the bar, visible in the panel); «Mais filtros» has `aria-expanded` + `aria-controls`; hits stay
  `role="status"`.

## 4. Phases

**A. Build + pilot (Barómetro / Concorrência, `features/barometro/barometro.component.html`).** Component, model,
styles (inside the component, `ViewEncapsulation.None` like `vp-filter-sheet`, class prefix `fx-`). Migrate Barómetro.
Screenshots before/after at 1280 and 390. `ng build` passes.

**B. Finanças + Municípios + Painel:** `financas/categorias`, `financas/entidades`, `financas/ministerios`,
`municipios/municipios`, `painel/painel`.

**C. Influência + rest:** `influencia/leis`, `influencia/hearings`, `influencia/eu-register`,
`budget/budget-amendments`, `party/party-themes`, `deputies/deputies` (party chips with colour dots via
`FilterOption.color`; its phone `vp-pick` becomes the sheet's chips, or stays in the `extra` slot if that reads better).

**D. Parlamento's own sheets + cleanup:** `votes/votes.component.*` and `initiatives/initiatives.component.*` (they
draw their own sheet today), then delete `filter-sheet.component.ts`, the `.filter-bar*` / `.fb-foot` /
`.group-label`-in-bar rules in `styles.css` that nothing uses any more (grep first), and any page-local CSS made dead.

**Also migrated (2026-12-03):** `deputy/activity-list.component.ts` (its other session committed its work); its phone × chips are now the component's active-filter tags.

Per screen: keep every filter, every option, every count, the same query keys and the same defaults. **Behaviour must
not change**, only the look. Pick at most 2 `primary` per screen: the ones most people use (a result/state, a period,
a ministry); the rest go to «Mais filtros».

## 5. Docs (same work, not after)

- `docs/design.md`: replace the `.filter-bar` rule in the Finanças/Influência screen recipe (item 4, ~L537-541) and the
  phone rule 5 (~L849) with `vp-filters`; add a short `vp-filters` entry where shared components are listed.
  **design.md has uncommitted edits from another session: make small targeted edits only, re-read the section right
  before each edit, never rewrite the file.**
- `docs/funcionalidades.md`: one line under the site-wide/UI part, same care.
- `docs/ToDo/README.md` + this file: update the state line when done.

## 6. Done when

- All screens of phases A–D (minus activity-list) use `vp-filters`; `grep vp-filter-sheet` finds only activity-list.
- `ng build` passes with no new warnings.
- PC screenshot of each migrated screen: the filter block (chips + toolbar + active row) is **≤ 140 px** high with nothing
  on; phone screenshots look as before.
- No change to which items a filter combination shows (check 2 combinations per screen against the old build).

## 7. Built: deviations

- The popover is anchored to the right edge of the toolbar (not to the button itself), so it always fits the column.
- The theme chip «Só X ✕» (`vp-theme-active`) is no longer in the count line of the migrated lists: the active-filter tag shows it (a theme fixed by the path is a tag whose × leaves the theme).
- Model additions: `kind: 'tag'` (a filter set elsewhere on the page, e.g. a bar clicked in a chart: shows as a tag, × clears), `FilterOption.group` (optgroups), `select.default` (a list that opens on one group), `FilterOrder.select.default`, `onValue` on the toggle order.
- Select options show `label (count)` with the site's thousands spacing; chips show the count in `<b>`.
- `sheet-focus.ts` was deleted with `filter-sheet.component.ts` (nothing used it after Votações and Iniciativas migrated).
