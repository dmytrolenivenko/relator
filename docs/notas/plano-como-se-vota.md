# Plan: building Part 4 «Como se vota» (A of [`plano-primeira-vez.md`](plano-primeira-vez.md))

Status 11-11-2026: **built, uncommitted** (M0 to M7 of §5 done: `web/public/explicador/4-voto.html` + `4-voto.js`, shared art in `art.js`,
`sets.js` and `engine.js`, the index card, «de 4» on Parts 1 to 3, the docs). Phase 1 (the step) is committed (`5cac4e14`) and
`web/public/data/primeira-vez.json` is real. The story is the approved beat sheet below; the method was the `story-teller` skill (CREATE mode).

Checked with one frame per rest frame on phone and PC (all 14 steps), the ambient-life probe (every rest frame has two or more loops), a
direct jump to steps 9, 12 and 14 (`#N`, same picture as playing there), and the no-data ending. Open in the browser:
`http://localhost:4200/explicador/4-voto.html` (a new file in `web/public` needs `ng serve` restarted).

End block: «Achas que já sabes? Testa em 1 minuto.» with «Posso votar? →» (`/vota-tu?jogo=primeira`, B is in the working tree) and «Começar o percurso →».
Copy that said three stories now says four, one line each: `home-explainer.component.ts` («Ver as 4 histórias ›»), `vota-tu-funil.ts` (the door's primer) and
`vota-tu-hub.ts` (the hub primer). Those two vota-tu files carry the user's other uncommitted work: stage only those lines.

**Still open (not part of A):** the journey door's link to A («Primeira vez a votar? O que precisas saber →»), the proof card's one quiet line,
and `fluxos/vota-tu-percurso.html` with those two entry points. All three live in `vota-tu-funil.ts`.

---

## 1. The story (approved beat sheet, 14 steps)

Captions are our words and carry **no fact and no number**. Every fact is in the «fonte» chip, word for word, from the file.

| # | Phase (bg) | Caption | What the reader sees | Chip |
|---|---|---|---|---|
| 1 | 0 · Já estás inscrito (cream) | «Antes de votares, já estás na lista.» | The grey dot with a cake, its candles from `registo.idade`. A card with its face slides into a wooden cabinet by itself: the dot does nothing. | `registo` |
| 2 | | «No dia dos anos, o cartão fica completo.» | One more candle lights gold, the outline card fills, the dot hops. Small line: «Queres confirmar onde estás?» + a second chip. | `dezoito`, `verificar` |
| 3 | 1 · Leva um documento (sky) | «Leva um documento.» | The citizen card pops onto the table; the dot takes it. | `documentos` |
| 4 | | «Não tens o cartão? Há outros.» | Passport and driving licence pop beside it, one by one. | `documentos` |
| 5 | | «E se não tiveres nenhum?» | Two neighbour dots step up, a hand on the chest. The dot leaves with the card and walks right. | `semDocumento` |
| 6 | 2 · A escola abre (sage) | «A escola abre a porta de manhã.» | School front. The clock hand sweeps to `horario.abre`; the door leaves open; the dot hops in; the camera pushes into the door's light. | `horario` (first sentence) |
| 7 | | «Mostras o documento à mesa.» | Inside (`bld-polling`): a table of three members. The same card; one ticks the list. | |
| 8 | | «Votas e pões o boletim na urna.» | Booth, the folded ballot into the urn, the urn squashes. The camera pulls back out through the door. | |
| 9 | 3 · A fila ainda conta (sand) | «Ao fim do dia, ainda há fila.» | The hand sweeps on to `horario.fecha`; three voters wait outside. | `horario` (whole text) |
| 10 | | «Quem já está lá dentro, vota.» | The door shuts behind the last in the queue; the queue goes in. No late runner (the text does not say it). | |
| 11 | 4 · Não podes no domingo? (lilac) | «Se não puderes, votas antes.» | A two-week calendar: the request window lights (`pedidoDe`→`pedidoAte`), then the early-voting day (`dia`). | `antecipadoDatas` |
| 12 | | «E até noutra cidade.» | The ID card becomes a pin on the map; the dot arcs to another town and lands at a small early-voting table with an urn. | `antecipado` |
| 13 | closing board | «O teu dia de voto, do princípio ao fim.» | Road walked, five stops lit: Inscrito · Documento · Abre · Fecha · Antes. | |
| 14 | payoff | | The hero's ballot flies into an urn at the last stop, it squashes, a small burst, the board dips. Then the end block. | |

End block (HTML, like Part 3's): «Começar o percurso →» to `/vota-tu`. The «Testa em 1 minuto» link to B is added in B's commit.

---

## 2. What makes A hard, and the answer to each

| Risk | Answer |
|---|---|
| **Data before the timeline.** Every other part builds at load. | `loadFacts` + `DEFER_BOOT` (§3). The page builds only once the file is read. |
| **The clock must move to a number from the file.** `prop-clock` hands are fixed SMIL loops. | A shared, driven clock (`SETS.clock` over `prop-clock-face/-hour/-min`): its hands are rotated by a proxy `{ h }` that the timeline tweens (`fr(tl, CLK, {h: 6}, {h: abre})`) and a ticker writes. Hour hand `h·30°`, minute hand `(h % 1)·360°`. Scrub-safe, rewinds, and reusable by any part. |
| **Numbers in the art, none in the code.** | `facts.*.value` is read once into constants at build; a number that is missing stops the part to its no-data ending, never a default. |
| **An interior the camera enters.** | Part 3's Belém grammar: push into the lit door, cut under a screen-space `#p4flash`, pull back inside. A `fr()` for the camera after the cut (never set + `.to()`). |
| **A lot of new art.** | Recycle first; the rest goes into `art.js` / `sets.js` as general pieces (a data-driven clock, a document, a day row), drawn in the bible's language (fills, soft corners, two tones, no outlines, no text). Listed in §4. |
| **PC framing.** | Sets run past ±360 units; nothing parks or pops at the phone's edge; the end block sits in the left column. |
| **Scrub safety.** | Everything through `fr()` (fromTo, `immediateRender:false`); sets at ≥ .01; random draws seeded at build; ambient motion is SMIL only. |
| **No file / a fact missing.** | The no-data ending: one segment with the closing board, the end block with the official links, one grey line. |

---

## 3. Engine and shell

**Engine (done, uncommitted).**
- `loadFacts(url)` returns the parsed JSON or `null`.
- `boot()` is the old `DOMContentLoaded` body; it self-registers unless `window.DEFER_BOOT` is set before `engine.js` loads.
- `startSteps()` runs its first-frame code at once when the document is already loaded.

**Shell.** `web/public/explicador/4-voto.html`, copied from `3-lei.html` and cut down: no gates (no taps), `#p4flash`, `#p4board`,
the intro «Parte 4 de 4 · Como se vota?», the end block. `4-voto.js` order: `window.DEFER_BOOT = true` (inline in the html) → `loadFacts`
→ `setup` → build sets → build props → `seg()` per scene → `start()` → `boot()`.

**Facts into the chips.** `FACTS.<key> = [text, 'Comissão Nacional de Eleições · cne.pt/faq2/108/3 · Verificado a 11-11-2026']`, filled
from `facts.*.text`, the receipt's `fetchedAt` and the page address. The tip is plain text (no link inside it), so the address is shown,
not clickable.

---

## 4. World map and art

One continuous world, left to right in story order (floor line y 560, as the other parts):

| Region | World x | Used by | Set |
|---|---|---|---|
| Casa (the dot's hall) | 0–400 | steps 1–5 | wall, rail, floor, an arched window, the card cabinet (left), a table (right) |
| School front and street | 700–1100 | steps 6, 9–10 | a school façade with a clock over the door, calçada, Lisbon far (`SETS.far`), lamps (`SETS.lamp`), clouds, a bird |
| Polling room | 1800–2560 | steps 7–8 | `bld-polling` (existing) + a table of three members |
| Calendar wall and map | 3000–3400 · 3800+ | steps 11–12 | a paper wall with a two-week calendar; `map-pt` with two pins and an early-voting table |
| Closing board | stage units | 13–14 | `SETS.boardPaper`, the road, five stops, the hero, an urn |

Cameras, one per place, moving only between places, none closer than ~1.9. Between regions the camera travels over the world, except
the door push (a cut hidden by the flash).

**Rule (11-11-2026): recycle first; what is new goes into the shared libraries, named for what it is, so another part or game can use it.**
Nothing is `p4-*` unless it is only ever this part's own scenery.

*Reused as they are:* `bld-polling` (the room), `prop-urn`, `prop-booth`, `prop-ballot-fold`, `prop-table-small`, `char-cit` and its poses
(`-cheer`, `-fold`, `-drop`, `-think`), `char-voter-a/b/c(-hold)`, `char-p` (the table's members), `prop-window`, `prop-paper`, `prop-flag-pt`,
`prop-tree`, `prop-cloud*`, `map-pt`, `icon-pt`, `SETS.far`, `SETS.lamp`, `SETS.calcada`, `SETS.arches`, `SETS.placeName`,
`SETS.boardPaper`, `SETS.pool`, Part 1's walk / hop / land / pop helpers (copied into the part until they move to the engine, see below).

*New, in `art.js` (documented in `ART.sym` and the bible §3/§5):*
- `prop-clock-face` + `prop-clock-hour` + `prop-clock-min` (separate symbols, hands pivot at the centre): the existing `prop-clock` has
  fixed SMIL hands; this one is driven by a number, so it can show any time in any part.
- `prop-card-id` (a citizen card, no text), `prop-card-passport`, `prop-card-licence`: three document props, same size language.
- `prop-card-file` (one register card, outline and full as two states of a fill) and `prop-cabinet` (the wooden card file).
- `prop-cake` (a cake; candles are drawn by a helper, so the count is a number) and `prop-pin` (a map pin).
- `bld-school` (a school front with a clock spot over the door and the two door leaves `bld-school-door-l/r`, like São Bento's).
- `prop-table-polling` (a polling table with a front edge; the members stand behind it as `char-p`).
- `char-cit-vouch` and `char-voter-a/b/c-vouch`: a hand on the chest ("sob compromisso de honra"). One more entry in `HP`, same box as every other pose.

*New, in `sets.js`:* `SETS.clock(parent, o)` (face + two hands driven by a proxy), `SETS.dayRow(parent, o)` (a row of day squares with
named ranges lit: usable for any calendar), `SETS.home(o)` (the dot's hall: wall, rail, floor, window), `SETS.schoolStreet(o)`
(street, calçada and lamps around `bld-school`, built from `far`, `lamp` and `calcada`).

*Moves to the engine (done):* `fr`, `A`, `pop`, `land`, `hop`, `walk`, `person` exist in Parts 1 and 3 as private copies. They are now in
`engine.js` as one namespace, `MOTION` (a top-level `const pop` would clash with those parts' own). Part 4 reads `MOTION`; Parts 1 and 3
keep their copies and are not touched in this work, so they can move to `MOTION` later with no behaviour change.

Ambient life (SMIL): the clock's second hand, the window's cloud and birds, a lamp's glow, the façade's flag, blinks and breaths. No
dust, no parallax, no floor light patches.

---

## 5. Build order (each one can be opened in the browser)

| M | What | You can see |
|---|---|---|
| 0 | Shell + `loadFacts` + fallback ending. Part registered at `/explicador/4-voto.html`. | The intro, then the grey no-data ending when the file is blocked |
| 1 | Sets: casa, school and street, polling room, calendar wall and map | Each region in turn, camera only |
| 2 | Props and the clock | The clock moving to 8 and 19 from the file |
| 3 | Steps 1 to 5 (casa) | `#1`…`#5` |
| 4 | Steps 6 to 10 (school, door push, interior, queue) | `#6`…`#10` |
| 5 | Steps 11 to 12 (calendar, map) | `#11`, `#12` |
| 6 | Steps 13 to 14 (board, payoff) and the end block | `#13`, `#14` |
| 7 | Index card, «Parte N de 4» on Parts 1 to 3, docs, one frame per rest frame on phone and PC | The sheet |

After each milestone I stop with a one-line report and the step numbers to look at. **No long QA passes**: you test in your own browser
(`http://localhost:4200/explicador/4-voto.html`; a new file in `web/public` needs `ng serve` restarted). I take one frame per rest frame
(`shoot.mjs … stops`, one contact sheet) to catch misplaced art, and fix what I find before reporting.

---

## 6. Checks before it is called done

- Every rest frame is a finished picture with its caption up; the same step reached forward, backward and by a jump looks the same.
- The clock reads the file: change `abre` in a copy of the file and the hand stops there.
- File blocked → the no-data ending, no number anywhere.
- Phone 390×760 and PC 1440×900: nothing cut, nothing popping at the phone's edge, the end block in the left column.
- `git diff` of Parts 1 to 3 shows only the «de 4» intro text and nothing in their timelines.
- Docs in the same work (`plano-primeira-vez.md` §7): `design-explicador.md`, `funcionalidades.md`, `design.md`, `arquitetura.md`,
  `fluxos/vota-tu-percurso.html`, `tools/README.md`, `fontes.md` if a source line changes.

## 7. Out of scope here

- B «Posso votar?» and the door / hub / proof-card links (phase 2, with the file edits it already needs in `vota-tu-funil.ts`).
- Adding the four parts to `tools/sitemap.mjs`.
- Any new fact, number or caption that is not in the file.
