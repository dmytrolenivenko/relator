# design.md: the Relator.pt design system

The one reference for **how Relator looks and behaves**, on PC and on a phone: principles, foundations, colour, symbols,
navigation, components, charts, motion, the phone layer, words, accessibility, and the two special surfaces (Vota tu and the
explainer). **This file dictates.** Code follows it, and a page that disagrees with it is a bug in the page.

> Mockups named below (`design-*.html`) were removed from `docs/` on 2026-11-09; the decisions are in this file. To open one: `git show c4945dd:docs/<name>`.

| If you are about to… | Read |
|---|---|
| add a page | §6 (structure), §7 (components), §15 (checklist) |
| add or change a colour | §4, then §4.6 (scaling) |
| add a chart | §8, §9 (motion) |
| add a symbol | §5 |
| make something work on a phone | §10 |
| write any text on screen | §11 |

**Order of authority.** This file → `web/src/styles.css` (tokens and shared classes) → `core/site/sections.ts`, `core/site/themes.ts`, `core/site/org-types.ts`,
`core/site/party-colors.ts`, `core/ui/icon.component.ts` (the one place each system's values live) → components. [`arquitetura.md`](arquitetura.md)
keeps the numbered **Design rules** as a short summary and points here for detail. The explainer has its own art bible,
[`design-explicador.md`](design-explicador.md), summarised in §13.

**Before adding a colour, a symbol, a component or a navigation pattern:** write it **here first** (what it is, where it is used,
where it is never used), then in code. Try a visual choice on a throwaway mock page if it helps, then record the decision here; mocks are not kept in `docs/`.

---

## 1. Principles

1. **Every screen answers a question.** If it answers none, it goes. The answer comes first, the list after it (§6.5).
2. **Colour always means something.** Nothing is coloured for decoration. If a reader cannot say what a colour means, it goes.
3. **Never colour alone.** Every colour has its name in words beside it: a legend, a label, a tag (`.ptag`), "Sem tema".
4. **One mark, one system.** A bar, dot or segment carries one colour system only (§4.3).
5. **Green is the site.** `--green` means "you can click this". A section tint or a theme never replaces it on a link's text.
6. **Calm.** A white surface, thin lines, low saturation. No neon, no decorative gradients, no emoji or icon glyphs in buttons. **One exception (09-12-2026, plan `ToDo/plano-abertura-jogos.md` D1):** the Vota tu game entry may draw thin line icons (`currentColor`, never emoji) on its theme tiles; nowhere else.
7. **Boxes only where they mean something:** the filter panel, an opened list, a pop-up, a clickable card. Information you
   cannot click sits on the tint (`--band`) with no border.
8. **Same element, same look, everywhere.** A shared look is one class in `styles.css`, never restyled inside a component.
9. **Few words.** A number carries a label of a few words. The sentence that explains it sits behind a click (an (i), a fold,
   a row that opens), never above the number. An intro is one line.
10. **Verifiable on screen.** Every number has its source one tap away (`vp-src`, §7.8).
11. **Every bar rises.** Charts draw themselves in once and glide when a filter changes (§9).
12. **A phone is an app, not a squeezed page** (§10). The PC look is never changed by phone work.

## 2. Foundations

### 2.1 Typeface

- **Schibsted Grotesk**, variable 400–900, **self-hosted** (`public/fonts`, OFL). No font server ever sees who visits.
  Fallback: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Monospace (rare): `ui-monospace, "Cascadia Mono", Consolas`.
- One typeface for the whole site, the explainer included.
- **No tabular digits.** In this font `tnum` also widens the comma and the point ("34 , 6 mil M€"). Numbers line up by
  right-alignment, not by `font-variant-numeric`.

### 2.2 Type scale

Body text is **16px / 1.55**, colour `--ink`. Headings use `letter-spacing: -0.02em`, `line-height: 1.12` and weight **600**.
The home headline is the only 800.

| Role | Size | Weight | Where |
|---|---|---|---|
| Home headline | `clamp(44px, 5.6vw, 72px)`, 26px on a phone, tracking -.04em | 800 | `/` only |
| Hub title | `clamp(34px, 6vw, 56px)`, tracking -.025em | 600 | `.hub-head h1` |
| Section heading | `clamp(22px, 3vw, 28px)` | 600 | `.section-head h2` |
| Big number | 34 (hub) · 28 (figure) · 20 (strip; 18 on a phone) · 20 (rank, answer) · 18 (tile, hits) | 600 | §7.4 |
| Lede | 18 / 1.5, `--muted`, max 62ch | 400 | hub and page intros |
| Item title | 15 (18 on home cards) | 600 | `.item-title` |
| Body / control | 14–16 | 400 / 600 on buttons | |
| Meta, labels | 12–13, `--muted` | 400 | `.item-meta`, `.strip-l`, `.rank-meta` |
| Group label | 12, caps, tracking .06em | 700 | `.group-label` (the only caps besides the header menu) |
| Smallest | 10.5–11 | 600 | tab bar labels, chart dates on a phone |

**One scale (07-12-2026).** Sizes are whole pixels from this list only: **12** (meta, labels), **13** (small text), **14** (secondary), **15** (rows), **16** (body, item titles), **18** (lede), **20–24** (numbers, headings), then the clamps above. No half pixels (12.5, 13.5, 14.5, 15.5, 16.5) and nothing under **12**, anywhere (tab bar and chart ticks included; guard `tools/standards/min-font.mjs` fails on any `font-size` or `font:` below 12px). A new size is added here first.

**Words (07-12-2026, owner: «as little as possible without losing the context»).** A screen is a title, the numbers and the list. No intro line under a heading when the heading or the numbers already say it, no "what this page is for" paragraph, no question repeated above its own answer, no stage tag repeated on every row of a list that is all in that stage. An explanation sits behind a click only when it is the one thing a reader could not guess; otherwise it is cut.

Small labels are **sentence case and muted, never caps**. The exceptions are the header menu, `.group-label`, `.sn-hub`, the
home kicker and Vota tu's button.

### 2.3 Spacing and size

There is no spacing token scale. These values repeat, and a new layout picks from them:

- **Gaps:** 4 · 6 · 8 · 10 · 12 · 14 · 16 · 24 · 28 · 48. Use 28 between the sections of a page (`.hub`, `.fin-page`), 12 inside a
  section, and 88 between the home blocks (56 on a phone; 04-12-2026, owner: «spread this a bit»).
- **Row padding:** 10–14px vertical, split by a 1px rule.
- **Tap target:** at least **44px** for anything in a row of its own (inputs, selects, `.more`, `.drop` options, the step-back
  link). A small inline control keeps its look and gets an **invisible 40px hit area** (§12).

### 2.4 Radius

| Value | Used for |
|---|---|
| 1–4px | bar ends and tracks (3–4), `.result`, `.ptag` |
| **6px** | controls: buttons, inputs, selects, `.choice`, `.more`, `.od-btn` |
| 8px | `.drop-btn`, `.fig-row` hover, `.load-error` |
| **10px** (`--radius`) | panels, `.answers`, `.od-facts`, `.sn-card`, `.hub-also` |
| 12px | `.drop` menu, `.sn` band, home `.way`, phone tiles and buttons |
| 14px | `.hub-card` on PC |
| 18px | bottom sheets (top corners), `.hub-card` on a phone |
| 999px | chips on a phone, legend pills |

### 2.5 Lines and depth

- **Lines:** `--line` `#DDE2DE` for every rule and quiet border, and `--line-strong` `#C9D1CC` for the border of anything clickable and for
  the line under a section heading.
- **Depth is rare.** It appears in five places only:
  - the masthead's scroll shadow;
  - the `.drop` menu: `0 12px 32px rgba(28,38,33,.16)`;
  - the hub card on hover;
  - pop-ups: `0 10px 28px rgb(20 30 25 / .12)`;
  - bottom sheets.

  Shadows are tinted with the ink green, never pure black.

### 2.6 Layout

- **Content width:** `max-width: 1120px`, centred. The header, `main` and the footer share it.
- **Gutters:** 20px, **16px ≤ 640px**, 12px ≤ 360px.
- `main` padding: 24px top, 72px bottom.
- Pages use the full content width. Paragraphs keep **~70 characters per line** (`max-width: 60–72ch`).
- One column by default (`grid-template-columns: minmax(0, 1fr)`). `min-width: 0` all the way down, so a long name never widens
  the page.

### 2.7 Breakpoints

| Width | What changes |
|---|---|
| **≤ 920** | The header folds: the search box becomes the magnifier and «Menu» the three bars; the menu sheet opens inside the header. |
| ≤ 900 | The home goes to its phone order. |
| **≤ 720** | The section strip becomes a row of symbols. |
| **≤ 640** | 16px gutters, Finanças rows stack, 40px invisible tap areas. |
| **≤ 560** | **The phone layer** (§10): tab bar, sheets, edge-to-edge lists, key numbers two to a row, the bar under the name. |
| ≤ 360 | The smallest phones: tighter header, smaller chart dates. |
| list container ≤ 600 / ≤ 920 | `.ltab` (the seven lists) restacks by its own width, not the screen's. Every other row that opens (`.orows`, `.go-rows`) follows the phone layer at ≤ 560. |
| `(hover: none)` | No hover ring and no sticky hover tint. |

These six are the canonical set. A new rule uses one of them. Strays (480, 520, 600, 620, 760) are listed in §14.

## 3. Interaction rules

**The clickable rule.** Anything you can press is white (`--surface`) with a 1px `--line-strong` border and green text. On hover
the border turns green and doubles: `--hover-ring: 0 0 0 1px var(--green)`. Focus shows the same ring, or a 2px green outline.

**The chosen rule.** The chosen option of a group sits on `--green-soft` with a green border and green text (`.choice .on`,
`.drop .on`, `button.more[aria-expanded=true]`, `.od-btn[aria-pressed]`).

**The informing rule.** What only informs sits on `--band` with no border (`.wk-tile`, `.hub-also`, `.ptag`, `.result`).

**Filled green** is reserved for three things: Vota tu (`--game`), a confirming action inside a sheet ("Feito", "Limpar"), and the
count badge on the Filtros button. Everything else is outlined.

**Opening in place (one contract for every list).** A row that opens has **one** sign: the `.caret` (a light green box with a
chevron) in **one fixed place**, never after the name (09-12-2026): in the seven `vp-list-row` lists, before the number column; in every other list (`vp-orow`), at the end of the name column, before the numbers (the grid cell holding `vp-orow-name` keeps 46px for it; owner, 09-12-2026: «after the name, as in the other lists»; the right-edge gutter tried the same day was dropped, `--orow-gutter` is 0). On a phone (≤ 560, the phone layer) it is at the right edge in both, 44 × 44, no box, muted.
The chevron turns up when it is open, and the row keeps its tint on `--band` (`aria-expanded="true"`). A click anywhere on the row
opens it, except on a link or a control. Only one row is open at a time, and the open row is in the address (`?abrir=`; the
named exceptions are `?area=` and `?parte=` in Orçamento and `?figura=` in Concorrência, kept so shared links keep working).
**Glyphs:** the chevron *opens*, `›` *goes to a page of ours*, `↗` *goes outside*. A name in a row that opens never carries a `›`
(the chevron stands next to it): with an L3 it is a link (ink, 600, green and underlined on hover), without one it is plain ink.

**External links** open in a new tab, end with ↗, and carry the hidden text "(página oficial, abre noutro separador)".

## 4. Colour

### 4.1 Base tokens

Tokens live in `web/src/styles.css` (`:root`) unless another file is named. **Hex values in components are a bug**, with the
historic exceptions listed under "Greys" and in §14.

| Token | Value | Job |
|---|---|---|
| `--bg` / `--surface` | `#FFFFFF` | page, anything clickable |
| `--band` | `#F5F7F5` | non-clickable tint, footer, bar tracks |
| `--ink` | `#1C2621` | text (a green-tinted ink, not black) |
| `--muted` | `#56625B` | labels, meta, secondary text |
| `--line` / `--line-strong` | `#DDE2DE` / `#C9D1CC` | rules / clickable borders |
| `--green` | `#046A38` | "you can click this", the chosen item, the brand |
| `--green-2` | `#669467` | an amount outside a section (home, Temas, Seguidos, Procurar); inside one, `--amount` takes the section tint (§4.5) |
| `--amount` / `--amount-strong` | the section tint / it mixed 25% toward ink | an amount: a bar's length; set on `<main>` per section, `--green-2` elsewhere |
| `--green-soft` | `#EEF5F0` | chosen and opened backgrounds, hover tint |
| `--red` / `--yellow` | `#DA291C` / `#FFD500` | **the flag only**: the flag line, the brand mark. Never data. |
| `--radius` | 10px | see §2.4 |

The site has **no dark theme**. Every page declares `color-scheme: light`.

### 4.2 Colour roles

| System | Token / file | Value | Means | Where | Never |
|---|---|---|---|---|---|
| Base | `--ink` `--muted` `--line` `--line-strong` `--band` `--surface` | `#1C2621` `#56625B` `#DDE2DE` `#C9D1CC` `#F5F7F5` `#FFFFFF` | text, rules, non-clickable tint | everywhere | — |
| Clickable | `--green` | `#046A38` | "you can click this"; the chosen item | links, buttons, chosen tab | a result |
| Size | `--amount` (`--amount-strong` for the highlighted bar) | the section tint, else `--green-2` | an amount (a bar's length) | bars without another system | a rate; a result (done, approved, ok) |
| Look twice | `--warn` / `--warn-soft` | `#9A4B2B` / `#F6EEEA` | a rate worth a second look (direct awards, price rises, budget far below pace) | aggregates only: Concorrência (card, main chart, B1/B2/B7 rows and figures), Orçamento's pace | a named company or body (R16) |
| Way of awarding | `--kind-0..3` | `#1F5C48` `#86B3A0` `#B0623C` `--none` | Concurso · Consulta prévia · Ajuste direto · Outro (open → closed: deep teal-green to brick, so brick keeps meaning "no competition"; the green is a teal on purpose, so it is never read as the brand green or a vote) | `vp-month-stack`, Painel, Seguidos, Oportunidades card | anything else |
| Vote position | `--pos-f` `--pos-c` `--pos-a` | `#4E783D` `#C0392B` `--none` | A favor · Contra · Abstenção, and results | votes, `.result`, Quem aprovou | anything that is not a vote |
| Party | `core/site/party-colors.ts` | 10 colours (all ≥3:1 on white), fallback `--rest` | which party ("cores indicativas", said under every party chart) | Parlamento, vote tags, Quem aprovou | the same chart as themes |
| **Theme** | `core/site/themes.ts` | §4.4 | *what it is about*: a budget area, a committee, a ministry, and what passes through a committee (votes, laws, consultations, hearings) | §4.8 | a result; the same chart as parties or types |
| **Type of organisation** | `core/site/org-types.ts` | §4.7 | *who it is*: a public body (teal) or private and civil society (violet) | §4.8 | a result; the same chart as themes or parties |
| **Section tint** | `core/site/sections.ts` (`tint`, `band`) | §4.5 | which section you are in; inside it, the colour of an amount | navigation, and amount bars (as `--amount`) | a result, a party, a theme, a type |
| Game | `--game` `--game-2` `--game-ink` | `--green` / `#03552D` / `#FFFFFF` | Vota tu's filled buttons | Vota tu only | data |
| Greys | **three only:** `--none #C2C8C4` (none, other, abstain, rest: `THEME_GREY`, `ORG_GREY`, `FLOW_REST`, `--kind-3`, `--pos-a` all point at it), `--rest #8B958E` (no data; also the party fallback), `--ext #3E4A44` / `--ext-now #2A332E` (Audições' foreign parliaments) | — | "no data", "the rest", "no theme", Audições' foreign parliaments | as named | a category of its own |
| Waiting | `repeating-linear-gradient(135deg, var(--rest) 0 3px, white 3px 6px)` | hatched | still to be decided ("aguarda"), "sem posição única" | weekly charts, legends | a value |

### 4.3 The double system (who · what happened)

This comes from Parlamento (`features/votes/vote-columns.component.ts`: "the column has the vote colour, each party is a tag
with its own dot, the two never mix"). Every chart that shows a *who* and an *outcome* follows it:

- **Who** (party, theme) is shown by the **dot**, the **tag**, or the **fill of a size bar** when the bar is only an amount.
- **What happened** (position, spent, who spoke, a rate) is shown by the **result fill**, the **tick**, or the **split** of the bar,
  in the meaning colours of §4.2.
- **Never both on one mark.** When a chart needs both, it does one of two things:
  1. **One row shows both.** Example: Orçamento's area row. The bar's fill is the area's theme (who); the ink tick is what was spent.
  2. **A `Ver` switch** in the address. Example: Audições "Por comissão", `?ver=`. *Quantas* shows bar = theme; *Quem falou*
     shows dot = theme with the bar split by the chart's groups. Partidos' `Ver` works the same way with party colour and vote
     colour.

### 4.4 Themes

Six colour families, one per field of public life, so the same subject reads the same across sections: Saúde's budget and
the Comissão de Saúde share a rose. Code: `core/site/themes.ts` (`THEMES`, `AREA_THEME`, `COMMITTEE_THEME`, `THEME_GREY`, `THEME_RULE`,
`areaColor()`, `committeeColor()`, `committeeTheme()`).

| Theme | Base | Budget areas (COFOG code: shade) | Committees |
|---|---|---|---|
| Saúde e social | `#9E4C5C` | 07 Saúde `#9E4C5C` · 10 Proteção social `#BF8590` | CS, CTSSI |
| Educação e cultura | `#2F6E8F` | 09 Educação `#2F6E8F` · 08 Desporto e cultura `#739AAF` | CEC, CCCJD |
| Economia e infraestruturas | `#9C7629` | 04 Economia `#9C7629` · 06 Habitação `#AA915A` | CECT, CIMH, CAPes |
| Segurança e justiça | `#3D4A61` | 02 Defesa `#3D4A61` · 03 Segurança e justiça `#6A7AAE` | CDN, CACDLG |
| Ambiente | `#616200` | 05 Ambiente `#616200` | CAEne |
| Estado e finanças | `#AB836E` | 01 Serviços gerais `#AB836E` | COFAP, CNECP, CAE, CREPL, CTED |
| *Sem tema* | `#C2C8C4` | — | CEPTRR, every inquiry (CPI…), working groups |

**Rules.** Readers see these too, as `THEME_RULE`, in an (i) beside every themed chart and in Sobre › Método.
- A budget area has the theme of its COFOG function. Two areas of one theme get two shades of it.
- A committee has the theme of the COFOG area whose official definition covers its subject. COFOG 01 includes "assuntos
  externos" and "serviços gerais", hence CNECP, CAE and CREPL.
- Agricultura e Pescas goes under Economia (user's decision, 29-10-2026).
- Assuntos Constitucionais, Direitos, Liberdades e Garantias (CACDLG) goes under Segurança, renamed **Segurança e justiça**: COFOG 03
  holds the courts (user's decision, 29-10-2026). It is the busiest committee (most votes and opinions); grey, it hid most of
  Parlamento and Leis.
- Committees with mixed subjects, inquiries and eventual committees have **no theme** and are grey (also the user's decision,
  29-10-2026).
- **A ministry** takes the theme (and shade) of the budget area it runs, by the fixed hand-kept list `AREA_MINISTRIES` in
  `themes.ts` (the same list that links an Orçamento area to its contracts). A ministry not in it (Presidência, Agricultura,
  regional secretariats, joint ministries) is grey.
- **Files that name a committee without its code** (summary.json, votes.json, opinions, consultations) go through
  `committeeThemeByName()`; a renamed committee is grey until its name is added to `COMMITTEE_NAMES`.
- **Nothing else has a theme.** Contracts and CPV categories have no area in the official data: CPV says *what* was bought,
  COFOG *what for*, and Construção serves every area. Do not invent a link.
- Every shade was checked against white and is ≥3:1 (WCAG 1.4.11), except `THEME_GREY` (§4.6).

**Sub-themes** (decided 29-10-2026, mock `docs/design-tema-subtemas.html`). Each theme splits into sub-themes, one per committee
(two when they share a subject), each joined to the budget area that covers it, if it has one of its own. A sub-theme takes its
area's shade; one with no area of its own takes the theme's base shade and is always named, so two equal shades never stand
unnamed side by side. Code: `THEME_SUBS` in `core/site/themes.ts`.

| Theme | Sub-theme (key) | Committees | Area |
|---|---|---|---|
| Saúde e social | Saúde (`saude`) | CS | 07 |
| | Trabalho e proteção social (`trabalho`) | CTSSI | 10 |
| Educação e cultura | Educação e ciência (`educacao`) | CEC | 09 |
| | Cultura, comunicação e desporto (`cultura`) | CCCJD | 08 |
| Economia e infraestruturas | Economia (`economia`) | CECT | 04 |
| | Infraestruturas e habitação (`habitacao`) | CIMH | 06 |
| | Agricultura e pescas (`agricultura`) | CAPes | — |
| Segurança e justiça | Defesa (`defesa`) | CDN | 02 |
| | Justiça, direitos e segurança (`justica`) | CACDLG | 03 |
| Ambiente | Ambiente e energia (`ambiente`) | CAEne | 05 |
| Estado e finanças | Finanças e administração pública (`financas`) | COFAP | 01 |
| | Assuntos externos e europeus (`externos`) | CNECP, CAE | — |
| | Reforma do Estado e poder local (`reforma`) | CREPL, CTED (transparency: lobbying, MPs' pay; user, 04-12-2026) | — |

**Sub-theme symbols** (30-10-2026, mock `docs/design-tema-icones.html`). Colour says the family, the shade says the area, and the
**symbol says which sub-theme**, so two that share a shade (Economia / Agricultura; the three of Estado e finanças) never rely on the
name alone. One line drawing per sub-theme, white inside the theme square: `t-<key>` in `ICONS` (`core/ui/icon.component.ts`),
`subIcon()` in `themes.ts`. Every shade is ≥3:1 against white. It appears where the square is already a door or a label:
`.theme-chip` on vote/initiative/law rows (the chip keeps the theme's colour and name; the symbol is the committee's sub-theme), the
sub-theme tabs on a theme page, and the sub-theme options of `vp-theme-pick`. 16px (18px in a dropdown) on phone and PC alike, never
smaller: below that the line drawing stops reading. Parties stay circles without symbols; "Sem tema" has none.

A sub-theme with no area has no budget and no ministry, so its Orçamento and Contratos say so ("O Orçamento não separa este
assunto") instead of showing an empty bar. Open question for the user: link Agricultura e Mar to `agricultura` and Negócios
Estrangeiros to `externos` by name in `AREA_MINISTRIES`' sibling list; until decided, they stay unlinked.

### 4.5 Section tints (navigation and amounts)

| Section | Tint | Band |
|---|---|---|
| Parlamento | `#87673C` | `#F8F5EF` |
| Finanças | `#2B568B` | `#F1F4F9` |
| Influência | `#5F5168` | `#F6F4F7` |
| Início, Acompanhar, Seguidos, Sobre, Procurar | `--green` | — |

The tints are greyed on purpose, so they recall no theme and no party. **No section takes the site green** (§1 rule 5: green is
"you can click this"). Parlamento wore it until 31-10-2026, so on its strip the chosen card and a hover looked the same; it now
has a greyed steel blue like the other two (user's decision). Finanças moved from a greyed brown (`#6B5D49`) to ink blue `#2B568B` on 31-10-2026 (user's decision, docs/design-cor-financas.html): 7.5:1 on white, ΔE ≥ 16.9 from every theme, party, vote, awarding and section colour; Parlamento then moved from that slate (too close to the new blue) to a light bronze, `#87673C` (user's decision, docs/design-cor-parlamento.html): 5.2:1 on white, ΔE ≥ 17 from every other colour, 37+ from the plum and the blue. The three sections now read warm, cool and violet. Checked with the WCAG formula and ΔE76: 5.2:1 on white, and ≥11.7
from every theme, party, section and awarding colour, the same margin Influência keeps from the slate theme (11.6). Every
behaviour below reads `--sec` from `core/site/sections.ts`, so all three sections hover, choose and focus the same way. They appear
in exactly five places:
1. **The menu sheet** (§6.3, Acompanhar's columns): the symbol before each section and screen. Since 31-10-2026 the sections are no longer in the
   header menu or the tab bar, so neither carries a tint any more: their chosen item is the site green.
2. **The section landing pages and `/acompanhar`:** the symbol and the hover ring of each card (`--sec`).
3. **The screen strip** (`vp-section-nav`): the band behind it, the chosen card's border and name, and the symbols.
4. **Hub cards:** the symbol before each screen's name.
5. **Amount bars** (since 31-10-2026, user's decision): inside a section, a bar that only says *how much* is in the tint, set as `--amount` on `<main>` by `app.component.ts`. Green-sage looked like "a favor" next to `--pos-f`, and green and red must keep meaning good/bad, agreed/rejected. The highlighted bar (this week, the chosen one) is `--amount-strong`. Influência's bars use a lighter plum, `#7E6491` (5.1:1 on white): its tint `#5F5168` is only ΔE 22 from `--ext` (`#3E4A44`, "Parlamentos e embaixadas") in the Audições chart, both near-grey; the lighter shade is ΔE 38. Each section's amount colour is `amount` in `core/site/sections.ts`. A bar that says a result (done, approved, "ok") keeps `--green-2`/`--pos-f`; a party, theme, area or type keeps its own colour.

**Never on a result, a party, a theme or a type, and never on the home page** (its three doors stay plain: user's decision, 29-10-2026).
On a Finanças page an amount bar is `#2B568B`; anything coloured by §4.4 or §4.7 keeps that colour. Hover stays the site green even inside a tinted strip.

### 4.6 Scaling: adding or changing a colour

- **A new hue only for a new system**, with an official classification behind it (as COFOG is for themes). Write the system here
  first: what it means, where it is used, and where it is never used.
- **Limits:** at most 6 hues per system, and at most 2 shades per hue. Past that, readers stop telling them apart, so group instead.
- **Contrast:** a bar or dot must be ≥3:1 on white, and text ≥4.5:1. Check with `node` and the WCAG formula (the session's
  `contrast.mjs`). One exception: a residual grey that is always named in words ("Sem tema", "Todos os outros").
- **Never mix:**
  - themes and parties never share a chart;
  - a section tint appears in a chart only as an amount (`--amount`), never beside a result colour it could be read as;
  - vote colours are for votes only.
- **R16 stays:** a named company or body is never coloured, scored or ranked by a rate.
- **Code:** a system's colours live in one TS file (`party-colors.ts`, `themes.ts`) or in `:root` tokens, with its rule text
  exported beside them. Components read them and never hold hex.
- **Changing a value:** change it here and in its one file, and the site follows.
- **Colour alone must say which family.** A reader who sees only the colour must know *which question* it answers (how much?
  about what? who is it? how was it voted?); the label then names the exact value. So a new family must sit apart from every
  colour already in use: CIELAB ΔE ≥ 14 to the nearest existing colour, measured with `node` (the check of 29-10-2026 is in
  §4.7). Within a family, hue = the family, shade = the value.
- **Shape says the family too: a party is a circle, a theme or a type is a square** (2px radius), in tags, dots, markers and
  keys. A vote card shows a theme square in its top line and party circles in its columns; some pairs are close in hue (CDS-PP blue
  and Educação, ΔE 8), so the shape keeps them apart.
- **Light grey always means "none or other"**: Sem tema, Outro and Abstenção are one token, `--none` (`#C2C8C4`), one meaning (the
  residual), always named in words; never a value of its own.
- **Colour-blind check.** The ΔE ≥ 14 rule is for normal vision; inside one system every pair must also keep ΔE ≥ 10 under a
  deuteranopia simulation (Machado 1.0). Checked 30-10-2026: parties, themes (Economia `#9C7629` vs Ambiente `#616200` are told
  apart by lightness, not hue) and the ways of awarding pass; known weak pairs are listed in the 30-10-2026 audit below.
- **Greys are three tokens, never new hex.** A fourth grey is a bug; a real category is never grey (that is why Estado e finanças is a
  dusty taupe, not slate: a grey theme read as "no theme").
- **Every coloured chart has its names beside it:** the label of the mark itself (Orçamento's rows), or a key under it (`.mv-key`
  on a card, `MiniViz.key`; the same short line on a screen).

**Audit of 30-10-2026** (`node tools/check-colours.mjs` keeps it from drifting: it fails on a retired value or a hex a token already owns). Changed: vote green `#4E783D` (one value for tokens, cards and the explainer), sage `--green-2` `#669467`, teal-green `--kind-0` `#1F5C48`, one `--none` grey, `--rest #8B958E` (≥3:1), parties PSD `#E57001`, IL `#169BCD`, L `#7C9C00`, JPP `#1A9479`, PS `#C03D96`, PAN `#405112`, PCP `#C4121A`, themes Ambiente `#616200` and Estado `#AB836E`. Known and accepted: Educação `#2F6E8F` vs Segurança light `#6A7AAE` is ΔE 9.9 under deuteranopia (a theme square beside its name always says which); the Influência tint is ΔE 11.6 from Segurança (navigation only); `--warn` and `--kind-2` are both brick on purpose ("look twice"); the org teals and violets are shades of one family, ΔE 12–13 apart.

### 4.7 Types of organisation (who is it)

Two hue families, so a type can never be read as a theme or a party: **petrol-teal = a public body, violet = private and civil
society**; the shade says which kind. Code: `core/site/org-types.ts` (`ORG_TYPES`, `sioeType()`, `euType()`, `orgColor()`,
`orgTypeKey()`, `ORG_GREY`, `ORG_TYPE_RULE`).

| Type | Colour | From SIOE (entidades `types`) | From the EU register (`category`) |
|---|---|---|---|
| Estado e organismos públicos | `#07595E` | `est` Administração central e regional, `saude` | Other organisations, public or mixed entities |
| Autarquias | `#3E7677` | `mun` Administração local, `fre` Freguesia | Associations and networks of public authorities |
| Empresas públicas | `#679491` | `emp` Setor empresarial público | — |
| Empresas e outros privados | `#76377A` | `out` Fora do SIOE | Companies & groups, Professional consultancies, Law firms |
| Associações e sindicatos | `#8C5A9D` | — | Trade and business associations, Trade unions and professional associations |
| ONG, academia e think tanks | `#A27CBF` | — | NGOs, Academic institutions, Think tanks, Churches and religious communities |
| *Sem tipo* | `#C2C8C4` | no type (a supplier, or a build without SIOE) | an unknown category |

**Rules.**
- **The official SIOE type belongs to a public buyer only.** A supplier has no type and gets **no marker**: "not in SIOE" is not
  known for a seller, so nothing is invented. "Fora do SIOE" (a buyer outside the public sector's register: REN, Portgas…) is
  private.
- Contrast: every type colour is ≥3:1 on white (`#679491` 3.2, `#A27CBF` 3.7, the rest above 4.2).
- Distance (ΔE to the nearest colour already in use, 29-10-2026): the teals 14–20 from the Educação blues, the violets 20–24 from
  the Influência tint (navigation only, never beside data). Side by side they never read alike; that is why the family is two hues
  and not six.
- Readers see `ORG_TYPE_RULE` where these colours appear.

### 4.8 The colour map: what every card and screen is coloured by

The decision of 29-10-2026 (mock `docs/design-cores-4.html`): every card whose data has an official classification is coloured
by it; a card without one stays plain, because colour there would mean nothing.

| Where | Coloured by | The mark |
|---|---|---|
| Partidos, Deputados (hub + screens) | party | seat bar, dots, tags |
| Votações card | theme of each committee | columns grouped by theme, `.mv-key` |
| Every list with a committee (Votações, Iniciativas, Audições, Leis) | theme of the competent committee | **`vp-theme-chip`, the one label** (`core/ui/theme-chip.component.ts`, mock `design-tema-etiqueta.html` A + D, 31-10-2026): the `.theme-chip` (tint + square or sub-theme symbol + theme name) and the committee's short name as a second part in the same outline. A narrow column or a phone keeps the theme and drops the committee (`--tc-com-display: none; --tc-duo: 0`). A row that is itself a button (Leis) shows it without the link. The colour-key dots of charts and calendars are not labels and stay; without a committee "Ainda sem comissão" (still on its way) or "Sem comissão" (ended without one). The party chips below stay the chart. Chosen over an edge or a tinted column (mock `design-cores-5.html`, 29-10-2026) |
| Iniciativas card | theme of each law's committee | `.theme-chip` beside each title (summary.json `recentlyApproved[].theme`, added by tools/summary.mjs 29-10-2026) |
| Orçamento (card + screen + flow) | theme, one shade per area | bar fill; the ink tick is what was spent |
| Contratos card, Contratos › Ministérios | theme of the ministry's area | bar fill, `.mv-key` |
| Entidades card | type of the public buyer | the three that bought most, bar fill, `.mv-key` |
| Entidades list | type of the public buyer | a square marker before the name; suppliers have none |
| Entity page (/entidade) | type of the buyer; way of awarding | a square before the SIOE type in the head. Its own rates (sem concurso %) stay uncoloured: a named body (R16) |
| Law and vote pages, party/deputy/home/search lists | theme | the same `.theme-chip` as the Votações and Iniciativas lists (on by default in `vp-list-row`) |
| Contratos › Categorias | look twice, on the alert lenses | the map and the list bars turn brick (sem concurso, um só concorrente, poucas empresas, mais caro depois, abaixo dos 20 mil); value and growth stay green. CPV categories have no theme |
| Contratos › Municípios, Deputados, Partidos | — / party | Municípios plain (named bodies, no category); Deputados and Partidos in party colours |
| Concorrência card and page | look twice (`--warn`) | bar fill of a rate; the alert part of a split column (sem concurso, um só concorrente, logo abaixo do valor) and its legend; the 20 000 € wall's column |
| Oportunidades card | way of awarding (`--kind-0..3`) | stacked columns, `.mv-key` |
| Oportunidades list | way of awarding only | the existing dot. **No buyer type**: a teal Estado square beside the dark-green Concurso dot read alike in one row, and nearly every buyer is Estado (mock, 29-10-2026) |
| Leis card | theme of the law's first committee | three themes with most laws in force |
| Em discussão card | theme of the consultation's committee | bar fill (days left), `.mv-key` |
| Leis and Em discussão lists | theme | `vp-theme-chip` on each row (§7.3) |
| Audições card | theme of the committees that heard each one | bar split by theme, `.mv-key` |
| Audições lists | theme of the committee | `vp-theme-chip` on each row (§7.3); "Por comissão" with its `Ver` switch |
| Registo UE (card + screen) | type (the EU category) | bar fill, key |
| Lei do lobby card, home page | — | plain |

## 5. Symbols

`core/ui/icon.component.ts`: `ICONS` + `<vp-icon name="…">`. The set was chosen on 29-10-2026 ("Linha").

- **Grid:** 24 × 24. **Stroke:** 1.7 (`--icon-stroke` changes it locally; the chosen tab uses 1.9). Round caps and joins, no fill.
  The 12 dots of Registo UE are the only filled parts.
- **Shapes:** plain geometry, 2–3 primitives (`sh` closed shape, `ln` open line, `ct` mark inside a shape, `pt` dot).
- **Keys** are the section and screen keys of `core/site/sections.ts`:
  - sections: `inicio parlamento financas influencia procurar`;
  - the two branches and their pages (31-10-2026): `acompanhar` (a square cut in four: everything to follow), `vota-tu` (a tick into a
    ballot box), `temas` (a tag), `seguir` (a bell: what is new in what you follow);
  - Parlamento: `partidos deputados votacoes iniciativas`;
  - Finanças: `orcamento contratos entidades concorrencia oportunidades`;
  - Influência: `leis em-discussao audicoes registo-ue lei-do-lobby`.
- **Colour:** `currentColor`, so a symbol takes its link's colour or the section tint.
- **Always beside a name**, or inside a link whose name is in the page for screen readers (the strip's unnamed symbols keep
  their name in a visually hidden span). Decorative symbols are `aria-hidden`.
- **Only in navigation, and the key numbers.** Symbols mark sections and screens: tab bar, strip, hub cards. They are never used in buttons or labels
  (Design rule 7: no icon glyphs). The magnifier (search), the (i) and the `s-*` symbols of the key-number strip (§7.4) are the only other drawn icons. The `s-*`
  set is generic (people, date, clock, place, money, vote, tick, cross, document…): it says WHAT KIND of number a cell is, never a section, so it never repeats a
  navigation symbol. Muted, never green (green means "click this").
- **Adding one:** a new screen in `sections.ts` gets a new key in `ICONS`, drawn on the same grid with at most 3 pieces.
  Mock it next to its neighbours at 20px before shipping.

## 6. Navigation and page structure

### 6.1 The map

The site has three data sections and one game. Source of truth: `core/site/sections.ts` (labels, notes, questions, tints, and which
addresses light which screen).

| Section | Landing | Screens |
|---|---|---|
| **Acompanhar** (branch) | `/acompanhar` | the three sections below · Temas · Seguidos |
| Parlamento | `/parlamento` | Partidos · Deputados · Votações · Iniciativas · Governo (03-12-2026: `/governo`, `/ministro/:slug`) |
| Finanças | `/financas` | Orçamento · Contratos · Entidades · Concorrência · Oportunidades (+ Seguidos, a link beside the strip) |
| Influência | `/influencia` | Leis publicadas · Em discussão · Audições · Registo UE · Lei do lobby |
| **Vota tu** (branch) | `/vota-tu` | the doors: O teu percurso, O que defendem (a tool, not a game), the games, Antes de decidir, O que guardaste (§13.1); on PC its menu entry opens its own panel (§6.3) |
| **Temas** | `/temas` | one page per theme (`/tema/:key`), whose nine screens are the existing screens filtered by it (§6.6) |

**Two branches (31-10-2026, `docs/design-nav-dois-ramos.html` option A).** The site does two jobs, and the menu says so:
**Acompanhar** (`/acompanhar`) holds everything to follow: Parlamento, Finanças, Influência, Temas and Seguidos (alerts and
subscriptions will grow here). **Vota tu!** is the other branch: it helps a reader decide, it is always free and needs no sign-up,
and every answer in it links back to the real votes in Acompanhar. Início stays as it is (user's decision). Acompanhar is a
landing page like `/parlamento`: one card per section, and its menu entry lights up on every page of the three sections and of
Temas.

Início, Procurar and Sobre sit outside the sections. Temas is not a fourth data section: it holds no data of its own, only the
other sections seen through one filter. **An address is never removed once it may have been shared.** Old
addresses redirect to the screen, tab or open row that replaced them.

### 6.2 Navigation by device

| Where | Phone (≤560 / ≤720px) | PC |
|---|---|---|
| Sections | Bottom tab bar: 5 symbols with names (Início · Acompanhar · **Vota tu!** · Seguidos · Procurar); no header at the top; the chosen one in a filled square (green: the sections live one level down, in the strip and on `/acompanhar`). **Vota tu! is the raised round button in the middle** (§10). Procurar still opens with the six themes above the search field; a theme page lights Acompanhar | Header (23-12-2026, option D): brand · the search box · **«Vota tu!»** (the one filled button) · «Menu», which opens one sheet with everything: Vota tu first, then every section and its screens, so no screen is further than two clicks (§6.3). Up to 920px the search box is the magnifier and Menu the three bars. The green/red flag line sits under the current page's button (brand). Sobre lives in the footer |
| Screens of a section | A slim band in the section's tint: "‹ Section", then one row of symbols; **only the chosen screen is named** | The same strip as cards: symbol + name + a few-word note + count; the chosen card in the tint, on the band |
| Page title | Hidden (screen readers keep it): the strip already names the screen (`fin-head`, `parliament-tabs`) | Visible: name, question, lede |
| Section landing | `.hub-cards.brief`: symbol in the tint + name + the screen's one-line `about`; no number, no chart | `.hub-cards`: symbol in the tint + name + one number + a small chart |
| Acompanhar landing | The map (23-12-2026, owner: «we need a better menu here»; the number cards repeated the home and named no screen): one card per section, its symbol in a filled circle and its name on its `--band`, then every screen as a line; on a phone two screens to a row, name only | Four cards side by side (Parlamento · Finanças · Influência · Temas), each screen with its symbol in the tint and its `note`; Temas lists the six themes with their squares; Seguidos one line under them. No numbers: they are on the home and the section landings |
| Home «Vê o país em pormenor» | `.lay-home` in home-layers (never `.ask`: that is the global accordion row, whose bottom rule drew a line under the «Acompanhar ›» button) (07-12-2026, option A of docs/prototipos/home-pormenor-2026-12-07.html): each card in its section's soft colour (`--band`), the symbol in a filled circle, a bigger number | /acompanhar is the map above |
| Back | One "‹ Step back" link, 44px tall | The whole trail: "Deputados › … › Ana › Rui" |
| Back, where it sits | On a page with the section's card band, the trail is the band's first line and replaces its "PARLAMENTO ›" line (same link); in a theme's band it replaces "TEMAS ›" the same way (on a phone the "‹ theme" line then gives way to it); with no band it stays loose above the page | Same |
| Search | The Procurar tab | The magnifier button opens `/procurar` (no field expanding in the header) |
| Sobre, sources | Footer: pages as one wrapped line, then "Fontes oficiais ›" | Footer: three columns, every official file listed with ↗ |

### 6.3 The app shell (`app.component.ts`)

- **The flag line.** A 5px strip on top of every page: 2/5 green and 3/5 red, the flag's real proportions. Its green part slides
  under the current page's button and previews the one under the pointer (`.6s`, `--ease-move`). While the menu sheet is open it
  stays under Menu, wherever the pointer is in the sheet, and goes back when it closes.
- **The masthead** is `position: fixed` inside a `.slot` that holds its height, so the shrink animation re-lays out the header
  only.
  - **On scroll it compacts:** "Relator.pt" folds to "R", the padding shrinks, and a shadow fades in (opacity on a
    pseudo-element, not `box-shadow`).
  - `--header-h` (the slim height) is published for sticky bars and anchors (`scroll-padding-top`).
- **The brand:** "Relator" in ink and ".pt" in green, then a small flag mark (18 × 6, the same 2/5 · 3/5).
- **The header row (PC), since 23-12-2026** (owner picked option D of `docs/prototipos/cabecalho-2026-12-23.html`: «Vota tu is what I
  want to push»; the old row, Início · Vota tu split button ▾ · Acompanhar ▾ · Seguidos in capitals, read as too much): brand · **the
  search box** (a link to `/procurar` drawn as a field, «Procura uma lei, um deputado, uma empresa») · **«Vota tu!»**, the one filled
  button (`.play`, the game's green, its ballot symbol, 16px bold) · **«Menu»** (three bars and the word, 44px outlined). Sentence case, no
  capitals. The flag line sits under «Vota tu!» on the Vota tu pages, under the search on Procurar, under Menu on every page of
  Acompanhar and Seguidos and while the menu is open; elsewhere it keeps its 2/5. Início is the brand. The slim header's «Acompanhar ›
  Orçamento» label and quick menu went with the Acompanhar button (the section strip already says where the reader is).
  - **The menu sheet** (`#site-menu`): a white sheet under the whole header row (the `.drop` shadow, drops in from 4px in .14s).
    **Vota tu first**, a band across it on `--green-soft`: every game, then the explainer, O que defendem, Posso votar? and As tuas
    respostas, four to a row, two lines each (name, then what you do in it and its minutes, from `catalogo.ts`; testers 04-12-2026:
    «Às cegas» says nothing alone). A game is a `?jogo=` link and also calls `VotaTuLobbyService.openGame`, so a game picked while the
    Vota tu page is open still switches. Under it, Acompanhar's four columns, Parlamento · Finanças · Influência · Temas: each column is
    its landing page (symbol in the section's tint, name in ink) and then its screens. Hover and the current line take that line's own
    colour: its section's tint, or for a theme its theme colour, with its square (user's decision, 31-10-2026; hover a faint fill, chosen
    a stronger one and bold). Foot: «Tudo em Acompanhar ›» and Seguidos. It closes on Escape (focus back on Menu), on a click outside,
    when focus leaves it, and on navigation.
  - Up to 920px: brand · magnifier (40px square) · «Vota tu!» · the three bars, on one row. The sheet opens inside the header, below the
    row: Vota tu two to a row, then the sections as two columns.
  - At ≤560 there is no header at the top (since 30-10-2026): Início stands for the brand and Vota tu! is a tab in the tab bar;
    `--header-h` is the top safe area, so sticky bars sit at the top edge.
- **No date at the top of the page** (23-12-2026): when an official source stops publishing for days, a date up there reads as
  Relator's own fault. When the data were collected is said once, in the footer («Dados recolhidos das fontes oficiais a …»).
  - Nothing sits above the page. When the last run published values the official files may have wrong, the footer's date gets one
    small (i) in ink, named "Sobre os dados", holding how to check a number and the note on the data (`vp-flags-notice`, no toggle of its own). No coloured alarm.
  - Every screen of a section reports the files it reads to `vp-checked` (the three hubs too: Parlamento, Influência, Finanças). The Finanças hub also prints one line with each source's own date, oldest first (`Contratos: ficheiro do Portal BASE de …`, `Concursos abertos: …`, `Orçamento: …`).
    It is closed by default, quiet, and grey (not yellow).
- **A failed load** shows one banner in the shell (`.load-error`: white, red left border, and a sentence saying what to do). The
  pages then stop saying "A carregar…".
- **The footer** sits on `--band`. Brand, the line "**Não é uma recomendação de voto.**", when the data was collected, the
  pages, and the official sources.

### 6.4 The section strip (`vp-section-nav`)

- It lives in the shell, not in the pages, so the chosen card **slides** from one screen to the next instead of the row
  redrawing.
- **PC:** a band in the section's tint holds equal cards. Each card has a symbol, a name (15px, green), and a note (12px; compact, 6px padding, owner 09-12-2026: the page's head leads) with
  a count.
- **≤720:** one row of 38px symbol buttons. Only the chosen one is named, and it stretches. Above it sits "‹ Section", linking to
  the landing page.
- **≤640:** the band runs edge to edge.
- Counts come only from files the screen already loads.
- **It shows on detail pages too** (`screenOf` in `sections.ts`): a party lights Partidos, an initiative Iniciativas, a company Entidades,
  so a reader always sees which screen they are in. Only an embed has none.
- Votações and Iniciativas carry the filters that mean the same on both (`carry`). `tema` and `sub` travel to every screen (§6.6).
- **Inside a theme** (`/tema/:key` and `/tema/:key/<screen>`, `themePathOf` in `sections.ts`) the strip is the theme's, on the
  neutral `--band`. First "TEMAS ›" (up to `/temas`) and **the six themes as cards**: the theme's square in place of a symbol, its
  one-word name, its sub-themes as the note; the chosen card is the site green (a theme colour is for data, never for navigation).
  A theme card keeps the screen (`/tema/ambiente/votacoes`) and drops the sub-theme. On a screen a second row follows:
  "‹ ■ <theme>" back to `/tema/:key`, then its nine screens (`THEME_STRIP`); each symbol keeps its section's tint.
  **≤720:** both rows scroll sideways; every theme chip keeps its name (six squares would be told apart by colour only).
  Mock: `docs/design-tema-menu.html` (A).
- The row's "more past the edge" state is the class `sn-more`, never `more`: `main .more` is the site's "Ver mais" button, and it
  centred an overflowing row, pushing the chosen card off the left edge (fixed 31-10-2026).

### 6.5 Page skeletons

**A section landing page** (`/parlamento`, `/financas`, `/influencia`) is `.hub`. It has:
- a `.hub-head` (title + one-line lede);
- `.hub-cards`: one big card per screen, each with a symbol and name, **one number**, a **small chart from real data**
  (`vp-mini-viz`, `.mv-*`, never decoration). On a phone (`.hub-cards.brief`) the number and chart go and the card is only
  its name and the screen's `about` line from `sections.ts`, saying plainly what the screen is;
- then `.hub-also`, one quiet line linking to the other sections.

The card grid: four cards sit 2 × 2, never three and one alone. Five cards sit two on top and three under them. Landing pages
stay **cards only**.

**A Finanças or Influência screen** (`.fin-page`) has the same parts in the same order, and never more:
1. `vp-fin-head`: the name, and the question from `sections.ts`. Tabs appear only when the screen has lists (`?lista=`).
2. `vp-stat-strip`: two or three key numbers: symbol + number + a few-word label + (i) beside the label.
3. **One chart**. Its form is the screen's own, its "how to read" sits behind *Como ler* ⓘ, and the filters that change it sit
   inside the chart section.
4. **`vp-filters`, the one filter bar of the site** (docs/ToDo/plano-filtros.md; the page says which filters it has, the component draws them), always in this order:
   the subject chips (if the screen has them) · one toolbar row, pinned under the header: search · **at most two primary filters** (`primary: true`: the ones most people use; each select's first option names it, «Todos os resultados», no label over it) · **«Mais filtros»** with a green count of the hidden ones that are on (a popover on a computer, every other filter with its name over it, grouped; with three filters or fewer all are in the bar and there is no button) · the order (one button «Mais recentes primeiro» on a dated list, «Ordenar: …» when there are more orders) ·
   the active filters as «Nome: valor ×» chips with «Limpar filtros» (only when something is on) · the `.hits` count, projected (`<p hits class="hits">`), plain text. A switched-off filter (the Tema where the files name no subject) is not in the bar: it is in «Mais filtros» disabled, with its reason. On a phone: search + «Filtros (n)» and the bottom sheet of §10.5, unchanged. The block is ≤ 140 px high with nothing on.
5. `.hits` ("**N** de M" and what narrowed them).
6. Rows that open in place (name + `.caret`; a name that leads to a page ends in `›`).
7. `details.fold` for what only some readers want.
8. `vp-fin-next`: the other screens, as their questions.
9. `.updated`: where the numbers come from.

**Orçamento (23-12-2026, owner: «why we dont have filters here?»)** opens on the newest year whose money is published, not on a budget voted with no money yet (the newer year stays in the switch). The year sits in the head; the theme moved into the areas' bar (search · Tema · Gasto: muito abaixo do ritmo / acima do aprovado · Ordenar: aprovado, % gasto, subida, nome; ?q ?gasto ?ordem). The amendments' bar is always in sight (it was only inside «Mostrar mais»), its filters in the address under their own keys (?propostas=1 ?pq ?pestado ?pquem ?ptipo ?pmes ?pvoto), and its Tema is the site's. The area page (/orcamento/area/:code) has an «Área» picker (the ten, with their squares) beside the years, and a month with no file keeps its row in words. Oportunidades' «Concursos abertos agora» has its own bar (?tq ?tvalor ?tmodelo ?tprazo ?tordem; category and theme are the page's).

Every block shows under every filter: an empty slice says so and never disappears. The only Finanças detail page is
`/entidade/:nif`.

**A Parlamento list screen** has the strip, then the key numbers, then the weekly chart (`.wk-*`), then the filter panel, then
`.items` rows grouped by month, then "Mostrar mais". Records that belong to the screen but not to its list sit after it as
`details.fold`, closed, untouched by the list's filters: Votações ends with "Moções e programa do Governo" and "Eleições e
composições de órgãos" (`vp-plenary`; under a theme they give way to one line, as they have no committee), Deputados with
"Respostas às perguntas dos deputados" (`vp-answers`: a plain table by recipient, alphabetical, numbers right-aligned, no bars
and no colour, so it never reads as a ranking; on a phone each row is the name over one line of numbers with their words).

**Governo** (`/governo`, 03-12-2026) is built as Deputados: the title, `vp-stat-strip` (ministries · questions answered · Government bills, with its `Fontes`), then the table as an `ol.orows` of `li[vp-orow]`: **the Prime Minister is the first row of the same list (07-12-2026): a full row with chevron, plain-text name (no page of his own), the same five columns (Audições «—»), opened = «Primeiro-Ministro, {government}.», his answers line and the Portal do Governo ↗; never sorted away from the top**, then **the filter bar** (23-12-2026: search a minister or ministry · Tema · «Com perguntas sem resposta», all in the address; the section note says «16 ministérios e o Primeiro-Ministro», no longer «17 áreas»), then one row per ministry, **A to Z by default; every column header is a button that sorts by it (click again reverses; 04-12-2026, owner request; no value sorts last)**: name (link to `/ministro/:slug`) + the shell's chevron, area · since; columns Perguntas · Respondidas · Sem resposta · Metade em · Audições (phone: the first three). Opened = the post, who held it before, the answers in one line, the three newest hearings (`.go-rows`), «Ver página completa ›» and the Portal do Governo ↗. **The minister page** is an L3 page (§7.9): head (trail Governo, kind = the post, name, Portal do Governo ↗), four facts (in office since · answered · open · hearings), sections Perguntas dos deputados (answered vs open bar, green and `--warn`, with its key), Audições no Parlamento (the Audições rows), Quem é (the Government's biography, unchanged), Antes, neste ministério, «Ligado a».

**The home, top to bottom** (04-12-2026, owner; prototype in `docs/prototipos/inicio-ordem-2026-12-04.html`): 1 **Vota tu**, titles only (owner, 04-12-2026: «less text, more message»): «Qual é o teu partido?» (owner: the site's global message), «Responde a 10 leis · 3 min» and, beside it, the outlined «Ver todos os jogos ›» (to `/vota-tu`), the small data line, then the vote card (date, plain title, «E tu, como votavas?», the three answers; no card text) and the seats (the «Últimas votações» ticker and the «Em palavras simples» line under the button left: the vote card carries the mark). 1b **«Quem te representa?»** (`vp-home-distrito`, 29-12-2026, plano-cofre-tres-partes.md 1a): one select «Onde votas» (kept on this device only, `relator.distrito.v1`, never sent), then the district's counted deputies as a small arch in the hemicycle's party order and colours (no legend: the party lines beside it name the colours), the count with its `vp-src`, one line per party (`.ptag` code · n, then the names, each to `/deputado/:id`), and one `.follow-btn` «Seguir os N» (kind `deputado`; all off again when all are followed). No intro, no explanation. 1c **«A seguir no Parlamento»** (`vp-home-agenda`, 29-12-2026, plano-cofre-tres-partes.md 2): the next 3 plenary sittings from the official agenda (`ordem-do-dia.json`), three columns on a PC, stacked on a phone; each a date block (weekday, day, month, hour), its debates as bold lines and its initiatives as `.ptag` author + title (to `/iniciativa/:id`, or parlamento.pt ↗ when the site has no page yet), 3 lines then «Mais N», and «Há votações» with a ballot mark when the agenda has a vote point. Nothing scheduled (a recess) = no block. 2 **«Queres perceber o Parlamento?»** (`vp-home-explainer`, kicker «Vota tu · antes de votares, ou depois»: the explainer is part of Vota tu, owner 04-12-2026; no «histórias» in the wording). 3 **Acompanhar · «Vê o país em pormenor»** (`vp-home-layers`: kicker «Acompanhar · para quem quer perceber o país», a line, «Acompanhar ›»; the three questions). 4 **Vota tu again** (`vp-home-votatu`, on `--green-soft`): «Ainda não sabes?» (the top already asks «Qual é o teu partido?»), no lede, O teu percurso as the big card, three games (name · minutes, the question, what you do), «Ver todos os jogos ›», and one quiet line «Também no Vota tu: O que defendem · Posso votar? · As tuas respostas». (Testers Pedro and Jessica, 04-12-2026, 7.5 and 7/10: the first version, six games and three cards under «Já respondeste às 10?», read as a repeated catalogue and spoke to someone who had not played yet.) Under the first-screen button, one quiet line: «Dados oficiais do Parlamento» (to `/sobre#fontes`) · «Não é uma recomendação de voto.» (Jessica: only the footer said it). Quem paga asks «Para onde vai o meu dinheiro, e a quem?» (Pedro, owner). 5 **«O Parlamento agora»**. The page says who each half is for: Vota tu for someone who will vote and does not know for whom, Acompanhar for whoever wants to understand the country.

**The home list «O Parlamento agora»** (`vp-home-now`, 03-12-2026): last on the home since 04-12-2026. `vp-switch` chips Tudo · Votações N · Abertas à tua opinião N · Aprovadas com PSD e CDS-PP contra N; the open consultations first (Em discussão rows), then the newest votes (Votações rows); 6 rows, «Mostrar mais 6» in place, then «Ver todas as votações ›». No question to the reader: it reports, the hook is in the row (`.lhook`) and «Na prática» in the opened row.

**A detail page** (party, deputy, vote, initiative, entity) has the trail back, the identity, the key facts (`vp-stat-strip`),
then sections (`.section-head`) of blocks without boxes: a small heading over a thin rule, two side by side on a wide screen.
The five pages the seven lists open (vote, initiative, hearing, audience, EU organisation) are **L3 pages** and share one
skeleton built from `shared/l3/` (§7.9).

**Every page leads on.** A screen ends by linking to the screen that answers the next question (`.hub-also`, `.go`). Every
filter that changes what a page shows is in its address.

**A theme page** (`/tema/:key`) is a landing page (cards only), in this order: the trail ("Temas › Saúde e social"), the
identity (theme square + name; «Seguir» in the head's actions since 24-12-2026, `vp-follow`, the same pill as on a party, law,
company or body page), the sub-theme tabs (`vp-tabs`, each with its shade square; "Tudo" first; on a
phone, pills that slide), the **Agora** band (`.now`: at most three rows by a fixed rule: open consultations by end date,
then laws approved in the final vote, then what is in committee detail), then three groups (Parlamento · Influência · Finanças,
the section symbol in its tint as the group label) of three `.hub-card`s each. On a phone the cards sit two to a row and the
third of a group runs the full width.

### 6.6 Themes: one filter across the whole site

A theme is **a saved filter with a name and a colour**: its committees, budget areas and ministries (§4.4). Nothing is copied
per theme; every vote, law and contract lives once, and a theme is a view of it. Mock: `docs/design-tema-subtemas.html` (A).

- **The address** is the same on every screen: `?tema=<theme key>` and, optionally, `&sub=<sub-theme key>` (`?tema=social&sub=saude`).
  Old addresses keep working: `?tema=<committee id>` (Votações, Iniciativas) and `?comissao=<code>` (Leis, Em discussão, Audições)
  are read as the sub-theme that holds that committee.
- **The control** is `vp-theme-pick` (§7.2), in every filter bar and every phone filter sheet, always with the same options:
  "Todos os temas", the six themes, and under the chosen theme its sub-themes, each with its square.
- **It travels.** Moving between screens keeps `tema` and `sub` (the strip's `carry`, §6.4), so a reader who chose Saúde stays in
  Saúde from Votações to Leis to Orçamento until they clear it.
- **Inside a theme page** the nine cards open `/tema/:key/:screen`: the existing screen component with the theme fixed. The top
  stays the theme (the theme strip of §6.4: the six themes, then the theme's nine screens, in place of the section strip), and the list shows
  "Só Saúde e social ✕" over its hits.
- **The ways out**, each with one meaning: "‹ Saúde e social" or "Temas" in the trail goes up inside the theme; the ✕ on the
  chip leaves the theme and keeps the screen and its other filters (`/votacoes?…`); the menu or the tab bar leaves altogether.
- **The ways in:** Temas in the PC menu, the theme list in Procurar on a phone, and **every theme square on the site is a door**:
  a `.theme-chip`, a key entry (`.mv-key`), an Orçamento area row and a ministry bar link to their theme (an opened Orçamento
  row says "Ver o tema … ›").
- **Only the theme** (user's decision, 29-10-2026). Under a theme nothing from another theme is shown, not even greyed: lists,
  charts, flows, keys and totals keep only the theme's rows, and a chart's scale is the theme's own. A block that cannot say
  which theme its numbers belong to (Oportunidades' market charts and totals) is not shown, with one line saying why.
- **A list's own residual option** sits after the themes in the same control: Votações and Iniciativas "Sem comissão"
  (`?tema=none`), Leis, Em discussão and Audições "Outras comissões" (`?tema=outras`: committees with no theme, inquiries,
  working groups). Its chip reads "Só outras comissões ✕" with the residual grey.
- **A screen that cannot be filtered says so.** The control is there, switched off, with one line: "Os ficheiros oficiais não
  dizem o assunto." Nothing is guessed (§4.4 "Nothing else has a theme").

| Screen | Filters by theme? | Through |
|---|---|---|
| Votações, Iniciativas, Leis, Em discussão, Audições | yes | the competent committee |
| Partido, Deputado pages (their lists) | yes | the same committees |
| Orçamento | yes | the theme's budget areas only; its amendments by the committee that voted each (23-12-2026: they showed every theme) |
| Governo | yes | the ministry's budget area (`AREA_MINISTRIES`); the Prime Minister and ministries with no area drop out under a theme |
| Contratos › Ministérios | yes | the ministries of the theme's areas (`AREA_MINISTRIES`) |
| Entidades (public buyers), Oportunidades | yes | buyer NIF → ministry (SIOE, `tutelas.json` `buyers`) → theme |
| Seguidos, Procurar | yes | each item's own theme |
| Vota tu | yes | themes and sub-themes in place of committees |
| Partidos, Entidades (suppliers), Concorrência | later | needs a per-theme run in the pipeline |
| Deputados list, Registo UE, Lei do lobby, Contratos › Categorias and Municípios | no, said on screen | no official link to a subject |
| Início | — | stays plain; it shows the themes, it does not filter |

**Changing a theme** is one edit in `core/site/themes.ts` (and its mirror in the pipeline): every page, filter, card, count and colour
follows on the next build. "Seguir" stores the theme key, so a follower follows the new rule. A key that may have been shared
is never removed: a renamed or merged theme redirects.

## 7. Components

Every class below is in `styles.css` unless a component is named. **Use these.** A new kind of element gets its class there
and a row here. The catalogue of every shared element, where it lives and its guard is §7.0.

### 7.0 The library

New shared UI lives in `web/src/app/shared/ui/` (barrel `index.ts`, which also re-exports the older pieces where they are);
formatters in `web/src/app/core/format/`; the look stays in `styles.css`. Guards: one file per piece in `tools/standards/`.
State «planned» until the phase lands, then «built DD-MM-YYYY».

| Element | Component / class | Lives in | Where used | Where never | Guard |
|---|---|---|---|---|---|
| Dates | `core/format/date.ts`: `dateNum` (DD-MM-YYYY), `dateShort` (chart ticks, phone rows), `dateLong` (sentences) | `core/format/` | every date on screen | a private formatter, `split('-').reverse()` | built 07-12-2026: `standards/format.mjs` (the whole of `features/vota-tu/` too, since 07-12-2026) |
| Money | `core/format/money.ts`: `eurShort`, `eurMillions`, `eurFull`, `eurRange`, `eurDeclared` | `core/format/` | every amount | a private «M€» helper, «M €» | built 07-12-2026: `standards/format.mjs` |
| Numbers | `core/format/number.ts`: `nf`, `dec`, `pct*`, `signed`, `plural` | `core/format/` | thousands, percentages, signs, plurals | a local `nf`/`pct`, `toLocaleString('pt-PT')` | built 07-12-2026: `standards/format.mjs` |
| Source chip | `vp-src` «Fontes» (always that word, D4) | `core/provenance/source-chip.component.ts` | the heading's `[src]` (`vp-section-head`), the L3 head, a card foot, or alone in `<p class="strip-src">` under a strip / a count line / a block | a `.hits` line, a sentence, a strip cell, a list row; a page footer says «Dados: …» | built 07-12-2026: `standards/sources.mjs` |
| Row number | `RowNum` + `ROW_WORDS` | `shared/list-row/row-num.ts` | the number slot of a list row | free unit words, `days`/`people` kinds | built 07-12-2026: `standards/row.mjs` |
| More | `vp-more` | `shared/ui/more.component.ts` | every «Mostrar mais / Ver todas / menos» | a hand-written button or typed words | built 07-12-2026: `standards/more.mjs` |
| Section head | `vp-section-head` (`title`, `id`, `note`, `[info]`, `[tools]`, `src`, `level`) | `shared/ui/section-head.component.ts` | every section heading: title · small qualifier · (i) | tools · «Fontes» | a hand-written `.section-head`; the year in the title | built 07-12-2026: `standards/sources.mjs` |
| Stat strip | `vp-stat-strip` (`cells: StatCell[]`: `n`, `label`, `icon`, `info`, `sub`, `text`, `tone`, `note`, `to`, `term`, `go`; no `src`: the section head after it carries «Fontes») | `shared/ui/stat-strip.component.ts` | every row of 2 to 4 numbers: the L3 pages' key facts, the Finanças / Influência / Barómetro key numbers, Deputados, Partido, Orçamento's amendments, the Concorrência figures | a hand-built `.strip`, `<vp-l3-facts>` / `<vp-fin-counts>` (deleted), a strip rule in a component, a source chip as a cell | built 07-12-2026: `standards/strip.mjs` (Governo's `.strip.counts` is the one allowance, F10 moves it) |
| Count tiles | `.wk-tiles` / `.wk-tile` | `styles.css` | filters-as-counts on a list screen: a `button` or `a` that opens a list | uneven tiles, a tile that is a `div`/`span` | built 07-12-2026: equal columns (a PC grid of 160–220 px; a phone two to a row, three if exactly three); `standards/strip.mjs` |
| Tabs | `vp-tabs` (`tabs: VpTab[]`: `key`, `label`, `note`, `count`, `square`, `icon`, `link`/`query`/`fragment` for address tabs or none for button tabs with `(picked)`; `active`, `label`, `merge`) | `shared/ui/tabs.component.ts` (`.vp-tabs` in `styles.css`) | tabs that switch WHICH dataset or section a screen shows: Contratos, Audições/Audiências (through `vp-fin-head`), Sobre, tema sub-themes, deputy list groups, defendem topics, party pair votes | a `.view-tabs` / `.fin-tabs` row, `role="tab"`, a `vp-switch` for a different dataset (and `vp-tabs` for a different look of the same data) | built 07-12-2026: `standards/tabs.mjs` |
| Selector | `vp-switch` (`options`, `value`, `label`, `phone?`; no `wide`/`caption`) | `shared/switch.component.ts` | every choice between views, a measure, a year, a sort order | a hand-built `.choice` row, a bare `<select>`, `wide=`/`caption=` | built 07-12-2026: `standards/selectors.mjs` |
| L3 head | `vp-l3-head` | `shared/l3/l3-head.component.ts` | every detail page, **the deputy and party pages included**: trail · h1 · `[chips]` · actions in a fixed order (`out` official pages ↗, at most 2 · «Copiar ligação» · `[acts]`, at most one, e.g. «Seguir» · «Fontes» on the right) | an own `header.head` / `h1`; «Seguir» or a `vp-switch` in `[chips]`; a head with no `[src]`; a `[path]` without the leading «/» | built 07-12-2026: `standards/l3.mjs` |
| Row that opens | `li[vp-orow]` + `vp-orow-name` | `shared/orow/` | every row that opens, tables too | a `.toggle` button, a `.row-btn`, a `.stats-row`, a `span.caret` | built 07-12-2026 (Governo with the Prime Minister, Deputados, Partido: phases, approved, Como vota and Com quem vota rows) · `tools/standards/rows.mjs` |
| Bar in a row | `.bar-track` | `styles.css` | name · bar · value rows | `.hbar-track`, `.rank-bar`, `.trk`, `.emp-bar` | built 07-12-2026: `standards/row.mjs` |
| Game entry | `entry(S, EntrySpec)` + `entryStatus()` + `entryCta()` + the pickers (`entry-pickers.ts`) and openings (`entry-scenes.ts`) | `features/vota-tu/vota-tu-entry.ts` | the first screen of the six games, one shell, one fixed set of pickers per game (rebuilt 09-12-2026, plan `ToDo/plano-abertura-jogos.md`; see §13.1 «A abertura dos jogos»): Rápido e simples, Faz maioria, Dizem e fazem?, Às cegas, Linhas vermelhas, A dois; O teu percurso (act 1) draws its picker through `fieldBlock()` and the same status line (**explicit exception, 07-12-2026**: it is its own multi-act journey with its own picker and a different entry layout, no «Com quem jogas?» block; do not move it onto `entry()`); Posso votar? takes only the strip (no «Recomeçar») while loading | a per-game hint, title block or picker call | `tools/standards/vota-tu.mjs` |
| Filter bar | `vp-filters` | `shared/filters/` | every list screen | a hand-built filter row | built |
| List row | `vp-list-row` | `shared/list-row/` | the five initiative and vote lists | | built |
| Go row | `.go-row` | `styles.css` | links to another screen | | built |
| Info | `vp-info` | `core/ui/info.component.ts` | the (i) next to a term or heading | | built |
| Theme chip | `vp-theme-chip` | `core/ui/theme-chip.component.ts` | a theme on a row or head | | built |
| Org chip | `vp-org-chip` | `core/ui/org-chip.component.ts` | an organisation on a row or head | | built |
| Copy link | `vp-copy-link` | `shared/copy-link.component.ts` | L3 heads | | built |
| Checked tag | `vp-checked` | `core/provenance/checked-tag.component.ts` | where a check date is shown | | built |

### 7.1 Section heading and notes

| Class | What | Rule |
|---|---|---|
| `.section-head` (drawn only by `vp-section-head`) | the title (`h2`, or `h3` for `level="3"`), a `--line-strong` rule under it. Slots left to right: title · `note` (muted `small`: year, scope, count; never in the title) · the (i) (`<vp-info>`) | `[tools]` (the section's own chooser) · «Fontes» (`src`, one merged receipt per section). A phone drops a chooser under the title; «Fontes» alone stays on the title line | No glossary term inside a heading. The detail page's index reads `section .section-head h2[id]`, so give `id`. |
| `.section-note` | one line under a heading saying what the section counts | 14px, muted, max 70ch |
| `.hint` | a caveat (Finanças) | 13px, muted. A caveat is never a yellow box. |
| `.updated` | the last line of a screen: where the numbers come from | 13px, muted, the link green |

### 7.2 Choosing

| Class / component | Use for | PC | Phone |
|---|---|---|---|
| `.choice` | picking one of a few options (a party, "Ordenar por") | 34px outlined buttons, radius 6; the chosen one `.on` | rounded pills (999), 38px |
| `vp-switch` | switching **what a section shows** (a view, a measure, a year, a subset with counts) or **sorting a list** | — (no `wide`, no `caption`: the screen never picks the look) | **one rule, PC and phone alike (D3, 07-12-2026):** up to **4** short choices (≤ 14 characters, no counts, no colours) → a segmented control (`.segctl`): on a PC at its own width with the muted `label` before it, on a phone the full width; otherwise a dropdown: on a PC a `vp-pick` with the `label` before it, on a phone one picker row (`.seg-pick`: what it switches, small, over the current choice) that opens a bottom sheet (`.seg-sheet`). `phone="segment"|"sheet"` forces one of the two for both sizes. Two switches in one section → `.sw-row` (side by side on a PC; two half-width pickers on a phone, both `phone="sheet"`). Never tabs, chips, pills that wrap, a row cut at the edge, or a bare `<select>` |
| `vp-pick` (`.drop-btn` + `.drop`) | the site's dropdown | — | a full-width button with the current choice and a green chevron; the menu drops under it, 5½ rows then scrolls, and opening centres the chosen option |
| `select`, `input[type=search\|text]` | form fields, styled **once** | 44px, radius 6, green chevron, the clickable rule on hover and focus; `appearance: base-select` gives the site's own list where supported | the same, 48px / 16px font inside a sheet |
| `input[type=checkbox]` | ticks | 20 × 20, `accent-color: --green` | |
| `vp-theme-pick` | the theme filter, on every screen (§6.6) | a `vp-pick` whose options lead with the theme's square: "Todos os temas", the six themes, then the chosen theme's sub-themes indented; writes `tema` and `sub` to the address. Switched off on a screen with no theme, with its one line | the same, full width in the filter sheet |
| `.theme-active` | the "Só Saúde e social ✕" chip over a filtered list | square + name on `--green-soft`, the ✕ removes `tema` and `sub` and keeps every other filter | the same, first in the hits line |

Moving between **screens** is never a tab: it is the strip (§6.4). A section's own chooser, and a list's sort order, is always `vp-switch`; a hand-built `.choice` row or a bare `<select>` is drift (`tools/standards/selectors.mjs` fails the check). `.choice` stays only for the filters inside a filter bar (its sheet on a phone) and in the Vota tu / O que defendem games. **The tabs rule (07-12-2026):** tabs that switch **which dataset or section** a screen shows (each tab has its own content: Contratos' Ministérios · Categorias · Municípios, Audições · Audiências, Sobre, a theme's sub-themes, a deputy's list groups, «Assunto» on O que defendem, «Votaram diferente · Mesmo sentido» on a party pair) are `vp-tabs`, the one underline look. A choice that only changes **how the same data is drawn** (Resultado / Tipo, a measure, a sort) is `vp-switch`. Never both for the same job, never a hand-built tab row (`tools/standards/tabs.mjs`).

### 7.3 Lists

| Class | What | Rule |
|---|---|---|
| `.items` | **retired as a list row (09-12-2026).** Every list of votes, initiatives, laws, hearings, contracts or deputy activity is a `vp-list-row` (next row). Orçamento's amendments too, since 23-12-2026 (`amendment-row.ts`): no list keeps its own row | — |
| `.lhook` (kicker, `ListRow.kicker.hook`) | **a vote's hook, by a fixed rule** (`features/home/vote-hook.ts`; only where a list sets it: the home) | ink, bold, after the id; its rule in the `title`. First that fits: «Aprovada com PSD e CDS-PP contra» (approved with every party in `GOVERNMENT_PARTIES`, `core/site/government.ts`, against; named by party, not «contra o Governo»: testers read that as a scoreboard) · «Só N lugares de diferença» (under 20 seats between for and against, today's seats) · «Unanimidade». Never a colour: it is not a result |
| `vp-expl-more` (`shared/list-row/expl-more.component.ts`) | **The one «Ler mais» of a law's explanation** (07-12-2026), the whole app | Same on every screen: simple title + card text, then this button opens the six sections (Hoje · O que mudaria · Quem seria afetado · Porquê · Quando · Na prática). Used by the opened list row and the law page; Vota tu's cards already worked this way. «Na prática» is no longer shown outside it (replaces `.lod-np`). New package format only |
| `.ltab` / `.lrow` (`vp-list-row`) | **one row per item in every list of items** (the seven main lists: Votações, Iniciativas, Leis, Em discussão, Audições, Audiências, Registo UE; decided 10-11-2026, mock option A «Linha»; since 09-12-2026 also the party page's initiative and vote lists, a deputy's eleven activity lists, a hearing's laws, a minister's hearings and the money lists: contracts, projects and ranked names on Entidade, Contrato, Categoria and Seguir). **Pages draw them with `vp-row-list`** (`shared/list-row/row-list.component.ts`: rows in, one open at a time, no state of the page's own) and build the rows with one adapter per kind (`vote-row`, `initiative-row`, `law-row`, `hearing-row`, `eu-row`, `activity-row` for deputies, `er-row` for money). Only the seven main lists keep the opened row in the address (`?abrir=`), 3 levels: the row (key clues) → opened in place (`vp-list-row-open`) → our own page (`/votacao/:id`, `/iniciativa/:id`, `/audicao/:id`, `/audiencia/:id`, `/organizacao/:id`) | A table with **no header row, no spine and no Estado block**. PC: date column (day-month over the year, muted; **the date of the state shown**; under it **the state**, symbol + word in the result colours: ✓ Aprovado/Publicada green, ✕ Rejeitado/Rejeitada red, ● Consulta aberta green, ● Em curso muted; hearings, Registo UE and Plenário have none; added 04-12-2026) · main · one number. The main cell has, top to bottom, **one label chip** (above the kicker since 04-12-2026), the kicker line, **only while the row is open** (07-12-2026, owner: closed, a row is chip, title, date and number; the id and state line moves to the opened row; since 09-12-2026 it is the first line of the opened part, `vp-list-row-open`, not the header: the header is chip, title, date and number, open or closed) (12.5px muted: **id** · state or note · the green deadline flag), the title (15.5px, 600, a link to our page, cut at about 140 characters while closed) **with the chevron in one fixed place on the right, before the number** (09-12-2026, owner: it stays put, open or closed, and only turns; it was right after the title's last word), an optional sub line (the hearing's subject); the chip is `vp-theme-chip` with the committee for the Parliament lists; `vp-org-chip`, coloured by type of organisation §4.7, on Registo UE. The number (right, 150px) is one figure and its small word (the word that repeats the state under the date, `small.dup`, shows only on a phone): the vote bar + result · `3/6` etapa · **number + one word from a fixed list, no glyph** (`ROW_WORDS` in `shared/list-row/row-num.ts`, typed `RowNum`; decided 07-12-2026): `N ouvidos` (laws **and** hearings; 0 is drawn muted), `N votações`, `N nomes`, `N dias` (days left to comment, green; the date is the green «Consulta até …» flag in the kicker), `N pessoas` (EU staff; the ETI is in the opened row) · an amount + `custos` / `orçamento` / `receitas` (the first the register states; none: «—» + `sem valores`). A producer picks a word, never types a unit. **Bars:** every value bar in a row (name · bar · value) is one `.bar-track` (8px, radius 4, `--band`, fill = child `<i>`, parts in `.segs`); `.vs-bar` (value beside its reference), `.mixbar` (Painel's stacked mix) and `.key-bar` (a legend swatch) are different elements and stay. Hover tints a closed row `--band`; an opened row is one `--band` block. Opening never changes the title (09-12-2026): a law with a simple title keeps it, ✦ and all, the official title stays its tooltip, and the opened text starts with the card text (no second title). The opened part reads in groups: text · a hairline (`.lod-facts` border-top) · facts and vote · actions, and ends with a muted «Fechar ▴» (`.lod-close`, right; full width on a phone) so it shows it folds back. Opened (`vp-list-row-open`), always in this order: «Percurso» (initiative lists only, left) · text (AI summary labelled `.ai-tag`, else the fact line; hearings: the whole subject; Registo UE: what it represents) · one block (vote bar, then each position with its **party tags**, no deputy counts, decided 09-12-2026, the counts stay on the vote's page; who was heard; interest tags) · at most 6 facts · «Ver página completa ›» (filled) and the official link ↗. No `vp-src` in the row. The opened row is in the address (`?abrir=<key>`), one at a time, on PC and phone. Phone (container ≤560px): the date joins the kicker, the chevron leaves the title for the right edge (44px, no box, as Deputados), the number goes under the chip, the chip drops the committee, the opened row is a full-bleed band | **Money rows (`er-row.ts`):** the number is the amount with one word from `valor` · `contratado` · `aprovado` (plus `custos` / `orçamento` / `receitas` of Registo UE); the closed row's muted line says with whom or what was paid; the kicker has the way of awarding. **Deputy rows (`activity-row.ts`):** the official `meta` is the kicker and, cut at a word, the muted line under the title; a law opens with its explanation but never claims a route or committee (`open.unknown`).
| `.rank-list` / `.rank-row` | a list ranked by one number | position · lead · who · bar · value. Ties share a position. A missing value goes last as "—", never 0. On a phone the position number goes (the order says it) and the bar drops under the name. |
| `ol.orows > li.orow > div.orow-h` | **the shell of every row that opens in place** outside the seven lists (Ministérios, Categorias, Municípios, Entidades, Mercado, Orçamento, Concorrência, Plenário…) | The list's own grid inside `.orow-h`, the name `.orow-n` (`a` with an L3, `span` without), then `button.caret.lrow-chev` (`aria-expanded`, `aria-controls`, «Abrir/Fechar: nome»). Opened = an `.od` flat on the row's `--band` (never a boxed `.panel`); at most two actions, the first the filled `.lrow-go` «Ver página completa ›» when an L3 exists. Nothing opens inside it. Built once as `li[vp-orow]` + `vp-orow-name` (shared/orow): the shell owns the click, the band, the scroll and the chevron after the name; the list brings only its columns and its `[orow-open]` part. |
| `ul.go-rows > li > a.go-row` | a row that only **goes to a page** (a search hit, an «Agora» line) | The title `.go-t` with a green `›` right after it, a muted `small` line under it, rows split by a rule. On a phone the `›` moves to the right edge and the row is ≥ 44px. |
| `.hbars` / `.hbar` | bars without a position | name · bar · value; as a link or button the label is green and hover shows the ring |
| `.fig-row` (inside `li[vp-orow]`, `/concorrencia`) | a Barómetro figure as one row | name (the link to the figure page) + chevron, the sentence, the number, a small chart; opened = an `.od` with «Ver página completa ›» and Copiar ligação (§7.3 shell) |
| `.er-list` / `.er` | **retired (09-12-2026).** A contract, project or ranked name is a row of the shared list (`erRow`, `vp-row-list`; see `.ltab` above). What was `.er-more` (framework, tender documents) and the modification text are in the opened part, the BASE ↗ is the row's «Página oficial» | — |
| `.ask` | a question that folds open | the question in green (19px), its answer in one line, a `›` that turns |
| `.answers` | questions answered by the data, as tiles | the question, the value beside its reference (`.vs-bar`), then the count in small type |
| `.od` | **an opened row**, the same parts on every Finanças screen in this order and never more | what it is (`.od-what`, one line) → key facts as tiles (`.od-facts`) → who, as cards that open their page (`.od-who > .od-card`) → a small chart → **at most two actions** (`.od-acts > .od-btn`). No sentences between them. |
| `.hits` | the count under a filter bar | "**N** de M" and what narrowed them, with a "Limpar" link; on Finanças lists it may end with the button «Folha de cálculo (CSV)» (`button.link`, a 44px target on a phone) that exports every row as filtered |
| `.jl` (`vp-joint`) | **a short list of related initiatives** on a detail page ("Discutida em conjunto com") | a `.section-head` and a `.section-note` with the count; each row: type · number · author as the file writes it (muted), the official title (ink, 600, `›` when it opens our page; else plain with "Página oficial ↗"), its stage in words (muted); rows split by a rule. Its rows are `vp-list-row` (`vp-initiative-card` no longer exists). First 5, then a `button.more` "Mostrar mais N" in place |
| `main .more` (drawn only by `vp-more`) | "Mostrar mais 10 · faltam 303" / "Mostrar menos" / "Ver todas as 45 votações ›" | One component, one grammar (D5, 07-12-2026). In place: «Mostrar mais N» + the muted «faltam M» («falta 1»); a list that opens all at once (`mode="all"`) says «Mostrar mais N» and, open, «Mostrar menos» (chevron, tinted). To another screen: an `<a>` «Ver todas as N <noun> ›». The noun is passed, never typed. A `<button>` opens more in place; an `<a>` goes to the full page. On a phone it is full width, 48px, centred. |

**Long lists get filters, not new pages.** Over 10 rows: a search box plus the list's own filters, options in the file's own words
with their counts, and "N de M" when filtered.

**A long list** (Orçamento's amendments, 1 Nov 2026: 2,193 rows; since 10 Nov 2026 a section in the open, after «Quem aprovou», not in a fold) keeps the same `vp-filters`
inside its `.panel`, **not sticky** (the fold is short-lived), then `.hits` and the shared list (`vp-row-list`, rows from `features/budget/amendment-row.ts`, as Plenário: no page of its own, the PDF is the official link, each vote drawn as every vote, `vp-vote-bar` parties). Its rows load
only when the list opens ("A carregar…" while they come; if they fail, the list says so and shows what the page already has).
A vote inside an opened row, or in a fold of its own (the Conta Geral do Estado, after «Quem aprovou»), uses the «Quem aprovou»
columns: the column's square and its word (A favor · Abstenção · Contra), each party a `.ptag` in seat order.

**Chevron rule (09-12-2026):** the chevron of a row that opens is in a fixed place, the same on every row of a list, whatever the length of the name: `vp-list-row` lists at the end of the title column, before the number; `vp-orow` lists at the end of the name column, before the numbers. Never stuck to the last word of a name, never at the far right edge on PC.

### 7.4 Numbers

| Class | What | PC | Phone |
|---|---|---|---|
| `.strip` | key numbers: one row of cells between thin rules, **only through `vp-stat-strip`** (§7.0). A cell = **its symbol** (`s-*`, §3 symbols; `StatCell.icon`, else `statIcon(label)` in `shared/ui/stat-icons.ts`), the **number** (20 px, 600) and what it counts (13 px, muted) on one line that wraps under the symbol | equal columns, **always the full content width** (2, 3 or 4 cells share it equally; no screen sets a max-width on a strip); no rules between cells | **two cells to a row** (more than four cells is a bug); number 18 px, never wraps (`white-space: nowrap`; money is built in `core/format/money.ts` with non-breaking spaces); a word cell `.text` may wrap |
| `.strip.facts` | the same in a `<dl>`: symbol, number, label in that order (the `dt` is first in the markup and holds the symbol as an `aria-hidden` span, placed at the cell's left; CSS `order` puts the number first; a screen reader hears label then number); an optional muted line and link under that; the (i) sits beside the label; the section's «Fontes» is never a cell and never under the strip: it is the `[src]` of the heading of the section that follows (§7.8) | | |
| `.wk-sum` / `.wk-tile` | the total and period on one line, then one tile per count | tiles are **equal columns** (a grid of 160–220 px columns on a PC); a tile that opens a list follows the clickable rule (always a `button` or `a`), one that informs sits on `--band` | two to a row (three if exactly three), radius 12 |
| «O que defendem» (24 Nov 2026) | **Vota tu grammar, one page, no view tabs** (Debate/Comparar/Um partido retired): the door is a soft-green hero with the cast (every party's Ponto, popping in) and the search, then the themes as game-door tiles (heat line, «Quente» tag, a peek at the first three topics); a theme first asks «O que te preocupa aqui?» (.tp topic buttons, miniature cast, grey = silent; 3 across on PC), then a stage: topic chips (6, then «+ N assuntos»), the cast row (coloured + count = writes on the topic, grey `#D6D0C6` = silent, never against), speech cards dealt in (party colour as a 3px top rule, bold opening, ‹ 1 de N ›, a `.yn` pair «✓ Concordo» (fills `--pos-f`) / «✕ Não concordo» (fills `--ink`)), «A tua conta» (`.conta`, rows ✓ n ✕ n ±n, leaders on `--green-soft`), then «No Parlamento» law cards (plain title, official title one muted line) with the Vota tu stamp (Aprovada/Rejeitada/Em curso) and the faces in three piles | one face tapped (`?quem=X`) = only that party; two (`?quem=X,Y`) = Frente a frente (vs header, topic-by-topic pairs, «E votaram igual?» tally over the same laws as the heading); old `?vista=partido&partido=&com=` still lands | phone: tiles 2 across, the cards a scroll-snap deck at 88% width with ‹ n de N › under it, the cast one row of small faces (the card in view underlined in its colour); PC: tiles 3–4, cards 2 columns |
| «O que defendem», 2 Dec 2026 | **The same page, simpler (funcionalidades 1.66):** no rows of faces (one face per speech card only); the door's themes behind the games' switch «A tua vida / Temas do Parlamento» (`.segctl.mode`); on the stage the topic is a `vp-pick` and the parties are the games' `.choice` chips («Com quem comparas?», square and one scrolling row on a phone, never round pills); a card answered shows `.res` (agreed n of m, text only, no bar); under the stage `.mine-res` «As tuas respostas» is one `.dv` row per party of the reader's answers (`.F` ✓ green, `.C` ✕ red, `.R` grey = not answered yet); «No Parlamento» keeps only the heading and the law cards behind «Ver as N leis» (no vote bars), no section when the topic has no laws | |
| `.dtp` / `.pc.dc` | **Debate**: a subject topic by topic, one party card per programme that wrote on it | the party card `.pc` (party-colour bar, face, name, count), one proposal with its first words in bold (`leadOf`), five lines then a tap, page link, ‹ n/N ›; programmes that wrote nothing are named in one line, never drawn as an empty card | the cards scroll sideways with snap |
| `.db-bill` / `.db-eu` | the laws of a topic and how the parties voted; «A lei europeia» | informing: on `--band`, no border; vote groups with `--pos-f` / `--pos-c` / grey, each named; EU acts as small links to their text | same |
| `.hub-n` | a landing card's one number | 34px | |
| `.vs-bar` + `.vs-word` | **a value beside its reference** | the bar is the thing, the dark tick is the reference, and the comparison is written ("acima / abaixo / perto da referência") | |

**Standards that must hold on every screen (07-12-2026; `node tools/check-standards.mjs` fails on a screen that bypasses one).**
- **Row meta** (`.rank-meta`, under a name in every ranked list: ministérios, categorias, municípios, ...): one short line, the number first, no sentence words. «40% sem concurso · +27,3 M€», never «Sem concurso: 69% dos contratos, 40% do dinheiro · ...». The second fact belongs in the opened row.
- **Comparison with a reference**: `core/site/vs-mark.ts` (`vsMark` / `vsGap`): ▲ above, ▼ below, = about the same, then the words («▲ acima do Governo», «▲ +5 p.p.», «= como os outros»). Finanças, the municipality and the party page all use it; no screen types its own wording.
- **Vote counts**: always the vote bar's square + number + word (`.pos` in `vote-bar.component.ts`), also in its narrow fold; never a typed sentence like «91 deputados a favor · ...».
- **Ranked list on a phone**: the name (and its small line) and one number on the right, the rest in the opened row. The deputies list and the Governo list are the same row. A person's own row, like the Prime Minister's, is a row of the same list, not a sentence above it.
- **A diagram that cannot fit a phone** (the buyer → seller flow on Contratos › Ministérios) becomes the same ranked row on a phone: name, its one meta fact («76% para AVAN Norte»), a split bar, the value. Never a column of sentences with big numbers.
- **Hub cards** (Acompanhar, the three questions): a name and one number with a few words; no question, no «what it is for» line. A card for something empty (Seguidos with no one followed) is not shown.
- **The party colour note** is the single `PARTY_COLOR_RULE` constant (`core/site/party-colors.ts`).


### 7.5 Tags and badges

**«Em palavras simples» (28-11-2026, owner: the site's own feature).** Where a law has its AI package (`ia/titulos.json`, `ia/explicacoes`), the reader sees its plain title, and where there is room its card text, never the official title first. Always with the mark: `.plain-mark` («✦ Em palavras simples», a green pill; `.on-dark` on the green cards) where there is room, a lone green ✦ (`.lr-sp`, `.sp`) inside a row. Hovering the mark gives «Explicado com IA a partir do texto oficial. Pode conter erros: só o texto oficial faz fé.», and the official title is always one tap or hover away («Título oficial» fold on a card, the row's tooltip, the law's page). A law without a package keeps its official title, unmarked. Where it shows: every list row (`vp-list-row`, closed); on the home, the vote card (the line under the button that named the feature left on 04-12-2026; plain title + card text, laws with one dealt first; a text that names the author waits for the answer, `namesAuthorIn`), «O Parlamento agora» (03-12-2026: one list of `vp-list-row` rows that replaced «Hoje no Parlamento» and «Últimas votações»). Also (03-12-2026): the deputy’s lists (Iniciativas, Votos diferentes do partido, Relatórios: ✦ inside the title,  the official title is the tooltip and the law's page), `/tema/:key` («Agora» rows and the Leis/Em discussão/Iniciativas card lines), and «O que defendem» (package first, the old `resumos.json` `plainTitle` only for a law with no package). Procurar matches the plain title too, not only the official one.

| Class | What | Rule |
|---|---|---|
| `.ptag` | a party named next to data | colour dot + code on `--band`; as a link it hovers green |
| `.result` (`.ok` / `.no`) | a vote's result, **always in words** | approved green, rejected red: the vote's colours, never a party's |
| `.theme-chip` (`.none`) | what a row is about: its theme (`themeChip()` in `themes.ts`) | a light tint of the theme (`--tc`), a square in it, the theme named; first in the meta line, the committee's short name after it. `.none`: band + muted, "Ainda sem comissão" / "Sem comissão" / "Sem tema" |
| `vp-stage-line` | where an initiative is on its route (`variant="rail"`: only the small rail, in `vp-list-row`) | one block per stage (done `--green-2`, now `--green`, ended ok/no), then "etapa 4 de 7 · último passo há 472 dias" |
| `.mx` (`vp-percurso`) | **the committee table of a stage** (10-11-2026; it replaced one `.cv` block per vote and a `.rel` list, which on a Budget gave 15 rapporteur lines and 8 five-column votes) | first in the opened stage, under "Nas comissões · N votações em M comissões". One row per committee vote, by date: the committee's short name (600), its rapporteurs on its first row ("Relator: name (GP)", a link only when the official id has a deputy page), the official description word for word, then the `.result` in words + the date ("unânime no ficheiro" when flagged), then **one 14px square per party** in the parties' order (`--pos-f` / `--pos-c` / `--pos-a`, an outline for absent, hatched for "not in the official line"); after the votes, the committees with a rapporteur and no vote ("sem votação no ficheiro"). A legend under it. Five rows, then «Ver as N linhas». **No deputy counts** (a committee's seats are not the plenary's) and never a link to `/votacao`. Narrow (container ≤600px): the square columns go, the squares sit under the committee's name (11px) and one line above the table says the parties' order |
| `.evs` (`vp-percurso`) | the official phases of a stage | after the committee table ("Fases oficiais"): date column (96px) · the phase; a name the file repeats in one stage is said **once**, with "×N" and the date range. A plenary vote sits under its phase (result, `vp-vote-bar`, «Quem votou como ›» to its page; on its own page only "esta votação"). The stage line itself is the `summary` (name + dates, a chevron at the right that turns) |
| `.ai-tag` | the label on any text written by the AI summary ("Resumo automático") | small green-on-white chip, always shown before the text |
| `.tag` | a small label on a hub card name | |

### 7.6 Containers

| Class | What | Rule |
|---|---|---|
| `.panel` | a box that means something: the filter panel (search on top, filters in named groups `.group-label`), a pop-up (never an opened row: that is an `.od` on the band) | white, `--line` border, `--radius`, 16px padding |
| `.hub-card` | a landing card | The whole card is the link. On hover it lifts 2px, the ring appears, the arrow moves and the chart darkens. If its bars are links, the card is a `div` with the name stretched over it. |
| `details.fold` | what only some readers want | one quiet bar (17px, green, `›` that turns); on a phone, a full-width disclosure row between hairlines |
| `.hub-also` | a link from one section or screen to the next | one line on `--band` |
| `vp-filters` | a list's filters, the one filter bar (docs/ToDo/plano-filtros.md): on a computer a pinned toolbar (search, two primary filters, «Mais filtros», order) and the active filters as chips; on a phone the row search + «Filtros» **pinned under the header**, the count under it scrolling away | `shared/filters/`: `FilterDef[]` + `FilterValues` in, `{ key, value }` out; the page keeps the state; classes `fx-*`; the count line is projected with the `hits` attribute |

### 7.7 Text that is too long

- **Long official text is folded, never cut or reshaped.** A title over ~200 characters shows 3 lines (`.clamp-3`) and a
  "Mostrar tudo" toggle (`.clamp-toggle`). The toggle appears only when the screen really hides text (`ClampDirective`).
- `overflow-wrap: anywhere` on titles and names, so a long word never widens a phone column.

### 7.8 Explaining and proving

| Component | What | PC | Phone |
|---|---|---|---|
| `vp-info` | a small (i) after a short line: the longer explanation | a pop-up (360px, radius 10) on hover; a click keeps it open | a **bottom sheet** over a dimmed page, with a grab handle |
| `vp-term` | a parliamentary term with the **official** glossary definition | the same pop-up | the same sheet. A term the glossary lacks is shown plain, never explained in our own words. `passive` for words inside a link. |
| `vp-src` | «Fontes» (one word for one value or many; the receipt lists them, D4 07-12-2026): the quiet source link of a section, head or card | opens the receipt (`vp-receipt-panel`): which official file, which field, which rule, where to check it | the same word; a round "F" was tried and rejected (user, 31 Oct 2026) |

**Placement (07-12-2026, one rule per kind of screen):**
- **List and hub screens** (Governo, Deputados, Partidos, Leis, Audições …): the chip is the `[src]` of the `vp-section-head` of the section it covers (top right of that heading's rule). So the key-numbers strip is followed by a heading («Ministérios», «Os mais ativos») and the chip sits there. `<p class="strip-src">` is only for a block that has no heading of its own: under a filter bar's count line, or inside a card, fold or phone accordion body. **Never under `vp-stat-strip`** (it has no `src` input; the guard fails a `strip-src` right after a strip).
- **L3 pages** (§7.9): the chip is the `[src]` of the `vp-l3-head`, in its action row on the right, next to «Copiar ligação»; its sections add their own in their `vp-section-head`.
- Elsewhere: a card's foot (at most one per card, below). Never inside a sentence, a `.hits` line, a strip cell or a list row; chips of one section are merged into its heading. A page's last line says «Dados: …» (`.updated`).

**At most one `vp-src` per card** (user, 31 Oct 2026: one per value read as noise, and almost nobody clicks it). The card's
values go into one `[items]` list, so the receipt still names every value, field and file. Where it sits: in the card head
(`.card-head`, right of the title), or after the card's last line when there is no head. A page header (title, figures strip)
counts as one card. **A row or card repeated in a list gets none** (vote, initiative and deputy cards, activity and vote
lists, ranking rows): it opens to its own page, and that page carries the receipt. Sobre and the footer's "Fontes oficiais ›"
list every file for whoever wants to check outside a card.
| `vp-copy-link` | "Copiar ligação" for a vote or initiative | green, underlined text; with no clipboard, the address shows in a selected field | |

### 7.9 L3 pages (an item's own page)

Decided 10-11-2026 (mock option "A · Documento"). The five pages the seven lists open (§7.3): `/votacao/:id`, `/iniciativa/:id`
(also for Leis and Em discussão), `/audicao/:id`, `/audiencia/:id`, `/organizacao/:id`. They read alike, top to bottom, and are
built only from `shared/l3/`:

| Part | Component | Rule |
|---|---|---|
| Layout | `vp-l3-page` | One column, the full width of the site's centred page column (as party and deputy pages): `[top]` (head, facts, the AI summary), then the sections. **No side index** (removed 09-12-2026, owner: useless and confusing; the content sits in the middle). Every page the lists open uses it, so they change together |
| Head of a law (09-12-2026) | `vp-l3-head` `[official]`, `vp-l3-authors` | A law with a simple title (`ia/titulos.json`) has it as the h1 with ✦, the official title one muted line under it («Título oficial: …»), on `/iniciativa/:id` and `/votacao/:id`, as on every list row. «Proposto por» = the groups as party tags (linked), other authors in words. `/iniciativa/:id` then: an open or opening public consultation as a `--green-soft` line with «Participar ↗»; the facts strip with «A seguir» (the next step of the route, while on its way); «Última votação» (the latest plenary vote of the route: phase · date · result, then the bar and the parties by position, as the opened list row); the AI block starts with the card text (the simple title is already the h1) |
| Timelines on L3 pages (09-12-2026) | `vp-percurso`, `vp-law-footprint` | Dates in a column **left of the dots** on PC (Percurso: the stage's date range, `--dc` 112px; the state words stay after the name); narrow: after the name. «Discutida em conjunto com» is `vp-list-row` rows (Iniciativas' row; one we do not publish is built from the joint list with «Página oficial ↗») |
| Head | `vp-l3-head` | the trail (13px muted; hidden when the shell's trail «Início › …» is in the strip, which is then the page's one trail at 17px: `main:has(.page-back) vp-l3-head .kick` in styles.css, owner 09-12-2026: **list link** › **kind or number** · date · …), the h1 (the item's name, 22–30px, owner 09-12-2026, was 28–42px; a muted tail, e.g. "e mais 2"), one row of labels (`[chips]`: `vp-theme-chip` or `vp-org-chip`, the `.result` or stage in words, who proposed it / which group), then the actions in this fixed order: official pages ↗ (at most two), `vp-copy-link`, `[acts]` (at most one: «Seguir»), and the head's one «Fontes» on the right (`src` always given; Tema, a hub with no single receipt, is the one exception). A section's chooser (e.g. Entidade's «Ver a empresa como») goes in the first section's `[tools]`, never in the head. The deputy page (trail «Deputados › party», chip: the party, out: «Biografia oficial», key facts as text cells) and the party page (trail «Partidos › code», logo as `[mark]`, out: «Tribunal Constitucional») use it too |
| Key facts | `vp-stat-strip` (`cells`) | **`.strip.facts` (§7.4), never a box or a band**: at most **four**, each its symbol, the value (`.text` for words) and the label after it on one line, one muted line under that. Which four is fixed per page: vote = result · date · proposed by · where the initiative is now (or its final vote); initiative = where it is · first reading · final vote (or proposed by) · how many were heard; hearing = date · committee · how many · what it is about; organisation = the first four numbers it declares (the rest go to a "Também declarado" section) |
| Sections | the page's own, plus `vp-percurso`, `vp-joint`, `vp-law-footprint` | each a `section` with a `.section-head` whose h2 has an `id`; a count as a muted `small`. Lists inside are rows between hairlines, never cards |
| «Ligado a» | `vp-l3-related` | **the last section on every L3**: the other pages of the same thing (vote ↔ initiative ↔ its hearings and audiences ↔ the Budget; an organisation ↔ its category on the list, Lei do lobby). Cards that are links (kicker, name ›, a muted line; the clickable rule, §3). A link that would open a row a list does not have is left out |
| Footer | `vp-checked` | "Verificado a …"; Registo UE adds its "declared, not verified" note |

A hearing's «Sobre» opens `/iniciativa/:id` (every initiative a hearing cites has one). An organisation's name and a hearing's
names still link nowhere (§6.6). Not-found: an h1, one line and a link back to the list, with `noIndex`.
**Second pass (10 Nov 2026):** Contrato and Orçamento: área use the shared L3 parts (head with trail, `.strip.facts`, sections, «Ligado a»); Concorrência: figura and Entidade keep their own tab-driven bodies but share the trail, the h1 size, Copiar ligação and «Ligado a». Tema is a hub (§7.6), not an L3. A list of links to pages is `.go-rows` (kicker `small` above the title when the row is an initiative: `.go-row > small:first-child`); a row that is not a link as a whole is `.go-row.off`. The opened part of a row that opens is flat: facts are plain label-over-value, linked names are hairline rows (`.orow-o > .od` overrides), never boxed cards. Third pass (10 Nov 2026): Entidade, Concorrência: figura and Tema are `vp-l3-page` pages (trail, h1, one facts strip, sections with the left index, «Ligado a»); the head has optional slots `[acts]` and `[mark]`, and `L3Fact` an optional `info`. Entidade stacks its former tab lists as sections (the old `?ver=` does nothing); a figure that draws its own strip of key numbers hides the page-level strip so only one shows. Tema keeps its `.hub-card`s inside the sections.


## 8. Data visualisation

**Charts are HTML bars,** in the site's green and grey, drawn with shared classes so they all rise the same way (§9). A table of
numbers is a last resort, not the default. The user rejected plain vertical bar charts for money and treemaps.

| Chart | Class / component | Use for |
|---|---|---|
| Weekly columns | `.wk-chart` / `.wk-col` / `.wk-stack` / `.wk-seg` | counts over time and stacked results (Votações, Iniciativas, Partidos, Concorrência) |
| Grouped columns | `vp-chart-bars` | |
| One value per category | `vp-bar-list`, `.hbars` | |
| Ranked list | `.rank-list` | |
| Value vs reference | `.vs-bar` | Dinheiro lenses, category answers |
| Money flow | `vp-flow` | ribbons from who pays to where it goes; **hidden under 640px**, where the page's list carries the phone |
| When it ends | `vp-month-stack` | months by way of awarding (`--kind-*`) |
| Districts | `vp-tile-map` | districts on a grid |
| A finding | `vp-rank-card` | a sentence plus its rows as bars; a row filters or opens in place |
| Card minis | `.mv-cols`, `.mv-strip`, `.mv-dots`, `.mv-rows` (subgrid); a mark may take a system colour (`color`, class `.c`) or be stacked (`segs`, class `.st`); `.mv-key` names the colours | landing cards only |
| Seats | `vp-hemicycle` (home) | 230 dots; picking a party lights its seats and greys the rest (not hidden) |

**The rules for every chart:**
- **The weekly chart:**
  - vertical bars with rounded tops (4px) and the count above each;
  - the **newest column in the strong colours** and its date in ink;
  - a 3px white line between stacked parts (2px on a phone), drawn as a border so every line has the same thickness;
  - on a phone, **every other date**, counted from the newest (which is always labelled);
  - named columns carry their names on PC only; on a phone the names go (upright text read badly) and the tap card names the column.
- **Hovering a stacked part:** it grows 14px upward, the parts above slide up by the same amount, and the number keeps 14px
  of clear space. It rises in .1s and falls in .3s, so it never feels sticky. This happens only on `(hover: hover)`.
- **A tap is not a click.** On PC a click on a bar does its action at once (the hover card or `title` already named it). On touch
  the first tap opens a card over the bar (name ›, value, place), fixed to the screen so no sideways scroll clips it, and a tap on
  the card does the action; a second tap on the same bar, a scroll, a tap elsewhere or a new page closes it
  (`core/ui/tap-peek.service.ts`, the /deputados rule). While its card is open the tapped bar looks as under a PC mouse (`.peeked`):
  it grows a little and/or darkens, the others fade; never a black frame.
  Shared marks (`.wk-seg`, `.mv-col`, `vp-month-stack`, a split `.vbar` / `.vb`) get it from their `aria-label` with no page code; a
  chart drawn its own way calls `TapPeekService.show()` (as `vp-bars`). A mark whose name sits beside it (rows, `.hbar`, tiles) has none.
- **The card sits on the bar, not in the sky.** Its arrow rests on the bar's top edge (the white line), plus whatever the bar grows
  while `.peeked` (`LIFT` in the service: weekly part 14px, `vp-bars` 8px, month column 14px). A mark whose own box is taller than
  its bar (a month button with headroom and label, an `.mv-col` that stands full height) names the bar inside it (`BAR_INSIDE`);
  a new chart of that kind must be added there, or its card floats above empty space.
- **A default is not a selection.** A chart that reads from "the latest" until the user picks (Orçamento's month, `?mes=`) passes
  `selected = null` until there is an explicit pick; only a real pick gets the bold label, ink rule and faded neighbours. Drawing
  the default as chosen makes every other tap look like a second selection.
- **Never the same figure twice.** While a card is open, the number printed above columns (`.wk-n`, the `vp-month-stack` total
  and its peak) is hidden on every column: the card carries the value. Any new chart that prints a value above its bars follows
  this rule with a `:has(.peeked)` selector.
- **Every bar starts at the same x,** so bars can be compared. Label columns are capped or shared (subgrid), never sized per row.
- **A bar has a track** (`--band`; inside a band on a phone, `--line`), so "half as much" is visible. A bar is never thinner than 2px.
- **Legends** use squares (10px, radius 2) for amounts and results, and dots for parties. A legend square and its tile square
  share a class, so they share a colour.
- **The double system** (§4.3): who and outcome never share a mark.
- **A zero does not shout:** it is muted, and it still opens its (empty) list.
- **Party charts** carry the note "Cores indicativas, escolhidas pelo Relator.pt para distinguir os partidos; não vêm dos
  ficheiros oficiais."

## 9. Motion

**Every bar rises.** On every page, each bar grows in from its base the first time it scrolls into view, neighbours one after
another, and the whole chart is done within ~0.7s.

- **Automatic:** `core/ui/auto-reveal.service.ts` (started by the shell) finds every bar with a shared class (`.bar-track`,
  `.wk-stack`, `.vb`/`.vbar`, `.mv-*`…). A new chart **must use those classes, or mark its bars
  `data-grow="x"` / `data-grow="y"`**.
- **Own choreography:** `[vpReveal]` on the block, with `.grow-x` / `.grow-y` / `.pop` / `.fade` and the index as `--i`. A split
  bar (`.mv-strip`) wipes in as one piece.
- **The standard,** in one place (`styles.css`): `--rv-dur .4s`, `--rv-step 20ms` between neighbours, `--rv-cap 200ms`.
  - `--ease-grow cubic-bezier(.2,.8,.3,1)`: a touch of overshoot, so a column settles instead of stopping dead.
  - `--ease-move cubic-bezier(.22,.8,.24,1)`: what changes because a filter changed **glides** to its new size (.45–.55s).
- **Hover lifts or darkens, never jumps.** Cards lift 2px, arrows move 3–4px, bars turn `--green`.
- **Page to page:** moving from a landing page to one of its screens morphs the clicked card into its card on the strip (View
  Transitions, `view-transition-name: vt-<screen>`). The same thing on two pages morphs.
- **Small UI motion:** menus drop in from 4px (.14s), sheets rise from the bottom (.26–.28s, `--ease-move`), chevrons turn
  (.15–.25s), and an opened row fades up 6px.
- **Reduced motion and no JavaScript show everything at once.** The hidden start state is set by script, never by CSS alone.

## 10. The phone layer

On a phone, Relator reads as an app, not a desktop page squeezed down. Everything sits behind a phone query (≤560, some ≤640 or
≤720), so **the PC look above is untouched**. Last revised 27-10-2026.

1. **The frame:**
   - a **bottom tab bar** with five tabs (frosted white, 56px + safe area; the chosen tab in a filled green square):
     Início · Acompanhar · **Vota tu!** · Seguidos · Procurar. Vota tu! sits in the middle as a **raised green disc** (52px, a
     white ring, a soft green shadow) that rises half above the bar; its name stays under it in green. Chosen, the disc turns
     `--game-2` (31-10-2026). It is a plain link to `/vota-tu` (§13.1; a menu opened here for a few hours on 11-11-2026 and was removed);
   - **no header at the top**: the page starts at the top edge (below the safe area);
   - anything fixed to the bottom sits above `--tabbar-h`.
2. **Lists run edge to edge,** split by hairlines.
3. **What a row opens is a tinted band under it** (in `.ltab` it is full-bleed with the spine kept, the parts stacked) (`--band`, full screen width, no border). It is never a box inside a box, and
   cards inside the band lose their card look.
4. **Folds are disclosure rows:** full width between two hairlines. An open one is tinted.
5. **Filters are a sheet.** `vp-filters` shows only the search field and a "Filtros" button, with a green count of how many
   filters are on, and the list's count on the line under them. The row stays pinned under the header; the count scrolls with the list.
   - The button opens a **bottom sheet** over a dimmed page (rgba ink .38), with every control full width (48px), a grab handle
     and **"Feito"**.
   - A choice applies at once (`vp-filters`).
6. **Explanations are sheets too** (`vp-info`, `vp-term`): docked to the bottom, max 70vh, a grab handle, radius 18 on top.
7. **Dropdowns replace long tab rows** (`vp-switch`, `vp-pick`).
8. **Landing cards are widgets:** radius 18, a hint of depth, and a press that gives (`scale(.985)`). Section landings (`.brief`)
   show only name + `about`; other card charts shrink (seat
   dots 7px) and long names take two lines.
9. **Numbers are small and tight:** key numbers go two to a row (a lone cell takes the whole row); the (i) sits beside the label,
   never the number.
10. **Count tiles:** two to a row, the number over its words.
11. **Chips are pills.** "Mostrar mais" is full width.
12. **No hover look sticks to a tap.** `--hover-ring` is transparent on touch, and a row's hover tint is cleared unless the row is
    open. There is no browser tap flash (`-webkit-tap-highlight-color: transparent`); every control has its own pressed look.
13. **Tap targets:** at least 44px in a row of their own. Small inline controls (the (i), Fontes, `.clamp-toggle`, text buttons,
    strip links, and since the 30-10-2026 sweep the small chips: `.ptag`, `.theme-chip`, `.open`, `.step-link`, `.more-link`, copy and reset) get an invisible 40px area. Chart dates and card rows are 40px tall.
    **The test** (headless Edge, 390 and 320 wide, touch): no sideways scroll on 36 pages, no console errors, 15 tap flows (sheets, filters, accordions, rows) open without overflow.
14. **Desktop-only extras may go:** the full trail (only "‹ step back" stays), the footer's source columns, `vp-flow`, the page
    title under the strip.

15. **A bar opens a card first** (§8, "A tap is not a click"): one tap names it, a tap on the card goes on. Names under columns never stand
    upright on a phone.

**The test:** at 390px no page scrolls sideways. On 29-10-2026 all 19 main screens passed in a headless browser at 1440 and
390px.

## 11. Words on screen

- **Our own text is pt-PT (AO90).** A date that stands alone (a row, a fact, a flag, «Verificado») is DD-MM-YYYY ("03-12-2026");
  the short form "3 dez" only on a chart tick or a phone row's muted line; "3 de dezembro de 2026" only inside a sentence.
  Numbers group with a non-breaking space from four digits ("1 078"); money is "M€" glued, "mil M€" from a thousand millions,
  a non-breaking space before a bare "€", an en dash without spaces in a range ("700–800 mil €"). **Every date, amount and
  number is written by `web/src/app/core/format/` (`dateNum`, `dateShort`, `dateLong`, `dateRange`, `dateTime`, `eurShort`,
  `eurMillions`, `eurFull`, `eurRange`, `eurDeclared`, `nf`, `dec`, `pct*`, `signed`, `plural`), never by a local helper**;
  `tools/standards/format.mjs` fails the check otherwise. The one allowed exception is the Angular `date` pipe on the page-top
  «Verificado» clock (`app.component.ts`, `sources.component.ts`).
- **Official text stays word for word.** It may be folded (§7.7) but is never shortened, paraphrased or reshaped.
- **Few words** (Principle 9): a label of a few words, a one-line intro, the explanation behind an (i).
- **No claims of ours.** Counts follow published rules, and facts side by side use fixed sentence templates, never suggesting
  that one caused the other.
- **AI text is labelled,** sits beside the official text, and never scores or ranks parties.
- **Neutral:** no party removed, hidden or favoured, and no podium for people. Party colours are "indicativas".
- **A caveat is a plain grey note, never a yellow warning box.** The page-top data note is grey too.
- **The verbs a reader taps:** "Ver", "Abrir", "Mostrar mais", "Mostrar menos", "Mostrar tudo", "Copiar ligação", "Folha de cálculo (CSV)", "Página oficial ↗", "Limpar",
  "Feito", "Filtros". Use these words, not synonyms.
- **"Não é uma recomendação de voto."** appears in the footer and in Vota tu.
- **AD and PSD are not the same word (23-11-2026).** AD is the coalition (PSD + CDS-PP) that ran in the 2025 election and forms the Government; in Parliament only the groups PSD and CDS-PP exist and vote. So: votes, deputies, seats and any "who voted" line say **PSD** and **CDS-PP**; elections, programmes, Government, and the games' places (candidacies) say **AD**, and wherever AD gets a caption it reads "Coligação PSD e CDS-PP" (built in `buildVotaTuData`, not typed per screen). Never show a PSD vote under the label AD or the reverse.

## 12. Accessibility

- **Focus** is visible everywhere: a 2px green outline with 2px offset (ink and inset on chart segments). A skip link ("Saltar
  para o conteúdo") is the first Tab.
- **Colour is never the only cue** (Principle 3). The double system, legends, `.result` words and `.vs-word` all exist for this.
- **What a colour or shape says is in text** for screen readers (`.sr-only`; a chart's hidden table is `table.sr-only`,
  `display: block`, so it adds no sideways scroll).
- **Contrast:** text ≥4.5:1, bars and dots ≥3:1 on white (§4.6). `--green` on white passes as text; `--green-2` is for bars.
- **Semantics:**
  - the strip and the tab bar are `<nav>` with `aria-current="page"`;
  - opened rows use `aria-expanded`;
  - toggles use `aria-pressed`;
  - tabs read as one control with one choice;
  - the open menu, sheets and pop-ups close on Escape and on a tap outside.
- **A list says its count aloud.** The count line of every list (`.hits`, or the `<span>` around the number and noun on Votações and
  Iniciativas) is `role="status"` (polite live region), so a filter that changes the number is announced once. Only that part is live,
  never the buttons beside it.
- **A phone filter sheet takes focus.** On open, focus moves to «Feito»; on close (Feito, Escape, outside tap, Back) it returns to
  «Filtros». `vp-filters` does it and traps Tab (every list uses it, Votações, Iniciativas, Deputados and a deputy's lists included since 3 Dec 2026).
  Closed, the sheet is `display: none`, so nothing in it can be focused.
- **Lists are `ol`/`ul` with `li`**; a data table has `th scope` on every header cell (`col` for a column, `row` for a row name);
  an icon-only control has a pt-PT `aria-label` (the row chevron says «Abrir: …» / «Fechar: …» and carries `aria-expanded` + `aria-controls`).
- **Targets:** WCAG 2.2 asks for 24px; Relator gives 40–44px on a phone (§10.13).
- **Reduced motion** switches off every animation and transition (§9).
- **Privacy is part of the design:** the font is self-hosted, and follows of a party or a deputy stay in the browser (GDPR art. 9).

## 13. Special surfaces

### 13.1 Vota tu (`features/vota-tu/`)

«Mais perto» (11-12-2026, owner pick, prototype `docs/prototipos/progresso-simples-2026-12-11.html` option A «Fila»): ONE live board, the same in every game, `S.strip()` in `vota-tu-shared.ts`, CSS `.qs` in `vota-tu.component.css`. One band above the card: places 1–3 as ring chips with the place number, the other candidacies as dots in order; ties share a place, written once per group («1 IL · 2 PS PAN JPP»), and all keep a chip (past 5, «+N»); before the 3rd answer three empty chips + one short line. **Ties say so (14-12-2026, owner):** a shared place reads «1 · empate» once before its group; when every measured candidacy is level, no chip is lit and the line reads «Empate: ninguém à frente» (never «1.º 1.º 1.º»). Before the 3rd answer the line reads «Os nomes aparecem à 3.ª resposta». **Sticky game buttons and the tab bar (14-12-2026):** a sticky footer bar of a game (`.ready`, `.mj-foot`, `.ac-foot`, `.swp .ans`, `.ent-nav`) sits ON the bar (`bottom: var(--tabbar-h)`) and pads its bottom by `--tabbar-lift` (30 px on phones, 0 elsewhere, styles.css: how far the raised «Vota tu!» disc stands above the bar), so its button is never half under the disc and nothing shows through the gap (14-12-2026 r2); a lone sticky button (no bar) sits at `calc(var(--tabbar-h) + var(--tabbar-lift) + 8px)`. On a phone the label «Mais perto» sits small above the chips (testers 11-12-2026: without it the chips said nothing). No arrows, no «sobe/desce» text, never which answer moved it: things just slide (engine FLIP via `data-fk="qs-…"`). Score = the game's own end-screen score. Rápido e simples has **no strip** (owner 11-12-2026: its answer box «Como tu / Ao contrário» already names the parties after every answer; `live()` is kept); Linhas vermelhas `scoreOf` pct in the card round (**blind**: masked chips, no codes, caption «Nomes no fim da ronda») and the final's totals among the finalists; Faz maioria `withYou` yes/of, agenda step only (dark felt colours via `.g-cartas`); Dizem e fazem? the ledger, the round in play counting only once its cards are turned, and a party with 0 points or fewer takes no place (stays a dot; caption «Nomes quando a ronda é virada»); A dois `closestOf`'s key over the laws both answered alike, revealed ones only. **Às cegas keeps its own bracket instead** (owner 11-12-2026), made compact: the phone tree (champion on top, `.brk-m`, rows 17 px apart) in a `.cg-band` above the cards on PC and phone; the PC side panel and the round dots (`.cg-prog`, they repeated «Quartos de final · 1 de 4») are off. The older boards (funnel strip, Às cegas side panel, A dois line + `.dm-ag`, `.mini-run`, `.fn-live`, `.ac-run`, `.ac-move`) stay in the code behind `OLD_BOARDS = false` in `vota-tu-shared.ts`; true draws them again. **Red lines cost 2 (11-12-2026, owner: a line is a law, no more than two votes; was 3; `W_LINE` in `scoring.ts` and `percurso-pontos.ts`) and Linhas vermelhas has a «Passar sem linhas» link on the lines screen (`skip-lines`: no marks, the cards alone pick who goes to the final).** Every end screen has a visible «Regras» box (`endScreen({ rules })`, `rulesEnd`) with the full rule text, outside «Mais»; Rápido e simples and Linhas vermelhas add one fact line «Abstenção vale 0: X absteve-se em N das tuas M» (`abstLine`, only for 3+ and 30 %+). **Points (11-12-2026, owner):** the proposer weighs **1.25** votes (was 2; `W_AUTHOR`, `AUTHOR_WEIGHT`, `MINI_AUTHOR`), picked by simulation on the real votes (`tools/test/vota-tu-clone.test.mjs`, the «clone test»: a reader who answers like party X must never see a party that voted less like them above X; at ×2 up to 31 % of a JPP clone's games broke it, at ×1.25 ~0.1 %; 1.33 gives 0.5 %, 1.4 gives 2.7 %). Abstention stays 0. **The numbers are not drawn** (`SHOW_POINTS = false` in `vota-tu-shared.ts`; `.rank.np` hides the value column): places, bars and counts say who is close; the exact rules, with the numbers, sit in each game's «Regra / Regras» box. true draws them again. **End screens never cut a tie at 3** (testers 11-12-2026): Rápido e simples' «empate» headline and proof rows, Linhas vermelhas' «Só pelas cartas» and `scoring.countsAgainst` keep the first 3 plus everyone tied with the 3rd; Dizem e fazem? names every party tied for 1st. A Linhas vermelhas final that stops early because no one can catch the leader says so: «Decidido à N.ª carta: já ninguém apanhava X».

Game state and navigation (10-12-2026): a running game is kept in sessionStorage (`relator.votaTu.game.<g>`, laws by id) and a reload resumes it. Back walks one step back; «Sair do jogo?» appears only once an answer exists; «Recomeçar» asks first (the engine sheet). Rankings with a negative value draw it leftwards in red from a centre line (`.rank .tr.two`). Names of candidacies in a sentence read «IL, BE e JPP»; «concorreu como» goes in a note.

Themes (29-10-2026): the Funil's choice is the six themes (squares, laws per theme), up to three, each narrowed by its
sub-themes; a link may open it chosen (`?tema=&sub=`, old committee values read as their sub-theme). Maioria (which replaced Cartas and its
three decks, 24-11-2026) deals its agenda by the same rule. Scoring is unchanged.

Life first (20-11-2026, `vida.ts`, `lifePicker` in `vota-tu-shared.ts`): Percurso act 1, Funil and A dois open on «O que te pesa
na vida?», eight life cards in the same `.tile` look (`.tiles.vida`: two per row on a phone, four from 760px; an emoji before the
label, the tap order as `.tnum`), up to 3; the theme picker above sits one tap away behind «Escolher por tema →» (`.vida-alt`, a
plain `.link`). **Since 2-12-2026 every game uses one picker (`S.importa`, funcionalidades 1.65):** h2 «O que queres mudar?», a
`.choice` switch «A tua vida» / «Temas do Parlamento» (`.tema-mode`), then the 8 life tiles or the 13 area tiles (two per row on a
phone, three from 760px), each with its count (`small.n`); no emoji, no squares. Only the Percurso keeps `lifePicker`. A card dealt from a picked life card says why under its theme line: «Casa» (since 10-12-2026 just the card name, no «Escolheste:») (`.q-theme .why`, as
quiet as the «Outro tema» note). No new colours.

Two levels (16-11-2026, `features/vota-tu/candidaturas.ts`; plan `docs/ToDo/plano-mascaras-fora.md` §6): **evidence is by group, places are by candidacy.** A vote card shows how every group voted (PSD and CDS-PP separately), but anything that hands out a place (a top five, three finalists, a winner, a ballot row) hands it to a candidacy: PSD and CDS-PP were one list (**AD**) on the 2025 ballot and take one place, with both counts shown (`AD · PSD 11 de 14 · CDS-PP 10 de 14`). No game names a party in code; the facts are `data/candidaturas.json`. Before the reveal nothing shows that two dots belong together. The deck is balanced by candidacy (`scoring.mostBalancing`): saying yes to everything, or no to everything, does not move anyone ahead.

A game, not a section. Its entry in the header is **the filled «Vota tu!» button, the only filled one, a plain link to `/vota-tu`**, and the first band of the menu sheet lists every game (23-12-2026, owner: «Vota tu is what I want to push», §6.3; before that a «Vota tu ▾» split button with its own panel, 04-12-2026). The phone's raised disc is the same link. **The home (04-12-2026, owner) shows Vota tu twice**: first screen, and a block after Acompanhar (§6.5 «The home, top to bottom»); this overrides the 28-11-2026 rule below that nothing else on the home lists Vota tu. `/vota-tu` is the **three doors** page (below). On the home page (28-11-2026, after four tester rounds) the first screen leads with one button, «Responde a 10 perguntas · 3 min» (the Questionário), a line saying what it gives, and «Ou o percurso completo · 15 min»; the vote card says what a tap does («Fica só neste aparelho») and, on a phone, comes before the seats; the seats say they are not an election result. Nothing else on the home lists Vota tu: the three "ways in" cards and then a section and a row of links were each tried and each read as a repeat of `/vota-tu`. Its CSS is scoped under `.vt` (`ViewEncapsulation.None`).

- **Three games renamed (28-11-2026, owner, after 4–5 of 5 testers found the names unclear):** Funil → **Linhas vermelhas**, Caso aberto → **Quem escreveu isto?** (retired 3-12-2026: six games now, see the shelf below), Às claras → **Palavras e votos** (its address is now `/vota-tu/palavras-e-votos`; `/vota-tu/as-claras` and the older ones redirect). Only what a reader sees changed: ids (`funil`, `quem`, `claras`), file and CSS names, and the case/funnel art inside each game stay. Older entries in this file use the old names.
- **One list (28-11-2026, `catalogo.ts`):** every Vota tu name, question, line and minute count lives in `features/vota-tu/catalogo.ts` (the home still said «Cartas · 1 min» four days after Maioria). `/vota-tu`, top to bottom: the lede; **O teu percurso** (the dark door); **O que defendem** as one wide `.dr-tool` card, «não é um jogo» (no points, no result; grey Pontos with a speech mark, never party colours), with no heading of its own; **Jogos: um jogo, uma pergunta**: the *Sobre ti* group open (Questionário, Linhas vermelhas, Às cegas; the Questionário tile tagged «Começa aqui» in yellow, `.dr-start`), the *Sobre os partidos* and *A dois* groups behind one full-width «Ver mais 4 jogos» (`.dr-more`, `data-keep`), then «Jogar só com alguns partidos?» (the field picker, one quiet row); **Antes de decidir** (3 links, 3 across on PC); **O que guardaste** only once something is saved (a caderneta entry or the voting record), holding the field picker, «Resultados dos jogos» and «As tuas respostas», each with a one-line description. Every game tile leads with its question (green), its name and minutes a small tag above; on a phone each game is a row with a 92px picture. No jump-link row (it repeated the sections). Testers (5, pages only, 4 rounds, 28-11-2026): home 6.2 → 7.0 → 7.2 → 7.0, Vota tu 7.2 → 6.9 → 8.0 → 7.8, before the last round's one shared fix (the home's row of links, removed).
- **The front page: three doors (11-11-2026, `vota-tu-hub.ts`; superseded in order and grouping by the line above):** **Decidir** is the big dark-green door: «O teu percurso · 15 min», a timeline of the eight acts and one button, Começar or Continuar no ato N (since 16-11-2026). **Perceber** links the explainers (`/explicador/`, `/explicador/4-voto.html`) and the «Posso votar?» game. **Jogar** has Funil, Cartas, Às cegas (order random per visit), A dois, the caderneta and the quiet row «O meu registo». `vota-tu-menu.component.*` is unused. **Layout (23-11-2026):** no outer panel and no box inside a box, at every width. One column of four sections, each a heading with a hairline under it and a small tag on the right (`.dr-sh`): the dark Decidir block, «Antes de decidir» (`.dr-lines`: the four Perceber links, 2 columns on a PC), «Um jogo de cada vez» (`.dr-games`: the six tiles, 2 columns on a phone, 3 on a PC; order still random per visit) and «O teu espaço» (`.dr-set`: one bordered list holding «Quem queres comparar?», «A tua caderneta» and «O meu registo», stacked at every width). The «Nada aqui é uma recomendação de voto» line is plain centred muted text, not a dashed box.
- **O teu percurso, the funnel and the dossier (12-11-2026):** the map keeps its circle around «Tu» and is the thread of the whole journey: a party that has left drifts to the rim and dims (`.rd.gone`, 32% opacity, desaturated, still named only at chapter 5), and the finalists grow (`.rd.fin`) from the dossier on. «Quem saiu, e porquê» (`.fn`) is a vertical list, one row per stage with the count («10 → 6») and one chip per party that left with its reason in 11px under the name; it is on the reveal and on the result. «Porque ganhou» (`.bw`) is a short bulleted list of facts (rank on points, red lines, dossier reactions, the final) and one muted line «O que te faria mudar». The dossier (`.pt-dos`): the map (mini), since 13-11-2026 a `.dstep` row of pill buttons (each finalist with its colour dot, ✓ when answered, then «Resultado») and three stages, one finalist at a time: a `.dhero` (8 px colour edge, the name at 34 px, agreement and red lines) with the tally as numbers in a row (`.dstat`, no tiles) and two «Como vota» sentences; its proposals one per screen («Querias que isto passasse?», a `.dl` card with two 52 px buttons); then «De quem quiseste mais propostas?» (`.dsum`). Before it, «Os nomes» opens with a lede on what comes next, then a `.fct` table of the finalists and the funnel folded. The older sections, kept here for reference: what it proposed (`.dl` cards with an outcome pill, green «Virou lei», rose «Rejeitada», grey «Em curso», the law's plain head, «Votaram contra», and the two reaction buttons of the red lines), what it voted against, and who it votes with (`.dos-co` bars). On a PC the three law cards sit side by side; on a phone they stack.
- **O teu percurso, the plain sentence and the people (12-11-2026):** a law's head is its plain sentence (`.q-plain`: 22px on a phone, 26px on a PC, ink, weight 650; 18/20px in a duel, 16/17px in a red-line card), with «Título oficial» (`.q-off`, a quiet green link with a ▾) holding the official title and number; while it loads, two `--band` bars (`.q-skel`). The map's dots are Pontos (`.rd .rp`, `fill: currentColor` so one `color` does the neutral → party colour change; 40px, 46px on the big reveal map, 34–38px on the card back's `.radar.mini`); clap = both hands up and a grin, sad = both hands low and a frown, hop/sink once (`.rd.new`). Reduced motion turns all of it off. The A dois line below still holds.
- **O teu percurso, eight acts and a place for each (17-18-11-2026, `scenes.ts`, `hemicycle.ts`):** every act opens on a cover with its own drawing (`.pt-scene`, 360 × 100, the site's greys and greens and the same Pontos: a desk of topics, a stage of bubbles, two desks with stamps, the hemicycle, red tape, a spotlight, two facing, the paper and the urn, the booth), never a party colour and never moving with a score. A pinned act has its own strip (`.pt-stage.st-<act>`: a tint and a dot in the cover's family, warm for the programme sentences, grey for duels, green for cards, red for lines) and a smaller map on a phone (23% of the height). Act 2 is a stage of bubbles (`.pm-b`: a masked Ponto, the sentence in «», the page; signed = green border, claps on the map; silence = a dashed empty bubble, last). The card back of act 4 is the hemicycle (`.pt-hemi`, seats in a neutral per-journey order, lit where the candidacy voted like the reader). «A tua mesa» (`.bd`, act 6): topics × finalists, three small circles per cell (D, F, V: full green in their favour, ring not, faded nothing), a tap opens the cell in place (`.bd-det`), a party header swaps the column, and the «O que defendem os partidos» line (`.dr-line`) sits under it. «O teu dia» (act 8): the hub's deep-green hero and two game-tile hooks (`.dia-hook`) into «Posso votar?» and «Como se vota», then the practice ballot, the candidates and the three end buttons. «E se…» (`.ese`) is one `.choice` row of the three red lines and a green-edged sentence; it shows and never replaces the result. Covers are about 20 words; rule boxes stay folded.
- **O teu percurso on points (20-11-2026, `percurso-pontos.ts`, `.pt-mv`):** every answer is followed by one line of what it moved, `.pt-mv`: pills grouped by value, biggest first, `+` on `--tint-ok` with a green number, `−` on `--tint-no` with a dark-red number, 0 on `--band`; the proposer marked «propôs» in small muted text; masked names («Partidos 1, 7») until the reveal. Points always print with a real minus (−3) and a sign (+3). Bars that show points (`.pv-bar`, `.nm-bar`, `.bb-bar`) fill against the best value on screen and stay empty at 0 or below. Masked map dots are one colour (#8FB9A1) with their number in the label spot (`.rd b.rn`); party colours only after the reveal.
- **O teu percurso, no live steering (20-11-2026):** behind the masks (acts 2–5) the pinned map is still (the act's opening snapshot, no ★, a muted line «O mapa fica parado enquanto respondes: mexe-se no fim do ato.» under it), the points line is anonymous («+3 a quem propôs · +1 a 4 partidos»), and the dots get new places and numbers each act (no glide from an old place: the animation key carries the layout count). Red lines show no live consequence. The life picker has 8 tiles (4×2).
- **A dois, drawn with the explainer's people (12-11-2026, `pontos.ts`):** the same Pontos proportions as `art.js` (dot with face, hand dots, ground shadow), as SVG strings, motion in CSS only so a redraw keeps it. **Superseded 14-12-2026 (owner: no faces, no smiles):** `pontos()` now draws a person as a flat disc with the plain account icon in white and a party as a flat disc (`icon: false`); no eyes, cheeks, mouth, hands or blink anywhere in Vota tu or O que defendem. The lines below about closed eyes and waving are history. The game card (`twoPic`): two greys pass a phone in an arc. «Quem joga?»: both on a small stage (`.duo-stage`) with their names under them (updated as the reader types, without a redraw). The hand-over (`.duo-scene`): the giver **closes their eyes and looks away** (plain arcs, never hands over the eyes, which read as goggles), the phone flies once, the receiver waves; the panel is `--band`. Everything below still holds.
- **A dois:** the two players are the explainer's citizen greys (first #C3BAA8, second #B5ADA5), never a party colour. They may type a name (12 characters, optional, kept only on screen: `data-act-input`, no re-render so the focus stays; the grey dot `.duo-dot` shows its first letter; empty = «Pessoa 1/2»). The turn bar (`.duo-who`) carries the dot, «Vez de <nome>» and «iguais: k de n»; the hand-over screen is a grey panel with the big dot; the back of the card opens with a plain verdict (`.duo-verdict`: ✓ Iguais, ½ Quase, ✗ Separaram-se, ? Sem par; only «Iguais» is filled green), after the law's title; one list when the answers are equal, none for a «não sei». The result is a pale-green block (`.duo-hero`, not cream: no yellow boxes) with «k de 8 respostas iguais» and one square per card in one row (`.duo-strip`: dark green = same, light green = one abstained, white = opposite or «não sei»; the legend names only the colours present), «Mais perto de <nome>» only from 4 answered laws (else «Poucas respostas para comparar»), then «Onde não coincidiram» (every card that was not equal, with its verdict word). «Jogar outra vez» keeps the two names and the way of playing. The names screen also offers how to play (`.duo-modes`, two toggle buttons): «Carta a carta» (hand over after every card, default) or «Um de cada vez» (the first player answers all 8 with the cards shut, the phone changes hands once, the second answers with each card revealed). «Mais perto de» lists the top 3 plus everyone tied with the 3rd; when neither player has 4 answered laws it is one grey line, not two. The gate is kept short enough on a 390x844 phone that both cards clear the site's fixed tab bar.
- **The look follows the site:** light blocks (no dark slab), buttons in the site's green with white type (`--game`, `--game-2`
  on hover).
  - The exception is Maioria (Cartas' dark table, `.g-cartas`), which is dark on purpose: the chamber at night, the law cards white on it.
  - The Funil winner sits on a dark card.
- **The journey (Nov 2026, its own module since 11-11-2026).** `vota-tu-percurso.ts`, address `/vota-tu/percurso` (redirects to `/vota-tu?jogo=percurso`); it is no longer a mode of the Funil, and the old front gate (`.gate`, «Sozinho» / «A dois») is gone. **Since 16-11-2026: 7 chapters / 6 acts, nine candidacies (AD = PSD + CDS-PP once), and the chapter list below is the older eight-chapter build** (act 1 temas · act 2 «O que queres», nine duels of two bills by two different candidacies, authors hidden · act 3 cartas, 10, at most 2 «importa-me muito» · act 4 linhas vermelhas, exactly 3, over all candidacies, a ✕ lands on each dot that crosses and the dot slides one ring out · act 5 dossiê, masks off one tap per candidacy, «Tirar todas», seats, «O que prometeu» · «Frente a frente» only when the first two are within 5 points, replacing «A final» · act 6 boletim; «Duelos» is removed; the map has nine dots pinned at the top from act 2 to act 4; the result page order is the verdict sentence(s) with two truths or an honest tie «Estás entre X e Y» · map with names + share picture (`percurso-card.ts`) · Porquê · Os teus candidatos · practice ballot · three end buttons · «Mais»; the journey is saved in `relator.votaTu.percurso`). Eight chapters from 12-11-2026 (the dossier was added between the reveal and the final), each opened by a **cover** (the big chapter number, the timeline, a one-line takeaway of the previous chapter and, from chapter 3 on, the map): 1 O que te preocupa (up to 3 themes, **ranked**: the 1st is the main theme and gets most cards) · 2 Cartas (12; «Importa-me muito (×2)» is a dashed `.joker` button under the card) · 3 Duelos (6) · 2 O que queres (since 13-11-2026, replacing chapter 4 «Quem se mexe»: the cards' own swipe card, stamps «Queria» / «Não queria», a «Não sei» link; the back names the anonymous author as a `.chip` «Partido N» in its map colour, the outcome as a `.dl-out` badge, and the mini map with the author clapping or sad) · 5 Linhas vermelhas · 6 O dossiê (its first screen is the masks coming off, then the tabs) · 7 A final (skipped when one party is left) · 8 O teu boletim (gains «Tema a tema», `.bt`: one bordered row per picked theme with the main one tagged in green, and «O que te puxou para X» above «Onde X votou contra ti»). **Plain title head (12-11-2026):** `.q-plain` is the plain title (22 px / 650 on a card, 18 px in a duel, 16 px on a red-line card), `.q-sub` the first summary sentence under it (15 / 13 / 13 px, `--muted`), then `.q-by` and the «Título oficial» fold; a title alone says «Título simplificado por IA». **Dossier extras:** `.dos-strip .dots` (14 px dots, `.o-lei` green, `.o-curso` grey `#b9bdb9`, `.o-caiu` red `#c0453a`, popping in 25 ms apart; no motion under `prefers-reduced-motion`) with `.dos-leg` under it; `.bud-bar` (12 px bar, green) with `.bud-n` and `.bud-wins`; `.seats` (12 px dots in the party colour, 35 % opacity, the finalist's at full with a ring) and `.cd` deputy rows (40 px initials in a party-colour circle, `.cd-t` green «★ escreve nos teus temas»). **Result:** `.bv-base` (13 px muted line under the party: what the result rests on), `.bw-cross` (the crossed red lines, listed under «Porque ganhou») (see `funcionalidades.md` 1.30 for the rules). **The map:** you in the middle, one dot per party in neutral colours with no names until chapter 6 (then they flip to the name and colour one by one, furthest first), distance = 100 − pooled %; ✕ badges for crossed red lines. The back of a card shows how many of the 9 candidacies (10 parties before 16-11-2026) voted like you as anonymous neutral dots. **The end (12-11-2026, three blocks in this order).** (1) *Who:* the party in big type on the page (no dark slab), then one square per real law the reader answered, filled green where the party voted like them (`.bv-sq`, the proof you can count). (2) *«Certeza»* as a **path** (`.bp-line`): dots in a row, one per instrument (since 16-11-2026 Propostas, Cartas, Linhas, Frente a frente, Resultado; before: Cartas, Duelos, Linhas, Final, Resultado), each coloured by **the party that instrument led with** (ties: «empate» or the names, nothing measured: «não mediu» / «não houve»); the result's dot is ringed. Heading «Certeza: Dividida · k de m», one grey sentence. The four tiles with a yellow edge are gone. (3) *The ballot* (`.bb`): soft paper (`--paper`, hairlines, radius 10), the header «Assembleia da República · Boletim de treino · não conta», one row per party in the vote file's order (sigla, full name, party-colour symbol, a 34px square inside a 44px tap area). **The cheat-sheet sits in the margin outside the paper** (`.bb-cab`: the pooled % per party, a thin bar, ✕n for red lines crossed; the best is ink and green) and can be hidden («Esconder a cábula»: on the day there is none). The cross draws itself in two strokes; **«Dobrar e meter na urna»** folds the paper (1.25 s) into a ballot box and leaves one line, «Votaste. No treino.» (never stored). The old 6-column grid (Cartas, Duelos, ✕, Final, box) and the cream zig-zag result block no longer exist. «Caso aberto» (`vota-tu-quem.ts`, styles `.qz-*` and `.cq-*`): see «Caso aberto · the line-up» below (redrawn 20-11-2026). The hub door shows three grey suspects with an ink «?».
  The seat card (share image) is cream `#FFF7DD` with ink, muted and green type; the parties' colours appear only in the dots. «Os teus deputados» is a closed `.dep` fold under the boletim, loaded on open. Every law card (the swipe card, the duel sides, the red-line cards, the blind duel) leads with its short text (`.q-plain`, resumos.json `cardText`) and one line, «Resumido com IA» (`.q-by`), the only thing a card says about how it was made; under it two closed folds: «Ver descrição completa» (`.what`, the E3 summary with page links) and «Ver título original e texto» (`.q-off`, the official title and the link). A law with an AI package leads with its card text, «Explicado com IA», and its first fold is «Ler mais» (was «Explicação» until 04-12-2026). **Since 11-12-2026 (owner: hard to see, text too small)** «Ler mais» is a bordered 48 px row with a chevron (`.rule.what`), and the six sections read at 16 px under plain green 16 px headings (`.ex-h`, no capitals); «Na prática» lines are tinted rows (`.ex-np`) with their «Hoje: / Com esta lei: / Diferença:» label in bold. No small text on a game card: the situation line is 19 px, the glossary 17 px; the law's author and fate sit under the answer, not under «Título oficial». No black fills for marks: the red-lines counter is `--pos-c`; after the vote the back opens with the simple title (`.fb-t`) and the author line (`.fb-meta`), then who voted like you, then «Detalhes». A short text that names the author waits for the back of the card, as the summary does. The blind duel keeps the folds beside its button (`.prop-w` / `.prop-f`), since a fold cannot sit inside a button. The hub keeps the `.feat` shape and is reached from the bar's "Vota tu" link,
  the result's "Jogar outro jogo" or `?jogo=hub`; the three games are unchanged. In the card round a quiet grey sentence (`.cert`) sits under the dots (in the journey the card's back shows the anonymous dots instead); the "Isto afeta-te?" toggles reuse the sub-theme chip row (`.choice`). **The record and the seat (R3):** the reader's dot on the home hemicycle is the only outlined dot on the site (ink stroke 1.5); grey in the centre of the floor until revealed, then it glides (600 ms, off with reduced motion) to the floor in front of its bench.
- **The Jogar door's hub:** a featured game card in the `.feat` shape (radius 14), then the doors.
  - "Como funciona o Parlamento?" is a quiet link in the featured card's shape, not a fourth game.
  - «Primeira vez a votar? Testa: posso votar?» is a second quiet link in the same shape (a button, `data-act="open"`), not a fourth game: the lede and the featured draw stay at three.
  - On a phone the hub has no outer panel: the page is the app's screen.
- **The record page (Nov 2026):** `/vota-tu/registo` (`registo.component`, noindex, not in the sitemap) is a plain L3-style page, no cards: "O teu lugar" (`vp-hemicycle [you]`, the party shown directly because the reader came on purpose, the rule behind a `Regra` fold), "O teu Parlamento vs. o real", "Onde discordas de <código>" (only when the seat is measurable), "Todos os teus votos" and "Os meus dados" (download JSON, delete with a second tap). Only site tokens; the seat dot stays the only outlined dot. The hub links it with one quiet row under the caderneta (`.cad-reg`).
- **«Às claras» (24-11-2026, `.ac-*`, `vota-tu-claras.ts`, `funcionalidades.md` 1.59).** Vota tu's light page; the first screen is the Questionário's (`.intro`, the life tiles, «Com quem jogas?») with three deep-green lanes Diz · Propõe · Vota. **A card is face-down until the round turns:** a number in a grey circle and «Frase 3 · de quem?»; «Virar as cartas» turns every card once (`.turn`, a quarter turn), the card goes band-grey and the face, the code and the full name appear. **No coloured stripe on any card** (owner, 24-11-2026: «everyone has it»). Two laps of three rounds; between them «Até agora» (the end screen's rank). The answer cards are portraits (`.ac-ret`): each line of what the reader saw carries their own answer (`.ac-you`: «concordaste», «votavas sim», «como tu» green / «ao contrário de ti» muted), the totals in one quiet line (`.ac-sub`), the reader's points in a yellow chip. Proposals: a small kind tag («Lei», or «Recomendação ao Governo · não é lei» in green-soft) and the **plain title** (`.ac-t`, never the long card text; the official title only when there is none, smaller). The outcome lands as a stamp (`.ac-stamp`: Virou lei / Aprovada green, Aprovada double-bordered; Rejeitada ink; Em curso dashed grey): **red only ever means «contra»**. Answers: two buttons per card (`.ac-yn`), the chosen one deep green. The button «Virar as cartas» / «Próxima ronda» is sticky above the tab bar. The end is the shared end screen, then «A resposta» (a deep header, Frente a frente chips, the answer cards `.ac-fi`: Diz · Propõe · Vota rows, a vote bar F/A/C, one yellow counted gap line, «Ver tudo»). Frente a frente rows: the title, then both parties' votes on one line under it (a phone keeps the title wide); 6, then «Ver todas». Two columns from 760px.
- **«Diz e faz» — RETIRED 24-11-2026, replaced by «Às claras» (above); kept here as history (redrawn 20-11-2026, `.dz-*` removed with `vota-tu-diz.ts`; `funcionalidades.md` 1.44 and 1.51).** A light page like the Funil and Às cegas; the navy stage, the curtain and the sticky audience are gone. **Its own picture is the board** (`.dz-board`, Cartas' scoreboard in the site's greys): every mask in one row on `--band`, in mask order, two bars over each, **Diz** solid (the quotes you applauded) and **Faz** hatched (the bills you wanted), drawn with `S.anim` so a bar glides up from its last height. The two voices on stage stand up (scale), the others' faces wait at half strength; a voice you applaud hops with both hands up and a green «+1» (or «+2») floats over its bars (Cartas' `.plus`). Act 2 opens with the four finalists hopping and the others stepping back, faded and grey (`.dz-board.cut`, once), and one green line saying so. The quotes and the bills are Às cegas' `.prop` cards with the yellow «ou» between them (side by side for quotes, stacked for bills on a phone): a head row with the masked grey Ponto and «Voz N», the quote or the bill, «Programa de 2025 · pág. N» or «Resumido com IA»; the picked card takes the green ring and its speaker bows; the outcome stamp (lei green, rejeitada red, em curso grey) lands on both bills. «Importa-me muito (×2)» is the dashed `.joker` pill (green when armed), «Nenhuma das duas» a plain `.link`. The cover is the board with sample bars, the `.intro` and the programme themes as site `.tile`s with the tap order (`.tnum`). The bet is Às cegas' `.guess` grid. At the reveal the board turns each fallen mask round into its colour and code (`.dz-bc.flip`), and one `--band` row per fallen mask (Ponto, code, name, «Voz N», the two count bars) slides in, newest first, with no colour strip. The end picture (`.dz-pic`, far to near, «tu» last) and «Isto disse → isto propôs» are unchanged. Grey until a mask falls: colour is for who it is. All motion stops with `prefers-reduced-motion`. **Sitting out (rule D, 16-11-2026):** a candidacy too thin in a theme does not play that theme's duels and does not lose for it; its row says «não jogou neste tema» (`.dz-sit`), and a theme with fewer than 4 playing candidacies is a disabled tile with one muted line on the cover.
- **~~Every game's first screen~~ — SUPERSEDED 09-12-2026 by «A abertura dos jogos» above (the single-screen `entry()` with `.ready` bar is gone). (07-12-2026, `vota-tu-entry.ts`, `funcionalidades.md` 1.78; plan `docs/ToDo/plano-biblioteca-padrao.md` F11).** One template, `entry()`, in this order: the strip (`bar`, no step, no «Recomeçar»), a `header.entry-h` (`.entry-k` the game's minutes, then the h1 = **the game's question** from `catalogo.ts`; the name is the strip), a game's own block (`extra`: Às cegas' favourite party, Dizem e fazem?' three lanes, made light), «Com quem jogas?», «O que queres mudar?», the sticky `.ready` bar with ONE status line (`entryStatus()`, singular «tu» everywhere) over ONE full-width «Começar», and one short «Regra» fold (`catalogo.ts` `rule`, 3 sentences at most). A theme tile shows the bare number; the unit is said once under «O que queres mudar?» («Em cada tema, o número de leis.») and in the tile's accessible name. The hint wording: «A carregar…» · «Escolhe pelo menos 1 tema.» · «Escolhe mais N partidos, ou Todos.» · «Só N leis em {temas}. Junta outro tema.» · ready «N leis de {temas}.» (or «de todos os temas»). A disabled «Começar» is the `--line` grey with muted text, never a faded green; the reason is the line above it. Same minimum height on every game. **Faz maioria's entry is light** like the others: the dark table (`.vt.g-cartas:where(:not(:has(.scr.entry)))`) begins at the agenda. Às cegas keeps its bracket frame only on a wide screen (hidden on a phone, where it pushed the title down). Linhas vermelhas (no funnel diagram on its entry) and A dois (its stage and the two name fields are the `extra`; «Escolhe…», singular, like every game) use `entry()` too. O teu percurso keeps its covers and acts; its act-1 «Com quem jogas?» is the same picker (`fieldBlock()`, 3 to 5, drawn from the journey's own pick) and its «Continuar» sits in the same `.ready` bar over the same status line. Posso votar? has no pickers: its loading screen takes the strip without «Recomeçar». **One «Verificado» date:** every game prints it as `dateNum` (03-12-2026, from `core/format`), in the pool rule, the Dizem e fazem? and A dois footnotes, Posso votar?' source fold and the cards' «Votada a»; no game has a date formatter of its own. This supersedes the next bullet's «`.vt-ask` / `S.importa` where a game has no picker of its own» for these games.
- **«Com quem jogas?» and «O que queres mudar?» on every first screen — superseded by the bullet above for the four games it lists (20-11-2026, `funcionalidades.md` 1.53).** One look for both, Percurso's: «Com quem jogas?» is the `.pt-field` section (`.vt-field`, `S.fieldPicker`): an h2, one muted line with the floor in bold, «Todos os N» then one `.choice` chip per candidacy with its colour dot, a hairline under it. «O que queres mudar?» is an h2 of the same size (`.vt-ask`, 22 px) over the life cards or the theme tiles (`S.importa` where a game has no picker of its own). On the Cartas felt the same pieces take the felt's surfaces (`--deep-2`, `--deep-3`), white text, and yellow for what is chosen. Às cegas' first screen is its frame with the empty bracket: byes stay empty circles.
- **The Às cegas bracket (`.brk`, 12-11-2026):** drawn from geometry, not by eye: five even columns (Pré · Quartos · Meias · Final · Campeão), every slot exactly halfway between the two that feed it, rounded elbows, nothing outside the viewBox (320 × 330; "Campeão" used to be clipped at 312). Three states, three shapes: *a jogar* (yellow with a pulsing ring), *passou* (filled green, the winner's path drawn green), *saiu* (hollow, faded). The champion slot is dashed until chosen, then yellow with a tick. Still anonymous: no slot has a name. The champion node's class is `ch-node` (`.champ` is the pick card).
- **The games, one action each (24-11-2026, `funcionalidades.md` 1.61):** Funil eliminates (swipe cards, red lines), Às cegas duels (blind pairs, best of 3), Caso aberto guesses the author, A dois compares two people, **Maioria builds** a majority, Às claras answers **and bets** («Palavra dada»), the Questionário answers questions. A new game needs an action none of these has.
- **«Maioria» (24-11-2026, `.mj-*`, `vota-tu-maioria.ts`).** Dark like the Cartas it replaced. The agenda: white law cards (`.mj-ag`, the shared `lawHead` and folds) with two `.ob` buttons, «Aprovar» green-soft / «Travar» rose when pressed, the card border in the same colour. The chamber: `majorityHemicycle` (seats of the majority in the candidacy's own colour, the rest `--deep-2`, a dashed yellow tick over the middle for 116); a candidacy that joins lights up seat by seat (`.pop`, 5 ms a seat). Under it the big seat count (`.mj-n`, yellow once it reaches 116) and the candidacies as `.mj-p` buttons (dot, code, seats; pressed = white with the party colour as an inset ring). On the right (sticky chamber on the left on PC), «Objetivo» (`.mj-goal`) and one `.mj-m` row per law: «Aprovar»/«Travar» tag, short text, a bar of the majority's deputies in favour with the 116 line (`.mj-bar s`), and the verdict; yellow border and bar when it goes the reader's way. The door picture is a small half-lit chamber (`S.maioriaPic`, `.pic-mj`; in the header menu, two `.arc`s).
- **«Dizem e fazem?» since 3-12-2026 (`funcionalidades.md` 1.69; replaces what the two entries around this one say about laps, card heads, plain titles and the bet slip).** Three rounds once, each in 1 to 3 steps; no «Até agora». The rounds are told apart twice: the top bar `.ac-path` (three `.ac-seg` stretches, label 12 px caps, one dot per step; `.now` green, `.done` ink with ✓) and a round screen before each round (`.ac-round`: band-grey panel, `.ac-rk` «Ronda 2 de 3» green caps, the name 34 px, one line, «Começar»). The bets' count (`.ac-tally`, `.ac-betend` «APOSTAS») is grey too: muted caps label, `--band` panel; nothing yellow in this game any more. A face-down card has **no head**: the sentence or the proposal is the card; the party head (`.ac-h`: face, code, full name) appears only when it turns. Proposals: kind tag, the **simple title** (`.ac-t`, 18 px, never clamped), then the shared `S.cardFolds` («Ler mais», «Ver título original e texto»). A turned Votam card starts with `.ac-by` («Proposta de X · date», clear of the stamp). The bet is a quiet optional line (`.ac-bet`: grey `--band`, solid `--line` border, rising in only the first time it is drawn (`.rise`: every tap redraws the round), «APOSTA» small caps muted, the question, two 64 px `.ac-yn.sm` «Sim / Não» beside it; no yellow). `.scr.ac`, `.ac-rh` and `.ac-cd` are one `minmax(0, 1fr)` column.
- **«Palavra dada» in Às claras (24-11-2026, `.ac-bet`; superseded 3-12-2026, see above).** Under an answered sentence card (Dizem rounds only), a dashed soft-yellow slip: «PALAVRA DADA» small caps, the question, two `.ac-yn.sm` buttons «Aposto que sim / não». When the cards turn the slip becomes the verdict (`.ac-bet.done.ok`: green-soft, green «✓ Acertaste»; `.ko`: white, «✕ Falhaste») and lands after the stamp. The round's count (`.ac-tally`) sits under the round heading; «Até agora» and the end carry `.ac-betend`.
- **Each game's own answer (24-11-2026, `funcionalidades.md` 1.60).** Maioria ends on «Com quem precisavas de governar?» (Cartas, which it replaced, ended on «the party closest to you»). The Funil adds «Em quem nunca votarias?» (`.nunca`: a ruled-off section under the result, an uppercase green h3 like `.rp-s`, one `.rl` per party that crossed a line with its lines as `.prova-l`). Às cegas asks «De que partido gostas mais?» on its first screen as a `.guess` row (pressed = green border, `aria-pressed`) and answers it under the champion's full name (`.fav-res`, bold first sentence).
- **After the answer, «Duas filas» (owner pick 11-12-2026, `docs/prototipos/resultado-carta-2026-12-11.html` A; `S.sides` / `S.sidesOf`).** Every game draws a card's result the same way: a green row «✓ Como tu» (`--pos-f` at 10 % on `--bg`), a red row «✕ Ao contrário» (`--pos-c` at 10 %), a grey `--band` row «Abstiveram-se» only when there is one; the parties as white pills with their colour dot, the author with a yellow «propôs» tag; «Sem voto claro: …» in one small muted line (a candidacy whose groups split counts here). No points on the card (they are the end screen's). «Não sei» / «Abstenho-me» = «A favor» / «Contra»; A dois says «Como vocês» when both answered the same, «A favor» / «Contra» when not. Used by the shared card back (Linhas vermelhas, O teu percurso), Rápido e simples, A dois and the Dizem e fazem? vote cards; the finals between finalists keep their points line. The fate line (author · aprovado) sits above the rows.
- **«As tuas respostas» (owner 16-12-2026, option G of `docs/prototipos/relatorio-jogo-2026-12-16-3.html`, `S.report`, `endScreen({ report })`).** Replaces the «Porquê» fold on all six end screens. Kicker «Como chegaste aqui», heading, one muted line («N contam para o resultado · toca para ver os partidos»), then one `<details>` row per answer: the answer pill (`.rpt-a`, green «Sim/Concordo/A favor/Aprovar», red «Não/Discordo/Contra/Travar», neutral otherwise; Às cegas shows the law's author) and the question or card text, nothing else. A tap opens up to three lines on the band: ✓ parties that voted like you, ✕ the other way, – in between (muted). Answers that do not count sit in one muted line at the end («Não sei» não conta; A dois: «Sem posição comum»). All pills of one report share the longest word's width; on a phone a long word sits above the question. A game may put one short line above the rows (Linhas vermelhas: the final decided early; Faz maioria: the best possible count). No sentences per party.
- **«Conhece melhor» (owner 11-12-2026, `S.goOn`, `endScreen({ go })`).** Every game's end screen, between «As tuas respostas» and the end buttons: up to 3 result parties, one row each (colour dot, code, then three pill links «Página» · «Propostas» · «Votos»: `/partido/<slug>`, `/iniciativas?partido=&tema=&sub=#lista` in the reader's first theme, `/partido/<slug>#como-vota`). In-app navigation (`a[data-in]`, caught by `vota-tu.component`); the AD links its first group (PSD). On the felt the pills are yellow on `--deep-2`.
- **«Da última vez» (owner 16-12-2026, `S.lastTime`, `endScreen({ last })`).** Under the result headline of every game: the muted words «Da última vez» and the previous result as party chips, one line, no sentence; nothing the first time. Kept only in this browser. The second end button reads «Jogar com leis novas»: seen laws are kept in the browser, so the next game deals unseen ones first.
- **Linhas vermelhas between the rounds, B «O funil» (owner 11-12-2026, `docs/prototipos/funil-rondas-2026-12-11.html` B).** The end of round 1, the red lines, «who goes to the final» and the result each open with the strip `.fr-rounds` «Cartas · Linhas · Final · Resultado» (done ✓, now green; on a phone only the current name), and the funnel is the picture (`funPic`: edges only, no fill, `--line-strong`; flat balls in party colours that fall in; the reader's red lines in `--pos-c` across the glass; the finalists, or the bigger winner, out of the spout). Words: one heading («Estes 5 entram no funil», «Traça as tuas linhas vermelhas», «PCP, IL e BE passam as tuas linhas»), «Ficam de fora» as grey pills, the stuck parties with one red dot per crossed line and their −3, and a CTA that names the next round («Ronda 2: as tuas linhas vermelhas», «Ronda 3: a final» with a small second line). Bars, cards, points table and rules are one closed fold each; the result keeps the hero and the picture, the rest is under «Mais». The three-box funnel strip stays only on the card rounds.
- **A abertura dos jogos (09-12-2026; plan `docs/ToDo/plano-abertura-jogos.md`, built in phases F2–F11).** One shell for the games' first screen, `entry()` in `vota-tu-entry.ts`: strip → header (a 52 px emblem, the minutes, the game's question) → a step bar «Partidos · Temas · own step» (done steps ✓ with a spoken name «Partidos, feito», tap one to reopen it; the «Já!» goal node was cut 10-12-2026) → ONE pane per question → Voltar + ONE sticky CTA that says what happens next and carries the count (`entryCta()`: «Jogar com todos», «Seguir com 3 partidos», «Escolhe mais 1», «Escolhe pelo menos 1 tema», «Começar · 87 cartas»). **Every party step opens with 0 parties in («Todos» off), every time a game is entered (owner 11-12-2026)**, so D4 (a tab that already has a theme pick opens on the last step) only applies to a game without a party step. Rápido e simples has no «A tua vida / Temas do Parlamento» switch: life cards only (`topics.lifeOnly`, owner 11-12-2026: a simple game has one list). After the last step a short opening scene in the game's own dress plays, with no 3·2·1 numbers and no «Já!» (both cut 2026-12-10) (`entry-scenes.ts`, beats of 380 ms, ≤ 1.65 s; the scene alone, centred in the screen at 1.3× (1.6× on a computer), no step bar and no visible caption, only a hidden live line with the game's name; one tap skips it; reduced motion = nothing drawn, the game starts after 300 ms), then the game starts. **One world per game, no random:** each game has its own fixed party picker and theme picker, drawn from the game's own picture (the funnel, the bracket, the chamber, the stamps, the line). Picks live in `fieldPicked()` / `TEMA` only; picker taps are patched in place (`paint`), never redrawn, so every transition runs. «Todos os N» is an on/off switch: on = every party, off = none (owner 11-12-2026, replacing the 10-12 «only turns on» rule and its hint); a tap on a party while it is on takes out only that party and the switch goes off. **«O mais importante» (11-12-2026):** every game shows the three slots «1 O mais importante · 2 Opcional · 3 Opcional» over its theme picker (the Linhas vermelhas, Às cegas and Dizem e fazem? cards keep their own number too), the hint says «O 1.º dá mais leis/cartas/perguntas/propostas», and the order WORKS: the deck is shared by tap order with the Percurso's own `cardQuotas` (2 themes 3 : 2, 3 themes 2 : 1 : 1; 10 cards = 6 · 4 or 5 · 3 · 2), via `scoring.quotaDeal` / `S.temaDeal` in Linhas vermelhas, Faz maioria and A dois, `scoring.openRanks` in Rápido e simples (it picks as it goes), and first-theme-first order in Às cegas and Dizem e fazem?; a theme with too few laws gives its place back. The theme hint turns into «Já tens 3. Toca num escolhido para o tirar.» when the cap is reached, and a theme with 0 items is not listed. **Navigation (10-12-2026, plan `docs/ToDo/plano-jogos-7-8.md` F2):** the game bar's left button is «‹ Jogos» (act `games`, 44 px) and every end screen ends with the same column `endButtons()`: Partilhar o jogo · Jogar outra vez · (a suggested next game, if any) · Todos os jogos; `games` opens the hub scrolled to its list of games (`#dr-jog`). A dois' people are the plain account icon in every scene (no faces). Disabled tiles stay solid. Taste: no outlines on balls, no 3D, no gradients (the funnel glass and the felt's green glow excepted), nothing semi-transparent for state, hover never beats picked, landing animations only when something goes in. Pickers built so far — Linhas vermelhas: **O funil** (one glass stroke, flat balls that fall in and pile 1·3·5 in fixed slots, 54 px apart) + **Tema no funil** (a white card with the real glass, small and centred; the theme's ball waits over the rim and, picked, drops in with gravity, squashes, bounces once and rests; the glass dips under the hit). **Às cegas:** **Tapado na cor** (flat discs that go dark with a «?» and a thin ring, kept on purpose) + **Disco tapado** (a grey «?» disc on the card; picked, it turns green and shows the theme's icon) and an optional own step **Favorito** (heart on a disc). **Dizem e fazem?:** **Capa lisa** (white covers with a party-colour spine; the JPP is an empty «sem programa nacional» slot) + **Das palavras à lei** (an open quote «» while it is only words; picked, it becomes «Art. N.º» in the tap order). **One theme card for three games (10-12-2026, prototype `docs/prototipos/menus-temas-2026-12-10-6.html`):** Linhas vermelhas, Às cegas and Dizem e fazem? share one flat card (`themeCards()`, `.ent-cards`/`.ent-card`: `--band-2`, picked = `--green-soft` with green text, the tap order as a big number on the card, and since 11-12-2026 the slot strip above); each game draws its own mark on it. **A dois:** **Discos** (two grey account icons at the ends of one hairline, flat discs on it) + **Balões** (floating speech bubbles that land in «falamos de…») and the own step **Nomes**. **Rápido e simples:** **Hemiciclo** (the 230 real seats of `hemicycle.ts`, a wedge per candidacy in `UNITS_ALL` order, plain dots, floor 4; the parties under it are bordered pill buttons, picked = tinted with the party colour, 11-12-2026) + **Cartões da vida** (line icon in a soft square, badge 1·2·3). **Faz maioria:** no party step (a majority counts seats; final) and **Cartas na mão** (a true circular fan of white cards on the dark felt; more than 8 cards, i.e. the 13 areas, wrap instead of fanning). All six games use the shell; the old entry is gone. Dizem e fazem? also has an end moment (`.sig-ac`: three lane bars fill to the top candidacy's share of Diz · Propõe · Vota, shrink back, the top candidacy lands; ties show all).
- **One signature moment per game (24-11-2026, `funcionalidades.md` 1.62, `.sig`).** At the result each game plays one big moment no other game has, over the screen (fixed veil, about 2.6 s, then it fades to the result underneath): **Funil** — the funnel's parties fall into a grey cone, all but one are thrown out, the one left drops through the spout; **Às cegas** — the champion's striped tarja, big, gets a tug and tears off; **Caso aberto** — a manila folder shuts and the rust «Caso fechado» stamp comes down; **A dois** — the two Pontos walk toward each other on one line and stop as far apart as their answers («6 de 8»); **Maioria** — the hemicycle fills seat by seat, the 116 line flashes yellow, «Maioria» lands (on `--deep`); **Dizem e fazem?** — since 09-12-2026 (F9) a light one: the three lane bars Diz · Propõe · Vota fill to the top candidacy's share and shrink back, then the candidacy lands (the old black screen stays removed); **Questionário** — the answers pour into one circle in the party's colour («Não sei» stays put; a tie splits the circle). Same frame for all (`.sig-k` label, `.sig-who` big chips, `.sig-w` word); played once per result (`sigArm` at the step before, `sig()` on the end render; a re-render carries on via `--t0`). Decoration only: `aria-hidden`, no clicks, `display: none` with reduced motion — the result underneath says the same in words.
  - Swipe cards are shared, and their stamp sits on the trailing edge.
  - **«Posso votar?»** (not a party game, so it is not on the caderneta) uses the same card frame (`cardShell`) with two stamps, «Sim» (right, green) and «Não» (left, **ink**: red is kept for «contra», never for a wrong answer); `bindSwipe` is sideways-only (right and left, **in every game**; Abstenho-me and Não sei are buttons, never an up or down swipe, so a finger on a card scrolls the page: `touch-action: pan-y`, and a gesture the browser takes for a scroll puts the card back and answers nothing), the arrow keys do the same (← Não, → Sim), and two buttons sit under the card. **The queue (11-11-2026):** above the card, six grey dots and the ballot box; you are the green dot. A right answer moves you up one place (the dot ahead steps back, the engine slides each `[data-fk]` dot), the sixth takes you into the urn, a wrong one moves nothing: nobody is sent back and nothing is lost. After the swipe the back face says «Certo.» or «Errado.» in plain words (no verdict boxes in red or green), then the official answer word for word: the first sentence in bold, and a bare «Sim.» or «Não.» (which says nothing alone) shows the short rest whole, a long rest sits behind «Ler a resposta toda»; then a closed «Fonte» fold. **«Seguinte» wakes after 450 ms**, so a double tap cannot skip the answer, and the focus goes to the question or to that button. End: «Sabias N de 6.», one line under it («Chegaste à urna.», «Quase na urna.», «Ficaste a meio da fila.», «A fila ainda é longa.»), one square per card (**filled = certo, hollow = errado**: shape, not colour), the fixed end buttons first, then closed: the answers (open, with «(N erradas)», when something was missed) and «Para ler: depende do caso». **Which cards score** (`isScored`, `primeira.ts`, a rule on the text, tested): the answer opens «Sim» or «Não», its first words are not conditional («, se», «, em») and the question is not two questions («O que devo fazer…»). The rest are never drawn; they wait in «Para ler», without points. A round is 3 Sim + 3 Não of the scored cards. A 11-11-2026 reading gives 8 scored cards (3 Sim, 5 Não): too few to stay fresh over many plays, so widening the card rule of the step is the next gain, not this screen.
  - Party chips are pills sized to the name. **In the blind round they are neutral dots with no letters.** At the cut they flip
    one by one into the real colour and name.
  - Red lines and cards: soft green means "tem de passar", soft rose means "não pode passar".
  - Best of 3 shows the same three neutral dots on both cards: how far the match is, never who leads.
- **The pool (all games):** laws about the Autonomous Regions (title says Açores, Região/Regiões Autónomas, da/na Madeira; `REGIONAL` in `vota-tu-data.ts`, 10 of 607 today) are left out, since only part of the country votes on them; the published scope text says so. The match is case-sensitive on Madeira ("madeira ardida" is timber).
- **The rules the user set:**
  - **the game decides**, not a recommendation;
  - red lines cannot be skipped;
  - **no yellow warning boxes** (plain grey notes instead);
  - **fixed end buttons in one column**: share, another game, again;
  - **less text**: the short answer first, the path folded.
- Official vote descriptions appear **word for word** under a red line. Long official notes sit behind a tap.
- The receipt at the end has a zig-zag bottom edge. Its lines open to review a card: full title, result, and how every party
  voted.

**The shelf, six games (3-12-2026, `funcionalidades.md` 1.67):** one grid, no group headings and no fold (1.68): Rápido e simples · Linhas vermelhas · Às cegas · Faz maioria · Dizem e fazem? · A dois (renamed 3-12-2026 from Questionário, Maioria, Palavras e votos; ids, routes and the /vota-tu/palavras-e-votos URL unchanged) (`ALL_GAMES` in `catalogo.ts`); 3 across on a PC, one row each on a phone. *Thumbnails (1.70):* every tile opens out while it is pointed at (hover or focus) and folds back when the pointer leaves, with CSS transitions and nothing on a loop, like the card fan of Rápido e simples and the Às cegas bar. «Linhas vermelhas»: three dots (top and both sides) move in around you all at once, starting gently and gathering speed smoothly, and go straight back fast on leave (`imanPic(true)`; the Funil gate card keeps its loop). «Dizem e fazem?»: at rest a fanned hand of three edged cards, «diz» in front, «propõe» and «vota» (a ballot with a green ✓) behind; it opens into a row in one smooth move, then the labels, arrows and a ✓ stamp; it folds back fast. «A dois»: two Pontos in the citizen greys side by side with the phone; they move apart, their smiles open, ✓ over one, ✕ over the other, a yellow «≠» between them (`DZ_PIC`, `DUO_PIC` in `vota-tu-hub.ts`; each person is drawn once and only the mouth changes, so nothing flickers). The party picker is not on the hub: each game has «Com quem jogas?» on its first screen. «Quem escreveu isto?» is retired (`?jogo=quem` opens Às cegas). *Às cegas' result:* the verdict, then one paragraph of counts by candidacy («Escolheste 12 propostas. Eram: 5 do CH, 4 do PS, 3 do L.») with the favourite's comparison folded in. *Palavras e votos' result:* leads with «Passaram das palavras à lei?» (one sentence, then one line per party: escreveu · propôs · virou lei), the bets, and the ranking second under «Com quem concordas, pelas tuas respostas»; `.ac-steps`. «Virou lei» means published, and only that: the 1st-lap bet says «aprovada numa votação» (1.68). The bets box's yellow label is `.ac-bl`.

**Caso aberto (retired 3-12-2026; its line-up and the cork are gone, only A dois' classes that kept the old `.cq-*`/`.qz-*` names remain) and A dois · the line (redrawn 20-11-2026; rules unchanged except A dois' turns, `funcionalidades.md` 1.51).** Both are light pages on the older games' frame, each with one picture of its own, the way the bracket is Às cegas' and the funnel is the Funil's. No cork, manila, rust, navy or table: site tokens only.
- *Caso aberto's line-up* (`.cq-*`): the suspects (2 to 4, from «Com quem jogas?», one column each, `--n`) as Pontos in their colours, with their names (they are known from the start; the authors are not), standing on a plain `--band` strip: no wall of lines and no grey floor lines (20-11-2026: they read as a chart that never came). They are the guess buttons: the one you point at steps forward (scale, green floor line), one ruled out by the clue fades with its name struck through. At the answer the author hops with both hands up (green floor line), a wrong pick sinks with a frown, the others wait at 55 %. Under each suspect, one dot per bill of theirs seen: filled green = you wanted it, a grey ring = you did not; the new one drops in. Legend «● querias ○ não querias». The cover: four grey suspects with «?», the `.intro` with «Como funciona» as three numbered lines (`.cq-how`: Querias? / Quem a escreveu? / A acusação, each with what it counts for), «Como jogar» as a three-column `.choice` row (O caso, Rápido, A dois) and the themes as site `.tile`s, «Todos os temas» first; a tap opens the case. A round: the swipe card's frame (no swipe), the question as a `.cg-h` heading, the line-up, «Queria / Não queria» as two `.btn`s (green-soft when chosen, sticky above the tab bar on a phone), then the clue as Às cegas' `.clue` block («Pista») and «Tenho a certeza (×2)» as the dashed `.joker`. After the answer: the card's back, the line-up, «Próxima prova» (sticky). From 900 px the card sits on the left and the question, line-up and answers on the right. The accusation is the line-up with `data-act="cq-accuse"`. A wrong answer is said in ink, never red (red is «contra»); in Rápido a wrong pick takes an ink ring, the right one green. «Caso fechado» is an ink stamp. The folder handed over in A dois is the site's paper and hairline with an ink «?». Confetti only in the author's colour and greens.
- *A dois' line* (`.dm-*`, `line()`): one line on `--band` with the two players (the `CITIZEN` greys, never a party colour, names under) at its ends. The gap between them is the mean of the cards so far (Iguais 0, Quase ½, Separaram-se 1, «não sei» not counted): from 24 % of the width (always the same) to 86 % (always opposite), 62 % before any card. The candidacies sit on it between the two as neutral grey dots, nearer the one they voted like more often (`.5 + (b − a) / 2m`), in up to three rows when close; everything glides (`S.anim`, 0.7 s). After a reveal both players grin with hands up when equal, frown with hands low when opposite. The end picture is the same line, bigger, the dots in their colours, with one row of named chips under it in the line's order («Ana ← … → Rui»): never colour alone. A round is the Funil's swipe card (`S.swipeCard`, `S.swipeButtons`, sticky above the tab bar), a turn row (the player's `.duo-dot`, «Vez de <nome>», «Lei n de 8», no coloured strip), the hand-over scene between the two answers, then the card flips for both: the law, the verdict (`.duo-verdict`), both answers with their dots, who voted like each (chips by group), and «Seguinte» (sticky). The names screen: the two Pontos on `.duo-stage`, the `.intro`, two name fields, the life cards, `.ready` with «Começar». «O acordo»: `--band` rows that turn `--green-soft` when settled, four 48 px buttons, no edge strip. Motion stops with `prefers-reduced-motion`.

Quick game «Questionário · 10 perguntas» (Nov 2026, `vota-tu-mini.ts`, rules in `mini-rules.ts`): reuses the life-card tiles, the party field picker, `.btn`, `.rank` and the end screen; its own parts are the question (`.mini-q`, 24 px, bold, one idea), the optional situation line (`.mini-sit`), the gloss line under the question (`.mini-gl`), the two big answer buttons (`.mini-ans`: Sim primary, Não beside it, «Não sei» a link below), the points list after the answer (`.mini-pts`) and the «Recomendação ao Governo · não é lei» tag (`.mini-tag`) over a resolution's card. Phone first. The start screen says how many questions exist for the choice and, under 10, asks to add another card. Scoring here (not the other games): the proposer counts 2, not 3 (`MINI_AUTHOR`), so a proposal never outweighs two votes; the picker gives one proposer at most 2 of the 10 questions and avoids a sub-topic already asked.

### 13.2 The explainer: "Como funciona o Parlamento" (`web/public/explicador/`)

A step-driven animated story in four parts (1 partidos · 2 Primeiro-Ministro · 3 lei · 4 como se vota), built with GSAP outside Angular. **Its
art bible is [`design-explicador.md`](design-explicador.md) ("Pontos")**, which rules for everything inside the stage. In short:

- **Every person is a dot with a face,** and a dot is a seat. One function (`person()`) draws them all, so nothing drifts.
- **The palette:** the Relator tokens, vote colours for votes only, **fictional party colours** (they differ on purpose from
  `party-colors.ts`), and fixed warm greys for the Presidents and "you".
  - Each phase has a background of equal lightness: cream, sky, sage, sand, lilac, blush or paper.
  - Flags are always the real `#046A38` / `#DA291C`.
- **Form:** no outlines; soft rounded blocks; two tones per object; light from the top left; an ink ground shadow as the only
  depth; windows are dots; no text in the art.
- **Motion vocabulary:** pop, move, land, hop, exit, and elastic for celebration only. Crowds always stagger. The carried object
  is the transition. No dead frames.
- **Step mode:** one action = one logical step, played on the clock and rewound on the way back.
  - The phase bar is a segmented pill, and the next button ("SEGUINTE →") sits in the thumb zone.
  - On PC, the captions sit in a left column and the art fades in across it. The phone layout is the reference.
- **Sets** (`sets.js`, `SETS.*`) are the only places: hall, arched window, Lisbon on the horizon, lamp, Conselho room, calçada,
  closing board, a hall at home, a street, a clock that shows a number, a calendar sheet. Parts *place* sets and never copy them. Ambient life is real things moving (birds, clouds, a lamp's glow).
  **Never dust, never parallax, never a light patch on the floor.**
- **Part 4 is the one part that reads data** (`primeira-vez.json`): its clock, candles and calendar are drawn from the file, its captions carry no fact, and its «fonte» chips show the official text word for word ([`design-explicador.md` §11](design-explicador.md)).
- **Same typeface as the site,** self-hosted.

## 14. Known drift (to fix, not to copy)

Found in the code on 29-10-2026. Each item breaks a rule above. Fix the code, not this file.

1. **Hex in components.**
   - `.result.ok` uses `#1F6A33 / #EAF5EC / #CFE6D4` and `.result.no` uses `#FBEDEB / #F2D3CF`.
   - `vp-stage-line` uses `#1F6A33 / #9E2B20`.
   - The strong grey `#8B958E` is repeated in about 6 rules.
   - The white `#fff` on the tab bar's chosen tab, the filter-sheet badge and "Feito", and the hemicycle's picked seat.
   - Shadow rgba values are written out per component.

   These need tokens: `--pos-f-ink`, `--pos-c-ink`, `--pos-f-soft`, `--pos-c-soft`, `--grey-strong`, `--on-green`, `--shadow-pop`.
2. **Stray breakpoints:** 480, 520, 600 (`vp-info`), 620 and 760 sit beside the canonical 560/640/720/920 (§2.7).
3. **No spacing or type tokens.** Sizes are literal pixels (12.5, 13, 14.5…). They are consistent by habit, not by token. If the
   scale grows, add `--fs-*` / `--sp-*` here first.
4. **Two "open" glyphs (resolved 10 Nov 2026: the chevron opens, `›` goes to a page of ours, `↗` goes outside, §3):** `›` that turns (`.fold`, `.ask`, hub cards) and the boxed `.caret` (Finanças rows). Rule: `.caret`
   for a list row, `›` for a fold or a link.
5. **A duplicated comment** at the top of `styles.css` about tabular digits (two versions of the same rule).
6. **The booth** in the explainer is drawn two ways (Parts 1 and 2). It is a design decision still open (STYLE.md §9).

7. **Three looks for one list row** (`.rank-row` + `.panel` in Leis, `vp-initiative-card` in Iniciativas, `vp-vote-card` in Votações): now `vp-list-row`. (the party page's «Como vota» vote lists, its initiative lists («O que quer mudar», laws, approved, published) and the «Votaram diferente / Mesmo sentido» lists moved to `vp-list-row` on 09-12-2026; `vp-initiative-card` was deleted; `vp-vote-card` too, its last user gone). **How a vote is drawn (09-12-2026):** `vp-vote-bar variant="parties"` (the bar, then each position with its party tags, no deputy counts) everywhere: opened list rows, Percurso stages, «Última votação», «Quem foi ouvido», a deputy's activity, the older first-reading block. Deputy counts (`variant="full"`) only where the vote is the page's subject: `/votacao/:id` and `/orcamento`'s vote. Still their own rows: a deputy's activity (`vp-activity-list`, mixed kinds), and the `.go-row` link lists). Rows that open now all use the one shell `li[vp-orow]` (§3, §7.3): Ministérios, Categorias, Municípios, Entidades, Mercado, Orçamento (areas, parts, amendments), Concorrência and Plenário (10 Nov 2026).

## 15. Checklist: a new page or component

- [ ] It answers one question, written in `sections.ts` (`ask`) if it is a screen.
- [ ] It uses the skeleton of its section (§6.5) and the existing classes (§7). Any new class is in `styles.css` **and** here.
- [ ] Clickable things follow the clickable rule, informing things sit on the band, and boxes appear only where they mean something.
- [ ] A row that opens is the shell (`li[vp-orow]` + `vp-orow-name`) or `vp-list-row`: the chevron in its fixed place (never after the name), `›` only for going to a page, `↗` only for going outside, the opened part an `.od` on the row's band with at most two actions. A row that only goes to a page is a `.go-row`.
- [ ] Every colour is from §4, with its name in words beside it. No hex in the component.
- [ ] Its charts use the shared bar classes, so they rise (§9), and they respect the double system.
- [ ] Every number has a `vp-src`, and every long explanation is behind an (i).
- [ ] Its filters and opened row are in the address (`?abrir=` on a list of `vp-list-row`). It links on to the next question.
- [ ] It reads `tema`/`sub` and has `vp-theme-pick` (or the switched-off control and its line), and its theme squares link to the theme (§6.6).
- [ ] Phone (≤560):
  - [ ] no sideways scroll at 390px;
  - [ ] 44px targets;
  - [ ] filters in a sheet;
  - [ ] opened rows as bands;
  - [ ] nothing hover-only.
- [ ] Accessibility (§12): the count line is `role="status"`, a filter sheet moves focus in and back, headers have `scope`, icon-only controls have a name. `npm run smoke` is green.
- [ ] Reduced motion and no JavaScript show the final state.
- [ ] Text is pt-PT, official text is word for word, there are no claims of ours, and the page has a title and description
      (`pageTitle`, SEO).
