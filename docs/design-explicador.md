# Parlamento: the Pontos bible

One visual language for the four parts: **Pontos**. Every person is a dot with a face, and a dot is a seat, so your vote, the deputy and the majority are the same object from the first frame to the last. There is almost nothing to draw, which is the point: nothing can drift.

The art lives in `art.js`, the places in `sets.js` (§9), both in `web/public/explicador/` (the only copy; this folder keeps the docs). The old `art-preview.html` and `style-options.html` (approved reference: tab A) were removed on 2026-11-09; see git history.

## 1. Palette

**Relator tokens:** ink `#1C2621` · muted `#56625B` · line `#DDE2DE` · green `#046A38` · red `#DA291C` · yellow `#FFD500`.

**Vote colours.** Only for votes: yes `#4E783D`, no `#C0392B`, abstain `#C2C8C4`.

**Party colours** (fictional; they reach the art through `currentColor`): Oliveira `#9AA06F` · Ponte `#D9B23A` · Moinho `#9A78B8` · Farol `#4C7DAE` · Sobreiro `#B0765A`. Party-coloured text needs 3:1: weight 800, ≥ 11.5 units, or the colour darkened 25%.

**Fixed people** (never a party colour):

| who | dot |
|---|---|
| President of the Republic | warm graphite `#46423E` (was navy: too close to Farol) |
| President of the Assembleia | warm stone grey `#857B72` (was plum: too close to Moinho) |
| citizen ("you") | warm grey `#C3BAA8` |
| voters a / b / c | `#CDBBA3` / `#B5ADA5` / `#D2B2A4` |

Citizens and voters take a CSS variable, not `color`: `style="--dot:#…"` on the `<use>` recolours them. Everyone else uses `currentColor`, which falls back to ink if no colour is set, so **always set `style="color:…"` on the PM, ministers and leaders.**

**Art neutrals.** São Bento stone `#F3ECDF` / `#E4D9C6` · Belém stone `#EED3C9` / `#E5BEB2` · wood `#D4A16E` / `#B98553` · dot windows `#C3CFD7` · Belém door `#7D9C8B` · greenery `#86B592` / `#6E9E7A` · trunk `#A9825F` · press `#6F8792` / `#4F6570` · glass `#D3E2EE`. **Flags are always `#046A38` / `#DA291C`**, never a pastel version.

**Phase backgrounds** (all at the same lightness; each has a floor tone):

| name | bg | floor | phases |
|---|---|---|---|
| cream | `#FFF7DD` | `#F1E6C8` | O teu voto, A ideia, Já estás inscrito |
| sky | `#EAF2FB` | `#D9E6F3` | Os círculos, Ninguém tem 116, Leva um documento |
| sage | `#EDF5EE` | `#DCE8DF` | Os lugares, votações, O Governo, Como se vota, A escola abre |
| sand | `#F6F0E4` | `#EADFCB` | A sala, Comissão, A fila ainda conta |
| lilac | `#F1ECF8` | `#E2D9EE` | No boletim, O programa, Não podes no domingo? |
| blush | `#FBEDEB` | `#F2D9D4` | Belém, E se cair? |
| paper | `#F2F2EC` | `#E4E2D8` | Diário da República |

## 2. Form

- **No outlines.** Shapes are fills. The only strokes are marks drawn *on* something: mouths, glasses, printed crosses, flag poles, rays, the press wheel's rim and spokes. A same-colour round-join stroke is allowed to round a corner (pediment, flag cloth, plane wings): it reads as a soft edge, not a line.
- **Soft rounded blocks.** Corner radius 2–4 on paper, 5–9 on props, 12–22 on buildings and machines; fully round on people, trees and windows. Never a sharp rectangle.
- **Two tones per object**, plus ink at 10–16% if a shade is really needed. No gradients.
- **Light from the top left.** The only highlight is a small white disc at 25% on the top left of round things (people, trees, the globe, the bulb).
- **Ground shadow.** An ink ellipse at 8–13% under anything that stands. It is the only depth cue.
- **Windows are dots.** Buildings get round windows in `#C3CFD7`, one door, and a flag.
- **No text in the art.** Labels are engine `<text>`.

## 3. The person

Every character is built by one function (`person()` in `art.js`), so they cannot drift.

**Construction** (viewBox `0 0 64 112`, drawn 40×70 world units, k = .625):

