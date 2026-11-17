# Recipes

> **Relator override:** the dust motes, parallax layer, rugs, window light shafts and sun patches mentioned below were **rejected by the user** (2026-10-19) and are banned in Relator. Skip them; see `relator.md`.

Working code for every technique, written against `assets/kit/engine-core.js` (helpers: `el`, `use`, `fr`, `scr`, `focus`,
`camTo`, `popIn`, `popOut`, `draw`, `ripple`, `jolt`, `flyArc`, `person`, `walk`, `land`, `hop`, `cheer`, `href`, `mirror`,
`loopAttr`, `drift`, `parallax`, `onTick`, `rnd`). The template uses each once; Part 2 (`web/public/explicador/2-governo.html`)
uses them at full scale. Coordinates: stage 400 × 700; world units at camera scale 1 = stage units.

## 0. Rules every recipe follows

- Every animated property: `fr(tl, target, from, to, at)`. A `tl.to()` only where nothing earlier animates that property.
- Anything a tween brings in: hidden at build (`gsap.set(x, { opacity: 0 })`, `{ scale: 0 }`, `{ scaleX: 0 }`), or it blinks.
- Ambient loops: SMIL strings (`loopAttr`, `drift`, `<animateMotion>`), never GSAP. Own period each, negative `begin`.
- Proxies (an object GSAP tweens, read in `onTick`) for anything that is not a plain attribute: an arc's progress, a magnifier's
  pose, a pencil's tip, a counter, an iris radius.
- Pivots: `svgOrigin` in the element's own coordinates for anything whose bbox changes (stamps, text, cards); `transformOrigin`
  `'50% 100%'` for things that squash on the floor.

## 1. Sets

### Light pool (every part)
```js
$('#defs').insertAdjacentHTML('beforeend', '<radialGradient id="pool"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".55" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>');
$('#svg').insertBefore(el('ellipse', { cx: 200, cy: 430, rx: 440, ry: 420, fill: 'url(#pool)' }), $('#world')); // screen space
```

### A room (interior) behind a scene
Structure, back to front: floor (ink 4–6% gradient) → window light on the floor (crisp white 38% parallelograms + a faint shaft,
breathing) → panelling (ink 3.5%, grooves) → skirting line (ink 8%) → pilasters (ink 4%) between windows → windows (reveal ink 6%,
glass white 62%, mullions ink 8%, a white highlight arc, sill) → cornice → a rug under the focal desk → dust motes. Windows every
~140 units across a 2200-unit width (PC). Keep the band where the main subject sits calm (no window centre right behind a label).
```js
const WX = []; for (let x = -720; x <= 1120; x += 140) WX.push(x);
let s = `<rect x="-900" y="586" width="2200" height="420" fill="url(#floorGrad)"/>`;          // floorGrad: ink .06 → .02, top to bottom
WX.forEach((x, k) => s += `<g opacity=".8">${loopAttr('opacity', '.55;1;.55', 8 + (k % 4) * 1.7, -k * 1.3)}` +
  `<path d="M${x - 26} 452L${x + 26} 452L${x + 168} 652L${x + 78} 652Z" fill="url(#beam)" opacity=".32"/>` +       // the shaft
  `<path d="M${x + 46} 598L${x + 108} 598L${x + 168} 652L${x + 78} 652Z" fill="#fff" opacity=".38"/></g>`);        // the patch
// … panelling, pilasters, windows, cornice, rug (see `SETS.hall` in `web/public/explicador/sets.js`; no rug in Relator)
for (let k = 0; k < 28; k++) { const x = -300 + rnd() * 1000, y = 300 + rnd() * 320;                               // dust
  s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(.8 + rnd() * 1.3).toFixed(1)}" fill="#fff" opacity="0">` +
    loopAttr('opacity', `0;${(.55 + rnd() * .4).toFixed(2)};0`, (5 + rnd() * 6).toFixed(1), -(rnd() * 8).toFixed(1)) +
    drift((10 + rnd() * 16).toFixed(0), (-12 - rnd() * 16).toFixed(0), (9 + rnd() * 8).toFixed(1), -(rnd() * 8).toFixed(1)) + '</circle>'; }
