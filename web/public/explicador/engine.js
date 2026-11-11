/* "Como funciona o Parlamento" · shared engine for the three parts.
   One paused master timeline built from segments (addSeg); the scroll position maps to master time, so scrolling up rewinds.
   Every tween must therefore be scrub-safe: fromTo + immediateRender:false for anything animated twice, randomness only at build time.
   Load order in a page: gsap → <svg> with <defs id="defs"> and <g id="world"> → art.js (symbols) → engine.js → the part's own script.
   Two gotchas that have bitten us:
   (a) a tl.set() at exactly t = 0 of a segment does not revert when you scroll back past it (the playhead never goes below 0 of
       that segment's timeline, so the set's "before" state is never rendered). Put such sets at 0.01, or use a fromTo.
   (b) gsap.killTweensOf(T) (or of any proxy: cam, GB…) also kills the master timeline's own tweens of that object, and the
       scrubbing breaks for good. Never kill a proxy's tweens; tween a separate object for live (tap) animation instead. */

/* ================================================================ DATA (fictional parties, real rules and numbers) */
const PARTIES = { // left→right in the hemicycle
  oliveira: { name: 'Oliveira', seats: 52, color: '#9AA06F' }, ponte: { name: 'Ponte', seats: 64, color: '#D9B23A' },
  moinho: { name: 'Moinho', seats: 24, color: '#9A78B8' }, farol: { name: 'Farol', seats: 78, color: '#4C7DAE' }, sobreiro: { name: 'Sobreiro', seats: 12, color: '#B0765A' } };
const ORDER = Object.keys(PARTIES), OTHERS = ['farol', 'ponte', 'oliveira', 'sobreiro'];
const CRP = 'Constituição da República Portuguesa, parlamento.pt';
const XVII = 'Assembleia da República, Dados Abertos · Iniciativas XVII (2026-10-10), contagem do Relator.';
const FACTS = { // [text, source]
  lista: ['Lei Eleitoral da Assembleia da República, art. 14.º e 15.º: cada partido (ou coligação) apresenta uma lista ordenada de candidatos em cada círculo, e vota-se na lista, não na pessoa. Constituição, art. 151.º: só partidos (sozinhos ou em coligação) apresentam candidaturas.', 'Lei n.º 14/79 e Constituição, parlamento.pt'],
  mapa: ['Mapa Oficial n.º 1/2025 da Comissão Nacional de Eleições (Diário da República, 1.ª série, 24-03-2025): 230 deputados em 22 círculos; Lisboa 48, Porto 40, Portalegre 2.', 'Comissão Nacional de Eleições'],
  hondt: ['Lei Eleitoral da Assembleia da República, art. 16.º: os lugares são distribuídos pelo método de Hondt. Exemplo com números inventados.', 'Lei n.º 14/79, parlamento.pt'],
  pm: ['Constituição, art. 187.º n.º 1: o Primeiro-Ministro é nomeado pelo Presidente da República, ouvidos os partidos representados na Assembleia da República e tendo em conta os resultados eleitorais.', CRP],
  ministros: ['Constituição, art. 187.º n.º 2: os restantes membros do Governo são nomeados pelo Presidente da República, sob proposta do Primeiro-Ministro. Art. 182.º: o Governo conduz a política geral do país.', CRP],
  programa: ['Constituição, art. 192.º: o programa do Governo vai à Assembleia até dez dias depois da nomeação; a rejeição exige maioria absoluta (116 dos 230).', CRP],
  censura: ['Constituição, art. 194.º e 195.º n.º 1 f): aprovar uma moção de censura por maioria absoluta (116) faz cair o Governo. Art. 133.º e): o Presidente pode dissolver a Assembleia, com limites (art. 172.º).', CRP],
  orcamento: ['Constituição, art. 161.º g): a Assembleia aprova o Orçamento do Estado, sob proposta do Governo.', CRP],
  propostas: ['Votação na generalidade, XVII legislatura: propostas de lei do Governo 70 aprovadas em 73; projetos de lei 119 em 493.', XVII],
  passa: ['Constituição, art. 116.º n.º 3: as deliberações são tomadas à pluralidade de votos; as abstenções não contam.', CRP],
  morrem: ['Votação na generalidade, projetos e propostas de lei da XVII legislatura: 566 votados, 377 rejeitados (2 em cada 3).', XVII],
  final: ['Projetos e propostas de lei com a fase «Entrada» na XVII legislatura: 917. Com «Lei (Publicação DR)»: 129. 411 ainda a caminho.', XVII],
  veto: ['Constituição, art. 136.º: o Presidente tem 20 dias; o Parlamento pode confirmar por maioria absoluta (116 deputados).', CRP],
};

/* ================================================================ HELPERS */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
const txt = (s, attrs, parent) => { const t = el('text', attrs, parent); t.textContent = s; return t; };
const use = (id, x, y, w, h, attrs = {}, parent) => el('use', { href: '#' + id, x, y, width: w, height: h, ...attrs }, parent);
history.scrollRestoration = 'manual'; scrollTo(0, 0);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// cheap phones: hemicycle dots fade in instead of 230 springy scale pops
const LITE = (navigator.hardwareConcurrency || 8) <= 4;
function wrapText(t, n = 18) { const out = []; let line = ''; for (const w of t.split(' ')) { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); } line && out.push(line); return out; }
// seeded random so a reload draws the same frame (and screenshots compare)
let SEED = 7; const rnd = () => ((SEED = (SEED * 16807) % 2147483647) / 2147483647);

