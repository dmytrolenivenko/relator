# The 10/10 bar

> **Relator override:** the dust motes, parallax layer, rugs, window light shafts and sun patches mentioned below were **rejected by the user** (2026-10-19) and are banned in Relator. Skip them; see `relator.md`.

What separated Relator's Part 2 at 6/10 ("good but raw") from 9–10/10 ("on PC looks amazing"). Each rule below exists because its
absence was seen on screen and called out.

## The five things a premium explainer has

1. **A world, not a page.** Every scene sits in a set: a room with windows and light, a street with a city behind it, a booth
   around the ballot, a building around an office. A flat colour behind the action reads as a prototype, however good the motion.
   On PC the world must extend well beyond the 400-unit column (the reader sees ~360 units either side).
2. **Life when nothing happens.** When the scroll stops, the set keeps breathing: light shafts slowly brighten and dim, dust drifts
   in the light, clouds drift, birds cross, lamps glow, faces blink, bodies breathe. Calm, slow, never in step, never competing
   with the story. It pauses while scrolling (free performance) and resumes on stillness.
3. **Continuity.** Nothing appears from nowhere and nothing cuts. The object of one scene becomes the object of the next (the
   ballot's party dots fly into the room and seed their seats; the urn becomes Lisboa; the programme flies from the table to the
   Mesa). Camera moves travel over one continuous world.
4. **Weight and cause.** Things that land have weight (a stamp hits and the room dips 4 units and springs back; a dot lands and a
   ripple spreads; an urn squashes when a vote goes in). An action causes the next one visibly (the dot touches down → its seats
   grow outward from that spot). Characters anticipate (crouch before a hop), overshoot and settle.
5. **A payoff.** Each part ends on a moment that closes the loop of the story (the 230 seats burst out of the urn after your ballot
   goes in; the road on the closing board loops back to "Votas" with an arrow). Not a fade to the end card.

## The director's checklist (run it on every scene)

Set and image
- [ ] Is there a set behind this scene? Does it extend past the phone frame for PC?
- [ ] Is there one quiet ambient loop visible when the scroll stops?
- [ ] Does a soft light pool sit behind the action (screen-space radial white)?
- [ ] Are sets built from ink/white at low opacity (they must take the phase colour), and crisp (defined shapes, not haze)?
- [ ] Does any decoration use the story's semantic shape (dots = seats/people)? Remove it.
- [ ] Is anything that should be solid translucent (a façade the far layer shows through, land drawn as sea)? Opaque base in
      `var(--bgc)`, ink tones over it.
- [ ] Does each room's light read *on a phone* (windows inside the phone's width, a patch where the floor is visible, sun on the
      back wall when furniture hides the floor)?
- [ ] Does this set show up in a *neighbour's* frame (regions stacked in the world, a set that outlives its scene)? Look there too.
- [ ] On the phone, is the band under the caption calm (no leftover set from the previous subject sitting there)?

Entrances, exits, continuity
- [ ] Does anything pop in at full size, or show and then blink out and back (a child visible before its own fade-in)?
- [ ] Is every entrance a pop (back.out), a rise, a draw-on, a fly-in, or a carry-over from the previous scene?
- [ ] Is every scene change a camera move or a carry-over, never a cut or a cross-fade of everything?
- [ ] On PC, does anything pop into existence just outside the phone frame (it is visible there)? Fade it or start it further out.
      Search every `tl.set(…, { opacity: 1 })`: in Relator Parts 1 and 3 every one of them off the phone edge was a PC blink.
- [ ] Does anything stand *waiting* in the PC band before its entrance (a character parked at +150 to walk in later)? Park it past
      ±(560 / scale), and make its exit go that far too.
- [ ] On a push-in (wide → close-up), does what belonged to the wide shot leave as the camera moves? Relator Part 3's forecast rings
      stayed on during a 2.4× push and filled the top of a PC screen as rows cut by the edge: "the transition is awful". Fade the wide
      shot's layer out during the push and dim the room to texture (~.1), so the close-up holds only its subject.
- [ ] Does a label or counter sit in the path of a flight or a spray? Put it behind the flyers (DOM order), never through them.

