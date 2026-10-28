setup({ n: 2, name: 'Quem governa', phases: [['No boletim', '#F1ECF8', 'prop-ballot'], ['Ninguém tem 116', '#EAF2FB', 'p2-ic116'], ['Belém', '#FBEDEB', 'bld-belem'],
  ['O Governo', '#EDF5EE', 'prop-table'], ['Como cai?', '#FBEDEB', 'p2-ic-fall'], ['Cai ou fica?', '#F6F0E4', 'p2-ic-oe'], ['E depois?', '#EAF2FB', 'prop-urn']] });
buildChamber();
Object.assign(FACTS, {
  inventados: ['Os partidos e os seus lugares são inventados para o exemplo. A regra é real: a maioria absoluta de 230 deputados é 116.', CRP],
  pr: ['Constituição, art. 121.º: o Presidente da República é eleito por sufrágio universal, direto e secreto. Art. 128.º: o mandato dura cinco anos.', CRP],
  pmNao: ['Constituição, art. 187.º n.º 1: o Primeiro-Ministro é nomeado pelo Presidente, ouvidos os partidos e tendo em conta os resultados eleitorais. A Constituição não exige que seja deputado. Art. 192.º n.º 4: rejeitar o programa do Governo exige a maioria absoluta dos deputados (116).', CRP],
  naoGoverna: ['Constituição, art. 182.º: é o Governo que conduz a política geral do país. Art. 133.º e 134.º: o Presidente nomeia o Primeiro-Ministro, pode dissolver a Assembleia e pode vetar leis e decretos.', CRP],
  ministros: ['Constituição, art. 187.º n.º 2: os ministros são nomeados pelo Presidente da República, sob proposta do Primeiro-Ministro. A Assembleia não vota cada ministro.', CRP],
  responde: ['Constituição, art. 190.º: o Governo é responsável perante a Assembleia da República. Art. 162.º a): compete à Assembleia apreciar os atos do Governo.', CRP],
  confianca: ['Constituição, art. 193.º: o Governo pode pedir à Assembleia um voto de confiança. Art. 195.º n.º 1 e): se não for aprovado, o Governo é demitido.', CRP],
  cair: ['Constituição, art. 195.º n.º 1: o Governo é demitido, entre outros casos, se o Primeiro-Ministro se demitir (b), se o programa for rejeitado (d), se uma moção de confiança não for aprovada (e) ou se uma moção de censura for aprovada por maioria absoluta (f).', CRP],
  oe2: ['Constituição, art. 161.º g): a Assembleia aprova o Orçamento. O chumbo do Orçamento não está entre as causas de demissão do Governo (art. 195.º). Art. 133.º e): o Presidente pode dissolver a Assembleia.', CRP],
  dissolver: ['Constituição, art. 133.º e): o Presidente da República pode dissolver a Assembleia, ouvidos os partidos e o Conselho de Estado; marca então eleições. Art. 172.º: com limites.', CRP],
  d2021: ['O Orçamento do Estado para 2022 foi chumbado na Assembleia a 27-10-2021. O Governo não se demitiu. O Presidente dissolveu a Assembleia a 05-12-2021; as eleições foram a 30-01-2022.', 'Rádio Renascença (rr.pt), 05-12-2021; parlamento.pt'],
  d2023: ['O Primeiro-Ministro demitiu-se a 07-11-2023. O Presidente dissolveu a Assembleia a 15-01-2024; as eleições foram a 10-03-2024.', 'ECO, eco.sapo.pt/2023/12/07/marcelo-assina-decreto-de-demissao-do-governo/; Rádio Renascença, rr.pt/noticia/politica/2024/01/15/assembleia-da-republica-fica-dissolvida-esta-segunda-feira/362743/'],
  d2025: ['A moção de confiança do Governo foi rejeitada a 11-03-2025. O Presidente dissolveu a Assembleia a 19-03-2025; as eleições foram a 18-05-2025.', 'ECO, eco.sapo.pt/2025/03/19/marcelo-dissolve-a-assembleia-da-republica-e-convoca-eleicoes'],
  dissol: ['Constituição, art. 172.º n.º 1: a Assembleia não pode ser dissolvida nos seis meses posteriores à sua eleição, no último semestre do mandato do Presidente da República, nem durante o estado de sítio ou de emergência.', CRP],
  gestao: ['Constituição, art. 186.º n.º 5: depois de demitido, e até o novo Governo tomar posse, o Governo limita-se aos atos estritamente necessários à gestão dos negócios públicos.', CRP],
});
const fonte = k => `<button class="fonte" data-f="${k}">fonte</button>`;

/* ================================================================ BUILD */
/* scrub safety on fast scrolls: by default GSAP defers ("lazy") the first write of a .to() tween to the end of the tick, so when one
   frame first-renders two .to() tweens of the same property (camTo → camTo, unfocus → focus), the second records a stale start
   (the camera jumped back to the ballot on a fast scroll-back from the Conselho). Every tween this part builds writes at once. */
gsap.defaults({ lazy: false });
const INK = '#1C2621', COL = id => PARTIES[id].color;
const fr = (tl, t, from, to, at) => tl.fromTo(t, from, { ...to, immediateRender: false }, at); // scrub-safe tween
const scr = (c, x, y) => ({ x: x * c.s + c.x, y: y * c.s + c.y });                               // world → viewBox at camera c
const has = id => !!document.getElementById(id);
/* pacing: the same scroll length per unit of master time in every segment (23.5vh, as before). The last segment also needs one
   screen of scroll to play out (the engine maps it to height − 1 viewport); segments appended after the tap move that extra along. */
const VHU = 23.5, sizeSpacers = () => segs.forEach((s, k) => s.sp.style.setProperty('--h', Math.round(s.dur * VHU + (k === segs.length - 1 ? 100 : 0)) + 'vh'));
/* never insert anything at a negative local time: GSAP then shifts the whole segment and pre-renders its first ~.3, so those .to()
   tweens record their start from the build-time DOM (scrolling back showed a hidden "?", a missing caption, the camera at the
   ballot). The engine's phase() fades a lingering caption at at − .3 and cap() at at − .2, hence phase(tl, i, .3) below and no
   caption before .2 in a segment without a phase. */
// step mode: every segment also rests on its own last frame
const seg = build => { const i = addSeg(0, tl => { build(tl); rest(tl, tl.duration() - .02); }); sizeSpacers(); return i; };
// cameras
const CONS = { x: 1400, y: 404 };                                       // the Conselho room's top-left (bld-conselho is 400×300, 1:1)
const CAM_BAL = { x: 200 + 600 * 1.3, y: -206, s: 1.3 };
const CAM_PR = { x: 200 - 748 * 1.9, y: 410 - 560 * 1.9, s: 1.9 };     // close on the President, his ballot beside him (y 560 at stage 410: the leaders resting at y 684 stay in a phone's frame)
const CAM_BEL = { x: 200 - 712 * 1.55, y: 182 - 425 * 1.55, s: 1.55 };  // Belém: flag under the captions, the queue low in the frame
const CAM_CON = { x: 200 - (CONS.x + 200) * 1.15, y: 185 - CONS.y * 1.15, s: 1.15 }; // the room's plaque under the captions, the tiles low
const ROOM = { x: 0, y: -96, s: 1 };
const GROUND = 648, SPOT = 664, QY = 742, Q = [620, 670, 720, 770, 820]; // the queue: 50 apart (the sprites are 40 wide), so nobody stands behind anybody // feet line on the road; where a leader is heard; the queue
const PMX = 352, PMN = 300, FLOOR = 700;                                          // where the PM stands in the room (front right, on the floor)
gsap.set(cam, CAM_BAL);
$('#docSeal').setAttribute('fill', COL('farol'));

/* ================================================================ SETS: a light pool, the booth, the chamber, Lisbon behind the road.
   Ink and white at low opacity, so each set takes the colour of whatever phase it is in. Ambient loops are SMIL: the engine pauses them
   while the page scrolls. ?classic=1 leaves every set out, to compare. */
const CLASSIC = /[?&]classic=1/.test(location.search);
const SET = { hall: null, far: null, conLight: null };
const PEN = { x: -120, y: 546, r: -92 }; // the booth pencil, by its tip (bal coordinates): lying on the ledge, body to the left
/* the booth close-up is Part 1's, scaled to this ballot (sets.js): the paper 1.576 × the sheet, the booth 1.37 × Part 1's, ledge at y 550 */
SETS.ballotSheet($('#balSheet'), { bottom: 552, h: 268 });
const BOOTH_K = 1.37, BOOTH_LEDGE = 550;
SETS.placeName($('#belName'), 'PALÁCIO DE BELÉM', 710, 650); // the palace's base is y 613.5: the same 38 below it as in Part 3
if (!CLASSIC) {
  // the shared sets (sets.js): the hall, Lisbon, the lamps, the Conselho's room; this part's own seed for what they scatter
  const { loop } = SETS, rnd = SETS.rng(7);
  SETS.defs(); SETS.pool();

  /* the booth (sets.js, Part 1's): the ballot rests on its ledge, the pencil on its cord from the eyelet on the left, so it never
     crosses the caption or the magnifier coming in from the right. Over the ballot: after #balIn. */
  const { eye } = SETS.booth($('#bal'), { before: $('#balIn'), ledge: BOOTH_LEDGE, k: BOOTH_K });
  const penAt = SETS.cordPencil($('#bal'), { len: 50, eye, cord: 213, sw: 1.4, before: $('#lensSh') }); onTick(() => penAt(PEN));

  // the chamber's hall (world, behind the room): the same room in every part (sets.js). No people in it: in this part a dot is a seat.
  const H = SET.hall = SETS.hall($('#world'), $('#chamber'), { id: 'p2hall' });

  /* Lisbon behind the road (in #street): a haze over the horizon, far hills with roofs and the bridge (it stays put: no parallax; it moved at a
     third of the camera), lamp posts on the pavement, birds. Road top y 600; the palace x 560–860, y 412–600; the President at 710. */
  const ST = $('#street'), FC = el('g', { 'clip-path': 'url(#p2farClip)' }), F = SET.far = el('g', { id: 'p2far' }, FC); ST.insertBefore(FC, ST.firstChild);
  // clipped at the road's top edge (the road is only 5% ink: the roofs used to slide down through it as the camera rose)
  $('#defs').insertAdjacentHTML('beforeend', '<clipPath id="p2farClip" clipPathUnits="userSpaceOnUse"><rect x="-3000" y="-3000" width="8000" height="3600"/></clipPath>');
  F.innerHTML = SETS.far({ x0: -600, x1: 2800, ground: 602, bottom: 720, rnd, hills: [[566, 34, 1.3, .035], [588, 20, 4.1, .05]], bridge: { x: 900, deck: 548 },
    birds: [[300, 1500, 400, 34, -3, 1.2], [300, 1500, 414, 34, -3.6, 1], [300, 1500, 392, 34, -4.3, .9], [300, 1500, 440, 47, -20, 1.1]] }); // far: behind the palace
  // pavement: kerb, lamp posts framing the palace door (behind the people, after the road)
  const near = el('g', {}); ST.insertBefore(near, $('#gov')); // after the palace: the two lamps at its door stand in front of it
  // Belém's pair at 590 / 830 (symmetric about the door at 710; 830 clears the President's ballot at 757–819), none under the PC caption
  near.innerHTML = `<rect x="-40" y="600" width="1870" height="5" fill="#1C2621" opacity=".07"/>` +
    [[590, 0], [830, 1.7], [1010, .6], [1290, 2.3], [1150, 1.1]].map(([x, b]) => SETS.lamp(x, 604, b)).join('');
  // the Conselho's building around its room (a cutaway: pediment, roof, wings with windows), first thing in #gov. Room: CONS + 400×300.
  const GV = el('g', {}); $('#gov').insertBefore(GV, $('#gov').firstChild);
  // an opaque façade in the page's own colour (var(--bgc), so it still takes each phase's tint), ink tones over it, bright glass:
  // the far layer (the bridge, the roofs) no longer shows through. It stands on the street: steps under the room, a pavement, two lamps.
  // PC sees x ≈ 1113–2087 here; the phone (1426–1774) sees only the room, the steps and the pavement.
  const CXC = CONS.x + 200, TOP = CONS.y - 74, BASE = CONS.y + 304, W0 = CXC - 520, W1 = CXC + 520;
  let g = `<rect x="${W0}" y="${TOP}" width="${W1 - W0}" height="${BASE - TOP}" style="fill:var(--bgc)"/>` +
    `<rect x="${W0}" y="${TOP}" width="${W1 - W0}" height="${BASE - TOP}" fill="#1C2621" opacity=".07"/>` +
    `<rect x="${W0 - 16}" y="${TOP - 16}" width="${W1 - W0 + 32}" height="20" rx="6" fill="#1C2621" opacity=".14"/>` +
    `<path d="M${CXC - 150} ${TOP - 16}L${CXC} ${TOP - 88}L${CXC + 150} ${TOP - 16}Z" style="fill:var(--bgc)"/><path d="M${CXC - 150} ${TOP - 16}L${CXC} ${TOP - 88}L${CXC + 150} ${TOP - 16}Z" fill="#1C2621" opacity=".1"/>` +
    `<circle cx="${CXC}" cy="${TOP - 42}" r="13" fill="#F4FAFD"/><circle cx="${CXC}" cy="${TOP - 42}" r="13" fill="none" stroke="#1C2621" stroke-opacity=".18" stroke-width="3"/>` +
    `<rect x="${W0}" y="${CONS.y + 166}" width="${W1 - W0}" height="8" fill="#1C2621" opacity=".06"/>`; // the string course between the floors
  [-300, -140, -20, 420, 540, 680].forEach(dx => g += `<rect x="${CONS.x + dx}" y="${TOP}" width="20" height="${BASE - TOP}" fill="#1C2621" opacity=".05"/>`);
  const pane = (x, y0, y1) => `<path d="M${x - 19} ${y1}V${y0 + 19}a19 19 0 0 1 38 0V${y1}z" fill="#FFFFFF"/><path d="M${x - 15} ${y1 - 3}V${y0 + 19}a15 15 0 0 1 30 0V${y1 - 3}z" fill="#DCEBF3"/>` +
    `<path d="M${x - 9} ${y1 - 10}L${x + 9} ${y0 + 28}" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M${x} ${y0 + 6}V${y1 - 3}M${x - 15} ${(y0 + y1) / 2 + 6}H${x + 15}" stroke="#1C2621" stroke-opacity=".16" stroke-width="2.2"/>` +
    `<rect x="${x - 23}" y="${y1}" width="46" height="5" rx="2" fill="#1C2621" opacity=".12"/>`;
  [-200, -80, 480, 600].forEach(dx => { const x = CONS.x + dx; g += pane(x, CONS.y + 26, CONS.y + 146) + pane(x, CONS.y + 196, CONS.y + 286); });
  // steps under the room's floor, a pavement and its kerb, two lamps (Part 2's lamp, with its breathing glow)
  g += [0, 1, 2].map(k => `<rect x="${CXC - 226 - k * 18}" y="${BASE + k * 8}" width="${452 + k * 36}" height="9" rx="3" style="fill:var(--bgc)"/><rect x="${CXC - 226 - k * 18}" y="${BASE + k * 8}" width="${452 + k * 36}" height="9" rx="3" fill="#1C2621" opacity="${(.08 + k * .03).toFixed(2)}"/>`).join('') +
    `<rect x="${W0 - 200}" y="${BASE + 24}" width="${W1 - W0 + 400}" height="16" fill="#1C2621" opacity=".06"/><rect x="${W0 - 200}" y="${BASE + 38}" width="${W1 - W0 + 400}" height="4" fill="#1C2621" opacity=".1"/>`;
  [[CXC - 300, .4], [CXC + 300, 2.1]].forEach(([x, bg]) => g += SETS.lamp(x, BASE + 30, bg));
  // no façade: between Belém and the Conselho it was a third place (the user). The whole Conselho fades in over the street instead (below)
  // inside: the room's wall (#F3ECDF), its rail and dado (#E7DCC8) and floor (#E6D6BC) run on across a desktop's view, two more of its
  // windows either side. Over the façade, under the room; it fades in as the camera arrives, so the walk up the street sees the façade
  const GI = el('g', {}); $('#gov').insertBefore(GI, GV.nextSibling);
  GI.innerHTML = SETS.conselhoInside({ cx: CONS.x, cy: CONS.y, x0: W0 - 240, x1: W1 + 240, top: CONS.y - 420, cornice: true, windows: [-250, -110, 510, 650] });
  // Belém's street, then the Conselho room: the whole #gov (walls, room, people) cross-fades in as the camera arrives, never a box in the street
  onTick(() => { const cx = (200 - cam.x) / cam.s; $('#gov').setAttribute('opacity', Math.min(1, Math.max(0, (cx - 880) / 320)).toFixed(3)); }); // 0 at Belém (cx 712), whole well before the room (1600)

  // the Conselho room's light: none (a sun patch on the wall and a glow pool read as a reflection and a stain). The empty group keeps
  // its place after the room's back wall (placed below, at GOV), should the room ever get a light again.
  SET.conLight = el('g', {});
  // the hall shows only with the room, never over the road. No parallax: the far layer stays put (its life is the birds and clouds)
  onTick(() => { const st = +gsap.getProperty('#street', 'opacity') || 0, ch = +gsap.getProperty('#chamber', 'opacity') || 0;
    H.setAttribute('opacity', (ch * (1 - st)).toFixed(3)); });
}

