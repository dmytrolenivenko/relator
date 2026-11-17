/* story-teller · engine core. Extracted from Relator's "Como funciona o Parlamento" engine (the parliament-only parts removed:
   parties, hemicycle, votes) plus the motion kit Part 2 grew. Plain script, no modules: works from file://.

   One paused master timeline built from segments (seg / addSeg). Two ways to drive it: STEP mode, the default when a part marks
   rest frames with rest(tl, at) (one action = one step, played on the clock, back = reverse), or the scroll scrub (?scrub=1, or a
   part with no rest() calls), where the scroll position maps to master time.
   Every tween must therefore be scrub-safe: fromTo + immediateRender:false (use fr()) for anything animated twice, randomness only
   at build time (rnd() is seeded).
   Load order in a page: gsap → <svg id="svg"> with <defs id="defs">, <g id="world">, <g id="hud"> → art.js → engine-core.js → the
   part's own script (setup(), sets, cameras, seg() blocks, start()).

   Gotchas that have bitten us (each one cost hours):
   (a) a tl.set() at exactly t = 0 of a segment does not revert when you scroll back past it. Put such sets at 0.01, or use a fromTo.
   (b) gsap.killTweensOf(proxy) also kills the master timeline's own tweens of it and scrubbing breaks for good. Never kill a proxy's
       tweens; tween a separate object for live (tap) animation.
   (c) never insert anything at a negative local time in a segment: GSAP shifts the whole segment and pre-renders its start from the
       build-time DOM. phase() fades a lingering caption at at − .3, cap() at at − .2, so start a segment's first phase at .3.
   (d) two .to() tweens of the same property first rendered in one frame record a stale start (lazy rendering). gsap.defaults
       ({ lazy: false }) below fixes it for every tween.
   (e) an element that a fromTo later brings in from opacity 0 / scale 0 must START in that state at build time (gsap.set). Otherwise
       it shows when its parent appears, then blinks out and back when its own tween starts. */
gsap.defaults({ lazy: false });

/* ================================================================ HELPERS */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
const txt = (s, attrs, parent) => { const t = el('text', attrs, parent); t.textContent = s; return t; };
const use = (id, x, y, w, h, attrs = {}, parent) => el('use', { href: '#' + id, x, y, width: w, height: h, ...attrs }, parent);
history.scrollRestoration = 'manual'; scrollTo(0, 0);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LITE = (navigator.hardwareConcurrency || 8) <= 4; // cheap phones: fade instead of mass springy pops
function wrapText(t, n = 18) { const out = []; let line = ''; for (const w of t.split(' ')) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } line && out.push(line); return out; }
let SEED = 7; const rnd = () => ((SEED = (SEED * 16807) % 2147483647) / 2147483647); // seeded: a reload draws the same frame
const INK = '#1C2621';

/* ================================================================ CAMERA + PROXIES (applied every frame)
   The camera is a plain translate/scale on #world in viewBox units (400 × 700 stage). focus(x, y, s) frames world (x, y) at stage
   (200, vy). #hud is outside #world: screen space, for things that fly while the camera moves under them. */
const focus = (x, y, s, vy = 380) => ({ x: 200 - x * s, y: vy - y * s, s });
const scr = (c, x, y) => ({ x: x * c.s + c.x, y: y * c.s + c.y }); // world → stage at camera c
const BASE = { x: 0, y: -70, s: 1 };
const cam = { ...BASE };
const TICKS = []; const onTick = fn => TICKS.push(fn);
gsap.ticker.add(() => {
  $('#world').setAttribute('transform', `translate(${cam.x} ${cam.y}) scale(${cam.s})`);
  TICKS.forEach(f => f());
  const t = master.time(); let ph = -1; for (const p of PHASE_T) if (t >= p.t - .01) ph = p.i; if (ph !== curPhase) renderStrip(ph);
});

/* ================================================================ PHASES: strip, background wipe, title card
   setup({ n, name, label?, phases: [[name, bg, icon?], …] }): icon is an art symbol id shown in the title card; without one the card
   shows the phase number. label is the word before the part number ('Parte' by default). A phase change grows a circle of the new
   colour under the world, then the page takes the colour (--bgc). */
