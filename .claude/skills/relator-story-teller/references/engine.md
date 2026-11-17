# The engine

`assets/kit/engine-core.js` + `engine.css` + `art.js`. GSAP 3.12.5 from cdnjs. Plain scripts, works from `file://`.

## Starting a new project

1. Copy `assets/kit/*` into the project folder (e.g. `explainer/`). Keep `engine-core.js`, `engine.css`, `art.js` shared by all
   parts; one HTML per part, starting from `template.html`.
2. In the copy of the template: replace `setup({ n, name, label, phases })`, the intro, the end card, the footer, the cameras, the
   sets, the people and the `seg()` blocks. Keep the page skeleton (ids the engine needs, below).
3. Domain things (a hemicycle, a map, a scoreboard) go in a project file loaded after `engine-core.js` (Relator's `engine.js` is an
   example of such a domain layer: parties, seats, votes).
4. New art goes in a project file loaded after `art.js` (or the part's own `<script>` before `engine-core.js`), as `<symbol>`s
   appended to `#defs`, prefixed per part (`p2-…`), Pontos rules.

### Page skeleton the engine needs
```html
<div class="stage"><svg id="svg" viewBox="0 0 400 700"><defs id="defs"></defs><g id="world">…</g><g id="hud">…</g></svg></div>
<a class="home">  <div class="strip"><div class="lab" id="stripLab"></div><div class="dots" id="stripDots"></div></div>
<div class="caps" id="caps"></div>
<div class="pcard" id="pcard"><div class="e" id="pcE"></div><div class="k" id="pcK"></div><div class="n" id="pcN"></div></div>
<div class="intro" id="intro">…</div>  <div class="hint" id="hint">…</div>  <div class="end" id="end">…</div>
<div class="tip" id="tip"></div>  <p class="foot">…</p>  <div id="spacers"></div>
<!-- taps: <div class="gate" id="g…"><h3>…</h3><p>…</p><div class="duo"><button data-a="…">…</button>…</div></div> -->
```

## API

| call | what it does |
|---|---|
| `setup({ n, name, label?, phases: [[name, bg, icon?]] })` | the part: strip label, phases (title card name, page colour, art icon) |
| `seg(tl => { … })` | one scene; adds a rest frame at its end. In scrub mode its scroll length follows its duration (23.5 vh/s × `?pace`, default .72), and the last segment gets an extra screen |
| `phase(tl, i, at)` | phase i starts at local `at`: colour wipe + title card (1.55 s). Returns the time captions may start (phase 0: .5, else at + 1.7) |
| `cap(tl, html, at, dur = 2.6)` | a caption due from `at` for `dur` (0 = until the next). Not scrubbed: fades on the wall clock. Never inside a title card or the intro |
| `camTo(tl, CAM, at, d = 2)` | camera move. `CAM = focus(x, y, s, vy = 380)` frames world (x, y) at stage (200, vy) |
| `scr(CAM, x, y)` | where world (x, y) is on the stage under CAM: use it to put screen-space things exactly over world things |
| `fr(tl, t, from, to, at)` | THE tween (fromTo, immediateRender false) |
| `popIn / popOut / draw / ripple / jolt / flyArc` | entrances, strokes, rings, weight, arcs (see recipes) |
| `person / walk / land / hop / cheer / href / mirror` | characters (feet at the group's 0,0; inner group squashes about the feet) |
| `onTick(fn)` | runs every frame after the camera is applied: read proxies here and write attributes |
| `loopAttr / drift / parallax` | ambient SMIL strings; a parallax layer |
| `look(tl, x, y, at)` | every face's pupils glance (`.look` groups in art.js) |
| `openGate(el, lift)` / `closeGate()` / `endWhen` / `toSeg(i)` | taps: show a panel at the end of the last segment; on answer, build the rest and go there |
| `FACTS[key] = [text, source]`, `fonte(key)` | the source chip in a caption |
| `rest(tl, at)` | a rest frame at local `at`: step mode stops here (see *Step mode*). `seg()` adds one at every segment's end |
| `next() / prev() / goStep(i) / restart()` | drive the stepper (taps, end card's "again": `onclick="restart()"`) |
| `start()` | after all segments are built; turns step mode on when the part has rest frames |

URL switches: `?scrub=1` (the old scroll scrub instead of steps), `#12` (open step 12; the address follows the reader),
`?pace=0.6` and `?follow=N` (scrub mode only), `?classic=1` (if the part supports it).

## Step mode (the default): one action = one step

Why it exists (Relator, 2026-10-19): a scroll scrub ran away on a flick and crawled notch by notch. Phone readers swipe in
bursts, and PC readers spin the wheel in bursts too. Being made to scroll slowly read as broken. The user's rule: "1 scroll or 5
scrolls, it doesn't matter: one action, one step, a perfectly timed story." Their verdict on Relator Part 1 in step mode:
"FABULOUS". So:

- **Input → one step.** One wheel burst of any size (it ends after 180 ms of quiet; inside a trackpad's inertia tail, a fresh flick
  shows as a sharp rise in delta), one swipe (fired at 24 px), one key (↓ → Space PgDn / ↑ ← Shift+Space PgUp / Home End) or one
  tap on the nav pill. The page itself never scrolls (`html.step`: overflow hidden, `touch-action: none`, spacers hidden).
  Buttons, links, panels and chips keep their own clicks and touches.
- **Playback.** The master plays on the clock to the next rest frame, at the speed its motion was designed for. Back plays in
  reverse at 2×. At most one step queues ahead of the playhead, and a queued step plays at 2.2×.
- **Dead air is crossed 9× faster** (`BUSY`, built from the master's tweens; `tl.to({}, …)` pauses don't count as motion), so a rest
  frame can sit anywhere in a still stretch and an action never answers with nothing.
- **Captions stay up until the next one** (or a title card) takes over: whichever frame the reader rests on has its sentence.
- **Nav pill**: ↑ / ↓ (plus "12 / 27" on PC). On PC it sits in the caption column (5vw, bottom 7vh). On a phone it sits bottom-right
  and drops the counter (the strip already says where you are): bottom centre covered a label in the art. It hides on the cover
  (the hint shows there instead), under a tap panel and under the end card.
- **Gates** (done in Relator Parts 2 and 3): a tap panel rises when the reader rests on the last step, and `next()` is blocked while
  it is up. The tap's handler appends segments (their `seg()`/`rest()` calls push their stops), then calls `toSeg(k)`: in step mode
  that runs `refreshSteps()` (new stops, motion map, caption windows) and plays on into the new segment's first step. A part's own
  post-tap helper that scrolls (Relator Part 3's `glide()`) gets one line: `if (STEP) { toSeg(k); return; }`. A "replay from the
  panel" reload lands on it with `SI = STOPS.length - 1; master.time(STOPS[SI])`. Answer taps in `shoot.mjs` with `PRE`, then
  shoot `stops`: the appended steps are included.
- **A part with no `rest()` calls stays scrubbed**, so step mode can be rolled out part by part on a shared engine.

### Placing rest frames (the traps, each one shipped as a bug)

- **A rest goes just before the next motion starts, never on it.** A tween that starts at the rest time is frozen on its first
  frame there: Relator's door ring sat as a still white ellipse in the doorway.
- **Never before the last mover of this step has landed.** A rest .05 s too early left the last elected dot standing in São
  Bento's door. Check the latest end time of everything in the step (a stagger's last item = start + stagger amount + duration),
  and move a decoration (ring, halo) earlier so it ends with the last arrival.
- **A caption that starts before the rest shows on the previous step's frame.** Start each caption at or after the rest that
  opens its step (with its action), not 0.4 s early as a scrub allowed.
- **A step that is only an exit (a fade-out) is not a step.** Move the exit into the start of the next step.
- **An auto rest at a segment's end may land after an exit.** If the segment's last thing fades out, either move the fade into the
  next segment or rest before it. The reader must rest on the stamp, not on the frame after it has gone. The recipe used 4 times in
  Relator: give the stamp no fade (`bigStamp(…, 0)`, Part 2's `stamp(…)` without a hold), end the scene on it, and open the next
  segment with the cleanup at local .05 as `fr()`s from the shown state (`fr(tl, '#bigStamp', { opacity: 1 }, { opacity: 0 … }, .05)`,
  `cardsDown(tl, .05)`, the bar off, the Mesa back): it plays under the next title card.
- **A caption must last until the title card, not .3 before it.** `phase()` trims the previous caption to card − .3 (a scrub margin),
  but a scene's end rest sits .02 before the card, so its sentence had gone (fixed in `refreshSteps()`: windows run to the card).
- **Nothing may move the whole frame between two unrelated rest frames.** The scrub's tap-panel lift (`GATE_LIFT`, the stage rising
  22% so the art clears the panel) followed the last segment's progress, so in step mode it slid the whole frame up during the steps
  *before* the panel ("the frame shifts weirdly"). The stepper now lifts only during the step that brings the panel up. The lift
  is per panel and per layout: `openGate(g, lift, pcLift)`. On PC the panel sits low in the art column, so the phone's 22% pushed a
  hemicycle off the top: `pcLift` defaults to under half (`lift × .45`), and is 0 when the subject is already high in the frame. Watch for
  any other scrub-era rule keyed to segment progress (`lastP`): in steps it must key to the step.
- **Things that play in the background of a step get caught mid-stride.** Relator Part 3's bill walked to the Mesa under the "1 em
  4" board, so the rest caught it half way. Start such a move after the rest (with the camera pan that reveals it).
- **Hold the step's subject until its rest frame; clean up at the start of the next step.** The commonest finding in a step-mode
  audit (Relator, seven at once): the subject faded, re-lit or flew home *before* the rest, so the reader rested on the frame after
  the point. Planes that landed and vanished now park beside their círculos; the programme stays on the Mesa's desk through the vote
  on it; the 116 block rests lit with the other 114 dimmed (the next segment lights them at .05); VETO stays up, smaller, with
  "116 ou 2/3" under it; confetti settles on the pavement instead of fading. If the next scene needs the space (a bar where the Mesa
  stands), move the subject aside for that step rather than removing it.
- **A count of items sets the rest.** Three calendar pages, the last landing at 7.95: the next beat moved from 7.9 to 8.3. Pens per
  ally: the next beat moved to `e + .9 + n × 1.3`, so the rest comes when the last pencil has gone. Compute it from the count.

### Checking steps

- `scripts/shoot.mjs <page> <out> <tag> stops phone|pc|both`: one frame per rest frame, as the reader sees it (caption, nav, end
  card), then `montage.mjs` (7 × 200 for phone). The audit is: every frame a finished picture, nothing mid-flight or half-popped.
- Real playing time per step: `EVAL='JSON.stringify(STOPS.slice(1).map((b,i)=>{const a=STOPS[i];let m=0;for(const[x,y]of BUSY)m+=Math.max(0,Math.min(b,y)-Math.max(a,x));return +(m+(b-a-m)/9).toFixed(1)}))'`.
  Relator Part 1: 1.2–5.2 s, about 3 s on average. Long steps are fine when the action is long (a camera push into a room that fills);
  a long step that is two ideas should be split.
- `#N` opens step N for the user's own browser test: give them the numbers of the steps that changed.
- Something moving at every rest frame: `EVAL="$(cat scripts/alive.js)"` with `shoot.mjs` (phone, then pc) lists the steps with
  fewer than two visible ambient loops. Quicker and surer than reading 90 frames for it.
- **After every round of edits, syntax-check the page's inline scripts** (one bad quote kills the whole part, and its shots are just
  an empty page). Extract the `<script>` bodies to one file and `node --check` it:
  `node -e 'const s=require("fs").readFileSync(process.argv[1],"utf8");require("fs").writeFileSync("chk.js",[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join("\n;\n"))' page.html && node --check chk.js`.
  `--check` does not see a ReferenceError: a helper one part has and another lacks (Relator Part 1 has no `fr()`) only shows as
  `ERRORS` in `shoot.mjs`'s output, so read that line too.

## Time model and traps (each one shipped as a bug once)

- **Any frame can be shown.** The master timeline is paused. In step mode the stepper plays it forward and back, and deep links
  jump straight to a rest frame. In `?scrub=1` a ticker eases it toward the scroll position (12/s). Either way every frame must be
  reachable in both directions. So:
- **fromTo everything.** `tl.to()` records its start the first time it renders; on rewind, or when two `.to()`s of one property
  overlap, the start is wrong. Use `fr()`. Exception: a `.to()` chained right after a `fr()` on the same property (A→B then B→C).
- **No two tweens on one property at once.** A walk that starts while a hop's y tween is still running snaps the character.
- **Build-time state = the state before the first tween.** Hide at build anything that enters later. Otherwise it blinks.
- **`tl.set()` at local time 0 does not revert** on scroll-back. Use ≥ .01, or `fr()`.
- **Never a negative local time** (e.g. `phase(tl, i, 0)` fades the previous caption at −.3): GSAP shifts the segment and
  pre-renders it from the build-time DOM. First phase of a segment at .3; no caption before .2 in a segment without a phase.
- **Never `gsap.killTweensOf(proxy)`**: it kills the master's tweens of it too and scrubbing breaks forever.
- **`gsap.defaults({ lazy: false })`** is set: keep it.
- **Randomness only at build time** (`rnd()` is seeded): a frame must be the same on every reload.
- **Captions are not scrubbed** (wall clock fades); don't tween caption opacity on the timeline.
- **Pivots**: `transformOrigin` uses the bbox, which changes when a stamp's word changes or text loads: use `svgOrigin` for those.
  Same for anything that *rotates* about a drawn centre: Relator Part 3's bulb rays (`transformOrigin: '50% 50%'` on a `<use>`) lost
  their origin and swung round the use's corner, ending off to the bulb's lower left. Give rotations `svgOrigin` in local units
  (`'0 0'` when the art is drawn centred on the origin, as art.js symbols are).
- **When adding a `//` comment to an existing line, check that nothing follows it.** A rest inserted mid-line with its comment
  turned `camTo(tl, MESA, …); tl.to(…)` into comment text: the camera never went to the Mesa, and the frame looked broken. After
  a round of edits, scan the diff's added lines for `// … camTo(` / `tl.` / `fr(`.
- **An element moved by GSAP x/y must not also be positioned by a `transform` attribute you rewrite**; give each its own group.
- **One owner per property, and style beats attribute.** `gsap.set(el, { opacity: 0 })` writes an inline *style*; an `onTick` that
  writes the `opacity` *attribute* then loses for ever (Part 1's pencil vanished from the booth). If `onTick` drives it, initialise it
  with `el.setAttribute('opacity', 0)`, never with `gsap.set`.
- **No `keyframes` inside a `fromTo`** on the timeline: write two `fromTo`s back to back (A→B at t, B→C at t + d1). Same for a jolt.
- **Sets get their own seeded random** (`srnd`, a local Park–Miller with its own seed), never the story's `rnd()`: drawing scenery with
  the shared sequence moves every story position built after it (a crowd, a flight's start points).
- **A set that spans several scenes needs a camera rule, not only its group's opacity.** Relator Part 3's chamber stays visible while
  the camera walks to Belém, so its hall faded only when the camera's centre left it:
  `cx = (200 - cam.x) / cam.s; hall.opacity = room.opacity × clamp(1 − (cx − 300) / 160)`. A set tied to the wrong group's opacity
  shows behind the next scene, or comes back in a later one (a coda that returns to the room).
- **A `<use>` of an art symbol: set `style="color:…"` (party people) or `--dot` (citizens)**, or it falls back to ink.
- **`svgOrigin` on an element that carries its own `translate` is read in the parent's units.** Relator Part 3's pen (`translate(320 214)
  rotate(35)` plus `svgOrigin: '320 214'`) ended at (180, −144), outside its bubble, and never showed. The pattern: an outer group
  places the thing (`transform` attribute, never tweened), GSAP animates only an inner group (`transformOrigin: '50% 50%'`, or
  `svgOrigin` in that inner group's own units). Moving an existing animated prop: wrap it in a positioned group rather than rewriting
  the coordinates its tweens assume.
- **A set built before its target exists.** A sets block that runs ahead of the story's build cannot `insertBefore` a node built later
  (Relator Part 2's Conselho light: `querySelector` found nothing). Build the group there, keep it (`SET.conLight`), and place it right
  after the target is created.
- **Layering is DOM order: a character "behind the table leg" is in the wrong group.** Make a sandwich (back → character → front)
  and move every piece that must stay in front (Relator Part 1: the citizen moved to a group after the urn table, and the booth's
  front panel moved with her so she still walks *into* the booth).

## Phone and PC framing

Stage: 400 × 700 units.

**Phone** (portrait): the stage is width-bound. Captions are fixed at the top and own **stage y < 130** (a veil of the page colour
sits behind them); the strip (part · phase dots) is above. On tall phones `frameStage()` pins stage y 130 under the captions and
gives the extra height to the bottom: keep the subject between y 140 and 640, and let floors and sets run past y 700. Text in the art
≥ 10.5 units, weight 800, with a halo of the page colour (`.lab` / `.halo` class).

**PC** (≥ 960 px wide and ≥ 5:4): captions move to a left column (5vw, 28vw wide, 34vh from the top); the stage starts at 20vw and
fades in from transparent across its first 17% (no seam); the svg is 120vh tall with −20vh margin, so the top band is cropped and
the art is drawn larger. The world is visible **far beyond the 400-unit column** (about −360 … +760 at camera scale 1 on a 1440 × 900
screen). Therefore:
- every set must extend at least 900 units either side of the subject (walls, floors, hills, panels);
- nothing may appear with a `set` just outside the phone frame (x < 0 or x > 400 at scale 1): on PC it pops in visibly. Fade it, or
  start it beyond ~800;
- side areas should hold quiet detail (more windows, wings of a building, a landmark far off), never story content (phone users
  would miss it).

Check both with one screenshot each at the key moment of a scene (390 × 760 phone, 1440 × 900 PC) if a headless browser is at hand.
`scripts/shoot.mjs` does exactly that (headless Edge, no dependencies): give it timeline times, it scrolls to them through the
engine's own mapping and saves phone and PC frames; `PRE` answers the taps first so the later segments exist. `scripts/montage.mjs`
tiles the frames into one labelled contact sheet (3 × 520 px for PC, 6 × 260 for phone): read one image per round, not twenty.

**What PC sees, in numbers**: about ±(560 / camera scale) world units around the camera's centre (1440 × 900), against ±(200 / scale)
on a phone. At scale 1.25 that is ±450 vs ±160. Every blink found in Relator Parts 1 and 3 sat in that band: things set visible at
x 430, −650, 834 "because they were off screen". In an audit, search every `tl.set(…, { opacity: 1 })` and every `opacity="1"` start
and check it against the PC band of the camera at that moment; start such things past it, or fade them in (≥ .15).

**Sets are seen by every camera that frames their ground, not only their own scene's.** World regions get stacked (the Conselho
below Belém, an upstairs above a downstairs): a pediment drawn on one building poked up under the other's label. After building a
set, look at the neighbouring scenes' frames too.

**Phone: the caption band is not empty.** Under the caption veil (stage y < 130) a phone still sees what lies above the subject:
a busy band there (panelling, a floor above) reads as clutter under the words. Let the part of a set that belongs to the previous
subject leave with it (Part 1's counting house: the upstairs fades with its jars as the camera goes down a floor).

**Measure what a frame shows, never estimate it.** Relator Part 1's cornice, placed at the PC frame's "top" from a scale guess, sat
150 px above the screen. One `EVAL` with `el.getBoundingClientRect()` at that step gives the truth; place the art from it. The same for
a phone edge: a prop placed at the computed edge (the booth's eyelet at x −120 where the phone sees ±120) is cut in half: keep detail
≥ 15 units inside.

**Finding what draws a stray pixel**: `document.elementFromPoint` is no help (it hits opacity-0 groups). Think about which world
region lies there under this camera (often a neighbour's set, above), or hide groups one by one.

## Performance

- Ambient SMIL and CSS loops pause while scrolling, or while a step plays (`setAmbient`): that is worth ~+50% fps. They come
  back 250 ms after the reader rests. Do not add GSAP ambient loops.
- `LITE` (≤ 4 cores): fade instead of hundreds of springy scale pops.
- Prefer one `<path>` with many sub-paths over hundreds of nodes for static texture; a `<pattern>` for grids.
- Hundreds of staggered tweens are fine on the timeline (they only run when scrubbed through).
