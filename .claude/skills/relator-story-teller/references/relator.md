# Relator specifics ("Como funciona o Parlamento")

This is the Relator copy of the skill. **Where this file and a generic reference disagree, this file wins.** Repo `c:\repos\relator`.

## Where it lives (one copy)

`web/public/explicador/` is the **only copy** (the old `docs/parlamento/` prototype is gone). Four parts, each an HTML page plus its script, on a shared engine:

| file | what |
|---|---|
| `1-partidos.html` + `1-partidos.js` | Part 1: your vote → seats |
| `2-governo.html` + `2-governo.1.js` + `2-governo.2.js` | Part 2: who governs (the PM) |
| `3-lei.html` + `3-lei.js` | Part 3: how a law is made |
| `4-voto.html` + `4-voto.js` | Part 4 «Como se vota»: the one part that reads data (`/data/primeira-vez.json`) |
| `art.js` | the dot, faces, buildings, props (the Pontos catalogue) |
| `sets.js` | the places (`SETS.*`): hall, window arches, far Lisbon, lamps, Conselho inside, calçada, board paper, booth... |
| `engine.js`, `engine.css` | the timeline engine, step mode, nav pill, captions, taps |
| `gsap.min.js` | GSAP, local (no CDN) |
| `index.html` | the entry page |

Load order: `gsap.min.js` → `art.js` → `sets.js` → `engine.js` → the part's script (Part 2 loads `2-governo.1.js` before `sets.js`). New file under `web/public/`: **restart `npx ng serve`**
(it lists public files at start-up; otherwise the page answers the new file with `index.html` and freezes on its first frame, `SETS is not defined`).

## The documents that dictate (read before drawing)

- `docs/design-explicador.md`: the Pontos bible: §1 palette, §2 form, §3 the person, §4 seat faces, §5 buildings and props, §6 type inside the SVG, §7 motion vocabulary, §8 placement, §9 **Sets**,
  §10 the hand-over to the Vota tu journey, §11 Part 4. Add to it **first**, then to code.
- `docs/design.md` §13: the explainer in the site's design system (one typeface: Schibsted Grotesk; Relator tokens ink `#1C2621`, green `#046A38`, red `#DA291C`, yellow `#FFD500`).

## What the user has rejected (do not build it, and remove it if you see it)

These generic techniques appear in `craft.md` and `recipes.md`. **In Relator they are banned** (the user, 2026-10-19):
- floating white **dust specks / motes in the light** ("random dots, AWFUL, REMOVE FROM EVERYWHERE"): a dot here means a person or a seat;
- **camera-driven parallax** of far layers ("keep it simple"): backgrounds stay put;
- **window light beams / bright trapezoids on the floor**, **sun patches on walls**, **rugs or ellipses on floors**;
- leaving a room by **pushing the camera through a window and cutting to a door**;
- **cutaway rooms** (an interior box inside an exterior façade): a room is wall to wall inside;
- **grass in windows**, or windows of different shapes in one scene: one window type, sky only;
- **buildings floating above the ground line** (the base sits where the lamp posts stand), props half-buried behind buildings.

**What stands instead:** on every still rest frame, something that *makes sense* moves behind the sentence: clouds drifting, birds crossing (also seen through window glass, `outside()` in
`engine.js`), trees swaying, a curtain swaying. Keep changes to **exactly what was asked**: extra embellishment made the user say "it became worse than before".

## The sets library (never copy set markup into a part)

`sets.js` exposes the global `SETS`: colour tokens `SETS.C`, shared gradients, `outside()`, `hall`, `arches` (the one window recipe), `far` (Lisbon), `lamp`, `conselhoInside`, `calcada`,
`boardPaper`, `booth`, `cordPencil`, `ballotSheet`, `placeName` (the one way to name a place: caps text on the ground), `rng(seed)`.
- A new background or room goes into `sets.js` as a **function**; the part only **places** it. Shared objects (the booth) look the same in every part.
- A set that scatters things takes the part's own `SETS.rng(seed)`.

## How the user wants it (from their own words)