let PART = { n: 0, name: '', label: 'Parte', phases: [] }; const PHASE_T = []; let curPhase = -2, SEG_T0 = 0;
function setup(part) { PART = { label: 'Parte', ...part }; renderStrip(-1);
  $('#pcE').innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><use id="pcU" href="" x="2" y="2" width="44" height="44"/></svg><span id="pcNum"></span>`;
  $('#svg').insertBefore(el('g', { id: 'wipes' }), $('#world')); }
function renderStrip(ph) { curPhase = ph; const dots = $('#stripDots'); dots.innerHTML = '';
  PART.phases.forEach((p, i) => { const d = document.createElement('i'); d.className = i === ph ? 'on' : i < ph ? 'done' : ''; d.title = p[0]; dots.appendChild(d); });
  $('#stripLab').innerHTML = ph < 0 ? `${PART.label} ${PART.n} · ${PART.name}` : `${PART.label} ${PART.n} · <b>${PART.phases[ph][0]}</b>`; }
const CARDS = []; // absolute [start, end] of every title card: cap() never starts a caption inside one
// returns the local time after which the phase's captions may start (phase 0: .5, no card; others: at + 1.7)
function phase(tl, i, at = 0, from = { x: 200, y: 380 }) {
  PHASE_T.push({ t: SEG_T0 + at, i });
  // phase 0: the page already starts in its colour and the intro already names the part, so no wipe and no card (else: the "blink")
  if (i === 0) { document.body.style.setProperty('--bgc', PART.phases[0][1]); return .5; }
  CARDS.push([SEG_T0 + at, SEG_T0 + at + 1.55]);
  { const t0 = SEG_T0 + at; for (const w of CAPWIN) if (w.t0 < t0 - .3 && w.t1 > t0 - .3) w.t1 = t0 - .3; }
  const [name, bg, icon] = PART.phases[i];
  const w = el('circle', { cx: from.x, cy: from.y, r: 0, fill: bg }, $('#wipes'));
  tl.fromTo(w, { attr: { r: 0 } }, { attr: { r: 820 }, duration: 1, ease: 'power2.inOut', immediateRender: false }, at)
    .to(document.body, { '--bgc': bg, duration: .05, ease: 'none' }, at + .95).set(w, { attr: { r: 0 } }, at + 1);
  tl.set('#pcE', { attr: { class: icon ? 'e ic' : 'e' } }, at).set('#pcU', { attr: { href: icon ? '#' + icon : '' } }, at).set('#pcNum', { textContent: icon ? '' : i + 1 }, at)
    .set('#pcK', { textContent: `${PART.label} ${PART.n} · ${i + 1} de ${PART.phases.length}` }, at).set('#pcN', { textContent: name }, at)
    .fromTo('#pcard', { opacity: 0, scale: .85, y: -12 }, { opacity: 1, scale: 1, y: 0, duration: .45, ease: 'back.out(2)', immediateRender: false }, at)
    .fromTo('#pcE svg', { rotation: -14, scale: .6 }, { rotation: 0, scale: 1, duration: .6, ease: 'back.out(2.4)', immediateRender: false }, at + .1)
    .to('#pcard', { opacity: 0, scale: .96, y: -14, duration: .3, ease: 'power2.in' }, at + 1.2);
  return 1.7;
}

/* ================================================================ CAPTIONS (dur 0 = stays until the next one)
   A caption is NOT scrubbed: the timeline only says when it is due; the fade runs on the wall clock (.3 s in, .2 s out). Scrubbed,
   a flick crossed its whole fade in a few pixels and it flickered. One caption at a time; none inside a title card or the intro. */
const CAPS = [], CAPWIN = [];
const INTRO_END = .7;
function cap(tl, html, at, dur = 2.6) { const p = document.createElement('p'); p.className = 'cap'; p.innerHTML = html; $('#caps').appendChild(p); CAPS.push(p); gsap.set(p, { y: 14 });
  if (SEG_T0 + at < INTRO_END) { const d = INTRO_END - SEG_T0 - at; at += d; if (dur) dur = Math.max(1.4, dur - d); }
  for (const [a, b] of CARDS) { const t = SEG_T0 + at; if (t > a - .2 && t < b) { const d = b - t; at += d; if (dur) dur = Math.max(1.4, dur - d); } }
  const t0 = SEG_T0 + at; for (const w of CAPWIN) if (w.t0 < t0 && w.t1 > t0) w.t1 = t0;
  CAPWIN.push({ p, t0, t1: dur ? t0 + dur : Infinity, on: false }); return p; }
gsap.ticker.add(() => { const t = master.time();
  for (const w of CAPWIN) { const on = t >= w.t0 && t < w.t1; if (on === w.on) continue; w.on = on;
    if (on) { const busy = CAPWIN.some(o => o !== w && +gsap.getProperty(o.p, 'opacity') > .05);
      gsap.to(w.p, { opacity: 1, y: 0, duration: .3, delay: busy ? .15 : 0, overwrite: true }); }
    else gsap.to(w.p, { opacity: 0, y: t >= w.t1 ? -10 : 14, duration: .2, overwrite: true }); } });

/* ================================================================ MASTER TIMELINE + SCROLL MAPPING + GATES (taps) */
const master = gsap.timeline({ paused: true });
const segs = [];
let endWhen = () => true; // a part with taps says when its story is complete
// scroll length of every beat × PACE (default .72). Try ?pace=0.6
const PACE = Math.min(1.5, Math.max(.25, +new URLSearchParams(location.search).get('pace') || .72));
document.documentElement.style.setProperty('--pace', PACE);
function addSeg(vh, build) {
  const sp = document.createElement('div'); sp.className = 'spacer'; sp.style.setProperty('--h', vh + 'vh'); $('#spacers').appendChild(sp);
  SEG_T0 = master.duration(); const tl = gsap.timeline(); build(tl); master.add(tl, SEG_T0);
  segs.push({ sp, t0: SEG_T0, dur: tl.duration() }); return segs.length - 1; }
// seg(build): a segment whose scroll length follows its duration (VHU vh per second of timeline); the last one gets one extra screen
const VHU = 23.5, sizeSpacers = () => segs.forEach((s, k) => s.sp.style.setProperty('--h', Math.round(s.dur * VHU + (k === segs.length - 1 ? 100 : 0)) + 'vh'));
// every segment also rests on its own last frame (step mode, below)
const seg = build => { const i = addSeg(0, tl => { build(tl); rest(tl, tl.duration() - .02); }); sizeSpacers(); return i; };
let gate = null, gateShown = false, TARGET = 0;
function onScroll() { if (STEP) return; // step mode: the page does not scroll; the stepper drives time
  const y = scrollY, vh = innerHeight; let time = 0, lastP = 0;
  segs.forEach((s, k) => { const last = k === segs.length - 1, top = s.sp.offsetTop, h = s.sp.offsetHeight - (last ? vh : 0);
    const p = Math.min(1, Math.max(0, (y - top) / Math.max(1, h))); if (y >= top) { time = s.t0 + p * s.dur; lastP = last ? p : 0; } });
  TARGET = time; if (reduce) master.time(time);
  $('#hint').style.opacity = y < 300 || (gate && lastP > .97 && !gateShown) ? 1 : 0;
  $('#intro').style.pointerEvents = 'none';
  const wantGate = !!gate && lastP > .96;
  if (wantGate !== gateShown) { gateShown = wantGate; document.body.classList.toggle('gating', wantGate);
    gsap.to(gate, { yPercent: wantGate ? 0 : 140, duration: .5, ease: wantGate ? 'back.out(1.4)' : 'power2.in' }); }
  if (gate) gsap.set('#svg', { yPercent: -GATE_LIFT * Math.min(1, Math.max(0, (lastP - .22) / .4)) });
  const endOn = !gate && endWhen() && lastP > .85; $('#end').classList.toggle('on', endOn); gsap.to('#end', { opacity: endOn ? 1 : 0, y: endOn ? 0 : 30, duration: .4 });
}
// ambient life (SMIL blinks, breathing, dust, lamps, CSS loops) pauses while the page moves (≈ +50% fps while scrolling), resumes after 250 ms
let ambientPaused = false, ambientT; const setAmbient = on => { ambientPaused = !on; document.documentElement.classList.toggle('moving', !on);
  document.querySelectorAll('svg').forEach(s => { if (s.pauseAnimations) on ? s.unpauseAnimations() : s.pauseAnimations(); }); };
addEventListener('scroll', () => { if (reduce) return; if (!ambientPaused) setAmbient(false); clearTimeout(ambientT); ambientT = setTimeout(() => setAmbient(true), 250); }, { passive: true });
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
// scroll → time: one exponential follow per frame. 12/s tracks the finger; ?follow=N to try others
const FOLLOW = Math.min(40, Math.max(3, +new URLSearchParams(location.search).get('follow') || 12));
gsap.ticker.add((now, dt) => { if (STEP) return; const cur = master.time(), d = TARGET - cur; if (Math.abs(d) < .0005) return;
  master.time(Math.abs(d) < .002 ? TARGET : cur + d * (1 - Math.exp(-dt / 1000 * FOLLOW))); });
// the caption veil: a band of the page colour behind the caption (phone layout), so art never runs through the text
const VEIL = document.createElement('div'); VEIL.className = 'veil'; document.body.appendChild(VEIL);
gsap.ticker.add(() => { let v = 0, h = 0;
  for (const p of CAPS) { const o = +gsap.getProperty(p, 'opacity'); if (o > v) { v = o; h = p._h || (p._h = p.offsetHeight); } }
  VEIL.style.opacity = v.toFixed(3); if (v > 0) VEIL.style.height = (h + 96) + 'px'; });
/* tall phones: pin stage y 130 just under the caption zone; the extra height goes below. PC layout: see engine.css (captions in a
   left column, the stage right, cropped top band, wide world visible on both sides of the 400-unit column). */
const PCQ = matchMedia('(min-width:960px) and (min-aspect-ratio:5/4)');
function frameStage() { const s = $('#svg'); if (!s) return;
  if (PCQ.matches) { s.setAttribute('viewBox', '0 0 400 700'); s.setAttribute('preserveAspectRatio', 'xMidYMid meet'); return; }
  const k = Math.min(innerWidth / 400, innerHeight / 700), top = (innerHeight - 700 * k) / 2, want = Math.min(top, Math.max(0, 166 - 130 * k));
  s.setAttribute('preserveAspectRatio', 'xMidYMin meet'); s.setAttribute('viewBox', `0 ${(-want / k).toFixed(2)} 400 700`); }
frameStage(); addEventListener('resize', frameStage); PCQ.addEventListener?.('change', frameStage);
addEventListener('DOMContentLoaded', () => { master.time(.001); master.time(0); onScroll(); requestAnimationFrame(() => document.documentElement.classList.add('ready')); });
let GATE_LIFT = 22;
// pcLift: the lift in the PC layout, where the panel sits low in the art column (default: under half the phone lift)
let GATE_LIFT_PC = 10; function openGate(g, lift = 22, pcLift = lift * .45) { gate = g; GATE_LIFT = lift; GATE_LIFT_PC = pcLift; gsap.set(g, { xPercent: -50, yPercent: 140 }); onScroll(); }
function closeGate(nudge = true) { const g = gate; gate = null; gateShown = false; document.body.classList.remove('gating'); gsap.to(g, { yPercent: 140, duration: .4, ease: 'power2.in' }); gsap.to('#svg', { yPercent: 0, duration: .6 });
  setTimeout(() => { onScroll(); if (nudge) STEP ? (refreshSteps(), next()) : scrollBy({ top: innerHeight * .5, behavior: reduce ? 'auto' : 'smooth' }); }, 150); }
gsap.set('.gate', { xPercent: -50, yPercent: 140 });
function toSeg(i, smooth = !reduce) { const s = segs[i]; if (!s) return;
  // step mode: a tap appended segments (their rest()s are in STOPS already): learn them, then play on into the first one
  if (STEP) { refreshSteps(); const k = STOPS.findIndex(t => t > s.t0 + .01); if (k > 0) goStep(k); return; }
  scrollTo({ top: s.sp.offsetTop + 2, behavior: smooth ? 'smooth' : 'auto' }); }

/* ================================================================ TIMELINE HELPERS */
const fr = (tl, t, from, to, at) => tl.fromTo(t, from, { ...to, immediateRender: false }, at); // THE scrub-safe tween
const camTo = (tl, c, at, d = 2, ease = 'power2.inOut') => tl.to(cam, { ...c, duration: d, ease }, at);
const look = (tl, x, y, at, d = .6) => tl.to('.look', { x, y, duration: d, ease: 'power2.inOut' }, at);   // every face glances
const introOut = tl => tl.to('#intro', { opacity: 0, y: -40, duration: .6 }, 0);
const popIn = (tl, t, at, ease = 'back.out(2.4)', d = .45) => fr(tl, t, { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: d, ease }, at);
const popOut = (tl, t, at) => tl.to(t, { opacity: 0, scale: .6, duration: .3, ease: 'power2.in' }, at);
// a stroke drawn on (the path needs pathLength="1" stroke-dasharray="1" stroke-dashoffset="1")
const draw = (tl, t, at, d = .18) => fr(tl, t, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: d, ease: 'none' }, at);
// a ring that ripples out from a landing (an SVG circle with fill none, opacity 0 at build)
const ripple = (tl, ring, at, r0 = 6, r1 = 28, o = .6) => fr(tl, ring, { attr: { r: r0 }, opacity: o }, { attr: { r: r1 }, opacity: 0, duration: .6, ease: 'power2.out' }, at);
// weight: the given groups dip 4 and spring back (a stamp landing, a heavy thing set down). Never tween the camera for this.
const jolt = (tl, targets, at, dy = 4) => { const t = [].concat(targets).filter(Boolean);
  fr(tl, t, { y: 0 }, { y: dy, duration: .05, ease: 'power2.out' }, at).to(t, { y: 0, duration: .45, ease: 'elastic.out(1,.35)' }, at + .05); };
/* flight along a quadratic arc A → C → B driven by a scrubbed proxy (P.u 0→1). Pass the element; it is moved with a transform
   attribute every tick, scaled from s0 to s1. Put it in #hud with A and B computed by scr() under the camera at take-off and at
   landing: then both ends are exact at any window size and the camera can move freely in between (take off before it moves,
   land after it stops). Returns the proxy. */
function flyArc(tl, node, A, C, B, at, d, { ease = 'power2.inOut', s0 = 1, s1 = 1 } = {}) { const P = { u: 0 };
  onTick(() => { const u = P.u, v = 1 - u, x = v * v * A.x + 2 * u * v * C.x + u * u * B.x, y = v * v * A.y + 2 * u * v * C.y + u * u * B.y;
    node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(s0 + (s1 - s0) * u).toFixed(3)})`); });
  fr(tl, P, { u: 0 }, { u: 1, duration: d, ease }, at); return P; }

