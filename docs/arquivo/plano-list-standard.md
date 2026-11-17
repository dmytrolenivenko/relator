# Plan: one list row for seven lists (option A, "Linha")

Branch `list-standard`, from `master` (4d7a588), in `c:\repos\relator` itself (no worktree).
Prototype the user chose: option A of `listas-opcoes.html` (scratchpad, 10-11-2026).

## 1. Goal

Seven lists draw **one** row, in one design, with the same three levels:

| List | Route | Today |
|---|---|---|
| Votações | `/votacoes` | `vp-list-row` (spine table) |
| Iniciativas | `/iniciativas` | `vp-list-row` |
| Leis | `/leis` | `vp-list-row` |
| Em discussão | `/em-discussao` | `vp-list-row` |
| Audições | `/audicoes` | own `.items` cards, opens on a phone only, no page of its own |
| Audiências | `/audiencias` | same component as Audições |
| Registo UE | `/registo-ue` | own `.items` cards with everything shown at once, no page of its own |

- **L1, the row:** date | kicker + title + chevron + label chip | one number.
- **L2, opened in place:** a `--band` band. It holds the summary, the facts, a block that depends on the list, and two actions. It is the same component everywhere.
- **L3, our own page:** `/votacao/:id` and `/iniciativa/:id` already exist. New: `/audicao/:id`, `/audiencia/:id` and `/organizacao/:id`.

## 2. The row (L1) in detail

### PC (the list container is wider than 720px)

```
┌──────────┬────────────────────────────────────────────────┬──────────────┐
│ 28-10    │ PJL 528/XVII · Aprovada em votação final global│ ▬▬▬▬▬▬▬▬▬▬   │
│ 2026     │ Regula a contenção e treino de animais… [⌄]    │     Aprovado │
│          │ ■ Economia e infraestruturas · CAPes           │              │
└──────────┴────────────────────────────────────────────────┴──────────────┘
  96px          minmax(0,1fr)                                   150px
```

- **No spine.** The 4px theme border and its gutter bleed go. The theme is shown once, by the chip.
- **No Estado block.** The state in words moves into the kicker line. The rail (`vp-stage-line variant="rail"`) leaves the row; the step shows in the number column (Iniciativas) and in the L2 Percurso.
- **No sticky header row.** `vp-list-head` is removed, because each number now carries its own small label ("ouvidos", "etapa", the result word).
- **Date column:** `dd-mm` in bold over the year, muted. It is the date of the state shown (the current §7.3 rule stays).
- **Kicker** (12.5px, muted): `<b>id</b> · state or note`. Id = short kind + number (`PJL 528/XVII`, with the full name as an `abbr` title). Then, as needed, ` · Lei 63/2026` (idExtra) and ` · <span class="lflag">Consulta até 02-12</span>`.
- **Title:** 15.5px, weight 600, ink, a link to L3. **The chevron comes right after the last word, inline**: the `.caret` look from Deputados (30×26, `--green-soft`). While closed, the title is cut at about 140 characters on a word boundary, adding "…". Opened, it shows in full. A CSS line clamp is not used, because it would hide the inline chevron. Audições adds `e mais N` (muted) after the first name.
- **Sub line** (optional, muted 13px): the hearing's subject, cut to one line.
- **Label chip:** `vp-theme-chip` (theme + committee short name) for the five Parliament lists. Registo UE gets a new `vp-org-chip` with the same look, coloured by organisation type (§4.7).
- **Number column** (right-aligned, 150px): one figure + a small label. See the table in §3.
- **Hover:** `--band` on a closed row. **Opened:** the whole `li` turns `--band`, so row and L2 read as one block.
- **Click:** anywhere on the row toggles it (links and buttons keep their own action). The chevron is the keyboard's way in (`aria-expanded`, `aria-controls`, label "Abrir/Fechar: <title>").

### Phone (container ≤ 560px), the Deputados phone rule

- The date column goes; the date joins the kicker: `PJL 528/XVII · Aprovada… · 28-10-2026`.
- One column. The chevron leaves the title and sits **at the right edge**, 44×44, no box, muted (exactly `deputies.component.ts` ≤560). The row gets `padding-right: 44px`.
- The number drops under the chip, inline (figure + label on one line). The vote bar is 70px wide.
- The chip drops the committee part (`--tc-com-display: none`, already supported).
- Opened: a full-bleed `--band` (`margin: 0 -16px; padding: 0 16px`), with the L2 parts stacked.

### Between 560 and 720px

