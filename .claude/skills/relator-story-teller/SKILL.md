---
name: relator-story-teller
description: Creates and polishes the scroll-driven animated explainers of Relator.pt ("Como funciona o Parlamento", Parts 1-4 in web/public/explicador/) in the "Pontos" dot style: every person is a dot with a face, every scene sits in a set from sets.js, the story advances one logical step per scroll, swipe or key (played on the clock, rewound on the way back), and it looks finished on phone and PC. Two modes. CREATE: from a scheme (free text, bullets, a topic, facts) it writes a beat sheet, gets it approved, then builds the part on Relator's own engine, art and sets. IMPROVE: on an existing part it audits every scene against the 10/10 bar and lifts it. Use when the user asks for the Relator explainer, a new part, "explicador", "como funciona", an animation or background for it, or to polish, lift or "make premium" any of it. Also when the user names this skill. Follow references/relator.md first: it overrides the generic files.
---

# Scroll explainer: create and polish, 10 out of 10

This skill makes the kind of page Relator's "Como funciona o Parlamento" Part 2 became: a story told one sentence per screen, where
**one action of the reader (a wheel burst of any size, a swipe, a key) plays one step** to a finished rest frame, at the speed the
motion was designed for, and back plays it in reverse (*step mode*: engine.md; the old scroll scrub stays behind `?scrub=1`).
Every person is a **dot with a face**, every scene sits
in a **set that is alive** (clouds drifting, birds crossing, trees and curtains swaying: real things that move; never dust specks or camera parallax),
and the motion has **weight and intention** (things take off and land, stamps hit, characters anticipate, react and settle).
The live parts in `web/public/explicador/` are the reference: they are what "done" means. Read the nearest one when in doubt.

**The bar is 10/10.** Not "works": a reader should feel it is a premium product. `references/craft.md` defines that bar precisely
and holds the director's checklist; it is the most important file here. Read it before designing anything.

## Relator first (these override everything below)

Read `references/relator.md` before anything else. In short:
- Work in `web/public/explicador/` (the **only copy**), on Relator's own `engine.js`, `art.js` and `sets.js`. A background or room is a function in `sets.js`; a part only places it. `assets/kit/` is
  a generic starter, **not** what Relator ships.
- The live art bible is `docs/design-explicador.md` (and `docs/design.md` §13). Update it in the same work as any art, set or step change.
- **Banned in Relator** (the user rejected them 2026-10-19): dust specks, camera parallax, light beams or sun patches, rugs or ellipses on floors, cutaway rooms, leaving a room through a window, buildings
  floating above the ground. `craft.md` and `recipes.md` still describe some of these: skip them.
- Keep changes to **exactly what was asked**. pt-PT text, neutral, no meters or percentages as gameplay. The user tests in their own browser (`http://localhost:4200/explicador/…`): no long QA passes.
- Drawing and motion polish: use the `lumi` agent. Any agent you spawn is Sonnet, never Opus. **Never commit.**

## Mode: decide first

- **CREATE**: the user gives a scheme (topic, steps, facts, a rough story) and no page exists yet. Go to *Create*.
- **IMPROVE**: a part already exists in `web/public/explicador/`. Go to *Improve*.
- An existing page plus "add a scene / a part": IMPROVE for what exists, CREATE's beat sheet for the new beats.

## Create

1. **Read the scheme, then the facts.** Every number, rule and date shown on screen needs a source; collect them while reading
   (they become `fonte` chips). If something is uncertain, mark it and ask; never invent a fact. Fictional people and parties are
   fine (say so in the footer), fictional rules are not.
2. **Write the beat sheet** (`references/story.md`): parts → phases → scenes, one caption sentence per screen, what the reader sees,
   what moves, what **carries over** into the next scene, the set behind each scene, where a tap (at most 1–2 per part) goes, and the
   payoff, with the beats numbered as **steps** split by logic (`references/story.md`, *Split into steps*). Show it to the user and
   wait for approval: this is the one checkpoint. Keep it short enough to read in two minutes.
3. **Set up the part** (`references/relator.md`): a new part is an HTML page plus a script in `web/public/explicador/`, loading Relator's `art.js`, `sets.js` and `engine.js`; copy the nearest
   existing part as the skeleton. `assets/kit/` is only a generic starter; do not copy it into Relator.
4. **Design the world map**: lay the scenes left to right in story order in one world (e.g. booth x −600, room 0–400, street
   420–1400, office 1400–1800), pick the cameras (`focus(x, y, s)`), and decide each scene's set. Moving between scenes is a camera
   move over a continuous world, never a cut.