/* ================================================================ PEOPLE (art.js "Pontos" characters): position + acting
   person(sym, color, parent, x, y): an outer <g> owns the position (GSAP x/y, feet at 0,0), an inner <g> owns bob/lean/squash.
   Every move is a fromTo from the position tracked on the object at build time (P.x, P.y), so build calls in timeline order. */
function person(sym, color, parent, x, y, h = 70) { const g = el('g', {}, parent), inner = el('g', {}, g), w = h * 40 / 70,
    u = use(sym, -w / 2, -h, w, h, { style: `color:${color};--dot:${color}` }, inner);
  gsap.set(g, { x, y }); gsap.set(inner, { transformOrigin: '50% 100%' }); gsap.set(u, { transformOrigin: '50% 50%' }); return { g, inner, u, x, y }; }
function walk(tl, P, x, at, d, { y = P.y, dip = 0 } = {}) {
  const dir = Math.sign(x - P.x) || 1, n = Math.max(1, Math.round(d / .3));
  fr(tl, P.g, { x: P.x }, { x, duration: d, ease: 'power2.inOut' }, at);
  if (dip) fr(tl, P.g, { y: P.y }, { y: P.y + dip, duration: d / 2, ease: 'power1.out' }, at).to(P.g, { y, duration: d / 2, ease: 'power2.in' }, at + d / 2);
  else if (y !== P.y) fr(tl, P.g, { y: P.y }, { y, duration: d, ease: 'power2.inOut' }, at);
  fr(tl, P.inner, { y: 0 }, { y: -2.6, duration: d / (2 * n), ease: 'sine.inOut', yoyo: true, repeat: 2 * n - 1 }, at);   // steps
  fr(tl, P.inner, { rotation: 0 }, { rotation: 5 * dir, duration: .18, ease: 'power2.out' }, at).to(P.inner, { rotation: 0, duration: .3, ease: 'back.out(2)' }, at + d - .14); // lean, settle
  P.x = x; P.y = y; }