Same as PC, but the number column narrows to 110px and the date column to 72px.

## 3. What each list puts in the row

| List | Date | Kicker | Title | Chip | Number |
|---|---|---|---|---|---|
| Votações | the vote's date | id · where the initiative is now | title | theme | vote bar + **Aprovado** / **Rejeitado** (ok/no colour) |
| Iniciativas | the stage's date | id · stage | title | theme | **3**/6 + "etapa" (green "publicada" when it ended published) |
| Leis | the publication date | id · Lei n.º · stage | title | theme | **N** + "ouvidos" (muted when 0) |
| Em discussão | the stage's date | id · stage · green deadline flag | title | theme | open consultation: **N** + "dias para opinar" (green). Otherwise: **N** + "ouvidos" |
| Audições | the hearing's date | group (Governo, Reguladores…) · `sobre PPL 110/XVII` | first name + `e mais N` | theme (committee) | **N** + "pessoas" / "entidades" |
| Audiências | the date | status (when not "Concedida") · `sobre …` | first name + `e mais N` | theme | **N** + "entidades" |
| Registo UE | registration date | `N.º <id>` · legal form | name (+ acronym) | org type | costs range ("500–600 mil €", "custos de representação"); otherwise **N** + "pessoas · X ETI" |

## 4. L2, the opened part

One component, `vp-list-row-open`, kept and widened. It always uses the same order, all inside the `--band` band:

1. **Left column** (PC, about 150px), present only when there is something for it:
   - Iniciativas, Leis, Em discussão, Votações: the existing **Percurso** mini timeline (3 steps, percurso.json, loaded lazily).
   - Other lists: no left column; the content spans the band (already supported by `.no-tl`).
2. **Text:** the AI summary (with `.ai-tag` and the "Pode conter erros" line) or the fact line, for the four initiative lists. Audições/Audiências: the full subject. Registo UE: "o que representa" (`represents`).
3. **Block** (depends on the list, at most one):
   - Votações: the vote bar + `line` (as today).
   - Audições/Audiências: the full list of who was heard (one per line).
   - Registo UE: the interest tags (first 6, then "Mais N" in place).
4. **Facts** (`.lod-facts`, 3 columns PC / 2 on a phone, at most 6):
   - Initiative lists: Comissão · Proposto por · Último passo (as today).
   - Audições: Comissão · Número (`132-COFAP-XVII`) · Sobre (links to `/iniciativa/:id`).
   - Audiências: Comissão · Número · Estado do pedido · Sobre.
   - Registo UE: Ano declarado · Custos · Receitas · Pessoas (ETI) · Acessos ao PE · Inscrita/atualizada.
5. **Actions:** "Ver página completa ›" (filled) → L3, and "Página oficial ↗" (Registo UE: "Página no registo ↗", plus "Sítio da organização ↗" when present).

Clients, consultancies and EU grants (Registo UE) are **not** in L2 any more. They move to the L3 page, so a row never becomes a wall.

## 5. The row model (refactor of `shared/list-row/list-row.ts`)

Today `ListRow` is shaped like an initiative. It becomes general, built by one pure adapter per list:

```ts
export interface ListRow {
  key: string;                 // ?abrir= value
  link: string[];              // L3
  official: { href: string; label: string }[];   // 1–2 outside links
  date: string | null;         // ISO, column 1
  kicker: { id: string; idTitle: string | null; parts: string[]; flag: string | null };
  title: string;
  more: number;                // "e mais N" (0 = none)
  sub: string | null;
  label: { kind: 'theme'; committee: string | null; ended: boolean } | { kind: 'org'; category: string };
  num: ListRowNum;
  open: ListRowOpen;           // what L2 draws (below)
}
export type ListRowNum =
  | { kind: 'vote'; vote: Vote; tone: 'ok' | 'no' | ''; label: string }
  | { kind: 'step'; stage: Stage | null }
  | { kind: 'count'; n: number; one: string; many: string }
  | { kind: 'days'; n: number }
  | { kind: 'money'; text: string; label: string }
  | { kind: 'people'; n: number; fte: number | null };
export type ListRowOpen =
  | { kind: 'initiative'; iniId: string; stage: Stage | null; end: Stage['end']; fact: string | null;
      committee: string | null; ended: boolean; authors: string | null; lastDate: string | null; vote: Vote | null }
  | { kind: 'hearing'; subject: string; who: string[]; facts: [string, string][]; about: { id: string; label: string; link: string[] }[] }
  | { kind: 'org'; text: string | null; tags: string[]; facts: [string, string][] };
```

