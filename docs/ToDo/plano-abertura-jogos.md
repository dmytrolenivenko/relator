# Plano: a abertura dos jogos Vota tu (one opening for six games)

Written 07-12-2026. Owner, after two rounds of prototypes: «We use ALL 3 randomly lol. I do like the overall design, all fun. It
feels great.» Earlier the same day: «this is a form… it has to feel like progress, rather than a form… make it more fun», «I dont
like the option to change the game on the fly, it has to feel unique, not a conveyor», «the parties look like a calculator
screen, no go», «has to be faster a bit», «the animations have to be smooth and polished», «a custom unique final animation for
each game… all of them should have».

**Changed 09-12-2026 (owner):** «maybe randomly showing different options is not the best idea… maybe fixed options for each
game? Then we create unique, different theme and party choosing according to the game. Like for the card game, card menus;
for another game, other menus that are somehow related.» **The random draw is dropped. Each game gets its own fixed party
picker and theme picker, drawn from that game's own world** (§3.2). A round-3 prototype (F1) shows all six before anything is
built.

This plan replaces the first screen of the six Vota tu games (`entry()` in `vota-tu-entry.ts`, built 07-12-2026 by plan
[plano-biblioteca-padrao.md](plano-biblioteca-padrao.md) F11–F12) with **one shell that walks the reader through steps**:
parties → themes → (the game's own step) → a short opening in the game's own dress (its 3·2·1 numbers and «Já!» cut 2026-12-10, owner: «dislike», keep the animation) → the game. The shell (step bar, CTA,
slots, motion, opening timer) is shared. **What the reader picks with is the game's own**: one world per game, from the first
tap to the end moment. It runs over **12 phases, one session each**; §10 says where to start.

**Reference prototypes (the owner looked at these; they are the visual spec, read them before building):**
- [`docs/prototipos/entrada-jogos-2026-12-07-2.html`](../prototipos/entrada-jogos-2026-12-07-2.html): **round 2, still the
  spec for the shell**: the step bar, the CTA wording, the slots, the six openings, the Dizem e fazem? end moment proposal,
  and the motion quality. Its three looks (Hemiciclo, Caras, Cartas na mão) were liked, so §3.2 reuses each of them, in one
  game each and no longer drawn at random. Open it with `Start-Process` and try it on PC and on Telemóvel.
- [`docs/prototipos/entrada-jogos-2026-12-09-3.html`](../prototipos/entrada-jogos-2026-12-09-3.html): **round 3, made in F1 and approved 09-12-2026**, with the six games own pickers. It is the spec for the pickers.
- [`docs/prototipos/entrada-jogos-2026-12-07.html`](../prototipos/entrada-jogos-2026-12-07.html): round 1. Only its option A
  («Passos», the step bar) and the countdown idea of option D carried over. Its form-like pickers and its in-screen game
  switcher were **rejected**.

The prototypes hard-code parties, seats and colours and draw the Faz maioria opening in party colours. **The app never does
either** (§3.2, §3.5). Copy the look and the motion from the prototypes, not their data.

---

## Rules for every executor (not optional)

- Run each phase as its own session, in the main session, with **no sub-agents and no tester or QA agents** (the owner tests
  personally). Use Sonnet unless the owner says otherwise.
- Work on **master**, in `c:\repos\relator`, never in a worktree. **Do not commit or push** unless the owner asks in that
  session. Every phase must leave the tree building (`npm --prefix web run build`), with `npm test` and
  `node tools/check-standards.mjs` green.
- **Before F1:** the tree has other uncommitted work (home, list-row, styles.css… as of 07-12-2026). Ask the owner to commit it
  first, and do not start F1 on a dirty tree. Never mix this plan's changes with someone else's.
- Build in the existing layers and copy the nearest sibling: HTML strings drawn by the game's `view()`, taps through
  `data-act`, state in `createShared`, pure modules testable from `tools/test`. **Add no npm package, no Angular component, no
  route and no screen.**
- **UI text is pt-PT only**, short and plain (no English, no translations). Code comments are in English, like the repo.
- **Party colours come from `S.colorOf()`, names from `S.nameOf()`, candidacies from `S.UNITS_ALL`, seats from `S.SEATS`.**
  Never retype any of them (a standards guard checks retyped colours).
- **Scoring does not change.** Nothing in this plan touches points, deals or rules (owner: never tune points so a party lands
  better).
- **Docs in the same work:** every phase updates the docs its change touches (§8). That is part of the phase, not a later one.
- If a file outside the phase's list must change, change it and say so in the log row (§10). Keep it small.
- Line numbers below are as of 07-12-2026. Re-find them with Grep before editing.
- At the end of the phase, fill in its row in §10: date, what was built, what is left, and anything the next session must know.

---

## 1. What the owner decided (07-12-2026)

| # | Decision | Source |
|---|---|---|
| O1 | Step-by-step shell, prototype A of round 1: «1 Partidos · 2 Temas · 3 …» bar, one question per screen, Voltar + one CTA | «I like A» (rounds 1 and 2) |
| O2 | A countdown 3·2·1 before every game (numbers cut 2026-12-10; the scenes stay) | «I do like A, I have countdowns!» |
| O3 | No game switching inside the game screen: each game feels like its own place | «not a conveyor» |
| O4 | ~~All three looks, drawn at random~~ (07-12) → **fixed pickers per game, each from the game's own world** (09-12-2026) | «maybe fixed options for each game… for the card game card menus, for other games other menus that are related» |
| O5 | Smooth, polished motion | «animations have to be smooth and polished» |
| O6 | Faster than today | «has to be faster a bit» |
| O7 | Every game has its own end animation; Dizem e fazem? is the only one without one today | «all of them should have» |

---

## 2. Where the code is today (read before F1)

**The entry template.** [`vota-tu-entry.ts`](../../web/src/app/features/vota-tu/vota-tu-entry.ts) holds `entry(S, EntryOpts)` and
`entryStatus(EntryState)`. It draws the strip `S.bar(name,'','Jogos',false)`, then header.entry-h, the game's `extra` block,
«Com quem jogas?» (`S.fieldPicker`), «O que queres mudar?» (`S.importa`), the sticky `.ready` bar with one status line and one
«Começar», and `S.ruleBox`. Everything sits on one screen.

**The six call sites, and what each needs:**

| Game (id) | File:line | Field (parties) | Topics | Own block | Count noun | Start act |
|---|---|---|---|---|---|---|
| Rápido e simples (`mini`) | vota-tu-mini.ts:59–61 | min **4** | required; `count` by question groups | none | pergunta(s); tail «Respondes a 10.» | `go` |
| Linhas vermelhas (`funil`) | vota-tu-funil.ts:187–188 | min 2 | required | none | carta(s) | `go-swipe` |
| Às cegas (`cegas`) | vota-tu-cegas.ts:317–320 | min 2 | **optional** | «De que partido gostas mais?» (optional), bracket frame via `wrap` | autor(es); tail «O Governo está incluído.» | `cg-go` |
| Faz maioria (`cartas`) | vota-tu-maioria.ts:51–52 | **none** (`field:false`: a majority counts seats) | optional | none (lead: «Escolhe o que aprovar e travar…») | lei(s) | `go` |
| Dizem e fazem? (`claras`) | vota-tu-claras.ts:191–193 | min 2, **JPP cannot play** (note «O JPP não tem programa nacional e não entra.») | required; `count` = proposals | the three lanes Diz · Propõe · Vota | proposta(s); tail «Três rondas…» | `go` |
| A dois (`duo`) | vota-tu-dois.ts:80–81 | min 2 | required | the two Pontos and the name fields (`data-act-input`, no re-render) | lei(s) | `dm-go` |

O teu percurso (vota-tu-percurso.ts:828–829) is **not** an entry. It keeps its own act structure and calls `fieldBlock()` with
min/max 3–5. Design.md §7.0 records that exception and `tools/standards/vota-tu.mjs` allows it. This plan leaves it alone
(optional F12).

**The engine redraws everything on every tap.** In [`vota-tu-engine.ts`](../../web/src/app/features/vota-tu/vota-tu-engine.ts),
`onClick` → `GAMES[G].act(a, arg)` → the game calls `render()` → `scr.innerHTML = GAMES[G].view()`. New nodes cannot run CSS
transitions; that is why today's pickers snap. The engine already has two escape routes:
- FLIP for elements marked `[data-fk]`;
- `data-act-input`, which reaches `act()` without a redraw (A dois' names keep the focus).

The shell needs a third route: picker taps patched **in place** (§4.3).

**Choice state already lives in Shared, for the whole tab** (vota-tu-shared.ts:118–203):
- `fieldSel()`, `setField()` and `fieldAct()` hold the party pick. Below the floor it is kept as a draft; «Todos» = empty list.
  Tapping a party while «Todos» is on keeps only that party.
- `TEMA {life, std, byTheme}` holds the themes, saved in sessionStorage. Up to 3, in tap order.
- `importaAct()` handles the theme taps.

A choice made in one game holds in the next. The shell reuses all of this unchanged.

**End moments exist for five games:** `S.sig(game, cls, inner, ms)` (vota-tu-shared.ts ~595–607, CSS `.vt .sig*` at
vota-tu.component.css ~2031). The moment is armed with `S.sigArm(game)`, plays once, lasts about 2.6 s, is aria-hidden and is
off with reduced motion. The five are funil (cone), cegas (striped tarp), cartas (hemicycle «Maioria»), mini (drops), dois.
**Claras has none.**

**Pieces to reuse, not redraw:**
- `hemicycle.ts` `seatSpots(total)`: the home chart's geometry, 8 rows, pure and tested.
- `pontos.ts` `pontos()`: the site's dot people, with blink and `shut` (eyes closed); the A dois greys `#C3BAA8` / `#B5ADA5`.
- `game-pics.ts`: the games' thumbnails, for the emblem (§3.1).
- `S.later` / `S.timers`: timers, cleared on destroy.
- `S.track`: analytics.

**Design rules that touch this plan** (docs/design.md):
- §1 principle 6: «no emoji or icon glyphs in buttons» → decision **D1**.
- §13.1: «no emoji, no squares» on the theme tiles (2-12-2026) → D1.
- `hemicycle.ts` header: party order is «neutral, never left to right» → **D2**.
- §13.1: scenes are never in party colours and nothing moves with a score → §3.5.
- §13.1: A dois players are the citizen greys, never a party colour.
- §13.1: Faz maioria is dark after its entry; its first screen is light.
- §13.1: no yellow warning boxes; less text; fixed end buttons.

**Guard:** [`tools/standards/vota-tu.mjs`](../../tools/standards/vota-tu.mjs) bans the hint wording outside `entryStatus()`,
per-game title blocks, and `S.fieldPicker(` / `S.importa(` outside `vota-tu-entry.ts`. Any phase that moves these calls
updates the guard **in the same phase**.

**Tests:** no file in `tools/test/` calls `entry()`, `fieldPicker` or `importa` today. A tested module may not import a
sibling (see `hemicycle.ts`), so the new pure modules take their inputs as arguments.

---

## 3. The target design (the spec)

### 3.1 The flow of one game

```
strip   Jogos · <game name>                                   (S.bar, unchanged)
header  [emblem]  <MIN> MIN · <NAME>                           (kicker)
                  <the game's question>                         (h1, catalogo `ask`)
                  <lead>                                        (step 1 only; catalogo `text` or the game's lead)
bar     (1) Partidos ── (2) Temas ── (3) <own step> ── (★) Já!  (done steps ✓ and green; tap a done step to reopen it)
pane    one question, entering with a short slide              (.ent-pane.enter)
nav     [Voltar]  [ CTA that says what happens next ]          (sticky above the tab bar on a phone)
```

- **Emblem:** a 52 px tile holding the game's own small drawing. It is the same picture as the game's opening and its end
  moment, so each game is recognisable from the first glance. Draw it from `game-pics.ts` where a thumbnail exists; otherwise
  use the prototype's `EMB` drawings, in neutral ink on white.
- **Steps per game:**

  | Game | Steps |
  |---|---|
  | mini | Partidos (min 4) · Temas · Já! |
  | funil | Partidos · Temas · Já! |
  | cegas | Partidos · Temas · **Favorito** · Já! |
  | cartas | Temas · Já! (no party step) |
  | claras | Partidos · Temas · Já! (the lanes become the lead line, D9) |
  | duo | Partidos · Temas · **Nomes** · Já! |

- **The goal node «Já!»** (D5) lights while the opening plays. It means even Faz maioria has a two-node bar, and every bar ends
  where the fun starts.
- **«Regra»:** stays as one fold, under the nav, on the first step only.

### 3.2 Each game's own pickers (fixed, one world per game)

**The idea:** the reader should know which game they are in from the way they pick. Every game already has a picture of its
own: the funnel, the bracket, the chamber, the stamps, the line between two people, the cards. The pickers are made **from
that picture**, and the opening (§3.5) and the end moment (§3.6) close the same picture. **One world per game, start to
finish.** Nothing is random. A game always shows the same pickers.

**Approved 09-12-2026 (owner, game by game; every picker below was played and signed off).** The visual spec is the round-3 file
[`entrada-jogos-2026-12-09-3.html`](../prototipos/entrada-jogos-2026-12-09-3.html) (PC / Telemóvel toggle, buttons **A–F = the six games**). Four pickers were
then refined in their own one-option prototypes, and **those files win over round 3 where they differ**:

| Game | Its world | Parties («Com quem jogas?») | Themes («O que queres mudar?») | Source prototypes (open them with `Start-Process`) |
|---|---|---|---|---|
| **Rápido e simples** (A) | the Parliament that decided | **Hemiciclo**: the 230 real seats, a wedge per candidacy; floor **4** | **Cartões da vida**: line icon in a soft square, badge 1·2·3 | round 3 option A |
| **Linhas vermelhas** (B) | the funnel | **O funil**: one thin glass stroke, flat balls that drop in and form a V pile of 1·3·5 | ~~Fitas~~ → **Tema no funil** (10-12-2026) | round 3 option B; glass = [`funil-vidro-2026-12-09-2.html`](../prototipos/funil-vidro-2026-12-09-2.html) option **F** |
| **Às cegas** (C) | covered cards, anonymity | **Tapado na cor**: pale disc → dark disc in the party's shade + «?» + thin ring | ~~Envelopes~~ → **Disco tapado** (10-12-2026); optional | round 3 option C; discs = [`mascaras-2026-12-09.html`](../prototipos/mascaras-2026-12-09.html) option **G** |
| **Faz maioria** (D) | the night chamber and the agenda cards | — **no party step** (a majority counts seats; final) | **Cartas na mão** on the dark felt, a true circular fan; optional | round 3 option D |
| **Dizem e fazem?** (E) | the programmes and the stamps | **Capa lisa**: white covers, party-colour spine, no shelf bars; the JPP is an empty slot | ~~Carimbos~~ → **Das palavras à lei** (10-12-2026) | round 3 option E; shelf = [`estante-programas-2026-12-09.html`](../prototipos/estante-programas-2026-12-09.html) option **A** |
| **A dois** (F) | the line between two people | **Discos**: grey account icons at the ends of one hairline, flat discs on it | **Balões**: floating speech bubbles, one lands in «falamos de…» | round 3 option F; line = [`linha-dois-2026-12-09-2.html`](../prototipos/linha-dois-2026-12-09-2.html) option **A** |

**Theme pickers replaced 10-12-2026 (owner, after six rounds):** Linhas vermelhas, Às cegas and Dizem e fazem? now share one theme card with each game's own mark, spec [`menus-temas-2026-12-10-6.html`](../prototipos/menus-temas-2026-12-10-6.html) A·B·C (rounds 2–5 in the same folder, `-2` to `-5`). Built in `entry-pickers.ts` (`themeCards()`, `freshCard()`, no slot strip: `slots` returns `''`; the number carries `data-num`, which the shell patches) and `vota-tu-entry.css` (`.ent-cards`, `.ent-cf` / `.ent-cd` / `.ent-ca`). The funnel's parts on the card are `.fnl` / `.fgl` / `.fball` because `.vt .gl` and `.vt .fn` already exist in `vota-tu.component.css`.

Round 2 stays the spec for the shell and for five of the six openings: [`entrada-jogos-2026-12-07-2.html`](../prototipos/entrada-jogos-2026-12-07-2.html). The round-3 file
**holds working code for the shell, every picker, every slot and the tap logic** (`shell()`, `paint()`, `wire()`, `cta()`, `SLOTS`, `PARTY`, `THEME`, `blockPane()`).
F2–F7 port it to the app's layers (HTML strings in `entry-pickers.ts`, state in `fieldSel`/`TEMA`, acts `en-*`); they do not redraw it from scratch.

#### Owner's taste rules (from the 09-12-2026 review; they apply to every phase)

1. **No outlines on balls, discs or chips.** Flat fills only. (Kept on purpose, because the owner picked those prototypes: the thin ring on a picked Às cegas disc, and the inset grey border of a Capa lisa cover.)
2. **No 3D and no gloss on balls.** One switch holds the effect: `:root{--sphere:none}` in CSS and the two SVG gradients `#sphc`/`#sphh` at opacity 0. Do not turn it on. (If the owner asks to «try it again»: the Às cegas recipe is a flat highlight, white 30 %, 13 px at 23 % / 16 % of a 56 px disc, and a hard crescent of black 8 %, i.e. an inset shadow of -5px -7px; it is already encoded in the two switches.)
3. **Minimal, light, modern; no smooth «Word» effects.** Gradients and glints looked cheap. The only gradient allowed is the glass stroke of the funnel.
4. **Nothing sharp.** Every corner of a drawn shape is rounded (funnel, felt, books).
5. **Nothing semi-transparent for state.** A disabled card or tile stays solid and is simply not clickable (Faz maioria was fixed 09-12; see D12 for the other five).
6. **Faces, if any, are sober.** Two small eyes and a very thin mouth, never a smile and never a body. The A dois people are the plain account icon, no face.
7. **Hover never beats the picked state.** A hover rule is more specific than `[aria-pressed=true]`, so every `:hover` rule needs `:not([aria-pressed=true])`, or the picked rule needs its own `:hover` twin. Hover never pushes down. It rises a little, or shows a quieter tint.
8. **Landing animations play only when something goes IN.** A deselect must not replay them (the landing squash ends at the «in» size, so a ball leaving hung at the small size, then snapped).
9. **A leaving piece takes a plain ease, an arriving one the spring.** In the funnel: out `.5s cubic-bezier(.4,0,.2,1)`, in `.6s cubic-bezier(.3,1.12,.5,1)`.
10. **A tap on a party that is already in takes out only that party, even while «Todos» is on.** The old rule («keep only the tapped one»; `fieldAct`/`setField`) read as «all deselected» and was called a bug. F2 changes it in the app and in its tests.
11. **Real data only**: codes, names, seats from `candidaturas.json`/`parties.json`; colours from `partyColor()`; order = `UNITS_ALL` (by seats, never left to right, D2); the 8 life cards from `vida.ts`.

#### The six pickers, as built in the prototypes

**A · Rápido e simples** (`.A`, `hemi()`, `WEDGE`)
- Geometry = `hemicycle.ts` `seatSpots(230)`: 8 rows, `CX 260, CY 270, R0 110, DR 20`, seat r 7.5, viewBox `0 0 520 282`; seats dealt by angle, each candidacy a wedge, in `UNITS_ALL` order. Seats are **plain dots** (no effect), `transition-delay` = index × 4 ms, capped at 320 ms.
- Centre text (`#hc`): number 42 px + «deputados em jogo» (or «230 · jogam todos»). The legend row (dot + code + seats) holds the real buttons; the SVG is `role="img"`, seats aria-hidden.
- Floor 4 parties. Themes: `.tc` cards (4 per row, 2 on a phone); a picked card has a green border, a green icon square and badge 1·2·3. Fix kept: `.A .tc[aria-pressed=true]:hover` keeps the green border.

**B · Linhas vermelhas** (`.B`, `funnelP()`, `FCONE`, `FSLOT`, `fSync()`)
- Box 340 × 352 (`.fn`, max 340 px). Glass: ONE closed path stroked 8 px, `fill:none`, round joins, **centre line** `FCONE`:
  ```
  M28 116H312Q324 116 315.8 124.8L211 238Q196 254 196 272V306Q196 316 186 316H154Q144 316 144 306V272Q144 254 129 238L24.2 124.8Q16 116 28 116Z
  ```
  stroke `url(#fgb)`: a userSpace vertical gradient `y 100→320`, colour `#7EA899`, opacity stops (y: opacity) **114: .24 · 150: .10 · 190: .035 · 226: .06 · 252: .20 · 292: .11 · 314: .20** (offsets `(y-100)/220`). Nothing else is drawn: no fill, no lip, no glints, no shadow.
- Balls: buttons 44 px, positioned with `--ox/--oy` (waiting) and `--ix/--iy` (in); the visible ball is `.d` (flat). Waiting: `--band-2` fill, `--muted` code. In: party colour, white code, `scale(.91)` = 40 px (10-12-2026; it had grown to 46 px, too big for this glass). **No ring, no shine.** Waiting spots: `fnPos(i) = i<5 ? [(i-2)*56, 0] : [(i-6.5)*56, 52]` (two rows, 56 px apart), the button's top at 6 px.
- **The pile follows the funnel and sits INSIDE the inner face of the glass** (10-12-2026: same glass, tidy pile; at 46 px the old rows stuck out over the rim, and a hex triangle looked too narrow for this glass). Rows of **1 · 3 · 5** that widen at the glass's own angle: balls 40 px, **43 px apart in a row, rows 46.5 px apart** (43 / 46.5 = the wall's 0.926), so the pile is a V parallel to the walls. The wall's centre line runs (16,116)→(129,238): half-width `154 − 0.926 (y−116)`; a 40 px ball needs `|x| + 32.7` of it (r 20 + half-stroke 4 on a 43° wall) → every outer ball has ≈6 px to spare horizontally (≈4.5 px square to the glass); the bottom ball rests in the throat; the top row stays ≈7 px under the rim's inner face:
  ```js
  const FSLOT = [[0,240],[0,193.5],[-43,193.5],[43,193.5],[0,147],[-43,147],[43,147],[-86,147],[86,147]];  // bottom first, centre first
  const FROW  = k => k < 1 ? 0 : k < 4 ? 1 : 2;
  // iy = y - 28   (28 = the button's top 6 + half of 44)
  ```
  **If the glass path changes, recompute these.**

