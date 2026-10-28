setup({ n: 1, name: 'Os partidos', phases: [['O teu voto', '#FFF7DD', 'prop-urn'], ['Os círculos', '#EAF2FB', 'icon-pt'], ['Os lugares', '#EDF5EE', 'prop-jar'], ['A sala', '#F6F0E4', 'bld-ar']] });
buildChamber({ room: true });

// this part's sources (the engine's FACTS has lista, mapa, hondt)
const LEI = 'Lei n.º 14/79 (Lei Eleitoral da Assembleia da República), parlamento.pt';
Object.assign(FACTS, {
  brancos: ['Lei Eleitoral da Assembleia da República (Lei n.º 14/79), art. 98.º: voto em branco é o do boletim sem qualquer marca; voto nulo é, por exemplo, o que tem mais de um quadrado assinalado, ou um desenho, rasura ou palavra escrita. Art. 16.º: o método de Hondt reparte os lugares pelos votos de cada lista, por isso brancos e nulos não entram na conta.', LEI],
  sempre: ['Lei Eleitoral da Assembleia da República (Lei n.º 14/79), art. 13.º: são 230 deputados, repartidos pelos círculos conforme o número de eleitores inscritos, e não conforme quantos votam. Art. 16.º: em cada círculo, os lugares repartem-se pelos votos nas listas.', LEI],
  circulo: ['Lei Eleitoral da Assembleia da República (Lei n.º 14/79), art. 16.º: o método de Hondt aplica-se em cada círculo, só com os votos desse círculo. Lisboa elege 48 e Portalegre 2 (Mapa Oficial n.º 1/2025 da CNE). As percentagens deste exemplo são inventadas.', LEI + ' · Comissão Nacional de Eleições'],
  maioria: ['Constituição, art. 148.º: a Assembleia tem entre 180 e 230 deputados; a lei eleitoral fixa 230. A maioria absoluta é mais de metade: 116.', CRP],
  vaga: ['Lei Eleitoral da Assembleia da República (Lei n.º 14/79), art. 18.º: se um deputado sai, a vaga é preenchida pelo candidato seguinte da mesma lista.', LEI],
  legislatura: ['Constituição, art. 171.º: a legislatura tem quatro sessões legislativas (4 anos). Pode acabar mais cedo se o Presidente da República dissolver a Assembleia.', CRP],
});
const F = k => ` <button class="fonte" data-f="${k}">fonte</button>`;

// Mapa Oficial n.º 1/2025 (CNE, DR 1.ª série n.º 58, 2025-03-24). [name, seats, lon, lat]: the bubble starts at the district's
// rough centre and is nudged apart from its neighbours (area ∝ seats). The islands and the two abroad circles have fixed spots.
const CIRCULOS = [
  ['Viana do Castelo',5,-8.5,41.85],['Braga',19,-8.3,41.6],['Vila Real',5,-7.6,41.45],['Bragança',3,-6.85,41.55],
  ['Porto',40,-8.45,41.2],['Viseu',8,-7.8,40.8],['Guarda',3,-7.2,40.7],
  ['Aveiro',16,-8.5,40.7],['Coimbra',9,-8.2,40.2],['Castelo Branco',4,-7.4,39.95],
  ['Leiria',10,-8.8,39.7],['Santarém',9,-8.4,39.3],['Portalegre',2,-7.55,39.2],
  ['Lisboa',48,-9.05,38.9],['Évora',3,-7.85,38.6],
  ['Setúbal',19,-8.6,38.3],['Beja',3,-7.9,37.9],
  ['Faro',9,-8.1,37.2],
  ['Açores',5],['Madeira',6],['Europa',2],['Fora da Europa',2]];
// map units. The two abroad círculos sit together in the sea, in a dashed "outside Portugal" frame, close enough to read.
const FIXED = { 'Açores': [-60, 128], 'Madeira': [-62, 382], 'Europa': [-90, 262], 'Fora da Europa': [-90, 324] }; // u −90: "Fora da Europa" clear of a phone's left edge
const NAMED = { 'Porto': 'l', 'Lisboa': 'l', 'Faro': 'b', 'Portalegre': 'r', 'Açores': 'l', 'Madeira': 'b', 'Europa': 'b', 'Fora da Europa': 'b' };
// another election result, same 230 seats: "other votes, another room"
const ALT = { oliveira: 40, ponte: 84, moinho: 30, farol: 60, sobreiro: 16 };

/* ================================================================ helpers (the STYLE.md motion vocabulary) */
const A = (id, cx, bottom, h, attrs = {}, parent) => el('use', { ...ART.attrs(id, cx, bottom, h), ...attrs }, parent);
const MOINHO = PARTIES.moinho.color, SOBREIRO = PARTIES.sobreiro.color, INK = '#1C2621';
const darker = (hex, k = .25) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('');
// pop: anything appearing (a crowd passes a stagger)
const pop = (tl, t, at, o = {}) => tl.fromTo(t, { scale: 0, transformOrigin: o.origin || '50% 50%' }, { scale: 1, duration: o.d || .5, ease: o.ease || 'back.out(2.4)', stagger: o.stagger, immediateRender: false }, at);
// show: opacity 0 → 1 (a fromTo, so scrolling back hides it again)
const show = (tl, t, at, d = .2) => tl.fromTo(t, { opacity: 0 }, { opacity: 1, duration: d, immediateRender: false }, at);
// land: a small squash about the feet
const land = (tl, g, at) => tl.fromTo(g, { scaleY: .9, transformOrigin: '50% 100%' }, { scaleY: 1, duration: .2, ease: 'back.out(2)', immediateRender: false }, at);
// hop: anticipation, up, down, land (g is the inner group: its y belongs to the hop only)
function hop(tl, g, at, h = 10) {
  tl.fromTo(g, { scaleY: 1, transformOrigin: '50% 100%' }, { scaleY: .9, duration: .15, ease: 'power2.in', immediateRender: false }, at)
    .fromTo(g, { scaleY: .9 }, { scaleY: 1, duration: .1, immediateRender: false }, at + .15)
    .fromTo(g, { y: 0 }, { y: -h, duration: .25, ease: 'power1.out', immediateRender: false }, at + .15)
    .fromTo(g, { y: -h }, { y: 0, duration: .25, ease: 'power2.in', immediateRender: false }, at + .4);
  land(tl, g, at + .65); return at + .85; }
// walk: a move (power2.inOut) with little hops on the way, then land
function walk(tl, pos, inner, x0, x1, at, d) { const n = Math.max(2, Math.round(d / .34));
  tl.fromTo(pos, { x: x0 }, { x: x1, duration: d, ease: 'power2.inOut', immediateRender: false }, at)
    .fromTo(inner, { y: 0 }, { y: -4, duration: d / n / 2, ease: 'power1.out', yoyo: true, repeat: n * 2 - 1, immediateRender: false }, at);
  land(tl, inner, at + d); return at + d + .2; }
// a pose change: swap the <use>'s symbol (a set reverts when scrolling back)
const pose = (tl, u, id, at) => tl.set(u, { attr: { href: '#' + id } }, at);
// a person you can move (pos), hop/squash (inner) and re-pose (u), feet at local (0, 0)
function person(parent, id, h, color, x = 0, y = 0) { const pos = el('g', {}, parent), inner = el('g', {}, pos), flip = el('g', {}, inner);
  const u = A(id, 0, 0, h, color ? { style: `color:${color}` } : {}, flip); gsap.set(pos, { x, y }); return { pos, inner, flip, u }; }
// ambient drift for clouds (SMIL: runs whatever the scroll does)
function cloud(parent, x, y, w, dx, dur, shape = 'prop-cloud') { const g = el('g', { transform: `translate(${x} ${y})` }, parent);
  el('animateTransform', { attributeName: 'transform', type: 'translate', additive: 'sum', values: `0 0;${dx} 0;0 0`, dur: dur + 's', calcMode: 'spline', keySplines: '.45 0 .55 1;.45 0 .55 1', repeatCount: 'indefinite' }, g);
  el('use', { href: '#' + shape, x: 0, y: 0, width: w, height: w * .45 }, g); return g; }
// an arc between two points: x moves across, y goes up and out (power1.out), then down and in (power2.in)
function arc(tl, target, x0, y0, x1, y1, peak, at, d, extra = {}) {
  tl.fromTo(target, { x: x0 }, { x: x1, duration: d, ease: 'power1.inOut', immediateRender: false }, at)
    .fromTo(target, { y: y0 }, { y: peak, duration: d / 2, ease: 'power1.out', immediateRender: false }, at)
    .fromTo(target, { y: peak }, { y: y1, duration: d / 2, ease: 'power2.in', immediateRender: false, ...extra }, at + d / 2); }
// d'Hondt: the party of each seat, in the order they are won ({id: votes} → [id, …])
function hondt(votes, n) { const k = Object.fromEntries(Object.keys(votes).map(id => [id, 1])), out = [];
  for (let s = 0; s < n; s++) { let best = null; for (const id in votes) if (!best || votes[id] / k[id] > votes[best] / k[best]) best = id; out.push(best); k[best]++; } return out; }
// a scene's segment: its scroll length follows its duration, so every caption gets the same screen-and-a-bit (≈ 24 vh per unit)
// step mode: every segment also rests on its own last frame
const VH = 24; function seg(build) { const i = addSeg(0, tl => { build(tl); rest(tl, tl.duration() - .02); }); segs[i].sp.style.setProperty('--h', Math.round(segs[i].dur * VH) + 'vh'); return i; }

/* ================================================================ 1 · build the polling station
   bld-polling is drawn 1:1 with its floor line on world y 560; SX maps its x units to world x. Booth and urn stand on its
   "floor spots" (symbol x 260–520). Two framings: ST (booth + urn, the banner fully inside, the board and window just out)
   and WIDE (the queue too: the board in, the window still out), so nothing on the wall is ever half-cut by the phone's edge. */
const SX = s => -1900 + s, FLOOR = 560;
const FL = $('#s1floor');
el('rect', { x: -2400, y: -400, width: 1260, height: 960, fill: '#F7EEDB' }, FL); // wall colour past the symbol's sides (PC is wider)
el('rect', { x: -2400, y: 494, width: 1260, height: 66, fill: '#DCE5D8' }, FL);
el('rect', { x: -2400, y: FLOOR, width: 1260, height: 560, fill: '#F1E6C8' }, FL); el('rect', { x: -2400, y: FLOOR - 4, width: 1260, height: 5, fill: '#E4D6B4' }, FL);
// floorboards, tone on tone (a tall phone shows a lot of floor): long planks, joints staggered row by row
for (let y = FLOOR + 30, r = 0; y < 1100; y += 34, r++) { el('path', { d: `M-2400 ${y}H-1140`, stroke: '#EBDEBF', 'stroke-width': 1.6 }, FL);
  for (let x = -2400 + (r % 2) * 120 + (r % 3) * 47; x < -1140; x += 260) el('path', { d: `M${x} ${y - 30}v28`, stroke: '#EBDEBF', 'stroke-width': 1.6 }, FL); }
