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
parties → themes → (the game's own step) → a 3·2·1 opening in the game's own dress → the game. The shell (step bar, CTA,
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
| O2 | A countdown 3·2·1 before every game | «I do like A, I have countdowns!» |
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
| **Linhas vermelhas** (B) | the funnel | **O funil**: one thin glass stroke, flat balls that drop in and form a pile of 1·3·5 | **Fitas**: torn paper tape, pulled taut across the funnel mouth | round 3 option B; glass = [`funil-vidro-2026-12-09-2.html`](../prototipos/funil-vidro-2026-12-09-2.html) option **F** |
| **Às cegas** (C) | covered cards, anonymity | **Tapado na cor**: pale disc → dark disc in the party's shade + «?» + thin ring | **Envelopes**: flap closes, wax seal with the number lands; optional | round 3 option C; discs = [`mascaras-2026-12-09.html`](../prototipos/mascaras-2026-12-09.html) option **G** |
| **Faz maioria** (D) | the night chamber and the agenda cards | — **no party step** (a majority counts seats; final) | **Cartas na mão** on the dark felt, a true circular fan; optional | round 3 option D |
| **Dizem e fazem?** (E) | the programmes and the stamps | **Capa lisa**: white covers, party-colour spine, no shelf bars; the JPP is an empty slot | **Carimbos**: the stamp presses, the mark lands tilted on a paper sheet | round 3 option E; shelf = [`estante-programas-2026-12-09.html`](../prototipos/estante-programas-2026-12-09.html) option **A** |
| **A dois** (F) | the line between two people | **Discos**: grey account icons at the ends of one hairline, flat discs on it | **Balões**: floating speech bubbles, one lands in «falamos de…» | round 3 option F; line = [`linha-dois-2026-12-09-2.html`](../prototipos/linha-dois-2026-12-09-2.html) option **A** |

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
- Balls: buttons 44 px, positioned with `--ox/--oy` (waiting) and `--ix/--iy` (in); the visible ball is `.d` (flat). Waiting: `--band-2` fill, `--muted` code. In: party colour, white code, `scale(.82)` = 36 px. **No ring, no shine.** Waiting spots: `fnPos(i) = i<5 ? [(i-2)*56, 0] : [(i-6.5)*56, 52]` (two rows, 56 px apart), the button's top at 6 px.
- **The pile follows the funnel and sits INSIDE the inner face of the glass.** The wall's centre line runs (16,116)→(129,238); the glass is 8 px thick, so the inner face is 4 px in (5.4 px horizontally on that 43° wall); a ball of r 18 touches it at 24.5 px. Rows of **1 · 3 · 5 balls, 42 px apart (a 6 px gap)**:
  ```js
  const FSLOT = [[0,240],[0,198],[-42,198],[42,198],[0,156],[-42,156],[42,156],[-84,156],[84,156]];  // bottom first, centre first
  const FROW  = k => k < 1 ? 0 : k < 4 ? 1 : 2;
  // iy = FSLOT[k][1] - 28   (28 = the button's top 6 + half of 44)
  ```
  Clearance to the glass, computed: row 5 at y 156: 3.0 px at x ±84; row 3 at y 198: 6.1 px at ±42; row 1 at y 240: 9.2 px. The neck's inner width is 44 px for a 36 px ball. **If the glass path changes, recompute these.** The prototype's quick check (inner half-width = `148.6 - 0.926 (y-116)`, room = inner − |x| − 24.5) is in the 09-12 session log.
- **Gravity** (`fSync`): `FS[party] = slot`. On each change: drop the parties that left; then, while a slot is empty, move into it the nearest ball of the row above (same x first, `|dx| ≤ 42`), and repeat up the pile; a new ball takes the lowest free slot. A ball already inside never moves otherwise, so nothing slides across the funnel. (A previous version renumbered all slots in order, and balls jumped from one side to the other.)
- «Todos os 9»: `.fn.all .fd{transition-delay:calc(var(--i)*45ms)}` for one cascade. Count under the spout: `.fcnt` at top 330 px, number 22 px / 700, «no funil» 14 px / 700 `--muted`. Hint adds «Toca num que está lá dentro para o tirar.»
- **Fitas** (`.tpl .tpw .tp`): paper `--paper` with a faint stripe; torn left and right edges by `clip-path:var(--jag)` (`polygon(0 0,3.5% 17%,0 33%,3.5% 50%,0 67%,3.5% 83%,0 100%,100% 100%,96.5% 83%,100% 67%,96.5% 50%,100% 33%,96.5% 17%,100% 0)`); the shadow is a `drop-shadow` filter on the wrapper `.tpw` (a clip-path would cut a box-shadow). A picked tape straightens, rises 4 px, gets a green underline, and **flips** (`tapeflip`, `rotateY 90→0`, `--spring`, the card flip the owner liked in round 2). Slots (`.ts`): three torn bands across a soft funnel-mouth shape; a new band slides in from the left, overshoots and straightens (`tapein`). Never red.

**C · Às cegas** (`.C`, `maskP()`, `.pp`, `.core`, `.ring`, `.q`)
- Disc 60 px (`viewBox 0 0 60 60`). **Out**: `core` r 28, fill `color-mix(in srgb, var(--c) 20%, #fff)`; hover 34 %. **In**: `core` `scale(.84)` and fill `--cov = color-mix(in srgb, var(--c) 42%, #141B17)`; ring r 28.5, `stroke var(--c)`, width 2.5, opacity 0→1; a white «?» (`700 21px`, y 37.5, fades in .1 s late). Tap: `cover` animation, `scaleX 1 → .82 → 1` in .32 s, only when going in. Code (15 px) and «N dep.» (11.5 px) under the disc. 9 columns on a PC, **3 × 3 on a phone**.
- **Favorito** (own step): the same discs (`.fvp`), in the party colour; a picked one `scale(.84)` with a thin ring and a white heart badge (24 px) at its top right.
- **Envelopes** (`.evg .ev .env`): body white with a thin border; the flap is a triangle (`clip-path`) hinged at the top, `rotateX(180deg)` open → `0` closed (`.5s var(--out)`); the letter tucks down; the wax seal (`--warn`, 30 px, the number) lands with `scale(0) rotate(-30deg)` → none, `.45s .22s var(--spring)`. «Todos os temas» is a switch (on when nothing is picked; tapping an envelope turns it off). Slots (`.esl .es`): small envelopes with the flap drawn on a filled one.
- Dropped for good: the black ninja bar, the winged mask, the white stripe, the eye holes, faces on the discs.

**D · Faz maioria** (`.D`, `.felt`, `.hand2`, `.ag`)
- Steps: **Temas · Já!** (no party step). First screen stays light around the felt.
- Felt: `.felt` background `--ink`, radial green glow (`radial-gradient(ellipse at 50% 115%, rgba(4,106,56,.65), transparent 70%)`), radius 18. Slots in the felt: dashed white-ish outlines; a filled one is a white card.
- **A true circular fan.** Cards are absolutely positioned at `left:50%; bottom:58px`, width 92 × height 140, `transform-origin:50% 100%`; card *i* of 8 sits on a circle of radius 420 px, 8.5° apart:
  ```js
  a = (i - 3.5) * 8.5   // degrees
  --r: a deg;  --x: 420*sin(a) px;  --arc: 420*(1-cos(a)) px;  z-index: i
  transform: translate(var(--x), calc(var(--y) + var(--arc))) rotate(calc(var(--r)*var(--rk,1))) translateY(var(--lift,0px))
  ```
  Hand height 262. **Picked**: `--lift:-18px`, pushed up along its own axis, out of the stack; green border, green icon square, badge 1·2·3; z-index unchanged; **no flip, no turning**. **Hover**: `--lift:-9px` + a deeper shadow, only on unpicked cards; a 12 px invisible `::before` strip under the card stops the card moving away from the pointer (flicker). A disabled card (3 already picked) is **solid**, `cursor:default`. Phone: the hand wraps (`--x:0`, `--arc:0`, `--rk:.15`, 70 × 112 cards).

**E · Dizem e fazem?** (`.E`, `shelfRow()`, `.cell .bk`, `.empty`)
- **Capa lisa** (copied as is from `estante-programas-2026-12-09.html`, option A): book 64 × 88, white, `box-shadow: inset 0 0 0 1.5px var(--line-strong)`, code 18 px / 800 `--rest`; spine `::before` 8 px, `var(--c)` at .55; a white page strip `::after` at the right (4 px). **Picked**: fill `var(--c)`, white code, spine black .16, `translateY(-10px)`, and the green ✓ badge (22 px, ring `0 0 0 2px #fff`, `scale 0→1`, top -9 right -11). Hover: `translateY(-3px)`, `:not([aria-pressed=true])`. Two rows (5 + 4), gap 16 px (10 px and 52 × 74 books on a phone). **No shelf bars** (the owner removed them). The JPP: an empty dashed slot with its code and «sem programa nacional» under it. ADN: see D11.
- **Carimbos** (`.desk .stl .stp`): a stamp = knob + neck + base (icon, name, «N leis»), on a `--paper` desk; picked: the whole tool presses down 5 px, knob and neck go green, the base gets a green border; hover rule needs the `:hover` twin (the stamp must press even while hovered). Slots = a paper sheet (`.sheet .sr2`): the impression (`.imp`: green border 2.5 px, uppercase, tilted `--r`) lands with `stampland` (`scale 2.3 rotate -14° → rotate(--r)`).

**F · A dois** (`.F`, `lineP()`, `.per`, `.row`, `.pp`, `.dk`)
- **Discos** (from `linha-dois-2026-12-09-2.html`, option A): two people = the plain account icon (`USER`: head + shoulders, `currentColor`, `--rest` on `--band-2`, 48 px, **no face**) at the ends of one 1.5 px hairline (`--line-strong`) that runs through the centre of the discs (**top 24 px on both the stubs and the row**; a 4 px mismatch once broke it). Parties = flat 40 px discs, `--band-2` + `--rest` code; picked = `var(--c)` + white code. **No rings.**
- Motion: hover `translateY(-4px) scale(1.1)` (`.4s var(--spring)`, unpicked also darkens to `--line-strong`); press `scale(.94)` in .12 s; picking plays `dkpop` (`scale 1 → translateY(-8px) scale 1.2 → 1`), only going in. «N partidos em jogo» (20 px number) under the line. Phone: 5 columns grid, the people on top.
- The same icon (30 px) flanks the «falamos de…» box; 60 px on the names step (`.duo-in`, inputs by `data-act-input`, no redraw).
- **Balões** (`.bbs .bb .fl2`): white bubbles, 1.5 px `--line-strong` edge, a tail; each floats (`flt`, `translateY 0 → -5px`, own delay); a picked one is `--green-soft` with a green edge and badge. Slots (`.bsl`): three small bubbles between the two icons, `rise` (from 46 px below, `scale .8`) for the new one.

#### Shell facts the prototype fixed (port these)

- **Steps** (`steps()`): `Partidos` (if the game has a field) · `Temas` · own step (`Favorito`, `Nomes`) · the goal node **«Já!»** (D5: a flag glyph, lit during the opening). Done steps: ✓ on `--green-soft`; the line between nodes fills with `scaleX`.
- **CTA** (`cta()`): party step: all → «Jogar com todos»; enough → «Seguir com N partidos»; short → «Escolhe mais K» / «Escolhe pelo menos MIN» (disabled). Theme step: none and required → «Escolhe pelo menos 1 tema» (disabled); none and optional → «Começar com todos os temas» (or «Seguir…»); picked → «Começar · N unit» (units: perguntas, cartas, autores, leis, propostas, leis). Own step: «Começar». The app takes these words from `entryStatus()`.
- **Taps patch in place** (`paint(root)`): classes and `aria-pressed` on `[data-p]`; both «Todos» switches; the hemicycle centre; the funnel count and the pile slots (`--ix/--iy` on every ball); `[data-t]` tiles and their badge/seal; the slots (`outerHTML`, only the new one has `.new`); the CTA; the step buttons. Retrigger one-shot animations with `remove class → reflow → add class`, **only for the item that just went in**.
- **Focus** moves to the new pane's `h2.s` (`tabindex=-1`) on a step change. Reduced motion: one rule `.dev *{transition-duration:.01s; animation-duration:.01s; animation-iteration-count:1}`.
- **Openings** (`scene()` from round 2) are reused as they are, except Faz maioria's, which is neutral green (§3.5). The prototype's «tap to skip» only returns to the picks; the app's skip goes straight to the game (D6).

#### Open questions

D11 (ADN on the shelf), D12 (solid disabled tiles in the other five games), D13 (the two outlines the owner kept) and D14 (the A dois opening's figures) are in §5. The defaults apply until the owner answers.

**Reserve picker (owner, 09-12-2026):** round 2's **«Cartas na mão» for parties** (a fan of party cards, a colour band, code, name and seats; picked cards rise, the others grey out) is **not used by any of the six games**. It is kept as a reserve for a later game or for O teu percurso (F12). Its code is in [`entrada-jogos-2026-12-07-2.html`](../prototipos/entrada-jogos-2026-12-07-2.html) (`hand()`, option C). **Faz maioria has no party step, and that is final:** the reader builds the majority in the game by approving laws, so choosing parties first would give the answer away.

**Rules every game's pickers obey (so the shell stays one shell):**
- Every party item is a real `<button>` with `aria-pressed` and the full name as its label. Drawings around it are
  aria-hidden.
- Same state, same taps: the pickers read and write `fieldSel` / `TEMA` through the `en-p`, `en-all` and `en-t` acts (§4.3).
  Only the drawing differs.
- The same three slots (1 O mais importante · 2 · 3) show the theme order, styled in the game's world: three envelopes, three
  stamps on the sheet, three bubbles… They are always there, so the order is never hidden.
- Party colours only on the parties themselves; the world around them (funnel, shelf, felt, line) stays in the site's greys
  and greens.
- Every picker works at 360 px without horizontal scroll, with targets ≥ 44 px. If a world does not fit (a long shelf, a wide
  funnel), it wraps to two rows; it never shrinks below the target.
- Every picker has its reduced-motion version: the same end states, no travel.

**Shared by every game:**
- **«Todos os N» is a switch**, not a button among buttons, styled in the game's world (all dots in the funnel, all masks on,
  all booklets out…). On = everyone. Off from «Todos» = nobody. **Changed 09-12-2026 (owner, round 3):** tapping a party while «Todos» is on takes out **only that party** and the others stay. The old rule (keep only the tapped one, which `fieldAct` does today) read as «everything got deselected» and was called a bug. F2 changes `fieldAct` / `setField` to match, and the tests that pin the old rule with it.
- **Three slots** above the theme picker: «1 O mais importante · 2 Opcional · 3 Opcional». Each pick drops into the next
  slot with a spring; the order is always visible.
- **The mode switch** «A tua vida | Temas do Parlamento» is a segmented control. Each mode keeps its own picks (as before this
  plan, `TEMA.life` / `TEMA.std`); only the mode in view counts. (Corrected 09-12-2026: this line used to say the old picks are cleared; the code never did.)
- A tile with 0 items in this game is disabled. One grey line says so (today's wording).
- **Claras:** the JPP is drawn but cannot be picked (the empty «sem programa nacional» slot, `disabled`), so the reason is
  said in place.

### 3.3 Faster (O6)

- **«Todos» is on by default**, so «Jogar com todos» is one tap.
- **Remembered choices skip ahead (D4).** If this tab already has a valid party pick and theme pick (from another game, or a
  `?tema=` link), the shell opens on the last open step, with the earlier steps shown done (✓). The CTA then reads «Começar ·
  N leis». The reader taps a step to change it.
- **The CTA says the next thing and carries the count**, so there is no separate status line:

  | Situation | CTA |
  |---|---|
  | step 1, Todos | «Jogar com todos» |
  | step 1, enough parties | «Seguir com 3 partidos» |
  | step 1, too few | «Escolhe mais 1» / «Escolhe pelo menos 2» (disabled) |
  | step 2, no theme | «Escolhe pelo menos 1 tema» (disabled) |
  | step 2, optional and none | «Seguir com todos os temas» / «Começar com todos os temas» |
  | step 2, picked | «Seguir · 87 leis» / «Começar · 87 leis» (noun from the game: perguntas, cartas, propostas, autores) |
  | own step | «Começar» |
  | too few items | disabled: «Só 4 leis em Casa · junta outro tema» (`entryStatus` wording, shortened) |

  `entryStatus()` stays the **one** source of these words; it gains a `cta` field. The guard keeps banning retyped wording.
- **The opening can be skipped (D6).** A tap anywhere on it goes straight to the game. The whole opening is ≤ 2.4 s.
- **Motion that never waits:** a tap is answered in under 100 ms. Long motions (the hemicycle wave, the slot drop) run while
  the reader keeps tapping, and never block input.

### 3.4 Motion system (O5): the numbers every phase uses

Tokens live in the new CSS file (§4.4), under `.vt`:

| Token | Value | Use |
|---|---|---|
| `--ent-spring` | `cubic-bezier(.3,1.45,.5,1)` | things that land: hop, slot drop, badge, card lift |
| `--ent-out` | `cubic-bezier(.2,.8,.2,1)` | things that slide or fade: pane enter, line fill |
| `--ent-tap` | 250–400 ms | picker state changes |
| `--ent-pane` | 280 ms | step change (slide 18 px + fade) |
| beat | 520 ms | one countdown number |
| opening total | ≤ 2.4 s, then «Já!», then the game | §3.5 |

**Rules:**
- Animate only `transform` and `opacity` (fills and colours may transition). Never animate width, height, top or left.
  Never re-render during a motion.
- The step bar's line fills with `scaleX`, not width.
- Hemicycle wave: `transition-delay` per seat = index in its wedge × 4 ms, **capped at 320 ms**.
- Blink: `pontos()` blink, each Pontos with its own delay so they never blink together.
- **`prefers-reduced-motion: reduce`:**
  - every transition and keyframe drops to 0.01 s;
  - the opening becomes a 300 ms «Já!» fade, then the game;
  - no hop, no wave, no blink.
- No motion is information-only: every state is also in words or aria (pressed, disabled, the CTA text).

### 3.5 The six openings (O2, O3: the countdown in each game's dress)

After the last step's CTA, the pane becomes a stage:
- three beats of 520 ms show 3 · 2 · 1, then «Já!»;
- the game's own picture plays around the numbers;
- then the shell calls the game's start, and the game's first real screen enters with the pane slide.

**Hard rules:**
- Never rank or hint. The only party colours allowed are the parties the reader picked, all treated the same. Faz maioria has
  no pick, so its opening is in the site's greens and greys, like `scenes.ts`.
- Everything is aria-hidden except one live line, «A começar <nome do jogo>».
- Skippable by tap (D6). Reduced motion → «Já!» only.

| Game | Opening (from prototype round 2, `scene()`) |
|---|---|
| Rápido e simples | the number is printed on a card that flips in and is tossed aside on each beat; on «Já!» ten cards fan out, the top one reading Sim / Não |
| Linhas vermelhas | the funnel; each number drops into its mouth; on «Já!» the reader's parties fall into the spout one by one, then the red line cuts across |
| Às cegas | the bracket draws one round per beat (leaves masked «?» first); the champion's dashed circle lands on «Já!» and pulses. **This replaces the empty bracket that sat beside today's entry (D7).** |
| Faz maioria | the chamber fills a third per beat in neutral green (`seatSpots`, a smaller seat count); on «Já!» the dashed 116 line and its label |
| Dizem e fazem? | one stamp per beat: DIZ (3) → PROPÕE (2) → VOTA (1), each landing with a small tilt; «Já!» |
| A dois | the two citizen-grey Pontos (with the typed names) step closer on every beat and meet on «Já!»; the phone pops between them |

### 3.6 End moments (O7)

- **Five games already have one** (`S.sig`). F7 checks they share the bar: about 2.6 s, `--t0` resumable, reduced motion off,
  the last beat `sigWho`.
- **Dizem e fazem? gets one (F6), from the proposal in prototype round 2** («Fim de Dizem e fazem? · proposta»):
  - kicker «As tuas três rondas»;
  - three lane bars DIZ / PROPÕE / VOTA fill to the reader's real share per round;
  - they shrink back;
  - the top candidacy or candidacies land big (`sigWho`; a tie shows all);
  - one line: «É quem mais bate certo contigo: no que diz, no que propõe e no que vota».

  The values come from the game's existing result; no new scoring (D8).

### 3.7 Accessibility

- **Every picker item is a `<button>`** with `aria-pressed`. It has a full-name `aria-label` («Partido Socialista»), and
  `disabled` with the reason in text.
- **Hemicycle:** the legend buttons are the controls; the SVG is `role="img"` with a short label.
- **Step change:** focus moves to the new pane's h2.
- **The CTA** sits in a `role="status"`-friendly region, so the count change is announced once.
- **Keyboard:** Tab through the items; Enter / Space toggles; the bar's done steps are buttons.
- **Phone:** 360 px wide, no horizontal scroll. Targets ≥ 44 px (the Pontos and cards are bigger than that). Nav sticky above
  the tab bar (`--tabbar-h`).

---

## 4. The architecture (code)

### 4.1 Files

| File | New / changed | Holds |
|---|---|---|
| `features/vota-tu/vota-tu-entry.ts` | **rewritten** (same name, so the guard and docs keep pointing at it) | the shell: `EntrySpec`, `entry(S, spec)`, `entryStatus()` (+ `cta`), the per-game shell state, the in-place tap path (`entryTap`), the opening timer |
| `features/vota-tu/entry-pickers.ts` | new, **pure** (no imports) | one entry per game: `PICKERS[game] = { party?(input), theme(input), slots(input), paint(root, input) }`; input = plain data (codes, names, colours, seats, picks, counts, locked). If the file passes ~600 lines, split it into `entry-pickers/<game>.ts` + an index, keeping the same shape |
| `features/vota-tu/entry-scenes.ts` | new, **pure** | `opening(game, input)` → markup for the six openings, and the `OPEN_MS` per game |
| `features/vota-tu/entry-icons.ts` | new, **pure** | line icons (24×24, stroke `currentColor`) for the 8 life cards and the 13 areas, and the six emblems |
| `features/vota-tu/vota-tu-entry.css` | new | all `.vt .ent-*` rules and the §3.4 tokens; added to `styleUrls` of `vota-tu.component.ts` (`ViewEncapsulation.None`, like the main file) |
| `vota-tu-engine.ts` | small change | one line in `onClick`: `if (S.entryTap(a, arg)) return;` before `GAMES[G].act` |
| `vota-tu-shared.ts` | small change | expose `entryTap` (delegates to the entry module); **keep** `fieldPicker`/`importa` until F8 (Percurso still uses `fieldPicker`) |
| the six game files | changed | each passes an `EntrySpec` instead of `EntryOpts`; nothing else in the game changes |
| `pontos.ts`, `hemicycle.ts` | read only | called with arguments from the entry module; `entry-pickers.ts` gets their output as strings, or takes the geometry as input |
| `tools/test/vota-tu-entry.test.mjs` | new | CTA wording, steps per spec, each game's pickers have one button per candidacy (locked ones disabled) and one per theme, no `NaN`/`undefined` in any picker or opening, reduced-motion class present |
| `tools/standards/vota-tu.mjs` | changed in F8 | new rules (§4.6) |

`entry-pickers.ts` needs the hemicycle and the Pontos, but a pure module may not import a sibling. Two ways to solve it:
- pass the seat spots and the Pontos markup in as input (preferred);
- duplicate the small geometry with a test that keeps the copies equal, like `vota-tu-prometem.test.mjs` does for
  `hemicycle.ts`.

### 4.2 The spec a game passes

```ts
export interface EntrySpec {
  game: string;                                   // catalogo id: name, ask, min, rule, text
  lead?: string;                                  // overrides catalogo `text` on step 1 (Faz maioria, Dizem e fazem? lanes)
  field: false | { min: number; note?: string; locked?: readonly string[] };   // claras: locked ['JPP']
  topics: { optional?: boolean; pool?: readonly Law[]; count?: (key: string) => number; unit?: [string, string] };
  own?: { label: string; view: () => string; ready?: () => boolean };         // «Favorito», «Nomes»; its taps keep going to act()
  status: () => EntryState;                       // a FUNCTION: the shell calls it after every in-place tap
  start: () => void;                              // the game's old start act body; called when the opening ends or is skipped
}
export function entry(S: Shared, spec: EntrySpec): string;   // called from the game's view() at its start step
```

**Shell state per game** (`Map<game, { step, phase: 'pick' | 'opening', token }>`) lives in the entry module. The pickers
come from `PICKERS[spec.game]`; a game does not choose or pass them. A redraw
never loses the step. `entry()` stores the spec it was called with as `current`, so the in-place tap path can reach `status()`
and `start()`.

### 4.3 Taps without a redraw (why the motion will be smooth)

The shell owns the `en-*` acts. `S.entryTap(a, arg)` handles them and returns `true`, so the game's `act()` never sees them:

| Act | Effect | Redraw? |
|---|---|---|
| `en-p` (a party), `en-all` (the switch) | `S.fieldAct` / `setField`, then `paint()` | **no**: patch classes, `aria-pressed`, the hemicycle centre, the CTA text and `disabled` |
| `en-t` (a theme) | `S.importaAct`, then `paint()` | **no**: patch tiles, badges, the slots (only the new slot gets `.new`), the CTA |
| `en-mode` | switch life / areas | yes (a different list), no pane slide |
| `en-step`, `en-next`, `en-back` | move between steps | yes, with `.enter` on the pane |
| `en-next` on the last step | `phase = 'opening'`, new token, `S.later(() => token === current && start(), OPEN_MS)` | yes, once; then pure CSS until the end |
| `en-skip` | the same `start()` now | — |

**Guards:**
- The opening timer checks its token and the current game. Leaving the game (`home`, another game) clears the token, so a
  late timer does nothing.
- The game's own block keeps its acts (`fav`, the names via `data-act-input`).
- `S.track('start:'+g)` stays where each game has it today (the shell calls `start()`, which runs the same code).

### 4.4 CSS

- Everything is in `vota-tu-entry.css` with the `.vt .ent-` prefix and the §3.4 tokens.
- Use site tokens only (`--green`, `--green-soft`, `--line*`, `--band*`, `--none`, `--rest`, `--paper`, `--red`). **Add no
  new colour.**
- The old `.entry`, `.ready`, `.vt-field` and `.tema-h` rules leave `vota-tu.component.css` in F8, once no game uses them.
  Percurso's `.pt-field` stays.

### 4.5 What does not change

- The games after their start step.
- Scoring and the deals.
- The choice state in Shared (`fieldSel`, `TEMA`), and that a choice holds across games.
- The `?jogo=` / `?tema=` links.
- The hub.
- O teu percurso.
- Posso votar?.
- The end screens and `endButtons`.
- The five existing `sig` moments, except F7's alignment.

### 4.6 The guard after F8 (`tools/standards/vota-tu.mjs`)

Keep the three rules, retargeted, and add the new ones:

| Rule | Allowed only in |
|---|---|
| hint and CTA wording | `entryStatus()` (`vota-tu-entry.ts`) |
| no per-game title or hint block in a game file | (nowhere) |
| `S.fieldPicker(` / `S.importa(` | `vota-tu-entry.ts` and Percurso's `fieldBlock` (or removed entirely once nothing calls them) |
| **new:** `class="ent-` markup | `entry-pickers.ts` (or `entry-pickers/`), `entry-scenes.ts`, `vota-tu-entry.ts` |
| **new:** `data-act="en-` | the same three files |
| **new:** a game file never calls `entry(` with an object holding `extra:` or `wrap:` | the old API is gone |

---

## 5. Decisions for the owner (defaults apply unless the owner changes them in F0)

| # | Question | Default (recommended) | Why | Owner |
|---|---|---|---|---|
| **D1** | Icons on theme pickers (Cartões da vida, and wherever an approved picker uses one) go against design.md principle 6 («no icon glyphs in buttons») and §13.1 («no emoji»). | **Allow line icons on the Vota tu entry only** (game surface, `currentColor`, no emoji), and write that exception into principle 6 and §13.1. | The owner approved the look with icons; they carry the fun on the theme step. | **09-12-2026: default.** Line icons allowed on the Vota tu entry only. |
| **D2** | Hemicycle party order: the real chamber (left → right) or neutral? | **`UNITS_ALL` order** (the site's order, by seats), never left → right. | `hemicycle.ts` and §13.1 keep games neutral; the picker should not draw an ideological axis. | **09-12-2026: default.** UNITS_ALL order. |
| **D3** | ~~How random is «random»?~~ **Decided 09-12-2026 by the owner: no random; fixed pickers per game (§3.2).** The open question is now: **approve the round-3 pickers** (F1), game by game. | The §3.2 draft, adjusted to what the owner says in F1. | Only the approved version is built (F4–F7). | **09-12-2026: approved, all six.** A, C, D, E, F kept as first shown; B kept after one polish round (glass funnel, torn tape). |
| **D4** | When the tab already has choices, open on the last step with earlier steps ✓? | **Yes.** | The biggest speed win: the second game is two taps (Começar, skip). | **09-12-2026: default (yes)**; owner left it to Claude. |
| **D5** | A «Já!» goal node at the end of the bar? | **Yes.** | Progress has a destination; Faz maioria gets a bar too. | **09-12-2026: default (yes)**; owner left it to Claude. |
| **D6** | Opening skippable by tap, ≤ 2.4 s? | **Yes.** | «Faster»; the countdown is fun once, a wait the tenth time. | **09-12-2026: default (yes)**; owner left it to Claude. |
| **D7** | Remove Às cegas' empty bracket from the first screen? | **Yes**, it lives in the opening. | The owner called it «a technical drawing rather than a game». | **09-12-2026: default (yes)**; owner left it to Claude. |
| **D8** | Dizem e fazem? end moment: who lands? | The top of the game's own result (ties: all), like the other five. | Same rule as the other moments; nothing new is scored. | **09-12-2026: default**; owner will judge on the result. |
| **D9** | Dizem e fazem? lanes block → the lead line? | **Yes**: «O que **dizem**, o que **propõem** e como **votam**.» | One less block; the opening's stamps show the lanes anyway. | **09-12-2026: default (yes)**; owner will judge on the result. |
| **D10** | O teu percurso act 1: its own pickers too (F12)? | **Not now**; only if the owner asks after F11. | Percurso is a documented exception with min/max 3–5 and its own covers. | **09-12-2026: default (not now)**; owner will judge on the result. |
| **D11** | ADN (no seat in 2025, no proposals, no votes) is not on the Dizem e fazem? shelf. Show it as a second locked slot «sem deputados», like the JPP? | **No.** It plays no game (`party-colors.ts`); its programme is on «O que defendem». | The game compares what a party says with what it proposes and votes in Parliament. | **09-12-2026: default (no).** ADN stays off the shelf. |
| **D12** | Disabled tiles («3 already picked») fade to 40 % in Cartões da vida, Fitas, Envelopes, Carimbos and Balões. Faz maioria was made solid. Make all solid? | **Yes**: solid, not clickable (§3.2 rule 5). | The owner called the faded cards «terrible». | **09-12-2026: default (yes).** All solid, not clickable. |
| **D13** | Keep the two outlines the owner chose: the ring on a picked Às cegas disc and the grey border on a Capa lisa cover? | **Keep**, as approved. | The owner hates outlines on balls, but picked both designs. | **09-12-2026: default (keep).** |
| **D14** | The A dois opening (round 2's two walking figures) still draws them as face-discs (two eyes, a thin mouth). Make them the grey account icon, like the picker? | **Yes**, for consistency. | The picker lost its faces; the opening was never reviewed in round 3. | **09-12-2026: default (yes).** The opening uses the grey account icon. |

---

## 6. Phases (one session each, in order)

Size: **S** ≈ 1–2 h, **M** ≈ half a day, **L** ≈ a full session. Each phase lists what it touches, what "done" means and its
docs. **The order matters:** the shared shell first, then one game end to end as the reference (Linhas vermelhas), then the
others in pairs. Each game phase builds **that game's pickers + opening + migration together**, so a game is either fully
old or fully new, never half.

### F0 — Ready (S)
- **Do:**
  1. Read §1–§5 and open prototype round 2 (PC and phone).
  2. Check the tree is clean (`git status`; the owner committed everything on 09-12-2026).
  3. Ask D1, D2 and D4–D10 in **one** question round. Defaults apply to any the owner skips. D3 is answered by F1.
  4. Write the answers into §5 (a column «Owner»).
- **Touches:** this file only.
- **Done:** §5 is answered, and §10 has an F0 row.

### F1 — Prototype round 3: the six games' own pickers (L)
- **Goal:** one HTML page where the owner sees and plays each game's party picker and theme picker (§3.2), inside the shell
  of round 2 (step bar, slots, CTA, the game's opening at the end).
- **Do:**
  1. Use the skill `relator-html-examples`. The options of its frame are **the six games** (A … F = Rápido e simples, Linhas
     vermelhas, Às cegas, Faz maioria, Dizem e fazem?, A dois), not alternatives; the PC / Telemóvel toggle as usual.
  2. Copy round 2's shell, motion tokens and openings as they are.
  3. Build the 11 pickers of §3.2. Reuse round 2's Hemiciclo, Caras (→ Máscaras) and Cartas na mão. Bring the new ones
     (O funil, Fitas, Envelopes, Programas, Carimbos, Na linha, Balões) to the same polish: spring landings, in-place updates,
     no redraw on a tap, reduced motion.
  4. Use real codes, names and seats from `web/public/data`, and the real life cards. Mark any demo data.
  5. In each option's note, add one line on what the picker borrows from the game's world.
  6. Open it, then ask the owner game by game: keep / change / swap (the owner may swap cells, e.g. a theme picker from
     another game).
  7. Apply the changes to the same file until the owner approves all six.
  8. Write the approved version into §3.2 (replace «first draft» with «approved <date>») and D3's «Owner» cell.
- **Files:** `docs/prototipos/entrada-jogos-<date>-3.html`, this file.
- **Done when:** the owner approved the six; §3.2 says exactly what is built.
- **Do not** start the app code in this phase.

### F2 — The shell, on Linhas vermelhas with plain pickers (M)
- **Spec to copy:** `shell()`, `steps()`, `bar()`, `cta()`, `paint()`, `wire()` in the round-3 file (§3.2, «Shell facts»). **Also change the tap rule** (§3.2 rule 10): in `fieldAct`/`setField` a tap on a party while «Todos» is on takes out only that party; update the tests that pin the old rule.
- **Goal:** Linhas vermelhas runs on the new shell with the step bar, the CTA and Voltar. The pickers are plain at this point:
  today's chips and tiles, moved into the step panes. The other five games still use the old entry, kept as `entryLegacy()`
  in the same file until F8.
- **Do:**
  1. Write `EntrySpec`, the shell state Map, and `entry()` (strip, header with emblem, bar with the goal node, pane, nav).
  2. Add `entryStatus().cta` and the `en-*` acts with `entryTap` + `paint`.
  3. Add the engine one-liner.
  4. Implement D4 (skip ahead).
  5. Add `PICKERS` with a plain default entry.
  6. Port `funil` to a spec.
  7. Write the first part of `tools/test/vota-tu-entry.test.mjs` (CTA table §3.3, steps per spec §3.1).
- **Files:** vota-tu-entry.ts, entry-pickers.ts (new, default only), vota-tu-engine.ts, vota-tu-shared.ts, vota-tu-funil.ts,
  vota-tu-entry.css (new, + `styleUrls`), tools/test/vota-tu-entry.test.mjs.
- **Done when:**
  - Linhas vermelhas runs start to finish on PC and phone. Picking does not redraw the screen (put a temporary
    `console.count` in `render`, then remove it).
  - Voltar and reopening a done step work.
  - A `?tema=` link opens on the last step (D4).
  - Build, `npm test` and check-standards are all green.
- **Docs:** none yet (the user-facing change ships with F4); log row.

### F3 — The opening machinery and the six openings (L)
- **Do:**
  1. Write `entry-scenes.ts`: six pure functions + `OPEN_MS` (§3.5).
  2. Add the opening phase in the shell: the token timer, skip, the live line, reduced motion.
  3. Make funil's `start` run the old `go-swipe` body.
  4. Write tests: every opening renders with 2, 4 and 9 parties and with long names; no `NaN`/`undefined`; Faz maioria uses
     no party colour.
- **Files:** entry-scenes.ts (new), vota-tu-entry.ts, vota-tu-entry.css, vota-tu-funil.ts, the test file.
- **Done when:**
  - Linhas vermelhas: Começar → the funnel countdown → the swipe cards, ≤ 2.4 s; a tap skips.
  - Going to «Jogos» during the countdown never starts the game later.
  - With reduced motion the opening is a 300 ms «Já!».
- **Docs:** log row.

### F4 — Linhas vermelhas complete: O funil + Fitas (M, the reference game)
- **Spec to copy:** round-3 option B (`funnelP`, `FCONE`, `FSLOT`, `fSync`, `fSlot`, `.tpl .tpw .tp`, `SLOTS.funil`) with the glass of `funil-vidro-2026-12-09-2.html` option F. §3.2 «B · Linhas vermelhas» has the numbers. Recompute the pile clearances if the glass path changes.
- **Goal:** the first game in its own world, end to end. Every later game copies how it is done.
- **Do:**
  1. Write `entry-icons.ts`: the icons that the approved pickers need, and the six emblems.
  2. Add `PICKERS.funil`: the party and theme pickers, slots in its world, `paint()`, the CSS for PC and phone, reduced motion.
  3. Write tests: one button per candidacy and per theme; no red used in Fitas.
- **Files:** entry-pickers.ts, entry-icons.ts (new), vota-tu-entry.css, the test file.
- **Done when:**
  - The game matches the approved round-3 option on PC and at 360/390 px, with no horizontal scroll.
  - A tap answers in under 100 ms.
  - The game is reached through the D4 skip-ahead from another game.
- **Docs:**
  - design.md §13.1 gets a new bullet «A abertura dos jogos»: the shared shell, «one world per game», the table of pickers
    (filled in per game as they land), the openings.
  - D1's exception goes into principle 6.
  - funcionalidades.md gets a new row (next number).
  - Log row.

### F5 — Rápido e simples (Hemiciclo + Cartões da vida) and Faz maioria (Cartas na mão) (M)
- **Spec to copy:** round-3 options A and D (`hemi`, `WEDGE`, `.tc`; `.felt`, `.hand2`, `.ag` with the circular fan). Seats are plain dots; the cards never flip; hover never beats picked. §3.2 «A» and «D».
- **Do:**
  - mini: field min 4; `count` = question groups, unit perguntas; `PICKERS.mini`; its opening.
  - cartas: no party step; topics optional; `PICKERS.cartas` (the hand on the dark felt, inside a light first screen); its
    opening in neutral colours; the dark table still starts at the agenda.
- **Files:** vota-tu-mini.ts, vota-tu-maioria.ts, entry-pickers.ts, entry-icons.ts, vota-tu-entry.css, the test file.
- **Done when:**
  - Both games run start to finish and match their round-3 options.
  - Tile counts equal today's numbers for the same choices.
- **Docs:** §13.1 table rows, funcionalidades row updated, log row.

### F6 — Dizem e fazem? (Programas + Carimbos) and Às cegas (Máscaras + Envelopes) (M)
- **Spec to copy:** round-3 options E and C, with the shelf of `estante-programas-2026-12-09.html` option A («Capa lisa») and the discs of `mascaras-2026-12-09.html` option G («Tapado na cor»). §3.2 «C» and «E». The «Máscaras» of the first draft (faces with a mask) are **gone**.
- **Do:**
  - claras: JPP shown as the empty «sem programa nacional» slot (locked); lead = the lanes line (D9); `PICKERS.claras`; its
    opening.
  - cegas: topics optional; own step «Favorito» (single choice, optional: the same discs as the picker, a white heart badge
    on the chosen one, nothing more); the tail «O Governo está incluído.»; drop `wrap` and the side bracket (D7); `PICKERS.cegas`; its
    opening.
- **Files:** vota-tu-claras.ts, vota-tu-cegas.ts, entry-pickers.ts, entry-icons.ts, vota-tu-entry.css, the test file.
- **Done when:**
  - Both run start to finish and match round 3.
  - Claras' count equals today's for the same choices.
  - Às cegas still includes the Government as an author.
- **Docs:** §13.1 table rows, funcionalidades row, log row.

### F7 — A dois (Na linha + Balões) (S–M)
- **Spec to copy:** round-3 option F with the line of `linha-dois-2026-12-09-2.html` option A («Discos»): account icons, flat discs, hover and hop motion. §3.2 «F». «Na linha» no longer has faces or pieces.
- **Do:**
  - Own step «Nomes»: the two grey account icons (60 px) with the inputs (`data-act-input`, no redraw).
  - `PICKERS.duo`.
  - Its opening.
- **Files:** vota-tu-dois.ts, entry-pickers.ts, vota-tu-entry.css, the test file.
- **Done when:** it runs start to finish; the typed names show in the opening and the game; the focus is never lost while
  typing.
- **Docs:** §13.1 table row, funcionalidades row, log row.

### F8 — Remove the old entry and update the guard (S)
- **Do:**
  - Delete `entryLegacy()` and the old `.entry` / `.ready` / `.vt-field` / `.tema-h` CSS (check Percurso does not use them:
    Grep).
  - Retarget and extend the guard (§4.6).
- **Files:** vota-tu-entry.ts, vota-tu.component.css, tools/standards/vota-tu.mjs.
- **Done when:**
  - `Grep "entryLegacy|extra:|wrap:"` in features/vota-tu finds nothing.
  - check-standards is green with the new rules.
- **Docs:** design.md §7.0 catalogue row (files, guard), §13.1 old «Every game's first screen» bullet marked superseded,
  tools/README `standards/vota-tu.mjs` paragraph, log row.

### F9 — Dizem e fazem? end moment (S)
- **Do:**
  1. Add `S.sigArm('claras')` at the action that reaches the result.
  2. Add `S.sig('claras', 'sig-ac', …)` on the result view, per §3.6 and the prototype proposal, with real per-round shares.
  3. Write the CSS under `.vt .sig-ac`.
  4. Turn it off with reduced motion.
- **Files:** vota-tu-claras.ts, vota-tu.component.css.
- **Done when:** it plays once per result, about 2.6 s, and a redraw resumes it (`--t0`); the winner equals the result
  screen's first place; ties show all.
- **Docs:** design.md §13.1 «One signature moment per game» gains Dizem e fazem?, funcionalidades row, log row.

### F10 — Polish pass (M)
- **Do:**
  - Go through every game on PC and phone yourself (no agents): §3.4 timings, no jumps, no layout shift when the CTA text
    changes length (min-width), focus moves (§3.7), keyboard path, 360 px.
  - Check that each game reads as one world: picker → opening → end moment.
  - Check the six end moments against each other: duration, the `sigWho` last beat, reduced motion.
  - Fix what you find. Keep a short list in the log of anything left for the owner to judge (taste, not bugs).
- **Files:** the entry files, vota-tu-entry.css, at most small timing fixes in vota-tu.component.css `.sig*`.
- **Done when:** the checklist in §7 is all ticked.
- **Docs:** log row.

### F11 — Close (S)
- **Do:**
  1. Do a final docs sweep: design.md §13.1 and §7.0 read as one story; funcionalidades has one clean row; docs/README map if
     a file was added; `docs/fluxos/site.html` mentions the opening where it lists Vota tu (one line, its existing style).
  2. Mark `plano-biblioteca-padrao.md` §2.4 as superseded by this plan (one line at the top of §2.4).
  3. Once the owner says it is done, move this plan to `docs/arquivo/` and delete its row in `docs/ToDo/README.md`.
- **Done when:** the owner has played the six games and says so.

### F12 — Optional: O teu percurso act 1 (only if the owner asks, D10)
Act 1's party pick (`fieldBlock`, min/max 3–5) gets pickers in Percurso's own world, which needs its own round-3-style
option first. Its covers and acts stay as they are. Update the guard exception and design.md §7.0.

---

## 7. Acceptance checklist (F10 ticks it, the owner confirms in F11)

- [ ] All six games open through the one shell; no game draws its own first screen.
- [ ] No game switcher anywhere inside a game screen.
- [ ] Each game is recognisable at a glance: emblem, question, and its own opening.
- [ ] Each game has its own fixed pickers, as approved in round 3, and reads as one world: picker → opening → end moment.
- [ ] «Jogar com todos» plays in one tap; the second game in a tab is two taps (D4).
- [ ] Picker taps never redraw the screen; every change is a transition (transform / opacity).
- [ ] Openings ≤ 2.4 s, skippable, never starting a game after the reader left; reduced motion = «Já!» only.
- [ ] Six end moments, the same bar for all.
- [ ] No party colour where it could hint (Faz maioria opening neutral; scenes only use the reader's picks, all equal).
- [ ] Phone 360/390 px: no horizontal scroll, targets ≥ 44 px, nav above the tab bar.
- [ ] Keyboard and screen reader: buttons, `aria-pressed`, labels, focus on step change, one live CTA line.
- [ ] pt-PT only on screen; wording only from `entryStatus()`.
- [ ] Scoring untouched (`npm test` green: scoring, fair, playable, the per-game tests).
- [ ] Build, `npm test` and `node tools/check-standards.mjs` green.
- [ ] Docs updated: design.md (principle 6, §7.0, §13.1), funcionalidades, tools/README, fluxos/site.html.

---

## 8. Docs touched (and by which phase)

| Doc | What | Phase |
|---|---|---|
| docs/design.md §1 principle 6 | D1 exception (line icons on the Vota tu entry) | F4 |
| docs/design.md §13.1 | «A abertura dos jogos»: shell, one world per game, the pickers table, openings; old first-screen bullet superseded; Dizem e fazem? end moment | F4–F9 |
| docs/design.md §7.0 | game entry catalogue row: files and guard | F8 |
| docs/funcionalidades.md | one row (next number), updated per phase | F4–F7, F9 |
| tools/README.md | `standards/vota-tu.mjs` paragraph | F8 |
| docs/fluxos/site.html | one line where Vota tu is listed | F11 |
| docs/ToDo/plano-biblioteca-padrao.md §2.4 | «superseded by plano-abertura-jogos.md» | F11 |
| docs/ToDo/README.md | this plan's row; removed at the end | F0 (added already), F11 |

---

## 9. Risks, and how the plan holds up against them

| Risk | What could go wrong | Guard in the plan |
|---|---|---|
| The engine redraws mid-motion | a toast or a timer calls `render()` during a transition, so the animation snaps | picker taps never call `render()` (§4.3); the opening is pure CSS after one render; toasts are rare on the entry |
| A late opening timer | the reader leaves during 3·2·1 and the game starts later anyway | token + current-game check (§4.3); test in F3 |
| Choices out of sync | the shell keeps its own copy of the picks | the shell has **no** copy: it reads and writes `fieldSel` / `TEMA` only |
| Game-specific floors lost | mini needs 4, claras locks JPP, Faz maioria has no field | the spec carries them (§4.2), the table in §2 is the checklist, and F5–F7 "done" checks the counts against today |
| Hard-coded data from the prototype leaks in | wrong seats, colours or names | the rules section: `colorOf`, `nameOf`, `UNITS_ALL`, `SEATS` only; guard against retyped colours |
| Neutrality | the hemicycle draws left/right, or an opening hints at a result | D2, §3.5 hard rules, F3 test «Faz maioria uses no party colour» |
| The guard blocks the build half-way | old rules fire on new code | F2–F7 keep the old API alive as `entryLegacy`; the guard changes in F8 with the deletion |
| Phone jank | 230 SVG seats with delays, many transitions | delays capped, transform/opacity only, no filters except the card greyscale (one per card); check on the phone frame in F2/F7 |
| Six pickers drift apart | each game grows its own state, taps or wording | one state (`fieldSel`/`TEMA`), one set of `en-*` acts, one `entryStatus()`; only the drawing is per game (§3.2 rules) |
| A new picker is weaker than the round-2 ones | the owner approved a mood, the build is flat | F1 gets owner approval game by game; F4 is the reference that the rest copy; F10 checks «one world» per game |
| A session stops half-way | the next session does not know where things stand | every phase ends building and green, writes its log row (§10), and lists the files it touched |
| Scope creep into the games | the shell work starts changing the games' rules or screens | §4.5 «what does not change»; scoring tests must stay green |

---

## 10. Log (one row per finished phase; the next session starts here)

| Phase | Date | State | Files touched | Notes for the next session |
|---|---|---|---|---|
| F0 | 09-12-2026 | done | this file | D1 and D2 answered by the owner (defaults); D4–D10 left to Claude, so defaults apply. Tree had only this plan and ToDo/README uncommitted (the 09-12 rewrite), nothing else. |
| F1 | 09-12-2026 | done | `docs/prototipos/entrada-jogos-2026-12-09-3.html` (new), this file | Owner approved all six games (§3.2). B needed one polish round: the owner said the concept was right but the execution was far from the others; they also pointed at round 2's card animations (spring lift, flip) as the bar, which B now reuses. Not seen by me on screen (no screenshots by rule); smoke-tested in Node only (every game, step and pick state renders, no `undefined`/`NaN`). Demo data: law counts, the «Temas do Parlamento» list, the unit numbers in the CTA. The round-3 file holds working code for every picker, the slots, the shell and the openings: F2–F7 should copy from it (CSS per game is under `.A`…`.F`). Round 2's openings are reused unchanged, except the Faz maioria one, which is now neutral green (§3.5). Known gap, for F3: «tap to skip» in the prototype just returns to the picks. **Closing update (09-12-2026, later the same session):** after more owner rounds all six are final. Four pickers were refined in one-option prototypes that now win over round 3: `funil-vidro-2026-12-09-2.html` (F), `mascaras-2026-12-09.html` (G), `estante-programas-2026-12-09.html` (A), `linha-dois-2026-12-09-2.html` (A). §3.2 holds the per-game spec with the numbers, the owner's taste rules and the shell facts; §5 has three new open questions (D11–D13). Round 3 itself was edited many times (it is the working code); the 3D ball effect is switched off and `--sphere` is the one switch. **Next: F2.** |
| F2 | 09-12-2026 | done in code; **not clicked in a browser** | new: `field-pick.ts`, `entry-pickers.ts` (plain default only), `entry-icons.ts` (6 emblems, flag, tick), `vota-tu-entry.css` (+ `styleUrls`), `tools/test/vota-tu-entry.test.mjs`. Changed: `vota-tu-entry.ts` (old `entry` → `entryLegacy`; new `EntrySpec`, `entry`, `entryCta`, `entryTap`, `entryReset`, `paint`), `vota-tu-shared.ts`, `vota-tu-engine.ts`, `vota-tu-funil.ts`, the five other games (call `entryLegacy`), `vota-tu.component.ts` | D11–D14 answered (all defaults, §5). **Tap rule (§3.2 rule 10):** `fieldAct` now toggles inside «who is in» (`fieldPicked()`; everyone while «Todos» is on), logic in pure `field-pick.ts`. No test pinned the old rule (it lived in the Shared closure), so the new tests are the first. New Shared state: «nobody» (`fieldNone`, an empty draft, not saved) from the switch or from taking out the last party; `fieldReady` is false then and `fieldShort` says «Escolhe mais N», so the old five games stay safe; new acts `field-none`; `themeTiles()` and `MAX_TEMA` exposed (`importa` uses `themeTiles`). **Deviations from the plan:** (1) `entryTap` is imported by the engine directly, not through `S.entryTap`; (2) the CTA words are in a separate exported `entryCta()` in `vota-tu-entry.ts`, not a `cta` field of `entryStatus()` (same file, so the guard holds); (3) the engine's `go()` also calls `entryReset(S)` (one more line than planned) so each visit runs D4 again; (4) Funil's own `tm-*`/`field` acts were removed (the shell handles them as `en-*`). The pickers are plain: chips, tiles, a «Todos» switch, a segmented mode, three slots (CSS in `vota-tu-entry.css`; tiles stay solid when off, D12). Emblem drawn for all six games, though only Funil uses the shell. **Checks:** `npm --prefix web run build` green, `npm test` 676/676, check-standards: one problem left that was there before this work (`home-votatu.component.ts:45`, a hand-written `.more`). **Not done / for the owner:** I did not click it on PC or phone (no browser pass, no `console.count` in `render`, which F2 asks for): the in-place tap path, D4 skip-ahead, Voltar and the `?tema=` link are covered only by the Node tests with a fake Shared. Do that first in F3. |
| F3 | 09-12-2026 | done in code; not clicked in a browser | new `entry-scenes.ts` (pure, six openings, `OPEN_MS`, reduced = 300 ms «Já!»); `vota-tu-entry.ts` (stage, token timer, `en-skip`), `vota-tu-entry.css`, tests | All six openings exist; only Linhas vermelhas runs on the shell yet. The opening is one tap-to-skip button (`en-skip`) with aria-hidden art and one `role=status` line. A late timer is dead after `entryReset` (token bump; the engine `go()` calls it). The prototype's overlay ball gradients (switched off) are dropped. The A dois opening uses the grey account icon (D14). Tests: 6 new. |
| F4 | 09-12-2026 | done in code; not clicked in a browser | `entry-pickers.ts` (`FUNIL`: balls + glass, gravity `fSync` in module state, Fitas, torn-band slots; new `Picker.paint` hook), `entry-icons.ts` (`iconSvg`, 9 line icons), `vota-tu-entry.css`, tests, design.md (principle 6, §13.1), funcionalidades 1.79 | Numbers copied from §3.2 B. The paper highlight and stripe gradients of the prototype are dropped (taste rule 3): tapes are flat `--paper`. Icons for area keys fall back by their last part, else a document. **Pile clearance not re-measured on screen** (glass path unchanged). `paint` sets `--ix/--iy` and replays `hop`/`pop` only for what went in. |
| F5 | 09-12-2026 | done; click-through by script, eyeballed on screenshots | `entry-pickers.ts` (`HEMI`, `CARTAS`, `iconSlots`), CSS, `vota-tu-mini.ts`, `vota-tu-maioria.ts` (now `const api` so `start` can call `api.act('go')`), tests | Hemiciclo uses `seatSpots` from `hemicycle.ts` (the picker imports it; the test loader follows relative imports). `PartyIn.seats` comes from `S.SEATS`. Faz maioria: more than 8 cards (the 13 areas) wrap instead of fanning. Tile counts use the same `count` as before (`themeTiles`). |
| F6 | 09-12-2026 | done; same checks | `entry-pickers.ts` (`MASKS`, `STAMPS`, `favPane`), CSS, `vota-tu-claras.ts`, `vota-tu-cegas.ts` | Claras: lead = the lanes line (D9); the JPP is locked only once the programmes file has loaded. Às cegas: the bracket side frame is gone (D7); `status()` rebuilds `B` from the picks (`toCapa`) because the shell no longer redraws on a pick; own step «Favorito» keeps the game's `fav` act. D11: ADN not on the shelf. D13: the two outlines kept. Wax seal moved to the corner so it never covers text. |
| F7 | 09-12-2026 | done; same checks | `entry-pickers.ts` (`DUO`, `namesPane`), CSS, `vota-tu-dois.ts` | Names step uses `data-act-input` (no redraw, focus kept). Opening uses the grey account icon (D14). The two Pontos on the old start screen and `.duo-names`/`.dm-start` CSS are gone. |
| F8 | 09-12-2026 | done | `vota-tu-entry.ts` (`entryLegacy`/`EntryOpts` deleted), `vota-tu-shared.ts` (`importa` deleted; `fieldPicker` stays for Percurso), `vota-tu.component.css` (old entry rules out), `tools/standards/vota-tu.mjs`, `tools/README.md`, design.md §7.0/§13.1 | `Grep entryLegacy|extra:|wrap:` in vota-tu finds only unrelated names. Guard: CTA wording only in `vota-tu-entry.ts`; `class="ent-`/`data-act="en-` only in the three entry files; no old entry API in a game. `.ready`, `.vt-field`, `.pt-field` stay (Percurso and Funil's own screens use them). |
| F9 | 09-12-2026 | done in code; not watched in a browser | `vota-tu-claras.ts` (`sigArm`, `S.sig('claras','sig-ac',…)`), `vota-tu.component.css` (`.sig-ac`) | Bars = the top candidacy's points per round as a share of the best in that round (same values as the table; nothing new scored); a tie shows all in `sigWho`. Reduced motion: the shared `.sig` is hidden. **Please watch it once** (about 2.6 s, `--wd` 1900 ms). |
| F10 | 09-12-2026 | done for what a script can see | `tools/test/e2e/entry.mjs` (new), `entry-shots.mjs` (new) | My own click-through (no agents) on the production build, six games at 390 and 1280: steps and goal node, a party tap does not redraw the pane, taking one party out while «Todos» is on, CTA text, opening, live line, skip, no sideways scroll, no console error: all pass. Screenshots fixed: Faz maioria phone cards overlapped; heading focus box; seal over text; heavy spines on the shelf. **For the owner to judge (taste, not bugs):** the funnel pile on a real phone, hover and landing motions, the 2.6 s end moment, openings' timing, desktop layouts (checked only by the script, not by eye). Not measured: a tap answering in under 100 ms. |
| Review | 09-12-2026 | independent Opus review of F2–F11, then fixes | vota-tu-entry.ts, entry-pickers.ts, entry-scenes.ts, vota-tu-entry.css, mini/cegas/claras, tests | **Found and fixed:** (1) the opening never started the game by itself (the timer compared the spec object, which every redraw replaces; now it checks the game; the e2e now waits one opening out); (2) a failed start left a dead stage (now redrawn); (3) a short field (the locked JPP, a game floor) did not block the CTA or D4 / step taps, and a thin theme pick could skip ahead (`stepOk` now asks the game; `entryCta` honours `fieldShort`); (4) the games' tails («O Governo está incluído.», «Respondes a 10.») are back under the CTA; JPP slot is a real disabled button; funil opening now lands before the game starts; two hover-beats-picked cases and a badge that re-popped on every redraw. **Closed afterwards (same day):** all 13 areas have their own line icon; the funnel emblem is neutral ink; Faz maioria's emblem is its own thumbnail (`maioriaPic`), the other five keep the prototype drawings because `game-pics.ts` has no thumbnail that matches their picker (Íman is not the funnel); Faz maioria phone cards are 70 × 112 with `--rk` .15; badges, seals, hearts and cards leave with a plain ease and arrive with the spring; the opening keeps the whole step bar (no jump); dead hooks and old CSS removed; the plan's mode-switch line corrected (§3.2). **Left on purpose:** D4 does not skip ahead for an optional-theme game with no theme picked (D4 is about remembered choices, so Às cegas shows its pickers the first time); the §7 checklist stays unticked until the owner has played the games (F11). |
| F11 | 09-12-2026 | docs swept; plan NOT archived | design.md (principle 6, §7.0, §13.1), funcionalidades 1.79, tools/README, `fluxos/site.html`, `plano-biblioteca-padrao.md` §2.4 marked superseded | Left open on purpose: the plan moves to `docs/arquivo/` and its row leaves `ToDo/README.md` only when the owner has played the six games and says so (§6 F11). funcionalidades 1.79 sits above 1.78 (order). |

**To start a session:** «Read `c:/repos/relator/docs/ToDo/plano-abertura-jogos.md` and do the next open phase in §10.»

**Ready prompt for F2** (copy it into a new session):

```text
Read c:/repos/relator/docs/ToDo/plano-abertura-jogos.md fully (§3.2 is the spec; §10 says where we are). Then open with Start-Process and read the code of:
  docs/prototipos/entrada-jogos-2026-12-09-3.html   (round 3: the working code of the shell and all six pickers)
  docs/prototipos/funil-vidro-2026-12-09-2.html (option F), mascaras-2026-12-09.html (G), estante-programas-2026-12-09.html (A), linha-dois-2026-12-09-2.html (A)

Do phase F2: the shell on Linhas vermelhas with PLAIN pickers (today's chips and tiles inside the step panes), per §6 F2.
Also change the «Todos» tap rule (§3.2 rule 10) in fieldAct/setField and its tests.
First: ask me D11, D12, D13 and D14 from §5 in ONE AskUserQuestion round (your default first). Anything I skip takes the default. Write the answers in the «Owner» column.

Rules: main session, no sub-agents, no tester agents. Work on master in c:\repos\relator, no worktree, do not commit or push. Sonnet.
UI text in pt-PT only. Party colours from S.colorOf(), names from S.nameOf(), candidacies from S.UNITS_ALL, seats from S.SEATS (never retyped). Scoring does not change.
No new npm package, no new Angular component, no new route, no new screen. Keep `npm --prefix web run build`, `npm test` and `node tools/check-standards.mjs` green.
Docs in the same work. Fill the F2 row in §10 at the end. Post a short progress line every few steps.
My taste rules are in §3.2: no outlines on balls, no 3D, no gradients (the funnel glass excepted), nothing sharp, nothing semi-transparent for state, hover never beats picked, landing animations only when something goes in.
```