const land = (tl, P, at, k = .9) => fr(tl, P.inner, { scaleY: 1 }, { scaleY: k, duration: .15, ease: 'power2.in' }, at).to(P.inner, { scaleY: 1, duration: .3, ease: 'back.out(2)' }, at + .15);
function hop(tl, P, at, h = 10) {   // anticipation, up, down, land
  fr(tl, P.inner, { scaleY: 1 }, { scaleY: .9, duration: .15, ease: 'power2.in' }, at).to(P.inner, { scaleY: 1, duration: .1, ease: 'power2.out' }, at + .15);
  fr(tl, P.inner, { y: 0 }, { y: -h, duration: .22, ease: 'power1.out' }, at + .15).to(P.inner, { y: 0, duration: .2, ease: 'power2.in' }, at + .37);
  land(tl, P, at + .57); }
function cheer(tl, P, at, h = 12) { // a hop that lands on an elastic squash (celebration only)
  fr(tl, P.inner, { y: 0 }, { y: -h, duration: .2, ease: 'power1.out' }, at).to(P.inner, { y: 0, duration: .18, ease: 'power2.in' }, at + .2);
  fr(tl, P.inner, { scaleY: 1 }, { scaleY: .8, duration: .08, ease: 'power2.in' }, at + .38).to(P.inner, { scaleY: 1, duration: .7, ease: 'elastic.out(1,.4)' }, at + .46); }