/* 1 · ballot rows; the dots fly into the room at the end of the scene */
const BD = ORDER.map((id, k) => { const y = 366 + k * 36, g = $('#balRows');
  const d = el('circle', { cx: -80, cy: y, r: 9, fill: COL(id) }, g); txt(PARTIES[id].name, { x: -62, y: y + 5, fill: INK }, g);
  el('rect', { x: 66, y: y - 11, width: 22, height: 22, rx: 3, fill: 'none', stroke: INK, 'stroke-width': 1.5 }, g); return d; });
const LZ = { x: 250, y: 700, r: 18 }; // the magnifier, in ballot coordinates (starts fully off the right edge)
onTick(() => { $('#lens').setAttribute('transform', `translate(${LZ.x} ${LZ.y}) rotate(${LZ.r})`);
  $('#lensMag').setAttribute('transform', `rotate(${-LZ.r}) scale(1.7) translate(${-LZ.x} ${-LZ.y})`);
  $('#lensSh').setAttribute('transform', `translate(${LZ.x + 7} ${LZ.y + 34})`);
  const away = LZ.y > 690 ? 'none' : ''; $('#lens').style.display = away; $('#lensSh').style.display = away; }); // parked off the ballot: on a tall view it still showed at the bottom

/* 2 · the 116 bar becomes a race track (finish tape, runner tag, party marks), drawn inside the engine's #govBar */
const GBg = $('#govBar'), gbR = $('#govBar rect'), gbX = +gbR.getAttribute('x'), gbW = +gbR.getAttribute('width'), gbY = +gbR.getAttribute('y'), gbH = +gbR.getAttribute('height');
const gx = n => gbX + gbW * n / 230, MX = gx(116), gcy = gbY + gbH / 2;
const marker116 = $$('#govBar rect').find(r => r.id !== 'govFill' && +r.getAttribute('width') > 0 && +r.getAttribute('width') <= 4);
// the bar's own "116" pill under the line: hidden while the runner (which shows its own count) stands on 116, or two 116s stack
const tag116 = [$$('#govBar rect').find(r => +r.getAttribute('width') === 36), $$('#govBar text').find(t => t.id !== 'govTxt' && t.textContent === '116')];
const ghost = el('rect', { x: gx(78), y: gbY, width: gx(116) - gx(78), height: gbH, rx: gbH / 2, fill: COL('farol'), opacity: 0 }, GBg);
el('animate', { attributeName: 'fill-opacity', values: '.3;.75;.3', dur: '1.4s', repeatCount: 'indefinite' }, ghost);
const marks = el('g', {}, GBg);
const MARKS = ['ponte', 'oliveira', 'moinho', 'sobreiro'].map(id => { const g = el('g', { transform: `translate(${gx(PARTIES[id].seats)} ${gcy})` }, marks), i = el('g', {}, g);
  el('circle', { r: 5.6, fill: '#fff' }, i); el('circle', { r: 4, fill: COL(id) }, i); gsap.set(i, { scale: 0, transformOrigin: '50% 50%' }); return i; });
const tape = el('g', { opacity: 0 }, GBg), tapeHalf = up => { const g = el('g', {}, tape), y0 = up ? gbY - 9 : gcy, h = gbH / 2 + 9;
  el('rect', { x: MX - 2.6, y: y0, width: 5.2, height: h, fill: INK }, g);
  for (let y = y0 + 3; y < y0 + h - 2; y += 6) el('rect', { x: MX - 2.6, y, width: 5.2, height: 3, fill: '#fff' }, g);
  gsap.set(g, { transformOrigin: up ? '50% 0%' : '50% 100%' }); return g; };
const tapeT = tapeHalf(true), tapeB = tapeHalf(false);
el('circle', { cx: MX, cy: gbY - 10, r: 3.4, fill: INK }, tape); el('circle', { cx: MX, cy: gbY + gbH + 10, r: 3.4, fill: INK }, tape);
const spark = el('g', { stroke: '#FFD500', 'stroke-width': 2.4, 'stroke-linecap': 'round', opacity: 0 }, tape);
[[-14, -12, -7, -6], [14, -12, 7, -6], [-16, 4, -8, 2], [16, 4, 8, 2], [0, -20, 0, -12]].forEach(([x1, y1, x2, y2]) => el('path', { d: `M${MX + x1} ${gcy + y1}L${MX + x2} ${gcy + y2}` }, spark));
const runner = el('g', { opacity: 0 }, GBg), runTxt = txt('0', { y: gbY - 11, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#fff' }, (() => {
  el('path', { d: `M-15 ${gbY - 23}h30a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-11l-4 4.5l-4 -4.5h-11a4 4 0 0 1 -4 -4v-8a4 4 0 0 1 4 -4z`, fill: INK }, runner); return runner; })());
onTick(() => { runner.setAttribute('transform', `translate(${gx(GB.w).toFixed(1)} 0)`); runTxt.textContent = Math.round(GB.w); });
gsap.set('#qmarkIn', { scale: 0, transformOrigin: '50% 50%' }); $('#qmark').setAttribute('transform', `translate(${MX} ${630 + gbY - 40})`);

/* the street: calçada wave, trees, drifting clouds, round hedges (art.js prop-hedge) */
const wave = (x0, n, y, a = 4) => `M${x0} ${y}` + [...Array(n)].map((_, i) => `L${x0 + i * 8} ${(y + a * Math.sin(i * 8 / 32 * Math.PI * 2)).toFixed(1)}`).join('');
$('#calc').setAttribute('d', wave(420, 180, GROUND) + wave(536, 46, 680, 3.4));
[['prop-tree-pine', 456, 72, 72], ['prop-tree', 892, 52, 69], ['prop-tree-pine', 958, 64, 64], ['prop-tree', 1120, 52, 69], ['prop-tree-pine', 1226, 72, 72], ['prop-tree', 1330, 46, 61]]
  .forEach(([id, cx, w, h]) => use(id, cx - w / 2, 604 - h, w, h, {}, $('#trees')));
[[430, 424, 70, 6, 19], [598, 446, 52, -5, 23], [812, 418, 74, 7, 17], [1000, 436, 60, -6, 21], [1180, 448, 56, 5, 25], [1440, 360, 64, 6, 22], [1720, 372, 58, -5, 20], [520, 384, 44, 6, 26], [1310, 420, 50, -5, 21], [1580, 410, 42, 5, 24]].forEach(([x, y, w, dx, d], k) => {
  const c = use(['prop-cloud', 'prop-cloud-b', 'prop-cloud-c'][k % 3], x - w / 2, y - w * .225, w, w * .45, {}, $('#clouds'));
  el('animateTransform', { attributeName: 'transform', type: 'translate', values: `0 0;${dx} 0;0 0`, dur: d + 's', calcMode: 'spline', keySplines: '.45 0 .55 1;.45 0 .55 1', repeatCount: 'indefinite' }, c); });
[[560, 774], [680, 774], [800, 774], [920, 774]].forEach(([cx, b], k) => k % 3 ? el('use', ART.attrs('prop-shrub', cx, b, 30), $('#hedges')) : el('use', ART.attrs('prop-hedge', cx, b, 36), $('#hedges')));

/* people: an outer <g> owns the position (GSAP x/y, feet at 0,0), an inner <g> owns bob/lean/squash.
   Both color and --dot are set, so party symbols (currentColor) and citizen-based ones (var(--dot)) take the colour. */
function person(sym, color, parent, x, y) { const g = el('g', {}, parent), inner = el('g', {}, g), u = use(sym, -20, -70, 40, 70, { style: `color:${color};--dot:${color}` }, inner);
  gsap.set(g, { x, y }); gsap.set(inner, { transformOrigin: '50% 100%' }); gsap.set(u, { transformOrigin: '50% 50%' }); return { g, inner, u, x, y }; }
const PR = { g: $('#pr'), inner: $('#prIn'), u: $('#prU'), x: 710, y: 624 }; gsap.set(PR.g, { x: 710, y: 624 }); gsap.set(PR.inner, { transformOrigin: '50% 100%' });
// party leaders, hemicycle order. Different symbols so no two blink together; Farol's leader is the future PM (char-pm)
const LSYM = { oliveira: 'char-leader', ponte: 'char-leader-b', moinho: 'char-min-b', farol: 'char-pm', sobreiro: 'char-p' };
const L = Object.fromEntries(ORDER.map((id, k) => { const p = person(LSYM[id], COL(id), $('#leaders'), 140 + 30 * k, GROUND); gsap.set(p.g, { opacity: 0 }); return [id, { id, ...p }]; }));
// the PM pill sits with its tip on the dot (head top 35.6 above the box bottom at 70 tall; the tip is 11.5 below the pill's centre)
const BADGE_Y = -44.5;
const badge = (inner, y, sym = 'p2-badge') => { const b = use(sym, -16, y - 12, 32, 24, { opacity: 0 }, inner); gsap.set(b, { transformOrigin: '50% 50%' }); return b; };
const pmBadgeW = badge(L.farol.inner, BADGE_Y);

/* the Conselho: art.js back wall → the seated Government → the table; four ministers with blink timings of their own */
function cloneTiming(src, id, k, shift) { const s = document.getElementById(src).cloneNode(true); s.id = id;
  s.querySelectorAll('animate, animateTransform').forEach(a => { a.setAttribute('dur', (parseFloat(a.getAttribute('dur')) * k).toFixed(2) + 's');
    a.setAttribute('begin', (parseFloat(a.getAttribute('begin') || 0) + shift).toFixed(2) + 's'); });
  $('#defs').appendChild(s); }