5. **Build in this order, scene by scene** (`references/recipes.md` has the code for every item):
   sets first (light pool, the room or street, ambient SMIL life), then the characters and props with their **build-time hidden
   states**, then the timeline beats (`seg()` per scene, `phase()`, `cap()`, a `rest()` at each step's rest frame), then carry-overs
   between scenes, then acting and weight (anticipation, landings, jolts, reactions), then the payoff.
6. **Frame for both screens** while building, not after: phone captions own stage y < 130; on PC the world shows ~360 units either
   side of the 400-wide column, so sets must extend there and nothing may pop in just off the phone's edge (`references/engine.md`).
7. **Look at it once** per scene with a single screenshot of the key moment on phone and PC, to catch misplaced art:
   `scripts/shoot.mjs` (timeline times, or `stops` for every rest frame → phone and PC frames; `PRE` answers taps) and
   `scripts/montage.mjs` (one contact sheet). Every rest frame must be a finished picture. Do not run long test passes unless the
   user asks: they test in their own browser.
8. Report briefly: what was built, where to open it, `#N` for the steps worth a look, `?scrub=1`, `?classic=1` (sets off, if the
   page supports it), what you would do next. Expect the user to tune the step split; that's quick (story.md).

## Improve

1. **Inventory**: read the page fully (every scene, every helper). List scenes with their local time spans. Shoot the key moment of
   every scene on PC and phone (`scripts/shoot.mjs`, then `scripts/montage.mjs`): the audit reads the frames, not only the code.
2. **Audit against the checklist** in `references/craft.md`, scene by scene. The usual findings, in order of how much they lift it:
   a flat page behind a scene (no set) · things that pop in or blink · cuts or fades where a carry-over belongs · actions with no
   weight (a stamp that doesn't land) · characters that slide instead of act · a static moment where the eye has nothing to read ·
   a payoff missing at the end · PC framing (empty sides, a seam, things popping in at the phone's edge) · props that are present but
   do nothing (a pencil on the ledge while the cross draws itself: either it writes or it goes).
   Then search every `tl.set(…, { opacity: 1 })` and every character parked off the phone edge: on PC they are in view (engine.md,
   *What PC sees*). After building a set, check the neighbouring scenes' frames: stacked world regions show each other's sets.
   A part that is still scrubbed (no `rest()` calls) gets converted to step mode: list every beat with absolute times, place the
   rests by logic (story.md), retime where a rest would land mid-motion, shoot `stops`.
3. **Plan**: write the director's notes for the user (3–6 lines: what makes it look cheaper than it should, what you will build,
   in order). Ask only if a choice is genuinely theirs; otherwise go.
4. **Build** in rounds: sets → acting and weight → flat scenes → payoff. Keep the story and facts; change form, not content, unless
   the user asks. Add `?classic=1` so the user can compare.
5. Post a one-line status between steps; report at the end with an honest score and what still separates it from 10.

## Non-negotiables (both modes)

- **Scrub-safe or it breaks**: any frame can be reached forward, backward or by a jump, so every animated property goes through `fr()`
  (fromTo, immediateRender false); sets go at ≥ .01; never a negative local time; never kill a proxy's tweens; ambient motion is
  SMIL, never GSAP. `references/engine.md` lists each trap with the bug it caused.
- **One action, one step; split by logic, never by time.** Each step ends on a finished rest frame with its sentence up, placed just
  before the next motion (never on it, never before the last mover lands). The reader is never asked to scroll slowly.
- **One visual language**: Pontos (`references/style.md`). People are dots with faces; props and buildings are soft rounded blocks,
  two tones, no outlines; sets are ink and white at low opacity so they take every phase's colour. Never mix in another style.
- **A dot means something**: if dots are seats or people in the story, never use dots as decoration (no dotted "audience").
- **Child-simple, fact-true**: one short sentence per screen, mechanics hidden, every rule sourced, no meters, HUDs or percentages
  as gameplay.
- **Nothing pops, nothing blinks**: anything a tween brings in starts in that state at build time; every entrance is a pop, rise,
  draw, fly-in or carry-over; every exit leaves.
- **Phone and PC both look finished**: see the framing rules in `references/engine.md`.
- **Never commit** unless asked; leave changes uncommitted for the user to review.

## Working with the user

Short status lines between steps (silence reads as stuck). No long QA/test runs unless asked; one frame per scene (phone and PC, on a contact sheet) to check
placement (in step mode: one frame per rest frame, `shoot.mjs … stops`), no scrub or rewind passes. When the user tunes the
step split ("join these two", "these should be separate"), ask which frames if it is ambiguous: a wrong guess costs two rounds. The beat sheet is the only planned checkpoint in Create; after that, build. When the user points at a frame
("these dots blink", "why is the pencil static"), find the cause in code, fix it, and fix the same class of bug elsewhere.
**Never end a report with known, cheap gaps** ("X is subtle on phone", "the rug hides under the desk"): if you can name it and it is
in scope, fix it and verify it before reporting. The user's words: "why you always leave something to do behind?" Report only what
needs their decision. When the user hands over a numbered list in groups, work through every item, post a line per item as it
lands, and verify each on phone and PC before moving on.

## Files

| file | what it holds |
|---|---|
| `references/craft.md` | the 10/10 bar, the director's checklist, the motion grammar (eases, durations, staggers), what Part 2 does and why |
| `references/story.md` | scheme → beat sheet: structure, captions, splitting into steps, carry-overs, taps, payoffs, the template |
| `references/recipes.md` | code for every technique: sets, parallax, flights, sprays, acting cards, stamps, writers, loop arrows, boards |
| `references/engine.md` | engine API, step mode (input, playback, placing rest frames), timing, gates, framing, every trap, a new project |
| `references/style.md` | Pontos: palette, form rules, the person, sets in ink and white, the art.js catalogue |
| `references/relator.md` | **Read first.** Where the four parts live, the docs that dictate, what the user rejected, the sets library, the engine traps, who helps (Lumi) |
| `assets/kit/` | engine-core.js, engine.css, art.js, template.html: a working starter explainer that uses every technique once |
| `scripts/shoot.mjs` | screenshots at timeline times or every rest frame (`stops`), phone and PC, headless Edge (`PRE`, `EVAL`) |
| `scripts/montage.mjs` | a labelled contact sheet of those frames: one image to read per round |
| `scripts/alive.js` | an `EVAL` for `shoot.mjs`: lists rest frames with fewer than two visible ambient loops |