const href = (tl, P, id, at) => tl.set(P.u, { attr: { href: '#' + id } }, at);                      // swap pose/reaction (same box: no jump)
const mirror = (tl, P, on, at) => fr(tl, P.u, { scaleX: on ? 1 : -1 }, { scaleX: on ? -1 : 1, duration: .01 }, at); // look the other way

/* ================================================================ SETS (backgrounds): SMIL strings for ambient loops
   Ambient motion is SMIL, never GSAP: it runs on the wall clock, pauses while scrolling (setAmbient), costs nothing on the timeline.
   Never in step: give every loop its own duration and a negative begin. */
const SPLINE = n => Array(n).fill('.45 0 .55 1').join(';');
const loopAttr = (attr, values, dur, begin = 0) => `<animate attributeName="${attr}" values="${values}" dur="${dur}s" begin="${begin}s" calcMode="spline" keySplines="${SPLINE(values.split(';').length - 1)}" repeatCount="indefinite"/>`;
const drift = (dx, dy, dur, begin = 0) => `<animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy};0 0" dur="${dur}s" begin="${begin}s" calcMode="spline" keySplines="${SPLINE(2)}" repeatCount="indefinite"/>`;
// a parallax layer inside #world: it moves at `depth` (0 = glued to the screen, 1 = the world) of the camera, around camera `ref`
function parallax(layer, depth, ref, visible = () => true) { onTick(() => { if (!visible()) return; const k = 1 - depth;
  layer.setAttribute('transform', `translate(${(-k * (cam.x - ref.x) / cam.s).toFixed(1)} ${(-k * (cam.y - ref.y) / cam.s * .5).toFixed(1)})`); }); }