/* ================================================================ SYMBOLS: art.js draws them; these are plain fallbacks for anything it doesn't define */
(() => {
  const has = id => document.getElementById(id); let defs = '';
  const add = (id, s) => { if (!has(id)) defs += s; };
  // hemicycle dots (see art.js): party colour + a vote tint that inherits fill / fill-opacity from the <use>
  for (const [m, r] of [['f', 5.625], ['s', 5.625], ['n', 4.2]]) add('dot-' + m, `<symbol id="dot-${m}" viewBox="-10 -10 20 20" overflow="visible"><circle r="${r}" fill="currentColor" fill-opacity="1"/><circle r="${r}"/></symbol>`);
  // small faces (committee tables): mood (f/s/n) × blink (a/b) × accessory (0 plain, 1 glasses, 2 hair)
  const eye = (cx, dur) => `<ellipse cx="${cx}" cy="-1.2" rx="2.2" ry="2.4" fill="#fff"><animate attributeName="ry" values="2.4;2.4;.25;2.4" keyTimes="0;.92;.95;1" dur="${dur}s" repeatCount="indefinite"/></ellipse>`;
  const pupils = `<g class="look"><circle cx="-2.6" cy="-1" r="1.15" fill="#1C2621"/><circle cx="2.6" cy="-1" r="1.15" fill="#1C2621"/></g>`;
  const ACC = ['', '<g fill="none" stroke="#1C2621" stroke-width=".7"><circle cx="-2.6" cy="-1.1" r="2.9"/><circle cx="2.6" cy="-1.1" r="2.9"/></g>',
    '<path d="M-4.5 -6 Q-2.5 -10.5 0 -7.4 Q2 -10.8 4.6 -6.2" fill="none" stroke="#1C2621" stroke-width="1.3" stroke-linecap="round"/>'];
  const MOUTH = { f: 'M-2.6 2.6 Q0 4.6 2.6 2.6', s: 'M-2.4 4 Q0 2.2 2.4 4', n: 'M-2.2 3.3 L2.2 3.3' };
  for (const m of 'fsn') for (const [b, dur] of [['a', 4.1], ['b', 5.3]]) for (let a = 0; a < 3; a++)
    add(m + b + a, `<symbol id="${m}${b}${a}" viewBox="-8 -8 16 16" overflow="visible"><circle r="7.4" fill="currentColor"/>${eye(-2.6, dur + a * .37)}${eye(2.6, dur + a * .37)}${pupils}${ACC[a]}<path d="${MOUTH[m]}" stroke="#1C2621" stroke-width=".95" fill="none" stroke-linecap="round"/></symbol>`);
  const head = (skin, extra = '') => `<circle cx="20" cy="14" r="11" fill="${skin}"/><circle cx="16" cy="13" r="1.6" fill="#1C2621"/><circle cx="24" cy="13" r="1.6" fill="#1C2621"/><path d="M16 18 Q20 21 24 18" stroke="#1C2621" stroke-width="1.4" fill="none" stroke-linecap="round"/>${extra}`;
  // standing characters: viewBox 0 0 40 70, feet at the bottom
  add('char-leader', `<symbol id="char-leader" viewBox="0 0 40 70"><rect x="9" y="24" width="22" height="30" rx="9" fill="currentColor"/><rect x="12" y="52" width="6" height="16" rx="3" fill="#1C2621"/><rect x="22" y="52" width="6" height="16" rx="3" fill="#1C2621"/>${head('#E8C4A0')}</symbol>`);
  add('char-min', `<symbol id="char-min" viewBox="0 0 40 70"><rect x="9" y="24" width="22" height="30" rx="9" fill="currentColor"/><rect x="12" y="52" width="6" height="16" rx="3" fill="#1C2621"/><rect x="22" y="52" width="6" height="16" rx="3" fill="#1C2621"/>${head('#D9AE86')}</symbol>`);
  add('char-pr', `<symbol id="char-pr" viewBox="0 0 40 70"><rect x="9" y="24" width="22" height="30" rx="9" fill="#46423E"/><path d="M11 28 L29 46 L29 40 L15 26Z" fill="#046A38"/><path d="M11 32 L25 46 L29 46 L11 28Z" fill="#DA291C"/><rect x="12" y="52" width="6" height="16" rx="3" fill="#1C2621"/><rect x="22" y="52" width="6" height="16" rx="3" fill="#1C2621"/>${head('#E3BC98', '<path d="M10 11 Q20 0 30 11 Q25 6 20 6 Q15 6 10 11Z" fill="#D8D8D2"/>')}</symbol>`);
  // the Mesa: the President of the Assembleia at the desk (viewBox 0 0 100 96, as art.js); -bell is the same, ringing
  for (const id of ['char-par', 'char-par-bell']) add(id, `<symbol id="${id}" viewBox="0 0 100 96"><circle cx="50" cy="34" r="13" fill="#F1CDB0"/><rect x="34" y="46" width="32" height="20" rx="9" fill="#857B72"/><rect x="4" y="62" width="92" height="30" rx="4" fill="#B98553"/></symbol>`);
  add('prop-table', `<symbol id="prop-table" viewBox="0 0 200 80"><ellipse cx="100" cy="46" rx="96" ry="30" fill="#E7DCCB"/><ellipse cx="100" cy="40" rx="96" ry="30" fill="#F4ECDF"/></symbol>`);
  add('prop-tree', `<symbol id="prop-tree" viewBox="0 0 60 80"><rect x="27" y="48" width="6" height="30" rx="2" fill="#7C5B44"/><circle cx="30" cy="34" r="26" fill="#9BC4A6"/></symbol>`);
  if (defs) $('#defs').insertAdjacentHTML('beforeend', defs);
})();
// the seat symbol for a mood (f for / s against / n abstains). The hemicycle is dots now; `s` is kept for the old signature.
const sym = (mood, s) => `#dot-${mood}`;

/* ================================================================ CHAMBER: 230 dots, the Relator home page's hemicycle
   Geometry and order are the site's (hemicycle.component.ts) scaled to this stage: 8 rows, row step DR, first radius 5.5·DR,
   dot radius .375·DR; seats per row proportional to the radius (remainder to the last row); spots sorted left→right by angle,
   then by row; parties fill the spots in ORDER. */
