/* Parte 4 · Como se vota. Plan: docs/arquivo/plano-como-se-vota.md. Waits for /data/primeira-vez.json before it builds (engine.js loadFacts). */
const INK = '#1C2621', PAPER = '#FFFDF8';
const DATA_URL = '../data/primeira-vez.json'; // relative: the same file from the site (/explicador/) and from a file:// preview
const OFFICIAL = [['CNE', 'https://www.cne.pt/'], ['Portal do Eleitor', 'https://www.portaldoeleitor.pt/']];

/* ================================================================ the data: every number and every official sentence */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isInt = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
// the file read and checked, or null: a missing fact, an empty text or a number out of its range sends the part to its no-data ending
function readFacts(D) {
  try {
    const f = D && D.facts, need = ['registo', 'dezoito', 'verificar', 'documentos', 'semDocumento', 'horario', 'antecipado', 'antecipadoDatas', 'local', 'assinalar', 'enganar', 'segredo', 'prioridade', 'omissao', 'acompanhado', 'mudeiMorada', 'votoNulo', 'votoBranco', 'cartaPedido', 'antecipadoDia', 'documentoDia'];
    if (!f || !Array.isArray(D.sources) || need.some(k => !f[k] || typeof f[k].text !== 'string' || !f[k].text.trim() || !f[k].src)) return null;
    const { abre, fecha } = f.horario.value || {}, { idade } = f.registo.value || {}, { dia, pedidoDe, pedidoAte } = f.antecipadoDatas.value || {};
    if (!isInt(abre, 0, 23) || !isInt(fecha, 1, 24) || fecha <= abre || !isInt(idade, 10, 25)) return null;
    if (!isInt(dia, 1, 20) || !isInt(pedidoDe, 1, 21) || !isInt(pedidoAte, 1, 21) || !(pedidoDe >= pedidoAte && pedidoAte > dia)) return null;
    const dateOf = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`; };
    // the fonte chip: the official text word for word, then who says it, where, and when it was read
    const chips = {};
    for (const k of need) { const s = D.sources.find(x => x.id === f[k].src.source); if (!s) return null;
      chips[k] = [(f[k].q ? '<b>' + esc(f[k].q) + '</b><br>' : '') + esc(f[k].text).replace(/\n/g, '<br>'), `${esc(s.name)} · ${esc((f[k].url || s.url || '').replace(/^https?:\/\/(www\.)?/, ''))}` + (dateOf(s.fetchedAt) ? ` · Verificado a ${dateOf(s.fetchedAt)}` : '')]; }
    // the first sentence of the hours answer, word for word, for the step that is only about the opening
    const first = f.horario.text.split(/(?<=.)s/)[0]; chips.horarioAbre = ['<b>' + esc(f.horario.q) + '</b><br>' + esc(first), chips.horario[1]];
    const m = /(\d+) anos/.exec(f.dezoito.text), maior = m && isInt(+m[1], 16, 21) ? +m[1] : null;
    const v = f.verificar.text, site = /(?:www\.)?(recenseamento\.pt)/.exec(v)?.[1] || null, sms = /SMS gr[aá]tis para (\d{3,5})/.exec(v)?.[1] || null, smsFormat = /escrevendo RE espa[çc]o n[º.o]* de BI ou CC espa[çc]o Data de Nascimento/.test(v) && /AAAAMMDD/.test(v);
    const votoSite = typeof f.antecipadoDia.value?.site === 'string' && /^[\w.-]+\.[a-z]{2,}$/i.test(f.antecipadoDia.value.site) ? f.antecipadoDia.value.site : null;
    return { abre, fecha, idade, maior, site, sms, smsFormat, votoSite, dia, pedidoDe, pedidoAte, chips };
  } catch { return null; }
}
const F = (k, t = 'fonte') => ` <button class="fonte" data-f="${k}">${t}</button>`;

/* ================================================================ helpers (Part 1's motion vocabulary; this engine has no fr() of its own) */
const { fr, A, pop, land, hop, walk, person } = MOTION; // engine.js: the shared motion vocabulary
// a scene's segment: its scroll length follows its duration; step mode rests on its last frame as well
const VH = 24; function seg(build) { const i = addSeg(0, tl => { build(tl); rest(tl, tl.duration() - .02); }); segs[i].sp.style.setProperty('--h', Math.round(segs[i].dur * VH) + 'vh'); return i; }

/* ================================================================ the part */
loadFacts(DATA_URL).then(D => {
  const R = readFacts(D);
  if (R) buildStory(R); else buildNoData();
  boot(); start(); // boot first (it resets the clock to 0), then start (it opens the step in the address, #N)
});

// no file, or a fact missing: no guessed numbers. The closing board and the official links, and one grey line.
function buildNoData() {
  setup({ n: 4, name: 'Como se vota', phases: [['Como se vota', '#FFF7DD']] });
  $('#endText').textContent = 'Os dados oficiais não estão disponíveis agora.';
  $('#endTest').style.display = 'none'; // the game reads the same file: with no file it has nothing to ask
  $('#noData').hidden = false;
  $('#noData').innerHTML = 'Vê as respostas oficiais: ' + OFFICIAL.map(([n, u]) => `<a href="${u}" rel="noopener">${n}</a>`).join(' · ');
  Object.assign(cam, CAMS.rua); SETS.defs(); SETS.pool();
  storyBoard(null); // the closing board (no number in it) and the end block
}

function buildStory(R) {
  Object.assign(FACTS, R.chips);
  setup({ n: 4, name: 'Como se vota', phases: [['Estás na lista', '#FFF7DD', 'prop-card-file'], ['Onde votas', '#FBEBE0', 'prop-pin'], ['Leva um documento', '#EAF2FB', 'prop-card-id'],
    ['Vais votar', '#EDF5EE', 'prop-urn'], ['Chega a tempo', '#F6F0E4', 'prop-clock'], ['Não podes ir?', '#F1ECF8', 'prop-calendar']] });
  buildSets(R);
  Object.assign(cam, CAMS.casa);
  storyCasa(R);
  storySchool(R);
  storyAntes(R);
  storyBoard(R);
}

/* ================================================================ the world, left to right in story order (floor line y 560)
   Regions stand ≥ 1500 apart so a PC (±560 around the camera) never sees a neighbour's set. Every set runs past ±560 of its centre. */
const FL = 560;
const AT = { casa: 200, rua: 1700, sala: 3200, cal: 4700 };
const DOOR = 560; // the hall's way out, in world x
const CAMS = {
  casa: focus(210, 486, 1.15, 430),       // the hall: the card file on the left, the table on the right
  desk: focus(310, 490, 1.3, 430),        // the table and the person at it
  door: focus(DOOR, 520, 3.2, 430),       // the push into the doorway's light
  rua: focus(AT.rua, 450, .95, 410),      // the school front, whole
  ruaIn: focus(AT.rua - 330, 480, 1.7, 430), // the street, nearer, as the camera comes out of the door at home
  schoolDoor: focus(AT.rua, 505, 3, 430), // the push into the school's open door
  salaIn: focus(AT.sala - 315, 520, 2.2, 430), // the polling room, from its door
  salaDoor: focus(AT.sala - 315, 505, 3, 430), // the way out of it
  table: focus(3200, 525, 1.5, 440), cal: focus(AT.cal, 366, 1, 300), map: focus(AT.cal, 1470, .8, 400), booth: focus(3222, 525, 1.45, 440), urn: focus(3226, 522, 1.45, 440), // the banner whole, board and window out (Part 1's rule)
  close: focus(3240, 345, 2, 430),         // the ballot, big, over the booth
  sala: focus(AT.sala, 470, 1.35, 410),   // the polling room (moves along it)
};
const DEV = {}; // the pieces the timeline needs, filled by buildSets
const camFr = (tl, from, to, at, d = 1.6, ease = 'power2.inOut') => fr(tl, cam, { ...from }, { ...to, duration: d, ease }, at); // a camera move with its own start (scrub-safe)
const pose = (tl, u, id, at) => tl.set(u, { attr: { href: '#' + id } }, at);
// the document a person carries: a group in the person's inner group (feet at 0,0), the card low on the right, a little tilted
function heldCard(inner) { const g = el('g', {}, inner); A('prop-card-id', 24, -2, 18, { transform: 'rotate(-8 24 -2)' }, g); return g; } // beside the dot (x ±16), clear of its face
// the ballot a person carries (the blank one the table hands over): same place as the document
function heldBallot(inner) { const g = el('g', {}, inner); A('prop-ballot', 24, 4, 26, { transform: 'rotate(8 24 4)' }, g); return g; }
// the camera pushes into a lit doorway, the screen whitens, the next place is shown, and the camera pulls back from ITS door.
// from → door over `push` seconds from `at` (the caller moves the person into the light); to → pull over `pullD`. Returns the time the pull ends.
function throughDoor(tl, at, from, door, to, pull, { push = 2, pullD = 1.3 } = {}) { const P = at + push;
  camFr(tl, from, door, at, push);
  fr(tl, '#p4flash', { opacity: 0 }, { opacity: 1, duration: .35, ease: 'power1.in' }, P - .3);
  camFr(tl, door, to, P + .05, .01);                                  // the cut, under the full flash
  fr(tl, '#p4flash', { opacity: 1 }, { opacity: 0, duration: .5, ease: 'power1.out' }, P + .1);
  camFr(tl, to, pull, P + .1, pullD); return P + .1 + pullD; }

function buildSets(R) {
  SETS.defs(); SETS.pool();
  // the hall at home: the card file (left), a window between, the table (right), the way out (far right)
  const casa = $('#w-casa');
  SETS.home(casa, { x0: AT.casa - 700, x1: AT.casa + 700, floor: FL, windows: [AT.casa - 10, AT.casa - 340, AT.casa + 330], door: DOOR, rugs: [[AT.casa + 10, FL + 34, 190, 18, 160, 12]] });
  DEV.cabinet = A('prop-cabinet', 110, FL, 100, {}, casa);
  DEV.desk = A('prop-desk', 310, FL, 62, {}, casa);

  // the street and the school: Lisbon behind, a calçada, lamps, clouds; the clock over the door shows the hour the file gives
  const rua = $('#w-rua');
  SETS.street(rua, { x0: AT.rua - 700, x1: AT.rua + 700, ground: FL, seed: 7, lamps: [AT.rua - 236, AT.rua + 236, AT.rua - 540, AT.rua + 540],
    clouds: [[AT.rua - 220, 330, 46, 23], [AT.rua + 250, 360, 34, 31], [AT.rua - 420, 300, 40, 29], [AT.rua + 440, 340, 42, 25]], bridge: { x: AT.rua + 260, deck: 514, s: .9 }, birds: [[AT.rua - 700, AT.rua + 700, 330, 38, -4, 1]] });
  A('prop-tree', AT.rua - 310, FL + 6, 62, {}, rua); A('prop-tree-pine', AT.rua + 320, FL + 6, 66, {}, rua);
  const sx = AT.rua - 200, sy = FL - 250; // the school symbol's top-left, drawn ×1.25
  A('bld-school', AT.rua, FL, 250, {}, rua);
  DEV.glow = el('rect', { x: sx + 132 * 1.25, y: sy + 122 * 1.25, width: 56 * 1.25, height: 70 * 1.25, rx: 7, fill: '#FFE7A0', opacity: 0 }, rua); // the light inside: over the dark opening, under the leaves
  DEV.leafL = A('bld-school-door-l', sx + 132 * 1.25 + 17.5, FL - 10, 87.5, {}, rua); // each leaf: centred on itself, its foot on the opening's foot
  DEV.leafR = A('bld-school-door-r', sx + 160 * 1.25 + 17.5, FL - 10, 87.5, {}, rua);
  DEV.clk = SETS.clock(rua, { cx: AT.rua, cy: sy + 76 * 1.25, r: 26 });
  DEV.pinS = A('prop-pin', AT.rua, 306, 34, {}, rua); gsap.set(DEV.pinS, { scale: 0, transformOrigin: '50% 100%' }); // the pin from the bubble at home, landing on the school
  DEV.H = { h: R.abre - 2 }; onTick(() => DEV.clk.set(DEV.H.h)); // the proxy the timeline tweens: the hour on the school's clock
  SETS.placeName(rua, 'ASSEMBLEIA DE VOTO', AT.rua, FL + 40, { size: 11 });

  // the polling room (Part 1's bld-polling): a wall and floor that run past a PC's edges
  const sala = $('#w-sala'), X0 = AT.sala - 700, W = 1400;
  el('rect', { x: X0, y: -400, width: W, height: 960, fill: '#F7EEDB' }, sala); el('rect', { x: X0, y: FL - 66, width: W, height: 66, fill: '#DCE5D8' }, sala);
  el('rect', { x: X0, y: FL, width: W, height: 560, fill: '#F1E6C8' }, sala); el('rect', { x: X0, y: FL - 4, width: W, height: 5, fill: '#E4D6B4' }, sala);
  for (let y = FL + 30, r = 0; y < FL + 480; y += 34, r++) { el('path', { d: `M${X0} ${y}H${X0 + W}`, stroke: '#EBDEBF', 'stroke-width': 1.6 }, sala);
    for (let x = X0 + (r % 2) * 120 + (r % 3) * 47; x < X0 + W; x += 260) el('path', { d: `M${x} ${y - 30}v28`, stroke: '#EBDEBF', 'stroke-width': 1.6 }, sala); }
  A('bld-polling', AT.sala, FL, 360, {}, sala);
  txt('ASSEMBLEIA DE VOTO', { x: AT.sala, y: FL - 360 + 190.5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#fff', 'letter-spacing': 1.4 }, sala); // the banner's words, as in Part 1
}

/* ================================================================ steps 1 to 5: at home (phases 0 and 1) */
function storyCasa(R) {
  const casa = $('#w-casa');
  // the person: grey dot ("you"), feet on the floor; its inner group squashes and hops, the held document rides in it
  const you = person(casa, 'char-cit', 70, null, 190, FL);
  const held = heldCard(you.inner); // the document in hand: hidden until it is taken
  gsap.set(you.inner, { scale: 0, transformOrigin: '50% 100%' }); gsap.set(held, { scale: 0, svgOrigin: '24 -11' }); DEV.you = you; DEV.held = held;

  // the cake on the table, its candles from the file (the age), one more waiting in the middle for the birthday
  const cake = el('g', {}, casa); A('prop-cake', 300, 500, 48, {}, cake);
  const cs = SETS.candles(cake, R.idade, { cx: 300, cy: 468.4, rx: 22.9, ry: 3.9, w: 3.6, h: 9.5 });
  const c18 = el('use', { href: '#prop-candle-off', x: 298, y: 459, width: 4, height: 10.7, style: '--c:#F2C230' }, cake);
  gsap.set(cake, { scale: 0, svgOrigin: '300 500' }); gsap.set(cs, { scale: 0, transformOrigin: '50% 100%' }); gsap.set(c18, { scale: 0, transformOrigin: '50% 100%' });

  // the register card: ghost (provisional) over full, in a group whose clip is the cabinet's top: the card goes into the slot
  // the clip is everything EXCEPT the inside of the cabinet (x 75–145 below the slot's lip at y 468): a card is seen everywhere but in the file
  $('#defs').insertAdjacentHTML('beforeend', '<clipPath id="p4slot"><path clip-rule="evenodd" d="M-3000 -3000H6000V3000H-3000Z M75 468H145V900H75Z"/></clipPath>');
  const cardClip = el('g', { 'clip-path': 'url(#p4slot)' }, casa), card = el('g', {}, cardClip);
  const full = el('use', { href: '#prop-card-file', x: -18, y: 0, width: 36, height: 45.6, opacity: 0 }, card), ghost = el('use', { href: '#prop-card-file-ghost', x: -18, y: 0, width: 36, height: 45.6 }, card);
  gsap.set(card, { x: 150, y: 480, scale: .3, opacity: 0 });

  // the documents on the table, and the two neighbours who come in at the door
  const docs = [['prop-card-licence', 266, 26], ['prop-card-id', 308, 28], ['prop-card-passport', 350, 34]].map(([id, x, h]) => { const g = el('g', {}, casa); A(id, x, 500, h, {}, g); gsap.set(g, { scale: 0, svgOrigin: `${x} 500` }); return { g, x }; });
  const nb = [['char-voter-a', 396, 560], ['char-voter-b', 438, 600]].map(([id, x, from]) => { const p = person(casa, id, 70, null, from, FL); gsap.set(p.pos, { opacity: 0 }); return { ...p, id, x, from }; });
  DEV.nb = nb;

  // the thought «where do I vote?»: a bubble over the dot with the school in it and a pin that drops onto its roof
  const bub = el('g', {}, casa);
  el('rect', { x: 212, y: 402, width: 78, height: 64, rx: 18, fill: INK, opacity: .1 }, bub); el('rect', { x: 211, y: 399, width: 78, height: 64, rx: 18, fill: PAPER }, bub);
  el('circle', { cx: 207, cy: 475, r: 5, fill: PAPER }, bub); el('circle', { cx: 199, cy: 486, r: 3.4, fill: PAPER }, bub);
  A('bld-school', 250, 456, 36, {}, bub);
  const pinB = A('prop-pin', 250, 428, 22, {}, bub); gsap.set(pinB, { y: -26, opacity: 0 }); gsap.set(bub, { scale: 0, svgOrigin: '208 480' });
  DEV.bub = bub;

  /* ---- 1 · the list   2 · by itself   3 · waiting   4 · complete */
  seg(tl => {
    introOut(tl);
    const a = phase(tl, 0, .6) + .6;
    fr(tl, you.inner, { scale: 0 }, { scale: 1, duration: .5, ease: 'back.out(2.4)' }, .6);
    cap(tl, 'Para votar, o teu nome tem de estar na <span class="g">lista dos eleitores</span>.<small>O nome oficial é «recenseamento».</small>', a, 8);
    fr(tl, card, { scale: .3, opacity: 0 }, { scale: 1, opacity: 1, duration: .35, ease: 'back.out(2)' }, a + .5); // «your name» as a card, beside the dot
    rest(tl, a + 1.5);
    // by itself: the card goes into the file; the dot does nothing
    const b = a + 1.6;
    cap(tl, 'Se és cidadão português, ficas na lista <span class="g">sem fazer nada</span>.' + F('registo') + '<small>Mudaste de casa? Atualiza a morada no cartão de cidadão. ' + F('mudeiMorada') + '</small>', b, 8);
    fr(tl, card, { x: 150 }, { x: 110, duration: 1.1, ease: 'power1.inOut' }, b + .1);
    fr(tl, card, { y: 480 }, { y: 360, duration: .55, ease: 'power1.out' }, b + .1);
    fr(tl, card, { y: 360 }, { y: 400, duration: .55, ease: 'power2.in' }, b + .65);
    fr(tl, card, { y: 400 }, { y: 446, duration: .5, ease: 'power1.inOut' }, b + 1.2);
    fr(tl, DEV.cabinet, { scaleY: 1, svgOrigin: '110 560' }, { scaleY: .95, duration: .08, ease: 'power2.out' }, b + 1.72);
    fr(tl, DEV.cabinet, { scaleY: .95 }, { scaleY: 1, duration: .4, ease: 'elastic.out(1,.4)' }, b + 1.8);
    rest(tl, b + 2.4);
    // a minor: the cake, with its candles; the card in the file is still an outline
    const c = b + 2.5;
    cap(tl, (R.maior ? 'Ainda não tens ' + R.maior + ' anos? ' : 'Ainda não és maior de idade? ') + 'O teu nome entra na lista, mas <span class="g">fica à espera</span>.' + F('dezoito'), c, 8);
    fr(tl, cake, { scale: 0 }, { scale: 1, duration: .5, ease: 'back.out(2)' }, c + .1);
    fr(tl, cs, { scale: 0 }, { scale: 1, duration: .3, ease: 'back.out(2.4)', stagger: { amount: .5 } }, c + .25);
    rest(tl, c + 1.3);
    // the birthday: one more candle lights, and the card in the file is complete
    const d = c + 1.4;
    cap(tl, (R.maior ? 'Fazes ' + R.maior + ' anos? ' : 'Ficas maior de idade? ') + 'O teu nome <span class="g">fica completo</span> e já podes votar, mesmo no dia da eleição.' + F('dezoito'), d, 8);
    fr(tl, c18, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(2.4)' }, d + .1);
    tl.set(c18, { attr: { href: '#prop-candle' } }, d + .55);
    fr(tl, c18, { scale: 1 }, { scale: 1.4, duration: .12, ease: 'power2.out' }, d + .56); fr(tl, c18, { scale: 1.4 }, { scale: 1, duration: .3, ease: 'back.out(2)' }, d + .68);
    fr(tl, ghost, { opacity: 1 }, { opacity: 0, duration: .3 }, d + .7); fr(tl, full, { opacity: 0 }, { opacity: 1, duration: .3 }, d + .7);
    fr(tl, card, { y: 446 }, { y: 408, duration: .5, ease: 'back.out(2)' }, d + .65);
    hop(tl, you.inner, d + .7, 12);
    tl.to({}, { duration: .3 }, d + 1.9); // the step rests on this frame
  });

  /* ---- 5 · where do I vote? */
  seg(tl => {
    const a = phase(tl, 1, 0, { x: 200, y: 430 });
    fr(tl, cake, { scale: 1 }, { scale: 0, duration: .3, ease: 'power2.in' }, .4);
    fr(tl, card, { y: 408 }, { y: 438, duration: .45, ease: 'power2.inOut' }, .4); // filed: only its tab shows
    pose(tl, you.u, 'char-cit-think', a);
    fr(tl, bub, { scale: 0 }, { scale: 1, duration: .5, ease: 'back.out(2.2)' }, a);
    fr(tl, pinB, { y: -26, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: 'bounce.out' }, a + .45);
    cap(tl, 'Votas num sítio certo: a <span class="g">tua assembleia de voto</span>.' + F('local', 'porque só aí?'), a + .2, 8);
    rest(tl, a + 1.8);
    cap(tl, 'Vê qual é ' + (R.site ? 'em <b>' + R.site + '</b>' : 'na internet') + (R.sms ? ' ou por SMS para <b>' + R.sms + '</b>' : ' ou por SMS') + '.<small>' + (R.sms && R.smsFormat ? 'No SMS escreves: «RE», o número do cartão e a data de nascimento (AAAAMMDD). ' : '') + F('verificar', 'como descobrir') + '</small>', a + 1.9, 8);
    fr(tl, DEV.bub, { y: 0 }, { y: -5, duration: .15, ease: 'power1.out', yoyo: true, repeat: 1 }, a + 1.95);
    tl.to({}, { duration: .3 }, a + 3.2);
  });

  /* ---- 6 · a document   7 · or another   8 · or two people */
  seg(tl => {
    const a = phase(tl, 2, 0, { x: 200, y: 430 });
    fr(tl, bub, { scale: 1 }, { scale: 0, duration: .3, ease: 'power2.in' }, .15); pose(tl, you.u, 'char-cit', .2);
    camFr(tl, CAMS.casa, CAMS.desk, .2, 1.4);
    walk(tl, you.pos, you.inner, 190, 222, 1.6, .9);
    cap(tl, 'Leva um <span class="g">documento com a tua fotografia</span>.' + F('documentos'), a, 8);
    const [lic, idc, pass] = docs;
    fr(tl, idc.g, { scale: 0 }, { scale: 1, duration: .45, ease: 'back.out(2.4)' }, 2);
    // taken: the card on the table hands over to the card in the dot's hand
    fr(tl, idc.g, { scale: 1 }, { scale: 0, duration: .15, ease: 'power2.in' }, 3.1); fr(tl, held, { scale: 0 }, { scale: 1, duration: .35, ease: 'back.out(2.4)' }, 3.1);
    hop(tl, you.inner, 3.15, 8);
    rest(tl, 4.1);
    // not that one? the same card goes back, and two more join it
    cap(tl, 'Não tens o cartão de cidadão? Serve o <span class="g">passaporte</span>, a <span class="g">carta de condução</span> ou outro documento com fotografia.' + F('documentos') + '<small>Também podes mostrar a versão digital na app gov.pt. ' + F('documentoDia') + '</small>', 4.2, 8);
    fr(tl, held, { scale: 1 }, { scale: 0, duration: .15, ease: 'power2.in' }, 4.3); fr(tl, idc.g, { scale: 0 }, { scale: 1, duration: .35, ease: 'back.out(2.4)' }, 4.3);
    [lic, pass].forEach((d, k) => { const t = 4.7 + k * .35; fr(tl, d.g, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(2.4)' }, t);
      fr(tl, d.g, { y: 0 }, { y: -5, duration: .12, ease: 'power1.out' }, t + .3); fr(tl, d.g, { y: -5 }, { y: 0, duration: .15, ease: 'power2.in' }, t + .42); });
    rest(tl, 6.0);
    // none at all: the documents are put away, and two neighbours come in to say who you are
    cap(tl, 'Sem nenhum documento? <span class="g">Dois outros eleitores</span> podem confirmar quem tu és.' + F('semDocumento'), 6.1, 8);
    [lic, idc, pass].forEach((d, k) => fr(tl, d.g, { scale: 1 }, { scale: 0, duration: .25, ease: 'power2.in' }, 6.2 + k * .1));
    nb.forEach((n, k) => { const t = 6.5 + k * .5, d = 1.5;
      fr(tl, n.pos, { opacity: 0 }, { opacity: 1, duration: .25, ease: 'none' }, t);
      walk(tl, n.pos, n.inner, n.from, n.x, t, d); });
    nb.forEach((n, k) => { const t = 8.7 + k * .2; pose(tl, n.u, n.id + '-vouch', t); hop(tl, n.inner, t, 7); });
    tl.to({}, { duration: .3 }, 9.9);
  });
}

/* ================================================================ steps 6 to 10: the school, the polling room, the end of the day (phases 2 and 3) */
function storySchool(R) {
  const rua = $('#w-rua'), sala = $('#w-sala'), sx = AT.rua - 200, TOP = FL - 10 - 87.5;
  const youC = DEV.you;

  // outside: the person (arrives from the street, taking the card in), and the queue of the evening
  const youR = person(rua, 'char-cit', 70, null, 1350, FL); heldCard(youR.inner); gsap.set(youR.pos, { opacity: 0 });
  const QX = [1640, 1588, 1536], QV = ['a', 'b', 'c'];
  const queue = QV.map((v, k) => { const p = person(rua, 'char-voter-' + v, 70 - k * 3, null, 1050, FL); gsap.set(p.pos, { opacity: 0 }); return { ...p, x: QX[k] }; });
  const hingeL = sx + 132 * 1.25, hingeR = sx + 188 * 1.25; // the leaves' outer edges
  const door = (tl, at, open) => { // the door leaves swing about their hinges, the light inside comes up (or goes)
    const [a, b] = open ? [{ scaleX: 1 }, { scaleX: .14 }] : [{ scaleX: .14 }, { scaleX: 1 }];
    fr(tl, DEV.leafL, { ...a, svgOrigin: `${hingeL} ${TOP}` }, { ...b, duration: .6, ease: 'power2.inOut' }, at);
    fr(tl, DEV.leafR, { ...a, svgOrigin: `${hingeR} ${TOP}` }, { ...b, duration: .6, ease: 'power2.inOut' }, at);
    fr(tl, DEV.glow, { opacity: open ? 0 : .9 }, { opacity: open ? .9 : 0, duration: .6, ease: 'power1.inOut' }, at); };

  // inside: members behind the table, the person (carrying the card), the booth, the urn on its table
  const members = ['#9AA6A0', '#B5ADA5', '#A8B5AE'].map((c, k) => person(sala, 'char-p', 60, c, 3102 + k * 38, FL - 34));
  A('prop-table-polling', 3140, FL, 40, {}, sala);
  const paper = A('prop-paper', 3190, FL - 38, 26, {}, sala);
  const tick = el('path', { d: 'M-3.4 0l2.6 3l5 -6', transform: 'translate(3190 ' + (FL - 52) + ')', stroke: '#046A38', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': 14, 'stroke-dashoffset': 14 }, sala);
  A('prop-booth-back', 3240, FL, 96, {}, sala);
  A('prop-table-small', 3340, FL, 26, {}, sala);
  const youS = person(sala, 'char-cit', 70, null, 2885, FL), heldS = heldCard(youS.inner); gsap.set(youS.pos, { opacity: 0 }); gsap.set(heldS, { svgOrigin: '24 -11' });
  const noX = el('path', { d: 'M' + (3190 - 4.6) + ' ' + (FL - 52 - 4.6) + 'l9.2 9.2M' + (3190 + 4.6) + ' ' + (FL - 52 - 4.6) + 'l-9.2 9.2', stroke: '#C0392B', 'stroke-width': 2.6, fill: 'none', 'stroke-linecap': 'round', 'stroke-dasharray': 13.5, 'stroke-dashoffset': 13.5 }, sala);
  const helper = person(sala, 'char-voter-b', 64, null, 3420, FL); gsap.set(helper.pos, { opacity: 0 }); // the elector you may bring into the booth
  const heldB = heldBallot(youS.inner); gsap.set(heldB, { scale: 0, svgOrigin: '24 -11' });
  A('prop-booth-front', 3240, FL, 96, {}, sala);
  const urn = el('g', {}, sala); A('prop-urn-back', 3340, 536, 44, {}, urn);
  const balG = el('g', {}, urn); el('use', { href: '#prop-ballot-fold', x: -8, y: -5.4, width: 16, height: 10.7 }, balG); gsap.set(balG, { x: 3316, y: FL - 36, opacity: 0 });
  A('prop-urn-front', 3340, 536, 44, {}, urn);
  // the handed-over ballot, flying from the table to the dot
  const balF = el('g', {}, sala); A('prop-ballot', 0, 0, 30, {}, balF); gsap.set(balF, { x: 3150, y: FL - 62, opacity: 0 });
  // the ballot close-up, over the booth: 200 tall, so row k's box is at (L + 48 s, T + (22 + 13 k) s)
  const BT = 240, BS = 200 / 84, BL = 3240 - 30 * BS, BX = BL + 48 * BS, BY = BT + (22 + 13 * 2) * BS; // the cross goes in row 2
  const dim = el('rect', { x: 2900, y: 60, width: 680, height: 560, fill: '#F7EEDB', opacity: 0 }, sala); // the room dims behind the big ballot
  const BB = el('g', {}, sala); el('circle', { cx: 3240, cy: BT + 100, r: 128, fill: INK, opacity: .045 }, BB); A('prop-ballot', 3240, BT + 200, 200, {}, BB);
  const X1 = el('path', { d: `M${BX - 7} ${BY - 7}L${BX + 7} ${BY + 7}`, stroke: INK, 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-dasharray': 20, 'stroke-dashoffset': 20 }, BB);
  const X2 = el('path', { d: `M${BX + 7} ${BY - 7}L${BX - 7} ${BY + 7}`, stroke: INK, 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-dasharray': 20, 'stroke-dashoffset': 20 }, BB);
  const BY4 = BY + 26 * BS; // row 4: where the wrong second cross goes
  const X3 = el('path', { d: `M${BX - 7} ${BY4 - 7}L${BX + 7} ${BY4 + 7}`, stroke: '#C0392B', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-dasharray': 20, 'stroke-dashoffset': 20 }, BB);
  const X4 = el('path', { d: `M${BX + 7} ${BY4 - 7}L${BX - 7} ${BY4 + 7}`, stroke: '#C0392B', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-dasharray': 20, 'stroke-dashoffset': 20 }, BB);
  const pen = el('g', {}, BB); A('prop-pencil', 0, 0, 60, { transform: 'rotate(26)' }, pen); gsap.set(pen, { x: BX + 46, y: BY - 50, opacity: 0 });
  gsap.set(BB, { scale: 0, svgOrigin: '3240 ' + (BT + 200) });
  const foldBig = el('g', {}, sala); A('prop-ballot-fold', 3240, 460, 44, {}, foldBig); el('circle', { cx: 3240 - 33 + 17 * 2.75, cy: 460 - 44 + 4.8 * 2.75, r: 6, fill: '#fff' }, foldBig); gsap.set(foldBig, { scale: 0, svgOrigin: '3240 460' }); // the paper's dot is covered: a folded ballot shows nothing
  const ring = el('ellipse', { cx: 3340, cy: 499, rx: 14, ry: 5, fill: 'none', stroke: '#046A38', 'stroke-width': 1.6, opacity: 0 }, sala);

  /* ---- 9 · to your polling place   10 · the door opens */
  seg(tl => {
    const a = phase(tl, 3, 0, { x: 200, y: 430 });
    fr(tl, DEV.held, { scale: 0 }, { scale: 1, duration: .3, ease: 'back.out(2.4)' }, .1);            // the document goes with the person
    walk(tl, youC.pos, youC.inner, 222, DOOR, .3, 1.8);
    fr(tl, youC.pos, { opacity: 1 }, { opacity: 0, duration: .2, ease: 'none' }, 2.1);              // into the light
    throughDoor(tl, .1, CAMS.desk, CAMS.door, CAMS.ruaIn, CAMS.rua, { push: 2.2, pullD: 1.3 });      // cut at 2.35
    fr(tl, youR.pos, { opacity: 0 }, { opacity: 1, duration: .01, ease: 'none' }, 2.35);
    walk(tl, youR.pos, youR.inner, 1350, 1600, 2.6, 1.4);
    fr(tl, DEV.pinS, { scale: 0 }, { scale: 1, duration: .5, ease: 'back.out(2.4)' }, 3.5);          // the pin from the thought bubble lands on the school
    cap(tl, 'No dia da eleição, vais à tua <span class="g">assembleia de voto</span>.', 3.2, 8);
    rest(tl, 4.5);
    cap(tl, 'De manhã, a porta <span class="g">abre às ' + R.abre + 'h</span>.' + F('horarioAbre'), 4.6, 8);
    fr(tl, DEV.H, { h: R.abre - 2 }, { h: R.abre, duration: 2, ease: 'power1.inOut' }, 4.7);        // the clock goes round to the opening hour
    door(tl, 6.3, true);
    tl.to({}, { duration: .3 }, 6.9);
  });

  /* ---- 11 · show the document   12 · your name on the list */
  seg(tl => {
    walk(tl, youR.pos, youR.inner, 1600, 1700, .1, .8);
    fr(tl, youR.pos, { opacity: 1 }, { opacity: 0, duration: .2, ease: 'none' }, .85);              // into the light of the door
    throughDoor(tl, .1, CAMS.rua, CAMS.schoolDoor, CAMS.salaIn, CAMS.table, { push: 1, pullD: 1.5 }); // cut at 1.15
    fr(tl, youS.pos, { opacity: 0 }, { opacity: 1, duration: .01, ease: 'none' }, 1.15);
    walk(tl, youS.pos, youS.inner, 2885, 3090, 1.5, 1.4);
    cap(tl, 'Lá dentro, mostras o <span class="g">documento</span> à mesa: as pessoas que tratam da votação.', 2.9, 8);
    fr(tl, heldS, { x: 0, y: 0, scale: 1 }, { x: 6, y: -22, scale: 1.3, duration: .4, ease: 'back.out(2)' }, 3.3);  // the card up to the table, beside the face
    rest(tl, 4.2);
    cap(tl, 'Procuram o teu nome <span class="g">na lista</span>. Estando lá, podes votar.', 4.3, 8);
    hop(tl, members[1].inner, 4.6, 6);                                                              // the middle one nods
    fr(tl, tick, { strokeDashoffset: 14 }, { strokeDashoffset: 0, duration: .35, ease: 'none' }, 4.9); // and ticks the list
    fr(tl, paper, { y: 0 }, { y: -3, duration: .1, ease: 'power1.out', yoyo: true, repeat: 1 }, 4.9);
    rest(tl, 5.8);
    // and if it is not: the tick turns into a cross, the dot is sorry; the answer is «check before»
    cap(tl, 'E se o teu nome <span class="g">não estiver lá</span>? Se não estás inscrito, não votas. Por isso, confirma antes.' + F('omissao'), 5.9, 8);
    fr(tl, tick, { opacity: 1 }, { opacity: 0, duration: .2, ease: 'none' }, 6);
    fr(tl, noX, { strokeDashoffset: 13.5 }, { strokeDashoffset: 0, duration: .4, ease: 'none' }, 6.2);
    pose(tl, youS.u, 'char-cit-sad', 6.3);
    rest(tl, 7.3);
    // …unless you ARE inscribed and only the table's copy is wrong: the table checks the register and lets you vote
    cap(tl, 'Estás inscrito, mas o nome só <span class="g">falta na lista da mesa</span> (o caderno)? A mesa confirma no registo e <span class="g">deixa-te votar</span>.' + F('omissao'), 7.4, 8);
    fr(tl, noX, { opacity: 1 }, { opacity: 0, duration: .2, ease: 'none' }, 7.6); fr(tl, tick, { opacity: 0 }, { opacity: 1, duration: .2, ease: 'none' }, 7.7);
    pose(tl, youS.u, 'char-cit', 7.7); hop(tl, youS.inner, 7.75, 8);
    tl.to({}, { duration: .3 }, 8.8);
  });

  /* ---- 13 · the ballot   14 · the booth, alone */
  seg(tl => {
    fr(tl, heldS, { scale: 1.3 }, { scale: 0, duration: .25, ease: 'power2.in' }, .1);                // the document away
    cap(tl, 'Está tudo certo? Recebes o <span class="g">boletim de voto</span>: o papel onde votas.', .3, 8);
    fr(tl, balF, { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .3, ease: 'back.out(2)' }, .4);  // the member hands it over…
    fr(tl, balF, { x: 3150 }, { x: 3100, duration: .6, ease: 'power1.inOut' }, .8);
    fr(tl, balF, { y: FL - 62 }, { y: FL - 90, duration: .3, ease: 'power1.out' }, .8); fr(tl, balF, { y: FL - 90 }, { y: FL - 56, duration: .3, ease: 'power2.in' }, 1.1);
    fr(tl, balF, { opacity: 1 }, { opacity: 0, duration: .1, ease: 'none' }, 1.42);
    fr(tl, heldB, { scale: 0 }, { scale: 1, duration: .35, ease: 'back.out(2.4)' }, 1.4);            // …and it is in the dot's hand
    hop(tl, members[1].inner, .5, 5); hop(tl, youS.inner, 1.45, 8);
    rest(tl, 2.4);
    camFr(tl, CAMS.table, CAMS.booth, 2.5, 1.4);
    walk(tl, youS.pos, youS.inner, 3090, 3240, 2.5, 1.3);                                             // into the booth
    cap(tl, 'Vais à <span class="g">cabine</span>. Lá dentro votas <span class="g">em segredo</span>: ninguém vê.' + F('segredo'), 2.6, 8);
    rest(tl, 4.3);
    // if you cannot do it alone (illness, a disability): another elector of your choice may come in
    cap(tl, 'Não consegues votar sozinho, por doença ou deficiência? Podes ir com <span class="g">outro eleitor à tua escolha</span>.' + F('acompanhado'), 4.4, 8);
    fr(tl, helper.pos, { opacity: 0 }, { opacity: 1, duration: .25, ease: 'none' }, 4.5);
    walk(tl, helper.pos, helper.inner, 3420, 3300, 4.5, 1.2);
    tl.to({}, { duration: .3 }, 6.1);
  });

  /* ---- 15 · the cross */
  seg(tl => {
    fr(tl, helper.pos, { opacity: 1 }, { opacity: 0, duration: .3, ease: 'none' }, .8); walk(tl, helper.pos, helper.inner, 3300, 3420, .1, .9); // the helper steps back: the cross is yours
    camFr(tl, CAMS.booth, CAMS.close, .1, 1.3);
    fr(tl, heldB, { scale: 1 }, { scale: 0, duration: .2, ease: 'power2.in' }, .1);
    pose(tl, youS.u, 'char-cit-vote', .3);
    fr(tl, dim, { opacity: 0 }, { opacity: 1, duration: .5, ease: 'none' }, .4);
    fr(tl, BB, { scale: 0 }, { scale: 1, duration: .55, ease: 'back.out(1.8)' }, .5);
    cap(tl, 'Marca <span class="g">uma só cruz</span> no quadrado da tua escolha.' + F('assinalar') + '<small>Enganaste-te? Pede outro boletim à mesa. ' + F('enganar') + '</small>', 1.1, 8);
    fr(tl, pen, { opacity: 0 }, { opacity: 1, duration: .2, ease: 'none' }, 1.5);
    fr(tl, pen, { x: BX + 46, y: BY - 50 }, { x: BX - 7, y: BY - 7, duration: .45, ease: 'power2.inOut' }, 1.5);
    fr(tl, pen, { x: BX - 7, y: BY - 7 }, { x: BX + 7, y: BY + 7, duration: .3, ease: 'none' }, 2);
    fr(tl, X1, { strokeDashoffset: 20 }, { strokeDashoffset: 0, duration: .3, ease: 'none' }, 2);
    fr(tl, pen, { x: BX + 7, y: BY + 7 }, { x: BX + 7, y: BY - 7, duration: .15, ease: 'power1.out' }, 2.3);
    fr(tl, pen, { x: BX + 7, y: BY - 7 }, { x: BX - 7, y: BY + 7, duration: .3, ease: 'none' }, 2.5);
    fr(tl, X2, { strokeDashoffset: 20 }, { strokeDashoffset: 0, duration: .3, ease: 'none' }, 2.5);
    fr(tl, pen, { x: BX - 7, y: BY + 7 }, { x: BX + 46, y: BY - 50 }, 2.9); fr(tl, pen, { opacity: 1 }, { opacity: 0, duration: .25, ease: 'none' }, 3);
    rest(tl, 3.5);
    // what not to do: a second cross makes the vote null; no cross at all is a blank vote
    cap(tl, 'Cuidado: mais de uma cruz, rasuras ou escritos tornam o voto <span class="g">nulo</span>. Sem cruz nenhuma, é voto <span class="g">em branco</span>.' + F('votoNulo') + F('votoBranco', 'branco'), 3.6, 8);
    fr(tl, pen, { opacity: 0 }, { opacity: 1, duration: .2, ease: 'none' }, 3.7);
    fr(tl, pen, { x: BX + 46, y: BY4 - 50 }, { x: BX - 7, y: BY4 - 7, duration: .4, ease: 'power2.inOut' }, 3.7);
    fr(tl, pen, { x: BX - 7, y: BY4 - 7 }, { x: BX + 7, y: BY4 + 7, duration: .25, ease: 'none' }, 4.15);
    fr(tl, X3, { strokeDashoffset: 20 }, { strokeDashoffset: 0, duration: .25, ease: 'none' }, 4.15);
    fr(tl, pen, { x: BX + 7, y: BY4 + 7 }, { x: BX + 7, y: BY4 - 7, duration: .12, ease: 'power1.out' }, 4.4);
    fr(tl, pen, { x: BX + 7, y: BY4 - 7 }, { x: BX - 7, y: BY4 + 7, duration: .25, ease: 'none' }, 4.55);
    fr(tl, X4, { strokeDashoffset: 20 }, { strokeDashoffset: 0, duration: .25, ease: 'none' }, 4.55);
    fr(tl, pen, { x: BX - 7, y: BY4 + 7 }, { x: BX + 46, y: BY4 - 50 }, 4.9); fr(tl, pen, { opacity: 1 }, { opacity: 0, duration: .25, ease: 'none' }, 5);
    tl.to({}, { duration: .3 }, 5.5);
  });

  /* ---- 16 · fold   17 · into the urn */
  seg(tl => {
    camFr(tl, CAMS.close, CAMS.booth, .1, 1.1);
    fr(tl, [X3, X4], { opacity: 1 }, { opacity: 0, duration: .15, ease: 'none' }, 0); // the example is put away: your ballot has one cross
    fr(tl, dim, { opacity: 1 }, { opacity: 0, duration: .4, ease: 'none' }, .1);
    fr(tl, BB, { scale: 1 }, { scale: 0, duration: .4, ease: 'power2.in' }, .1);                      // the big ballot goes back into the dot's hands…
    pose(tl, youS.u, 'char-cit-fold', .5);
    fr(tl, foldBig, { scale: 0 }, { scale: 1, duration: .45, ease: 'back.out(2.2)' }, .45);          // the folded ballot, big enough to see                                                            // …folded
    cap(tl, 'Dobras o boletim, para <span class="g">ninguém ver</span> a tua escolha.', .7, 8);
    rest(tl, 2.2);
    cap(tl, 'Pões o boletim na <span class="g">urna</span>. <span class="g">Já votaste!</span>', 2.3, 8);
    fr(tl, foldBig, { scale: 1 }, { scale: 0, duration: .25, ease: 'power2.in' }, 2.3);
    camFr(tl, CAMS.booth, CAMS.urn, 2.4, 1.2);
    walk(tl, youS.pos, youS.inner, 3240, 3302, 2.5, .8);
    pose(tl, youS.u, 'char-cit-drop', 3.5);
    const u = 3.55;
    fr(tl, balG, { opacity: 0 }, { opacity: 1, duration: .01, ease: 'none' }, u);                      // the folded ballot leaves the hand…
    fr(tl, balG, { x: 3316 }, { x: 3340, duration: .5, ease: 'power1.inOut' }, u);
    fr(tl, balG, { y: FL - 36 }, { y: 468, duration: .25, ease: 'power1.out' }, u); fr(tl, balG, { y: 468 }, { y: 497, duration: .25, ease: 'power2.in' }, u + .25);
    fr(tl, balG, { y: 497 }, { y: 520, duration: .3, ease: 'power1.in' }, u + .5);                     // …and drops through the slot
    fr(tl, urn, { scaleY: 1, svgOrigin: '3340 536' }, { scaleY: .88, duration: .1, ease: 'power2.out' }, u + .55); fr(tl, urn, { scaleY: .88 }, { scaleY: 1, duration: .5, ease: 'elastic.out(1,.4)' }, u + .65);
    fr(tl, ring, { attr: { rx: 10 }, opacity: .7 }, { attr: { rx: 34 }, opacity: 0, duration: .6, ease: 'power2.out' }, u + .55);
    pose(tl, youS.u, 'char-cit-cheer', u + .85); hop(tl, youS.inner, u + .85, 10);
    tl.to({}, { duration: .3 }, u + 1.9);
  });

  /* ---- 18 · the end of the day   19 · the queue still votes */
  seg(tl => {
    const a = phase(tl, 4, 0, { x: 200, y: 430 });
    pose(tl, youS.u, 'char-cit', .15);
    walk(tl, youS.pos, youS.inner, 3302, AT.sala - 315, .3, 2);                                       // back out through the room's door
    fr(tl, youS.pos, { opacity: 1 }, { opacity: 0, duration: .2, ease: 'none' }, 2.05);
    throughDoor(tl, .1, CAMS.urn, CAMS.salaDoor, CAMS.schoolDoor, CAMS.rua, { push: 2.2, pullD: 1.5 }); // cut at 2.35: the school, at the end of the day
    fr(tl, DEV.H, { h: R.abre }, { h: R.fecha, duration: 2.6, ease: 'power1.inOut' }, 2.7);           // the clock goes round to the closing hour
    queue.forEach((q, k) => { const t = 3 + k * .5;
      fr(tl, q.pos, { opacity: 0 }, { opacity: 1, duration: .25, ease: 'none' }, t); walk(tl, q.pos, q.inner, 1050, q.x, t, 2.3); });
    cap(tl, 'Ao fim da tarde, a votação <span class="g">fecha às ' + R.fecha + 'h</span>. Chega a tempo!' + F('horario'), 3.4, 8);
    rest(tl, 6.5);
    cap(tl, 'Quem já está na fila quando fecha, <span class="g">ainda vota</span>.<small>Têm prioridade: pessoas com deficiência, idosas, grávidas e com crianças de colo. ' + F('prioridade') + '</small>', 6.6, 8);
    queue.forEach((q, k) => walk(tl, q.pos, q.inner, q.x, q.x + 60, 6.7 + k * .15, .6));              // the queue steps up to the door
    rest(tl, 8.0);
    cap(tl, 'Eles entram e votam. <span class="g">Depois</span>, a porta fecha.', 8.1, 8);
    queue.forEach((q, k) => { const t = 8.3 + k * .95, d = (1700 - q.x - 60) / 150;
      walk(tl, q.pos, q.inner, q.x + 60, 1700, t, d); fr(tl, q.pos, { opacity: 1 }, { opacity: 0, duration: .2, ease: 'none' }, t + d - .1); });
    door(tl, 10.9, false);                                                                            // and the door shuts behind the last one
    tl.to({}, { duration: .3 }, 11.8);
  });
}

/* ================================================================ steps 11 and 12: not on Sunday? the early-voting week, even in another town (phase 4) */
function storyAntes(R) {
  const cal = $('#w-cal'), map = $('#w-map'), X = AT.cal;
  // the calendar wall: the hall again (the same SETS.home as at home) with a sheet pinned on it
  SETS.home(cal, { x0: X - 700, x1: X + 700, floor: FL, windows: [X - 330, X + 330], rugs: [[X, FL + 34, 190, 18, 160, 12]] });
  const sheet = el('g', {}, cal);
  el('rect', { x: X - 184, y: 288, width: 372, height: 166, rx: 14, fill: INK, opacity: .1 }, sheet);
  el('rect', { x: X - 186, y: 284, width: 372, height: 166, rx: 14, fill: PAPER }, sheet);
  el('path', { d: `M${X - 186} 306V298a14 14 0 0 1 14 -14h344a14 14 0 0 1 14 14V306Z`, fill: '#DA291C' }, sheet);
  el('circle', { cx: X - 158, cy: 284, r: 4.4, fill: '#5B6770' }, sheet); el('circle', { cx: X + 158, cy: 284, r: 4.4, fill: '#5B6770' }, sheet);
  const SZ = 38, GAP = 6, GX = X - 173, GY = 316, COLS = 8;
  const D = SETS.days(sheet, { x: GX, y: GY, from: R.pedidoDe, cols: COLS, size: SZ, gap: GAP });
  const cell = n => { const i = R.pedidoDe - n; return { c: i % COLS, r: Math.floor(i / COLS) }; };
  const cx = n => GX + cell(n).c * (SZ + GAP) + SZ / 2;
  // the words over the lit days (our words: the numbers are the squares themselves)
  const wl = (s, x, y, anchor, fill) => { const t = txt(s, { x, y, 'text-anchor': anchor, 'font-size': 10.5, 'font-weight': 800, fill, 'letter-spacing': .7, opacity: 0 }, sheet); return t; };
  const lReq = wl('PEDIDO', (cx(R.pedidoDe) + cx(R.pedidoAte)) / 2, 299.5, 'middle', '#fff'), lDay = wl('VOTO ANTECIPADO', GX + COLS * (SZ + GAP) - GAP, 299.5, 'end', '#fff');
  const lElec = wl('ELEIÇÃO', cx(0), GY + (cell(0).r) * (SZ + GAP) + SZ + 15, 'middle', '#56625B');
  const all = Object.values(D.nodes);
  gsap.set(all.map(n => n.g), { scale: 0, transformOrigin: '50% 50%' });
  const req = []; for (let n = R.pedidoDe; n >= R.pedidoAte; n--) req.push(D.nodes[n]);

  // the map: Portugal on its own floor far below the wall; a pin at home, a pin and an early-voting table in another town
  const MT = 1200, MB = 1760, MHT = MB - MT, k = MHT / 414, left = X - MHT * 214 / 414 / 2;
  const P = (lon, lat) => { const [mx, my] = ART.geo.proj(lon, lat); return { x: left + (mx + 4) * k, y: MT + (my + 6) * k }; };
  [[-130, 80, 44, 14, 21, 'prop-cloud'], [150, 360, 38, -12, 25, 'prop-cloud-c'], [-120, 330, 40, 12, 23, 'prop-cloud-b']].forEach(([dx, dy, w, mv, dur, id]) =>
    el('g', { transform: `translate(${X + dx - w / 2} ${MT + dy})` }, map).innerHTML = `<g><animateTransform attributeName="transform" type="translate" values="0 0;${mv} 0;0 0" dur="${dur}s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/><use href="#${id}" width="${w}" height="${N45(w)}"/></g>`);
  A('map-pt-main', X, MB, MHT, {}, map);
  const home = P(-9.14, 38.72), far = P(-8.61, 41.15), ex = far.x + 34, ey = far.y + 8;
  const pinH = A('prop-pin', home.x, home.y + 4, 30, {}, map), pinF = A('prop-pin', far.x, far.y + 4, 30, {}, map);
  gsap.set([pinH, pinF], { scale: 0, transformOrigin: '50% 100%' });
  const early = el('g', {}, map); A('prop-table-small', ex, ey, 22, {}, early); const eUrn = el('g', {}, early); A('prop-urn', ex, ey - 19, 34, {}, eUrn);
  gsap.set(early, { scale: 0, svgOrigin: `${ex} ${ey}` });
  const youM = person(map, 'char-cit', 56, null, home.x + 24, home.y + 6); gsap.set(youM.inner, { scale: 0, transformOrigin: '50% 100%' });
  const mBal = el('g', {}, map); el('use', { href: '#prop-ballot-fold', x: -6, y: -4, width: 12, height: 8 }, mBal); gsap.set(mBal, { x: ex - 26, y: ey - 30, opacity: 0 });
  DEV.m = { x: ex - 30, y: ey + 4 }; // where the person lands, for the board's iris

  /* ---- 20 · can't go that day?   21 · ask first   22 · then vote */
  seg(tl => {
    const a = phase(tl, 5, 0, { x: 200, y: 430 });
    fr(tl, '#p4flash', { opacity: 0 }, { opacity: 1, duration: .4, ease: 'power1.in' }, .3);          // another day: the screen whitens…
    camFr(tl, CAMS.rua, CAMS.cal, .72, .01);                                                          // …the calendar on the wall
    fr(tl, '#p4flash', { opacity: 1 }, { opacity: 0, duration: .5, ease: 'power1.out' }, .8);
    fr(tl, all.map(n => n.g), { scale: 0 }, { scale: 1, duration: .35, ease: 'back.out(2.2)', stagger: { amount: .8 } }, 1.7);
    cap(tl, 'Não vais poder ir no dia da eleição? Qualquer eleitor pode <span class="g">votar mais cedo</span>.<small>Os números são os dias que faltam para a eleição.</small>', a, 8);
    // the day of the election, marked
    const e = D.nodes[0];
    fr(tl, e.bg, { attr: { fill: '#fff' } }, { attr: { fill: '#FFC9C2' }, duration: .25, ease: 'none' }, 3.1);
    fr(tl, e.g, { scale: 1 }, { scale: 1.25, duration: .15, ease: 'power2.out' }, 3.1); fr(tl, e.g, { scale: 1.25 }, { scale: 1, duration: .45, ease: 'elastic.out(1,.4)' }, 3.25);
    fr(tl, lElec, { opacity: 0 }, { opacity: 1, duration: .3 }, 3.3);
    rest(tl, 4.1);
    // first, the request: the days to ask for it light up one after another
    cap(tl, 'Primeiro, <span class="g">pedes o voto antecipado</span> ' + (R.votoSite ? 'em <b>' + R.votoSite + '</b>' : 'no Portal do Eleitor') + ', entre ' + R.pedidoDe + ' e ' + R.pedidoAte + ' dias antes da eleição.' + F('antecipadoDatas'), 4.2, 8);
    fr(tl, req.map(n => n.bg), { attr: { fill: '#fff' } }, { attr: { fill: '#FFE08A' }, duration: .25, ease: 'none', stagger: .12 }, 4.4);
    fr(tl, req.map(n => n.g), { scale: 1 }, { scale: 1.12, duration: .12, ease: 'power2.out', yoyo: true, repeat: 1, stagger: .12 }, 4.4);
    fr(tl, lReq, { opacity: 0 }, { opacity: 1, duration: .3 }, 4.5);
    rest(tl, 5.8);
    // the letter, for those who prefer paper (same days)
    cap(tl, 'Ou pedes <span class="g">por carta</span> ao Ministério da Administração Interna.<small>Praça do Comércio, 1149-015 Lisboa. Manda com folga. ' + F('antecipadoDatas') + '</small>', 5.9, 8);
    rest(tl, 6.9);
    // what the letter must say
    cap(tl, 'Na carta: <span class="g">nome, data de nascimento, nº do cartão, morada, município onde votas e contacto</span>.' + F('cartaPedido'), 7.0, 8);
    rest(tl, 8.0);
    // then the day to vote
    cap(tl, 'Depois, votas num só dia: <span class="g">' + R.dia + ' dias antes</span> da eleição, numa assembleia de voto à tua escolha.<small>Levas o documento e dizes em que freguesia estás inscrito. ' + F('antecipadoDia') + '</small>', 8.1, 8);
    const v = D.nodes[R.dia];
    fr(tl, v.bg, { attr: { fill: '#fff' } }, { attr: { fill: '#046A38' }, duration: .25, ease: 'none' }, 8.3);
    fr(tl, v.label, { attr: { fill: INK } }, { attr: { fill: '#fff' }, duration: .25, ease: 'none' }, 8.3);
    fr(tl, v.g, { scale: 1 }, { scale: 1.3, duration: .15, ease: 'power2.out' }, 8.3); fr(tl, v.g, { scale: 1.3 }, { scale: 1, duration: .45, ease: 'elastic.out(1,.4)' }, 8.45);
    fr(tl, lDay, { opacity: 0 }, { opacity: 1, duration: .3 }, 8.4);
    tl.to({}, { duration: .3 }, 9.3);
  });

  /* ---- 12 · «E até noutra cidade.» */
  seg(tl => {
    camFr(tl, CAMS.cal, CAMS.map, .1, 2);                                                             // down to the map of Portugal
    cap(tl, 'Essa assembleia pode ser em <span class="g">qualquer cidade</span>, mesmo longe de casa.' + F('antecipado'), .5, 8);
    fr(tl, pinH, { scale: 0 }, { scale: 1, duration: .45, ease: 'back.out(2.4)' }, 2); pop(tl, youM.inner, 2.2, { origin: '50% 100%' });
    fr(tl, pinF, { scale: 0 }, { scale: 1, duration: .45, ease: 'back.out(2.4)' }, 2.8); fr(tl, early, { scale: 0 }, { scale: 1, duration: .45, ease: 'back.out(2)' }, 3);
    // the person goes over the map to the other town: an arc, up and out, then down and in
    const x0 = home.x + 24, y0 = home.y + 6, x1 = ex - 30, y1 = ey + 4, pk = Math.min(y0, y1) - 120;
    fr(tl, youM.pos, { x: x0 }, { x: x1, duration: 1.6, ease: 'power1.inOut' }, 3.6);
    fr(tl, youM.pos, { y: y0 }, { y: pk, duration: .8, ease: 'power1.out' }, 3.6); fr(tl, youM.pos, { y: pk }, { y: y1, duration: .8, ease: 'power2.in' }, 4.4);
    land(tl, youM.inner, 5.2);
    pose(tl, youM.u, 'char-cit-drop', 5.4);
    fr(tl, mBal, { opacity: 0 }, { opacity: 1, duration: .01, ease: 'none' }, 5.45);                  // the ballot into the little urn there
    fr(tl, mBal, { x: ex - 26 }, { x: ex, duration: .45, ease: 'power1.inOut' }, 5.45);
    fr(tl, mBal, { y: ey - 30 }, { y: ey - 58, duration: .22, ease: 'power1.out' }, 5.45); fr(tl, mBal, { y: ey - 58 }, { y: ey - 28, duration: .23, ease: 'power2.in' }, 5.67);
    fr(tl, eUrn, { scaleY: 1, svgOrigin: `${ex} ${ey - 19}` }, { scaleY: .88, duration: .1, ease: 'power2.out' }, 5.92); fr(tl, eUrn, { scaleY: .88 }, { scaleY: 1, duration: .5, ease: 'elastic.out(1,.4)' }, 6.02);
    fr(tl, mBal, { opacity: 1 }, { opacity: 0, duration: .12, ease: 'none' }, 5.95);
    hop(tl, youM.inner, 6.1, 9);
    tl.to({}, { duration: .3 }, 7.1);
  });
}
const N45 = w => +(w * .45).toFixed(1);

/* ================================================================ steps 13 and 14: the road in one picture, and the ballot into the last urn */
function storyBoard(R) { // R = the facts, or null when the data could not be read (the board has no number except the clock's closing hour)
  const g = $('#p4board'), BIR = { r: 0 }, MH = { t: 0, hop: 0 };
  const R0 = PCQ.matches ? 226 : 168, GAP = 52, RR = [0, 1, 2, 3, 4, 5].map(k => R0 + k * GAP), RX = 44, IX = 124, N = RR.length - 1;
  const d = RR.slice(1).reduce((s, y, i) => s + ` C${RX - 14} ${RR[i] + 24} ${RX + 14} ${y - 24} ${RX} ${y}`, `M${RX} ${RR[0]}`);
  SETS.boardPaper(g, d, { cy: R0 + 130 });
  const road = el('path', { d, fill: 'none', stroke: '#046A38', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g), L = road.getTotalLength();
  road.setAttribute('stroke-dasharray', L); road.setAttribute('stroke-dashoffset', L);
  const NAMES = ['Estás na lista', 'Sabes onde votas', 'Levas o documento', 'Mostras e votas', 'Chegas a tempo', 'Ou votas antes'];
  const stops = RR.map((y, i) => {
    const s = el('g', { opacity: 0 }, g), icon0 = el('g', {}, s), icon = el('g', { transform: `translate(${IX} ${y}) scale(.8) translate(${-IX} ${-y})` }, icon0);
    el('circle', { cx: IX, cy: y, r: 27, fill: '#E4E2D8' }, icon);
    if (i === 0) A('prop-card-file', IX, y + 20, 40, {}, icon);
    if (i === 1) A('prop-pin', IX, y + 18, 34, {}, icon);
    if (i === 2) A('prop-card-id', IX, y + 14, 30, {}, icon);
    if (i === 3) A('prop-urn', IX, y + 18, 40, {}, icon);
    if (i === 4) { if (R) SETS.clock(icon, { cx: IX, cy: y, r: 17 }).set(R.fecha); else A('prop-clock', IX, y + 14, 28, {}, icon); }
    if (i === 5) A('prop-calendar', IX, y + 20, 40, {}, icon);
    const t = txt(NAMES[i], { x: 160, y: y + 5.5, 'font-size': 15, 'font-weight': 800, fill: INK }, s);
    const ring = el('circle', { cx: RX, cy: y, r: 12, fill: 'none', stroke: '#046A38', 'stroke-width': 2, opacity: 0 }, g);
    const dot = el('circle', { cx: RX, cy: y, r: 12, fill: '#DCDAD0' }, g), n = txt(i + 1, { x: RX, y: y + 4.2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#8B958E' }, g);
    gsap.set(dot, { svgOrigin: `${RX} ${y}` });
    return { s, icon: icon0, t, dot, n, ring }; });
  // the last urn, at the end of the last row: where the ballot goes
  const UX = 346, UY = RR[N] + 20, urn = el('g', { opacity: 0 }, g), urnI = el('g', {}, urn);
  A('prop-urn', UX, UY, 44, {}, urnI);
  const BAL = el('g', { opacity: 0 }, g); el('use', { href: '#prop-ballot-fold', x: -8, y: -5.4, width: 16, height: 10.7 }, BAL);
  const BURST = [...Array(16)].map((_, k) => { const a = -Math.PI * (.08 + .84 * k / 15), v = 46 + (k % 4) * 12;
    const r = el('rect', { x: -2, y: -3.4, width: 4, height: 6.8, rx: 1, fill: ['#046A38', '#DA291C', '#FFD500', '#4C7DAE'][k % 4], opacity: 0 }, g);
    return { r, dx: Math.cos(a) * v, dy: Math.sin(a) * v, rot: (k % 2 ? 1 : -1) * (160 + k * 20) }; });
  // the little person who walks the road (its bob follows the distance walked)
  const m = el('g', {}, g), mi = el('g', {}, m); A('char-cit', 0, 0, 34, {}, mi);
  mi.insertAdjacentHTML('beforeend', '<animateTransform attributeName="transform" type="scale" additive="sum" values="1 1;.975 1.035;1 1" dur="2.6s" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/>');
  gsap.set(m, { opacity: 0 });
  // the board opens as an iris from where the person stood on the map
  $('#p4boardC').setAttribute('r', 0);
  const sc = (C, x, y) => ({ x: C.x + x * C.s, y: C.y + y * C.s }), q = DEV.m ? sc(CAMS.map, DEV.m.x, DEV.m.y - 20) : { x: 200, y: 420 };
  $('#p4boardC').setAttribute('cx', q.x); $('#p4boardC').setAttribute('cy', q.y);
  onTick(() => { $('#p4boardC').setAttribute('r', BIR.r.toFixed(1));
    const p = road.getPointAtLength(MH.t * L), b = Math.abs(Math.sin(MH.t * L / 6)) * 2.2;
    m.setAttribute('transform', `translate(${p.x + 30} ${p.y + 12})`); mi.setAttribute('transform', `translate(0 ${-MH.hop - b})`); road.setAttribute('stroke-dashoffset', L * (1 - MH.t)); });

  /* ---- 13 · «O teu dia de voto, do princípio ao fim.»  then the payoff: the ballot into the urn */
  seg(tl => {
    if (!R) introOut(tl);
    fr(tl, BIR, { r: 0 }, { r: 900, duration: 1.3, ease: 'power2.inOut' }, 0);
    cap(tl, 'O teu dia de voto, <span class="g">do princípio ao fim</span>.', .6, 0);
    const t0 = .7;
    fr(tl, stops.map(x => x.s), { opacity: 0, y: 10 }, { opacity: .32, y: 0, duration: .4, ease: 'power2.out', stagger: .1 }, t0);
    fr(tl, m, { opacity: 0 }, { opacity: 1, duration: .2, ease: 'none' }, t0);
    stops.forEach((x, i) => { const t = t0 + .8 + i * .95;
      if (i) fr(tl, MH, { t: (i - 1) / N }, { t: i / N, duration: .8, ease: 'power2.inOut' }, t - .85);
      fr(tl, x.s, { opacity: .32 }, { opacity: 1, duration: .25 }, t);
      fr(tl, x.icon, { scale: .8, transformOrigin: '50% 100%' }, { scale: 1, duration: .5, ease: 'back.out(2.4)' }, t);
      fr(tl, x.t, { x: -10 }, { x: 0, duration: .4, ease: 'back.out(2)' }, t);
      fr(tl, x.dot, { attr: { fill: '#DCDAD0' } }, { attr: { fill: '#046A38' }, duration: .2 }, t); fr(tl, x.n, { attr: { fill: '#8B958E' } }, { attr: { fill: '#FFFFFF' }, duration: .2 }, t);
      fr(tl, x.dot, { scale: .7 }, { scale: 1, duration: .4, ease: 'back.out(3)' }, t);
      fr(tl, x.ring, { attr: { r: 12 }, opacity: .6 }, { attr: { r: 28 }, opacity: 0, duration: .55, ease: 'power2.out' }, t); });
    const end = t0 + .8 + N * .95 + .4;
    fr(tl, urn, { opacity: 0 }, { opacity: 1, duration: .3 }, end - .9); fr(tl, urnI, { scale: .6, svgOrigin: `${UX} ${UY}` }, { scale: 1, duration: .5, ease: 'back.out(2.4)' }, end - .9);
    rest(tl, end - .05); // step 13: the road walked, five stops lit; the ballot and the burst are the last
    // the payoff: the ballot goes into the last urn, which squashes, and the road throws its confetti
    const wp = road.getPointAtLength(L), bx = wp.x + 30 + 8, by = wp.y - 6;
    fr(tl, MH, { hop: 0 }, { hop: 12, duration: .18, ease: 'power1.out', yoyo: true, repeat: 3 }, end);
    fr(tl, BAL, { opacity: 0 }, { opacity: 1, duration: .01, ease: 'none' }, end + .15);
    fr(tl, BAL, { x: bx }, { x: UX, duration: .8, ease: 'power1.inOut' }, end + .15);
    fr(tl, BAL, { y: by }, { y: Math.min(by, UY - 40) - 54, duration: .4, ease: 'power1.out' }, end + .15); fr(tl, BAL, { y: Math.min(by, UY - 40) - 54 }, { y: UY - 30, duration: .4, ease: 'power2.in' }, end + .55);
    fr(tl, BAL, { opacity: 1 }, { opacity: 0, duration: .12, ease: 'none' }, end + .98);
    fr(tl, urnI, { scaleY: 1 }, { scaleY: .86, duration: .1, ease: 'power2.out' }, end + .95); fr(tl, urnI, { scaleY: .86 }, { scaleY: 1, duration: .5, ease: 'elastic.out(1,.4)' }, end + 1.05);
    BURST.forEach((p, k) => { const at = end + 1 + (k % 5) * .03, ox = UX, oy = UY - 40;
      fr(tl, p.r, { opacity: 0 }, { opacity: 1, duration: .08, ease: 'none' }, at);
      fr(tl, p.r, { x: ox, rotation: 0 }, { x: ox + p.dx * 1.4, rotation: p.rot, duration: 1.1, ease: 'power1.out' }, at);
      fr(tl, p.r, { y: oy }, { y: oy + p.dy, duration: .45, ease: 'power2.out' }, at); fr(tl, p.r, { y: oy + p.dy }, { y: oy + p.dy + 46, duration: .65, ease: 'power2.in' }, at + .45);
      fr(tl, p.r, { opacity: 1 }, { opacity: 0, duration: .3, ease: 'none' }, at + .85); });
    fr(tl, g, { y: 0 }, { y: 3, duration: .06, ease: 'power2.out' }, end + 1.2); fr(tl, g, { y: 3 }, { y: 0, duration: .45, ease: 'elastic.out(1,.35)' }, end + 1.26);
    tl.to({}, { duration: .9 }, end + 1.7);
  });
}