/* ================================================================ fonte chips: <button class="fonte" data-f="key"> → FACTS[key] = [text, source] */
const FACTS = {};
document.addEventListener('click', e => { const b = e.target.closest('.fonte'), tip = $('#tip');
  if (!b) { gsap.to(tip, { opacity: 0, duration: .2 }); return; }
  const f = FACTS[b.dataset.f]; if (!f) return; const [t, src] = f; tip.innerHTML = t + '<br><span style="opacity:.7">' + src + '</span>';
  const r = b.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - 300, r.left - 130)) + 'px'; tip.style.top = (r.bottom + 8) + 'px';
  gsap.fromTo(tip, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: .2 }); });
const fonte = k => `<button class="fonte" data-f="${k}">fonte</button>`;

/* ================================================================ STEPS: one action = one step of the story (Relator, 2026-10-19)
   Why: a scrub runs away on a flick and crawls notch by notch; phone readers swipe in bursts. So one wheel burst (any size), one
   swipe, one key or one arrow tap plays the story to the next rest frame, on the clock, at the speed its motion was designed for;
   back plays it in reverse. A part marks rest frames with rest(tl, at): a finished picture with its caption up (story.md: split by
   logic). Dead air between motions (BUSY) is crossed 9× faster, so an action never answers with nothing. ?scrub=1: the old scrub.
   Gates: a panel shows when the reader rests on the last step; a part that appends segments after a tap must push their rest()s
   and call buildBusy() again (not yet exercised in the kit). */
const STOPS = []; let STEP = false, SI = 0, BUSY = [], NAV = null, ARRIVED = -1, stepEnd = false, stepMoving = false;
const rest = (tl, at) => STOPS.push(SEG_T0 + at);
const floorIdx = t => { let k = 0; STOPS.forEach((s, i) => { if (s <= t + .002) k = i; }); return k; };
const ceilIdx = t => { const k = STOPS.findIndex(s => s >= t - .002); return k < 0 ? STOPS.length - 1 : k; };
function goStep(i) { SI = Math.max(0, Math.min(STOPS.length - 1, i)); if (reduce) master.time(STOPS[SI]); }
// at most one step queued ahead of the playhead: a burst of actions never runs the story away
function next() { if (gateShown) return; goStep(Math.min(SI + 1, floorIdx(master.time()) + 2)); }
function prev() { goStep(Math.max(SI - 1, ceilIdx(master.time()) - 2)); }
function restart() { history.replaceState(null, '', location.pathname + location.search); scrollTo(0, 0); location.reload(); }
// where something moves, in master time (dummy pauses, tl.to({}, …), are not motion)
function buildBusy() { const iv = [];
  for (const c of master.getChildren(true, true, false)) { const d = c.totalDuration(); if (d < .02) continue;
    const tg = c.targets(); if (tg.length === 1 && tg[0] && tg[0].constructor === Object && !Object.keys(tg[0]).length) continue;
    let t = c.startTime(), p = c.parent; while (p && p !== master) { t += p.startTime(); p = p.parent; } iv.push([t, t + d]); }
  iv.sort((a, b) => a[0] - b[0]); BUSY = [];
  for (const [a, b] of iv) { const l = BUSY[BUSY.length - 1]; if (l && a <= l[1] + .03) l[1] = Math.max(l[1], b); else BUSY.push([a, b]); } }
