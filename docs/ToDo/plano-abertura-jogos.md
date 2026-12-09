# Plano: a abertura dos jogos Vota tu (one opening for six games)

Written 07-12-2026. Owner, after two rounds of prototypes: «We use ALL 3 randomly lol. I do like the overall design, all fun. It
feels great.» Earlier the same day: «this is a form… it has to feel like progress, rather than a form… make it more fun», «I dont
like the option to change the game on the fly, it has to feel unique, not a conveyor», «the parties look like a calculator
screen, no go», «has to be faster a bit», «the animations have to be smooth and polished», «a custom unique final animation for
each game… all of them should have».

This plan replaces the first screen of the six Vota tu games (`entry()` in `vota-tu-entry.ts`, built 07-12-2026 by plan
[plano-biblioteca-padrao.md](plano-biblioteca-padrao.md) F11–F12) with **one shell that walks the reader through steps**:
parties → themes → (the game's own step) → a 3·2·1 opening in the game's own dress → the game. Each time a game opens, the shell
draws **one of three looks** for its pickers at random. It runs over **9 phases, one session each**; §9 says where to start.

**Reference prototypes (the owner looked at these; they are the visual spec, read them before building):**
- [`docs/prototipos/entrada-jogos-2026-12-07-2.html`](../prototipos/entrada-jogos-2026-12-07-2.html): **round 2, the chosen
  design.** The three looks (A Hemiciclo, B Caras, C Cartas na mão), the step bar, the CTA wording, the six openings, the
  Dizem e fazem? end moment proposal. Open it with `Start-Process` and try every option on PC and on Telemóvel.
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
| O4 | **All three looks, drawn at random**: A Hemiciclo + icon cards, B Caras + stickers, C Cartas na mão + dealt cards | «we use ALL 3 randomly» |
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
(optional F9).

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

### 3.2 The three looks (drawn at random)

A look is a **pair**: one party picker and its matching theme picker. They were designed together; never mix them.

| Look | Parties («Com quem jogas?») | Themes («O que queres mudar?») |
|---|---|---|
| **H · Hemiciclo** | The chamber, 230 seats from `seatSpots(230)`. Each candidacy's seats light in its colour, a short wave left to right inside its wedge. The centre shows «230 · deputados · jogam todos» / «N deputados em jogo» / «toca num partido». Under it a legend row: dot + code + seats, **these are the real buttons**. The seats are aria-hidden; tapping them also works. | Cards with a line icon in a soft square. A picked card turns green-soft, its icon square turns green, and the number badge 1·2·3 pops in. |
| **C · Caras** | Every candidacy as a Pontos (`pontos()`, its party colour). Picked ones are awake: eyes open, blinking, lifted 8 px, smaller shadow. The others sleep: `--none` grey, `shut` eyes, flat mouth. A tap makes the Pontos hop (0.5 s, spring). | Round stickers, slightly tilted (fixed tilts, not random). A picked sticker straightens, fills green, the icon circle turns white, and the badge pops in. |
| **M · Cartas na mão** | A fanned hand of cards: a party-colour band, the code, the full name (`nameOf`, hidden on a phone), «N deputados». Picked cards rise; the others drop and go greyscale at 55 %. | Cards dealt on the table, slightly tilted. A picked card straightens and lifts 6 px, and its icon band turns green. |

**Shared by all three looks:**
- **«Todos os N» is a switch**, not a button among buttons. On = everyone. Off from «Todos» = nobody, and every Pontos sleeps.
  Tapping a party while «Todos» is on keeps only that party, as `fieldAct` already does.
- **Three slots** above the theme picker: «1 O mais importante · 2 Opcional · 3 Opcional». Each pick drops into the next
  slot with a spring; the order is always visible.
- **The mode switch** «A tua vida | Temas do Parlamento» is a segmented control. Switching clears the picks of the old mode,
  as today.
- A tile with 0 items in this game is disabled. One grey line says so (today's wording).
- **Claras:** the JPP is drawn but cannot be picked (asleep / greyscale, `disabled`), with today's note under the picker.

**The random rule (D3):**
- The look is drawn the first time a game's first screen opens in this tab.
- It is kept in sessionStorage under `relator.votaTu.look.<game>`, so Voltar, a redraw or coming back to that game keeps it.
- A game opened next never gets the look the previous game had, so two games in a row always differ.
- Use `Math.random()`; there is no seeded generator to disturb (`shuffled` already uses `Math.random`).
- Draw it lazily at entry time, never in `create*()`.
- If sessionStorage is blocked, keep a Map in memory.
- `?look=h|c|m` in the URL forces a look, so the owner can compare and bugs can be reproduced.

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
| `features/vota-tu/entry-looks.ts` | new, **pure** (no imports) | `partyPicker(look, input)`, `themePicker(look, input)`, `slots(input)`, `paint(root, input)` patch helpers; input = plain data (codes, names, colours, seats, picks, counts) |
| `features/vota-tu/entry-scenes.ts` | new, **pure** | `opening(game, input)` → markup for the six openings, and the `OPEN_MS` per game |
| `features/vota-tu/entry-icons.ts` | new, **pure** | line icons (24×24, stroke `currentColor`) for the 8 life cards and the 13 areas, and the six emblems |
| `features/vota-tu/vota-tu-entry.css` | new | all `.vt .ent-*` rules and the §3.4 tokens; added to `styleUrls` of `vota-tu.component.ts` (`ViewEncapsulation.None`, like the main file) |
| `vota-tu-engine.ts` | small change | one line in `onClick`: `if (S.entryTap(a, arg)) return;` before `GAMES[G].act` |
| `vota-tu-shared.ts` | small change | expose `entryTap` (delegates to the entry module), the look store; **keep** `fieldPicker`/`importa` until F5 (Percurso still uses `fieldPicker`) |
| the six game files | changed | each passes an `EntrySpec` instead of `EntryOpts`; nothing else in the game changes |
| `pontos.ts`, `hemicycle.ts` | read only | called with arguments from the entry module; `entry-looks.ts` gets their output as strings, or takes the geometry as input |
| `tools/test/vota-tu-entry.test.mjs` | new | CTA wording, steps per spec, the random rule (no repeat, override), look markup has one button per candidacy, no `NaN`/`undefined` in any opening, reduced-motion class present |
| `tools/standards/vota-tu.mjs` | changed in F5 | new rules (§4.6) |

`entry-looks.ts` needs the hemicycle and the Pontos, but a pure module may not import a sibling. Two ways to solve it:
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

**Shell state per game** (`Map<game, { step, phase: 'pick' | 'opening', look, token }>`) lives in the entry module. A redraw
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
- The old `.entry`, `.ready`, `.vt-field` and `.tema-h` rules leave `vota-tu.component.css` in F5, once no game uses them.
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

### 4.6 The guard after F5 (`tools/standards/vota-tu.mjs`)

Keep the three rules, retargeted, and add the new ones:

| Rule | Allowed only in |
|---|---|
| hint and CTA wording | `entryStatus()` (`vota-tu-entry.ts`) |
| no per-game title or hint block in a game file | (nowhere) |
| `S.fieldPicker(` / `S.importa(` | `vota-tu-entry.ts` and Percurso's `fieldBlock` (or removed entirely once nothing calls them) |
| **new:** `class="ent-` markup | `entry-looks.ts`, `entry-scenes.ts`, `vota-tu-entry.ts` |
| **new:** `data-act="en-` | the same three files |
| **new:** a game file never calls `entry(` with an object holding `extra:` or `wrap:` | the old API is gone |

---

## 5. Decisions for the owner (defaults apply unless the owner changes them in F0)

| # | Question | Default (recommended) | Why |
|---|---|---|---|
| **D1** | Icons on the theme tiles go against design.md principle 6 («no icon glyphs in buttons») and §13.1 («no emoji»). | **Allow line icons on the Vota tu entry only** (game surface, `currentColor`, no emoji), and write that exception into principle 6 and §13.1. | The owner approved the look with icons; they carry the fun on the theme step. |
| **D2** | Hemicycle party order: the real chamber (left → right) or neutral? | **`UNITS_ALL` order** (the site's order, by seats), never left → right. | `hemicycle.ts` and §13.1 keep games neutral; the picker should not draw an ideological axis. |
| **D3** | How random is «random»? | Drawn per game per tab, kept for that game; **never the same look twice in a row**; `?look=` override. | Random enough to surprise, stable enough not to jump under the reader's finger. |
| **D4** | When the tab already has choices, open on the last step with earlier steps ✓? | **Yes.** | The biggest speed win: the second game is two taps (Começar, skip). |
| **D5** | A «Já!» goal node at the end of the bar? | **Yes.** | Progress has a destination; Faz maioria gets a bar too. |
| **D6** | Opening skippable by tap, ≤ 2.4 s? | **Yes.** | «Faster»; the countdown is fun once, a wait the tenth time. |
| **D7** | Remove Às cegas' empty bracket from the first screen? | **Yes**, it lives in the opening. | The owner called it «a technical drawing rather than a game». |
| **D8** | Dizem e fazem? end moment: who lands? | The top of the game's own result (ties: all), like the other five. | Same rule as the other moments; nothing new is scored. |
| **D9** | Dizem e fazem? lanes block → the lead line? | **Yes**: «O que **dizem**, o que **propõem** e como **votam**.» | One less block; the opening's stamps show the lanes anyway. |
| **D10** | O teu percurso act 1: adopt the looks (F9)? | **Not now**; only if the owner asks after F8. | Percurso is a documented exception with min/max 3–5 and its own covers. |

---

## 6. Phases (one session each, in order)

Size: **S** ≈ 1–2 h, **M** ≈ half a day, **L** ≈ a full session. Each phase lists what it touches, what "done" means and its
docs.

### F0 — Ready (S)
- **Do:**
  1. Read §1–§5 and open prototype round 2 (all three options, PC and phone, every game, the end proposal).
  2. Ask the owner to commit the unrelated work in the tree.
  3. Ask D1–D10 in **one** question round. Defaults apply to any the owner skips.
  4. Write the answers into §5 (a column «Owner»).
- **Touches:** this file only.
- **Done:** the tree is clean, §5 is answered, and §10 has an F0 row.

### F1 — The shell, one game (M)
- **Goal:** Linhas vermelhas runs on the new shell with the step bar, the CTA and Voltar. The pickers are plain at this point:
  today's chips and tiles, moved into the step panes. The other five games still use the old entry, kept as `entryLegacy()`
  in the same file until F5.
- **Do:**
  1. Write `EntrySpec`, the shell state Map, and `entry()` (strip, header with emblem, bar with the goal node, pane, nav).
  2. Add `entryStatus().cta` and the `en-*` acts with `entryTap` + `paint`.
  3. Add the engine one-liner.
  4. Implement D4 (skip ahead).
  5. Port `funil` to a spec.
  6. Write the first part of `tools/test/vota-tu-entry.test.mjs` (CTA table §3.3, steps per spec §3.1).
- **Files:** vota-tu-entry.ts, vota-tu-engine.ts, vota-tu-shared.ts, vota-tu-funil.ts, vota-tu-entry.css (new, + `styleUrls`),
  tools/test/vota-tu-entry.test.mjs.
- **Done when:**
  - Linhas vermelhas runs start to finish on PC and phone. Picking parties and themes does not redraw the screen (put a
    temporary `console.count` in `render`, then remove it).
  - Voltar and reopening a done step work.
  - A `?tema=` link opens on the last step (D4).
  - Build, `npm test` and check-standards are all green.
- **Docs:** none yet (the user-facing change ships with F2); log row.

### F2 — The three looks (L)
- **Goal:** Linhas vermelhas draws H, C or M at random (§3.2), with motion per §3.4.
- **Do:**
  1. Write `entry-icons.ts` (8 life + 13 area icons + 6 emblems).
  2. Write `entry-looks.ts`: three party pickers, three theme pickers, the slots, and `paint()` that patches each look.
  3. Add the look store and the random rule with `?look=` (D3).
  4. Write the CSS for all three looks, PC and phone.
  5. Implement reduced motion.
  6. Write tests: the random rule; one button per candidacy in each look; locked candidacies render disabled.
- **Files:** entry-looks.ts, entry-icons.ts (new), vota-tu-entry.ts, vota-tu-entry.css, the test file.
- **Done when:**
  - All three looks match prototype round 2 on PC and at 360/390 px, with no horizontal scroll.
  - A tap answers in under 100 ms. The hemicycle wave is capped. The Pontos blink at different times.
  - `?look=h|c|m` works, and opening the same game again keeps its look.
- **Docs:** design.md §13.1 (a new bullet: «A abertura dos jogos»: the shell, the three looks, the random rule, D1's
  exception in principle 6), funcionalidades.md (a new row, next number), log row.

### F3 — The openings (L)
- **Goal:** the six openings exist (§3.5). Linhas vermelhas plays its own; the other five are ready for F4–F5.
- **Do:**
  1. Write `entry-scenes.ts`: six pure functions + `OPEN_MS`.
  2. Add the opening phase in the shell: the token timer, skip, the live line, reduced motion.
  3. Make funil's `start` run the old `go-swipe` body.
  4. Write tests: every opening renders with 2, 4 and 9 parties and with long names; no `NaN`/`undefined`; Faz maioria uses
     no party colour.
- **Files:** entry-scenes.ts (new), vota-tu-entry.ts, vota-tu-entry.css, vota-tu-funil.ts, the test file.
- **Done when:**
  - Linhas vermelhas: Começar → the funnel countdown → the swipe cards, ≤ 2.4 s; a tap skips.
  - Going to «Jogos» during the countdown does not start the game later.
  - With reduced motion the opening is a 300 ms «Já!».
- **Docs:** design.md §13.1 bullet extended (the openings table), log row.

### F4 — Migrate Rápido e simples, Dizem e fazem?, Faz maioria (M)
- **Do:**
  - mini: field min 4; `count` = question groups, unit perguntas.
  - claras: JPP locked with the note; lead = the lanes line (D9).
  - cartas: no party step; topics optional; the first screen stays light and the dark table starts at the agenda.
  - For each game, wire its opening and its `start`.
- **Files:** vota-tu-mini.ts, vota-tu-claras.ts, vota-tu-maioria.ts, vota-tu-entry.ts (only if a spec field is missing),
  vota-tu-entry.css.
- **Done when:**
  - The three games run start to finish in every look (use `?look=`), and each is reached through the D4 skip-ahead from
    another game.
  - Tile counts match today's numbers for the same choices.
- **Docs:** funcionalidades row updated, log row.

### F5 — Migrate Às cegas and A dois; remove the old entry (M)
- **Do:**
  - cegas: topics optional; own step «Favorito» (the favourite picker in the current look's style, single choice, optional);
    the tail «O Governo está incluído.»; drop `wrap` and the side bracket (D7); wire its opening.
  - duo: own step «Nomes» with the two citizen-grey Pontos and the inputs (`data-act-input`, no redraw); wire its opening.
  - Delete `entryLegacy()` and the old `.entry` / `.ready` / `.vt-field` / `.tema-h` CSS (check Percurso does not use them:
    Grep).
  - Retarget and extend the guard (§4.6).
- **Files:** vota-tu-cegas.ts, vota-tu-dois.ts, vota-tu-entry.ts, vota-tu.component.css, vota-tu-entry.css,
  tools/standards/vota-tu.mjs.
- **Done when:**
  - All six games open through the shell.
  - `Grep "entryLegacy|extra:|wrap:"` in features/vota-tu finds nothing.
  - check-standards is green with the new rules.
- **Docs:** design.md §7.0 catalogue row for the game entry (new rules, files), §13.1 old «Every game's first screen» bullet
  marked superseded, tools/README `standards/vota-tu.mjs` paragraph, log row.

### F6 — Dizem e fazem? end moment (S)
- **Do:**
  1. Add `S.sigArm('claras')` at the action that reaches the result.
  2. Add `S.sig('claras', 'sig-ac', …)` on the result view, per §3.6 and the prototype proposal, with real per-round shares.
  3. Write the CSS under `.vt .sig-ac`.
  4. Turn it off with reduced motion.
- **Files:** vota-tu-claras.ts, vota-tu.component.css.
- **Done when:** it plays once per result, about 2.6 s, and a redraw resumes it (`--t0`); the winner equals the result
  screen's first place; ties show all.
- **Docs:** design.md §13.1 «One signature moment per game» gains Dizem e fazem?, funcionalidades row, log row.

### F7 — Polish pass (M)
- **Do:**
  - Go through every game × every look × PC and phone yourself (no agents): §3.4 timings, no jumps, no layout shift when the
    CTA text changes length (min-width), focus moves (§3.7), keyboard path, 360 px.
  - Check the six end moments against each other: duration, the `sigWho` last beat, reduced motion.
  - Fix what you find. Keep a short list in the log of anything left for the owner to judge (taste, not bugs).
- **Files:** the entry files, vota-tu-entry.css, at most small timing fixes in vota-tu.component.css `.sig*`.
- **Done when:** the checklist in §7 is all ticked.
- **Docs:** log row.

### F8 — Close (S)
- **Do:**
  1. Do a final docs sweep: design.md §13.1 and §7.0 read as one story; funcionalidades has one clean row; docs/README map if
     a file was added; `docs/fluxos/site.html` mentions the opening where it lists Vota tu (one line, its existing style).
  2. Mark `plano-biblioteca-padrao.md` §2.4 as superseded by this plan (one line at the top of §2.4).
  3. Once the owner says it is done, move this plan to `docs/arquivo/` and delete its row in `docs/ToDo/README.md`.
- **Done when:** the owner has played the six games and says so.

### F9 — Optional: O teu percurso act 1 (only if the owner asks, D10)
Act 1's party pick (`fieldBlock`, min/max 3–5) uses the current look's party picker. Its covers and acts stay as they are.
Update the guard exception and design.md §7.0.

---

## 7. Acceptance checklist (F7 ticks it, the owner confirms in F8)

- [ ] All six games open through the one shell; no game draws its own first screen.
- [ ] No game switcher anywhere inside a game screen.
- [ ] Each game is recognisable at a glance: emblem, question, and its own opening.
- [ ] The look is random per game and tab, never the same twice in a row, kept on Voltar and on return; `?look=` works.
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
| docs/design.md §1 principle 6 | D1 exception (line icons on the Vota tu entry) | F2 |
| docs/design.md §13.1 | «A abertura dos jogos»: shell, looks, random rule, openings; old first-screen bullet superseded; Dizem e fazem? end moment | F2, F3, F5, F6 |
| docs/design.md §7.0 | game entry catalogue row: files and guard | F5 |
| docs/funcionalidades.md | one row (next number), updated per phase | F2, F4, F6 |
| tools/README.md | `standards/vota-tu.mjs` paragraph | F5 |
| docs/fluxos/site.html | one line where Vota tu is listed | F8 |
| docs/ToDo/plano-biblioteca-padrao.md §2.4 | «superseded by plano-abertura-jogos.md» | F8 |
| docs/ToDo/README.md | this plan's row; removed at the end | F0 (added already), F8 |

---

## 9. Risks, and how the plan holds up against them

| Risk | What could go wrong | Guard in the plan |
|---|---|---|
| The engine redraws mid-motion | a toast or a timer calls `render()` during a transition, so the animation snaps | picker taps never call `render()` (§4.3); the opening is pure CSS after one render; toasts are rare on the entry |
| A late opening timer | the reader leaves during 3·2·1 and the game starts later anyway | token + current-game check (§4.3); test in F3 |
| Choices out of sync | the shell keeps its own copy of the picks | the shell has **no** copy: it reads and writes `fieldSel` / `TEMA` only |
| Game-specific floors lost | mini needs 4, claras locks JPP, Faz maioria has no field | the spec carries them (§4.2), the table in §2 is the checklist, and F4/F5 "done" checks the counts against today |
| Hard-coded data from the prototype leaks in | wrong seats, colours or names | the rules section: `colorOf`, `nameOf`, `UNITS_ALL`, `SEATS` only; guard against retyped colours |
| Neutrality | the hemicycle draws left/right, or an opening hints at a result | D2, §3.5 hard rules, F3 test «Faz maioria uses no party colour» |
| The guard blocks the build half-way | old rules fire on new code | F1–F4 keep the old API alive as `entryLegacy`; the guard changes in F5 with the deletion |
| Phone jank | 230 SVG seats with delays, many transitions | delays capped, transform/opacity only, no filters except the card greyscale (one per card); check on the phone frame in F2/F7 |
| sessionStorage blocked | the look jumps or the page throws | try/catch + an in-memory Map (§3.2) |
| A session stops half-way | the next session does not know where things stand | every phase ends building and green, writes its log row (§10), and lists the files it touched |
| Scope creep into the games | the shell work starts changing the games' rules or screens | §4.5 «what does not change»; scoring tests must stay green |

---

## 10. Log (one row per finished phase; the next session starts here)

| Phase | Date | State | Files touched | Notes for the next session |
|---|---|---|---|---|
| F0 | | open | | |
| F1 | | open | | |
| F2 | | open | | |
| F3 | | open | | |
| F4 | | open | | |
| F5 | | open | | |
| F6 | | open | | |
| F7 | | open | | |
| F8 | | open | | |

**To start a session:** «Read `c:/repos/relator/docs/ToDo/plano-abertura-jogos.md` and do the next open phase in §10.»