| part | geometry (r = 26) | colour |
|---|---|---|
| dot | centre (32, 81), r 26 → **top of head y 55**, feet y 107 | `currentColor` or fixed |
| highlight | (22.1, 69.6) r 5.2 | white 25% |
| eyes | (24.2, 78.4) and (39.8, 78.4), ellipse 2.9 × 3.8, white catch-light r 1.05 | ink |
| cheeks | (17.4, 85.7) and (46.6, 85.7), r 3.9 | coral `#F08F7F` 40% |
| mouth | centred (32, 87.8), stroke 2.1 | ink |
| hands | r 6 at rest: (5.5, 90.9) and (58.5, 90.9), behind the dot | dot colour + ink 18% |
| ground shadow | (32, 107) 22 × 3.7 | ink 12% |

No hair, no clothes, no legs. The two referees are **neutral greys**, never near a party or vote colour, so neither reads as a side. On the dark dot (the PR) the eyes get a soft cream rim (or cream glasses) and the mouth a cream halo, so the face reads at 390 px.

**Where to put badges and bubbles:** above y 55 in the character box, which is **32.5 world units above the feet** at the normal 70-unit height (it used to be about 60). `ART.pontos` and `ART.sym[id].head` carry these anchors.

**Identity comes from props only:**

- **President of the Republic:** graphite dot, white hair arc, and the sash: one broad ribbon over the shoulder to the hip on the left side, steep (58°) so it never reads as a mouth, in three stripes (green, a yellow pinstripe, red) with a gold medal at the hip. The left cheek sits under it.
- **PM:** the party's dot. The engine adds the yellow "PM" pill.
- **President of the Assembleia:** stone-grey dot with glasses, behind the Mesa desk with the bell (`char-par`, `char-par-bell`). Standing (`char-par-head`), the bell is in the hand.
- **Ministers:** the party's dot; `char-min` carries a brown portfolio.
- **Leaders:** the party's dot; `-b` variants have a wider smile.
- **Citizens and voters:** warm neutrals; voter a wears glasses.

**Variants are hands, eyes and mouth only:**

| variant | hands | eyes | mouth | ids |
|---|---|---|---|---|
| idle | rest | ahead | smile / wide | `char-pr`, `-pm`, `-cit`, `-min-b`, `-leader(-b)`, `-voter-*` |
| wave | right hand up beside the head, swinging on a 1.2 s arc | ahead | grin | `char-pr-wave`, `char-pm-wave` |
| cheer | both hands up, bouncing out of phase | ahead | grin | `char-cit-cheer` |
| point | right hand out at eye height (67, 76.6) | look right | open | `char-pm-point`, `char-leader-point` |
| talk | right hand gesturing (60.2, 74) | ahead | "o", animated | `char-leader-b-talk` |
| think | right hand at the chin (44.6, 96.4) | up and left | "hmm" | `char-cit-think` |
| vote | both hands in front (18.6 / 45.4, 99) holding the marked ballot | down | "hmm" | `char-cit-vote` |
| hold / fold | both hands in front (23.6 / 40.4, 99.4) holding a folded ballot | ahead | smile | `char-cit-fold`, `char-voter-*-hold` |
| drop | right hand up and forward (61.4, 66.6) | up and right | open | `char-cit-drop` |
| vouch | right hand on the chest (39, 98), in front: «sob compromisso de honra» | ahead | smile | `char-cit-vouch`, `char-voter-a/b/c-vouch` |
| portfolio | left hand on the case (7.4, 91.6) | ahead | smile | `char-min` |
| sit | the dot settles 10 lower onto the seat line y 97, squashed to 93% (top of head y 48.6), no ground shadow | ahead | as idle | `char-*-sit` |
| desk | dot centre (50, 42) behind the desk top (y 60), hands on the desk | — | — | `char-par`, `char-par-bell`, `char-pr-desk` |

**Reactions** (round 3). `char-p` is the plain party person (`style="color:…"`), `char-cit` the citizen (`--dot`). Each reaction is the same box, dot and feet as its base, so a part can swap the `href` mid-scene with no jump. Emotion is eyes, brows, mouth and hand dots only; the blink stays in `g.look`.

| reaction | hands | eyes | brows | mouth | ids | use it when |
|---|---|---|---|---|---|---|
| sad | hang low and in, behind (10.4 / 53.6, 101) | down | inner ends up | frown | `char-p-sad`, `char-cit-sad` | a party gets 0 seats, the Government falls |
| wow | at the cheeks, in front (9.6 / 54.4, 80.6) | big (×1.28), a little up | raised arcs | "o" | `char-p-wow`, `char-cit-wow` | a surprise: "com mais um lugar já entrava" |
| clap | together below the mouth (26.8 / 37.2, 101.4), clapping on a .46 s loop | ahead | small high arcs | grin | `char-p-clap`, `char-cit-clap` | applause, a result they like |
| look | rest | hard right, a little up | small high arcs | smile | `char-p-look` | everyone turns to someone; mirror the `<use>` (scale(-1 1) about its centre) to look left |