cloneTiming('char-min-b-sit', 'p2-min-1', 1, 0); cloneTiming('char-min-sit', 'p2-min-2', 1.12, 1.9); cloneTiming('char-min-sit', 'p2-min-3', .86, 3.1); cloneTiming('char-min-b-sit', 'p2-min-4', 1.21, .5);
const GOV = $('#gov'), CX0 = CONS.x, SEATB = CONS.y + 209.4;
el('use', { href: '#bld-conselho-back', x: CX0, y: CONS.y, width: 400, height: 300 }, GOV);
if (SET.conLight) GOV.appendChild(SET.conLight); // the window's light: over the back wall, under the people and the table
txt('CONSELHO DE MINISTROS', { x: CX0 + 200, y: CONS.y + 34.6, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: '#56625B', 'letter-spacing': 1 }, GOV);
const seated = el('g', {}, GOV);
el('use', { href: '#bld-conselho-front', x: CX0, y: CONS.y, width: 400, height: 300 }, GOV);
const tiles = el('g', {}, GOV);
const PMT = person('char-pm-sit', COL('farol'), seated, CX0 + 200, SEATB); gsap.set(PMT.g, { opacity: 0 }); const pmBadgeT = badge(PMT.inner, BADGE_Y - 4);
const MIN = [['p2-min-1', 96], ['p2-min-2', 148], ['p2-min-3', 252], ['p2-min-4', 304]].map(([s, x]) => { const m = person(s, COL('farol'), seated, CX0 + x, SEATB); gsap.set(m.g, { opacity: 0 }); return m; });
// what they look after: white tiles with ink glyphs under the table, one under each minister, words from the caption
const GLYPH = {
  book: '<path d="M-9 -6Q-4.5 -8.4 0 -5Q4.5 -8.4 9 -6V7Q4.5 5 0 7.6Q-4.5 5 -9 7Z" fill="#1C2621"/><path d="M0 -4.6V7" stroke="#fff" stroke-width="1.4"/>',
  cross: '<path d="M-3.2 -9H3.2V-3.2H9V3.2H3.2V9H-3.2V3.2H-9V-3.2H-3.2Z" fill="#1C2621"/>',
  shield: '<path d="M0 -10L8.4 -6.6V0Q8.4 7 0 10.4Q-8.4 7 -8.4 0V-6.6Z" fill="#1C2621"/><path d="M0 -4.4l1.5 3h3.2l-2.6 2l1 3.2l-3.1 -2l-3.1 2l1 -3.2l-2.6 -2h3.2Z" fill="#FFD500"/>',
  more: '<circle cx="-7" r="2.6" fill="#1C2621"/><circle r="2.6" fill="#1C2621"/><circle cx="7" r="2.6" fill="#1C2621"/>' };
const TILES = [['book', 'Escolas', 82], ['cross', 'Hospitais', 158], ['shield', 'Polícia', 242], ['more', '', 318]].map(([g, name, x]) => {
  const o = el('g', { transform: `translate(${CX0 + x} ${CONS.y + 334})` }, tiles), t = el('g', {}, o);
  el('circle', { cy: 2.4, r: 21, fill: INK, opacity: .1 }, t); el('circle', { r: 21, fill: '#FFFDF8' }, t); t.insertAdjacentHTML('beforeend', GLYPH[g]);
  if (name) txt(name, { y: 38, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: INK }, t);
  gsap.set(t, { scale: 0, transformOrigin: '50% 30%' }); return t; });

// the President's ballot: three candidates as faces (him first), a box each
const PRROWS = [['pr', ''], ['cit', '#CDBBA3'], ['cit', '#B5ADA5']].map(([h, dot], k) => { const y = -10 + k * 20, g = el('g', {}, $('#prRows'));
  el('circle', { cx: -14, cy: y, r: 8.4, fill: '#ECE8E2' }, g); use('head-' + h, -23, y - 9, 18, 18, dot ? { style: `--dot:${dot}` } : {}, g);
  el('rect', { x: -2, y: y - 1.6, width: 12, height: 3.2, rx: 1.6, fill: '#C9D1CC' }, g);
  el('rect', { x: 14, y: y - 6, width: 12, height: 12, rx: 2.4, fill: 'none', stroke: INK, 'stroke-width': 1.1 }, g);
  gsap.set(g, { transformOrigin: '50% 50%' }); return g; });
gsap.set(['#prBal', '#prYrs'], { transformOrigin: '50% 50%' }); gsap.set(PRROWS, { opacity: 0 }); // the rows rise in after the ballot lands: shown at build, the ballot popped in full and its faces blinked out and back

/* the room's own people (#people, over the dots): the PM on the floor, front right; later the citizen and the urn */
const PMR = person('char-pm', COL('farol'), $('#people'), 440, FLOOR); gsap.set(PMR.g, { opacity: 0 });
const pmR = badge(PMR.inner, BADGE_Y), gestR = badge(PMR.inner, BADGE_Y, 'p2-badge-ghost');
const URN = el('use', ART.attrs('prop-urn', 228, 560, 44), $('#people')); gsap.set(URN, { opacity: 0, transformOrigin: '50% 100%' });
const CIT = person('char-cit-fold', '#C3BAA8', $('#people'), -40, FLOOR); CIT.u.setAttribute('style', ''); gsap.set(CIT.g, { opacity: 0 });
const FOLD = el('use', { href: '#prop-ballot-fold', x: -8, y: -5.4, width: 16, height: 10.7, opacity: 0 }, $('#people'));

/* speech bubbles: tail tip at (x,y); GSAP animates the inner group (origin = the tail) */
function bubble(id, x, y, w, h, body, thought = false, parent = $('#bubbles')) { const o = el('g', { transform: `translate(${x} ${y})` }, parent), g = el('g', { id, opacity: 0 }, o), b = thought ? 14 : 8;
  const tail = thought ? '<circle cy="-2.6" r="2.4"/><circle cx="3" cy="-8.6" r="3.4"/>' : '<path d="M-6.5 -9.5L0 0L6.5 -9.5Z"/>';
  g.innerHTML = `<g fill="#1C2621" opacity=".1" transform="translate(0 2.6)"><rect x="${-w / 2}" y="${-h - b}" width="${w}" height="${h}" rx="${Math.min(13, h / 2)}"/>${tail}</g>` +
    `<g fill="#fff"><rect x="${-w / 2}" y="${-h - b}" width="${w}" height="${h}" rx="${Math.min(13, h / 2)}"/>${tail}</g>` + body;
  gsap.set(g, { transformOrigin: '50% 100%' }); return g; }
bubble('lb', SPOT - 6, 607, 64, 26, '<circle id="lbDot" cx="-19" cy="-21" r="6.5"/><g fill="#C9D1CC"><rect class="lbl" x="-8" y="-28.5" width="27" height="3.4" rx="1.7"/><rect class="lbl" x="-8" y="-22.8" width="21" height="3.4" rx="1.7"/><rect class="lbl" x="-8" y="-17.1" width="25" height="3.4" rx="1.7"/></g>');
bubble('prb', 712, 581, 164, 28, `<circle cx="-66" cy="-22" r="5" fill="${COL('farol')}"/><text x="5" y="-17.6" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1C2621">Farol, forma Governo!</text>`);
// the President weighs who would topple a Farol Government: the "contra" bar (Oliveira + Moinho + Sobreiro = 88) stays short of 116
const QB = { x0: -54, w: 108 }, qx = n => QB.x0 + QB.w * n / 230;
bubble('prq', 712, 588, 140, 54,
  `<rect x="${QB.x0}" y="-50" width="${QB.w}" height="11" rx="5.5" fill="#1C2621" opacity=".09"/>` +
  `<rect id="qC" x="${qx(0)}" y="-50" width="${qx(88) - qx(0)}" height="11" rx="5.5" fill="${RED}"/>` +
  `<rect x="${qx(116) - 1.2}" y="-55" width="2.4" height="21" rx="1.2" fill="#1C2621"/>` +
  `<text x="${qx(116) + 4}" y="-25" font-size="9" font-weight="800" fill="#1C2621">116</text>` +
  `<text id="qCt" x="${QB.x0}" y="-25" font-size="9" font-weight="800" fill="${RED}">contra: 88</text>`, true);
gsap.set('#qC', { scaleX: 0, transformOrigin: '0% 50%' }); gsap.set('#qCt', { opacity: 0 }); // it fades in after the bar: shown at build, it blinked out and back
$$('.lbl').forEach(r => gsap.set(r, { scaleX: 0, transformOrigin: '0% 50%' }));
// "responde à Assembleia": three questions from the benches, one answer from the PM
const ASK = [['oliveira', 146, 532], ['moinho', 200, 508], ['sobreiro', 254, 532]].map(([id, x, y], k) =>
  bubble('ask' + k, x, y, 40, 26, `<circle cx="-9" cy="-21" r="5.4" fill="${COL(id)}"/><text x="6" y="-15.4" text-anchor="middle" font-size="16" font-weight="800" fill="#1C2621">?</text>`, false, $('#asks')));
const ANS = bubble('ans', PMN - 6, 640, 54, 26, '<g fill="#C9D1CC"><rect x="-17" y="-29" width="34" height="3.6" rx="1.8"/><rect x="-17" y="-23" width="26" height="3.6" rx="1.8"/><rect x="-17" y="-17" width="30" height="3.6" rx="1.8"/></g>', false, $('#asks'));