function idleAhead(t, dir) { let best = Infinity; // dead air ahead of t in direction dir (0 = something moves now)
  for (const [a, b] of BUSY) { if (dir > 0 ? t >= a && t < b : t > a && t <= b) return 0;
    const g = dir > 0 ? a - t : t - b; if (g > 0 && g < best) best = g; } return best; }
gsap.ticker.add((now, dt) => { if (!STEP) return; const cur = master.time(), d = STOPS[SI] - cur, moving = Math.abs(d) > 1e-4 && !reduce;
  if (moving) { const dir = Math.sign(d), s = Math.min(dt, 50) / 1000;
    const queued = dir > 0 ? SI - floorIdx(cur) > 1 : ceilIdx(cur) - SI > 1;
    const v = (dir > 0 ? 1 : 2) * (queued ? 2.2 : 1), idle = idleAhead(cur, dir);
    master.time(cur + dir * Math.min(Math.abs(d), idle > 0 ? Math.min(idle + .001, s * v * 9) : s * v)); }
  if (moving !== stepMoving) { stepMoving = moving; clearTimeout(ambientT); // ambient life pauses while a step plays (fps)
    if (moving) setAmbient(false); else ambientT = setTimeout(() => setAmbient(true), 250); }
  stepUI(); });
function stepUI() { const t = master.time(), arrived = Math.abs(t - STOPS[SI]) < .002 ? SI : -1, last = SI === STOPS.length - 1, n = STOPS.length - 1;
  const home = SI === 0 && t < .05; $('#hint').style.opacity = home ? 1 : 0;
  if (NAV) { NAV.classList.toggle('on', !home); NAV.querySelector('.sc').textContent = `${SI} / ${n}`;
    NAV.querySelector('.sp').disabled = SI === 0; NAV.querySelector('.sn').disabled = last; }
  if (arrived !== ARRIVED) { ARRIVED = arrived; if (arrived >= 0) history.replaceState(null, '', location.pathname + location.search + (arrived ? '#' + arrived : '')); }
  const ls = segs[segs.length - 1], lastP = t >= ls.t0 ? Math.min(1, (t - ls.t0) / Math.max(.01, ls.dur)) : 0;
  const wantGate = !!gate && last && arrived === SI;
  if (wantGate !== gateShown) { gateShown = wantGate; document.body.classList.toggle('gating', wantGate);
    gsap.to(gate, { yPercent: wantGate ? 0 : 140, duration: .5, ease: wantGate ? 'back.out(1.4)' : 'power2.in' }); }
  // the stage lifts clear of a tap panel only in the step that brings the panel up, as one move with it (driven by the scene's
  // progress, as in the scrub, it lifted during the earlier steps too: the whole frame slid up between two unrelated rest frames)
  if (gate) { const k = STOPS.length - 1, a = STOPS[k - 1] || 0, u = Math.min(1, Math.max(0, (t - a) / Math.max(.01, STOPS[k] - a)));
    gsap.set("#svg", { yPercent: -(PCQ.matches ? GATE_LIFT_PC : GATE_LIFT) * u * u * (3 - 2 * u) }); } // PC: the panel sits low in the art column, and the full phone lift pushed the hemicycle off the top
  const endOn = !gate && endWhen() && last && arrived === SI;
  if (endOn !== stepEnd) { stepEnd = endOn; $('#end').classList.toggle('on', endOn); gsap.to('#end', { opacity: endOn ? 1 : 0, y: endOn ? 0 : 30, duration: .4 }); } }