const CX = 200, CY = 560, ROWS = 8, DR = 15, R0 = 5.5 * DR, R1 = R0 + (ROWS - 1) * DR, DOT_R = .375 * DR;
let SEAT = [], you, pm, halo;
const seatsBy = id => SEAT.filter(s => s.party === id);
function seatLayout(seatsOf) { // party per position, left→right, for a {party: seats} map
  const radii = [...Array(ROWS)].map((_, i) => R0 + i * DR), sum = radii.reduce((a, b) => a + b, 0), total = ORDER.reduce((n, id) => n + seatsOf[id], 0);
  const perRow = radii.map(r => Math.round(total * r / sum)); perRow[ROWS - 1] += total - perRow.reduce((a, b) => a + b, 0);
  const pos = []; radii.forEach((r, row) => { const n = perRow[row];
    for (let k = 0; k < n; k++) { const a = n === 1 ? Math.PI / 2 : Math.PI - Math.PI * k / (n - 1); pos.push({ x: CX + r * Math.cos(a), y: CY - r * Math.sin(a), a, row }); } });
  pos.sort((p, q) => q.a - p.a || p.row - q.row); let i = 0; for (const id of ORDER) for (let k = 0; k < seatsOf[id]; k++) pos[i++].party = id; return pos;
}
// party labels in the home page's legend style (dot · name · count). Middle parties sit outside the arc at their wedge's angle,
// slid along the arc to stay on screen; the two outer parties sit under the floor. Each label is a <g class=cls> (tween its opacity).
function partyLabels(parent, positions, cls) {
  for (const id of ORDER) { const ss = positions.filter(s => s.party === id); if (!ss.length) continue;
    const name = PARTIES[id].name, n = String(ss.length), w = name.length * 6.6 + n.length * 7.4 + 14; // dot + gap + text, at 11.5
    let x, y; if (id === ORDER[0] || id === ORDER[ORDER.length - 1]) { x = ss.reduce((t, s) => t + s.x, 0) / ss.length; y = CY + 24; }
    else { const a = ss.reduce((t, s) => t + s.a, 0) / ss.length, r = R1 + 22; x = CX + r * Math.cos(a);
      const lim = 200 - w / 2 - 14; if (Math.abs(x - CX) > lim) x = CX + Math.sign(x - CX) * lim;
      y = CY - Math.sqrt(Math.max(0, r * r - (x - CX) ** 2)) - (Math.abs(x - CX) > 120 ? 6 : 0); }
    x = Math.min(400 - w / 2 - 14, Math.max(w / 2 + 14, x)); // 14 units clear of the stage edge
    const g = el('g', { class: cls, opacity: 0, transform: `translate(${(x - w / 2).toFixed(1)} ${y.toFixed(1)})` }, parent);
    el('circle', { cx: 4.5, cy: -4, r: 4.5, fill: PARTIES[id].color }, g);
    const t = txt(name + ' ', { x: 13, y: 0, class: 'lab', 'font-size': 11.5, 'font-weight': 700, fill: '#1C2621' }, g);
    el('tspan', { 'font-weight': 800 }, t).textContent = n; }
}
function buildChamber(opt = {}) {
  const ch = $('#chamber');
  ch.insertAdjacentHTML('afterbegin', `
    ${opt.room ? '<use id="room" href="#room-sala" x="0" y="228" width="400" height="340"/>' : ''}
    <path d="M${CX - R1 - 12} ${CY + 8} A${R1 + 12} ${R1 + 12} 0 0 1 ${CX + R1 + 12} ${CY + 8} Z" fill="#1C2621" fill-opacity=".05"/>
    <g id="rowsArcs" fill="none" stroke="#1C2621" stroke-opacity=".05" stroke-width="1"></g><g id="seats"></g>
    <g id="labels"></g>
    <g id="tallyPos"><g id="tallyG" opacity="0" font-weight="800" font-size="20" text-anchor="middle">
      <rect x="116" y="712" width="80" height="32" rx="16" fill="#4E783D"/><rect x="204" y="712" width="80" height="32" rx="16" fill="#C0392B"/>
      <circle cx="134" cy="728" r="5" fill="#fff" opacity=".9"/><circle cx="222" cy="728" r="5" fill="#fff" opacity=".9"/>
      <text id="tF" x="164" y="735" fill="#fff">0</text><text id="tC" x="252" y="735" fill="#fff">0</text></g></g>
    <g id="bigStamp" opacity="0" transform="translate(200 495)"><g id="bigStampIn"><rect x="-62" y="-20" width="124" height="40" rx="6" fill="rgba(255,255,255,.92)" stroke="#046A38" stroke-width="4"/>
      <text id="bigStampT" y="10" text-anchor="middle" font-size="26" font-weight="800" fill="#046A38" letter-spacing="2">PASSA!</text></g></g>
    <g id="govBar" opacity="0" transform="translate(0 630)">
      <rect x="60" y="-8" width="280" height="16" rx="8" fill="#1C2621" fill-opacity=".09"/><rect id="govFill" x="60" y="-8" width="0" height="16" rx="8" fill="#4C7DAE"/>
      <rect x="199.6" y="-15" width="3" height="30" rx="1.5" fill="#1C2621"/>
      <rect x="183" y="18" width="36" height="18" rx="9" fill="#1C2621"/><text x="201" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">116</text>
      <text id="govTxt" x="340" y="-15" text-anchor="end" font-size="12" font-weight="800" fill="#56625B"></text></g>
    <g id="pmBadge" opacity="0"><path d="M-3.6 4.6L0 9.4L3.6 4.6Z" fill="#1C2621"/><rect x="-13" y="-8" width="26" height="14" rx="7" fill="#1C2621"/>
      <text y="2.8" text-anchor="middle" font-size="10" font-weight="800" fill="#FFD500" letter-spacing=".5">PM</text></g>
    <g id="mesa" transform="translate(200 660)">
      <use href="#char-par" x="-35" y="-49" width="70" height="67" id="par"/>
      <text y="32" text-anchor="middle" font-size="10.5" font-weight="800" fill="#56625B">Presidente da Assembleia</text></g>`);
  for (let i = 0; i < ROWS; i++) { const r = R0 + i * DR; el('path', { d: `M${CX - r} ${CY + 6} A${r} ${r} 0 0 1 ${CX + r} ${CY + 6}` }, $('#rowsArcs')); }
  const pos = seatLayout(Object.fromEntries(ORDER.map(id => [id, PARTIES[id].seats])));
  SEAT = pos.map((s, i) => {
    const g = el('g', { transform: `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})` }, $('#seats'));
    // the API keeps a card and its rect: the card is no longer drawn (the dot itself shows the vote), cr still carries the colour
    const card = el('g', { class: 'card' }, g), cr = el('rect', { width: 0, height: 0, fill: GREEN }, card);
    const o = { g, card, cr, i, acc: 0, ...s };
    o.f = el('use', { href: sym('f', o), x: -10, y: -10, width: 20, height: 20, fill: GREEN, 'fill-opacity': 0, style: `color:${PARTIES[s.party].color}` }, g);
    return o; });
  // the dot's tint follows cr's fill, whoever writes it (the timeline, or a part's live tap)
  const byCr = new Map(SEAT.map(s => [s.cr, s]));
  new MutationObserver(rs => rs.forEach(r => byCr.has(r.target) && byCr.get(r.target).f.setAttribute('fill', r.target.getAttribute('fill')))).observe($('#seats'), { attributes: true, attributeFilter: ['fill'], subtree: true });
  gsap.set(SEAT.map(s => s.f), { scale: 0, transformOrigin: '50% 50%' });
  gsap.set(SEAT.map(s => s.card), { scaleY: 0, transformOrigin: '50% 100%' });
  you = (() => { const m = seatsBy('moinho'), front = Math.min(...m.map(s => s.row)), mid = m.reduce((a, s) => a + s.a, 0) / m.length;
    return m.filter(s => s.row === front).sort((a, b) => Math.abs(a.a - mid) - Math.abs(b.a - mid))[0]; })();
  pm = (() => { const m = seatsBy('farol'), front = Math.min(...m.map(s => s.row)); return m.filter(s => s.row === front).sort((a, b) => b.a - a.a)[0]; })();
  $('#pmBadge').setAttribute('transform', `translate(${pm.x.toFixed(1)} ${(pm.y - 16).toFixed(1)})`);
  halo = el('circle', { cx: you.x, cy: you.y, r: 9, fill: 'none', stroke: '#1C2621', 'stroke-width': 1.4, 'stroke-dasharray': '2.5 2', opacity: 0 }, $('#seats'));
  el('animate', { attributeName: 'r', values: '8.5;11;8.5', dur: '1.4s', repeatCount: 'indefinite' }, halo);
  partyLabels($('#labels'), SEAT, 'plabel');
  // the President of the Assembleia rings the bell whenever a part makes her hop (tl.to('#par', { y: -6, yoyo… }))
  const par = $('#par'); onTick(() => { const ring = gsap.getProperty(par, 'y') < -.5, h = ring ? '#char-par-bell' : '#char-par'; if (par.getAttribute('href') !== h) par.setAttribute('href', h); });
}
// the whole room, the dots popping in from the right end, then the labels
function chamberIn(tl, at) { tl.to('#chamber', { opacity: 1, duration: .6 }, at);
  if (LITE) tl.fromTo(SEAT.map(s => s.f), { scale: 1, opacity: 0 }, { opacity: 1, duration: .3, stagger: { amount: 1, from: 'end' }, immediateRender: false }, at);
  else tl.to(SEAT.map(s => s.f), { scale: 1, duration: .4, ease: 'back.out(3)', stagger: { amount: 1, from: 'end' } }, at);
  tl.to('.plabel', { opacity: 1, duration: .4, stagger: .08 }, at + .8); }
