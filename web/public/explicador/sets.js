/* "Como funciona o Parlamento" · the set library (backgrounds), style "Pontos". Plain script, no modules: works from file://.
   Load order: gsap → <svg> with <defs id="defs"> → art.js → sets.js → engine.js → the part. Self-contained: needs only the DOM.
   art.js draws the things (people, buildings, props); this file draws the places they stand in, so every part stands in the same ones:
   the chamber's hall, the arched window, Lisbon on the horizon, the street lamp, the Conselho's room, the closing board's paper.
   Sets are ink and white at low opacity over the phase colour, so each takes the tint of the phase it is in; only the Conselho's room
   is opaque (it is inside a building). Ambient life is SMIL (the engine pauses it while the page moves): birds,
   clouds, a lamp's glow breathing. Never dust, never parallax, never a light patch on the floor (STYLE.md §9).
   A part keeps the *placing* (which set, where, when it shows); the set keeps the *drawing*. Change a set here, all three parts follow. */
const SETS = (() => {
  const INK = '#1C2621';
  // set tokens (STYLE.md §1, art neutrals): one value per material, every part uses these
  const C = {
    ink: INK, lamp: '#FFE7A0', metal: '#4F5B57', roof: '#B7745F', bridge: '#C0675A',
    wall: '#F3ECDF', dado: '#E7DCC8', rail: '#FBF7EF', floor: '#E6D6BC', floorLine: '#D3C5AD', // São Bento stone, the Conselho's room
    paper: '#F2F2EC', booth: '#DDE5E0', curtain: '#C2CFC7', post: '#C6D3CB', wood: '#D4A16E', wood2: '#B98553',
  };
  const N = (v, d = 1) => +(+v).toFixed(d);
  const mk = (tag, attrs = {}, parent) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
  // a seeded random (Park-Miller): a set that scatters things (roofs) takes the part's own, so the part's other draws keep their places
  const rng = seed => (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed);
  const SPL = '.45 0 .55 1';
  // ambient loops: a value breathing (opacity of a lamp's glow) and a small drift (a curtain), sine-like in and out
  const loop = (attr, values, dur, begin = 0) => `<animate attributeName="${attr}" values="${values}" dur="${dur}s" begin="${begin}s" calcMode="spline" keySplines="${values.split(';').slice(1).map(() => SPL).join(';')}" repeatCount="indefinite"/>`;
  const drift = (dx, dy, dur, begin = 0) => `<animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy};0 0" dur="${dur}s" begin="${begin}s" calcMode="spline" keySplines="${SPL};${SPL}" repeatCount="indefinite"/>`;

  /* the outside, seen through a room's windows: a pale sky in the glass, clouds drifting past, now and then a small flock crossing.
     Real things passing, repeatable, never particles. glass: the panes' path d strings (parent units); box: the span they cover;
     over: html drawn on top (the mullions). SMIL only: the engine pauses it while the page moves, a scrub never touches it. */
  let OUTSIDE_N = 0;
  function outside(parent, glass, box, o = {}) {
    const id = 'outside' + (++OUTSIDE_N), k = o.k || 1, { x0, x1, y0, y1 } = box, W = x1 - x0, H = y1 - y0, f = v => +(+v).toFixed(1);
    let s = `<defs><clipPath id="${id}">${glass.map(d => `<path d="${d}"/>`).join('')}</clipPath></defs><g clip-path="url(#${id})">` +
      `<rect x="${f(x0)}" y="${f(y0)}" width="${f(W)}" height="${f(H)}" fill="#CFE3F2" opacity="${o.sky ?? .6}"/>`;
    // clouds: about one per 200 units of wall, two heights mid-glass (arch tops are often off screen), ~5 units a second left to right; each wraps round off the glass
    const n = Math.max(2, Math.round(W / 200));
    for (let i = 0; i < n; i++) { const w = (36 + (i * 37) % 24) * k, y = y0 + H * (i % 2 ? .52 : .3), dur = f((W + w + 60 * k) / (5 * k) * (1 + (i % 3) * .2));
      s += `<use href="#${['prop-cloud', 'prop-cloud-b', 'prop-cloud-c'][i % 3]}" x="${f(x0 - w - 30 * k)}" y="${f(y)}" width="${f(w)}" height="${f(w * .45)}">` +
        `<animateTransform attributeName="transform" type="translate" values="0 0;${f(W + w + 60 * k)} 0" dur="${dur}s" begin="${f(-dur * (i + .5) / n)}s" repeatCount="indefinite"/></use>`; }
    // the flock: three birds in a loose V cross the whole wall, then the sky is quiet for a while
    const cross = f(W / (45 * k)), period = f(cross + (o.pause ?? 10)), yb = y0 + H * .44;
    [[0, 0, 1], [-15, 7, .8], [-27, -5, .9]].forEach(([dx, dy, sc], j) => { const b = 5 * k * sc, fl = (u, v) => `M${f(-b)} ${f(u)}Q${f(-b * .4)} ${f(v)} 0 0Q${f(b * .4)} ${f(v)} ${f(b)} ${f(u)}`;
      s += `<g opacity=".5"><path fill="none" stroke="#1C2621" stroke-width="${f(1.6 * k)}" stroke-linecap="round" d="${fl(0, -b * .6)}">` +
        `<animate attributeName="d" values="${fl(0, -b * .6)};${fl(-b * .4, b * .2)};${fl(0, -b * .6)}" dur="${(.62 + j * .07).toFixed(2)}s" repeatCount="indefinite"/></path>` +
        `<animateMotion path="M${f(x0 - 40 * k + dx * k)} ${f(yb + dy * k)}C${f(x0 + W * .35)} ${f(yb - 20 * k + dy * k)} ${f(x0 + W * .65)} ${f(yb + 16 * k + dy * k)} ${f(x1 + 40 * k + dx * k)} ${f(yb - 6 * k + dy * k)}"` +
        ` dur="${period}s" keyPoints="0;1;1" keyTimes="0;${(cross / period).toFixed(3)};1" calcMode="linear" begin="${o.begin ?? -2}s" repeatCount="indefinite"/></g>`; });
    const g = mk('g', {}); g.innerHTML = s + '</g>' + (o.over || '');
    o.before ? parent.insertBefore(g, o.before) : parent.appendChild(g); return g;
  }

  /* the shared paint: added to #defs once, on first use. set-floor is bbox-relative (a floor rect fades from its own top);
     a hall makes its own user-space floor fade (its floor can run far down). */
  let ready = false;
  function defs() { if (ready) return; ready = true;
    document.getElementById('defs').insertAdjacentHTML('beforeend', `
      <radialGradient id="set-pool"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".55" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="set-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient>
      <linearGradient id="set-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}" stop-opacity=".06"/><stop offset="1" stop-color="${INK}" stop-opacity=".02"/></linearGradient>
      <radialGradient id="set-lamp"><stop offset="0" stop-color="${C.lamp}" stop-opacity=".9"/><stop offset="1" stop-color="${C.lamp}" stop-opacity="0"/></radialGradient>
      <pattern id="set-grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1" fill="${INK}" opacity=".1"/></pattern>`); }

  // the light pool: screen space, behind the world. A flat page reads as lit, with a centre to look at.
  function pool() { defs(); document.getElementById('svg').insertBefore(mk('ellipse', { cx: 200, cy: 430, rx: 440, ry: 420, fill: 'url(#set-pool)' }), document.getElementById('world')); }

  // a bird crossing from x0 to x1 at height y (k: size), flapping; SMIL, so it never touches the story's timeline
  const bird = (x0, x1, y, dur, begin, k) => `<g opacity=".35"><path fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" d="M-${5 * k} 0Q-${2 * k} -${3 * k} 0 0Q${2 * k} -${3 * k} ${5 * k} 0">` +
    `<animate attributeName="d" values="M-${5 * k} 0Q-${2 * k} -${3 * k} 0 0Q${2 * k} -${3 * k} ${5 * k} 0;M-${5 * k} -${2 * k}Q-${2 * k} ${k} 0 0Q${2 * k} ${k} ${5 * k} -${2 * k};M-${5 * k} 0Q-${2 * k} -${3 * k} 0 0Q${2 * k} -${3 * k} ${5 * k} 0" dur=".7s" repeatCount="indefinite"/></path>` +
    `<animateMotion path="M${x0} ${y}C${x0 + (x1 - x0) * .33} ${y - 30} ${x0 + (x1 - x0) * .66} ${y + 20} ${x1} ${y - 10}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></g>`;

  // a street lamp standing at (x, y), its glow breathing (b: the loop's offset, so a row of them never pulses in step)
  const lamp = (x, y, b = 0) => { defs(); return `<g transform="translate(${x} ${y})"><ellipse cy="1" rx="9" ry="2" fill="${INK}" opacity=".12"/><rect x="-2" y="-64" width="4" height="65" rx="2" fill="${C.metal}"/>` +
    `<rect x="-5" y="-6" width="10" height="6" rx="2" fill="${C.metal}"/><circle cy="-76" r="16" fill="url(#set-lamp)" opacity=".5">${loop('opacity', '.35;.6;.35', 4.4, -b)}</circle>` +
    `<path d="M-7 -70h14l-2 -12h-10z" fill="${C.lamp}"/><path d="M-9 -70h18v3h-18zM-6 -84h12l-6 -6z" fill="${C.metal}"/></g>`; };

  /* THE ARCHED WINDOW, the only one: a reveal, bright glass, the mullion and two transoms, a catch-light, the sill. r: the glass's
     half-width; top: the arch's springing frame (the glass's apex sits at top + 2); bot: the glass's foot. Proportions are the hall's
     (r 28, top 186, bot 448), scaled by r. glass(x) is the pane's outline, for outside(): the sky and clouds go behind the bars. */
  const W = {
    glass: (x, r, top, bot) => `M${x - r} ${bot}V${N(top + r + 2)}a${r} ${r} 0 0 1 ${2 * r} 0V${bot}z`,
    bars: (x, r, top, bot, sw) => `<path d="M${x} ${N(top + 4 * r / 28)}V${bot}M${x - r} ${N(top + (bot - top) * 114 / 262)}H${x + r}M${x - r} ${N(top + (bot - top) * 194 / 262)}H${x + r}" stroke="${INK}" stroke-opacity=".08" stroke-width="${N(sw ?? 2.6 * Math.min(1, r / 28), 2)}"/>`,
  };
  function arch(x, r, top, bot) { const k = r / 28;
    return `<path d="M${N(x - r - 6 * k)} ${N(bot + 4 * k)}V${N(top + r)}a${N(r + 6 * k)} ${N(r + 6 * k)} 0 0 1 ${N(2 * r + 12 * k)} 0V${N(bot + 4 * k)}z" fill="${INK}" opacity=".06"/>` +
      `<path d="${W.glass(x, r, top, bot)}" fill="#fff" opacity=".62"/>` + W.bars(x, r, top, bot) +
      `<path d="M${N(x - 20 * k)} ${N(top + 50 * k)}a${N(20 * k)} ${N(20 * k)} 0 0 1 ${N(14 * k)} ${N(-22 * k)}" stroke="#fff" stroke-width="${N(3 * Math.min(1, k * 1.1), 2)}" stroke-linecap="round" fill="none" opacity=".9"/>` +
      `<rect x="${N(x - r - 12 * k)}" y="${N(bot + 2 * k)}" width="${N(2 * r + 24 * k)}" height="${N(8 * k)}" rx="${N(4 * k)}" fill="${INK}" opacity=".07"/>`; }
  // a row of arched windows with the outside through them (sky, clouds, a passing flock), the bars drawn again over it
  function arches(parent, xs, r, top, bot, o = {}) {
    const g = mk('g', {}, parent); g.innerHTML = xs.map(x => arch(x, r, top, bot)).join('');
    outside(g, xs.map(x => W.glass(x, r, top, bot)), { x0: Math.min(...xs) - r - 12, x1: Math.max(...xs) + r + 12, y0: top, y1: bot },
      { ...o, over: xs.map(x => W.bars(x, r, top, bot)).join('') });
    return g; }

  const rug = (cx, cy, rx, ry, rx2, ry2, op = .05) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${INK}" opacity="${op}"/><ellipse cx="${cx}" cy="${cy}" rx="${rx2}" ry="${ry2}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`;

  /* THE CHAMBER'S HALL (world units, behind the hemicycle): the same room in every part. A cornice, tall arched windows every 140 with
     pilasters between, a panelled dado with its rail, the skirting, the floor, a rug under the Mesa. Wide enough for a desktop window
     (x −900…1300). Seats: x 12–388, y 372–566. o.floorTo: where the floor's fade ends (it runs on down in Part 3, under the proposers'
     row); o.rugs: [cx, cy, rx, ry, rx2, ry2, opacity] each. Returns the group; the part decides when it shows (it fades it with the chamber). */
  function hall(world, before, o = {}) { defs();
    const id = o.id || 'hall', floorTo = o.floorTo ?? 1006, H = mk('g', { id }); world.insertBefore(H, before);
    document.getElementById('defs').insertAdjacentHTML('beforeend', `<linearGradient id="${id}Floor" gradientUnits="userSpaceOnUse" x1="0" y1="586" x2="0" y2="${floorTo}"><stop offset="0" stop-color="${INK}" stop-opacity=".06"/><stop offset="1" stop-color="${INK}" stop-opacity=".02"/></linearGradient>`);
    const WX = []; for (let x = -720; x <= 1120; x += 140) WX.push(x); // window centres (one at 200)
    let s = `<rect x="-900" y="586" width="2200" height="${o.floorH ?? 420}" fill="url(#${id}Floor)"/>` +
      `<rect x="-900" y="498" width="2200" height="88" fill="${INK}" opacity=".035"/><rect x="-900" y="496" width="2200" height="5" fill="${INK}" opacity=".05"/>`; // panelling + its rail
    for (let x = -880; x < 1300; x += 44) s += `<rect x="${x}" y="510" width="30" height="64" rx="5" fill="${INK}" opacity=".025"/>`;
    s += `<rect x="-900" y="584" width="2200" height="4" fill="${INK}" opacity=".08"/>`; // skirting
    WX.forEach(x => s += `<rect x="${x + 58}" y="150" width="24" height="346" rx="4" fill="${INK}" opacity=".04"/>`); // pilasters
    s += `<rect x="-900" y="132" width="2200" height="18" fill="${INK}" opacity=".05"/><rect x="-900" y="150" width="2200" height="4" fill="${INK}" opacity=".04"/>`; // cornice
    s += (o.rugs || [[200, 676, 150, 30, 128, 22]]).map(r => rug(...r)).join('');
    H.innerHTML = s; arches(H, WX, 28, 186, 448);
    return H; }

  /* LISBON ON THE HORIZON (behind São Bento, Belém, the press): a haze, a far hill with roofs (pitched tops), the 25 de Abril bridge, a
     nearer hill, birds. No parallax: it stays put, its life is the birds and the clouds. o: x0, x1 (the span), ground (the hills' foot,
     roofs stand 12 above it), bottom (how far down the fill runs, default ground), hills [[y0, amp, seed, opacity] far, near],
     rnd (the part's seeded random), inset (where roofs start/stop inside the span), bridge { x, deck, s, bottom } (x: the deck's left
     end), birds [[x0, x1, y, dur, begin, k]]. Returns the markup. */
  function far(o) { defs();
    const { x0, x1, ground, rnd } = o, bottom = o.bottom ?? ground, inset = o.inset ?? 40;
    const hill = (y0, amp, seed, op) => { let d = `M${x0} ${ground}`; for (let x = x0; x <= x1; x += 40) d += `L${x} ${N(y0 - amp * (.5 + .5 * Math.sin(x / 170 + seed) * Math.cos(x / 61 + seed * 2)))}`;
      return `<path d="${d}L${x1} ${bottom}L${x0} ${bottom}Z" fill="${INK}" opacity="${op}"/>`; };
    let f = `<rect x="${x0}" y="380" width="${x1 - x0}" height="${ground - 380}" fill="url(#set-haze)"/>` + hill(...o.hills[0]);
    for (let x = x0 + inset; x < x1 - inset; x += 18 + rnd() * 22) { const w = 14 + rnd() * 16, h = 10 + rnd() * 18, y = ground - 12 - h - rnd() * 18;
      f += `<rect x="${N(x)}" y="${N(y)}" width="${N(w)}" height="${N(bottom - y)}" rx="2" fill="${INK}" opacity=".045"/><path d="M${N(x - 1)} ${N(y + 1)}L${N(x + w / 2)} ${N(y - 6)}L${N(x + w + 1)} ${N(y + 1)}Z" fill="${C.roof}" opacity=".16"/>`; }
    if (o.bridge) { const { x, deck, s = 1 } = o.bridge, bb = o.bridge.bottom ?? bottom, t1 = N(x + 104 * s), t2 = N(x + 294 * s), top = N(deck - 72 * s), lo = N(deck + 4 * s), w = N(8 * s);
      f += `<g opacity=".3" fill="${C.bridge}"><rect x="${N(t1 - w / 2)}" y="${top}" width="${w}" height="${N(bb - top)}" rx="2"/><rect x="${N(t2 - w / 2)}" y="${top}" width="${w}" height="${N(bb - top)}" rx="2"/><rect x="${x}" y="${deck}" width="${N(420 * s)}" height="${N(7 * s)}" rx="2"/>` +
        `<path d="M${x} ${lo}Q${t1} ${lo} ${t1} ${N(lo - 72 * s)}Q${t1} ${lo} ${N(x + 200 * s)} ${lo}Q${t2} ${lo} ${t2} ${N(lo - 72 * s)}Q${t2} ${lo} ${N(x + 420 * s)} ${lo}" stroke="${C.bridge}" stroke-width="2" fill="none"/></g>`; }
    f += hill(...o.hills[1]);
    return f + (o.birds || []).map(b => bird(...b)).join(''); }

  /* THE CONSELHO'S ROOM, inside (around bld-conselho, Parts 2 and 3): the wall, its rail and dado, the floor, two more windows either
     side of the room, run on across a desktop's view. cx/cy: the room's top-left (bld-conselho's 400×300); x0/x1: the span; top: where
     the wall starts; band: a 12-high cornice band at the top; cornice: a line over the windows; windows: dx from cx. */
  function conselhoInside(o) {
    const { cx, cy, x0, x1, top } = o, w = x1 - x0;
    let s = `<rect x="${x0}" y="${top}" width="${w}" height="${cy + 150 - top}" fill="${C.wall}"/>` + (o.band ? `<rect x="${x0}" y="${top}" width="${w}" height="12" fill="${C.dado}"/>` : '') +
      `<rect x="${x0}" y="${cy + 150}" width="${w}" height="50" fill="${C.dado}"/><rect x="${x0}" y="${cy + 146}" width="${w}" height="6" fill="${C.rail}"/>` +
      `<rect x="${x0}" y="${cy + 200}" width="${w}" height="420" fill="${C.floor}"/><rect x="${x0}" y="${cy + 198}" width="${w}" height="5" fill="${C.floorLine}"/>` +
      (o.cornice ? `<rect x="${x0}" y="${cy - 30}" width="${w}" height="10" fill="${C.dado}"/>` : '');
    (o.windows || []).forEach(dx => s += `<use href="#prop-window" x="${cx + dx}" y="${cy + 44}" width="64" height="84"/>`);
    return s; }

  // the calçada portuguesa: rows of waves in ink (the classic Lisbon square) from x0 to x1, y0 to y1
  function calcada(x0, x1, y0, y1) { let s = ''; for (let y = y0, r = 0; y < y1; y += 13, r++) { let d = `M${x0} ${y}`; for (let x = x0; x < x1; x += 26) d += `q6.5 ${r % 2 ? 5 : -5} 13 0t13 0`;
    s += `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".07" stroke-width="3.2" stroke-linecap="round"/>`; } return s; }

  /* THE CLOSING BOARD'S PAPER (stage units, every part's last scene): the paper, a faint dot grid drifting, a pool of light breathing
     behind the stops, the road as a white lane with a dashed centre line. d: the road's path; cy: the light's centre. The part draws
     its own stops, walker and green trail over it. ?classic=1: the bare paper and a plain road. */
  function boardPaper(g, d, { cy = 330, classic = false } = {}) { defs();
    mk('rect', { x: -2000, y: -300, width: 4400, height: 1400, fill: C.paper }, g);
    if (classic) { mk('path', { d, fill: 'none', stroke: INK, 'stroke-opacity': .08, 'stroke-width': 12, 'stroke-linecap': 'round' }, g); return; }
    g.insertAdjacentHTML('beforeend', `<rect x="-2000" y="-300" width="4400" height="1400" fill="url(#set-grid)">${drift(7, 5, 24)}</rect>` +
      `<ellipse cx="200" cy="${cy}" rx="330" ry="300" fill="url(#set-pool)">${loop('opacity', '.72;1;.72', 7.4)}</ellipse>` +
      `<path d="${d}" transform="translate(0 2.5)" fill="none" stroke="${INK}" stroke-opacity=".08" stroke-width="16" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".2" stroke-width="1.6" stroke-dasharray="1 7" stroke-linecap="round"/>`); }

  /* THE BOOTH, close up (Parts 1 and 2: the reader's own ballot). Drawn in booth units with the ledge's top at y 98 (Part 1's own
     numbers), placed by translate(x, ledge) scale(k). The panel and the ledge run ±1000 (past a PC's edges at this camera), the curtain
     hangs on the left with its folded edge at x −196 (off a phone), a warm lamp from above, an eyelet on the panel for the pencil's cord.
     Returns the group and the eyelet in parent units. */
  function booth(parent, o = {}) { defs(); const x = o.x || 0, ly = o.ledge ?? 98, k = o.k || 1;
    const g = mk('g', { transform: `translate(${x} ${ly}) scale(${k}) translate(0 -98)` });
    const folds = [...Array(10)].map((_, i) => `<rect x="${-980 + i * 78}" y="-700" width="30" height="1080" rx="15" fill="${INK}" opacity=".06"/>`).join('');
    g.innerHTML = `
      <rect x="-1000" y="-700" width="2000" height="1120" fill="${C.booth}"/>
      <rect x="-150" y="-700" width="300" height="980" rx="12" fill="${INK}" opacity=".035"/>
      <rect x="600" y="-700" width="28" height="1120" rx="12" fill="${C.post}"/>
      <ellipse cx="0" cy="-60" rx="170" ry="140" fill="url(#set-lamp)" opacity=".5">${loop('opacity', '.4;.58;.4', 6)}</ellipse>
      <ellipse cx="0" cy="126" rx="1000" ry="7" fill="${INK}" opacity=".1"/>
      <rect x="-1000" y="100" width="2000" height="22" fill="${C.wood2}"/><rect x="-1000" y="98" width="2000" height="12" fill="${C.wood}"/>
      <rect x="-1000" y="122" width="2000" height="300" fill="${INK}" opacity=".05"/>
      <g transform="translate(-106 -20)"><rect x="-5" y="-9" width="10" height="18" rx="5" fill="${C.post}"/><circle r="5" fill="#8B958E"/><circle r="2.4" fill="${C.booth}"/></g>
      <g><path d="M-1000 -700H-206C-196 -560 -214 -420 -198 -280S-212 0 -196 140S-206 300 -200 420H-1000Z" fill="${C.curtain}"/>${folds}
        <path d="M-206 -700C-196 -560 -214 -420 -198 -280S-212 0 -196 140S-206 300 -200 420H-224C-230 300 -220 140 -236 0S-222 -420 -232 -700Z" fill="${INK}" opacity=".07"/>
        ${drift(3, 0, 7.5)}</g>`;
    o.before ? parent.insertBefore(g, o.before) : parent.appendChild(g);
    return { g, eye: { x: x - 106 * k, y: ly - 118 * k } }; }

  /* the booth's pencil on its cord: a pencil moved by its tip (pen: { x, y, r }, r in degrees, 0 = tip down), its cord of fixed length
     from the eyelet, sagging by the slack. Returns update(pen): call it every frame (the part's onTick). parent units throughout. */
  function cordPencil(parent, o) { const len = o.len, w = o.w || len * 5 / 32, eye = o.eye, cord = o.cord;
    const str = mk('path', { stroke: INK, 'stroke-opacity': .35, 'stroke-width': o.sw || 1, fill: 'none' }), pos = mk('g', {});
    mk('use', { href: '#prop-pencil', x: -w / 2, y: -len, width: w, height: len }, pos);
    o.before ? (parent.insertBefore(str, o.before), parent.insertBefore(pos, o.before)) : (parent.appendChild(str), parent.appendChild(pos));
    return pen => { const a = pen.r * Math.PI / 180, ex = pen.x + len * Math.sin(a), ey = pen.y - len * Math.cos(a);
      pos.setAttribute('transform', `translate(${pen.x.toFixed(2)} ${pen.y.toFixed(2)}) rotate(${pen.r.toFixed(2)})`);
      const d = Math.hypot(ex - eye.x, ey - eye.y), sag = Math.sqrt(Math.max(0, cord * cord - d * d)) * .5;
      str.setAttribute('d', `M${eye.x} ${eye.y}Q${N((eye.x + ex) / 2 - 6 * len / 32)} ${N((eye.y + ey) / 2 + sag)} ${N(ex)} ${N(ey)}`); }; }

  /* THE BALLOT's paper, the only one: art.js's sheet with "BOLETIM DE VOTO" in its header band. cx, bottom, h in parent units;
     the rows are the part's (they differ: Part 1 lists names small, Part 2 reads them under a magnifier). Returns the scale (h / 170). */
  function ballotSheet(parent, { cx = 0, bottom, h }) { const s = h / 170;
    mk('use', ART.attrs('prop-ballot-sheet', cx, bottom, h), parent);
    const t = mk('text', { x: cx, y: N(bottom - h + 25 * s), 'text-anchor': 'middle', 'font-size': N(7.4 * s, 2), 'font-weight': 800, fill: '#56625B', 'letter-spacing': N(1.4 * s, 2) }, parent);
    t.textContent = 'BOLETIM DE VOTO'; return s; }

  /* A PLACE'S NAME, the only style: caps on the ground in front of the building (Assembleia da República, Palácio de Belém, Imprensa
     Nacional). Not a street sign: every part names its places the same way. */
  function placeName(parent, text, x, y, o = {}) { const t = mk('text', { x, y, 'text-anchor': 'middle', 'font-size': o.size || 12, 'font-weight': 800, fill: '#56625B', 'letter-spacing': 1.2, ...(o.id ? { id: o.id } : {}) }, parent);
    t.textContent = text; return t; }

  /* A CLOCK THAT SHOWS A NUMBER (art.js prop-clock-face / -hour / -min). The one clock to use whenever the time on it comes from data:
     art.js's prop-clock has fixed SMIL hands. Drawn centred on (cx, cy) with radius r. Returns { g, set(h) }: h is the time in hours
     (8 = eight o'clock, 8.5 = half past), any real number; the hour hand turns h·30°, the minute hand (h mod 1)·360°, so a tween of h from
     8 to 19 is a time-lapse. Call set(h) from the part's onTick, with h read from a proxy the timeline tweens (scrub-safe). */
  function clock(parent, o = {}) { const { cx = 0, cy = 0, r = 20 } = o, g = mk('g', { transform: `translate(${cx} ${cy})` }, parent), d = 2 * r;
    const face = mk('use', { href: '#prop-clock-face', x: -r, y: -r, width: d, height: d }, g);
    const hh = mk('g', {}, g), hm = mk('g', {}, g);
    mk('use', { href: '#prop-clock-hour', x: -r, y: -r, width: d, height: d }, hh); mk('use', { href: '#prop-clock-min', x: -r, y: -r, width: d, height: d }, hm);
    mk('circle', { r: N(r * .12, 2), fill: '#DA291C' }, g); // the pin that holds the hands
    return { g, face, set(h) { hh.setAttribute('transform', `rotate(${N(h * 30, 2)})`); hm.setAttribute('transform', `rotate(${N((h % 1) * 360, 2)})`); } }; }

  /* CANDLES ON A CAKE (art.js prop-cake, prop-candle, prop-candle-off). n candles evenly round an ellipse (cx, cy = its centre, rx, ry),
     the back ones first so the front ones overlap them; w × h is one candle. Returns the <use>s in order, so the part can light one
     (swap href prop-candle-off → prop-candle) or pop them in a stagger. o.colors: the sticks' colours, in turn. */
  function candles(parent, n, o = {}) { const { cx = 0, cy = 0, rx = 21, ry = 3.6, w = 3.2, h = 8.5 } = o, cols = o.colors || ['#8FBFD8', '#F4A89A', '#A9D6B5', '#F2D08A'];
    const at = [...Array(n)].map((_, i) => { const a = Math.PI * 2 * i / n - Math.PI / 2; return { i, x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }; }).sort((p, q) => p.y - q.y);
    const out = []; at.forEach(p => out[p.i] = mk('use', { href: '#prop-candle', x: N(p.x - w / 2, 2), y: N(p.y - h + 1, 2), width: w, height: h, style: `--c:${cols[p.i % cols.length]}` }, parent));
    return out; }

  /* A RUN OF DAYS (a calendar sheet): the days counting down from `from` to 0, `cols` to a row, left to right, row by row. Each day is a
     rounded square with its number in it (the day before the vote; 0 is the voting day and carries a folded ballot instead). Returns
     { g, nodes: { 14: { g, bg, label }, … }, width, height }: the part lights a range by tweening the bg fills. Positions in (x, y) of
     parent. No fact in here: the numbers come from the caller, the squares only draw them. */
  function days(parent, o = {}) { const { x = 0, y = 0, from = 14, cols = 8, size = 38, gap = 6 } = o, g = mk('g', { transform: `translate(${x} ${y})` }, parent), nodes = {};
    for (let n = from, i = 0; n >= 0; n--, i++) { const c = i % cols, r = Math.floor(i / cols), q = mk('g', { transform: `translate(${c * (size + gap)} ${r * (size + gap)})` }, g);
      mk('rect', { x: .8, y: 1.8, width: size, height: size, rx: 9, fill: INK, opacity: .09 }, q);
      const bg = mk('rect', { width: size, height: size, rx: 9, fill: '#fff' }, q); let label = null;
      if (n) { label = mk('text', { x: size / 2, y: size / 2 + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: INK }, q); label.textContent = n; }
      else mk('use', { href: '#prop-ballot-fold', x: size / 2 - 11, y: size / 2 - 7.3, width: 22, height: 14.7 }, q);
      nodes[n] = { g: q, bg, label }; }
    const rows = Math.ceil((from + 1) / cols); return { g, nodes, width: cols * (size + gap) - gap, height: rows * (size + gap) - gap }; }

  /* A HALL AT HOME (the room a person starts in): translucent, like the sets of the chamber, so it takes every phase's colour. A faint
     wall, a dado with its rail, the skirting, the floor, a rug, and arched windows (prop-window, with its own cloud and birds) at `windows`
     (x of each centre). x0…x1 the span (past a PC's edges), floor = the floor line (default 560). Returns the group. */
  function home(parent, o = {}) { defs(); const { x0 = -900, x1 = 1300, floor = 560, top = -300, windows = [], rugs = [], door = null } = o, w = x1 - x0, g = mk('g', {}, parent);
    let s = `<rect x="${x0}" y="${top}" width="${w}" height="${floor - top}" fill="${INK}" opacity=".03"/>` +
      `<rect x="${x0}" y="${floor - 64}" width="${w}" height="64" fill="${INK}" opacity=".045"/><rect x="${x0}" y="${floor - 68}" width="${w}" height="6" fill="#fff" opacity=".7"/>` +
      `<rect x="${x0}" y="${floor}" width="${w}" height="520" fill="url(#set-floor)"/><rect x="${x0}" y="${floor - 4}" width="${w}" height="5" fill="${INK}" opacity=".08"/>`;
    for (let x = x0 + 20; x < x1; x += 46) s += `<rect x="${x}" y="${floor - 54}" width="30" height="40" rx="5" fill="${INK}" opacity=".025"/>`; // dado panels
    windows.forEach(x => s += `<use href="#prop-window" x="${x - 33}" y="${floor - 250}" width="66" height="86.6"/>`);
    s += rugs.map(r => rug(...r)).join('');
    // o.door = x: the way out, an arched opening full of daylight (the light a camera can push into); 56 wide, 96 tall, standing on the floor
    if (door != null) s += `<path d="M${door - 34} ${floor}V${floor - 70}a34 34 0 0 1 68 0V${floor}Z" fill="${INK}" opacity=".08"/>` +
      `<path d="M${door - 28} ${floor}V${floor - 68}a28 28 0 0 1 56 0V${floor}Z" fill="${C.lamp}" opacity=".85"/><path d="M${door - 28} ${floor}V${floor - 68}a28 28 0 0 1 56 0V${floor}Z" fill="url(#set-lamp)" opacity=".5">${loop('opacity', '.35;.6;.35', 5.2)}</path>`;
    g.innerHTML = s; return g; }

  /* A STREET WITH LISBON BEHIND IT (any exterior): the far city (far(): haze, hills with roofs, the bridge, birds), clouds drifting, the
     pavement with its calçada and kerb, and street lamps. o: x0, x1, ground (the pavement's top; the far hills stand on it), seed (the part's
     own, so the story's random draws keep their places), lamps [x…], clouds [[x, y, w, dur]…], birds, bridge. Returns the group. */
  function street(parent, o) { defs(); const { x0, x1, ground, seed = 7, lamps = [], clouds = [], birds = [], bridge } = o, g = mk('g', {}, parent), rnd = rng(seed);
    let s = far({ x0, x1, ground, inset: 20, rnd, hills: [[ground - 34, 34, 1.7, .035], [ground - 12, 20, 4.4, .05]], bridge, birds });
    clouds.forEach(([x, y, w, d], k) => s += `<g><animateTransform attributeName="transform" type="translate" values="-14 0;14 0;-14 0" dur="${d}s" calcMode="spline" keySplines="${SPL};${SPL}" repeatCount="indefinite"/>` +
      `<use href="#${['prop-cloud', 'prop-cloud-b', 'prop-cloud-c'][k % 3]}" x="${x - w / 2}" y="${y}" width="${w}" height="${N(w * .45)}"/></g>`);
    s += `<rect x="${x0}" y="${ground}" width="${x1 - x0}" height="520" fill="url(#set-floor)"/><rect x="${x0}" y="${ground - 2}" width="${x1 - x0}" height="6" fill="${INK}" opacity=".07"/>` + calcada(x0, x1, ground + 24, ground + 300);
    s += lamps.map((x, k) => lamp(x, ground + 6, k * 1.7)).join(''); g.innerHTML = s; return g; }

  return { C, N, rng, loop, drift, defs, pool, outside, bird, lamp, arch, arches, glass: W.glass, rug, hall, far, conselhoInside, calcada, boardPaper, booth, cordPencil, ballotSheet, placeName, clock, candles, days, home, street };
})();