const B1 = $('#s1back');
const WALL = A('bld-polling', SX(380), FLOOR, 360, {}, B1);
txt('ASSEMBLEIA DE VOTO', { x: SX(380), y: 200 + 190.5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#fff', 'letter-spacing': 1.4 }, B1);
const CLOCK = A('prop-clock', SX(330), 200 + 134, 28, { opacity: 0 }, B1); // the wall's free clock spot; only the wide shot shows it
// the booth sandwich: back, the citizen (a <use> whose href swaps pose), front. Citizen 70 tall, feet 561.
const BOOTH = { x: SX(370) }, CIT = { feet: 561, hands: 551 };
A('prop-booth-back', BOOTH.x, FLOOR, 96, {}, $('#booth'));
const citPos = el('g', {}, $('#citFront')), citIn = el('g', {}, citPos);
const cit = A('char-cit', 0, CIT.feet, 70, {}, citIn); gsap.set(citPos, { x: BOOTH.x - 150 });
// char-cit-vote holds a ballot that is already crossed: a paper patch covers its X until the close-up has drawn it
const xPatch = el('g', { transform: `translate(-20 ${CIT.feet - 70}) scale(.625)`, opacity: 0 }, citIn);
el('rect', { x: 32.6, y: 94.2, width: 7.2, height: 7.8, rx: 1, fill: '#fff', transform: 'rotate(-4 32 98)' }, xPatch);
A('prop-booth-front', BOOTH.x, FLOOR, 96, {}, $('#citFront')); // over her (she walks into the booth), with her above the urn table
// the urn on a little table (the table stays when the urn flies to the map); ballots fall between its back and its glass front
const URN = { x: SX(448), slot: 502 }; gsap.set('#urnPos', { x: URN.x, y: 0 }); gsap.set('#urnG', { svgOrigin: '0 536' }); // the urn's base, fixed: a bbox-relative origin flipped to (0,0) on one frame and the urn jumped 40 units up when she dropped the ballot
const TABLE = A('prop-table-small', URN.x, FLOOR, 26, {}, $('#urnTable'));
A('prop-urn-back', 0, 536, 44, {}, $('#urnIn'));
const pile = el('g', {}, $('#urnIn'));
// the glass is x ±18 wide (symbol x 10–90 of 100 at 44/96): 10-wide ballots in three columns stay inside it, tilted or not
const PILE = [...Array(12)].map((_, i) => { const x = -8.5 + (i % 3) * 8.5 + (rnd() - .5) * 2, y = 525 - Math.floor(i / 3) * 5;
  return el('use', { href: '#prop-ballot-fold', x: x - 5, y: y - 3.35, width: 10, height: 6.7, opacity: 0, transform: `rotate(${((rnd() - .5) * 30).toFixed(0)} ${x} ${y})` }, pile); });
A('prop-urn-front', 0, 536, 44, {}, $('#urnIn'));
// the queue: three voters, a body's width apart (no overlap), off-frame left until the camera pulls back; each holds a ballot
const QUEUE = ['a', 'b', 'c'].map((v, k) => { const g = el('g', {}, $('#queue')), inner = el('g', {}, g), h = 70 - k * 3;
  const u = A('char-voter-' + v + '-hold', 0, CIT.feet, h, {}, inner); const x = SX(278) - k * 41; gsap.set(g, { x: x - 260 });
  return { g, inner, u, v, x, hands: CIT.feet - h + 99.4 * h / 112 }; });
// the ballot, close: paper + header + one row per party, the X in Moinho's box, the pencil
const BI = $('#balIn');
SETS.ballotSheet(BI, { bottom: 85, h: 170 }); // the one ballot paper (sets.js), the same as Part 2's
const ROW_Y = k => -32 + k * 24;
ORDER.forEach((id, k) => { const y = ROW_Y(k);
  el('circle', { cx: -44, cy: y, r: 5.2, fill: PARTIES[id].color }, BI);
  txt(PARTIES[id].name, { x: -33, y: y + 3.6, 'font-size': 10.5, 'font-weight': 700, fill: INK }, BI);
  el('rect', { x: 30, y: y - 7, width: 14, height: 14, rx: 2, fill: '#fff', stroke: INK, 'stroke-width': 1.2 }, BI); });
const yX = ROW_Y(2), X1 = `M33 ${yX - 4} L41 ${yX + 4}`, X2 = `M41 ${yX - 4} L33 ${yX + 4}`;
const x1 = el('path', { d: X1, stroke: '#0A3D8F', 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }, BI);
const x2 = el('path', { d: X2, stroke: '#0A3D8F', 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }, BI);
const rowHi = el('rect', { x: -52, y: yX - 11, width: 104, height: 22, rx: 6, fill: MOINHO, opacity: 0 }, BI); BI.insertBefore(rowHi, BI.children[2]);
// the booth pencil on its string, moved by its tip (PEN, in #penG units: the ballot's at scale 1.15). It lies on the booth's ledge
// (r −92: body to the left), lifts to write the X, and lies back down. Its cord hangs from an eyelet on the panel and follows its back end.
// the pencil and its cord are the shared ones (sets.js cordPencil); EYE = the booth's eyelet (−106, −20) ÷ 1.15 (inside the phone's ±120)
const PEN = { x: -62, y: 83.5, r: -92 };
const penAt = SETS.cordPencil($('#penG'), { len: 32, eye: { x: -92.2, y: -17.4 }, cord: 135 }); onTick(() => penAt(PEN));
gsap.set([x1, x2], { strokeDasharray: 12, strokeDashoffset: 12 }); gsap.set(BI, { transformOrigin: '50% 50%', opacity: 0 }); $('#penG').setAttribute('opacity', 0); // an attribute: onTick drives it with the booth (a style would win over it)
// the party list that unrolls from the Moinho row: paper revealed by a clip that grows down, a roller riding its edge
const LIST = { x: -1452, y: 396, w: 76, h: 152 }, L = $('#list'), NAMES = ['Ana', 'Rui', 'Inês', 'João', 'Marta', 'Luís'];
const clip = el('clipPath', { id: 'listClip' }, $('#defs')), clipR = el('rect', { x: LIST.x - 50, y: LIST.y - 4, width: 100, height: 0 }, clip);
const listBody = el('g', { 'clip-path': 'url(#listClip)' }, L);
el('rect', { x: LIST.x - LIST.w / 2 + 2, y: LIST.y + 3, width: LIST.w, height: LIST.h, rx: 3, fill: INK, opacity: .1 }, listBody);
el('rect', { x: LIST.x - LIST.w / 2, y: LIST.y, width: LIST.w, height: LIST.h, rx: 3, fill: '#fff' }, listBody);
el('rect', { x: LIST.x - LIST.w / 2, y: LIST.y, width: LIST.w, height: 6, rx: 2, fill: MOINHO }, listBody);
txt('LISTA DO MOINHO', { x: LIST.x, y: LIST.y + 19, 'text-anchor': 'middle', 'font-size': 6.4, 'font-weight': 800, fill: '#56625B', 'letter-spacing': .8 }, listBody);
NAMES.forEach((n, k) => { const y = LIST.y + 38 + k * 19;
  txt(k + 1, { x: LIST.x - 26, y: y + 3.4, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 800, fill: '#56625B' }, listBody);
  el('circle', { cx: LIST.x - 14, cy: y, r: 4.6, fill: MOINHO }, listBody);
  txt(n, { x: LIST.x - 5, y: y + 3.6, 'font-size': 10, 'font-weight': 700, fill: INK }, listBody);
  k < 5 && el('path', { d: `M${LIST.x - 30} ${y + 9.5}h60`, stroke: '#DDE2DE', 'stroke-width': .8 }, listBody); });
const roll = A('prop-roll', LIST.x, LIST.y + 6, 12, { width: LIST.w + 8, x: LIST.x - LIST.w / 2 - 4 }, L);
const linkP = el('path', { d: `M-1504 ${452 + yX - 3} C -1480 ${452 + yX - 3}, -1484 ${LIST.y - 16}, ${LIST.x} ${LIST.y - 3}` }, $('#link'));
gsap.set([roll, linkP], { opacity: 0 });
// the folded ballots: hers (myFold) and one per voter in the queue
const fold = () => el('use', { href: '#prop-ballot-fold', x: -7, y: -4.7, width: 14, height: 9.4, opacity: 0 }, $('#flyB'));
const myFold = fold(), QFOLD = QUEUE.map(fold);

/* ================================================================ 2 · build the map */
const MX = -1000, MY = 240; // map units → world: (MX + u, MY + v)
A('map-pt', 0, 0, 520, { x: MX - 160, y: MY - 40, width: 420 }, $('#mapG'));
const SPAIN_LINE = el('g', {}, $('#mapG')); // the border with Spain, over the land's edge (the sea chart draws it, so ?classic=1 has none)
// sea: a few waves that bob, a cloud or two
[[-130, 330], [-40, 300], [-120, 470], [-20, 470], [60, 520], [-150, 60], [-40, 40]].forEach(([u, v], k) => {
  const p = el('path', { d: `M${MX + u} ${MY + v}q4 -4 8 0t8 0`, fill: 'none', stroke: '#9DB8D3', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: .8 }, $('#sea'));
  el('animateTransform', { attributeName: 'transform', type: 'translate', values: '0 0;3 -1.5;0 0', dur: (2.6 + k * .37).toFixed(2) + 's', repeatCount: 'indefinite', calcMode: 'spline', keySplines: '.45 0 .55 1;.45 0 .55 1' }, p); });
// the clouds float over the land (never tucked under it), below the numbers and the planes
const MAPSKY = el('g', {}); $('#s2').insertBefore(MAPSKY, $('#abroad'));
cloud(MAPSKY, MX - 150, MY + 30, 40, 14, 11); cloud(MAPSKY, MX + 160, MY + 300, 34, -12, 13);
cloud(MAPSKY, MX - 50, MY + 330, 40, 12, 14, 'prop-cloud-b'); cloud(MAPSKY, MX + 260, MY + 120, 34, -10, 12, 'prop-cloud-c'); cloud(MAPSKY, MX + 250, MY + 430, 42, 12, 15, 'prop-cloud-b'); // open sea and Spain: the land is full of numbers
// the frame that holds the two abroad círculos
const abroadBox = el('rect', { x: MX - 136, y: MY + 238, width: 92, height: 126, rx: 16, fill: '#fff', 'fill-opacity': .45, stroke: '#9DB8D3', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, $('#abroad'));
gsap.set(abroadBox, { opacity: 0 });
// bubbles: area ∝ seats, relaxed apart (deterministic), then drawn
const [gx, gy] = [lon => (lon + 9.6) * 58.6, lat => (42.2 - lat) * 76]; // = ART map projection (art.js, map-pt)
const BUB = CIRCULOS.map(([name, n, lon, lat]) => { const r = 2.9 * Math.sqrt(n) + 5.2, [u, v] = FIXED[name] || [gx(lon), gy(lat)]; return { name, n, r, u, v, u0: u, v0: v, fixed: !!FIXED[name] }; });
for (let it = 0; it < 240; it++) { for (const a of BUB) for (const b of BUB) { if (a === b) continue; const dx = b.u - a.u, dy = b.v - a.v, d = Math.hypot(dx, dy) || .1, m = a.r + b.r + 2.4 - d;
    if (m > 0) { const k = m / d / 2; if (!a.fixed) { a.u -= dx * k; a.v -= dy * k; } if (!b.fixed) { b.u += dx * k; b.v += dy * k; } } }
  for (const a of BUB) if (!a.fixed) { a.u += (a.u0 - a.u) * .04; a.v += (a.v0 - a.v) * .04; } }
BUB.forEach(b => { b.x = MX + b.u; b.y = MY + b.v;
  const g = el('g', { transform: `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})` }, $('#bubbles')), inner = el('g', {}, g);
  el('circle', { cy: 1.6, r: b.r, fill: INK, opacity: .1 }, inner);
  b.disc = el('circle', { r: b.r, fill: '#fff' }, inner);
  if (b.name === 'Europa' || b.name === 'Fora da Europa') el('use', { href: '#icon-globe', x: -b.r - 10, y: -b.r - 6, width: 15, height: 15 }, inner); // abroad: a globe badge
  b.num = txt(b.n, { y: (6.4 + b.r * .32) * .66, 'text-anchor': 'middle', 'font-size': (9.6 + b.r * .4).toFixed(1), 'font-weight': 800, fill: INK }, inner);
  const side = NAMED[b.name];
  if (side) b.lab = txt(b.name, { x: side === 'l' ? -b.r - 4 : side === 'r' ? b.r + 4 : 0, y: side === 'b' ? b.r + 12 : 4, 'text-anchor': side === 'l' ? 'end' : side === 'r' ? 'start' : 'middle', 'font-size': 10.5, 'font-weight': 800, fill: '#56625B', class: 'lab' }, inner);
  gsap.set(inner, { scale: 0, transformOrigin: '50% 50%' }); b.inner = inner; });
const bub = n => BUB.find(b => b.name === n), LISBOA = bub('Lisboa');
// highlights are ink (green means "sim" in this explainer, red "não")
const ptRing = el('circle', { cx: bub('Portalegre').x, cy: bub('Portalegre').y, r: 10, fill: 'none', stroke: INK, 'stroke-width': 2, opacity: 0 }, $('#bubbles'));
const PLANES = [bub('Europa'), bub('Fora da Europa')].map(b => { const g = el('g', { opacity: 0 }, $('#planes')); el('use', { href: '#prop-plane', x: -17, y: -10.2, width: 34, height: 20.4, transform: 'scale(-1 1)' }, g); return { g, b }; });

/* ================================================================ 3 · build the jars */
const J0 = -420; // the scene's centre x
const slotLab = txt('UM CÍRCULO · 5 LUGARES', { x: J0, y: 294, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#56625B', 'letter-spacing': 1.5 }, $('#slots'));
const slotRing = (x, y, g, c = '#B9C1BB') => { el('circle', { cx: x, cy: y, r: 9.5, fill: INK, 'fill-opacity': .06 }, g); el('circle', { cx: x, cy: y, r: 9.5, fill: 'none', stroke: c, 'stroke-width': 1.6, 'stroke-dasharray': '3 2.6' }, g); };
const SLOT = [...Array(5)].map((_, k) => { const x = J0 + (k - 2) * 30, y = 330, g = el('g', {}, $('#slots')); slotRing(x, y, g); return { x, y, g }; });
// the sixth seat that is not there: "com mais um lugar no círculo, já entrava"
const S6 = { x: J0 + 90, y: 330 }, slot6 = el('g', { opacity: 0 }, $('#slot6'));
slotRing(S6.x, S6.y, slot6, INK); const S6RING = el('circle', { cx: S6.x, cy: S6.y, r: 6, fill: 'none', stroke: SOBREIRO, 'stroke-width': 2, opacity: 0 }, slot6); txt('+1', { x: S6.x, y: S6.y + 25, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: INK }, slot6);
// a fictional constituency with 5 seats; d'Hondt computed, not typed. Moinho is the citizen's party (her ballot lands in its jar).
// 10 000 / 6 000 / 2 800 → seats F M F F M; the 6th would be Sobreiro's (2 800 > 2 500 > 2 000). Sobreiro 2 800 / 18 800 ≈ 15%.
const JAR = [{ id: 'farol', v: 10000 }, { id: 'moinho', v: 6000 }, { id: 'sobreiro', v: 2800 }];
const HONDT = hondt(Object.fromEntries(JAR.map(j => [j.id, j.v])), 5).map(id => JAR.findIndex(j => j.id === id));
const SIXTH = hondt(Object.fromEntries(JAR.map(j => [j.id, j.v])), 6)[5]; // = 'sobreiro' (checked at build, see the console)
if (SIXTH !== 'sobreiro' || HONDT.some(i => i === 2)) console.error('jar example: d\'Hondt no longer gives Sobreiro 0 of 5 and the 6th');
const JH = 146, JS = JH / 160, LIQ = { top: 24, bot: 148 }; // jar drawn 146 tall: art units × JS = world
JAR.forEach((j, k) => { j.x = J0 + (k - 1) * 96; const top = 548 - JH, g = el('g', {}, $('#jarSet')); j.g = g;
  A('prop-jar-back', j.x, 548, JH, {}, g);
  j.liq = el('rect', { x: j.x - 25 * JS, width: 50 * JS, rx: 10, fill: PARTIES[j.id].color }, g);
  j.surf = el('ellipse', { cx: j.x, rx: 25 * JS, ry: 2.6, fill: '#fff', opacity: .28 }, g); // the surface sloshes a little (ambient)
  el('animate', { attributeName: 'ry', values: '2.6;1.4;2.6', dur: (1.7 + k * .3) + 's', repeatCount: 'indefinite', calcMode: 'spline', keySplines: '.45 0 .55 1;.45 0 .55 1' }, j.surf);
  A('prop-jar-front', j.x, 548, JH, {}, g);
  txt(PARTIES[j.id].name, { x: j.x, y: 568, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: darker(PARTIES[j.id].color) }, g);
  txt(j.v.toLocaleString('pt-PT') + ' votos', { x: j.x, y: 582, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: '#56625B' }, g);
  const tag = el('g', { opacity: 0, transform: `translate(${j.x} ${top + 44})` }, g); j.tag = el('g', {}, tag); j.tagG = tag;
  el('rect', { x: -15, y: -11, width: 30, height: 20, rx: 10, fill: INK }, j.tag); j.div = txt('', { y: 4, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 800, fill: '#fff' }, j.tag);
  j.top = top; j.L = 0; });
onTick(() => JAR.forEach(j => { const h = (LIQ.bot - LIQ.top) * JS * j.L, yb = j.top + LIQ.bot * JS; j.liq.setAttribute('y', (yb - h).toFixed(2)); j.liq.setAttribute('height', Math.max(0, h).toFixed(2)); j.surf.setAttribute('cy', (yb - h + 1.6).toFixed(2)); j.surf.setAttribute('opacity', h > 3 ? .28 : 0); }));
const waterG = el('g', { opacity: 0 }, $('#jarSet')), WL = { y: 0 };
const water = el('path', { d: `M${J0 - 150} 0H${J0 + 150}`, stroke: INK, 'stroke-width': 1.3, 'stroke-dasharray': '4 4', opacity: .45 }, waterG);
onTick(() => water.setAttribute('transform', `translate(0 ${WL.y.toFixed(2)})`));
const levelY = (j, L) => j.top + LIQ.bot * JS - (LIQ.bot - LIQ.top) * JS * L;
// the Sobreiro person: rides its jar's lid (inside the jar group, so the wobble carries it), later hops into the 6th seat.
// 58 tall on the lid (its face reads); on the jump it shrinks ×.74 to a seat's size (dot 20 world, centre 10 above the feet).
const SOB = person(el('g', { opacity: 0 }, JAR[2].g), 'char-p', 58, SOBREIRO, JAR[2].x, JAR[2].top + 8);
// the circle's ballots fly from Lisboa into the jars: hers first (Moinho, carried over from the urn), then a few more for every
// jar (3 Farol, 3 Moinho, 2 Sobreiro), big enough to read at the jars' framing. Row = [jar, arc peak, end spin, x offset]
const BALS = [[1, 330, 200, 0], [0, 318, -170, -8], [2, 340, 190, 6], [0, 326, 210, 10], [1, 344, -200, -6], [0, 336, 180, 4], [2, 322, -190, -10], [1, 334, 170, 8]]
  .map(([j, pk, r, dx]) => ({ j: JAR[j], pk, r, dx, g: el('use', { href: '#prop-ballot-fold', x: -12, y: -8, width: 24, height: 16, opacity: 0 }, $('#jarBal')) }));
// the five elected: dots that jump out of the winning jar into the free seat
const JUMP = HONDT.map((ji, s) => { const g = el('g', { opacity: 0 }, $('#jumpers')), inner = el('g', {}, g);
  el('circle', { r: 9.5, fill: PARTIES[JAR[ji].id].color }, inner);
  const ring = el('circle', { cx: SLOT[s].x, cy: SLOT[s].y, r: 6, fill: 'none', stroke: PARTIES[JAR[ji].id].color, 'stroke-width': 2, opacity: 0 }, $('#slots')); // the landing ripple
  return { g, inner, ring, j: JAR[ji], slot: SLOT[s] }; });
// a landing ripple: a ring in the lander's colour spreads and fades (weight: the seat was hit)
const ripple = (tl, ring, at, r1 = 28) => tl.fromTo(ring, { attr: { r: 6 }, opacity: .7 }, { attr: { r: r1 }, opacity: 0, duration: .6, ease: 'power2.out', immediateRender: false }, at);
// blank and spoiled votes: a real in-tray in front of the jars (back rim → papers → front panel), outside every jar
const TRAY = { x: J0, y: 616 }, TR = $('#tray'), TF = $('#trayF');
el('ellipse', { cx: TRAY.x, cy: TRAY.y + 17, rx: 56, ry: 3.4, fill: INK, opacity: .1 }, TR);
el('rect', { x: TRAY.x - 50, y: TRAY.y - 9, width: 100, height: 14, rx: 6, fill: '#AFBDB4' }, TR);
el('rect', { x: TRAY.x - 54, y: TRAY.y - 3, width: 108, height: 20, rx: 8, fill: '#CBD7CE' }, TF);
el('rect', { x: TRAY.x - 54, y: TRAY.y + 9, width: 108, height: 8, rx: 4, fill: INK, opacity: .08 }, TF);
el('rect', { x: TRAY.x - 48, y: TRAY.y - 1, width: 96, height: 2.6, rx: 1.3, fill: '#fff', opacity: .55 }, TF);
// the label stands left of the tray, on two lines: under it, the phone's nav pill covered "NULOS" (bottom right of the screen)
[['BRANCOS', 4], ['E NULOS', 17]].forEach(([s, dy]) => txt(s, { x: TRAY.x - 64, y: TRAY.y + dy, 'text-anchor': 'end', 'font-size': 10.5, 'font-weight': 800, fill: '#56625B', 'letter-spacing': 1.1 }, TF));
gsap.set([TR, TF], { opacity: 0 });
// k 0 = branco (no mark), k 1 = nulo (two crosses: filled in wrong)
const NULLS = [0, 1].map(k => { const g = el('g', { opacity: 0 }, $('#nulls')), inner = el('g', {}, g);
  el('rect', { x: -11, y: -6.4, width: 24, height: 16, rx: 3, fill: INK, opacity: .14 }, inner); el('rect', { x: -12, y: -8, width: 24, height: 16, rx: 3, fill: '#fff' }, inner);
  if (k) for (const cx of [-5, 5]) el('path', { d: `M${cx - 2.6} -2.6l5.2 5.2M${cx + 2.6} -2.6l-5.2 5.2`, stroke: '#0A3D8F', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, inner);
  return { g, inner, x0: J0 - 150 + k * 300, land: TRAY.x - 18 + k * 36 }; });

/* ================================================================ 3b · the same vote in two círculos (computed d'Hondt) */
const SHARE = { oliveira: 20, ponte: 28, moinho: 12, farol: 34, sobreiro: 6 }; // made-up shares, the same in both círculos
const CMP = [{ name: 'Portalegre', n: 2, x: -513 }, { name: 'Lisboa', n: 48, x: -327 }], CY0 = 818;
CMP.forEach(c => { c.won = hondt(SHARE, c.n); c.m = c.won.filter(id => id === 'moinho').length;
  const g = el('g', {}, $('#s3b')); c.g = g; const x = c.x;
  el('rect', { x: x - 84, y: CY0 + 4, width: 168, height: 214, rx: 18, fill: INK, opacity: .07 }, g);
  el('rect', { x: x - 84, y: CY0, width: 168, height: 214, rx: 18, fill: '#fff' }, g);
  txt(c.name, { x, y: CY0 + 27, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: INK }, g);
  txt(c.n + ' lugares', { x, y: CY0 + 43, 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: '#56625B' }, g);
  // seat spots: 2 big ones, or 48 in an 8 × 6 grid grouped by party (column by column, in ORDER: Oliveira and Ponte fill four
  // columns exactly, so Moinho's 6 are one whole column, ringed as one block). The dots still pop in d'Hondt order.
  const big = c.n < 5, r = big ? 13 : 6.2, rank = c.won.map((id, i) => i).sort((p, q) => ORDER.indexOf(c.won[p]) - ORDER.indexOf(c.won[q]) || p - q);
  c.spots = []; rank.forEach((i, k) => { c.spots[i] = big ? { x: x + (k - .5) * 34, y: CY0 + 98 } : { x: x + (Math.floor(k / 6) - 3.5) * 16, y: CY0 + 66 + (k % 6) * 16 }; });
  c.spots.forEach(p => el('circle', { cx: p.x, cy: p.y, r, fill: INK, 'fill-opacity': .06 }, g));
  const seats = el('g', {}, g); c.seats = seats;
  c.dots = c.won.map((id, i) => { const d = el('circle', { cx: c.spots[i].x, cy: c.spots[i].y, r, fill: PARTIES[id].color }, seats); gsap.set(d, { scale: 0, transformOrigin: '50% 50%' }); return d; });
  const mo = c.spots.filter((p, i) => c.won[i] === 'moinho'), pad = r + 3;
  c.rings = mo.length ? [el('rect', { x: Math.min(...mo.map(p => p.x)) - pad, y: Math.min(...mo.map(p => p.y)) - pad, width: Math.max(...mo.map(p => p.x)) - Math.min(...mo.map(p => p.x)) + 2 * pad,
    height: Math.max(...mo.map(p => p.y)) - Math.min(...mo.map(p => p.y)) + 2 * pad, rx: pad, fill: 'none', stroke: INK, 'stroke-width': 1.6, opacity: 0 }, seats)] : [];
  // the votes bar: the same shares in both cards, Moinho's slice marked
  let bx = x - 70; const by = CY0 + 172; // clear of the grid's bottom row (it ends at + 152)
  for (const id of ORDER) { const w = 140 * SHARE[id] / 100; el('rect', { x: bx + .6, y: by, width: w - 1.2, height: 9, rx: 3, fill: PARTIES[id].color }, g);
    if (id === 'moinho') txt(SHARE[id] + '%', { x: bx + w / 2, y: by - 4, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 800, fill: darker(MOINHO) }, g); bx += w; }
  txt('votos', { x: x - 70, y: by - 4, 'font-size': 10, 'font-weight': 700, fill: '#56625B' }, g);
  const res = el('g', { transform: `translate(${x} ${CY0 + 200})` }, g); c.res = res;
  el('circle', { cx: -46, cy: -4.4, r: 5, fill: MOINHO }, res);
  const t = txt('Moinho: ', { x: -37, y: 0, 'font-size': 13, 'font-weight': 700, fill: INK }, res); el('tspan', { 'font-weight': 800 }, t).textContent = c.m + (c.m === 1 ? ' lugar' : ' lugares');
  gsap.set(res, { opacity: 0 }); gsap.set(g, { scale: 0, transformOrigin: '50% 50%' }); });
const [PTG, LXA] = CMP;
// a Moinho person under the cards: sad under Portalegre (0), walks over, claps under Lisboa
const MO = person(el('g', { opacity: 0 }, $('#s3b')), 'char-p', 112, MOINHO, PTG.x, CY0 + 262);

/* ================================================================ 4 · build São Bento (the room is the engine's chamber) */
const EXT = $('#ext');
// sky: from the room's own cream (so it melts into the caption zone and the page) to blue at the horizon, wall to wall (the PC view is wide)
const skyG = el('linearGradient', { id: 'skyG', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 150, x2: 0, y2: 596 }, $('#defs'));
el('stop', { offset: 0, 'stop-color': '#F6F0E4' }, skyG); el('stop', { offset: .55, 'stop-color': '#DCE9F2' }, skyG); el('stop', { offset: 1, 'stop-color': '#E8F0F0' }, skyG);
el('rect', { x: -2400, y: -600, width: 5200, height: 1196, fill: 'url(#skyG)' }, EXT);
el('rect', { x: -2400, y: 596, width: 5200, height: 1000, fill: '#E6D6B8' }, EXT);
// the square in front is Lisbon pavement: tone-on-tone waves (calçada portuguesa)
for (let y = 646; y < 780; y += 24) el('path', { d: `M-700 ${y}` + [...Array(46)].map((_, k) => `q20 ${k % 2 ? 7 : -7} 40 0`).join(''), fill: 'none', stroke: '#DCCBA9', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, EXT);
cloud(EXT, 34, 392, 54, 18, 12); cloud(EXT, 300, 360, 46, -14, 10);
cloud(EXT, 96, 318, 36, 10, 14, 'prop-cloud-c'); cloud(EXT, 460, 330, 50, -12, 13, 'prop-cloud-b'); cloud(EXT, 640, 392, 40, 10, 15, 'prop-cloud-c'); // more sky, three shapes
const AR = { x: 30, y: 362, k: 340 / 320 }; // bld-ar drawn 340 wide: its top-left corner and scale. Its last step (bld-ar y 228) lands on
// world y 604, the square the trees and lamps stand on (at 345 it ended at 587, above the 596 ground line: it floated on the hills)
el('use', { href: '#bld-ar', x: AR.x, y: AR.y, width: 340, height: 255 }, EXT);
// the trees stand on the square, in front of the façade
A('prop-tree-pine', 14, 604, 92, {}, EXT); A('prop-tree', 382, 604, 84, {}, EXT);
const DOOR = { x0: AR.x + 148 * AR.k, x1: AR.x + 172 * AR.k, y0: AR.y + 160 * AR.k, y1: AR.y + 192 * AR.k };
// the doorway is the room's own colour, in shadow: the push ends on a frame of that shade, which warms up to the room's cream just before the cut
const glow = el('path', { d: `M${DOOR.x0} ${DOOR.y1}V${DOOR.y0 + 12 * AR.k}a${12 * AR.k} ${12 * AR.k} 0 0 1 ${24 * AR.k} 0V${DOOR.y1}Z`, fill: '#C9BCA3', opacity: 0 }, EXT);
const doorL = el('use', { href: '#bld-ar-door-l', x: DOOR.x0, y: DOOR.y0, width: 12 * AR.k, height: 32 * AR.k }, EXT);
const doorR = el('use', { href: '#bld-ar-door-r', x: DOOR.x0 + 12 * AR.k, y: DOOR.y0, width: 12 * AR.k, height: 32 * AR.k }, EXT);
// the light that spills out of the open door while the elected stream in (it pulses with the arrivals), and a ring at the last one
const doorHalo = el('ellipse', { cx: (DOOR.x0 + DOOR.x1) / 2, cy: DOOR.y1 - 14, rx: 20, ry: 17, fill: '#FFF6D8', opacity: 0 }, EXT);
const doorRing = el('ellipse', { cx: (DOOR.x0 + DOOR.x1) / 2, cy: DOOR.y1 - 10, rx: 10, ry: 8, fill: 'none', stroke: '#fff', 'stroke-width': 2.4, opacity: 0 }, EXT);
// after the stream: the open door keeps breathing light (SMIL inside; the timeline only fades its group in and out)
const doorBreath = el('g', { opacity: 0 }, EXT);
doorBreath.innerHTML = `<ellipse cx="${(DOOR.x0 + DOOR.x1) / 2}" cy="${DOOR.y1 - 14}" rx="19" ry="16" fill="#FFF6D8" opacity=".3"><animate attributeName="opacity" values=".22;.55;.22" dur="2.8s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/>` +
  `<animate attributeName="rx" values="17;22;17" dur="2.8s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/></ellipse>`;
gsap.set(doorHalo, { svgOrigin: `${(DOOR.x0 + DOOR.x1) / 2} ${DOOR.y1 - 14}` });
SETS.placeName(EXT, 'ASSEMBLEIA DA REPÚBLICA', 200, 632, { size: 11 });
// the elected stream: the 50 dots of the two cards (they ARE the card dots: same place, same size), plus 24 more from the rest
// of the country that come in from off the right edge; all land in the door. Arc peaks stay below world y 335 (under the caption).
const DOORC = { x: (DOOR.x0 + DOOR.x1) / 2, y: DOOR.y1 - 8 };
const FLY = [...CMP.flatMap(c => c.won.map((id, i) => ({ id, x: c.spots[i].x, y: c.spots[i].y, r: c.n < 5 ? 13 : 6.2, card: true }))),
  ...[...Array(24)].map((_, i) => ({ id: ORDER[(i * 3) % 5], x: 860 + rnd() * 80, y: 400 + rnd() * 150, r: 6.2 }))] // past a desktop's edge (x 430 was in view on PC: they blinked on)
  .map((d, i) => { const g = el('g', { opacity: 0 }, $('#flyD')); el('circle', { r: d.r, fill: PARTIES[d.id].color }, g); gsap.set(g, { x: d.x, y: d.y });
    return { ...d, g, peak: 338 + rnd() * 50, dx: (rnd() - .5) * 10 }; });
// the ALT labels and "you", the voter, at the end
const ALTPOS = seatLayout(ALT); partyLabels($('#labels'), ALTPOS, 'plabel2');
const YOU = person($('#youG'), 'char-cit-cheer', 116, null, 200, 562);
// the calendar for "every 4 years": a page that flips 1 → 4, drawn 1.45× so it holds the well
const CAL = $('#calG'), calIn = el('g', { transform: 'translate(200 556) scale(1.45) translate(-200 -548)' }, CAL);
A('prop-calendar', 200, 548, 52, {}, calIn);
const calPage = el('g', {}, calIn); el('use', { href: '#prop-calendar-page', x: 177, y: 512, width: 46, height: 32 }, calPage);
const calN = txt('1', { x: 200, y: 536, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: INK }, calPage);
const calL = txt('ANO', { x: 200, y: 561, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 800, fill: '#56625B', 'letter-spacing': 1.2 }, calIn);
gsap.set(calPage, { transformOrigin: '50% 0%' });
// the substitution: the party list beside "your" seat, the deputy who leaves and the next name who comes in
const SUB = $('#subG'), SL = { x: you.x + 12, y: you.y - 50, w: 70, h: 84 };
const subList = el('g', { opacity: 0 }, SUB);
// the empty seat while nobody sits in it: a dashed ring in the party colour
const gap = el('circle', { cx: you.x, cy: you.y, r: 6, fill: '#fff', 'fill-opacity': .6, stroke: MOINHO, 'stroke-width': 1.2, 'stroke-dasharray': '2 1.6', opacity: 0 }, SUB);
el('rect', { x: SL.x + 1.2, y: SL.y + 2, width: SL.w, height: SL.h, rx: 5, fill: INK, opacity: .1 }, subList);
el('rect', { x: SL.x, y: SL.y, width: SL.w, height: SL.h, rx: 5, fill: '#fff' }, subList);
el('rect', { x: SL.x, y: SL.y, width: SL.w, height: 4, rx: 2, fill: MOINHO }, subList);
txt('LISTA DO MOINHO', { x: SL.x + SL.w / 2, y: SL.y + 13, 'text-anchor': 'middle', 'font-size': 5.6, 'font-weight': 800, fill: '#56625B', 'letter-spacing': .5 }, subList);
const SROW = NAMES.slice(0, 5).map((n, k) => { const y = SL.y + 25 + k * 13.4, g = el('g', {}, subList);
  const hi = el('rect', { x: SL.x + 3, y: y - 6, width: SL.w - 6, height: 12, rx: 4, fill: MOINHO, opacity: 0 }, g);
  txt(k + 1, { x: SL.x + 8, y: y + 2.4, 'text-anchor': 'middle', 'font-size': 6.2, 'font-weight': 800, fill: '#56625B' }, g);
  const dot = el('circle', { cx: SL.x + 17, cy: y, r: 3.6, fill: MOINHO }, g);
  txt(n, { x: SL.x + 24, y: y + 2.4, 'font-size': 7, 'font-weight': 700, fill: INK }, g);
  const strike = el('path', { d: `M${SL.x + 22} ${y}h${n.length * 4.4 + 4}`, stroke: INK, 'stroke-width': 1.1, 'stroke-linecap': 'round' }, g);
  gsap.set(strike, { strokeDasharray: 40, strokeDashoffset: 40 });
  return { g, hi, dot, strike, y }; });
const faceOut = el('g', { opacity: 0 }, SUB), faceIn = el('g', { opacity: 0 }, SUB);
const faceOutIn = el('g', {}, el('g', { transform: `translate(${you.x} ${you.y})` }, faceOut)); // tween the inner group, never the translate
el('use', { href: '#fa0', x: -11, y: -11, width: 22, height: 22, style: `color:${MOINHO}` }, faceOutIn);
const faceInPos = el('g', {}, faceIn), faceInIn = el('g', {}, faceInPos);
el('use', { href: '#fb2', x: -11, y: -11, width: 22, height: 22, style: `color:${MOINHO}` }, faceInIn);
// smoothOrigin off: GSAP otherwise keeps an offset from re-parsing the origin mid-scale, and João landed 7 units off his seat
gsap.set([faceOutIn, faceInIn], { smoothOrigin: false, transformOrigin: '50% 100%' });

// cameras. Phone: the caption zone ends at stage y ≈ 150 (a 2-line caption + a 3-line small), so every framing keeps its top
// object below 160 and its focal point near stage y 420–440.
const ST = focus(SX(380), 541, 1.6, 467), CLOSE = focus(-1515, 466, 1.65, 430), WIDE = focus(SX(320), 500, 1, 470);
const MAPV = focus(MX + 32, MY + 222, 1.14, 428), JARV = focus(J0, 448, 1.25, 425), CMPV = focus(-420, CY0 + 150, 1.06, 450);
const ROOM = { x: 0, y: -118, s: 1 };
gsap.set(cam, ST);
gsap.set('#mesa', { opacity: 0 }); // the Mesa comes in once the camera has settled in the room (no label on the footer mid-pull)

/* ================================================================ SETS (Part 2's language): a light pool; the polling station lit by its
   window and lamps; the booth around the ballot; a sea chart under the map; the counting house (jars upstairs, the two círculos
   downstairs); Lisbon behind São Bento; the chamber's hall. Ink and white at low opacity, so each set takes its phase's colour.
   Ambient loops are SMIL (the engine pauses them while the page scrolls). ?classic=1 leaves every set out, to compare.
   The groups exist either way (the timeline fades them); only their contents are skipped. */
const CLASSIC = /[?&]classic=1/.test(location.search);
const SETC = el('g', { id: 'p1count', opacity: 0 }); $('#world').insertBefore(SETC, $('#s3')); // the counting house: shown by seg 3, gone in seg 4
const SETUP = el('g', {}, SETC), SETDN = el('g', {}, SETC); // upstairs leaves with its jars when the camera goes down a floor
const BOOTHSET = el('g', { id: 'p1booth' }); $('#bal').insertBefore(BOOTHSET, $('#balIn'));
// the booth (and the pencil lying on its ledge) shows with the close-up: it follows the room's dim
onTick(() => { const k = Math.min(1, (+gsap.getProperty('#dim', 'opacity') || 0) / .72).toFixed(3); BOOTHSET.setAttribute('opacity', k); $('#penG').setAttribute('opacity', k); });
if (!CLASSIC) {
  // the shared sets (sets.js): the hall, the arched window, Lisbon, the lamps; this part's own seed for what they scatter
  const { N, loop, bird } = SETS, srnd = SETS.rng(11); // its own seed: the story's rnd() sequence stays as it was
  SETS.defs(); SETS.pool();

  /* the polling station (in #s1back, after the wall: it fades with the room). The window (world x −1344…−1256, y 356–472) throws its
     light down across the dado onto the floorboards; the two pendant lamps (x −1700, −1300, shade bottom y 296) glow; dust in the air. */
  const PS = el('g', {}, B1);
  // light only (no new furniture): the window shows the sky (no light patch on the floor: it read as a glitch)); a ceiling
  // cornice runs across the top of a desktop's frame (y 318–336: the top there is y ≈ 322, measured; the sign's rod is at 342) with two pendant lamps on cords, clear of
  // the hanging sign (x −1713…−1432); each lamp's glow breathes.
  PS.innerHTML = `<rect x="-2600" y="290" width="2000" height="28" fill="${INK}" opacity=".035"/><rect x="-2600" y="318" width="2000" height="14" fill="${INK}" opacity=".08"/><rect x="-2600" y="332" width="2000" height="4" fill="#fff" opacity=".7"/>` +
    [[-1880, 0], [-1380, 1.9]].map(([x, b]) => `<path d="M${x} 336V350" stroke="${INK}" stroke-opacity=".4" stroke-width="1.4"/>` +
      `<ellipse cx="${x}" cy="374" rx="46" ry="40" fill="url(#set-lamp)" opacity=".5">${loop('opacity', '.36;.66;.36', 4.6, -b)}</ellipse>` +
      `<path d="M${x - 15} 365Q${x - 15} 350 ${x} 350Q${x + 15} 350 ${x + 15} 365Z" fill="#4F5B57"/><ellipse cx="${x}" cy="365" rx="9" ry="3.2" fill="#FFE7A0"/>`).join('');

  /* the booth around the close-up ballot (#bal units: the ballot ±70 × ±98 at scale 1.15). Its panel runs up off every screen, a warm
     lamp from above, a wooden ledge the ballot rests on, where the pencil lies (PEN). Shown with the dim (onTick above). */
  // PC sees about ±940 booth units at this camera: the panel and the ledge run past both screen edges (no stubs), the booth's curtain
  // hangs on the left (its folded edge at x −196, off the phone's ±135), and the pencil's cord is tied to an eyelet on the panel.
  SETS.booth(BOOTHSET); // the one booth (sets.js), the same as Part 2's

  /* the sea chart under the map (first in #s2: it fades with the map). A faint graticule, rows of waves out at sea (never on the land),
     a compass rose, two gulls. Map units: (MX + u, MY + v); the mainland is u 0–210, v 0–400. */
  const MS = el('g', {}); $('#s2').insertBefore(MS, $('#sea'));
  let m = '';
  for (let x = MX - 700; x <= MX + 700; x += 70) m += `<path d="M${x} ${MY - 400}V${MY + 900}" stroke="${INK}" stroke-opacity=".035" stroke-width="1"/>`;
  for (let y = MY - 400; y <= MY + 900; y += 70) m += `<path d="M${MX - 700} ${y}H${MX + 700}" stroke="${INK}" stroke-opacity=".035" stroke-width="1"/>`;
  for (let k = 0, n = 0; n < 44 && k < 400; k++) { const u = -640 + srnd() * 1280, v = -340 + srnd() * 1160;
    if (u > -175 && v < 440) continue; n++; // only out at sea: west of the land, islands and abroad frame, or south of the coast (Spain is land)
    m += `<path d="M${N(MX + u)} ${N(MY + v)}q4 -4 8 0t8 0" fill="none" stroke="#9DB8D3" stroke-width="1.5" stroke-linecap="round" opacity="${N(.35 + srnd() * .35, 2)}">` +
      `<animateTransform attributeName="transform" type="translate" values="0 0;3 -1.5;0 0" dur="${N(2.6 + srnd() * 2.4)}s" begin="-${N(srnd() * 3)}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/></path>`; }
  const CR = { x: MX + 300, y: MY + 520 }; // the compass rose, out at sea to the south-east (PC; a tall phone sees its top)
  m += `<g transform="translate(${CR.x} ${CR.y})"><circle r="30" fill="#fff" opacity=".5"/><circle r="30" fill="none" stroke="${INK}" stroke-opacity=".1" stroke-width="1.4"/><circle r="22" fill="none" stroke="${INK}" stroke-opacity=".07" stroke-width="1" stroke-dasharray="1.5 3"/>` +
    `<path d="M0 -26L5 -5L26 0L5 5L0 26L-5 5L-26 0L-5 -5Z" fill="${INK}" opacity=".1"/><path d="M0 -26L5 -5L0 0Z M26 0L5 5L0 0Z M0 26L-5 5L0 0Z M-26 0L-5 -5L0 0Z" fill="#fff" opacity=".8"/>` +
    `<path d="M0 -26L5 -5L0 0L-5 -5Z" fill="#C0675A" opacity=".5"/></g>`;
  // Spain: one land shape in ink at 4%, sharing Portugal's border (art.js PT, Minho mouth → Guadiana mouth), the Gulf of Cádiz to the
  // east, back along the Cantabrian and Galician coast. Its border line is drawn over the map (SPAIN_LINE, below).
  const ES_BORDER = [[-8.87, 41.87], [-8.65, 42.03], [-8.4, 42.08], [-8.2, 42.15], [-8.08, 41.98], [-7.9, 41.88], [-7.62, 41.86], [-7.42, 41.97], [-7.15, 41.98], [-6.95, 41.95],
    [-6.75, 41.98], [-6.55, 41.94], [-6.5, 41.68], [-6.22, 41.56], [-6.45, 41.32], [-6.68, 41.23], [-6.86, 41.05], [-6.8, 40.86], [-6.83, 40.6], [-6.8, 40.33],
    [-6.93, 40.02], [-7.03, 39.68], [-7.53, 39.66], [-7.32, 39.45], [-7.22, 39.15], [-7.05, 38.88], [-7.27, 38.45], [-7.05, 38.2], [-6.95, 38.0], [-7.28, 37.95],
    [-7.5, 37.6], [-7.42, 37.18]], ES_COAST = [[-7.0, 37.2], [-6.6, 37.05], [-6.35, 36.75], [-6.2, 36.45], [-5.7, 36.1], [-5.3, 36.2], [-4.4, 36.7], [-2.2, 36.75],
    [3.5, 36.9], [3.5, 46], [-1.4, 46], [-1.6, 43.4], [-3.8, 43.47], [-5.8, 43.6], [-7.7, 43.76], [-8.3, 43.5], [-8.95, 43.3], [-9.28, 42.9], [-8.95, 42.6], [-8.85, 42.15]];
  const esP = ([lo, la]) => `${N(MX + gx(lo))} ${N(MY + gy(la))}`;
  m += `<path d="M${[...ES_BORDER, ...ES_COAST].map(esP).join('L')}Z" fill="${INK}" opacity=".04" stroke="${INK}" stroke-opacity=".03" stroke-width="6" stroke-linejoin="round"/>`;
  SPAIN_LINE.innerHTML = `<path d="M${ES_BORDER.map(esP).join('L')}" fill="none" stroke="${INK}" stroke-opacity=".22" stroke-width="1.2" stroke-dasharray="2 4" stroke-linecap="round" stroke-linejoin="round"/>`;
  m += bird(MX - 800, MX + 700, MY - 10, 38, -6, 1.1) + bird(MX - 800, MX + 700, MY + 4, 38, -6.8, .9) + bird(MX - 800, MX + 700, MY + 640, 52, -30, 1);
  MS.innerHTML = m;

  /* the counting house: two storeys in one column at J0. Upstairs (the jars): a wall with windows either side, a counter the jars
     stand on (top y 548), the floor at 640–700. Downstairs (the two círculos, cards y 818–1020): a wall with windows, a floor at 1080
     where the Moinho person walks. A floor slab between (700–744), so the camera goes down a storey. Windows stay outside the phone's
     frame (phone sees J0 ± 160 upstairs, ± 190 downstairs); PC sees them both sides. */
  const UPW = [-690, -550, -410, -270, 270, 410, 550, 690].map(d => J0 + d), DNW = [-720, -580, -440, -300, 300, 440, 580, 720].map(d => J0 + d);
  let c = `<rect x="${J0 - 1200}" y="640" width="2400" height="60" fill="url(#set-floor)"/>` +
    `<rect x="${J0 - 1200}" y="112" width="2400" height="18" fill="${INK}" opacity=".05"/><rect x="${J0 - 1200}" y="130" width="2400" height="4" fill="${INK}" opacity=".04"/>` + // cornice
    `<rect x="${J0 - 1200}" y="560" width="2400" height="80" fill="${INK}" opacity=".03"/><rect x="${J0 - 1200}" y="558" width="2400" height="4" fill="${INK}" opacity=".05"/><rect x="${J0 - 1200}" y="636" width="2400" height="4" fill="${INK}" opacity=".08"/>`;
  for (let x = J0 - 1180; x < J0 + 1200; x += 44) c += `<rect x="${x}" y="570" width="30" height="58" rx="5" fill="${INK}" opacity=".022"/>`; // panelling
  UPW.slice(0, -1).forEach((x, k) => { if (k !== 3) c += `<rect x="${x + 58}" y="134" width="24" height="424" rx="4" fill="${INK}" opacity=".035"/>`; }); // pilasters (none behind the jars)
  // the counter under the jars: a top edge and a front, a little lighter than the panelling around it
  c += `<rect x="${J0 - 196}" y="548" width="392" height="92" rx="8" fill="#fff" opacity=".35"/><rect x="${J0 - 204}" y="544" width="408" height="9" rx="4.5" fill="${INK}" opacity=".1"/>` +
    `<rect x="${J0 - 186}" y="590" width="372" height="40" rx="6" fill="${INK}" opacity=".03"/>`;
  SETUP.innerHTML = c; c = ''; SETS.arches(SETUP, UPW, 30, 236, 474);
  // the slab between the storeys: one calm band (a phone sees it right under the círculos caption)
  c += `<rect x="${J0 - 1200}" y="700" width="2400" height="50" fill="${INK}" opacity=".055"/>`;
  // downstairs
  c += `<rect x="${J0 - 1200}" y="1080" width="2400" height="240" fill="url(#set-floor)"/>` +
    `<rect x="${J0 - 1200}" y="1010" width="2400" height="70" fill="${INK}" opacity=".03"/><rect x="${J0 - 1200}" y="1076" width="2400" height="4" fill="${INK}" opacity=".08"/>`;
  DNW.slice(0, -1).forEach((x, k) => { if (k !== 3) c += `<rect x="${x + 58}" y="754" width="24" height="256" rx="4" fill="${INK}" opacity=".035"/>`; });
  c += `<ellipse cx="${J0}" cy="1112" rx="230" ry="22" fill="${INK}" opacity=".045"/><ellipse cx="${J0}" cy="1112" rx="206" ry="15" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`; // a rug where the Moinho person walks
  SETDN.innerHTML = c; SETS.arches(SETDN, DNW, 30, 790, 1000);

  /* Lisbon behind São Bento (in #ext, right after its sky): a haze on the horizon, far hills with roofs, the 25 de Abril bridge far to
     the right, nearer hills, birds; two lamp posts on the square, one on each wing. Ground y 596; the building x 30–370. */
  const LX = el('g', {}); EXT.insertBefore(LX, EXT.children[1]);
  LX.innerHTML = SETS.far({ x0: -1300, x1: 1700, ground: 598, rnd: srnd, hills: [[560, 34, 2.2, .035], [584, 20, 5.3, .05]], bridge: { x: 660, deck: 544 },
    birds: [[-500, 1000, 250, 36, -4, 1.2], [-500, 1000, 264, 36, -4.7, 1], [-500, 1000, 242, 36, -5.3, .9], [-500, 1000, 300, 49, -22, 1.1]] });
  const lamps = el('g', {}); EXT.insertBefore(lamps, doorL); // in front of the building, behind its doors' glow
  lamps.innerHTML = [[58, 0], [342, 1.7], [-130, .7], [530, 2.4]].map(([x, b]) => SETS.lamp(x, 612, b)).join('');

  // the chamber's hall (world, behind the room): the same room in every part (sets.js). No people in it: in this part a dot is a seat.
  const H = SETS.hall($('#world'), $('#chamber'), { id: 'p1hall' });
  // the hall shows only with the room, never over São Bento's square
  onTick(() => { const ch = +gsap.getProperty('#chamber', 'opacity') || 0, ex = +gsap.getProperty('#ext', 'opacity') || 0; H.setAttribute('opacity', (ch * (1 - ex)).toFixed(3)); });
}

/* ================================================================ 1 · the vote */
seg(tl => {
  introOut(tl);
  phase(tl, 0, 0); // phase 0 from the first frame: the strip says "O teu voto" over the title card too
  // the room, booth, urn and table are already there at t=0, behind the intro: no fade, no pop. Scrubbed by scroll, a fade
  // or a staggered pop stopped half way (a washed-out room, a half-grown table, an overshot booth) read as flicker.
  cap(tl, 'Tudo começa no teu <span class="g">voto</span>.', .7, 2.9);
  walk(tl, citPos, citIn, BOOTH.x - 150, BOOTH.x, .7, 1.2);
  pose(tl, cit, 'char-cit-think', 2.0); // she reads the ballot…
  rest(tl, 2.45); // step 1: in the booth, thinking
  // …and it grows out of her hands into a close-up (its move ends with the camera's); the room dims behind it
  const c = 2.5;
  pose(tl, cit, 'char-cit-vote', c); tl.set(xPatch, { opacity: 1 }, c);
  tl.fromTo('#dim', { opacity: 0 }, { opacity: .72, duration: .6, immediateRender: false }, c + .1)
    .fromTo(cam, { ...ST }, { ...CLOSE, duration: 1, ease: 'power2.inOut', immediateRender: false }, c)
    .fromTo(BI, { x: -10, y: CIT.hands - 452, rotation: -10 }, { x: 0, y: 0, rotation: -2, duration: 1, ease: 'power2.inOut', immediateRender: false }, c)
    .fromTo(BI, { scale: .07 }, { scale: 1.15, duration: 1, ease: 'power3.out', immediateRender: false }, c)
    .fromTo(BI, { opacity: 0 }, { opacity: 1, duration: .15, immediateRender: false }, c + .02);
  // the pencil lifts off the ledge on its string, writes the X with its tip (two strokes), and lies back down
  const t = c + 1.0, P0 = { x: -62, y: 83.5, r: -92 }, PA = { x: 33, y: yX - 4 }, PB = { x: 41, y: yX + 4 }, PC = { x: 41, y: yX - 4 }, PD = { x: 33, y: yX + 4 };
  tl.fromTo(PEN, { ...P0 }, { ...PA, r: 28, duration: .5, ease: 'power2.inOut', immediateRender: false }, t + .05)
    .fromTo(PEN, { ...PA }, { ...PB, duration: .35, ease: 'none', immediateRender: false }, t + .55).fromTo(x1, { strokeDashoffset: 12 }, { strokeDashoffset: 0, duration: .35, ease: 'none', immediateRender: false }, t + .55)
    .fromTo(PEN, { ...PB }, { ...PC, duration: .2, ease: 'power2.inOut', immediateRender: false }, t + .92)
    .fromTo(PEN, { ...PC }, { ...PD, duration: .35, ease: 'none', immediateRender: false }, t + 1.14).fromTo(x2, { strokeDashoffset: 12 }, { strokeDashoffset: 0, duration: .35, ease: 'none', immediateRender: false }, t + 1.14)
    .fromTo(PEN, { ...PD, r: 28 }, { ...P0, duration: .6, ease: 'power2.inOut', immediateRender: false }, t + 1.55)
    .fromTo(rowHi, { opacity: 0 }, { opacity: .16, duration: .3, immediateRender: false }, t + 1.5)
    .set(xPatch, { opacity: 0 }, t + 1.5); // the X now exists: her own ballot may show it
  // party, not person: the ballot slides left, the Moinho list unrolls to its right
  // (u waits for the pencil to lie down: step 2 rests on the X drawn, pencil on the ledge)
  const u = c + 3.3; rest(tl, u - .05);
  cap(tl, 'Votas num <span class="g">partido</span>, não numa pessoa.<small>Cada partido leva uma lista de nomes, por ordem. Partidos também podem concorrer <b>juntos</b>, numa coligação.' + F('lista') + '</small>', u, 3.6);
  tl.to(BI, { x: -30, scale: 1.0, rotation: -4, duration: .7, ease: 'power2.inOut' }, u)
    .fromTo(linkP, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, u + .5)
    .fromTo(clipR, { attr: { height: 0 } }, { attr: { height: LIST.h + 8 }, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, u + .6)
    .fromTo(roll, { y: 0 }, { y: LIST.h, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, u + .6)
    .fromTo(roll, { opacity: 0 }, { opacity: 1, duration: .15, immediateRender: false }, u + .6);
  // roll it back, fold the ballot into her hands, back to the room
  const f = u + 3.2; rest(tl, f - .05); // step 3: the list open beside the ballot
  tl.to(clipR, { attr: { height: 0 }, duration: .5, ease: 'power2.in' }, f).to(linkP, { opacity: 0, duration: .3 }, f)
    .to(roll, { y: 0, duration: .5, ease: 'power2.in' }, f).to(roll, { opacity: 0, duration: .15 }, f + .5)
    .to(BI, { x: -10, y: CIT.hands - 452, rotation: -10, scale: .07, duration: .9, ease: 'power2.inOut' }, f + .2)
    .to(BI, { opacity: 0, duration: .08 }, f + 1.05)
    .to('#dim', { opacity: 0, duration: .6 }, f + .5);
  pose(tl, cit, 'char-cit-fold', f + 1.1);
  camTo(tl, ST, f + .4, 1.1);
  // she walks to the urn, lifts her arm and tosses the ballot through the slot
  const w = f + 1.7;
  cap(tl, 'Dobras o boletim e pões na <span class="g">urna</span>.', f + .1, 3.4); // from the fold: the sentence is the whole step
  walk(tl, citPos, citIn, BOOTH.x, URN.x - 30, w, 1.2);
  const d = w + 1.6, hx = URN.x - 30 + (61.4 - 32) * .625, hy = CIT.feet - 70 + 66.6 * .625; // the raised hand
  pose(tl, cit, 'char-cit-drop', d); tl.set(myFold, { opacity: 1 }, d + .05);
  arc(tl, myFold, hx, hy, URN.x, URN.slot, hy - 26, d + .05, .55);
  tl.fromTo(myFold, { rotation: 0 }, { rotation: 90, duration: .55, ease: 'power2.in', immediateRender: false }, d + .05)
    .set(myFold, { opacity: 0 }, d + .6).set(PILE[0], { opacity: 1 }, d + .6)
    .fromTo('#urnG', { scaleY: 1, scaleX: 1 }, { scaleY: .92, scaleX: 1.05, duration: .12, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, d + .6);
  pose(tl, cit, 'char-cit-cheer', d + .9);
  hop(tl, citIn, d + .9, 9);
  // …and millions: the camera pulls back, she steps aside and claps, the queue walks in and tosses theirs one by one
  const m = d + 2.4; rest(tl, m - .25); // step 4: the ballot in the urn, she cheers
  cap(tl, 'E com os votos de <span class="g">milhões</span> de pessoas…', m, 4.4);
  camTo(tl, WIDE, m - .2, 1.6);
  tl.fromTo(CLOCK, { opacity: 0 }, { opacity: 1, duration: .4, immediateRender: false }, m + .3);
  walk(tl, citPos, citIn, URN.x - 30, SX(498), m, 1);
  pose(tl, cit, 'char-cit-clap', m + 1.3);
  QUEUE.forEach((q, k) => walk(tl, q.g, q.inner, q.x - 260, q.x, m + .1 + k * .25, 1.5));
  QUEUE.forEach((q, k) => { const at = m + 2 + k * .7, b = QFOLD[k];
    pose(tl, q.u, `char-voter-${q.v}`, at); tl.set(b, { opacity: 1 }, at);
    arc(tl, b, q.x, q.hands, URN.x, URN.slot, 446 - k * 8, at, .8);
    tl.fromTo(b, { rotation: 0 }, { rotation: 200 + k * 30, duration: .8, ease: 'none', immediateRender: false }, at)
      .set(b, { opacity: 0 }, at + .8).set(PILE.slice(1 + k * 3, 4 + k * 3), { opacity: 1 }, at + .8)
      .fromTo('#urnG', { scaleY: 1, scaleX: 1 }, { scaleY: .93, scaleX: 1.04, duration: .1, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, at + .8);
    land(tl, q.inner, at + .05); });
  tl.to({}, { duration: .4 }, m + 4.3);
});

/* ================================================================ 2 · 22 constituencies */
seg(tl => {
  const a = phase(tl, 1, .2, { x: 200, y: 470 });
  // the urn lifts off its table, flies to the map and becomes Lisboa; the camera follows it a beat later
  camTo(tl, MAPV, .4, 2.2);
  tl.fromTo('#s2', { opacity: 0 }, { opacity: 1, duration: .5, immediateRender: false }, .4).fromTo(['#s1floor', '#s1back', '#booth', '#queue', '#urnTable', '#citFront'], { opacity: 1 }, { opacity: 0, duration: .5, immediateRender: false }, .3);
  tl.fromTo('#urnPos', { x: URN.x }, { x: LISBOA.x, duration: 1.6, ease: 'power2.inOut', immediateRender: false }, .2)
    .fromTo('#urnG', { y: 0 }, { y: -140, duration: .8, ease: 'power1.out', immediateRender: false }, .2)
    .fromTo('#urnG', { y: -140 }, { y: LISBOA.y - 545, duration: .8, ease: 'power2.in', immediateRender: false }, 1)
    .fromTo('#urnG', { scale: 1 }, { scale: .55, duration: 1.6, ease: 'power1.in', immediateRender: false }, .2);
  tl.to('#urnG', { opacity: 0, duration: .15 }, 1.8);
  pop(tl, LISBOA.inner, 1.75);
  // the other 21 pop in from north to south, a wave down the country, then the two abroad
  const others = BUB.filter(b => b !== LISBOA).sort((p, q) => p.y - q.y);
  pop(tl, others.map(b => b.inner), a + .3, { d: .45, stagger: { amount: 1.8 } });
  cap(tl, 'Portugal está dividido em <span class="g">22 círculos</span>.<small>Cada um elege os seus deputados.' + F('mapa') + '</small>', a, 3.4);
  // Lisboa, Porto: big. Portalegre: tiny. (ink highlights)
  const h = a + 3.6, hi = [LISBOA, bub('Porto')], pt = bub('Portalegre');
  rest(tl, h + .3); // the map, all 22 in place
  cap(tl, 'Lisboa elege <span class="g">48</span>. Portalegre, só <span class="g">2</span>.<small>Mais eleitores, mais lugares.' + F('mapa') + '</small>', h + .35, 3.4);
  rest(tl, h + 2.1); // the three highlighted
  hi.forEach((b, k) => tl.to(b.disc, { attr: { fill: INK }, duration: .3 }, h + .4 + k * .3).to(b.num, { attr: { fill: '#fff' }, duration: .3 }, h + .4 + k * .3)
    .fromTo(b.inner, { scale: 1 }, { scale: 1.18, duration: .4, ease: 'back.out(2.4)', immediateRender: false }, h + .4 + k * .3));
  tl.to(pt.disc, { attr: { fill: INK }, duration: .3 }, h + 1.5).to(pt.num, { attr: { fill: '#fff' }, duration: .3 }, h + 1.5)
    .fromTo(ptRing, { attr: { r: pt.r }, opacity: 0 }, { attr: { r: pt.r + 7 }, opacity: 1, duration: .45, ease: 'back.out(2.4)', immediateRender: false }, h + 1.5)
    .to(ptRing, { opacity: 0, duration: .3 }, h + 3.6);
  // the ring would cut through "Portalegre": the label steps out while it shows
  tl.fromTo(pt.lab, { attr: { x: pt.r + 4 } }, { attr: { x: pt.r + 12 }, duration: .35, ease: 'back.out(2)', immediateRender: false }, h + 1.5)
    .fromTo(pt.lab, { attr: { x: pt.r + 12 } }, { attr: { x: pt.r + 4 }, duration: .3, ease: 'power2.inOut', immediateRender: false }, h + 3.6);
  const o = h + 3.6;
  [...hi, pt].forEach(b => tl.to(b.disc, { attr: { fill: '#fff' }, duration: .3 }, o).to(b.num, { attr: { fill: INK }, duration: .3 }, o).to(b.inner, { scale: 1, duration: .3 }, o));
  // abroad (step 8 only): the dashed frame draws in, two planes leave Lisboa and park nose-in beside the two abroad círculos,
  // which go ink like Lisboa and Porto as each lands. Everything stays up for the rest; the map leaves with #s2 in the next segment.
  cap(tl, 'Quem vive fora também vota.<small>Dois círculos: Europa e Fora da Europa.</small>', o + .2, 3.4);
  tl.fromTo(abroadBox, { opacity: 0 }, { opacity: 1, duration: .4, immediateRender: false }, o + .35);
  PLANES.forEach((p, k) => { const at = o + .8 + k * .7, b = p.b, px = b.x + b.r + 18, py = b.y - 1;
    tl.fromTo(p.g, { opacity: 0 }, { opacity: 1, duration: .15, ease: 'none', immediateRender: false }, at); // out of Lisboa's bubble, not switched on
    arc(tl, p.g, LISBOA.x - 20, LISBOA.y - 6, px, py, Math.min(LISBOA.y, b.y) - 34, at, 1);
    tl.fromTo(b.disc, { attr: { fill: '#fff' } }, { attr: { fill: INK }, duration: .3, immediateRender: false }, at + .95)
      .fromTo(b.num, { attr: { fill: INK } }, { attr: { fill: '#fff' }, duration: .3, immediateRender: false }, at + .95)
      .fromTo(b.inner, { scale: 1 }, { scale: 1.18, duration: .4, ease: 'back.out(2.4)', immediateRender: false }, at + .95); });
  tl.to({}, { duration: .3 }, o + 3.6);
});

/* ================================================================ 3 · votes become seats */
seg(tl => {
  const a = phase(tl, 2, 0, { x: 380, y: 420 });
  // cross-scene fades are fromTo: tweens this early in a phase segment get initialised at page load, and a .to would
  // record the load-time opacity (0) as its start, so scrolling back left the map invisible
  tl.fromTo('#s2', { opacity: 1 }, { opacity: 0, duration: .5, immediateRender: false }, .2);
  camTo(tl, JARV, .3, 1.6);
  tl.set('#s3', { opacity: 1 }, .3).fromTo(SETC, { opacity: 0 }, { opacity: 1, duration: .7, ease: 'power1.inOut', immediateRender: false }, .3);
  // the jars pop during the pan (no empty frame), then her ballot drops into Moinho's jar
  tl.fromTo(['#slots', ...JAR.map(j => j.g)], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .55, ease: 'power2.out', stagger: .1, immediateRender: false }, .5);
  // the ballots leave from where Lisboa was on the map (they fade in: at x −650 they are in view on PC and would blink on),
  // one every .12; each jar gives a little as one lands (same-jar landings are ≥ .24 apart, the squash's whole length)
  BALS.forEach((b, i) => { const at = 1.0 + i * .12, d = 1.15, hit = at + d;
    tl.fromTo(b.g, { opacity: 0 }, { opacity: 1, duration: .2, ease: 'none', immediateRender: false }, at);
    arc(tl, b.g, LISBOA.x + b.dx, LISBOA.y, b.j.x + b.dx * .6, b.j.top + 8, b.pk, at, d);
    tl.fromTo(b.g, { rotation: -20 }, { rotation: b.r, duration: d, ease: 'none', immediateRender: false }, at)
      .fromTo(b.g, { opacity: 1 }, { opacity: 0, duration: .12, immediateRender: false }, hit)
      .fromTo(b.j.g, { scaleY: 1, scaleX: 1 }, { scaleY: .96, scaleX: 1.025, transformOrigin: '50% 100%', duration: .1, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, hit); });
  cap(tl, 'Num círculo com <span class="g">5 lugares</span>…<small>…os votos de cada partido enchem o seu frasco.</small>', a, 3.4);
  JAR.forEach((j, k) => tl.fromTo(j, { L: 0 }, { L: j.v / 10000, duration: 1.4, ease: 'power2.inOut', immediateRender: false }, a + .9 + k * .35));
  // blank and spoiled: two papers drop in from the sides, can't go in any jar, and land in the tray
  const b = a + 3.6; rest(tl, b - .05); // the jars filled
  cap(tl, 'Votos <span class="g">brancos e nulos</span> não elegem ninguém.<small>Branco: sem cruz. Nulo: mal preenchido (duas cruzes, desenhos). Ficam fora dos frascos.' + F('brancos') + '</small>', b, 3.6);
  tl.fromTo([TR, TF], { opacity: 0 }, { opacity: 1, duration: .4, immediateRender: false }, b + .3);
  tl.fromTo([TR, TF], { scale: 0, svgOrigin: `${TRAY.x} ${TRAY.y + 17}` }, { scale: 1, duration: .5, ease: 'back.out(1.8)', immediateRender: false }, b + .3); // one origin for back and front
  NULLS.forEach((n, k) => { const at = b + .9 + k * .7;
    tl.set(n.g, { opacity: 1 }, at); pop(tl, n.inner, at, { d: .4 });
    arc(tl, n.g, n.x0, 452, n.land, TRAY.y - 6, 420, at + .4, .9);
    tl.fromTo(n.inner, { rotation: k ? 30 : -30 }, { rotation: k ? -6 : 8, duration: .9, ease: 'power2.inOut', immediateRender: false }, at + .4);
    land(tl, n.inner, at + 1.3); });
  // turnout: fewer votes lower every jar, and the circle still has its 5 seats (they bounce: still here)
  const n = b + 3.8; rest(tl, n - .05); // both papers in the tray
  cap(tl, 'Os lugares não dependem de quantos votam: <span class="g">são sempre 230</span>.<small>' + F('sempre').trim() + '</small>', n, 2.8);
  tl.fromTo(SLOT.map(s => s.g), { y: 0 }, { y: -9, duration: .22, ease: 'power2.out', stagger: { amount: .5, yoyo: true, repeat: 1 }, immediateRender: false }, n + .5)
    .fromTo(slotLab, { scale: 1 }, { scale: 1.12, transformOrigin: '50% 50%', duration: .2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, n + 1.1);
  // d'Hondt
  const s0 = n + 2.6; rest(tl, s0 - .05); // the five seats, still there
  tl.fromTo(waterG, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, s0 + .3).fromTo(WL, { y: levelY(JAR[0], 1) }, { y: levelY(JAR[0], 1), duration: .01, immediateRender: false }, s0 + .3);
  cap(tl, 'Cada lugar vai para o frasco <span class="g">mais cheio</span>.<small>Quem ganha um lugar passa a contar metade. Depois um terço, um quarto…</small>', s0, 5.4);
  const k = JAR.map(() => 1), lv = JAR.map(j => j.v / 10000); let prevBest = 1;
  // two steps: the first seat shows the rule (jump, ÷2), the reader rests on it; the other four play it out
  const seatAt = s => s0 + .8 + s * .85 + (s ? .8 : 0); rest(tl, seatAt(1) - .05);
  HONDT.forEach((ji, s) => { const at = seatAt(s), j = JAR[ji], J = JUMP[s]; k[ji]++;
    const before = lv[ji]; lv[ji] = j.v / k[ji] / 10000; const best = Math.max(...lv);
    // anticipation: the winning jar crouches; then the dot jumps out on an arc and lands in the free seat (peak stays under the caption)
    tl.fromTo(j.g, { scaleY: 1, scaleX: 1 }, { scaleY: .94, scaleX: 1.04, transformOrigin: '50% 100%', duration: .15, ease: 'power2.in', yoyo: true, repeat: 1, immediateRender: false }, at)
      .set(J.g, { opacity: 1 }, at + .25);
    arc(tl, J.g, j.x, levelY(j, before), J.slot.x, J.slot.y, Math.max(311, Math.min(levelY(j, before), J.slot.y) - 30), at + .25, .7);
    tl.fromTo(J.inner, { scaleX: .8, scaleY: 1.25 }, { scaleX: 1, scaleY: 1, duration: .3, immediateRender: false }, at + .25)
      .fromTo(J.inner, { scaleX: 1.3, scaleY: .75 }, { scaleX: 1, scaleY: 1, duration: .35, ease: 'back.out(2)', immediateRender: false }, at + .95);
    ripple(tl, J.ring, at + .95);
    tl
      .fromTo(j, { L: before }, { L: lv[ji], duration: .5, ease: 'power2.inOut', immediateRender: false }, at + .55)
      .fromTo(WL, { y: levelY(JAR[0], prevBest) }, { y: levelY(JAR[0], best), duration: .5, ease: 'power2.inOut', immediateRender: false }, at + .55)
      .set(j.div, { textContent: '÷' + k[ji] }, at + .55)
      .fromTo(j.tagG, { opacity: k[ji] === 2 ? 0 : 1 }, { opacity: 1, duration: .1, immediateRender: false }, at + .55)
      .fromTo(j.tag, { scale: .4 }, { scale: 1, duration: .4, ease: 'back.out(2.4)', transformOrigin: '50% 50%', immediateRender: false }, at + .55);
    prevBest = best; });
  // the guess: a Sobreiro person pops up on its jar's lid and looks hopefully at the seats; the jar wobbles
  const g = seatAt(4) + 1.65, sobG = SOB.pos.parentNode; rest(tl, g - .05); // five seats taken
  tl.to(waterG, { opacity: 0, duration: .3 }, g);
  cap(tl, '<span class="g">Adivinha:</span> com 15%, quantos lugares tem o Sobreiro?', g, 1.8);
  show(tl, sobG, g + .1, .1); pop(tl, SOB.inner, g + .1, { origin: '50% 100%', ease: 'back.out(1.8)' });
  pose(tl, SOB.u, 'char-p-look', g + .3); tl.set(SOB.flip, { attr: { transform: 'scale(-1 1)' } }, g + .3); // look left, at the seats
  tl.fromTo(JAR[2].g, { rotation: 0 }, { rotation: 4, transformOrigin: '50% 100%', duration: .18, ease: 'sine.inOut', yoyo: true, repeat: 5, immediateRender: false }, g + .5);
  // "Zero." sad; then a sixth seat appears, "wow", and it hops into it: with one more seat, it would have got in
  const z = g + 2.1; rest(tl, z - .05); // the guess: the reader answers before the next action
  cap(tl, '<span class="g">Zero.</span><small>Com mais um lugar no círculo, já entrava. Chama&#8209;se método de Hondt.' + F('hondt') + '</small>', z, 4.2);
  pose(tl, SOB.u, 'char-p-sad', z + .1); tl.set(SOB.flip, { attr: { transform: '' } }, z + .1);
  tl.fromTo(SOB.inner, { scaleY: 1 }, { scaleY: .92, transformOrigin: '50% 100%', duration: .3, ease: 'power2.inOut', immediateRender: false }, z + .1)
    .fromTo(SOB.inner, { scaleY: .92 }, { scaleY: 1, duration: .3, ease: 'power2.inOut', immediateRender: false }, z + 1.5);
  show(tl, slot6, z + 1.5); pop(tl, slot6, z + 1.5);
  pose(tl, SOB.u, 'char-p-wow', z + 1.7);
  hop(tl, SOB.inner, z + 2.2, 0); // the crouch before the jump
  arc(tl, SOB.pos, JAR[2].x, JAR[2].top + 8, S6.x, S6.y + 10, 300, z + 2.37, .7);
  tl.fromTo(SOB.u, { scale: 1 }, { scale: .74, transformOrigin: '50% 100%', duration: .7, ease: 'power2.inOut', immediateRender: false }, z + 2.37);
  land(tl, SOB.inner, z + 3.07); ripple(tl, S6RING, z + 3.05, 32);
  pose(tl, SOB.u, 'char-p-clap', z + 3.1);
  tl.to({}, { duration: .3 }, z + 4.4);
});

/* ================================================================ 3b · your vote only counts in your círculo */
seg(tl => {
  camTo(tl, CMPV, .1, 1.6);
  tl.fromTo('#s3', { opacity: 1 }, { opacity: 0, duration: .35, ease: 'power2.in', immediateRender: false }, .1).fromTo(SETUP, { opacity: 1 }, { opacity: 0, duration: .6, immediateRender: false }, .2).set('#s3b', { opacity: 1 }, .3); // the jars leave before the pan carries them under the caption
  cap(tl, 'O teu voto só conta no <span class="g">teu círculo</span>.<small>Cada círculo reparte os seus lugares, só com os seus votos.' + F('circulo') + '</small>', .6, 3.4);
  pop(tl, PTG.g, .45, { ease: 'back.out(1.8)' }); pop(tl, LXA.g, .8, { ease: 'back.out(1.8)' }); // during the pan: no empty frame
  const moG = MO.pos.parentNode; show(tl, moG, 1.6, .1); pop(tl, MO.inner, 1.6, { origin: '50% 100%', ease: 'back.out(1.8)' });
  // Portalegre: 2 seats, both to the two biggest parties; Moinho gets 0 (and is sad)
  const p = 4.2; rest(tl, p - .05); // the two cards, the Moinho person under Portalegre
  cap(tl, 'Em Portalegre há <span class="g">2 lugares</span>.<small>Com 12% dos votos, o Moinho não elege ninguém.</small>', p, 3.8);
  tl.to(LXA.g, { opacity: .3, duration: .4 }, p + .2);
  pop(tl, PTG.dots, p + .6, { stagger: .5 });
  tl.fromTo(PTG.res, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, p + 1.6);
  pop(tl, PTG.res, p + 1.6, { d: .45, origin: '0% 50%', ease: 'back.out(1.8)' });
  pose(tl, MO.u, 'char-p-sad', p + 1.9);
  tl.fromTo(MO.inner, { scaleY: 1 }, { scaleY: .92, transformOrigin: '50% 100%', duration: .3, ease: 'power2.inOut', immediateRender: false }, p + 1.9);
  // Lisboa: 48 seats, the same 12% now elects some; the Moinho person walks over and claps
  const l = p + 4.0; rest(tl, l - .05); // Portalegre: 0 for Moinho, sad
  cap(tl, `Em Lisboa há <span class="g">48</span>.<small>Com os mesmos 12%, o Moinho elege ${LXA.m}.</small>`, l, 4.0);
  tl.to(LXA.g, { opacity: 1, duration: .4 }, l + .2).to(PTG.g, { opacity: .3, duration: .4 }, l + .2);
  pose(tl, MO.u, 'char-p', l + .2);
  tl.fromTo(MO.inner, { scaleY: .92 }, { scaleY: 1, duration: .2, immediateRender: false }, l + .2);
  walk(tl, MO.pos, MO.inner, PTG.x, LXA.x, l + .4, 1.3);
  pop(tl, LXA.dots, l + .6, { d: .35, stagger: { amount: 1.6 } });
  tl.fromTo(LXA.rings, { opacity: 0 }, { opacity: 1, duration: .3, stagger: .1, immediateRender: false }, l + 2.3)
    .fromTo(LXA.res, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, l + 2.5);
  pop(tl, LXA.res, l + 2.5, { d: .45, origin: '0% 50%', ease: 'back.out(1.8)' });
  pose(tl, MO.u, 'char-p-clap', l + 2.6);
  tl.to(PTG.g, { opacity: 1, duration: .4 }, l + 3.8);
  tl.to({}, { duration: .3 }, l + 4.1);
});

/* ================================================================ 4 · into the Assembleia */
seg(tl => {
  const a = phase(tl, 3, 0, { x: 380, y: 360 });
  tl.fromTo('#ext', { opacity: 0 }, { opacity: 1, duration: .6, immediateRender: false }, .3);
  camTo(tl, focus(200, 478, 1.1, 440), .3, 2.6);
  // the card dots themselves fly (FLY sits on them: same spots, same size), the cards fade from under them, the leaves open
  // each card stays until its own dots have lifted off it, then settles away (it used to vanish at once, and the Lisboa dots took off
  // from bare background): Portalegre's 2 go first, Lisboa's 48 lift in turn until about 1.3
  tl.set(CMP.map(c => c.seats), { opacity: 0 }, .3).set(FLY.filter(d => d.card).map(d => d.g), { opacity: 1 }, .3)
    .fromTo(MO.pos.parentNode, { opacity: 1 }, { opacity: 0, duration: .35, immediateRender: false }, .35)
    .fromTo(PTG.g, { opacity: 1, scale: 1 }, { opacity: 0, scale: .94, duration: .45, ease: 'power2.in', immediateRender: false }, .55)
    .fromTo(LXA.g, { opacity: 1, scale: 1 }, { opacity: 0, scale: .94, duration: .45, ease: 'power2.in', immediateRender: false }, 1.15)
    .fromTo('#s3b', { opacity: 1 }, { opacity: 0, duration: .2, immediateRender: false }, 1.6)
    .fromTo(SETC, { opacity: 1 }, { opacity: 0, duration: 1.1, immediateRender: false }, .45); // the counting house leaves with the cards
  FLY.forEach((d, i) => { const at = .3 + (d.card ? i * .02 : .9 + (i - 50) * .05), dur = 2.2;
    if (!d.card) tl.fromTo(d.g, { opacity: 0 }, { opacity: 1, duration: .3, ease: 'none', immediateRender: false }, at); // far off the right edge, and fading in all the same
    arc(tl, d.g, d.x, d.y, DOORC.x + d.dx, DOORC.y, d.peak, at, dur);
    tl.fromTo(d.g, { scale: 1 }, { scale: .5, duration: dur, ease: 'power1.in', immediateRender: false }, at).set(d.g, { opacity: 0 }, at + dur); });
  tl.fromTo(doorL, { scaleX: 1 }, { scaleX: .15, transformOrigin: '0% 50%', duration: .8, ease: 'power2.inOut', immediateRender: false }, 1.6)
    .fromTo(doorR, { scaleX: 1 }, { scaleX: .15, transformOrigin: '100% 50%', duration: .8, ease: 'power2.inOut', immediateRender: false }, 1.6)
    .fromTo(glow, { opacity: 0 }, { opacity: 1, duration: .6, immediateRender: false }, 1.7)
    // each wave of arrivals: the door breathes light (8 halves: it ends dark, before the push into it)
    .fromTo(doorHalo, { opacity: 0, scale: .7 }, { opacity: .6, scale: 1.15, duration: .26, ease: 'sine.inOut', yoyo: true, repeat: 7, immediateRender: false }, 2.45)
    .fromTo(doorRing, { attr: { rx: 10, ry: 8 }, opacity: .8 }, { attr: { rx: 46, ry: 34 }, opacity: 0, duration: .6, ease: 'power2.out', immediateRender: false }, 3.95); // with the last arrivals (the last lands at 4.55)
  cap(tl, 'Os eleitos de todo o país…<small>…vão para a Assembleia da República.</small>', a, 3.6);
  // push into the door's light (the room's own colour) to scale 10: the outside dissolves into that colour, then cut to the room
  tl.fromTo(doorBreath, { opacity: 0 }, { opacity: 1, duration: .35, immediateRender: false }, 4.15).fromTo(doorBreath, { opacity: 1 }, { opacity: 0, duration: .4, immediateRender: false }, 5.0); // breathing at the rest, gone before the doorway warms
  rest(tl, 4.57); // São Bento, every elected dot through its door (the push's power2.in has barely moved by then)
  camTo(tl, focus(DOORC.x, DOOR.y0 + 18 * AR.k, 10, 420), 4.5, 1.5, 'power2.in');
  tl.fromTo(glow, { attr: { fill: '#C9BCA3' } }, { attr: { fill: '#F6F0E4' }, duration: .45, ease: 'none', immediateRender: false }, 5.5);
  tl.fromTo('#ext', { opacity: 1 }, { opacity: 0, duration: .4, ease: 'power2.in', immediateRender: false }, 5.7);
  tl.set(cam, { ...focus(200, 470, 1.9, 400) }, 6.05).fromTo('#chamber', { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, 6.05);
  camTo(tl, ROOM, 6.05, 2.0);
  tl.fromTo('#mesa', { opacity: 0 }, { opacity: 1, duration: .4, immediateRender: false }, 7.9);
  // the 230 take their seats from the front rows while the camera pulls back, a counter in the well keeps score
  const C = { n: 0 }; onTick(() => { $('#count').textContent = Math.round(C.n); });
  $('#chamber').insertBefore($('#countG'), $('#seats')); // behind the seats: the stream flies over the number, not through it
  const front = [...SEAT].sort((p, q) => p.row - q.row || q.a - p.a);
  // they came in through São Bento's door: here they come in through the room's, behind us (the bottom of the frame), and fountain
  // up into their seats front rows first (y leads x: a fountain arc). The counter counts them as they land.
  const r = 6.2, SRC = { x: 200, y: 780 }, SPR = { amount: 1.8 }, fsr = front.map(s => s.f);
  tl.fromTo(fsr, { opacity: 0 }, { opacity: 1, duration: .12, ease: 'none', stagger: SPR, immediateRender: false }, r)
    .fromTo(fsr, { x: i => SRC.x - front[i].x, scale: .3 }, { x: 0, scale: 1, duration: .8, ease: 'power1.inOut', stagger: SPR, immediateRender: false }, r)
    .fromTo(fsr, { y: i => SRC.y - front[i].y }, { y: 0, duration: .8, ease: 'power3.out', stagger: SPR, immediateRender: false }, r)
    .fromTo('#countG', { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, r).fromTo(C, { n: 0 }, { n: 230, duration: 1.8, ease: 'none', immediateRender: false }, r + .7)
    .fromTo('#count', { scale: 1 }, { scale: 1.25, transformOrigin: '50% 50%', duration: .2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, r + 2.5)
    .to('.plabel', { opacity: 1, duration: .4, stagger: .12 }, r + 2.5)
    .to('#par', { y: -6, duration: .15, yoyo: true, repeat: 3 }, r + 2.7);
  cap(tl, '<span class="g">230</span> deputados.<small>Cada cor, um partido.' + F('maioria') + '</small>', r, 3.6);
  rest(tl, r + 3.75); // the room full, 230 on the counter
  tl.to('#countG', { opacity: 0, duration: .3 }, r + 3.8);
  // 116: everything dims hard, then the first 116 seats (every party: no one is favoured) light as one block, a ripple from the
  // front row back (each row opens from its middle out). The counter counts the lit dots, under DEPUTADOS; MAIORIA only at 116.
  const mj = r + 4.0, fs = front.map(s => s.f), maj = front.slice(0, 116), DIM = .1, ROWT = .42;
  const lightAt = s => s.row * ROWT + Math.abs(s.a - Math.PI / 2) / (Math.PI / 2) * .3; // seconds after the sweep starts
  const sw = mj + 1.0, full = sw + Math.max(...maj.map(lightAt)) + .12; // .12: the last dot is past half-lit (the counter's threshold)
  onTick(() => { const g = $('#majG'); if (+gsap.getProperty(g, 'opacity') > 0) $('#majN').textContent = maj.filter(s => +gsap.getProperty(s.f, 'opacity') > .55).length; });
  cap(tl, 'Metade de 230 é 115. Com <span class="g">116</span>, há maioria.<small>Maioria absoluta: mais de metade dos deputados.' + F('maioria') + '</small>', mj, 5.0);
  tl.fromTo(fs, { opacity: 1 }, { opacity: DIM, duration: .4, immediateRender: false }, mj + .4)
    .fromTo('.plabel', { opacity: 1 }, { opacity: .3, duration: .4, immediateRender: false }, mj + .4)
    .fromTo('#majG', { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, mj + .8)
    // at 116: the label swaps, the number turns green, both pop (fixed times, so scrolling back swaps it back)
    .fromTo('#majD', { opacity: 1 }, { opacity: 0, duration: .05, immediateRender: false }, full)
    .fromTo('#majM', { opacity: 0 }, { opacity: 1, duration: .05, immediateRender: false }, full)
    .fromTo('#majN', { attr: { fill: INK } }, { attr: { fill: '#046A38' }, duration: .05, immediateRender: false }, full)
    .fromTo('#majM', { scale: .4, transformOrigin: '50% 50%' }, { scale: 1, duration: .4, ease: 'back.out(2.4)', immediateRender: false }, full)
    .fromTo('#majN', { scale: 1 }, { scale: 1.25, transformOrigin: '50% 50%', duration: .2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, full);
  // one tween pair per dot (a top-level yoyo on a staggered tween would yoyo the whole group, not each dot)
  // the ripple stops at 116 and the scene rests there (the block lit, the other 114 dim, 116 · MAIORIA in the well); the next
  // segment opens by lighting the rest of the room and clearing the well (P1_ROOM_BACK). A halt read as a stall in the scrub; as
  // a rest frame it is the point.
  maj.forEach(s => { const at = sw + lightAt(s);
    tl.fromTo(s.f, { opacity: DIM }, { opacity: 1, duration: .2, ease: 'none', immediateRender: false }, at)
      .fromTo(s.f, { scale: 1 }, { scale: 1.3, duration: .12, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, at); });
  tl.to({}, { duration: .3 }, full + .6);
});
// the next segment's cleanup of the 116 rest: the other 114 light (front to back, quick), the well clears, labels come back to .3
const P1_ROOM_BACK = (tl, at) => { const rest114 = [...SEAT].sort((p, q) => p.row - q.row || q.a - p.a).slice(116).map(s => s.f);
  tl.fromTo(rest114, { opacity: .1 }, { opacity: 1, duration: .25, ease: 'none', stagger: { amount: .35 }, immediateRender: false }, at)
    .fromTo('#majG', { opacity: 1 }, { opacity: 0, duration: .3, immediateRender: false }, at); };

/* ================================================================ the closing board (Part 3's system): a road down the left, one stop
   per row, the citizen walking it. Stage units, over the world (an iris in the board's paper opens it); captions own y < 130. */
const BIR = { r: 0 }, MH = { t: 0, hop: 0 };
const BOARD = (() => {
  el('clipPath', { id: 'p1boardClip' }, $('#defs')).appendChild(el('circle', { id: 'p1boardC', cx: 200, cy: 560, r: 0 }));
  const g = el('g', { id: 'p1board', 'clip-path': 'url(#p1boardClip)' }, $('#svg')), R = [172, 232, 292, 352, 412, 472], RX = 44, IX = 124;
  const d = R.slice(1).reduce((s, y, i) => s + ` C${RX - 14} ${R[i] + 22} ${RX + 14} ${y - 22} ${RX} ${y}`, `M${RX} ${R[0]}`);
  SETS.boardPaper(g, d, { cy: 330, classic: CLASSIC }); // the printed map every part ends on (sets.js)
  const road = el('path', { d, fill: 'none', stroke: '#046A38', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g), L = road.getTotalLength();
  road.setAttribute('stroke-dasharray', L); road.setAttribute('stroke-dashoffset', L);
  const NAMES = ['Votas num partido', 'O voto vai para a urna', 'Conta no teu círculo', 'Os lugares dividem-se|pelos votos', '230 deputados', '116 = maioria'];
  // a mini hemicycle: 3 rows of party dots, coloured left→right in ORDER by seat share (deterministic, built once)
  const hemi = (p, cx, cy) => { const all = []; [7, 10, 13].forEach((k, r) => { for (let j = 0; j < k; j++) all.push({ a: Math.PI * (1 - j / (k - 1)), r: 8 + r * 5.5 }); });
    all.sort((p, q) => q.a - p.a); let i = 0; const cum = ORDER.map(id => (i += PARTIES[id].seats) / 230);
    all.forEach((s, k) => el('circle', { cx: (cx + Math.cos(s.a) * s.r).toFixed(2), cy: (cy - Math.sin(s.a) * s.r).toFixed(2), r: 2, fill: PARTIES[ORDER[cum.findIndex(c => (k + .5) / all.length <= c)]].color }, p)); };
  const st = R.map((y, i) => {
    const s = el('g', { opacity: 0 }, g), icon = el('g', {}, s);
    el('circle', { cx: IX, cy: y, r: 27, fill: '#E4E2D8' }, icon);
    if (i === 0) { const b = el('g', { transform: `translate(${IX - 13} ${y - 18}) scale(${26 / 60})` }, icon); el('use', { href: '#prop-ballot', width: 60, height: 84 }, b);
      el('path', { d: 'M44.5 44.5L51.5 51.5M51.5 44.5L44.5 51.5', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }, b); } // the X in Moinho's box (row 2)
    if (i === 1) A('prop-urn', IX, y + 17, 36, {}, icon);
    if (i === 2) A('icon-pt', IX, y + 21, 42, {}, icon);
    if (i === 3) { A('prop-jar', IX - 9, y + 20, 40, {}, icon); A('prop-jar', IX + 9, y + 20, 40, {}, icon); }
    if (i === 4) hemi(icon, IX, y + 9);
    if (i === 5) txt('116', { x: IX, y: y + 6.5, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: '#046A38' }, icon);
    const t = el('text', { x: 166, y: NAMES[i].includes('|') ? y - 3 : y + 6, 'font-size': 16, 'font-weight': 800, fill: INK }, s);
    NAMES[i].split('|').forEach((w, k) => { el('tspan', { x: 166, dy: k ? 19 : 0 }, t).textContent = w; });
    const ring = el('circle', { cx: RX, cy: y, r: 12, fill: 'none', stroke: '#046A38', 'stroke-width': 2, opacity: 0 }, g); // lights with the stop
    const dot = el('circle', { cx: RX, cy: y, r: 12, fill: '#DCDAD0' }, g), n = txt(i + 1, { x: RX, y: y + 4.2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#8A948E' }, g);
    gsap.set(dot, { svgOrigin: `${RX} ${y}` });
    return { s, icon, t, dot, n, ring }; });
  // the loop: from the last stop, an arrow runs up the free lane on the right and back to "Votas" (in 4 years, it starts again)
  const back = el('path', { d: `M300 ${R[5]}Q382 ${R[5]} 382 ${R[5] - 42}V${R[0] + 42}Q382 ${R[0]} 340 ${R[0]}`, fill: 'none', stroke: '#046A38', 'stroke-width': 3.2, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, g);
  const head = el('path', { d: `M343 ${R[0] - 9}L329 ${R[0]}L343 ${R[0] + 9}Z`, fill: '#046A38', stroke: '#046A38', 'stroke-width': 2, 'stroke-linejoin': 'round', opacity: 0 }, g);
  const yrs = txt('4 ANOS', { x: 0, y: 0, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 800, fill: '#046A38', 'letter-spacing': 1.2, opacity: 0, transform: `translate(398 ${(R[0] + R[5]) / 2}) rotate(-90)` }, g); // reads upward, with the arrow, outside its lane
  gsap.set(head, { svgOrigin: `336 ${R[0]}`, scale: 0 });
  // the marker: the citizen ("you"), small, walking the road; and "you" again, large, below the board for the ending
  const m = el('g', {}, g), mi = el('g', {}, m); A('char-cit', 0, 1, 28, {}, mi);
  mi.insertAdjacentHTML('beforeend', '<animateTransform attributeName="transform" type="scale" additive="sum" values="1 1;.975 1.035;1 1" dur="2.6s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/>'); // the walker breathes (added to the hop/bob onTick writes)
  const me = person(g, 'char-cit-cheer', 124, null, 200, 628);
  onTick(() => { $('#p1boardC').setAttribute('r', BIR.r);
    const q = road.getPointAtLength(MH.t * L), b = Math.abs(Math.sin(MH.t * L / 6)) * 2.2;
    m.setAttribute('transform', `translate(${q.x + 30} ${q.y + 8})`); mi.setAttribute('transform', `translate(0 ${-MH.hop - b})`); road.setAttribute('stroke-dashoffset', L * (1 - MH.t)); });
  return { me, build(tl, t0, step = .7) {
    const n = R.length - 1;
    // the whole map fades in faint (every frame a complete picture), then each stop lights as the citizen reaches it
    tl.fromTo(st.map(x => x.s), { opacity: 0, y: 10 }, { opacity: .32, y: 0, duration: .4, ease: 'power2.out', stagger: .08, immediateRender: false }, t0);
    st.forEach((x, i) => { const t = t0 + .8 + i * step;
      if (i) tl.fromTo(MH, { t: (i - 1) / n }, { t: i / n, duration: step - .05, ease: 'power2.inOut', immediateRender: false }, t - step);
      tl.fromTo(x.s, { opacity: .32 }, { opacity: 1, duration: .2, immediateRender: false }, t)
        .fromTo(x.icon, { scaleX: 1.14, scaleY: .78, transformOrigin: '50% 100%' }, { scaleX: 1, scaleY: 1, duration: .45, ease: 'back.out(2.4)', immediateRender: false }, t) // the squash
        .fromTo(x.t, { x: -10 }, { x: 0, duration: .4, ease: 'back.out(2)', immediateRender: false }, t)
        .fromTo(x.dot, { attr: { fill: '#DCDAD0' } }, { attr: { fill: '#046A38' }, duration: .2, immediateRender: false }, t)
        .fromTo(x.n, { attr: { fill: '#8A948E' } }, { attr: { fill: '#FFFFFF' }, duration: .2, immediateRender: false }, t)
        .fromTo(x.dot, { scale: .7 }, { scale: 1, duration: .4, ease: 'back.out(3)', immediateRender: false }, t)
        .fromTo(x.ring, { attr: { r: 12 }, opacity: .6 }, { attr: { r: 28 }, opacity: 0, duration: .55, ease: 'power2.out', immediateRender: false }, t); });
    return t0 + .8 + n * step + .3; }, // the time the board is full
    // the payoff: the arrow draws from the last stop back up to the first, which lights again (and the walker hops there)
    loop(tl, at) { const s = st[0];
      tl.fromTo(back, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: .9, ease: 'power2.inOut', immediateRender: false }, at)
        .fromTo(yrs, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, at + .4)
        .fromTo(head, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: .3, ease: 'back.out(2.6)', immediateRender: false }, at + .82)
        .fromTo(s.ring, { attr: { r: 12 }, opacity: .7 }, { attr: { r: 32 }, opacity: 0, duration: .6, ease: 'power2.out', immediateRender: false }, at + 1.0)
        .fromTo(s.dot, { scale: 1 }, { scale: 1.3, duration: .15, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, at + 1.0)
        .fromTo(s.icon, { scaleX: 1.14, scaleY: .78, transformOrigin: '50% 100%' }, { scaleX: 1, scaleY: 1, duration: .45, ease: 'back.out(2.4)', immediateRender: false }, at + 1.0);
      return at + 1.5; } };
})();
gsap.set(BOARD.me.pos, { opacity: 0 });

/* ================================================================ 4b · a deputy leaves, the next on the list comes in; every 4 years; the end */
seg(tl => {
  cap(tl, 'Se um deputado sai, entra o <span class="g">seguinte da lista</span>.<small>O lugar continua a ser do mesmo partido.' + F('vaga') + '</small>', .3, 5.2);
  camTo(tl, focus(you.x + 33, you.y - 8, 3.7, 480), .1, 1.5); // close: the faces read at ~72 px on a 390 phone
  P1_ROOM_BACK(tl, .05);
  tl.fromTo('.plabel', { opacity: .3 }, { opacity: 0, duration: .3, immediateRender: false }, .1).fromTo('#mesa', { opacity: 1 }, { opacity: 0, duration: .3, immediateRender: false }, .1); // it would sweep past the footer
  // the seat gets a face: Inês, n.º 3 on the list
  tl.fromTo(you.f, { opacity: 1 }, { opacity: 0, duration: .1, immediateRender: false }, 1.2).set(faceOut, { opacity: 1 }, 1.2);
  pop(tl, faceOutIn, 1.2, { d: .45, origin: '50% 100%' }); // one origin for every scale on a face (hop/land use the feet): switching it shifts an SVG group
  tl.fromTo(subList, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, 1.7); pop(tl, subList, 1.7, { origin: '0% 50%', ease: 'back.out(1.8)' });
  tl.fromTo(SROW[2].hi, { opacity: 0 }, { opacity: .18, duration: .3, immediateRender: false }, 2.2);
  // she hops up and leaves; her name is crossed out
  const o = 2.9; rest(tl, o - .05); hop(tl, faceOutIn, o, 4); // first Inês in her seat and on the list; then she leaves
  tl.fromTo(faceOutIn, { x: 0, y: 0 }, { x: -12, y: -34, duration: .45, ease: 'power2.in', immediateRender: false }, o + .85)
    .fromTo(faceOutIn, { opacity: 1 }, { opacity: 0, duration: .45, ease: 'power2.in', immediateRender: false }, o + .85)
    .fromTo(SROW[2].strike, { strokeDashoffset: 40 }, { strokeDashoffset: 0, duration: .35, ease: 'none', immediateRender: false }, o + 1.0)
    .fromTo(gap, { opacity: 0 }, { opacity: 1, duration: .25, immediateRender: false }, o + 1.0).to(gap, { opacity: 0, duration: .2 }, o + 2.7)
    .to(SROW[2].hi, { opacity: 0, duration: .3 }, o + 1.0).to(SROW[2].g, { opacity: .45, duration: .3 }, o + 1.2);
  // João (n.º 4) is next: his dot leaves the list, arcs to the seat and becomes the face there
  const j = o + 1.7, r4 = SROW[3];
  tl.fromTo(r4.hi, { opacity: 0 }, { opacity: .18, duration: .3, immediateRender: false }, j).set(faceIn, { opacity: 1 }, j + .3);
  arc(tl, faceInPos, SL.x + 17, r4.y, you.x, you.y, you.y - 18, j + .3, .8);
  tl.fromTo(faceInIn, { scale: .45 }, { scale: 1, duration: .8, ease: 'power2.inOut', transformOrigin: '50% 100%', immediateRender: false }, j + .3)
    .fromTo(r4.dot, { opacity: 1 }, { opacity: .25, duration: .2, immediateRender: false }, j + .3);
  land(tl, faceInIn, j + 1.1);
  // back to the plain seat and to the room; the calendar is already popping in the well as the camera pulls back (no blank)
  const b = j + 1.6; rest(tl, b - .05); // João sits where she sat
  tl.to(subList, { opacity: 0, duration: .3, ease: 'power2.in' }, b).to(faceIn, { opacity: 0, duration: .3 }, b + .3)
    .fromTo(you.f, { opacity: 0 }, { opacity: 1, duration: .3, immediateRender: false }, b + .3);
  camTo(tl, ROOM, b, 1.6);
  tl.to('.plabel', { opacity: 1, duration: .4, stagger: .08 }, b + 1.2).fromTo('#mesa', { opacity: 0 }, { opacity: 1, duration: .4, immediateRender: false }, b + 1.3);
  // every 4 years: the page flips 1 ano → 4 anos
  const k0 = b + .3;
  cap(tl, 'De <span class="g">4 em 4 anos</span> há eleições.<small>Ou mais cedo, se a Assembleia for dissolvida.' + F('legislatura') + '</small>', k0, 4.0);
  show(tl, CAL, k0 + .6); pop(tl, CAL, k0 + .6, { origin: '50% 100%', ease: 'back.out(1.8)' });
  [2, 3, 4].forEach((n, k) => { const at = k0 + 1.4 + k * .7;
    tl.fromTo(calPage, { scaleY: 1 }, { scaleY: 0, duration: .15, ease: 'power2.in', immediateRender: false }, at)
      .set(calN, { textContent: n }, at + .15).set(calL, { textContent: 'ANOS' }, at + .15)
      .fromTo(calPage, { scaleY: 0 }, { scaleY: 1, duration: .25, ease: 'back.out(2)', immediateRender: false }, at + .15); });
  tl.fromTo(CAL, { scale: 1 }, { scale: 1.12, transformOrigin: '50% 100%', duration: .2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, k0 + 3.4);
  // a new election: the seats take another result
  const e = k0 + 4.2, fs = SEAT.map(s => s.f); rest(tl, e - .05); // the calendar on 4 ANOS
  cap(tl, 'Outros votos, <span class="g">outra sala</span>.<small>E outra sala decide outras leis.</small>', e, 4.2);
  tl.to(CAL, { opacity: 0, duration: .3, ease: 'power2.in' }, e)
    .to('.plabel', { opacity: 0, duration: .3 }, e)
    .to(fs, { color: i => PARTIES[ALTPOS[i].party].color, duration: .3, stagger: { amount: 1.4, from: 'start' } }, e + .3)
    .fromTo(fs, { scale: 1 }, { scale: 1.45, duration: .16, ease: 'power2.out', stagger: { amount: 1.4, from: 'start', yoyo: true, repeat: 1 }, immediateRender: false }, e + .3)
    .to('.plabel2', { opacity: 1, duration: .4, stagger: .1 }, e + 1.8);
  // back to this room; the voter from the booth pops up in the well; a stadium wave runs through the 230 and she hops
  const y = e + 4.4; rest(tl, y - .05); // the other room
  tl.to('.plabel2', { opacity: 0, duration: .3 }, y)
    .to(fs, { color: i => PARTIES[SEAT[i].party].color, duration: .3, stagger: { amount: 1.2, from: 'end' } }, y + .1)
    .fromTo(fs, { scale: 1 }, { scale: 1.45, duration: .16, ease: 'power2.out', stagger: { amount: 1.2, from: 'end', yoyo: true, repeat: 1 }, immediateRender: false }, y + .1)
    .fromTo('#mesa', { opacity: 1 }, { opacity: 0, duration: .4, ease: 'power2.in', immediateRender: false }, y + .4); // the citizen takes the well
  // the journey in one picture: an iris in the board's paper opens from the well, the citizen walks the six stops
  const j0 = y + .6;
  tl.fromTo(BIR, { r: 0 }, { r: 900, duration: 1.3, ease: 'power2.inOut', immediateRender: false }, j0);
  cap(tl, 'O caminho do teu <span class="g">voto</span>.', j0 + .1, 0);
  const q = BOARD.build(tl, j0 + .7, .55), ME = BOARD.me; // no rest here: the road runs straight on into "o teu também conta"
  // the road loops back to the first stop: every 4 years, it starts again with a vote
  const lp = BOARD.loop(tl, q + .1);
  rest(tl, lp + .05); // step: the road walked and the loop drawn, under "O caminho do teu voto"
  // last step: "o teu também conta" (the walker hops, she pops up big and claps), then the hook into Part 2 and the end card
  const s = lp + .1;
  cap(tl, 'Estes 230 foram escolhidos pelos votos de todos. <span class="g">O teu também conta.</span>', s, 2.4);
  tl.to(MH, { hop: 12, duration: .18, ease: 'power1.out', yoyo: true, repeat: 3 }, s + .2);
  show(tl, ME.pos, s + .3); pop(tl, ME.inner, s + .3, { origin: '50% 100%', ease: 'back.out(1.8)' });
  hop(tl, ME.inner, s + 1.0, 14);
  pose(tl, ME.u, 'char-cit-clap', s + 1.7);
  // the hook into Part 2: she wonders
  const h = s + 2.6; // was s + 3.4, with a 2.4 s tail: the last step took ~6 s of watching a clapping dot
  cap(tl, 'Mas quem <span class="g">manda</span> no país?', h, 0);
  pose(tl, ME.u, 'char-cit-think', h + .2);
  tl.to({}, { duration: 1 }, h + .4);
});
// the last segment also spends one screen on reaching its end (engine: h = height − vh)
{ const s = segs[segs.length - 1]; s.sp.style.setProperty('--h', Math.round(s.dur * VH + 100) + 'vh'); }
start();