Hold a reaction at least 1.2 units of scroll, and swap back to the base before the next caption. A reaction is a beat, not a state: the room should not sit sad through a whole caption.

**Ambient life (SMIL only, never in sync):** every face blinks (eye `ry` collapses for 3.5% of its period, 3.7–5.4 s, each character on its own period and phase). Every body breathes: a 1.4% squash about the feet. Wave, cheer, talk, the bell and the signing pen loop with spline timing `.45 0 .55 1`. Eyes live in `<g class="look">`, so the engine's glance moves everyone.

**Heads** (`head-*`, viewBox `15 9 34 34`): the character's dot at 60%, clipped to a circle r 16.8, for chips and phase cards. They look best on a 25% tint of the party colour.

## 4. Seat faces (`${mood}${blink}${acc}`, viewBox `-8 -8 16 16`, drawn at 12.6)

The same dot at r 7.4 in `currentColor`, with hand dots, the highlight and a face. Moods: `f` smile + cheeks, `s` frown, `n` flat. Blink `a` 4.1 s, `b` 5.3 s. Accessory `1` adds tiny glasses; `0/2/3/4` differ only in eye spacing and blink phase. The hemicycle itself stays plain dots (`dot-f/s/n`).

## 5. Buildings and props

- **São Bento** (`bld-ar`): wings with dot windows, a columned portico, a soft pediment with an oculus, four steps, the flag. Door opening x 148–172, y 160–192; wooden leaves `bld-ar-door-l/r` hinge on their outer edges.
- **Belém** (`bld-belem`): two pink blocks, a rounded tower with a big round window, a green arched door, two bushes, the flag.
- **Conselho de Ministros** (`bld-conselho`, viewBox `0 0 400 300`, drawn 1:1): one shared room for Parts 2 and 3. A rounded cut-away box: back wall with a dado band, a plaque for the engine label, a clock (left), the flag on a stand, a window (right), five high-backed green chairs (the middle one, the PM's, taller), and a long wooden table in front on a green rug. Sandwich: `bld-conselho-back` → seated people → `bld-conselho-front` (the table). Seats at x 96, 148, 200, 252, 304; put a `char-*-sit` at `ART.attrs(id, x, 209.4, 70)` (seat line y 200, just behind the table top at y 196; mouth ≈ 188.8, head top ≈ 169.8). Icons or badges go above y 160. Label text "CONSELHO DE MINISTROS" at (200, 34.6), font 11, weight 800, tracking 1. All anchors are in `ART.sym["bld-conselho"]`.
- **Polling station** (`bld-polling`, viewBox `0 0 760 360`, drawn 1:1, floor line = bottom): a school room's back wall for Part 1, scaled to the 32.5-unit dot. Cream wall (runs up to y −300, so a tall phone never sees its top), sage dado (rail top y 294), a door on the left for the queue, a cork notice board with the voters' lists, a green banner (engine text "ASSEMBLEIA DE VOTO" at (380, 190.5), font 12, white), a window with a radiator, and two pendant lamps that sway slowly. Booth and urn stand anywhere on y 360 between x 260 and 520. Place it with `ART.attrs("bld-polling", cx, floorY, 360)`.
- **Greenery:** `prop-shrub` (`0 0 40 32`, ground y 31) and `prop-hedge` (`0 0 120 36`, five puffs, ground y 33) are round, two greens (`#86B592` over `#6E9E7A`), a highlight per puff, one ground shadow. Never a box hedge or a slab. The shrub sways a little; Belém uses it either side of the door.
- **Imprensa Nacional** (`bld-press`): a rounded steel machine with a chimney (steam puffs), a paper stack, a window with the paper running through it; the flywheel (centre 34,100) and rollers (80,96 and 106,96) are separate symbols so the scene can spin them.
- **School front** (`bld-school`, viewBox `0 0 320 200`, drawn 400 × 250 so the door fits a 70-tall dot): an ochre block, a taller entrance with a soft gable, dot windows, a flag, two shrubs. Clock recess centre (160, 76) r 22 (`SETS.clock` goes there). Door opening x 132–188, y 122–192, with its leaves `bld-school-door-l/r` (each 28 × 70, hinged on their outer edges at (132, 122) and (160, 122); they swing by `scaleX` → .14 about the hinge, and the light behind them is the part's). Floor line = the symbol's bottom.
- **Documents** (no text, a photo dot and bars): `prop-card-id` and `prop-card-licence` (0 0 40 28), `prop-card-passport` (0 0 26 34).
- **The register:** `prop-cabinet` (0 0 70 84, three drawers, a slot in its top at x 14–56, y 5–9) and `prop-card-file` (0 0 30 38, a person's card with a face dot) with `prop-card-file-ghost` (the same card not yet complete; fade one over the other).
- **A cake:** `prop-cake` (0 0 64 44, candle ring centre (32, 15), rx 21, ry 3.6) and `prop-candle` / `prop-candle-off` (0 0 6 16; the stick takes `style="--c:#…"`; swap the href to light one). `SETS.candles` puts n of them round the ring.
- **A driven clock:** `prop-clock-face`, `prop-clock-hour`, `prop-clock-min` (the same box as `prop-clock`, centre at the origin; `SETS.clock` stacks and turns them from a number of hours). `prop-clock` keeps its fixed hands for a clock that only has to be there.
- **A map pin** `prop-pin` (0 0 24 34, tip at (12, 33)) and **a polling table** `prop-table-polling` (0 0 200 60, top y 0–12, a green cloth; members stand behind it, feet on y 12).
- **Props** follow the same rule: urn (glass on a slate lid, slot x 34–66), booth (sage screen with a green header, side wings and a writing ledge on the right, sized for a dot), jar, calendar, desk, table, chair, clock, window, plant, trees, flag, ballot, paper, banner, bulb, cloud, plane, pencil, roll. Exact anchors are in `ART.sym[id].note`.

## 6. Type inside the SVG

Rendered px = font-size × 0.975 × cam.s. The minimum is 9 px, so **font-size ≥ 9.3 / cam.s**.

| use | size | weight |
|---|---|---|
| object labels (PALÁCIO DE BELÉM) | 11–12, tracking 1.2 | 800 |
| party labels | 11.5 | 800 |
| numbers that matter (48, 116) | 14–30 | 800 |

Labels inside a zoomed group must counter-scale or fade.

## 7. Motion vocabulary

Every part uses these and nothing else:

| intent | how |
|---|---|
| **pop** (anything appearing) | `back.out(2.4)` for tokens and dots, `back.out(1.8)` for a single large object, 0.45–0.6 |
| **move** (camera, people, carried objects) | `power2.inOut`, 1.6–2.4 for the camera |
| **land** | a small squash: scaleY .9 → 1 about the feet, 0.15 in, `back.out(2)` out |
| **hop** (people) | anticipation scaleY .9 (`power2.in`, .15), up on `power1.out`, down on `power2.in`, then land |
| **exit** | `power2.in`, 0.3–0.4 |
| **celebration only** | `elastic.out(1,.4)` |
| **counters, draw-ons** | `none` |
| **ambient** | SMIL in the art (blink, breath, flag, steam, bell): never in the timeline |

- **Shared helpers:** `MOTION` in `engine.js` (`fr`, `A`, `pop`, `land`, `hop`, `walk`, `person`) holds this vocabulary for a part with no private copy (Part 4). Parts 1 and 3 keep theirs; a top-level `const pop` in the engine would clash with them.
- **The carried object is the transition.** The ballot becomes a seat dot; the PM walks from the hemicycle to Belém; the bill walks between every scene in part 3.
- **Crowds** always stagger (`stagger: { amount: 1.2–2.2, from: 'center' | 'end' | 'edges' }`). 230 seats never pop at once.
- **Arcs.** Anything that flies goes up and out on `power1.out`, then down and in on `power2.in`.
- **No dead frames.** Each caption is held at least 2.4 units, with at most 0.8 between beats; the blinking, breathing and the flag carry the waits.
- **Staging.** One focal point at a time, in the art safe zone (`y` 190–700 px on a 760 px screen), never under a caption, gate or phase card.
- **Scrub safety.** `fromTo` with `immediateRender:false` for anything a later segment touches; no random values at play time; no `onComplete` side effects; no CSS transitions on timeline-driven elements.
- **Reduced motion.** End states must be complete compositions on their own.

## 8. Placement notes

- `ART.attrs(id, cx, bottom, h)` returns `{href, x, y, width, height}` for a `<use>` centred on `cx` with its bottom on `bottom`.
- **Sandwiches.** booth back → person → booth front · urn back → ballots → urn front · jar back → liquid → jar front.
- **Seated characters.** Behind `prop-table`, put their feet on the table's y 40 line; on `prop-chair-gov`, align the `-sit` bottom with the chair's bottom (the chair back sits low enough to hide behind the dot).
- **Head-relative things** (badges, bubbles, glasses or hair overlays drawn by a part): the head is now the dot. Use `ART.pontos.headTop` (y 55) and `ART.pontos.centre` (32, 81), never the old head at (32, 28).
- **Moving parts.** São Bento door leaves at (148,160) / (160,160) in `bld-ar` units; press wheel centre (34,100); rollers (80,96) and (106,96). Rotate with `svgOrigin` / `transformOrigin: '50% 50%'` on the `<use>`.

## 9. Sets (`sets.js`)

`art.js` draws the **things** (people, buildings, props). `sets.js` draws the **places** they stand in, so every part stands in the same ones. A part keeps the *placing*: which set, where, and when it shows or fades. The set keeps the *drawing*. Change a set once and all three parts follow. Never paste set markup into a part.

**Load order:** gsap → `<svg id="svg">` with `<defs id="defs">` and `<g id="world">` → `art.js` → `sets.js` → `engine.js` → the part. `sets.js` is self-contained and needs only the DOM.

**Rules.**
- Sets are ink and white at low opacity over the phase colour, so a set takes its phase's tint.
- Only the Conselho's room is opaque, because it is inside a building.
- Ambient life is SMIL, and the engine pauses it while the page moves: birds, clouds, a lamp's glow breathing.
- **Never dust, never parallax, never a light patch on the floor.**

**Tokens** (`SETS.C`):

| name | colour |
|---|---|
| ink | `#1C2621` |
| lamp | `#FFE7A0` |
| metal | `#4F5B57` |
| roof | `#B7745F` |
| bridge | `#C0675A` |
| wall | São Bento stone `#F3ECDF` |
| dado | `#E7DCC8` |
| rail | `#FBF7EF` |
| floor | `#E6D6BC` |
| floorLine | `#D3C5AD` |
| paper | `#F2F2EC` |
| booth | `#DDE5E0` |
| curtain | `#C2CFC7` |
| post | `#C6D3CB` |
| wood | `#D4A16E` / `#B98553` |

**Shared gradients** are defined once by `SETS.defs()`: `set-pool`, `set-haze`, `set-floor` (bbox), `set-lamp`, `set-grid`. There are no per-part copies.

**The arched window** is the only window. `arch` / `arches(parent, xs, r, top, bot)` draw:
- a reveal, bright glass, a mullion, two transoms at 114/262 and 194/262 of the height, a catch-light and a sill;
- the outside through the glass (`outside()`: sky, clouds, a passing flock).

The proportions are the hall's (r 28, top 186, bot 448), scaled by `r`. The glass apex sits at `top + 2`.

**Seeded random.** A set that scatters things (`far`'s roofs) takes the part's own `SETS.rng(seed)` (Part 1: 11, Part 2: 7, Part 3: 13). The part's other random draws then keep their places.

| set | draws | key options | used in |
|---|---|---|---|
| `pool()` | the screen-space light pool behind the world | | 1, 2, 3 |
| `hall(world, before, o)` | the chamber's hall, x −900…1300: cornice, windows every 140 with pilasters, panelled dado, skirting, floor, rug under the Mesa | `id`, `floorH`, `floorTo` (the floor's fade end), `rugs` | 1, 2, 3 (Part 3: floor to 1300, a second rug under the proposers) |
| `arches(parent, xs, r, top, bot, o)` | a row of the window, with the outside | `o.pause` (the flock's rest) | 1 (counting house, r 30), 3 (gallery r 24, committee room r 23); the hall uses it too |
| `far(o)` | Lisbon on the horizon: haze, far hill with roofs, the 25 de Abril bridge, near hill, birds | `x0`, `x1`, `ground`, `bottom`, `hills`, `rnd`, `inset`, `bridge {x, deck, s}`, `birds` | 1 (behind São Bento), 2 (behind Belém), 3 (behind Belém and the press) |
| `lamp(x, y, b)` | a street lamp, its glow breathing (`b`: loop offset) | | 1, 2, 3 |
| `conselhoInside(o)` | the Conselho's room around `bld-conselho`: wall, rail, dado, floor, `prop-window`s either side | `cx`, `cy`, `x0`, `x1`, `top`, `band`, `cornice`, `windows` | 2, 3 |
| `calcada(x0, x1, y0, y1)` | the calçada portuguesa's waves | | 3, 4 |
| `home(parent, o)` | a hall at home: a faint wall, a dado and rail, skirting, floor, arched windows, rugs, and an optional lit doorway | `x0`, `x1`, `floor`, `windows` [x…], `rugs`, `door` (x) | 4 (the dot's hall; the calendar wall) |
| `street(parent, o)` | any exterior: Lisbon behind (`far`), drifting clouds, the pavement with its calçada and kerb, lamps | `x0`, `x1`, `ground`, `seed`, `lamps` [x…], `clouds`, `birds`, `bridge` | 4 |
| `clock(parent, o)` | a clock that shows a number: `{ g, set(h) }`; the hour hand turns h·30°, the minute hand (h mod 1)·360° | `cx`, `cy`, `r` | 4 (and the closing board) |
| `candles(parent, n, o)` | n candles round an ellipse, back ones first; returns the `<use>`s | `cx`, `cy`, `rx`, `ry`, `w`, `h`, `colors` | 4 |
| `days(parent, o)` | a calendar sheet: the days from `from` counting down to 0, `cols` to a row, each a square with its number (0 carries a ballot); returns `{ nodes: { n: { g, bg, label } } }` so the part lights a range | `x`, `y`, `from`, `cols`, `size`, `gap` | 4 |
| `boardPaper(g, d, o)` | the closing board's paper: dot grid drifting, light breathing, the road as a white lane with a dashed centre line | `cy`, `classic` | 1, 2, 3, 4 |
| `outside`, `bird`, `rug`, `loop`, `drift`, `N`, `rng` | the helpers the sets are made of | | |

**Not merged yet: the booth.** Parts 1 and 2 draw different booths:
- Part 1: one curtain on the left, a full-width ledge, a lamp at y −60.
- Part 2: two curtains, a short ledge, posts at ±186.

Which design is the booth is a design decision. Once it is made, it goes into `sets.js` like the rest.

## 10. Hand-over to the journey (Nov 2026)

The HTML end block under Part 3's closing board hands over to the Vota tu journey: «Agora uma lei a sério: responde a leis reais e sai com a tua prova.» and the green button «Começar o percurso →» to `/vota-tu` (first in the row; «Ver a Parte 1» second). Text only: no art, no set, no URL parameter. The journey's door reads `document.referrer` and, when the visitor comes from `/explicador/`, says «Já viste como funciona. Agora decide.» and drops the primer link.

Part 4 (`4-voto.html`) ends with its own block: «Achas que já sabes? **Testa em 1 minuto.**» with «Posso votar? →» to `/vota-tu?jogo=primeira` (the swipe round; hidden when the data file cannot be read, since the game reads the same file) and «Começar o percurso →» to `/vota-tu`, then a text link «Ver outra vez». No two-line button: the short one keeps its width, the long one gets the rest.

## 11. Part 4 «Como se vota» (Nov 2026): the one part that reads data

Every number and every official sentence in Part 4 comes from `/data/primeira-vez.json` (the daily step `tools/primeira-vez.mjs`), read once before the part builds:

- **The art reads numbers.** The school's clock goes round to `horario.abre` and later `horario.fecha`; the candles are `registo.idade`; the calendar's squares and the lit ranges are `antecipadoDatas` (`pedidoDe` to `pedidoAte`, and `dia`). No number is in the code.
- **The captions are our words and carry no fact.** The fact is in the «fonte» chip: the official text word for word, who says it, its address and «Verificado a <date>» (the receipt's `fetchedAt`).
- **The page waits for its data.** `window.DEFER_BOOT = true` (inline, before `engine.js`), then `loadFacts(url)` (`null` if the file cannot be read), then the part builds, then `boot()` and `start()` **in that order** (`boot` resets the clock to 0, `start` opens the step in the address).
- **A file that is missing, or a fact that is missing or out of range, sends the part to its no-data ending:** the cover, the closing board (it has no number in it) and the end block, which then carries the official links and one grey line. Nothing is ever guessed.
- **World:** the dot's hall x −500–900 · the street and the school x 1000–2400 · the polling room x 2500–3900 · the calendar wall x 4000–5400 · the map of Portugal far below it (y 1200–1760). Regions stand 1500 apart so a PC never sees a neighbour. Moves between places are the door grammar of Part 3 (push into the lit door, the screen whitens, cut, pull back from the next place's door), or a plain whitening when time passes.