Adapters:

- `features/votes/vote-row.ts`, `features/initiatives/initiative-row.ts`, `features/influencia/law-row.ts`: rewritten to the new shape. The data and the rules stay the same.
- **New** `features/influencia/hearing-row.ts`: `hearingRow(h: Hearing, kind, committees, initiatives): ListRow`.
- **New** `features/influencia/eu-row.ts`: `euRow(r: EuRegistrant): ListRow`.

Shared helpers stay in `list-row.ts`: `shortKind`, `listStage`, `stageTone`, plus `cutTitle(s, 140)`. `spineColor` goes.

## 6. Work, in order (one commit each)

### Commit 1: docs first (the house rule: design.md owns the system)

- `docs/design.md` §7.3: rewrite the `.ltab` row (option A: no spine, no Estado block, no sticky head, date column, inline chevron, the number per list, L2 parts, phone rule). Add the seven lists to "what". Update the **chevron rule**: "a list row puts it after the title; on a phone at the right edge". Retire the `.items` wording for Audições and Registo UE.
- `docs/design.md` §4.8: "Audições lists … a dot on each row" and "Registo UE … bar fill" (list) become "the chip on each row".
- `docs/arquitetura.md` rule 25 (rows that open in place) and the list rule: one row model, one adapter per list, `?abrir=` one at a time.
- `docs/funcionalidades.md`: the three new pages.
- This plan → `docs/arquivo/plano-list-standard.md`.

### Commit 2: the shared row (no list changes yet)

- `list-row.ts`: the new model (§5).
- `list-row.component.ts`: the new template (date | main | number). The chevron sits inside the main cell after the title. The phone layout comes from container queries on `.ltab`.
- `list-row-open.component.ts`: switches on `open.kind`. The initiative branch is unchanged. Add the hearing and org branches. The actions come from `link` + `official[]`.
- **New** `core/ui/org-chip.component.ts` (`vp-org-chip`): the `.theme-chip` look with `orgColor()` / `euType()` from `core/site/org-types.ts`.
- `styles.css`: replace the `.ltab` block. Remove `.lspine`, `.lmeta`, `.lblk*`, `.lhead-row`, `.caret.lrow-chev`, and the spine bleed. Add `.lr-date`, `.lr-kick`, `.lr-title` (with `.caret` inline), `.lr-sub`, `.lnum` (kept, extended for `days`/`money`/`people`), and the phone rules at `@container (max-width: 560px)`. Tokens only.
- Delete `list-head.component.ts`.

### Commit 3: the four lists already on vp-list-row

- Remove `<vp-list-head>` from `votes.component.html`, `initiatives.component.html` and `leis.component.ts`. Remove the `--ltab-top` ResizeObserver in `leis.component.ts` (the sticky head is gone).
- Point the three adapters at the new model. Em discussão: the days-left number (§3).
- The Votações month heads ("Outubro 2026 67") stay as they are.

### Commit 4: Audições and Audiências

- `hearings.component.ts`: replace the `.items` list with `.ltab > ol.lrows > li[vpOpenRow] > vp-list-row`.
- Opened state: from a phone-only `Set` (`open()`, `cut()`, `ownTap`, `vpClamp`) to **one `?abrir=<id>` in the address**, on PC and phone, like Votações.
- Delete the now-unused CSS (`.items`, `.item-meta`, `.who`, `.subject`, `.clamp-toggle`, `.ph-com`, `.item-links`, `.tap`) and the helpers left without a caller in `influencia.util.ts` (`ownTap`, `cutWords` if unused, `phoneSignal` if unused). Check with `git grep` before deleting.
- Filters, chart, `vp-lobby-note`, `.hits` and "Mostrar mais" stay.

### Commit 5: Registo UE

- `eu-register.component.ts`: the same change. `?abrir=<id>`, and the chart and filters stay.
- The clients/intermediaries/grants markup moves to the new page (commit 7); remove it from here.

### Commit 6: `/audicao/:id` and `/audiencia/:id` (new L3 page)

