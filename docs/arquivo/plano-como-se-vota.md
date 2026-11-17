# Plan: building Part 4 «Como se vota» (A of [`plano-primeira-vez.md`](plano-primeira-vez.md))

Status 11-11-2026 (evening): **rewritten to 25 steps, uncommitted**; first version was **built, uncommitted** (M0 to M7 of §5 done: `web/public/explicador/4-voto.html` + `4-voto.js`, shared art in `art.js`,
`sets.js` and `engine.js`, the index card, «de 4» on Parts 1 to 3, the docs). Phase 1 (the step) is committed (`5cac4e14`) and
`web/public/data/primeira-vez.json` is real. The story is the approved beat sheet below; the method was the `story-teller` skill (CREATE mode).

Checked with one frame per rest frame on phone and PC (first version, 14 steps), the ambient-life probe (every rest frame has two or more loops), a
direct jump to steps 9, 12 and 14 (`#N`, same picture as playing there), and the no-data ending. Open in the browser:
`http://localhost:4200/explicador/4-voto.html` (a new file in `web/public` needs `ng serve` restarted).

End block: «Achas que já sabes? Testa em 1 minuto.» with «Posso votar? →» (`/vota-tu?jogo=primeira`, B is in the working tree) and «Começar o percurso →».
Copy that said three stories now says four, one line each: `home-explainer.component.ts` («Ver as 4 histórias ›»), `vota-tu-funil.ts` (the door's primer) and
`vota-tu-hub.ts` (the hub primer). Those two vota-tu files carry the user's other uncommitted work: stage only those lines.

**Still open (not part of A):** the journey door's link to A («Primeira vez a votar? O que precisas saber →»), the proof card's one quiet line,
and `fluxos/vota-tu-percurso.html` with those two entry points. All three live in `vota-tu-funil.ts`.

---

## 1. The story (rewritten 11-11-2026 after Mika's first read: 33 steps, plain words)

The first version (14 steps) was read by the user as confusing: captions were riddles (a cake, «a escola abre a porta») and steps were missing (where to vote, the ballot, the booth, the cross).
Rule now: **each caption explains, in short plain Portuguese (B1, «tu»); no fact is typed into it that the file does not give** — hours, the age, the request days
and the early-voting day are written into captions *from the file* (`R.abre`, `R.fecha`, `R.maior`, `R.pedidoDe/Ate`, `R.dia`); every rule is in the «fonte» chip, which now opens with the official question.
Four facts were added to the step (`local`, `assinalar`, `enganar`, `segredo`). One name for the place: «assembleia de voto»; «mesa» is the table inside it.

| # | Phase | Caption (our words) | Picture | Chip |
|---|---|---|---|---|
| 1 | Estás na lista | Para votar, o teu nome tem de estar na lista dos eleitores. (recenseamento) | dot, card file, a card appears beside it | |
| 2 | | Se és cidadão português, ficas na lista sem fazer nada. | the card goes into the file by itself | registo |
| 3 | | Ainda não tens [18] anos? A inscrição fica à espera. | cake, candles from the file; outline card | dezoito |
| 4 | | No dia em que fazes [18] anos, a inscrição fica completa. Já podes votar. | candle lights, card fills | dezoito |
| 5 | Onde votas | Cada pessoa vota num sítio certo: a tua assembleia de voto. Podes ver qual é na internet ou por SMS. | thought bubble: school + pin | verificar, local |
| 6 | Leva um documento | Leva um documento com a tua fotografia. | the ID card | documentos |
| 7 | | Não tens o cartão de cidadão? Serve outro documento com fotografia. | passport, licence | documentos |
| 8 | | Sem nenhum documento? Dois outros eleitores podem dizer à mesa quem tu és. | two neighbours, hand on chest | semDocumento |
| 9 | Vais votar | No dia da eleição, vais à tua assembleia de voto. | through the door to the school; the pin lands on it | |
| 10 | | De manhã, a porta abre às [8]h. | clock to the opening hour, door opens | horarioAbre |
| 11 | | Lá dentro, na mesa, mostras o documento. | the table of three | |
| 12 | | Procuram o teu nome na lista. Estás lá? Então podes votar. | nod, tick | |
| 13 | | Recebes o boletim de voto: o papel onde votas. | the ballot flies to the dot's hand | |
| 14 | | Vais à cabine. Lá dentro votas sozinho: ninguém vê. | into the booth | segredo |
| 15 | | Marca uma só cruz no quadrado da tua escolha. Enganaste-te? Pede outro boletim à mesa. | big ballot, pencil draws the cross | assinalar, enganar |
| 16 | | Dobras o boletim, para ninguém ver a tua escolha. | the folded ballot, big | |
| 17 | | Pões o boletim na urna. Já votaste! | drop, squash, cheer | |
| 18 | Chega a tempo | Ao fim do dia, a votação fecha às [19]h. Chega a tempo! | clock to closing, queue forms | horario |
| 19 | | Quem já está na fila quando fecha, ainda vota. Depois, a porta fecha. | queue goes in, door shuts | |
| 20 | Não podes ir? | Não vais poder ir no dia da eleição? Podes votar mais cedo. | calendar, election day marked | |
| 21 | | Primeiro, pedes para votar mais cedo: pela internet ou por carta, entre [14] e [10] dias antes da eleição. | request days light | antecipadoDatas |
| 22 | | Depois, votas [7] dias antes da eleição, numa mesa à tua escolha. | vote day lights | |
| 23 | | A mesa pode ser em qualquer cidade, mesmo longe de casa. | map, pin, early table | antecipado |
| 24 | closing board | O teu dia de voto, do princípio ao fim. | six stops walked | |
| 25 | payoff | | ballot into the last urn, burst, end block («Fazer o teste →», «Começar o percurso →») | |

Second round (Jimmy, Jessica, 11-11): the lookup (site and SMS number) and the request addressee are in the captions, read from the file; one word each («mesa» = the officials, «local de voto» = the early place); «em segredo» instead of «sozinho»; the queue is now two steps (19a it steps up to the door, with the priority line and its chip, 19b they go in and the door shuts), so the table above shifts by one after step 19 (early voting = 21–24, board 25, payoff 26). Fact `prioridade` added.

Third round (11-11): two facts from the CNE «Esclarecimentos» PDF (see docs/fontes.md): step 12b «E se o teu nome não estiver lá? Em regra, não votas. Por isso, confirma antes.» (the tick turns into a red cross; chip `omissao`) and step 14b «Não consegues votar sozinho, por doença ou deficiência? Podes ir com outro eleitor à tua escolha.» (a second dot comes to the booth and steps back out; chip `acompanhado`). Step 13 now starts «Está tudo certo? Recebes…». Early voting names the Portal do Eleitor and the Ministry. The part is 28 steps; the numbering above shifts by one after step 12 and by one after step 14.

Fourth round (11-11): 31 steps. Step 5 is two screens (the place; then recenseamento.pt / SMS 3838 with the SMS text), «not on the list» has both cases (not inscribed → no; inscribed but missing from the table's copy → the table checks the register and lets you vote), early voting is portal then letter, any elector may, priority people are named in words, and step 2 says to update the address on the cartão de cidadão (fact `mudeiMorada`).

Fifth round (11-11): the gov.pt guide (docs/fontes.md) adds: the digital document on the gov.pt app (step 7, small line), the blank and the null vote (a beat after the cross: a second red cross, «mais de uma cruz, rasuras ou escritos tornam o voto nulo; sem cruz nenhuma, é voto em branco»; the example is put away before the fold), the early request at `votoantecipado.pt` (read from the page), the letter's address and contents, and what you bring on the early-vote day (document and your parish). 32 steps.

Sixth/seventh round (11-11): the letter is two screens (recipient and address, «Manda com folga»; then what it must contain). 33 steps. Final reads: Mika and Jessica FLAWLESS, Jimmy asked for the letter deadline and channel, which no official text gives.

Not in the part because the file does not say it (add a source first): who else, besides Portuguese citizens, may vote; what happens if your name is not on the list; what a spoiled or double cross does.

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