/* 5 · the four ways a Government falls: four matching cards over the dimmed room, lit one at a time */
const CARDS4 = [['CENSURA', 'dots', 'Já não vos apoiamos!', 'Cai se 116 aprovarem', 16, 292], ['CONFIANÇA', 'pm', 'Ainda me apoiam?', 'Cai se não passar', 206, 292],
  ['PROGRAMA', 'doc', null, 'Cai com 116 contra', 16, 420], ['DEMISSÃO', 'pm', 'Demito-me.', 'O Governo cai', 206, 420]].map(([title, who, says, rule, x, y]) => {
  const o = el('g', { transform: `translate(${x} ${y})` }, $('#cards')), g = el('g', { opacity: 0, 'font-weight': 800 }, o);
  el('rect', { y: 4, width: 178, height: 112, rx: 14, fill: INK, opacity: .08 }, g); el('rect', { width: 178, height: 112, rx: 14, fill: '#FFFDF8' }, g);
  txt(title, { x: 14, y: 23, 'font-size': 11.5, 'letter-spacing': 1.2, fill: INK }, g);
  // three parts that act on their own when the card lights (lit): the icon bounces in, the bubble grows from its tail, the rule wipes in
  const ic = g.ic = el('g', {}, g), bub = g.bub = el('g', {}, g), rl = g.rule = el('g', {}, g);
  el('circle', { cx: 30, cy: 54, r: 16, fill: '#F1ECE2' }, ic);
  if (who === 'dots') g.dots = [[23, 48], [37, 48], [30, 55.5], [20, 60], [40, 60]].map(([cx, cy], k) => el('circle', { cx, cy, r: 5.4, fill: COL(ORDER[k]) }, ic));
  if (who === 'pm') use('head-pm', 14, 38, 32, 32, { style: `color:${COL('farol')}` }, ic);
  if (who === 'doc') ic.insertAdjacentHTML('beforeend', '<path d="M21 41h13l5 5v19h-18z" fill="#fff"/><path d="M34 41v5h5z" fill="#E3E6E2"/><path d="M24 51h11M24 55h9M24 59h10" stroke="#C9D1CC" stroke-width="1.6" stroke-linecap="round"/>');
  if (says) { const w = says.length * 5.1 + 14; bub.insertAdjacentHTML('beforeend', `<path d="M53 49L46 54.5L53 59Z" fill="#EEF2EF"/><rect x="52" y="41" width="${w}" height="27" rx="13.5" fill="#EEF2EF"/><text x="${52 + w / 2}" y="58.6" text-anchor="middle" font-size="9.6" fill="${INK}">${says}</text>`); }
  else bub.insertAdjacentHTML('beforeend', `<rect x="52" y="42" width="108" height="25" rx="12.5" fill="${RED}"/><text x="106" y="58.6" text-anchor="middle" font-size="11" fill="#fff">116 contra</text>`);
  el('rect', { x: 14, y: 80, width: 150, height: 22, rx: 11, fill: INK }, rl); txt(rule, { x: 89, y: 95, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#fff' }, rl);
  gsap.set(ic, { svgOrigin: '30 54', scale: .3, rotation: -14 }); gsap.set(bub, { svgOrigin: '47 54', scale: 0 }); gsap.set(rl, { svgOrigin: '14 91', scaleX: 0 }); // lit() brings them in
  if (g.dots) gsap.set(g.dots, { transformOrigin: '50% 100%' });
  // a card that is 'done' fades to a pale wash on top of itself and stays opaque: group opacity let the seats and their row lines show through it
  g.dim = el('rect', { width: 178, height: 112, rx: 14, fill: '#FFFDF8', opacity: 0 }, g);
  gsap.set(g, { transformOrigin: '50% 100%' }); return g; });

/* 8 · every dissolution since 2021: three dated rows on one timeline (a spine on the left, a dot per row) */
const CASES = [['2021', 'oe', 'O Orçamento chumbou', 'Chumbo: 27-10-2021', 'Dissolução: 05-12-2021', 'Eleições: 30-01-2022'],
  ['2023', 'quit', 'O PM demitiu-se', 'Demissão: 07-11-2023', 'Dissolução: 15-01-2024', 'Eleições: 10-03-2024'],
  ['2025', 'conf', 'Perdeu a confiança', 'Moção rejeitada: 11-03-2025', 'Dissolução: 19-03-2025', 'Eleições: 18-05-2025']];
const CY0 = 326, CH = 100, CG = 10;
const spine = el('path', { d: `M24 ${CY0 + 20}V${CY0 + 2 * (CH + CG) + CH - 20}`, stroke: INK, 'stroke-opacity': .25, 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, $('#cases'));
const ICON = {
  oe: `<rect x="-11" y="-13" width="22" height="26" rx="3" fill="#fff"/><path d="M-11 -10a3 3 0 0 1 3 -3h16a3 3 0 0 1 3 3v4h-22z" fill="#046A38"/><text y="9" text-anchor="middle" font-size="12" font-weight="800" fill="#046A38">€</text><path d="M-9 -9l18 20M9 -9l-18 20" stroke="${RED}" stroke-width="2.6" stroke-linecap="round"/>`,
  quit: `<g transform="rotate(-18)"><rect x="-12" y="-7" width="24" height="13" rx="6.5" fill="${INK}"/><text y="3.2" text-anchor="middle" font-size="9" font-weight="800" fill="#FFD500">PM</text></g><path d="M4 9h9M10 6l3 3l-3 3" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  conf: `<rect x="-12" y="-11" width="24" height="18" rx="9" fill="#fff"/><path d="M-3 7l-2 6l7 -6z" fill="#fff"/><text y="3" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">?</text><path d="M-12 -12l24 24M12 -12l-24 24" stroke="${RED}" stroke-width="2.6" stroke-linecap="round"/>` };
const CASEG = CASES.map(([yr, ic, t, d0, d1, d2], k) => { const y = CY0 + k * (CH + CG), o = el('g', { transform: `translate(0 ${y})` }, $('#cases')), g = el('g', { opacity: 0, 'font-weight': 800 }, o);
  el('circle', { cx: 24, cy: CH / 2, r: 6.5, fill: INK }, g);
  o.ring = el('circle', { cx: 24, cy: CH / 2, r: 6.5, fill: 'none', stroke: INK, 'stroke-width': 2, opacity: 0 }, o); // the row lands: a ripple on the spine
  el('rect', { x: 40, y: 3, width: 346, height: CH, rx: 14, fill: INK, opacity: .08 }, g); el('rect', { x: 40, width: 346, height: CH, rx: 14, fill: '#FFFDF8' }, g);
  txt(yr, { x: 78, y: 32, 'text-anchor': 'middle', 'font-size': 20, fill: INK }, g);
  const io = el('g', { transform: `translate(78 66)` }, g), i = g.icon = el('g', {}, io); el('circle', { r: 19, fill: '#F1ECE2' }, i); i.insertAdjacentHTML('beforeend', ICON[ic]);
  g.ring = o.ring; gsap.set(i, { svgOrigin: '0 0', scale: .4, rotation: -24 }); // row() spins it in
  txt(t, { x: 122, y: 27, 'font-size': 15, fill: INK }, g);
  [d0, d1, d2].forEach((d, j) => txt(d, { x: 122, y: 49 + j * 17, 'font-size': 12, 'font-weight': 600, fill: '#56625B' }, g));
  g.urn = use('prop-urn', 336, 52, 36, 34.5, {}, g); gsap.set(g.urn, { svgOrigin: '354 86.5' }); // pivots on its base
  g.dim = el('rect', { x: 40, width: 346, height: CH, rx: 14, fill: '#FFFDF8', opacity: 0 }, g);
  gsap.set(g, { transformOrigin: '30% 50%' }); return g; });

/* 9 · when the President may not dissolve: the Assembleia's first 6 months, his own last 6, a state of emergency */
const LIM = (() => { const o = el('g', { transform: 'translate(200 452)' }, $('#lim')), g = el('g', { opacity: 0, 'font-weight': 800 }, o);
  el('rect', { x: -172, y: -92, width: 344, height: 196, rx: 16, fill: INK, opacity: .08 }, g); el('rect', { x: -172, y: -96, width: 344, height: 196, rx: 16, fill: '#FFFDF8' }, g);
  const row = (y, label, x0, w, side) => { txt(label, { x: -150, y, 'font-size': 11.5, fill: INK }, g);
    const bar = el('rect', { x: -150, y: y + 9, width: 300, height: 16, rx: 8, fill: '#CFE5D5' }, g), red = el('rect', { x: x0, y: y + 9, width: w, height: 16, rx: 8, fill: RED }, g);
    const t = txt('6 meses', { x: side < 0 ? x0 + w + 6 : x0 - 6, y: y + 21, 'text-anchor': side < 0 ? 'start' : 'end', 'font-size': 10.5, fill: INK }, g);
    gsap.set(bar, { scaleX: 0, transformOrigin: '0% 50%' }); gsap.set([red, t], { opacity: 0 }); return { bar, red, t }; };
  const r1 = row(-66, 'Depois de a Assembleia ser eleita', -150, 38, -1), r2 = row(-14, 'No fim do mandato do Presidente', 120, 30, 1);
  const em = el('g', {}, g); el('rect', { x: -150, y: 46, width: 300, height: 30, rx: 15, fill: RED }, em);
  txt('Em estado de emergência', { y: 66, 'text-anchor': 'middle', 'font-size': 12, fill: '#fff' }, em); gsap.set(em, { opacity: 0, scale: .6, transformOrigin: '50% 50%' });
  gsap.set(g, { transformOrigin: '50% 50%' }); return { g, r1, r2, em }; })();

/* motion helpers (all scrub-safe: every move is a fromTo from the position tracked here at build time) */
function walk(tl, P, x, at, d, { y = P.y, dip = 0 } = {}) {
  const dir = Math.sign(x - P.x) || 1, n = Math.max(1, Math.round(d / .3));
  fr(tl, P.g, { x: P.x }, { x, duration: d, ease: 'power2.inOut' }, at);
  if (dip) fr(tl, P.g, { y: P.y }, { y: P.y + dip, duration: d / 2, ease: 'power1.out' }, at).to(P.g, { y, duration: d / 2, ease: 'power2.in' }, at + d / 2);
  else if (y !== P.y) fr(tl, P.g, { y: P.y }, { y, duration: d, ease: 'power2.inOut' }, at);
  fr(tl, P.inner, { y: 0 }, { y: -2.6, duration: d / (2 * n), ease: 'sine.inOut', yoyo: true, repeat: 2 * n - 1 }, at);       // steps (odd repeats end at rest)
  fr(tl, P.inner, { rotation: 0 }, { rotation: 5 * dir, duration: .18, ease: 'power2.out' }, at).to(P.inner, { rotation: 0, duration: .3, ease: 'back.out(2)' }, at + d - .14);
  P.x = x; P.y = y; }
// land: a small squash about the feet. hop: anticipation, up, down, land. cheer: a hop that lands on an elastic squash (celebration only)
const land = (tl, P, at, k = .9) => fr(tl, P.inner, { scaleY: 1 }, { scaleY: k, duration: .15, ease: 'power2.in' }, at).to(P.inner, { scaleY: 1, duration: .3, ease: 'back.out(2)' }, at + .15);
function hop(tl, P, at, h = 10) {
  fr(tl, P.inner, { scaleY: 1 }, { scaleY: .9, duration: .15, ease: 'power2.in' }, at).to(P.inner, { scaleY: 1, duration: .1, ease: 'power2.out' }, at + .15);
  fr(tl, P.inner, { y: 0 }, { y: -h, duration: .22, ease: 'power1.out' }, at + .15).to(P.inner, { y: 0, duration: .2, ease: 'power2.in' }, at + .37);
  land(tl, P, at + .57); }
function cheer(tl, P, at, h = 12) {
  fr(tl, P.inner, { y: 0 }, { y: -h, duration: .2, ease: 'power1.out' }, at).to(P.inner, { y: 0, duration: .18, ease: 'power2.in' }, at + .2);
  fr(tl, P.inner, { scaleY: 1 }, { scaleY: .8, duration: .08, ease: 'power2.in' }, at + .38).to(P.inner, { scaleY: 1, duration: .7, ease: 'elastic.out(1,.4)' }, at + .46); }
const popIn = (tl, t, at, ease = 'back.out(2.4)', d = .45) => fr(tl, t, { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: d, ease }, at);
const popOut = (tl, t, at) => tl.to(t, { opacity: 0, scale: .6, duration: .3, ease: 'power2.in' }, at);
const draw = (tl, t, at, d = .18) => fr(tl, t, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: d, ease: 'none' }, at);
const href = (tl, P, id, at) => tl.set(P.u, { attr: { href: '#' + id } }, at);
const nod = (tl, at, n = 3) => fr(tl, PR.inner, { y: 0 }, { y: 1.8, duration: .11, ease: 'sine.inOut', yoyo: true, repeat: n }, at);
const mirror = (tl, P, on, at) => fr(tl, P.u, { scaleX: on ? 1 : -1 }, { scaleX: on ? -1 : 1, duration: .01 }, at);
// a picked seat grows ×1.7 with a white edge; unpick puts it back (both scrub-safe)
const pick = (tl, s, at) => fr(tl, s.f, { attr: { stroke: 'none', 'stroke-width': 0 } }, { attr: { stroke: '#fff', 'stroke-width': .9 }, duration: .01 }, at)
  .fromTo(s.f, { scale: 1 }, { scale: 1.7, duration: .3, ease: 'back.out(2.4)', immediateRender: false }, at);
const unpick = (tl, s, at) => fr(tl, s.f, { scale: 1.7 }, { scale: 1, duration: .25, ease: 'power2.inOut' }, at)
  .fromTo(s.f, { attr: { stroke: '#fff', 'stroke-width': .9 } }, { attr: { stroke: 'none', 'stroke-width': 0 }, duration: .01, immediateRender: false }, at + .25);
const mesaAt = () => { const m = $('#mesa').transform.baseVal.consolidate()?.matrix; return m ? { x: m.e, y: m.f } : { x: 200, y: 660 }; };
const centroid = ss => ({ x: ss.reduce((a, s) => a + s.x, 0) / ss.length, y: ss.reduce((a, s) => a + s.y, 0) / ss.length });
// a stamp that stays up (the engine's bigStamp always fades; the question must keep its CHUMBA under the tap panel)
const stampOn = (tl, word, color, at) => { const w = Math.max(124, word.length * 21 + 26);
  tl.set('#bigStampT', { textContent: word, attr: { fill: color } }, at).set('#bigStampIn rect', { attr: { stroke: color, x: -w / 2, width: w } }, at)
    .fromTo('#bigStamp', { opacity: 0 }, { opacity: 1, duration: .2, immediateRender: false }, at)
    .fromTo('#bigStampIn', { scale: 3, rotation: -20, svgOrigin: '0 0' }, { scale: 1, rotation: -8, duration: .5, ease: 'back.out(2)', immediateRender: false }, at); };
// a .15 lift before every stamp lands (anticipation): the stamp's holder rises a touch, then slams
const SB = 495; // #bigStamp's own translate(200 495): GSAP reads it as x/y, so the lift is absolute
const stamp = (tl, word, color, at, hold) => { fr(tl, '#bigStamp', { x: 200, y: SB }, { y: SB - 8, duration: .15, ease: 'power2.out' }, at - .15).to('#bigStamp', { y: SB, duration: .12, ease: 'power2.in' }, at);
  hold == null ? stampOn(tl, word, color, at) : bigStamp(tl, word, color, at, hold); jolt(tl, at + .16); };
// the stamp has weight: the room (seats and walls) dips 4 on impact and springs back
const jolt = (tl, at) => { const t = ['#chamber', SET.hall].filter(Boolean);
  fr(tl, t, { y: 0 }, { y: 4, duration: .05, ease: 'power2.out' }, at).to(t, { y: 0, duration: .45, ease: 'elastic.out(1,.35)' }, at + .05); };
// green, party by party, for the censura (the people voting are FOR the motion): mirrors the engine's against()
function favor(tl, ids, at, gap = .5) { let n = 0;
  ids.forEach((id, k) => { const t = at + k * gap, ss = seatsBy(id), fs = ss.map(s => s.f), from = n; n += ss.length;
    tl.set(ss.map(s => s.cr), { attr: { fill: GREEN } }, t).set(fs, { attr: { href: sym('f') } }, t)
      .fromTo(fs, { attr: { 'fill-opacity': 0 } }, { attr: { 'fill-opacity': 1 }, duration: .2, stagger: { amount: .35 }, immediateRender: false }, t)
      .fromTo(fs, { scale: 1 }, { scale: 1.35, duration: .12, stagger: { amount: .35, yoyo: true, repeat: 1 }, immediateRender: false }, t)
      .fromTo(GB, { w: from }, { w: n, duration: .45, immediateRender: false }, t).set('#govTxt', { textContent: `a favor da censura: ${n}` }, t); });
  tl.set('#govFill', { attr: { fill: GREEN } }, at); return at + ids.length * gap; }

/* ================================================================ 1 · you voted Moinho; no PM on the ballot */
seg(tl => {
  introOut(tl);
  const a = phase(tl, 0, .6) + .4;
  tl.to('#bal', { opacity: 1, duration: .4 }, .3);
  // the ballot rises onto the ledge (no zoom from small, no tilt, no overshoot: its text re-rendered at every size and flickered)
  fr(tl, '#balIn', { y: 34, scale: .96, opacity: 0, transformOrigin: '50% 100%' }, { y: 0, scale: 1, opacity: 1, duration: .6, ease: 'power3.out' }, .3); // starts with #bal's fade: from .35 it showed whole for a few frames, then snapped to 0 (the blink)
  // the pencil on its string writes your X: up off the ledge as the ballot settles, two strokes with the tip on each line, back down
  const P0 = { x: -120, y: 546, r: -92 }, WR = 28; // WR: a right hand's lean
  fr(tl, PEN, P0, { x: 70.5, y: 431.5, r: WR, duration: .5, ease: 'power2.inOut' }, a - .2);
  fr(tl, PEN, { x: 70.5, y: 431.5 }, { x: 83.5, y: 444.5, duration: .16, ease: 'none' }, a + .3); draw(tl, '#myX1', a + .3, .16);
  fr(tl, PEN, { x: 83.5, y: 444.5 }, { x: 83.5, y: 431.5, duration: .12, ease: 'power1.inOut' }, a + .46);
  fr(tl, PEN, { x: 83.5, y: 431.5 }, { x: 70.5, y: 444.5, duration: .16, ease: 'none' }, a + .58); draw(tl, '#myX2', a + .58, .16);
  fr(tl, PEN, { x: 70.5, y: 444.5, r: WR }, { ...P0, duration: .55, ease: 'power2.inOut' }, a + .85);
  cap(tl, 'Votaste no Moinho. Onde estava o nome do Primeiro-Ministro?', a + .1, 3);
  // the search: first your own box, then up and down the list, slow-in/slow-out between rows
  let t = a + .95; fr(tl, LZ, { x: 250, y: 700, r: 18 }, { x: 77, y: 438, r: 6, duration: .8, ease: 'power2.inOut' }, t); t += 1.05;
  [[-30, 368, -4], [-34, 404, 4], [-14, 440, -3], [-36, 476, 3], [-12, 512, -2]].forEach(([x, y, r]) => { tl.to(LZ, { x, y, r, duration: .38, ease: 'power2.inOut' }, t); t += .48; });
  tl.to(LZ, { x: 60, y: 540, r: 10, duration: .45, ease: 'power2.inOut' }, t);                       // a last look under the boxes…
  tl.to(LZ, { x: 260, y: 740, r: 26, duration: .4, ease: 'power2.in' }, t + .5);                      // …nothing: it leaves, fully off
  rest(tl, t + .92); // step: the X written, every row searched, the magnifier gone
  const p = t + .5;
  cap(tl, '<span class="u">Ninguém</span> vota no Primeiro-Ministro no boletim.<small>Só há partidos. Cada um leva os seus candidatos a deputado.</small>', t + .95, 2.8);
  fr(tl, '#noPMIn', { opacity: 0, scale: .5, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: .5, ease: 'power2.out' }, p + .6);
  draw(tl, '#x1', p + 1.05); draw(tl, '#x2', p + 1.25);
  fr(tl, '#noPMIn', { x: 0 }, { x: 3, duration: .25, ease: 'sine.inOut', yoyo: true, repeat: 1 }, p + 1.45); // one slow shake: six 0.07 s shakes were a triple flick
  // the party dots lift off the ballot and fly into the room: one after another, but as one flock, while the camera pans under them
  const T1 = p + 2.9, D = 2.1, UP = .14; // takeoffs .14 apart; every flight 2.1, so they land in the same order and rhythm
  rest(tl, T1 - .05); // step: "Primeiro-Ministro" crossed out
  camTo(tl, ROOM, T1 + .75, 1.4); // after the last takeoff (T1 + .66), done before the first landing (T1 + 2.2)
  tl.to('#noPMIn', { opacity: 0, y: 10, duration: .35, ease: 'power2.in' }, T1).to('#chamber', { opacity: 1, duration: .6 }, T1 + .4).to('#bal', { opacity: 0, duration: .5 }, T1 + 2.4); // off screen by then
  // Each dot flies in the screen-space #hud: from where its row is on screen under CAM_BAL to where its seats are on screen under
  // ROOM. It leaves before the camera moves and lands after it stops, so both ends are exact at any window size, and the arc in
  // between never depends on the pan (paths coupled to the moving camera drifted off the ballot or ran to the screen edge on some
  // window shapes). One quadratic arc per dot, driven by a scrubbed proxy: the same in both scroll directions.
  const ldOf = id => { const ss = seatsBy(id); return (229 - ss.reduce((s, x) => s + SEAT.indexOf(x), 0) / ss.length) / 229; }, LIFT = [...ORDER].sort((p, q) => ldOf(p) - ldOf(q));
  const FLY = el('g', {}, $('#hudDots')), arcs = []; let last = 0;
  ORDER.forEach((id, k) => { const r = LIFT.indexOf(id), ss = seatsBy(id), c = centroid(ss), up = T1 + .1 + r * UP, land = up + D;
    const A = scr(CAM_BAL, -680, 366 + 36 * k), B = scr(ROOM, c.x, c.y);
    const C = { x: (A.x + B.x) / 2, y: Math.min(A.y, B.y) - 110 - r * 12 }; // each a little higher than the one before: a flock, not a stack
    const dt = el('circle', { r: 9 * CAM_BAL.s, fill: COL(id), opacity: 0 }, FLY), P = { u: 0 };
    arcs.push(() => { const u = P.u, v = 1 - u, x = v * v * A.x + 2 * u * v * C.x + u * u * B.x, y = v * v * A.y + 2 * u * v * C.y + u * u * B.y;
      dt.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(1 - .5 * u).toFixed(3)})`); }); // lands at a seat's size
    tl.set(BD[k], { opacity: 0 }, up).set(dt, { opacity: 1 }, up);
    fr(tl, P, { u: 0 }, { u: 1, duration: D, ease: 'power2.inOut' }, up);
    // it touches down and its seats ripple out from that spot
    fr(tl, dt, { opacity: 1 }, { opacity: 0, duration: .3, ease: 'none' }, land);
    const rg = el('circle', { r: 6, fill: 'none', stroke: COL(id), 'stroke-width': 2.4, opacity: 0, transform: `translate(${B.x.toFixed(1)} ${B.y.toFixed(1)})` }, FLY); // touchdown ring
    fr(tl, rg, { attr: { r: 6 }, opacity: .7 }, { attr: { r: 30 }, opacity: 0, duration: .55, ease: 'power2.out' }, land - .05);
    const fs = [...ss].sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).map(s => s.f);
    if (LITE) fr(tl, fs, { scale: 1, opacity: 0 }, { opacity: 1, duration: .3, stagger: { amount: .45 } }, land - .05);
    else fr(tl, fs, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(3)', stagger: { amount: .45 } }, land - .05);
    last = Math.max(last, land); });
  onTick(() => arcs.forEach(f => f()));
  tl.to('.plabel', { opacity: 1, duration: .4, stagger: .08 }, last + .2);
  // from the first takeoff to the room full, a stop never rests half way. Unshifted, so it wins over any caption fade inside the span.
  FADES.unshift([SEG_T0 + T1 + .1, SEG_T0 + last + .6, 2]);
  cap(tl, 'Quem governa depende <span class="g">destes 230</span>.', T1 + .3, 0);
  tl.to({}, { duration: .3 }, last + .9);
});

/* ================================================================ 2 · nobody has 116 (a recall of Part 1, not a lesson) */
seg(tl => {
  const a = phase(tl, 1, .3), f116 = SEAT.map(s => s.f).slice(0, 116), farol = seatsBy('farol').map(s => s.f);
  tl.to('#govBar', { opacity: 1, duration: .6 }, .5).to('#mesa', { opacity: 0, duration: .6 }, .2).set('#govTxt', { textContent: '' }, .3)
    .to(marker116, { opacity: 0, duration: .2 }, .3).to(tape, { opacity: 1, duration: .3 }, .4).fromTo('#govBar', { y: 664 }, { y: 630, duration: .7, ease: 'power2.out', immediateRender: false }, .5) /* its home is translate(0 630) */.set('#govFill', { attr: { fill: '#56625B' } }, .3);
  cap(tl, 'Lembras-te? <span class="u">116</span> é mais de metade.', a, 2.8);
  fr(tl, '#half', { opacity: 0, scaleY: 0, transformOrigin: '50% 100%' }, { opacity: .4, scaleY: 1, duration: .5, ease: 'power2.out' }, a);
  focusParties(tl, [], a - .8, 1.0); // dims slowly under the title card: a 0.3 s drop to 20% was a blink after one scroll
  fr(tl, runner, { opacity: 0 }, { opacity: 1, duration: .2 }, a + .4);
  fr(tl, f116, { opacity: .2 }, { opacity: 1, duration: .12, ease: 'none', stagger: { amount: 1.3 } }, a + .5);
  fr(tl, GB, { w: 0 }, { w: 116, duration: 1.42, ease: 'none' }, a + .5);
  pick(tl, SEAT[115], a + 1.92);
  fr(tl, tag116, { opacity: 1 }, { opacity: 0, duration: .2 }, a + 1.55); fr(tl, tag116, { opacity: 0 }, { opacity: 1, duration: .25 }, a + 3.15); // the runner's own 116 shows
  fr(tl, tapeT, { rotation: 0 }, { rotation: -105, duration: .55, ease: 'back.out(1.8)' }, a + 1.94);
  fr(tl, tapeB, { rotation: 0 }, { rotation: 105, duration: .55, ease: 'back.out(1.8)' }, a + 1.94);
  fr(tl, spark, { opacity: 0, scale: .4, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1.3, duration: .25, ease: 'power2.out' }, a + 1.94).to(spark, { opacity: 0, duration: .3 }, a + 2.24);
  fr(tl, '#govFill', { attr: { fill: '#56625B' } }, { attr: { fill: GREEN } , duration: .2 }, a + 1.94);
  // reset: the tape ties itself back; now Farol, the biggest, tries
  rest(tl, a + 2.85); // step: 116 lit, the tape broken
  unpick(tl, SEAT[115], a + 2.9); tl.to('#half', { opacity: 0, duration: .3 }, a + 2.9);
  fr(tl, GB, { w: 116 }, { w: 0, duration: .4, ease: 'power2.in' }, a + 2.9);
  tl.to(tapeT, { rotation: 0, duration: .45, ease: 'back.out(2)' }, a + 3.1).to(tapeB, { rotation: 0, duration: .45, ease: 'back.out(2)' }, a + 3.1);
  tl.to(f116, { opacity: .2, duration: .3 }, a + 3).set('#govFill', { attr: { fill: COL('farol') } }, a + 3.3);
  fr(tl, farol, { opacity: .2 }, { opacity: 1, duration: .3, stagger: { amount: .5, from: 'end' } }, a + 3.35);
  cap(tl, `O maior partido tem <span class="u">78</span>.<small>Ninguém chega aos 116. ${fonte('inventados')}</small>`, a + 3.1, 2.9);
  fr(tl, GB, { w: 0 }, { w: 78, duration: 1.2, ease: 'power2.out' }, a + 3.45);
  fr(tl, tape, { x: 0 }, { x: 1.6, duration: .06, ease: 'sine.inOut', yoyo: true, repeat: 5 }, a + 4.6);
  fr(tl, ghost, { opacity: 0 }, { opacity: 1, duration: .4 }, a + 4.7);
  MARKS.forEach((m, k) => fr(tl, m, { scale: 0 }, { scale: 1, duration: .35, ease: 'back.out(2.4)' }, a + 5 + k * .18));
  rest(tl, a + 6.15); // step: Farol stops at 78, the others marked short of it
  cap(tl, 'Então, quem governa?', a + 6.2, 0);
  fr(tl, '#qmarkIn', { opacity: 0, scale: 0, y: -24 }, { opacity: 1, scale: 1, y: 0, duration: .5, ease: 'back.out(2.4)' }, a + 6.3);
  fr(tl, '#qmarkIn', { rotation: 0 }, { rotation: 10, duration: .2, ease: 'sine.inOut', yoyo: true, repeat: 3 }, a + 6.85);
  tl.to({}, { duration: .2 }, a + 7.55);
});

/* ================================================================ 3 · Belém: the President hears the parties, is elected on his own,
   looks for someone the Assembleia won't topple, names the PM, and doesn't govern himself */
const ORD3 = ['sobreiro', 'farol', 'moinho', 'ponte', 'oliveira']; // who is heard first (front of the queue first)
seg(tl => {
  const a = phase(tl, 2, .3);
  tl.to('#street', { opacity: 1, duration: .6 }, .2);
  tl.to(['#qmarkIn', ghost, runner, tape], { opacity: 0, duration: .3 }, 0).to(MARKS, { scale: 0, duration: .25, ease: 'power2.in' }, 0)
    .to('#govBar', { opacity: 0, duration: .3 }, .1).to(marker116, { opacity: 1, duration: .1 }, .4);
  fr(tl, GB, { w: 78 }, { w: 0, duration: .3 }, 0); unfocus(tl, 0);
  // each leader stands up out of their party's block and hops down to the floor…
  ORDER.forEach((id, k) => { const P = L[id], ss = seatsBy(id), front = Math.min(...ss.map(s => s.row)), c = centroid(ss.filter(s => s.row === front)), at = .3 + k * .18;
    fr(tl, P.g, { opacity: 0, x: c.x, scale: .3 }, { opacity: 1, x: P.x, scale: 1, duration: .8, ease: 'power2.inOut' }, at);
    fr(tl, P.g, { y: c.y + 6 }, { y: Math.min(c.y, GROUND) - 40, duration: .35, ease: 'power1.out' }, at).to(P.g, { y: GROUND, duration: .45, ease: 'power2.in' }, at + .35);
    land(tl, P, at + .8); });
  // …and walks down the road into the Belém queue; the camera runs ahead of them
  // nobody walks before they have landed (Sobreiro hops down last but walks first: he used to snap 115 to the ground mid-air);
  // a late starter walks faster, so everyone still reaches the queue when they did
  const W0 = 1.6; ORD3.forEach((id, k) => { const w = W0 + k * .1, landed = .3 + ORDER.indexOf(id) * .18 + .85, s = Math.max(w, landed);
    walk(tl, L[id], Q[k], s, 2.7 - (s - w), { y: QY }); });
  camTo(tl, CAM_BEL, W0, 2.6);
  cap(tl, `Quem nomeia o PM é o <span class="u">Presidente da República</span>.<small>Ouve todos os partidos primeiro. ${fonte('pm')}</small>`, 3.5, 6.6);
  href(tl, PR, 'char-pr-wave', 3.8); href(tl, PR, 'char-pr', 4.9);
  // audiences, a conveyor that speeds up: walk up, talk (a bubble in the party colour), the President leans in and nods, step aside.
  // Farol steps aside to the LEFT (622), so when she is named she never crosses the President; Ponte waits further left (588).
  // step mode: first the queue at Belém (rest), then the audiences: S0 waits for the last walker's settle (4.86)
  rest(tl, 4.95);
  fr(tl, '#belName', { opacity: 1 }, { opacity: 0, duration: .4 }, 5.0); // the palace's name leaves as the leaders walk onto its square
  const RS = [790, 614, 760, 590, 830], RY = [GROUND, 684, 684, GROUND, 684], S0 = 5.0, // resting spots: two rows, 60+ apart in x within a row, away from SPOT (664) and the President (710)
     GAP = [0, .95, 1.9, 2.85, 3.8]; // a full second each: the next leader used to step up while the last was still there, and stood behind them
  ORD3.forEach((id, k) => { const P = L[id], S = S0 + GAP[k];
    walk(tl, P, SPOT, S, .4, { y: GROUND }); ORD3.slice(k + 1).forEach((j, q) => walk(tl, L[j], Q[q], S + .08 + .05 * q, .45));
    tl.set('#lbDot', { attr: { fill: COL(id) } }, S + .4);
    popIn(tl, '#lb', S + .4, 'back.out(2.4)', .3);
    $$('.lbl').forEach((r, i) => fr(tl, r, { scaleX: 0 }, { scaleX: 1, duration: .14, ease: 'none' }, S + .48 + i * .08));
    popOut(tl, '#lb', S + .82);
    fr(tl, PR.inner, { rotation: 0 }, { rotation: -3, duration: .22, ease: 'power2.inOut' }, S + .4).to(PR.inner, { rotation: 0, duration: .22, ease: 'power2.inOut' }, S + .85);
    nod(tl, S + .6, 1);
    walk(tl, P, RS[k], S + .88, .4 + Math.abs(RS[k] - SPOT) / 420, { dip: RS[k] > SPOT ? 28 : 0, y: RY[k] }); }); // to the right: an arc in front of him
  // he has his own ballot: people, not parties, every 5 years (a push-in on him)
  const B = 10.9; rest(tl, B - .15); // step: every party heard
  cap(tl, `O Presidente é eleito <span class="u">à parte</span>.<small>Por voto direto, para 5 anos. ${fonte('pr')}</small>`, B, 3.2);
  camTo(tl, CAM_PR, B - .1, 1.1);
  popIn(tl, '#prBal', B + .5, 'power2.out', .5);
  PRROWS.forEach((r, k) => fr(tl, r, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35, ease: 'power2.out' }, B + .9 + k * .25)); // a plain rise-in: the springy pop left a face half-size for a moment, which read as flicker
  draw(tl, '#prX1', B + 1.5); draw(tl, '#prX2', B + 1.68);
  tl.to('.look', { x: 1.6, y: -.6, duration: .4, ease: 'power2.inOut' }, B + .5); hop(tl, PR, B + 1.9); tl.to('.look', { x: 0, y: 0, duration: .4, ease: 'power2.inOut' }, B + 1.9);
  popIn(tl, '#prYrs', B + 2.4, 'back.out(2.4)', .45);
  tl.to(['#prBal', '#prYrs'], { opacity: 0, scale: .6, duration: .3, ease: 'power2.in' }, B + 3.1);
  // he looks for someone the Assembleia won't topple: who would vote against a Farol Government stays short of 116
  const E0 = B + 3.4; rest(tl, B + 3.05); // step: his own ballot, 5 ANOS
  camTo(tl, CAM_BEL, E0 - .2, 1.1);
  cap(tl, `Procura alguém que a Assembleia <span class="u">não derrube</span>.<small>Dois ou mais partidos podem juntar-se para apoiar um Governo. E o PM nem tem de ser deputado. ${fonte('pmNao')}</small>`, E0, 3.6);
  popIn(tl, '#prq', E0 + .5, 'back.out(1.8)', .45);
  fr(tl, '#qC', { scaleX: 0 }, { scaleX: 1, duration: .9, ease: 'power2.out' }, E0 + .95);
  fr(tl, '#qCt', { opacity: 0 }, { opacity: 1, duration: .2 }, E0 + 1.7);
  hop(tl, L.farol, E0 + 2, 8); hop(tl, L.ponte, E0 + 2.1, 8);                              // the two that could back it, together
  popOut(tl, '#prq', E0 + 3.4);
  // he names Farol's leader: the pill lands on her, everyone turns to look, and cheers when it lands
  const N0 = E0 + 3.8; rest(tl, E0 + 3.35); // step: the count short of 116, Farol and Ponte together
  cap(tl, `O Presidente <span class="u">não governa</span>.<small>Nomeia, vigia e pode travar. ${fonte('naoGoverna')}</small>`, N0, 3.4);
  href(tl, PR, 'char-pr-wave', N0); popIn(tl, '#prb', N0, 'back.out(1.8)', .45);
  walk(tl, L.farol, SPOT, N0 + .4, .55);
  ['sobreiro', 'moinho', 'oliveira', 'ponte'].forEach((id, k) => { href(tl, L[id], 'char-p-look', N0 + .9 + k * .06); if (L[id].x > SPOT) mirror(tl, L[id], true, N0 + .9 + k * .06); });
  fr(tl, pmBadgeW, { opacity: 0, y: -60, rotation: -40 }, { opacity: 1, y: 0, rotation: 0, duration: .45, ease: 'power2.in' }, N0 + 1.05);
  land(tl, L.farol, N0 + 1.5, .84); href(tl, L.farol, 'char-pm-wave', N0 + 1.55);
  ['sobreiro', 'moinho', 'oliveira', 'ponte'].forEach((id, k) => cheer(tl, L[id], N0 + 1.55 + k * .07, 9));
  walk(tl, L.ponte, 628, N0 + 2.6, .45); land(tl, L.ponte, N0 + 3.05);
  tl.to({}, { duration: .2 }, N0 + 3.5);
});

/* ================================================================ 4 · the Government: the Conselho, the programme, answering the Assembleia */
seg(tl => {
  const a = phase(tl, 3, .3), P = L.farol, M = mesaAt();
  popOut(tl, '#prb', .1); href(tl, PR, 'char-pr', .3); href(tl, P, 'char-pm', .3);
  tl.to(['sobreiro', 'moinho', 'oliveira', 'ponte'].map(id => L[id].g), { opacity: 0, duration: .3 }, 1.6); // off camera by then: gone before the flight back
  // the PM walks on down the road to the Conselho and hops over the table into the middle chair
  walk(tl, P, CX0 + 122, .2, 2.4, { y: FLOOR });
  camTo(tl, CAM_CON, .2, 2.4);
  const H = 2.65, apex = { x: CX0 + 200, y: CONS.y + 150 };
  fr(tl, P.inner, { scaleY: 1 }, { scaleY: .88, duration: .15, ease: 'power2.in' }, H).to(P.inner, { scaleY: 1, duration: .1 }, H + .15);
  fr(tl, P.g, { x: CX0 + 122 }, { x: apex.x, duration: .65, ease: 'none' }, H + .15);
  fr(tl, P.g, { y: FLOOR }, { y: apex.y, duration: .35, ease: 'power1.out' }, H + .15);
  tl.set(P.g, { opacity: 0 }, H + .5).set(PMT.g, { opacity: 1 }, H + .5).set(pmBadgeT, { opacity: 1 }, H + .5);
  fr(tl, PMT.g, { y: apex.y }, { y: SEATB, duration: .3, ease: 'power2.in' }, H + .5); land(tl, PMT, H + .8, .86);
  cap(tl, `O PM escolhe os <span class="u">ministros</span>.<small>O Presidente nomeia-os. A Assembleia não vota cada ministro. ${fonte('ministros')}</small>`, 2.9, 3);
  [1, 2, 0, 3].forEach((i, k) => { const m = MIN[i], at = 3.65 + k * .42;
    fr(tl, m.g, { opacity: 0, y: SEATB + 28 }, { opacity: 1, y: SEATB, duration: .5, ease: 'back.out(1.8)' }, at); });
  // what they look after: one tile under each minister, as the caption names it
  rest(tl, 6.05); // step: the PM in the middle chair, the four ministers in theirs
  cap(tl, 'Juntos, são o <span class="u">Governo</span>.<small>Governam o país: escolas, hospitais, polícia…</small>', 6.1, 2.8);
  TILES.forEach((t, k) => { popIn(tl, t, 6.45 + k * .4); fr(tl, MIN[k].inner, { y: 0 }, { y: -5, duration: .14, ease: 'power1.out', yoyo: true, repeat: 1 }, 6.45 + k * .4); });
  // the programme: it rises off the table in front of the PM and flies to the Mesa while the camera travels under it
  const D0 = scr(CAM_CON, CX0 + 200, CONS.y + 186), D1 = scr(ROOM, M.x + 30, M.y - 46), F = 9.5, LD = F + 1.9;
  rest(tl, 8.85); // step: the four tiles under the ministers
  cap(tl, 'Leva o seu <span class="u">programa</span> à Assembleia.<small>Até 10 dias depois de nomeado.</small>', 9.1, 2.9);
  tl.to(TILES, { opacity: 0, scale: .6, duration: .3, ease: 'power2.in', stagger: .05 }, 8.9);
  gsap.set('#doc', { x: D0.x, y: D0.y }); gsap.set('#docIn', { transformOrigin: '50% 100%' });
  fr(tl, '#doc', { opacity: 0, x: D0.x, y: D0.y + 14 }, { opacity: 1, y: D0.y, duration: .45, ease: 'back.out(1.8)' }, 9.15);
  camTo(tl, ROOM, F, 1.9);
  fr(tl, '#doc', { x: D0.x }, { x: 200, duration: .95, ease: 'power1.out' }, F).to('#doc', { x: D1.x, duration: .95, ease: 'power1.in' }, F + .95);
  fr(tl, '#doc', { y: D0.y }, { y: 250, duration: .95, ease: 'power1.out' }, F).to('#doc', { y: D1.y, duration: .95, ease: 'power2.in' }, F + .95);
  fr(tl, '#docIn', { rotation: 0, scale: 1 }, { rotation: -10, scale: 1.3, duration: .95, ease: 'sine.inOut' }, F).to('#docIn', { rotation: 0, scale: .45, duration: .95, ease: 'sine.inOut' }, F + .95);
  tl.to('#street', { opacity: 0, duration: .5 }, F + .3).to('#mesa', { opacity: 1, duration: .4 }, F + .9);
  fr(tl, '#docIn', { scaleY: .45 }, { scaleY: .36, duration: .12, ease: 'power2.in' }, LD).to('#docIn', { scaleY: .45, duration: .3, ease: 'back.out(2)' }, LD + .12);
  fr(tl, '#par', { y: 0 }, { y: -6, duration: .14, yoyo: true, repeat: 3, ease: 'sine.inOut' }, LD + .1);
  // the vote on it: only 116 against would reject it. Ponte abstains. The programme stays on the Mesa's desk through the vote:
  // the Mesa and its desk step down (MD) so the bar fits above them, and come back up as the bar leaves (step 16).
  const V = LD + 1.0, MD = 56; rest(tl, V - .05); // step: the programme on the Mesa's desk
  tl.to('#govBar', { opacity: 1, duration: .4 }, V).set('#govTxt', { textContent: '' }, V);
  fr(tl, '#mesa', { y: M.y }, { y: M.y + MD, duration: .5, ease: 'power2.inOut' }, V);
  fr(tl, '#doc', { y: D1.y }, { y: D1.y + MD, duration: .5, ease: 'power2.inOut' }, V);
  cap(tl, `Basta que não haja <span class="r">116 votos contra</span> o seu programa.<small>${fonte('programa')}</small>`, V, 3.3);
  const ids = ['sobreiro', 'moinho', 'oliveira'], done = against(tl, ids, V + .4, .55);
  ids.reduce((n, id, k) => { n += PARTIES[id].seats; tl.set('#govTxt', { textContent: `contra o programa: ${n}` }, V + .4 + k * .55); return n; }, 0);
  abstain(tl, ['ponte'], done);
  stamp(tl, 'FICA', '#046A38', done + .5, 1.6);
  const NB = done + 2.3, keep = SEAT.filter(s => s.party !== 'ponte').map(s => s.f); rest(tl, done + 2.05); // step: FICA on the bar (it fades at done + 2.1)
  // cardsDown, minus the abstainers: its staggered .to would record Ponte's start mid-unabstain and rewind it to pale yellow
  tl.to(keep, { attr: { 'fill-opacity': 0 }, duration: .4, stagger: { amount: .4 } }, NB - .1).set(keep, { attr: { href: sym('f') } }, NB + .2).to('#tallyG', { opacity: 0, duration: .3 }, NB - .1);
  unabstain(tl, ['ponte'], NB - .1);
  tl.fromTo(GB, { w: 88 }, { w: 0, duration: .4, immediateRender: false }, NB - .1).set('#govTxt', { textContent: '' }, NB - .1)
    .to('#govBar', { opacity: 0, duration: .3 }, NB + .1);
  fr(tl, '#mesa', { y: M.y + MD }, { y: M.y, duration: .5, ease: 'power2.inOut' }, NB);
  fr(tl, '#doc', { opacity: 1 }, { opacity: 0, duration: .3, ease: 'power2.in' }, NB - .1); fr(tl, '#docIn', { scale: .45 }, { scale: .3, duration: .3, ease: 'power2.in' }, NB - .1);
  // it answers to the Assembleia: the PM walks in to the floor, three questions pop from the benches, she answers
  cap(tl, `O Governo <span class="u">responde à Assembleia</span>.<small>Em debates e perguntas, todas as semanas. ${fonte('responde')}</small>`, NB + .2, 3.2);
  fr(tl, PMR.g, { opacity: 0 }, { opacity: 1, duration: .3 }, NB + .2); tl.set(pmR, { opacity: 1 }, NB + .2); // fades in: x 440 is on screen on a wide window
  // she comes in beside the Mesa; the questions and her answer stay up for the rest (P2_ASKS_OFF clears them in the next segment)
  walk(tl, PMR, PMN, NB + .3, 1.0); land(tl, PMR, NB + 1.3);
  ASK.forEach((b, k) => popIn(tl, b, NB + 1.4 + k * .3, 'back.out(2.4)', .35));
  href(tl, PMR, 'char-leader-b-talk', NB + 2.3); popIn(tl, ANS, NB + 2.3, 'back.out(1.8)', .4);
  tl.to({}, { duration: .1 }, NB + 3.0);
});

/* ================================================================ 5 · how a Government falls: four cards, then a censura vote */
seg(tl => {
  const a = phase(tl, 4, .3);
  // step 16's rest cleared: the bubbles go, she stops talking and walks back to her spot on the right (PMX: the cards and the censura use it)
  ASK.forEach((b, k) => fr(tl, b, { opacity: 1, scale: 1 }, { opacity: 0, scale: .6, duration: .3, ease: 'power2.in' }, .05 + k * .04));
  fr(tl, ANS, { opacity: 1, scale: 1 }, { opacity: 0, scale: .6, duration: .3, ease: 'power2.in' }, .05);
  href(tl, PMR, 'char-pm', .1); walk(tl, PMR, PMX, .15, .8); land(tl, PMR, .95);
  tl.to('.plabel', { opacity: 0, duration: .3 }, .2);
  // the room goes flat and opaque behind the cards: seats at 20% opacity mixed with the pink page and the cards over them looked muddy
  tl.to(SEAT.map(s => s.f), { color: '#E6D3D0', duration: .6 }, .2);
  // a card lights: it pops, then its icon bounces in, the bubble grows from its tail, the rule wipes in (the censura deputies hop)
  const lit = (k, at) => { const c = CARDS4[k]; popIn(tl, c, at, 'back.out(1.8)', .5); if (k) tl.to(CARDS4.slice(0, k).map(c => c.dim), { opacity: .62, duration: .3 }, at - .1);
    fr(tl, c.ic, { scale: .3, rotation: -14 }, { scale: 1, rotation: 0, duration: .5, ease: 'back.out(2.6)' }, at + .1);
    fr(tl, c.bub, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(2)' }, at + .3);
    fr(tl, c.rule, { scaleX: 0 }, { scaleX: 1, duration: .45, ease: 'power3.out' }, at + .48);
    if (c.dots) c.dots.forEach((d, j) => fr(tl, d, { y: 0 }, { y: -4, duration: .12, ease: 'power1.out', yoyo: true, repeat: 3 }, at + .55 + j * .07)); };
  cap(tl, `A <span class="u">censura</span> vem dos deputados.<small>É uma moção: uma proposta que a Assembleia vota. Se 116 a aprovarem, o Governo cai. ${fonte('censura')}</small>`, a, 2.8);
  lit(0, a + .15); rest(tl, a + 3.05); // a step per card
  cap(tl, `A <span class="u">confiança</span> é o Governo que pede.<small>Se a Assembleia não a aprovar, o Governo cai. ${fonte('confianca')}</small>`, a + 3.1, 2.6);
  lit(1, a + 3.25); hop(tl, PMR, a + 3.6, 6); rest(tl, a + 5.95);
  cap(tl, `Também cai se o <span class="u">programa</span> for rejeitado…<small>…ou se o PM se demitir. ${fonte('cair')}</small>`, a + 6, 2.9);
  lit(2, a + 6.15); rest(tl, a + 7.25); lit(3, a + 7.4); // one card per step: programa, then demissão (the user's call)
  // the censura, for real: the cards clear, the room comes back, and the deputies FOR the motion go green, party by party
  const V = a + 9.1; rest(tl, V - .35); // the demissão card lit
  tl.to(CARDS4, { opacity: 0, scale: .9, duration: .3, ease: 'power2.in', stagger: .06 }, V - .3);
  tl.to(SEAT.map(s => s.f), { color: i => COL(SEAT[i].party), duration: .5 }, V); tl.to('.plabel', { opacity: 1, duration: .3 }, V);
  tl.to('#govBar', { opacity: 1, duration: .4 }, V + .1).to('#mesa', { opacity: 0, duration: .3 }, V + .1).set('#govTxt', { textContent: '' }, V + .1).set(GB, { w: 0 }, V + .1);
  cap(tl, `<span class="g">152 aprovam</span> a censura. O Governo cai.<small>${fonte('censura')}</small>`, V + .2, 3.7);
  const done = favor(tl, ['sobreiro', 'moinho', 'oliveira', 'ponte'], V + .4, .45);
  href(tl, PMR, 'char-p-wow', V + 1.5);
  stamp(tl, 'CAI', INK, done + .25); // stays: the scene rests on it; it leaves as the next scene starts
  // the PM goes sad; her pill pops up, arcs to the floor beside her, lands on its side with a squash and is gone on landing
  href(tl, PMR, 'char-p-sad', done + .5);
  const P0 = done + .8;
  fr(tl, pmR, { x: 0 }, { x: 36, duration: .75, ease: 'power1.inOut' }, P0);
  fr(tl, pmR, { y: 0 }, { y: -26, duration: .3, ease: 'power1.out' }, P0).to(pmR, { y: 31, duration: .45, ease: 'power2.in' }, P0 + .3);
  fr(tl, pmR, { rotation: 0 }, { rotation: 90, duration: .75, ease: 'power1.in' }, P0);
  fr(tl, pmR, { scaleX: 1 }, { scaleX: .7, duration: .1, ease: 'power2.out' }, P0 + .75);
  fr(tl, pmR, { opacity: 1 }, { opacity: 0, duration: .12, ease: 'none' }, P0 + .76);
  // back to the party colours: at the start of the next scene (step mode: a step that is only exits is no step)
  tl.to({}, { duration: .1 }, done + 1.8);
});

/* ================================================================ 6 · the guess: the Orçamento failed. Cai ou fica? (the tap) */
seg(tl => {
  const a = phase(tl, 5, .3);
  // the censura clears first: CAI leaves, the party colours come back, the bar goes, the Mesa returns (under the wipe and card)
  fr(tl, '#bigStamp', { opacity: 1 }, { opacity: 0, duration: .3 }, .05);
  cardsDown(tl, .05); tl.fromTo(GB, { w: 152 }, { w: 0, duration: .4, immediateRender: false }, .05).set('#govTxt', { textContent: '' }, .05)
    .fromTo('#govBar', { opacity: 1 }, { opacity: 0, duration: .3, immediateRender: false }, .25).fromTo('#mesa', { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, .25);
  // a new day: the PM is back with her pill (the card says it is a new question)
  href(tl, PMR, 'char-pm', .3);
  fr(tl, pmR, { opacity: 0, x: 0, y: -40, rotation: -30, scaleX: 1 }, { opacity: 1, x: 0, y: 0, rotation: 0, scaleX: 1, duration: .45, ease: 'power2.in' }, .5); land(tl, PMR, .95);
  cap(tl, 'O Orçamento <span class="r">chumbou</span>. O Governo cai?<small>O Orçamento são as contas do país para um ano.</small>', a, 0);
  gsap.set('#oeIn', { transformOrigin: '50% 100%' }); gsap.set('#oe', { x: 70, y: 660 });
  fr(tl, '#oe', { opacity: 0, scale: .3 }, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(2.4)' }, a + .2);
  vote(tl, s => ['farol', 'sobreiro'].includes(s.party) ? GREEN : RED, a + .8, 1.8);
  stamp(tl, 'CHUMBA', RED, a + 2.8);
  fr(tl, '#oeIn', { rotation: 0 }, { rotation: -8, duration: .1, ease: 'sine.inOut', yoyo: true, repeat: 3 }, a + 2.9);
  href(tl, PMR, 'char-p-wow', a + 3);
  // the tap panel lifts the stage 22% (engine): pan down first, so the room lands under the caption, not behind it
  // no camera move and no stage lift in this scene: the art stays where it is while the panel comes up (any pan here read as a jump)
  tl.to({}, { duration: .1 }, a + 3.8);
});

/* ================================================================ the closing board (Parts 1 and 3's system): a road down the left, one
   stop per row, the citizen walking it. Stage units, over the world: an iris in the board's paper opens it, and closes onto the walker
   so the room's citizen carries on from that side. Captions own y < 130. */
const BIR = { r: 0, cx: 200, cy: 470 }, MH = { t: 0, hop: 0 };
const BOARD = (() => {
  const A = (id, cx, bottom, h, attrs = {}, parent) => el('use', { ...ART.attrs(id, cx, bottom, h), ...attrs }, parent);
  const C = el('circle', { cx: 200, cy: 470, r: 0 }, el('clipPath', { id: 'p2boardClip' }, $('#defs')));
  const g = el('g', { id: 'p2board', 'clip-path': 'url(#p2boardClip)' }, $('#svg')), R = [172, 232, 292, 352, 412, 472], RX = 44, IX = 124;
  const d = R.slice(1).reduce((s, y, i) => s + ` C${RX - 14} ${R[i] + 22} ${RX + 14} ${y - 22} ${RX} ${y}`, `M${RX} ${R[0]}`);
  SETS.boardPaper(g, d, { cy: 330, classic: CLASSIC }); // the printed map every part ends on (sets.js); the walker draws the green trail over it
  // back to the start: an arrow up the right side from the last stop to "Votas" (drawn by loop())
  const back = el('path', { d: 'M328 490Q378 490 378 442V214Q378 172 338 172', fill: 'none', stroke: '#046A38', 'stroke-width': 3.2, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, g);
  const head = el('path', { d: 'M341 163L327 172L341 181Z', fill: '#046A38', 'stroke-linejoin': 'round', stroke: '#046A38', 'stroke-width': 2, opacity: 0 }, g);
  gsap.set(head, { svgOrigin: '334 172', scale: 0 });
  const road = el('path', { d, fill: 'none', stroke: '#046A38', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g), L = road.getTotalLength();
  road.setAttribute('stroke-dasharray', L); road.setAttribute('stroke-dashoffset', L);
  const NAMES = ['Votas', '230 deputados', 'O Presidente ouve|os partidos', 'Nomeia o|Primeiro-Ministro', 'Sem 116 contra o|programa, governa', 'Se perder o apoio|da Assembleia, cai'];
  // Part 1's mini hemicycle: 3 rows of party dots, coloured left→right in ORDER by seat share (deterministic, built once)
  const hemi = (p, cx, cy) => { const all = []; [7, 10, 13].forEach((k, r) => { for (let j = 0; j < k; j++) all.push({ a: Math.PI * (1 - j / (k - 1)), r: 8 + r * 5.5 }); });
    all.sort((p, q) => q.a - p.a); let i = 0; const cum = ORDER.map(id => (i += PARTIES[id].seats) / 230);
    all.forEach((s, k) => el('circle', { cx: (cx + Math.cos(s.a) * s.r).toFixed(2), cy: (cy - Math.sin(s.a) * s.r).toFixed(2), r: 2, fill: PARTIES[ORDER[cum.findIndex(c => (k + .5) / all.length <= c)]].color }, p)); };
  const st = R.map((y, i) => {
    const s = el('g', { opacity: 0 }, g), icon = el('g', {}, s);
    el('circle', { cx: IX, cy: y, r: 27, fill: '#E4E2D8' }, icon);
    if (i === 0) { const b = el('g', { transform: `translate(${IX - 13} ${y - 18}) scale(${26 / 60})` }, icon); el('use', { href: '#prop-ballot', width: 60, height: 84 }, b);
      el('path', { d: 'M44.5 44.5L51.5 51.5M51.5 44.5L44.5 51.5', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }, b); }
    if (i === 1) hemi(icon, IX, y + 9);
    if (i === 2) use('head-pr', IX - 19, y - 19, 38, 38, {}, icon);                        // the President (char-pr), neutral graphite
    if (i === 3) use('p2-badge', IX - 22, y - 18, 44, 33, {}, icon);                       // the PM pill
    if (i === 4) { [['head-min', -12], ['head-min-b', 12], ['head-pm', 0]].forEach(([h, dx]) => use(h, IX + dx - 9, y - 17, 18, 18, { style: `color:${COL('farol')};--dot:${COL('farol')}` }, icon));
      A('prop-table-small', IX, y + 15, 18, {}, icon); }                                    // the Government round its table
    if (i === 5) use('p2-ic-fall', IX - 21, y - 21, 42, 42, {}, icon);                     // the falling pill
    const t = el('text', { x: 166, y: NAMES[i].includes('|') ? y - 3 : y + 6, 'font-size': 16, 'font-weight': 800, fill: INK }, s);
    NAMES[i].split('|').forEach((w, k) => { el('tspan', { x: 166, dy: k ? 19 : 0 }, t).textContent = w; });
    const ring = el('circle', { cx: RX, cy: y, r: 12, fill: 'none', stroke: '#046A38', 'stroke-width': 2, opacity: 0 }, g); // a stop lights: a ripple
    const dot = el('circle', { cx: RX, cy: y, r: 12, fill: '#DCDAD0' }, g), n = txt(i + 1, { x: RX, y: y + 4.2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#8A948E' }, g);
    return { s, icon, t, dot, n, ring }; });
  // the marker: the citizen ("you"), small, walking the road
  const m = el('g', {}, g), mi = el('g', {}, m); A('char-cit', 0, 1, 28, {}, mi);
  mi.insertAdjacentHTML('beforeend', '<animateTransform attributeName="transform" type="scale" additive="sum" values="1 1;.975 1.035;1 1" dur="2.6s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/>'); // the walker breathes (added to the hop/bob onTick writes)
  const at = t => { const q = road.getPointAtLength(t * L); return { x: q.x + 30, y: q.y + 8 }; };
  onTick(() => { C.setAttribute('r', BIR.r); C.setAttribute('cx', BIR.cx); C.setAttribute('cy', BIR.cy);
    const q = at(MH.t), b = Math.abs(Math.sin(MH.t * L / 6)) * 2.2;
    m.setAttribute('transform', `translate(${q.x} ${q.y})`); mi.setAttribute('transform', `translate(0 ${-MH.hop - b})`); road.setAttribute('stroke-dashoffset', L * (1 - MH.t)); });
  const pulse = (tl, x, at) => tl.fromTo(x.ring, { attr: { r: 12 }, opacity: .6 }, { attr: { r: 28 }, opacity: 0, duration: .6, ease: 'power2.out', immediateRender: false }, at);
  return { end: at(1),
  // the arrow runs from the last stop back up to the first; the first stop lights again (it all comes back to your vote)
  loop(tl, at) { tl.fromTo(back, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: .8, ease: 'power2.inOut', immediateRender: false }, at)
      .fromTo(head, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: .3, ease: 'back.out(2.6)', immediateRender: false }, at + .72);
    pulse(tl, st[0], at + .8);
    tl.fromTo(st[0].icon, { scaleX: 1.14, scaleY: .78 }, { scaleX: 1, scaleY: 1, duration: .45, ease: 'back.out(2.4)', immediateRender: false }, at + .8); },
  build(tl, t0, step = .6) {
    const n = R.length - 1;
    // the whole map fades in faint (every frame a complete picture), then each stop lights as the citizen reaches it
    tl.fromTo(st.map(x => x.s), { opacity: 0, y: 10 }, { opacity: .32, y: 0, duration: .4, ease: 'power2.out', stagger: .08, immediateRender: false }, t0);
    st.forEach((x, i) => { const t = t0 + .8 + i * step;
      if (i) tl.fromTo(MH, { t: (i - 1) / n }, { t: i / n, duration: step - .05, ease: 'power2.inOut', immediateRender: false }, t - step);
      tl.fromTo(x.s, { opacity: .32 }, { opacity: 1, duration: .2, immediateRender: false }, t)
        .fromTo(x.icon, { scaleX: 1.14, scaleY: .78, transformOrigin: '50% 100%' }, { scaleX: 1, scaleY: 1, duration: .45, ease: 'back.out(2.4)', immediateRender: false }, t) // the squash
        .fromTo(x.t, { x: -10 }, { x: 0, duration: .4, ease: 'back.out(2)', immediateRender: false }, t)
        .fromTo(x.dot, { attr: { fill: '#DCDAD0' } }, { attr: { fill: '#046A38' }, duration: .2, immediateRender: false }, t)
        .fromTo(x.n, { attr: { fill: '#8A948E' } }, { attr: { fill: '#FFFFFF' }, duration: .2, immediateRender: false }, t); pulse(tl, x, t); });
    return t0 + .8 + n * step + .3; } }; // the time the board is full
})();

/* ---------------- TAP · Cai / Fica. Either answer gets the same reveal (the rest of the part is appended on the tap). */
let GUESS = null; endWhen = () => !!GUESS;
$$('#gGuess button').forEach(b => b.onclick = () => { if (GUESS) return; GUESS = b.dataset.a; b.classList.add('picked');
  setTimeout(() => { closeGate(false); const k = segs.length; buildAfterGuess(); onScroll(); toSeg(k); }, 320); });

function buildAfterGuess() {
/* ================================================================ 7 · the reveal: it stays */
seg(tl => {
  tl.to('#bigStamp', { opacity: 0, duration: .25 }, .05); camTo(tl, ROOM, .05, .7);
  cap(tl, `<span class="g">Fica!</span> A lei não o obriga a sair.<small>Mas o Presidente pode dissolver a Assembleia. ${fonte('oe2')}</small>`, .3, 3);
  stamp(tl, 'FICA', '#046A38', .6); // stays: the reveal rests on it; the next scene clears it
  href(tl, PMR, 'char-p-clap', .75); cheer(tl, PMR, .8, 12);
  tl.to({}, { duration: .2 }, 2.0);
});

/* ================================================================ 8 · and then: every dissolution since 2021, when he can't, gestão, your vote */
seg(tl => {
  const a = phase(tl, 6, .3), fs = SEAT.map(s => s.f);
  // the reveal clears first: FICA and the Orçamento leave, the votes go back to the party colours, the PM stands normally
  fr(tl, '#bigStamp', { opacity: 1 }, { opacity: 0, duration: .3 }, .05);
  fr(tl, '#oe', { opacity: 1, scale: 1 }, { opacity: 0, scale: .5, duration: .3, ease: 'power2.in' }, .05);
  cardsDown(tl, .1); href(tl, PMR, 'char-pm', .4);
  // dissolve: the Assembleia empties, seat by seat from the edges (it comes back, new, at the end)
  cap(tl, `<span class="u">Todas</span> as dissoluções desde 2021:<small>Dissolver: o Presidente acaba com a Assembleia antes do tempo e marca eleições. ${fonte('dissolver')}</small>`, a, 2.8);
  tl.to('.plabel', { opacity: 0, duration: .3 }, a + .2).to('#mesa', { opacity: 0, duration: .3 }, a + .2);
  fr(tl, fs, { opacity: 1, y: 0 }, { opacity: 0, y: 16, duration: .35, ease: 'power2.in', stagger: { amount: 1.2, from: 'edges' } }, a + .3);
  draw(tl, spine, a + 1.6, .8);
  // a row lands: a ripple on the spine, its icon spins in, its urn squashes as if a vote just went in
  const row = (k, at) => { const c = CASEG[k]; fr(tl, c, { opacity: 0, scale: .7, x: -20 }, { opacity: 1, scale: 1, x: 0, duration: .5, ease: 'back.out(1.8)' }, at);
    if (k) tl.to(CASEG.slice(0, k).map(c => c.dim), { opacity: .6, duration: .3 }, at - .1);
    fr(tl, c.ring, { attr: { r: 6.5 }, opacity: .5 }, { attr: { r: 24 }, opacity: 0, duration: .6, ease: 'power2.out' }, at + .1);
    fr(tl, c.icon, { scale: .4, rotation: -24 }, { scale: 1, rotation: 0, duration: .55, ease: 'back.out(2.4)' }, at + .18);
    fr(tl, c.urn, { scaleX: 1, scaleY: 1 }, { scaleX: 1.1, scaleY: .86, duration: .1, ease: 'power2.out', yoyo: true, repeat: 1 }, at + .5); };
  rest(tl, a + 2.95); // step: the room emptied, the spine drawn
  cap(tl, `<span class="u">2021</span>: o Orçamento chumbou. O Governo <span class="u">não</span> caiu, mas o Presidente dissolveu.<small>${fonte('d2021')}</small>`, a + 3, 3.1);
  row(0, a + 3.15); rest(tl, a + 6.25); // a step per case
  cap(tl, `<span class="u">2023</span>: o Primeiro-Ministro demitiu-se.<small>${fonte('d2023')}</small>`, a + 6.3, 2.4);
  row(1, a + 6.45); rest(tl, a + 8.85);
  cap(tl, `<span class="u">2025</span>: o Governo perdeu uma moção de confiança.<small>${fonte('d2025')}</small>`, a + 8.9, 2.6);
  row(2, a + 9.05);
  // when he can't: the board of closed windows
  const D = a + 11.7; rest(tl, D - .35);
  tl.to(CASEG, { opacity: 0, x: -24, duration: .3, ease: 'power2.in', stagger: .06 }, D - .3).to(spine, { opacity: 0, duration: .3 }, D - .3);
  cap(tl, `Mas nem sempre pode <span class="u">dissolver</span>.<small>Nos 6 meses depois de a Assembleia ser eleita, nos últimos 6 meses do mandato <b>do Presidente</b>, ou em estado de emergência, não pode. ${fonte('dissol')}</small>`, D, 3.3);
  popIn(tl, LIM.g, D + .1, 'back.out(1.8)', .5);
  [LIM.r1, LIM.r2].forEach((r, k) => { const t = D + .55 + k * .7;
    fr(tl, r.bar, { scaleX: 0 }, { scaleX: 1, duration: .4, ease: 'none' }, t);
    fr(tl, [r.red, r.t], { opacity: 0 }, { opacity: 1, duration: .25 }, t + .4); });
  fr(tl, LIM.em, { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(2.4)' }, D + 2);
  // gestão: the old Government minds only the urgent; the PM's pill turns into the dashed one
  const G = D + 3.5; rest(tl, G - .35); // step: the closed windows
  tl.to(LIM.g, { opacity: 0, scale: .9, duration: .3, ease: 'power2.in' }, G - .3);
  cap(tl, `Se o Governo cai, fica <span class="u">só a tratar do urgente</span> até haver outro.<small>${fonte('gestao')}</small>`, G, 2.7);
  // the PM steps into the middle of the empty room (the focal point); her pill turns into the dashed one
  walk(tl, PMR, 200, G + .1, .9, { y: 560 }); land(tl, PMR, G + 1);
  tl.to(pmR, { opacity: 0, y: -16, duration: .3, ease: 'power2.in' }, G + 1.1);
  fr(tl, gestR, { opacity: 0, y: -46, rotation: -24 }, { opacity: 1, y: 0, rotation: 0, duration: .45, ease: 'power2.in' }, G + 1.3); land(tl, PMR, G + 1.75, .86);
  href(tl, PMR, 'char-p-look', G + 2); mirror(tl, PMR, true, G + 2);
  tl.to({}, { duration: .1 }, G + 2.8);
});

/* ================================================================ 9 · the journey on one board, then back to the start: you vote, and a new Assembleia fills in.
   Its own segment, so the end card (engine: 85% into the last segment) arrives after the room is full again. */
seg(tl => {
  const fs = SEAT.map(s => s.f), j0 = .3;
  // the journey on one board: an iris in the board's paper opens from the PM, the citizen walks the six stops
  fr(tl, BIR, { r: 0 }, { r: 900, duration: 1.1, ease: 'power2.inOut' }, j0);
  cap(tl, 'O caminho até ao <span class="g">Governo</span>.', j0, 0);
  const q = BOARD.build(tl, j0 + .6);
  // under the board: the PM leaves, the camera goes close on the well, the urn is already there
  tl.set(PMR.g, { opacity: 0 }, j0 + 1.3).set(URN, { opacity: 1 }, j0 + 1.3); camTo(tl, focus(200, 530, 1.5, 430), j0 + 1.3, .2);
  // step mode, as Part 1's ending: the road and the loop arrow back to "Votas" are one step (it rests under "O caminho até ao
  // Governo"); "E volta tudo ao início" opens the last one: the walker hops, the iris closes, you vote, the new Assembleia fills in
  BOARD.loop(tl, q); rest(tl, q + 1.3); // the arrow is home at q + 1.25
  const s = q + 1.35;
  cap(tl, 'E volta tudo ao início: <span class="g">ao teu voto</span>.', s, 0);
  fr(tl, MH, { hop: 0 }, { hop: 12, duration: .18, ease: 'power1.out', yoyo: true, repeat: 3 }, s + .1);
  // the iris closes onto the little walker; the room's citizen carries on from that side
  const C = s + .9, B = BOARD.end; // after the walker's hops (s + .82)
  fr(tl, BIR, { r: 900, cx: 200, cy: 470 }, { r: 0, cx: B.x, cy: B.y - 12, duration: 1, ease: 'power2.inOut' }, C);
  tl.set(CIT.g, { opacity: 1 }, C + .5); walk(tl, CIT, 164, C + .5, 1.2, { y: 560 }); land(tl, CIT, C + 1.7);
  const T = C + 1.9, hand = { x: 164 + 18, y: 560 - 46 }, slot = { x: 228, y: 560 - 44 + 19.5 * 44 / 96 };
  // the ending rests close on the urn and the citizen cheering (the payoff), not on the full room: the camera eases in a little
  // more while the new Assembleia pours out of the slot past it
  camTo(tl, focus(198, 528, 1.7, 450), T + .9, 1.4);
  href(tl, CIT, 'char-cit-drop', T);
  fr(tl, FOLD, { opacity: 0, x: hand.x, rotation: 0 }, { opacity: 1, x: slot.x, rotation: 160, duration: .6, ease: 'power1.inOut' }, T + .1);
  fr(tl, FOLD, { y: hand.y }, { y: slot.y - 30, duration: .3, ease: 'power1.out' }, T + .1).to(FOLD, { y: slot.y, duration: .3, ease: 'power2.in' }, T + .4);
  tl.set(FOLD, { opacity: 0 }, T + .7);
  fr(tl, URN, { scaleY: 1, scaleX: 1 }, { scaleY: .9, scaleX: 1.06, duration: .12, ease: 'power2.out', yoyo: true, repeat: 1 }, T + .7);
  href(tl, CIT, 'char-cit-cheer', T + .85); cheer(tl, CIT, T + 1.0, 14); cheer(tl, CIT, T + 2.0, 10);
  tl.set(fs, { attr: { href: sym('f') } }, T + .8);
  // the new Assembleia comes out of the urn: every seat arcs from the slot to its place, the middle first (y leads x: an arc, not a line)
  const SPR = { amount: 1.4, from: 'center' };
  fr(tl, fs, { opacity: 0 }, { opacity: 1, duration: .12, ease: 'none', stagger: SPR }, T + .85);
  fr(tl, fs, { x: i => slot.x - SEAT[i].x, scale: .3 }, { x: 0, scale: 1, duration: .75, ease: 'power1.inOut', stagger: SPR }, T + .85);
  fr(tl, fs, { y: i => slot.y - SEAT[i].y }, { y: 0, duration: .75, ease: 'power3.out', stagger: SPR }, T + .85);
  // no party labels and no Mesa here: at this close framing they were cut at the edges and under the end card
  tl.to({}, { duration: .3 }, T + 3.1); // the spray ends at T + 3.0
});
}

openGate($('#gGuess'), 0);
start();