- **New** `features/influencia/hearing.component.ts`, one component with `data: { kind }` in two routes. The ids of audições and audiências are two separate number series, so they can't share one address.
- Data: `InfluenceService.file$` (the same `influencia.json`, already cached). Find by id in `audicoes` / `audiencias`. When not found: the "não encontrada" state as in `initiative.component.ts`, plus `noIndex`.
- Page (copy the head of `initiative.component.ts` / `vote.component.ts`): breadcrumb back to the list; kicker (Audição · `132-COFAP-XVII` · date); `h1` = who was heard (joined); theme chip + full committee name; subject; who, one per line; **"Sobre"**: the linked initiatives as `vp-initiative-card` rows; **"Na mesma comissão nesse dia"**: other hearings on the same date and committee, as `vp-list-row` rows (cheap, from the same file); sources (`vp-src`), "Copiar ligação", "Página oficial ↗".
- No link from an organisation's name to anything else (the rule already written in Audições' info).
- `pageTitle` + description (`seo-text.ts` style).
- `core/site/sections.ts`: add `audicao` / `audiencia` to the `segments` of the Audições screen, so the nav stays lit.

### Commit 7: `/organizacao/:id` (new L3 page)

- **New** `features/influencia/eu-org.component.ts`. Data: `InfluenceService.eu$`, find by `id`, with the not-found state.
- Page: breadcrumb → Registo UE; kicker (type chip · form · N.º · inscrita / atualizada); `h1` name (+ acronym); `.strip.facts` (custos · receitas · orçamento · pessoas/ETI · acessos ao PE); what it represents; interests (all of them); **Clientes declarados**, **Consultoras contratadas**, **Financiamento da UE** as `.er-list`-style rows; links (registo ↗, sítio ↗); sources.
- `core/site/sections.ts`: the `organizacao` segment → Registo UE.

### Commit 8: prerender, sitemap, llms.txt

- `tools/lib/prerender.mjs`: `hearingPage(h, kind, committees)` and `orgPage(r)`, the same shape as `votePage` (title, description, a small HTML body with the official link).
- `tools/prerender.mjs`: write them (about 1015 audições + 261 audiências + 271 organisations ≈ 1,550 HTML files).
- `tools/sitemap.mjs`: add the three address families. Lastmod = the hearing's date / `updated`.
- `llmsTxt`: add the three counts.
- `tools/test/prerender.test.mjs`: fixtures for both new functions (`node --test`).
- `tools/README.md` and `docs/fluxos/site.html`: the new pages and files (the docs-always-updated rule).

### Commit 9: clean-up and checks (see §7)

## 7. How it is checked

- `cd web && npx ng build`: must pass with no new warnings.
- `node --test tools/test`: all green (prerender fixtures included).
- `node tools/check-colours.mjs`: no new hex values (the org chip uses `org-types.ts`).
- `git grep` for removed names (`spineColor`, `vp-list-head`, `lrow-chev`, `lblk`, `ownTap`…), which must leave zero callers.
- **Screenshots**, headless Edge against a fresh `ng serve` (restart it after the new files; known trap). For each of the 7 lists: PC 1200px closed, PC with one row opened, phone 390px closed and opened. Plus the 3 new pages on PC and phone, and one not-found address. Compare against prototype A.
- Keyboard: Tab reaches the title then the chevron; Enter on the chevron toggles it; `?abrir=` in a pasted link opens and scrolls to the row (`vpOpenRow`).
- Back button: opening a row replaces the address (no history entry per row), as Votações does today.

## 8. Not in scope

- Party, deputy, home and search lists keep `vp-vote-card` / `vp-initiative-card` (`.items`, §7.3 first line). They are a candidate for a later pass.
- Finanças lists (`.od`, `.er-list`) are untouched.
- No new data in the pipeline. Everything comes from `influencia.json`, `registo-ue.json`, `votes.json`, `activity.json`, `percurso.json` and `resumos.json` as they are.

## 9. Decisions I took (say if any is wrong)

1. **No sticky header row**, as in prototype A. Each number labels itself.
2. **Em discussão's number** is the days left while the consultation is open, otherwise the "ouvidos" count.
3. **Two routes for hearings** (`/audicao/:id`, `/audiencia/:id`), because the ids are two separate series.
4. **The new pages are prerendered and in the sitemap**, like votes and initiatives (about 1,550 more HTML files in the build).
5. **Registo UE's clients, consultancies and grants** move from the list to the page.
6. **Audições and Registo UE now open on PC too** (today only on a phone), one row at a time, kept in `?abrir=`.

## 10. Before starting

The checkout is on `header-acompanhar-onde`, with another session's uncommitted changes (`tools/`, `web/public/data`, `docs/`, `web/src/app`…). I don't touch them. Once that work is committed (or you say otherwise), I run `git checkout master && git pull && git checkout -b list-standard`. Commits stay local; you merge to master yourself.