hall.innerHTML = s; $('#world').insertBefore(hall, $('#room'));
// show it only with its room, never over another set:
onTick(() => hall.setAttribute('opacity', (+gsap.getProperty('#room', 'opacity') * (1 - +gsap.getProperty('#street', 'opacity'))).toFixed(3)));
```
Wrong turns seen: a white wall overlay (washes everything into fog), a balustrade with little head-dots (reads as extra seats), a
light shaft starting at the top of the window (haze over the whole room). Darker structure + bright windows + light on the floor.

### A street with a city (exterior)
In the street group, first: a horizon haze (gradient to white 55%, y 380–602), far hills (ink 3.5%) with little houses (ink 4.5%)
and roofs (terracotta 16%), the city's landmark far off at 30% (a bridge, a tower), nearer hills (ink 5%) — all in one far layer
with `parallax(FAR, .35, CAM_REF, () => streetVisible)`. Birds in the far layer. Then the road, kerb (ink 7%), trees and clouds
(art.js; they sway/drift by themselves), the building, then lamp posts **after** the building (in front of it), framing its door.
```js
const hill = (y0, amp, seed, op) => { let d = `M-600 602`; for (let x = -600; x <= 2800; x += 40) d += `L${x} ${(y0 - amp * (.5 + .5 * Math.sin(x / 170 + seed) * Math.cos(x / 61 + seed * 2))).toFixed(1)}`; return `<path d="${d}L2800 602Z" fill="#1C2621" opacity="${op}"/>`; };
const lamp = (x, b) => `<g transform="translate(${x} 604)"><ellipse cy="1" rx="9" ry="2" fill="#1C2621" opacity=".12"/><rect x="-2" y="-64" width="4" height="65" rx="2" fill="#4F5B57"/>` +
  `<circle cy="-76" r="16" fill="url(#lampGlow)" opacity=".5">${loopAttr('opacity', '.35;.6;.35', 4.4, -b)}</circle><path d="M-7 -70h14l-2 -12h-10z" fill="#FFE7A0"/><path d="M-9 -70h18v3h-18zM-6 -84h12l-6 -6z" fill="#4F5B57"/></g>`;
const bird = (y, dur, begin) => `<g opacity=".35"><path fill="none" stroke="#1C2621" stroke-width="1.6" stroke-linecap="round" d="M-6 0Q-2.4 -3.6 0 0Q2.4 -3.6 6 0"><animate attributeName="d" values="M-6 0Q-2.4 -3.6 0 0Q2.4 -3.6 6 0;M-6 -2.4Q-2.4 1.2 0 0Q2.4 1.2 6 -2.4;M-6 0Q-2.4 -3.6 0 0Q2.4 -3.6 6 0" dur=".7s" repeatCount="indefinite"/></path><animateMotion path="M300 ${y}C700 ${y - 30} 1100 ${y + 20} 1500 ${y - 10}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></g>`;
```

### A prop's surroundings (close-up)
A close-up object (a ballot, a letter, a phone) sits on something (a ledge, a desk) inside something (a booth panel, a counter)
with a warm light from above. Extend the panel up off every screen (y −240): a rail or lamp near the top peeks out under the phone
header. Side wings outside the phone frame fill the PC sides.

### A building around an interior (cutaway)
Behind the interior's own art: a block (ink 4%, rx 16) 150 units wider each side, a cornice band, a pediment with an oculus,
pilasters (white 30%), arched windows on both wings, a base band. Phone sees only the interior; PC sees a building.
Leave out the pediment (and start the block lower) when another building stands right above it in the world: its roof showed under
that building's label in another scene's frame.

### A map's surroundings (a sea chart)
Behind a map of a country: a faint graticule (ink 3.5%, every 70 units, far past the PC edges), little bobbing waves scattered over
the sea only (skip a box around the land, the islands and any inset frame), a compass rose out at sea (white disc, ink ring, a
four-point star, the north point in the landmark red at 50%), two or three gulls on long loops. Inside the map's own group, so it
fades with the map.

### Lisbon behind several exteriors, never behind the interior next door
One far layer (haze, hills with roofs, the landmark, birds) for all the exteriors on a road; mask it in with a horizontal gradient
from where the interior's world ends (`<mask>` with a `userSpaceOnUse` white gradient 0 → 1 over ~130 units), so the hills never stand
behind the chamber while the camera travels.

### A closing board (summary on paper)
Paper colour, a dot grid (`<pattern>` 16 × 16, dot r 1 ink 10%), a soft light pool, the road as shadow (ink 8%, w 16, offset 2.5)
+ white (w 14) + dashed centre line (ink 20%, `1 7`) + the green trail drawn by the walker (dashoffset = L × (1 − t)), stops that
light with a squash + ring, then the loop arrow (below).

## 2. Flights and carry-overs

### Flight between two camera framings (the five dots)
```js
const A = scr(CAM_FROM, x0, y0), B = scr(CAM_TO, x1, y1), C = { x: (A.x + B.x) / 2, y: Math.min(A.y, B.y) - 110 - r * 12 };
const dot = el('circle', { r: 9 * CAM_FROM.s, fill: color, opacity: 0 }, $('#hud'));
tl.set(source, { opacity: 0 }, up).set(dot, { opacity: 1 }, up);                 // handover: the source hides as the flyer shows
flyArc(tl, dot, A, C, B, up, 2.1, { s1: .5 });                                   // lands at the size of what it becomes
camTo(tl, CAM_TO, T1 + .75, 1.4);                                                // after the last take-off, done before the first landing
fr(tl, dot, { opacity: 1 }, { opacity: 0, duration: .3, ease: 'none' }, up + 2.1);
```
Take-offs .14 apart (rank them so the landings run in the order the seats appear). Each arc a little higher than the one before.
The flyer is in `#hud` (screen space) and the camera may move freely between its take-off and its landing.