// input: buttons, links, panels and chips keep their own clicks and touches
const OWN = 'button,a,.gate,.end,.tip,.strip,.stepnav';
// the wheel: one burst is one step, whatever its size. A burst ends after 180 ms of quiet; inside a trackpad's inertia tail a fresh
// flick shows as a sharp rise in delta (> 2.2× the recent average, ≥ 400 ms after the last step) and counts as a new action
let wLast = 0, wFired = 0, wSign = 0; const wHist = [];
addEventListener('wheel', e => { if (!STEP || e.ctrlKey) return; e.preventDefault();
  const now = performance.now(), d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX, a = Math.abs(d); if (a < 1) return;
  const quiet = now - wLast > 180, avg = wHist.length ? wHist.reduce((x, y) => x + y, 0) / wHist.length : 0; wLast = now;
  const rise = now - wFired > 400 && a > 25 && a > avg * 2.2, turn = Math.sign(d) !== wSign && now - wFired > 250;
  wHist.push(a); if (wHist.length > 4) wHist.shift();
  if (quiet || rise || turn) { wFired = now; wSign = Math.sign(d); d > 0 ? next() : prev(); } }, { passive: false });
// touch: one swipe is one step, fired once the finger has travelled 24 px (up or left: forward)
let tch = null;
addEventListener('touchstart', e => { if (!STEP) return; tch = e.target.closest(OWN) ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, done: false }; }, { passive: true });
addEventListener('touchmove', e => { if (!STEP || !tch) return; e.preventDefault(); if (tch.done) return;
  const dx = e.touches[0].clientX - tch.x, dy = e.touches[0].clientY - tch.y, m = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  if (Math.abs(m) > 24) { tch.done = true; m < 0 ? next() : prev(); } }, { passive: false });
addEventListener('keydown', e => { if (!STEP || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  const k = e.key, onBtn = e.target.closest && e.target.closest('button,a,input,textarea,select');
  if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(k) || (k === ' ' && !e.shiftKey && !onBtn)) { e.preventDefault(); next(); }
  else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(k) || (k === ' ' && e.shiftKey && !onBtn)) { e.preventDefault(); prev(); }
  else if (k === 'Home') { e.preventDefault(); goStep(0); } else if (k === 'End') { e.preventDefault(); goStep(STOPS.length - 1); } });
const CHEV = d => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// the stop list, the motion map and the caption windows, from what the master holds now (again after a tap appends segments:
// toSeg() and closeGate(true) call it)
function refreshSteps() { STOPS.push(0, master.duration()); STOPS.sort((a, b) => a - b);
  for (let i = STOPS.length - 1; i > 0; i--) if (STOPS[i] - STOPS[i - 1] < .05) STOPS.splice(i, 1);
  buildBusy();
  // a caption stays up until the next one (or a title card) takes over: whichever rest frame the reader stops on has its sentence
  const ws = [...CAPWIN].sort((a, b) => a.t0 - b.t0);
  ws.forEach((w, i) => { if (w.t1 === Infinity && i + 1 < ws.length) w.t1 = ws[i + 1].t0; // a "stays" caption, now followed
    let until = i + 1 < ws.length ? ws[i + 1].t0 : Infinity;
    // up to the title card itself, not .3 before it (phase()'s scrub margin): a scene's end rest sits .02 before its card
    for (const [a] of CARDS) if (a > w.t0 && a < until) until = a;
    w.t1 = Math.max(w.t1, until); }); }
function startSteps() { STEP = true; document.documentElement.classList.add('step'); refreshSteps();
  NAV = document.createElement('nav'); NAV.className = 'stepnav'; NAV.setAttribute('aria-label', 'Passos');
  NAV.innerHTML = `<button class="sp" aria-label="Passo anterior">${CHEV('M6 15l6-6 6 6')}</button><span class="sc" aria-live="polite"></span><button class="sn" aria-label="Passo seguinte">${CHEV('M6 9l6 6 6-6')}</button>`;
  NAV.querySelector('.sp').onclick = prev; NAV.querySelector('.sn').onclick = next; document.body.appendChild(NAV);
  const h = +((location.hash.match(/^#(\d+)$/) || [])[1] || 0); // #12 opens step 12; the address follows the reader
  addEventListener('DOMContentLoaded', () => { if (h) { SI = Math.min(STOPS.length - 1, h); master.time(STOPS[SI]); } stepUI(); }); }

function start() { master.progress(0); renderStrip(-1);
  if (STOPS.length && !new URLSearchParams(location.search).has('scrub')) startSteps(); else onScroll(); }