Acting and weight
- [ ] Do characters anticipate before big moves and settle after (squash on land, lean into a walk, lean out at the stop)?
- [ ] When something important happens, do the others react (turn to look, cheer, go sad), for a beat (≥ 1.2 s), then return?
- [ ] Does every heavy landing have weight (jolt, squash, ripple)?
- [ ] Does the receiver react to what arrives (a door breathes light as a stream goes in; a jar squashes as a ballot drops)?
- [ ] Does what entered one place come *out* in the next (the dots that went in São Bento's door fountain into their seats from the
      room's door, rather than the seats just popping)?
- [ ] Are props that are on screen used? (A pencil on the ledge must write the cross, or not be there.)
- [ ] Does any motion contradict physics (a character walking before landing from a hop, two tweens fighting over one property)?

Reading
- [ ] One sentence per screen; the caption names what the eye sees at that moment?
- [ ] Does the art stay out of the caption zone (phone: stage y < 130; PC: left column)?
- [ ] Is every text in the art ≥ 9 units *as drawn on screen* (a card at scale .6 turns 9.4 into 5.6)? Do overlay labels collide
      (two "116" tags on one marker, a ring through its label)? Move or hide one while the other shows.
- [ ] End card: on PC it sits in the caption column, never over the scene. Check its wraps on a phone: no orphan word or number
      ("230 / deixarem."), no two-line button (`white-space:nowrap` on the bold phrase; a short button fixed-width beside a long one).
- [ ] Is there a rest after each beat (the reader needs ~.3–.6 s of stillness to read a result)?
- [ ] Are numbers shown as things (dots, bars that fill, counters that count), never a raw percentage to compute?

Steps (step mode: story.md *Split into steps*, engine.md *Placing rest frames*)
- [ ] Is every rest frame a finished picture with its sentence up: nothing mid-flight, half-popped, frozen on a first frame, or
      still standing in a doorway? Shoot them all (`shoot.mjs … stops`) and read the sheet.
- [ ] Does every step start with motion (no dead air answering the reader's action) and end on something worth looking at?
- [ ] Does each rest frame still show its step's subject (not faded, re-lit or flown home a beat early)? The cleanup belongs at
      the start of the next step.
- [ ] Is each step one idea (a sentence, or a set-up then its act)? Two near-identical rest frames in a row mean merge; one step
      holding two ideas means split.

Payoff and ending
- [ ] Does the part end on a moment that closes its story (a loop, a burst, a return)?
- [ ] Is the closing board (if any) crafted like a scene (paper, road, rings, a loop arrow), not a list?

## Motion grammar (numbers that worked)

Time is master-timeline seconds. In step mode they play 1:1 on the clock, so these durations are what the reader sees (a step
is 1–5 s); in `?scrub=1` scroll maps to them (about 17 vh per second at `?pace=.72`).

| motion | ease | duration | notes |
|---|---|---|---|
| pop in (card, bubble, icon) | `back.out(1.8–2.6)` | .3–.5 | from scale .3–.4, opacity 0; icons may also rotate from −14…−24° |
| pop out | `power2.in` | .3 | to scale .6, opacity 0 |
| rise in (a row, a face) | `power2.out` | .35 | from y +6, opacity 0: use when a springy pop would leave a half-size face (reads as flicker) |
| bubble grows | `back.out(2)` | .35–.4 | origin at its tail (svgOrigin) |
| rule / bar wipes | `power3.out` | .4–.45 | scaleX from 0, origin left |
| camera move | `power2.inOut` | 1.1–2.6 | slower for long travels; nothing important may happen mid-pan except things in flight |
| flight (dot, paper) | `power2.inOut` on an arc | 2.0–2.2 | quadratic arc, peak 110–150 above the higher end; scale down ~50% if it lands as a smaller thing |
| group flight | stagger .14 per item | | "one by one, but as a flock": same duration each, each arc a little higher (−12 per item) |
| seats seeding from a landing | `back.out(3)` | .4, stagger amount .45 | ordered by distance from the landing point, starting .05 before touchdown |
| spray (crowd from an urn/door) | x `power1.inOut`, y `power3.out` | .75–.8, stagger 1–1.4 from centre | y leads x: a fountain arc; scale from .3; opacity in over the first .12 |
| landing ripple | `power2.out` | .55–.6 | ring r 6 → 26–30, opacity .6–.7 → 0, party colour |
| stamp | scale 3 → 1, rotation −20 → −8, `back.out(2)` | .5 | a .15 lift before it lands (anticipation); jolt at +.16 |
| jolt (weight) | dip `power2.out` .05, back `elastic.out(1,.35)` | .45 | 4 units, on the room groups, never on the camera proxy |
| walk | x `power2.inOut`; steps `sine.inOut` yoyo | ≥ .4; steps every ~.3 | lean 5° into it (.18), settle with `back.out(2)` at the end |
| hop | squash .9 (.15) → up (.22 `power1.out`) → down (.2 `power2.in`) → land squash | ~.9 | |
| cheer | up .2 → down .18 → squash .8 → `elastic.out(1,.4)` .7 | | celebrations only |
| reaction (pose swap) | instant href swap | hold ≥ 1.2 | same symbol box, so no jump; swap back before the next caption |
| writing (pencil) | tip along each stroke `none`, moves between `power2.inOut` | stroke .16, travel .5 | the stroke draws in sync with the tip |
| ambient loops (SMIL) | spline `.45 0 .55 1` | 4–15 s | every loop its own period and a negative begin: never in step |

Durations of reading: a caption with a `<small>` line needs 2.8–3.6; a short one 2.2–2.6. A beat that shows a result needs
.3–.6 of stillness after it lands.

## What Part 2 does (a catalogue to reuse)

Sets
- **Light pool**: a screen-space radial white ellipse behind the world (cx 200, cy 430, r ~440) in every scene.
- **The chamber**: pilasters and panelling in ink 3–5%, tall arched windows in white 62% with mullions, window light lying on the
  floor as crisp parallelograms (white 38%) joined to the windows by faint shafts (gradient white 32%→0), all breathing on their own
  clocks (7–11 s), 28 dust motes drifting and twinkling, a rug with a dotted ring under the desk. Fades with the room, never shows
  over the street (opacity = room × (1 − street)).
- **The street**: a horizon haze (gradient to white 55%), two hill silhouettes (ink 3.5% and 5%) with rows of little houses and
  roofs, the city's landmark (the 25 de Abril bridge) far off, all in a **parallax layer** moving at .35 of the camera; birds that
  flap (path morph .7 s) and fly long loops (34–47 s) in the far layer; lamp posts framing the palace door with breathing glows;
  a kerb line.
- **The booth**: a booth panel running up off every screen (no top rail peeking under the phone header), side wings, a warm lamp
  glow, a wooden ledge the ballot rests on, the pencil on its string.
- **The office**: a cutaway building around the room (pediment, cornice, pilasters, arched windows on both wings).
- **The closing board**: dot-grid paper, a light pool, a white road with a dashed centre line under the green trail.

Motion
- The five party dots leave the ballot one by one (.14 apart) on arcs, flock across while the camera pans under them, land on
  their party's block with a ring, and the seats grow outward from the landing point.
- The pencil swings up on its string, writes the two strokes of the X with its tip on each line, and lies back on the ledge.
- Every stamp lifts, slams, and the room dips and springs back.
- Cards act: the card pops, its icon spins in, its speech bubble grows from its tail, its rule bar wipes in, the five little
  deputies hop.
- Timeline rows land with a ripple on the spine, a spinning icon, an urn squash.
- The ending: the ballot goes in, the 230 seats burst out of the urn in a fountain into the hemicycle.
- The closing board: stops light with a squash and a ring as the walker reaches them; an arrow draws from the last stop back up
  to the first, which pulses again.

Bugs that were fixed (classes to look for everywhere)
- A row of faces shown with its parent, then reset to 0 by its own rise-in: hide at build.
- A caption text in a bubble ("contra: 88") shown at the bubble's pop, then reset by its own fade-in: hide at build.
- A character who hops down last but walks first: his walk's fromTo snapped him 115 units to the ground mid-air. Start each walk
  after that character has landed; shorten the walk to keep the arrival time.
- A character set visible at x 440 (off the phone, on screen on PC): fade in instead of a set.
- A static prop (the pencil) while the effect it implies (the X) drew itself: animate the prop doing it.

## What Parts 1 and 3 added (Relator, after Part 2)

Taking a part from 6–7 to 9–10 was mostly **sets** (a flat page behind a scene costs more than any motion bug) and **blinks on PC**;
the acting was already there. Patterns worth reusing:
- **One world, shared sets**: the chamber's hall is the same in every part; Lisbon (haze, hills with roofs, the bridge, birds, lamps)
  sits behind every exterior; a cutaway building goes around every interior that floats in empty space.
- **A set per abstract scene**: a map gets a sea chart (graticule, waves out at sea only, a compass rose, gulls); a counting step gets
  a room (a counter the jars stand on); two related steps get two storeys, and the camera goes down a floor between them.
- **Interiors that already exist still need light**: each window throws a shaft and a patch on the floor, with dust in it.
- **A close-up needs surroundings**: the ballot went from "the room dimmed" to inside the booth (panel, lamp, ledge), the booth set
  following the dim's opacity.
- **Payoffs on the closing board**: Part 1 closes the loop (an arrow from the last stop back to "Votas", labelled "4 ANOS"); Part 3
  closes the hero's journey (a confetti burst from the last stop, a LEI stamp that slams, the board dips). Both: stops squash and
  ring as they light.