// …or the room already in place, for a part that opens on it: behind the intro there is nothing to watch, and a pop stopped
// half way by the scroll left half a hemicycle on screen
function chamberShown() { gsap.set('#chamber', { opacity: 1 }); gsap.set(SEAT.map(s => s.f), { scale: 1, opacity: 1 }); gsap.set('.plabel', { opacity: 1 }); }
// the home page's highlight language: the other dots fade to .2 (ids = the parties that stay lit); unfocus brings them back
const focusParties = (tl, ids, at, d = .4) => tl.to(SEAT.filter(s => !ids.includes(s.party)).map(s => s.f), { opacity: .2, duration: d }, at);
const unfocus = (tl, at, d = .4) => tl.to(SEAT.map(s => s.f), { opacity: 1, duration: d }, at);
// …and a picked dot grows ×1.7 with a white edge (pickOff puts it back)
const pickSeat = (tl, s, at) => tl.set(s.f, { attr: { stroke: '#fff', 'stroke-width': .9 } }, at).to(s.f, { scale: 1.7, duration: .3, ease: 'back.out(2.4)' }, at);
const pickOff = (tl, s, at) => tl.to(s.f, { scale: 1, duration: .25 }, at).set(s.f, { attr: { stroke: 'none' } }, at + .25);

/* ================================================================ CAMERA + PROXIES (applied every frame) */
const focus = (x, y, s, vy = 380) => ({ x: 200 - x * s, y: vy - y * s, s });
const BASE = { x: 0, y: -70, s: 1 };
const cam = { ...BASE }, T = { f: 0, c: 0 }, GB = { w: 0 }, HOLDS = []; // HOLDS: see vote({ holdUntil })
const TICKS = []; const onTick = fn => TICKS.push(fn);
gsap.ticker.add(() => {
  $('#world').setAttribute('transform', `translate(${cam.x} ${cam.y}) scale(${cam.s})`);
  if (HOLDS.length) { const t = master.time(); for (const h of HOLDS) if (t >= h.t0 && t < h.t1) { T.f = h.f; T.c = h.c; } }
  // the vote pills sit under the Presidente da Assembleia's name (y 712 with the Mesa at 660) and follow the Mesa when a part moves it
  if ($('#tallyPos') && $('#mesa')) $('#tallyPos').setAttribute('transform', `translate(0 ${((+gsap.getProperty('#mesa', 'y') || 660) - 660).toFixed(1)})`);
  if ($('#tF')) { $('#tF').textContent = Math.round(T.f); $('#tC').textContent = Math.round(T.c); $('#govFill').setAttribute('width', GB.w / 230 * 280); }
  TICKS.forEach(f => f());
  const t = master.time(); let ph = -1; for (const p of PHASE_T) if (t >= p.t - .01) ph = p.i; if (ph !== curPhase) renderStrip(ph);
  stripFill(t);
});

/* ================================================================ PHASES: strip, background wipe, title card
   setup({ n, name, phases: [[name, bg, icon?], …] }): icon is an art.js symbol id (prop-urn, head-pr…) shown in the title card;
   without one the card shows the phase number. A phase change grows a circle of the new colour from `from` (stage units,
   default the centre) under the world, then the page takes the colour. */