### Seeding on landing (the dot becomes its group)
```js
const fs = [...members].sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).map(s => s.node);
fr(tl, fs, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(3)', stagger: { amount: .45 } }, land - .05);
ripple(tl, ringAtLanding, land - .05, 6, 30, .7);
```

### Spray (a crowd out of one point: urn, door)
```js
const SPR = { amount: 1.4, from: 'center' };
fr(tl, nodes, { opacity: 0 }, { opacity: 1, duration: .12, ease: 'none', stagger: SPR }, at);
fr(tl, nodes, { x: i => src.x - P[i].x, scale: .3 }, { x: 0, scale: 1, duration: .75, ease: 'power1.inOut', stagger: SPR }, at); // x relative (nodes positioned by a parent translate)
fr(tl, nodes, { y: i => src.y - P[i].y }, { y: 0, duration: .75, ease: 'power3.out', stagger: SPR }, at);
```
(If the nodes are positioned by GSAP x/y themselves, tween from the source to their absolute x/y instead; the template does this.)

### In through one door, out through the next (a stream becomes its seats)
A stream flies into a building's door, the camera pushes into the door's light, cuts to the room; there the seats fountain up from
the room's own door (the bottom of the frame, "behind us"), front rows first, and a counter counts them as they land:
```js
const SRC = { x: 200, y: 780 }, SPR = { amount: 1.8 }, fs = front.map(s => s.f);      // front: seats sorted front row first
fr(tl, fs, { opacity: 0 }, { opacity: 1, duration: .12, ease: 'none', stagger: SPR }, r);
fr(tl, fs, { x: i => SRC.x - front[i].x, scale: .3 }, { x: 0, scale: 1, duration: .8, ease: 'power1.inOut', stagger: SPR }, r);
fr(tl, fs, { y: i => SRC.y - front[i].y }, { y: 0, duration: .8, ease: 'power3.out', stagger: SPR }, r);
fr(tl, C, { n: 0 }, { n: 230, duration: 1.8, ease: 'none' }, r + .7);                   // counts the landings, not the take-offs
$('#chamber').insertBefore($('#countG'), $('#seats'));                                    // the counter behind the seats: they fly over it
```
The receiving door reacts while the stream arrives: a halo that breathes with the arrivals (an **even** yoyo count, so it ends dark
before the push), and a ring at the last one:
```js
fr(tl, halo, { opacity: 0, scale: .7 }, { opacity: .6, scale: 1.15, duration: .26, ease: 'sine.inOut', yoyo: true, repeat: 7 }, firstArrival);
fr(tl, ring, { attr: { rx: 10, ry: 8 }, opacity: .8 }, { attr: { rx: 46, ry: 34 }, opacity: 0, duration: .6, ease: 'power2.out' }, lastArrival);
```

### A set that follows its scene's own state
The booth around a close-up ballot shows exactly as much as the room is dimmed: no timeline tweens of its own, so it can never
disagree with the dim.
```js
onTick(() => { const k = Math.min(1, (+gsap.getProperty('#dim', 'opacity') || 0) / .72); booth.setAttribute('opacity', k); pen.setAttribute('opacity', k); });
```
(Initialise `pen` with `setAttribute`, not `gsap.set`: an inline style would beat the attribute for ever.)