- **Step mode**: one action (a wheel burst, a swipe, a key, an arrow tap) plays exactly one step, to a finished rest frame, on the clock; back plays in reverse. `?scrub=1` is the old scrub,
  `#N` deep-links step N. Split the story **by logic, never by time**; each phrase is its own step. The user tunes the split in their browser, so propose it and let them.
- **Child-simple, fact-true**: one short sentence per screen, mechanics hidden, **no meters, HUDs or percentages as gameplay**. Real rules sourced; fictional parties (Oliveira, Ponte, Moinho, Farol,
  Sobreiro) are fine, fictional rules are not. Text is pt-PT and neutral.
- **10/10**, "the app's opus magnum": it must look finished on phone and PC. **The user tests it themselves**: no long QA passes, no scrub/rewind passes; one frame per scene (or per rest frame) to check
  placement. They open **http://localhost:4200/explicador/1-partidos.html** (`npx ng serve --port 4200` in `web/`) and talk in `#N` step numbers.
- **Never commit**; leave the work uncommitted for the user.
- **Docs always updated**: a change to the art, a set or a part's steps updates `docs/design-explicador.md` in the same work.

## People who help (agents)

- **Lumi** (agent `lumi`): the motion and illustration director for these explainers; use it for drawing, motion polish and critiquing frames from screenshots. Her screenshot driver is
  `~/.claude/tools/cdp-shots.mjs`; this skill's `scripts/shoot.mjs` does the same for rest frames.
- **Mika, Jessica, Jimmy**: real-user playtesters (games and the explainer). Spawn them with **model sonnet, effort medium**. Any other agent you spawn: Sonnet, never Opus.

## Hard-won engine traps (still true)

- **Camera after a cut: a `fromTo`, never `set` + `.to()`.** `fr(tl, cam, CUT, { ...TARGET, … }, at)` makes the cut the tween's start; a `.to()` records its start before the `set` applies. Never let two
  camera tweens overlap in time either.
- **`String.replace(a, b)` in a patch script**: `$$` in `b` becomes `$` (`$$('.p3tear')` broke a segment). Pass a function: `() => b`.
- **Part 1 has no `fr()`** (use `tl.fromTo(…, immediateRender: false)`); **Part 2's sets block runs before the story builds the Conselho** (keep a set group and place it later).
- **Part 4 waits for its data**: `window.DEFER_BOOT = true` before `engine.js`, then `loadFacts(url)`, then build, then `boot()` and `start()` **in that order**; a missing file or fact sends it to its
  no-data ending (design-explicador §11).
- **Shooting past a tap**: Part 3's two taps: `PRE="(() => { $$('#ideas button')[0].click(); deal.ponte='yes'; deal.oliveira='yes'; setTimeout(goVote, 600); return 1; })()"` with `scripts/shoot.mjs`
  (`goVote` is a function, there is no `#goVote` button; the idea tile pops for 300 ms first). Part 2's tap: `PRE="(() => { document.querySelectorAll('.gate button')[0]?.click(); return 1; })()"`.
  Rest-frame shots use `scripts/shoot.mjs … stops`; a home-made "next() then wait" driver shoots mid-motion frames and playtesters then report pacing problems that are not real.
- **Line endings**: working copies are CRLF (`core.autocrlf=true`, the index is LF). A Git Bash `sed -i` can rewrite a file to LF; check `git diff --stat` after any shell edit and keep one style per file.
- **Never `git stash`** the user's working tree to compare with a baseline: copy files to a temp folder.
- **Never let `patch` write backups**: use `--no-backup-if-mismatch`, or rebuild the file with a small Node script (backup to `$TEMP`, exact-once replacements that throw otherwise).

## Camera and place grammar (from the three-part polish; still the rule)

One framing per place; the camera moves only between places; nothing framed closer than about 1.9. A room is a room next door or a place in the world, never a cutaway. In: push into the lit door,
cut under a screen-space flash, pull back. Out: push toward the exit, cut, pull back to the exterior. Rest frames hold their subject (the thing the sentence is about stays in frame). Tap panels
are tiles (`engine.css` `.tiles` / `.tile`). End cards sit in the PC caption column.