let PART = { n: 0, name: '', phases: [] }; const PHASE_T = []; let curPhase = -2, SEG_T0 = 0;
function setup(part) { PART = part; renderStrip(-1);
  // the back button: a drawn arrow in a 40px round button (the bare "←" glyph was a 12px target)
  const home = document.querySelector('.home'); if (home) home.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M19 12H5.5M11 5.5 4.5 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $('#pcE').innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><use id="pcU" href="" x="2" y="2" width="44" height="44"/></svg><span id="pcNum"></span>`;
  $('#svg').insertBefore(el('g', { id: 'wipes' }), $('#world')); }
// the strip is a segmented bar, one segment per phase: done ones full (tap one to go back to it), the current one fills with the
// scroll, the rest empty; above it the phase's name and "2/4". (It was 7px dots: too small to read, and nothing said how far in you were.)
function renderStrip(ph) { curPhase = ph; const bar = $('#stripDots'), n = PART.phases.length;
  if (bar.children.length !== n) { bar.innerHTML = '';
    PART.phases.forEach((p, i) => { const d = document.createElement('i'); d.title = p[0]; d.innerHTML = '<b></b>'; d.onclick = () => { if (i < curPhase) toPhase(i); }; bar.appendChild(d); }); }
  [...bar.children].forEach((d, i) => { d.className = i === ph ? 'on' : i < ph ? 'done' : ''; d.firstChild.style.width = i < ph ? '100%' : '0%'; });
  $('#stripLab').innerHTML = `<span>Parte ${PART.n} · ${ph < 0 ? PART.name : `<b>${PART.phases[ph][0]}</b>`}</span>` + (ph < 0 ? '' : `<span class="k">${ph + 1}/${n}</span>`); }
// the current segment's fill: how far the playhead is between this phase's start and the next one's (or the end)
function stripFill(t) { if (curPhase < 0) return; const d = $('#stripDots').children[curPhase]; if (!d) return;
  const a = PHASE_T.find(p => p.i === curPhase), b = PHASE_T.find(p => p.i > curPhase), t1 = b ? b.t : master.duration();
  const f = Math.min(1, Math.max(0, (t - a.t) / Math.max(.01, t1 - a.t)));
  // width, not scaleX (a scale squashed the round ends flat), and never under 6px: narrower than its height, the pill's ends can't be
  // round yet and it looked like it rounded off while growing. So the phase starts as a round dot ("you are here") and grows from it.
  d.firstChild.style.width = `calc(6px + (100% - 6px) * ${f.toFixed(4)})`; }
// back to a phase: the scroll position of its start (its title card), smooth; the timeline rewinds through the scenes on the way
function toPhase(i) { const p = PHASE_T.find(q => q.i === i); if (!p) return; const t = p.t + .02, vh = innerHeight;
  if (STEP) { const k = STOPS.findIndex(s => s > t); if (k > 0) goStep(k); return; } // the phase's first step
  segs.forEach((s, k) => { if (t < s.t0 || t > s.t0 + s.dur) return; const h = s.sp.offsetHeight - (k === segs.length - 1 ? vh : 0);
    scrollTo({ top: s.sp.offsetTop + (t - s.t0) / Math.max(.01, s.dur) * h, behavior: reduce ? 'auto' : 'smooth' }); }); }
const CARDS = []; // absolute [start, end] of every title card: cap() never starts a caption inside one
function phase(tl, i, at = 0, from = { x: 200, y: 380 }) {
  PHASE_T.push({ t: SEG_T0 + at, i });
  // phase 0: the page already starts in its colour and the intro already names the part, so no wipe and no card.
  // (The old wipe + card + intro fade + scene pop all landed in the first half-screen of scroll: the "blink".)
  if (i === 0) { document.body.style.setProperty('--bgc', PART.phases[0][1]); return .5; }
  CARDS.push([SEG_T0 + at, SEG_T0 + at + 1.55]);
  // whatever caption is still up (dur 0, or a long one) leaves before the card arrives: no old text showing on the card
  { const t0 = SEG_T0 + at; for (const w of CAPWIN) if (w.t0 < t0 - .3 && w.t1 > t0 - .3) w.t1 = t0 - .3; }
  const [name, bg, icon] = PART.phases[i];
  const w = el('circle', { cx: from.x, cy: from.y, r: 0, fill: bg }, $('#wipes'));
  tl.fromTo(w, { attr: { r: 0 } }, { attr: { r: 820 }, duration: 1, ease: 'power2.inOut', immediateRender: false }, at)
    .to(document.body, { '--bgc': bg, duration: .05, ease: 'none' }, at + .95).set(w, { attr: { r: 0 } }, at + 1);
  tl.set('#pcE', { attr: { class: icon ? 'e ic' : 'e' } }, at).set('#pcU', { attr: { href: icon ? '#' + icon : '' } }, at).set('#pcNum', { textContent: icon ? '' : i + 1 }, at)
    .set('#pcK', { textContent: `Parte ${PART.n} · ${i + 1} de ${PART.phases.length}` }, at).set('#pcN', { textContent: name }, at)
    .fromTo('#pcard', { opacity: 0, scale: .85, y: -12 }, { opacity: 1, scale: 1, y: 0, duration: .45, ease: 'back.out(2)', immediateRender: false }, at)
    .fromTo('#pcE svg', { rotation: -14, scale: .6 }, { rotation: 0, scale: 1, duration: .6, ease: 'back.out(2.4)', immediateRender: false }, at + .1)
    .to('#pcard', { opacity: 0, scale: .96, y: -14, duration: .3, ease: 'power2.in' }, at + 1.2);
  return 1.7; // captions start after the card
}

/* ================================================================ CAPTIONS (dur 0 = stays until something hides it)
   A caption is NOT scrubbed: the timeline only says when it is due (a window in master time); the fade itself runs on the wall clock
   (.3 s in, .2 s out). When it was scrubbed, a flick of the wheel crossed its whole fade in a few pixels and it flickered, and the
   "settle" snap that used to move the scroll target to a fade's edge made the art jump back and forth when you stopped mid-fade. */
const CAPS = [], CAPWIN = [], FADES = []; // FADES: [a, b, in] spans a scroll must not rest in (the intro's fade, a build-up); captions are no longer in it
const INTRO_END = .7; // introOut fades the intro over 0–.6: the first caption waits for it (no ghost on ghost)
function cap(tl, html, at, dur = 2.6) { const p = document.createElement('p'); p.className = 'cap'; p.innerHTML = html; $('#caps').appendChild(p); CAPS.push(p); gsap.set(p, { y: 14 });
  if (SEG_T0 + at < INTRO_END) { const d = INTRO_END - SEG_T0 - at; at += d; if (dur) dur = Math.max(1.4, dur - d); }
  for (const [a, b] of CARDS) { const t = SEG_T0 + at; if (t > a - .2 && t < b) { const d = b - t; at += d; if (dur) dur = Math.max(1.4, dur - d); } }
  // one caption at a time: whatever is still due when this one starts ends there
  const t0 = SEG_T0 + at; for (const w of CAPWIN) if (w.t0 < t0 && w.t1 > t0) w.t1 = t0;
  CAPWIN.push({ p, t0, t1: dur ? t0 + dur : Infinity, on: false }); return p; }
gsap.ticker.add(() => { const t = master.time();
  for (const w of CAPWIN) { const on = t >= w.t0 && t < w.t1; if (on === w.on) continue; w.on = on;
    if (on) { const busy = CAPWIN.some(o => o !== w && +gsap.getProperty(o.p, 'opacity') > .05); // an outgoing caption clears first: no ghost on ghost
      gsap.to(w.p, { opacity: 1, y: 0, duration: .3, delay: busy ? .15 : 0, overwrite: true }); }
    else gsap.to(w.p, { opacity: 0, y: t >= w.t1 ? -10 : 14, duration: .2, overwrite: true }); } });

/* ================================================================ MASTER TIMELINE + SCROLL MAPPING + GATES */
const master = gsap.timeline({ paused: true });
const segs = [];
let endWhen = () => true; // a part with taps says when its story is complete
function addSeg(vh, build) {
  const sp = document.createElement('div'); sp.className = 'spacer'; sp.style.setProperty('--h', vh + 'vh'); $('#spacers').appendChild(sp);
  SEG_T0 = master.duration(); const tl = gsap.timeline(); build(tl); master.add(tl, SEG_T0);
  segs.push({ sp, t0: SEG_T0, dur: tl.duration() }); return segs.length - 1; }
// scroll length of every beat is multiplied by this (default .72). Try ?pace=0.6
const PACE = Math.min(1.5, Math.max(.25, +new URLSearchParams(location.search).get('pace') || .72));
document.documentElement.style.setProperty('--pace', PACE);
let gate = null, gateShown = false;
function onScroll() { if (STEP) return; // step mode: the page does not scroll, the stepper drives time (see STEPS below)
  const y = scrollY, vh = innerHeight; let time = 0, lastP = 0;
  segs.forEach((s, k) => { const last = k === segs.length - 1, top = s.sp.offsetTop, h = s.sp.offsetHeight - (last ? vh : 0);
    const p = Math.min(1, Math.max(0, (y - top) / Math.max(1, h))); if (y >= top) { time = s.t0 + p * s.dur; lastP = last ? p : 0; } });
  TARGET = time; if (reduce) master.time(time);
  $('#hint').style.opacity = y < 300 || (gate && lastP > .97 && !gateShown) ? 1 : 0;
  $('#intro').style.pointerEvents = 'none';
  const wantGate = !!gate && lastP > .96;
  if (wantGate !== gateShown) { gateShown = wantGate; document.body.classList.toggle('gating', wantGate); // the footer line hides under a panel
    gsap.to(gate, { yPercent: wantGate ? 0 : 140, duration: .5, ease: wantGate ? 'back.out(1.4)' : 'power2.in' });
  } // the stage lift that keeps the art above the panel follows the scroll (below), not this toggle: a 22% slide in one step read as a jump
  if (gate) gsap.set('#svg', { yPercent: -GATE_LIFT * Math.min(1, Math.max(0, (lastP - .22) / .4)) });
  const endOn = !gate && endWhen() && lastP > .85; $('#end').classList.toggle('on', endOn); gsap.to('#end', { opacity: endOn ? 1 : 0, y: endOn ? 0 : 30, duration: .4 });
}
// (no scroll 'settle' snap any more: it moved the animation time on its own when you stopped inside a span, the next scroll tick pulled it back, and the scene shook left and right)
// in = 2: a build-up (dots flying in, a room filling) that must not rest half done; it settles on whichever end is nearer
function settle() { if (reduce) return; for (const [a, b, fin] of FADES) if (TARGET > a && TARGET < b) { TARGET = fin === 2 ? (TARGET - a < b - TARGET ? a : b) : fin ? b : a; return; } }
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
// scroll → time: one exponential follow per frame (was a new 0.7 s tween on every scroll event, which churned and stuttered on flicks)
let TARGET = 0;
gsap.ticker.add((now, dt) => { if (STEP) return; const cur = master.time(), d = TARGET - cur; if (Math.abs(d) < .0005) return;
  master.time(Math.abs(d) < .002 ? TARGET : cur + d * (1 - Math.exp(-dt / 1000 * 7))); });
// the caption veil: a band of the page colour behind the caption, so art and dots never run through the text (phone layout)
const VEIL = document.createElement('div'); VEIL.className = 'veil'; document.body.appendChild(VEIL);
gsap.ticker.add(() => { let v = 0, h = 0;
  for (const p of CAPS) { const o = +gsap.getProperty(p, 'opacity'); if (o > v) { v = o; h = p._h || (p._h = p.offsetHeight); } }
  VEIL.style.opacity = v.toFixed(3); if (v > 0) VEIL.style.height = (h + 118) + 'px'; });
// draw the first frame before anything shows, then reveal (no raw-SVG frame on load)
/* tall phones: the stage is width-bound, so every extra pixel of height used to open a band between the captions and the art.
   Pin stage y 130 just under the caption zone (where it sits on the 390×760 design phone); the rest of the extra height goes
   below. Done with the viewBox origin (not a transform), so camera, gates and the PC crop are untouched. Off in the PC layout. */
const PCQ = matchMedia('(min-width:960px) and (min-aspect-ratio:5/4)');
function frameStage() { const s = $('#svg'); if (!s) return;
  if (PCQ.matches) { s.setAttribute('viewBox', '0 0 400 700'); s.setAttribute('preserveAspectRatio', 'xMidYMid meet'); return; }
  const k = Math.min(innerWidth / 400, innerHeight / 700), top = (innerHeight - 700 * k) / 2, want = Math.min(top, Math.max(0, 188 - 130 * k));
  s.setAttribute('preserveAspectRatio', 'xMidYMin meet'); s.setAttribute('viewBox', `0 ${(-want / k).toFixed(2)} 400 700`); }
frameStage(); addEventListener('resize', frameStage); PCQ.addEventListener?.('change', frameStage);
// A part that needs data before it can build its timeline (Part 4) sets window.DEFER_BOOT = true before this file loads, awaits
// loadFacts(url), builds, calls start() and then boot(). Every other part boots itself on DOMContentLoaded, exactly as before.
function boot() { master.time(.001); master.time(0); onScroll(); requestAnimationFrame(() => document.documentElement.classList.add('ready')); }
if (!window.DEFER_BOOT) addEventListener('DOMContentLoaded', boot);
// the JSON of one of our own data files, or null when it cannot be read (the part then shows its no-data ending: never guessed numbers)
const loadFacts = url => fetch(url, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
let GATE_LIFT = 22; // % of the stage the art is lifted by while the panel is up (0: the part pans its own camera instead)
// pcLift: the lift in the PC layout, where the panel sits low in the art column (default: under half the phone lift)
let GATE_LIFT_PC = 10; function openGate(g, lift = 22, pcLift = lift * .45) { gate = g; GATE_LIFT = lift; GATE_LIFT_PC = pcLift; gsap.set(g, { xPercent: -50, yPercent: 140 }); onScroll(); }
function closeGate(nudge = true) { const g = gate; gate = null; gateShown = false; document.body.classList.remove('gating'); gsap.to(g, { yPercent: 140, duration: .4, ease: 'power2.in' }); gsap.to('#svg', { yPercent: 0, duration: .6 });
  setTimeout(() => { onScroll(); if (nudge) STEP ? (refreshSteps(), next()) : scrollBy({ top: innerHeight * .5, behavior: reduce ? 'auto' : 'smooth' }); }, 150); }
gsap.set('.gate', { xPercent: -50, yPercent: 140 });
// take the reader to the start of segment i (e.g. the first segment a tap just added). closeGate() keeps its own half-screen nudge.
function toSeg(i, smooth = !reduce) { const s = segs[i]; if (!s) return;
  // step mode: a tap appended segments (their rest() calls are in STOPS already): learn them, then play on into the first one
  if (STEP) { refreshSteps(); const k = STOPS.findIndex(t => t > s.t0 + .01); if (k > 0) goStep(k); return; }
  scrollTo({ top: s.sp.offsetTop + 2, behavior: smooth ? 'smooth' : 'auto' }); }

/* ================================================================ TIMELINE HELPERS */
/* MOTION: the shared motion vocabulary (design-explicador.md §7) for a part that has no private copy. Parts 1 and 3 keep theirs, so these
   live in one namespace (a top-level `const pop` here would clash with theirs). Use: const { fr, A, pop, land, hop, walk, person } = MOTION.
   Every tween is a fromTo with immediateRender:false, so any frame is reachable forward, backward or by a jump. */
const MOTION = (() => {
  // the tween: from → to, never rendering the "from" early
  const fr = (tl, t, a, b, at) => tl.fromTo(t, a, { ...b, immediateRender: false }, at);
  // an art.js symbol drawn at height h, centred on cx, its bottom on `bottom`
  const A = (id, cx, bottom, h, attrs = {}, parent) => el('use', { ...ART.attrs(id, cx, bottom, h), ...attrs }, parent);
  // pop: anything appearing (back.out); a crowd passes a stagger
  const pop = (tl, t, at, o = {}) => fr(tl, t, { scale: 0, transformOrigin: o.origin || '50% 50%' }, { scale: 1, duration: o.d || .5, ease: o.ease || 'back.out(2.4)', stagger: o.stagger }, at);
  // land: a small squash about the feet
  const land = (tl, g, at) => fr(tl, g, { scaleY: .9, transformOrigin: '50% 100%' }, { scaleY: 1, duration: .2, ease: 'back.out(2)' }, at);
  // hop: anticipation, up, down, land (g is the inner group: its y belongs to the hop only). Returns the time it ends.
  const hop = (tl, g, at, h = 10) => {
    fr(tl, g, { scaleY: 1, transformOrigin: '50% 100%' }, { scaleY: .9, duration: .15, ease: 'power2.in' }, at);
    fr(tl, g, { scaleY: .9 }, { scaleY: 1, duration: .1 }, at + .15);
    fr(tl, g, { y: 0 }, { y: -h, duration: .25, ease: 'power1.out' }, at + .15);
    fr(tl, g, { y: -h }, { y: 0, duration: .25, ease: 'power2.in' }, at + .4);
    land(tl, g, at + .65); return at + .85; };
  // walk: a move (power2.inOut) with little hops on the way, then a landing. `pos` moves in x, `inner` bobs. Returns the time it ends.
  const walk = (tl, pos, inner, x0, x1, at, d) => { const n = Math.max(2, Math.round(d / .34));
    fr(tl, pos, { x: x0 }, { x: x1, duration: d, ease: 'power2.inOut' }, at);
    fr(tl, inner, { y: 0 }, { y: -4, duration: d / n / 2, ease: 'power1.out', yoyo: true, repeat: n * 2 - 1 }, at);
    land(tl, inner, at + d); return at + d + .2; };
  // a person you can move (pos), hop/squash (inner) and flip/re-pose (u), feet at local (0, 0)
  const person = (parent, id, h, color, x = 0, y = 0) => { const pos = el('g', {}, parent), inner = el('g', {}, pos), flip = el('g', {}, inner);
    const u = A(id, 0, 0, h, color ? { style: `color:${color}` } : {}, flip); gsap.set(pos, { x, y }); return { pos, inner, flip, u }; };
  return { fr, A, pop, land, hop, walk, person };
})();
const camTo = (tl, c, at, d = 2, ease = 'power2.inOut') => tl.to(cam, { ...c, duration: d, ease }, at);
const look = (tl, x, y, at, d = .6) => tl.to('.look', { x, y, duration: d, ease: 'power2.inOut' }, at);
// the intro's fade settles like a caption's: a reader who stops half way lands on the scene, never on the intro dissolving
// into it (from .02, so a stray pixel of scroll on load does not skip the cover)
const introOut = tl => { tl.to('#intro', { opacity: 0, y: -40, duration: .6 }, 0); FADES.push([.02, .6, 1]); };
// the stamp pivots on its own centre (svgOrigin 0 0 = the parent's translate), never on its bbox, which changes with the word and drifted on rewind;
// the frame widens with the word, so CHUMBA fits without a per-part font hack
function bigStamp(tl, word, color, at, hold = 3) { const w = Math.max(124, word.length * 21 + 26);
  tl.set('#bigStampT', { textContent: word, attr: { fill: color } }, at).set('#bigStampIn rect', { attr: { stroke: color, x: -w / 2, width: w } }, at)
  .fromTo('#bigStamp', { opacity: 0 }, { opacity: 1, duration: .2, immediateRender: false }, at)
  .fromTo('#bigStampIn', { scale: 3, rotation: -20, svgOrigin: '0 0' }, { scale: 1, rotation: -8, duration: .5, ease: 'back.out(2)', immediateRender: false }, at);
  if (hold) tl.to('#bigStamp', { opacity: 0, duration: .3 }, at + hold); } // hold 0: it stays (step mode: the scene rests on it, the next one clears it)
const GREEN = '#4E783D', RED = '#C0392B', GREY = '#C2C8C4';
const moodOf = c => c === RED ? 's' : c === GREY ? 'n' : 'f';
// a vote: each dot pops (×1.35) and takes the vote colour, front row first; abstentions shrink (dot-n) and go grey.
// colorOf(seat) → GREEN / RED / GREY. Scrub-safe: every tween is a fromTo or a set.
// opt.holdUntil (opt-in, segment-local time, may lie in a later segment): keep this vote's final tally on T from the end of the
// count until then, so scrolling back from a later vote (which resets T to 0:0) shows this vote's numbers again. It is applied in
// the ticker, not as a tween, so it never lengthens the segment.
function vote(tl, colorOf, at, d = 3, tally = true, opt = {}) {
  const order = [...SEAT].sort((a, b) => a.row - b.row || b.a - a.a), fs = order.map(s => s.f), st = { amount: d * .8 };
  tl.set(order.map(s => s.cr), { attr: { fill: (i) => colorOf(order[i]) } }, at)
    .set(fs, { attr: { href: (i) => sym(moodOf(colorOf(order[i])), order[i]) } }, at + .01)
    .fromTo(fs, { attr: { 'fill-opacity': 0 } }, { attr: { 'fill-opacity': 1 }, duration: .25, ease: 'none', stagger: st, immediateRender: false }, at)
    .fromTo(fs, { scale: 1 }, { scale: 1.35, duration: .14, ease: 'power2.out', stagger: { ...st, yoyo: true, repeat: 1 }, immediateRender: false }, at);
  if (tally) { const f = SEAT.filter(s => colorOf(s) === GREEN).length, c = SEAT.filter(s => colorOf(s) === RED).length;
    tl.fromTo('#tallyG', { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, at).fromTo(T, { f: 0, c: 0 }, { f, c, duration: d, ease: 'none', immediateRender: false }, at);
    if (opt.holdUntil != null) HOLDS.push({ t0: SEG_T0 + at + d, t1: SEG_T0 + opt.holdUntil, f, c }); } }
// back to the party colours (the name is from the time there were cards)
const cardsDown = (tl, at) => tl.to(SEAT.map(s => s.f), { attr: { 'fill-opacity': 0 }, duration: .4, stagger: { amount: .4 } }, at)
  .set(SEAT.map(s => s.f), { attr: { href: sym('f') } }, at + .3).to('#tallyG', { opacity: 0, duration: .3 }, at);
// red, party by party, against the 116 line (Government scenes): ids in order, returns the time after the last one
function against(tl, ids, at, gap = .9) { let n = 0;
  ids.forEach((id, k) => { const t = at + k * gap, ss = seatsBy(id), fs = ss.map(s => s.f), from = n; n += ss.length;
    tl.set(ss.map(s => s.cr), { attr: { fill: RED } }, t).set(fs, { attr: { href: sym('s') } }, t)
      .fromTo(fs, { attr: { 'fill-opacity': 0 } }, { attr: { 'fill-opacity': 1 }, duration: .2, stagger: { amount: .4 }, immediateRender: false }, t)
      .fromTo(fs, { scale: 1 }, { scale: 1.35, duration: .14, stagger: { amount: .4, yoyo: true, repeat: 1 }, immediateRender: false }, t)
      .fromTo(GB, { w: from }, { w: n, duration: .5, immediateRender: false }, t).set('#govTxt', { textContent: `contra: ${n}` }, t); });
  tl.set('#govFill', { attr: { fill: RED } }, at); return at + ids.length * gap; }

// a party abstains: its dots go grey, shrink (dot-n) and fade to .55; unabstain puts them back. Returns the time it ends.
function abstain(tl, ids, at) { const ss = ids.flatMap(seatsBy), fs = ss.map(s => s.f);
  tl.set(ss.map(s => s.cr), { attr: { fill: GREY } }, at).set(fs, { attr: { href: sym('n') } }, at)
    .fromTo(fs, { attr: { 'fill-opacity': 0 }, opacity: 1 }, { attr: { 'fill-opacity': 1 }, opacity: .55, duration: .4, stagger: { amount: .4 }, immediateRender: false }, at);
  return at + .8; }
function unabstain(tl, ids, at) { const fs = ids.flatMap(seatsBy).map(s => s.f);
  tl.fromTo(fs, { attr: { 'fill-opacity': 1 }, opacity: .55 }, { attr: { 'fill-opacity': 0 }, opacity: 1, duration: .4, immediateRender: false }, at).set(fs, { attr: { href: sym('f') } }, at + .4);
  return at + .4; }

/* ================================================================ fonte chips */
document.addEventListener('click', e => { const b = e.target.closest('.fonte'), tip = $('#tip');
  if (!b) { gsap.to(tip, { opacity: 0, duration: .2 }); return; }
  const [t, src] = FACTS[b.dataset.f]; tip.innerHTML = t + '<br><span style="opacity:.7">' + src + '</span>';
  const r = b.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - Math.min(290, innerWidth - 16) - 8, r.left - 130)) + 'px'; tip.style.top = (r.bottom + 8) + 'px';
  gsap.fromTo(tip, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: .2 }); });

/* ================================================================ STEPS: one action = one step of the story
   A part that marks rest frames (rest(tl, at): a finished, readable picture, its caption up) is told in steps instead of scrubbed:
   one wheel burst (any size), one swipe, one key or one arrow tap plays the story to the next rest frame on the clock, at the
   speed its motion was designed for; back plays it in reverse. Steps split by logic, so they last as long as their action does.
   Stretches where nothing moves are crossed fast (BUSY), so an action never answers with dead air. ?scrub=1: the old scroll scrub.
   A part with no rest() calls stays scrubbed. */
const STOPS = []; let STEP = false, SI = 0, FROM = 0, BUSY = [], NAV = null, ARRIVED = -1, stepEnd = false;
const rest = (tl, at) => STOPS.push(SEG_T0 + at);
const floorIdx = t => { let k = 0; STOPS.forEach((s, i) => { if (s <= t + .002) k = i; }); return k; };
const ceilIdx = t => { const k = STOPS.findIndex(s => s >= t - .002); return k < 0 ? STOPS.length - 1 : k; };
function goStep(i) { const k = Math.max(0, Math.min(STOPS.length - 1, i)); if (k !== SI) FROM = master.time(); SI = k; if (reduce) master.time(STOPS[SI]); }
// queue at most one step ahead of the playhead (a burst of actions never runs the story away)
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
// timeline time as the reader lives it: dead air plays nine times faster (see the ticker below), so it counts a ninth
const busyBefore = t => { let m = 0; for (const [a, b] of BUSY) { if (a >= t) break; m += Math.min(b, t) - a; } return m; };
const wallT = t => { const m = busyBefore(t); return m + (t - m) / 9; };
// how much dead air lies ahead of t in direction dir (0 if something is moving now)
function idleAhead(t, dir) { let best = Infinity;
  for (const [a, b] of BUSY) { if (dir > 0 ? t >= a && t < b : t > a && t <= b) return 0;
    const g = dir > 0 ? a - t : t - b; if (g > 0 && g < best) best = g; } return best; }
gsap.ticker.add((now, dt) => { if (!STEP) return; const cur = master.time(), goal = STOPS[SI], d = goal - cur;
  if (Math.abs(d) > 1e-4 && !reduce) { const dir = Math.sign(d), s = Math.min(dt, 50) / 1000;
    const queued = dir > 0 ? SI - floorIdx(cur) > 1 : ceilIdx(cur) - SI > 1;
    const v = (dir > 0 ? 1 : 2) * (queued ? 2.2 : 1), idle = idleAhead(cur, dir);
    const step = idle > 0 ? Math.min(idle + .001, s * v * 9) : s * v; // dead air: nine times faster, up to where motion starts
    master.time(cur + dir * Math.min(Math.abs(d), step)); }
  stepUI(); });
function stepUI() { const t = master.time(), arrived = Math.abs(t - STOPS[SI]) < .002 ? SI : -1, last = SI === STOPS.length - 1, n = STOPS.length - 1;
  const home = SI === 0 && t < .05; $('#hint').style.opacity = home ? 1 : 0;
  // the step bar: how much of this step (or a queued run of them) has played, in watched time rather than timeline time, so it
  // fills evenly with what moves instead of crawling through the motion and then leaping across the fast-forwarded stillness
  const sb = $('#stepBar'), wg = wallT(STOPS[SI]), span = Math.abs(wg - wallT(FROM)),
    f = arrived >= 0 ? 1 : span < .005 ? 0 : 1 - Math.abs(wg - wallT(t)) / span;
  if (sb) { sb.firstChild.style.width = (Math.min(1, Math.max(0, f)) * 100).toFixed(2) + '%'; sb.classList.toggle('ready', arrived >= 0 && !last); }
  if (NAV) { NAV.classList.toggle('on', !home); NAV.classList.toggle('ready', arrived >= 0 && !last && !home); NAV.querySelector('.sc').textContent = `${SI} / ${n}`;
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
// input: anything that is a button, a link, a panel or a chip keeps its own clicks and touches
const OWN = 'button,a,.gate,.end,.tip,.strip,.stepnav';
// the wheel: one burst is one step, however many notches or pixels. A burst ends after 180 ms of quiet; inside a trackpad's
// inertia tail, a fresh flick shows as a sharp rise in delta and counts as a new action.
let wLast = 0, wFired = 0, wSign = 0; const wHist = [];
addEventListener('wheel', e => { if (!STEP || e.ctrlKey) return; e.preventDefault();
  const now = performance.now(), d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX, a = Math.abs(d); if (a < 1) return;
  const quiet = now - wLast > 180, avg = wHist.length ? wHist.reduce((x, y) => x + y, 0) / wHist.length : 0; wLast = now;
  const rise = now - wFired > 400 && a > 25 && a > avg * 2.2, turn = Math.sign(d) !== wSign && now - wFired > 250;
  wHist.push(a); if (wHist.length > 4) wHist.shift();
  if (quiet || rise || turn) { wFired = now; wSign = Math.sign(d); d > 0 ? next() : prev(); } }, { passive: false });
// touch: one swipe is one step, fired as soon as the finger has travelled 24 px (up or left: forward)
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
// the stop list, the motion map and the caption windows, from what the master holds now (again after a tap appends segments)
function refreshSteps() { STOPS.push(0, master.duration()); STOPS.sort((a, b) => a - b);
  for (let i = STOPS.length - 1; i > 0; i--) if (STOPS[i] - STOPS[i - 1] < .05) STOPS.splice(i, 1);
  buildBusy();
  // a caption stays up until the next one (or a title card) takes over: whichever rest frame the reader stops on, it has its sentence
  const ws = [...CAPWIN].sort((a, b) => a.t0 - b.t0);
  ws.forEach((w, i) => { if (w.t1 === Infinity && i + 1 < ws.length) w.t1 = ws[i + 1].t0; // a "stays" caption, now followed
    let until = i + 1 < ws.length ? ws[i + 1].t0 : Infinity;
    // up to the title card itself, not .3 before it (phase()'s scrub margin): a scene's end rest sits .02 before its card
    for (const [a] of CARDS) if (a > w.t0 && a < until) until = a;
    w.t1 = Math.max(w.t1, until); }); }
function startSteps() { STEP = true; document.documentElement.classList.add('step'); refreshSteps();
  NAV = document.createElement('nav'); NAV.className = 'stepnav'; NAV.setAttribute('aria-label', 'Passos');
  NAV.innerHTML = `<button class="sp" aria-label="Passo anterior">${CHEV('M15 6l-6 6 6 6')}</button><span class="sc" aria-live="polite"></span><button class="sn" aria-label="Passo seguinte">Seguinte${CHEV('M9 6l6 6-6 6')}</button>`;
  $('.strip').insertAdjacentHTML('beforeend', '<div class="stepbar" id="stepBar" aria-hidden="true"><b></b></div>');
  NAV.querySelector('.sp').onclick = prev; NAV.querySelector('.sn').onclick = next; document.body.appendChild(NAV);
  const h = +((location.hash.match(/^#(\d+)$/) || [])[1] || 0); // #12 opens step 12 (handy for testing; the address follows the reader)
  const first = () => { if (h) { SI = Math.min(STOPS.length - 1, h); master.time(STOPS[SI]); } stepUI(); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', first) : first(); } // already loaded: a part that waited for its data

function start() { master.progress(0); renderStrip(-1);
  if (STOPS.length && !new URLSearchParams(location.search).has('scrub')) startSteps(); else onScroll(); }