### Two storeys (two related steps, one camera move down)
Build the set as two layers in one group: the group fades in with the first step and out with the second; the upper layer also fades
with its own subject as the camera goes down, so a phone does not see the floor above as clutter under the caption.

### A traveller across a camera move (the programme)
Same as the flight, with a lift (`docIn` rotates −10° and scales 1.3 at the apex, back to .62 on landing), a squash on landing, and
the receiver reacts (the desk's bell rings: a hop on its holder).

### Iris (open a board from a point, close onto a point)
A `<clipPath>` circle driven by a proxy `{ r, cx, cy }` in `onTick`; open from the subject (r 0 → 900), close onto the next subject
(r → 0 at its position), and the full-size twin carries on from there.

## 3. Acting and weight

### Stamp with weight
```js
fr(tl, '#stamp', { y: SB }, { y: SB - 8, duration: .15, ease: 'power2.out' }, at - .15).to('#stamp', { y: SB, duration: .12, ease: 'power2.in' }, at); // lift
fr(tl, '#stamp', { opacity: 0 }, { opacity: 1, duration: .2 }, at);
fr(tl, '#stampIn', { scale: 3, rotation: -20 }, { scale: 1, rotation: -8, duration: .5, ease: 'back.out(2)' }, at);      // svgOrigin '0 0'
jolt(tl, ['#room', '#people', hall], at + .16);
```

### A card that acts (instead of a whole-card pop)
Build the card's icon, bubble and rule as separate groups, each hidden at build with its pivot:
```js
gsap.set(ic, { svgOrigin: '30 54', scale: .3, rotation: -14 }); gsap.set(bub, { svgOrigin: '47 54', scale: 0 }); gsap.set(rule, { svgOrigin: '14 91', scaleX: 0 });
// lit(card, at):
popIn(tl, card, at, 'back.out(1.8)', .5);
fr(tl, card.ic, { scale: .3, rotation: -14 }, { scale: 1, rotation: 0, duration: .5, ease: 'back.out(2.6)' }, at + .1);
fr(tl, card.bub, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(2)' }, at + .3);       // grows from its tail
fr(tl, card.rule, { scaleX: 0 }, { scaleX: 1, duration: .45, ease: 'power3.out' }, at + .48);
card.dots?.forEach((d, j) => fr(tl, d, { y: 0 }, { y: -4, duration: .12, ease: 'power1.out', yoyo: true, repeat: 3 }, at + .55 + j * .07)); // the little people hop
// earlier cards fade to a pale wash ON TOP of themselves (an opaque rect at .62), never group opacity (the room shows through)
```

### A row that lands (timelines, lists)
Row pops in from the left (`scale .7, x −20` → 1, `back.out(1.8)`), a ripple on its spine dot, its icon spins in
(`scale .4, rotation −24` → 1, `back.out(2.4)`), its prop reacts (an urn squashes `scaleY .86 scaleX 1.1` yoyo).

### A prop that does the action (the pencil writes)
```js
const PEN = { x: -120, y: 546, r: -92 };                                  // by its tip; r −92 = lying on the ledge, body to the left
onTick(() => { const a = PEN.r * Math.PI / 180, ex = PEN.x + 44 * Math.sin(a), ey = PEN.y - 44 * Math.cos(a);
  penG.setAttribute('transform', `translate(${PEN.x} ${PEN.y}) rotate(${PEN.r})`);
  penStr.setAttribute('d', `M-150 -240C-176 140 ${ex - 30} ${ey - 160} ${ex} ${ey}`); });       // the string follows its back end
fr(tl, PEN, P0, { x: 70.5, y: 431.5, r: 28, duration: .5, ease: 'power2.inOut' }, a - .2);    // up off the ledge, a right hand's lean
fr(tl, PEN, { x: 70.5, y: 431.5 }, { x: 83.5, y: 444.5, duration: .16, ease: 'none' }, a + .3); draw(tl, '#x1', a + .3, .16);
fr(tl, PEN, { x: 83.5, y: 444.5 }, { x: 83.5, y: 431.5, duration: .12, ease: 'power1.inOut' }, a + .46);
fr(tl, PEN, { x: 83.5, y: 431.5 }, { x: 70.5, y: 444.5, duration: .16, ease: 'none' }, a + .58); draw(tl, '#x2', a + .58, .16);
fr(tl, PEN, { x: 70.5, y: 444.5, r: 28 }, { ...P0, duration: .55, ease: 'power2.inOut' }, a + .85);   // back down
```
The pencil sits after the paper in the DOM (over it). Hang the string from the side the other actors do not enter from.

### Characters
- A crowd turns to look: `href(tl, P, 'char-p-look', t)` + `mirror()` for those on the right; swap back after ≥ 1.2.
- A badge lands on someone: it falls from −60 with −40° rotation (`power2.in` .45), they squash on contact (`land(.84)`), switch to
  a wave pose, the others cheer staggered .07.
- A walk never starts before the walker has landed from a hop; if it must arrive at the same time, shorten it.
- A queue moves up as each person steps forward (stagger .05), nobody stands behind anybody (spacing ≥ sprite width + 10).
- People leave a group from where they sit: start at their block's front-row centroid, scale .3 → 1 on an up-and-down arc to the
  floor, land with a squash.

## 4. Payoffs

### The loop arrow (back to the start)
```js
const back = el('path', { d: 'M328 490Q378 490 378 442V214Q378 172 338 172', fill: 'none', stroke: '#046A38', 'stroke-width': 3.2, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, board);
const head = el('path', { d: 'M341 163L327 172L341 181Z', fill: '#046A38', stroke: '#046A38', 'stroke-width': 2, 'stroke-linejoin': 'round', opacity: 0 }, board);
gsap.set(head, { svgOrigin: '334 172', scale: 0 });
fr(tl, back, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: .8, ease: 'power2.inOut' }, at);
fr(tl, head, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: .3, ease: 'back.out(2.6)' }, at + .72);
// then the first stop pulses (ring) and squashes again
```
Run it in the free lane right of the longest label (x ≈ 378 on a 400 stage).

### The burst
The thing that started the story (a vote, an idea) goes into its container (urn squash), and the result comes out of it (spray).

### The arrival (the journey's last stop)
When the walker reaches the last stop: paper confetti fountains from its icon and falls back past it, then a stamp naming what was
made (LEI) lifts, slams beside the label (outside the label's width) and the board dips. Confetti as plain `fromTo` pairs, no keyframes:
```js
BURST.forEach((p, k) => { const at = end + .05 + (k % 5) * .03;                  // p: { r: rect, dx, dy, rot } fanned over the upper half
  fr(tl, p.r, { opacity: 0 }, { opacity: 1, duration: .08, ease: 'none' }, at);
  fr(tl, p.r, { x: bx, rotation: 0 }, { x: bx + p.dx * 1.6, rotation: p.rot, duration: 1.1, ease: 'power1.out' }, at);
  fr(tl, p.r, { y: by }, { y: by + p.dy, duration: .45, ease: 'power2.out' }, at);
  fr(tl, p.r, { y: by + p.dy }, { y: by + p.dy + 46, duration: .65, ease: 'power2.in' }, at + .45);
  fr(tl, p.r, { opacity: 1 }, { opacity: 0, duration: .3, ease: 'none' }, at + .85); });
fr(tl, stamp, { opacity: 0 }, { opacity: 1, duration: .12 }, s);
fr(tl, stampIn, { scale: 3, rotation: -22 }, { scale: 1, rotation: -8, duration: .5, ease: 'back.out(2)' }, s);   // svgOrigin '0 0'
fr(tl, board, { y: 0 }, { y: 3, duration: .06, ease: 'power2.out' }, s + .16);
fr(tl, board, { y: 3 }, { y: 0, duration: .45, ease: 'elastic.out(1,.35)' }, s + .22);
```
Choose the payoff by the story's shape: a cycle gets the loop arrow (back to the start); a journey gets the arrival.

### Settling (things that stay where they land)
A payoff that fades out leaves the rest frame empty. Confetti, a dropped paper, petals: compute each piece's landing time from its own
path and freeze it there, lying flat. Per piece at build time (y(t) = y0 + s·t + g·t², ground gy spread by index, never by `rnd()`):
```js
CONF.forEach((p, i) => { const s = Math.sin(p.a) * p.v, gy = 568 + (i * 37) % 29 - Y0;
  p.lt = (-s + Math.sqrt(s * s + 4 * G * gy)) / (2 * G); const c = Math.cos(p.lt * p.fl * 6); p.sx = Math.sign(c || 1) * Math.max(.55, Math.abs(c)); });
const T_END = Math.max(...CONF.map(p => p.lt)) + .02;  // tween the proxy to T_END (at the fountain's own speed): all are down at the rest
onTick(() => CONF.forEach(p => { const t = CF.t, u = Math.min(t, p.lt), down = t >= p.lt; if (t <= 0) return p.r.setAttribute('opacity', 0);
  p.r.setAttribute('opacity', 1); p.r.setAttribute('transform', `translate(${X0 + Math.cos(p.a) * p.v * u} ${Y0 + Math.sin(p.a) * p.v * u + G * u * u}) rotate(${p.spin * u}) scale(${down ? p.sx : Math.cos(u * p.fl * 6)} ${down ? .45 : 1})`); }));
```
The next segment fades the whole group at .05.

### An opaque building in the phase's colour
Ink at 4% over the sky lets the far layer (a bridge, roofs) show through a façade. Give it a base in the page colour, then the ink
tones: `<rect … style="fill:var(--bgc)"/><rect … fill="#1C2621" opacity=".07"/>`. `--bgc` is tweened per phase, so it still takes
every phase's tint. Windows: a reveal (ink 8–10%), bright glass (`#F3F8FA`, opaque), a white glint, ink mullions, a sill. White at 55%
for glass reads as washed out. Stand it on the street: steps, a pavement and a kerb, lamps.

### Sun on the back wall (a room whose floor is hidden)
When a table covers the floor, the window's floor patch hides under it. Cast the window onto the back wall too, above the furniture:
a white parallelogram (opacity ~.55) offset from the window, with a faint cross of mullions, inside the breathing group. On a phone
this is the patch that reads. Put the room's windows inside the phone's width too, or a phone sees only their light.

### Tap tiles (every choice panel)
One language for every tap: a white tile, a large icon on a cream disc (`#F6F0E4`, 58 px), the label under it, a springy pop when
picked, then the panel goes (~300 ms later). Two choices: two tiles; four: a 2 × 2 grid. Marks (✓ ✕ ? – …) are stroked paths with
round caps, never font glyphs (a zero-length segment `M0 6h0` is a dot):
```css
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.tile{display:flex;flex-direction:column;align-items:center;gap:6px;border:2px solid var(--line);background:#fff;border-radius:16px;padding:10px 8px;font-weight:800}
.tile .tdisc{width:58px;height:58px;border-radius:50%;background:#F6F0E4;display:grid;place-items:center}
.tile.picked{border-color:var(--green);background:#F1F8F3;animation:tilePop .42s cubic-bezier(.34,1.56,.64,1)}
.tile.picked .tdisc{animation:discPop .5s cubic-bezier(.34,1.56,.64,1)}
@keyframes tilePop{0%{transform:scale(.93)}60%{transform:scale(1.05)}100%{transform:scale(1)}}
@keyframes discPop{0%{transform:scale(.78)}55%{transform:scale(1.2)}100%{transform:scale(1)}}
```
```js
const MARK = { ask: 'M-3.6 -3.4a3.8 3.8 0 1 1 5.4 3.4c-1.3 .7 -1.8 1.4 -1.8 2.8M0 6.6h0', wait: 'M-5 0h0M0 0h0M5 0h0',
  yes: 'M-5 .4l3.4 3.6l6.8 -7.4', no: 'M-4.4 -4.4l8.8 8.8M4.4 -4.4l-8.8 8.8', abs: 'M-5 0h10' };  // stroke-width 2.8, linecap round
```

### A grid of seats that reads by party
A d'Hondt result drawn in d'Hondt order scatters a party across the grid. Fill the grid column by column in party order (the dots can
still *pop* in the order they were won), and ring the subject party's seats as one rounded block, not one ring per dot. Keep the
labels under it clear of the last row.

### Breathing life on still screens (boards, doorways)
SMIL only. A board's light pool: `<animate attributeName="opacity" values=".72;1;.72" dur="7.4s"/>`; its paper (the dot grid) drifts:
`animateTransform translate "0 0;7 5;0 0" 24s`; the walker breathes on top of what `onTick` writes, with
`<animateTransform type="scale" additive="sum" values="1 1;.975 1.035;1 1" dur="2.6s"/>` (origin at its feet). A doorway after a
stream: a group the timeline fades in and out, holding an SMIL-breathing glow.

## 5. Comparing old and new
```js
const CLASSIC = /[?&]classic=1/.test(location.search);
if (!CLASSIC) { /* all sets */ }
```
Proxies used by timeline beats (the pencil's `PEN`) are defined outside that block, so the classic version still runs.
